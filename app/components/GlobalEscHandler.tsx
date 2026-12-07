'use client';

import { useEffect, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';

const NAV_HISTORY_KEY = 'hms_navigation_history';

// Helper to get history stack from sessionStorage
function getHistoryStack(): string[] {
    if (typeof window === 'undefined') return [];
    try {
        const raw = sessionStorage.getItem(NAV_HISTORY_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) return parsed;
        }
    } catch {}
    return [];
}

// Helper to save history stack to sessionStorage
function saveHistoryStack(stack: string[]) {
    if (typeof window === 'undefined') return;
    try {
        const trimmed = stack.slice(-40);
        sessionStorage.setItem(NAV_HISTORY_KEY, JSON.stringify(trimmed));
    } catch {}
}

export default function GlobalEscHandler() {
    const router = useRouter();
    const pathname = usePathname();
    const lastTrackedUrlRef = useRef<string>('');

    // ── Track Module & Page Transitions in Session Navigation History ──
    useEffect(() => {
        if (typeof window === 'undefined') return;
        if (!pathname || pathname === '/login') return;

        const currentFullUrl = window.location.pathname + window.location.search;
        if (currentFullUrl === lastTrackedUrlRef.current) return;
        lastTrackedUrlRef.current = currentFullUrl;

        const stack = getHistoryStack();

        // If stack is empty, initialize with current page
        if (stack.length === 0) {
            saveHistoryStack([currentFullUrl]);
            return;
        }

        const top = stack[stack.length - 1];
        if (top === currentFullUrl) return;

        // If user already navigated backward to previous stack entry, pop top
        if (stack.length >= 2 && stack[stack.length - 2] === currentFullUrl) {
            stack.pop();
            saveHistoryStack(stack);
            return;
        }

        // If same base pathname (e.g. switching tabs inside the same module), update top entry
        // so ESC immediately exits to the previous module rather than cycling tab clicks
        const topPath = top.split('?')[0];
        const currentPath = currentFullUrl.split('?')[0];
        if (topPath === currentPath) {
            stack[stack.length - 1] = currentFullUrl;
            saveHistoryStack(stack);
            return;
        }

        // New module / page transition: push onto stack
        stack.push(currentFullUrl);
        saveHistoryStack(stack);
    }, [pathname]);

    // ── Global ESC Handler ──
    useEffect(() => {
        const handleEscKey = (event: KeyboardEvent) => {
            // Only respond to Escape key
            if (event.key !== 'Escape') {
                return;
            }

            // 1. Check if a real modal / popup / dialog overlay is currently open
            const activeModal = (
                document.querySelector(
                    '[role="dialog"]:not([aria-hidden="true"]), [role="alertdialog"]:not([aria-hidden="true"]), .modal:not([aria-hidden="true"]):not([style*="display: none"])'
                ) ||
                document.querySelector(
                    'div[class*="fixed"][class*="inset-0"][class*="bg-black"], div[class*="fixed"][class*="inset-0"][class*="bg-slate-900"], div[class*="fixed"][class*="inset-0"][class*="backdrop-blur"]'
                )
            ) as HTMLElement | null;

            if (activeModal) {
                // A modal is open: ESC must close the modal first!
                event.preventDefault();
                event.stopPropagation();

                // Blur any active input inside the modal
                if (document.activeElement && 'blur' in document.activeElement) {
                    (document.activeElement as HTMLElement).blur();
                }

                const buttons = Array.from(activeModal.querySelectorAll('button'));
                let closed = false;

                // Priority 1: Button with text "Cancel"
                for (const btn of buttons) {
                    const text = btn.textContent?.trim().toLowerCase();
                    if (text === 'cancel') {
                        btn.click();
                        closed = true;
                        break;
                    }
                }

                // Priority 2: Button with text "Close" or "Dismiss"
                if (!closed) {
                    for (const btn of buttons) {
                        const text = btn.textContent?.trim().toLowerCase();
                        if (text === 'close' || text === 'dismiss') {
                            btn.click();
                            closed = true;
                            break;
                        }
                    }
                }

                // Priority 3: Close button with X icon or aria-label
                if (!closed) {
                    for (const btn of buttons) {
                        const aria = btn.getAttribute('aria-label')?.toLowerCase();
                        const title = btn.getAttribute('title')?.toLowerCase();
                        const hasX = btn.querySelector('svg.lucide-x') || btn.querySelector('svg');
                        if (aria === 'close' || title === 'close' || (hasX && btn.classList.contains('text-slate-400'))) {
                            btn.click();
                            closed = true;
                            break;
                        }
                    }
                }

                // Modal handled
                return;
            }

            // 2. If NO modal is open:
            // Do not navigate away if on login or already at home dashboard
            if (pathname === '/login' || pathname === '/dashboard') {
                return;
            }

            event.preventDefault();
            event.stopPropagation();

            // Blur any focused element (input, select, textarea)
            if (document.activeElement && 'blur' in document.activeElement) {
                (document.activeElement as HTMLElement).blur();
            }

            // Retrieve previous module / action page from navigation history stack
            const stack = getHistoryStack();
            const currentFullUrl = window.location.pathname + window.location.search;
            const currentPath = currentFullUrl.split('?')[0];

            // Remove all entries matching current page / module
            while (stack.length > 0 && stack[stack.length - 1].split('?')[0] === currentPath) {
                stack.pop();
            }

            const previousUrl = stack.pop();
            saveHistoryStack(stack);

            if (previousUrl && previousUrl.split('?')[0] !== currentPath && !previousUrl.startsWith('/login')) {
                router.push(previousUrl);
                return;
            }

            // Fallback 1: Browser history back if available
            if (typeof window !== 'undefined' && window.history.length > 1) {
                window.history.back();
                return;
            }

            // Fallback 2: Intelligent parent module route
            if (pathname.startsWith('/ip/admissions/')) {
                router.push('/ip/dashboard');
            } else if (pathname.startsWith('/op/visits/')) {
                router.push('/op/dashboard');
            } else if (pathname.startsWith('/billing/')) {
                router.push('/billing');
            } else if (pathname.startsWith('/pharmacy/')) {
                router.push('/pharmacy');
            } else if (pathname.startsWith('/diagnostics/') || pathname.startsWith('/lab/')) {
                router.push('/diagnostics');
            } else if (pathname.startsWith('/settings/')) {
                router.push('/settings');
            } else {
                router.push('/dashboard');
            }
        };

        // Capture ESC key reliably
        window.addEventListener('keydown', handleEscKey, true);
        return () => {
            window.removeEventListener('keydown', handleEscKey, true);
        };
    }, [router, pathname]);

    return null;
}
