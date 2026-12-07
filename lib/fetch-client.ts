import { toast } from 'sonner';

/**
 * Shared fetch client with automatic error interception and session lifecycle handling.
 */
export async function fetchWithAuth(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const response = await fetch(input, init);

    if (response.status === 401 && typeof window !== 'undefined') {
        const urlString = typeof input === 'string'
            ? input
            : input instanceof URL
                ? input.toString()
                : input.url;

        if (!urlString.includes('/api/auth/login') && !urlString.includes('/api/auth/session')) {
            try {
                localStorage.removeItem('hms_user');
                localStorage.removeItem('hms_access_token');
                localStorage.removeItem('hms_refresh_token');
            } catch (_) {}
            toast.error('Session expired. Please log in again.');
            window.location.href = '/login';
        }
    } else if (response.status === 403) {
        toast.error('Access Denied: You do not have permission for this resource.');
    }

    return response;
}
