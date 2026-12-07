'use client';

import { useEffect } from 'react';
import { toast } from 'sonner';

let isRedirecting = false;
let last403ToastAt = 0;

/**
 * AuthInterceptor:
 * Client-side component that patches window.fetch to automatically intercept
 * 401 Unauthorized (session expired) and 403 Forbidden (privilege missing).
 *
 * - 401: Clears stale localStorage user data and redirects to /login with an alert.
 * - 403: Displays a clear toast message informing the user of the permission error.
 */
export default function AuthInterceptor() {
    useEffect(() => {
        if (typeof window === 'undefined') return;

        const originalFetch = window.fetch;

        window.fetch = async function (input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
            const response = await originalFetch(input, init);

            const urlString = typeof input === 'string'
                ? input
                : input instanceof URL
                    ? input.toString()
                    : input.url;

            // Handle 401 Unauthorized
            if (response.status === 401) {
                // Do not redirect on login attempts or passive session probe
                const isExcluded =
                    urlString.includes('/api/auth/login') ||
                    urlString.includes('/api/auth/session') ||
                    window.location.pathname === '/login';

                if (!isExcluded && !isRedirecting) {
                    isRedirecting = true;
                    try {
                        localStorage.removeItem('hms_user');
                        localStorage.removeItem('hms_access_token');
                        localStorage.removeItem('hms_refresh_token');
                    } catch (_) {}

                    toast.error('Session expired. Please log in again.');

                    setTimeout(() => {
                        const currentPath = window.location.pathname;
                        const returnParam = currentPath && currentPath !== '/' && currentPath !== '/login'
                            ? `?from=${encodeURIComponent(currentPath)}`
                            : '';
                        window.location.href = `/login${returnParam}`;
                    }, 500);
                }
            } else if (response.status === 403) {
                // Handle 403 Forbidden (deduplicate rapid parallel 403s)
                const now = Date.now();
                if (now - last403ToastAt > 2000) {
                    last403ToastAt = now;
                    toast.error('Access Denied: Your account role does not have permission for this action.');
                }
            }

            return response;
        };

        return () => {
            window.fetch = originalFetch;
        };
    }, []);

    return null;
}
