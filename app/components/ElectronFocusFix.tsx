'use client';

import { useEffect } from 'react';

export default function ElectronFocusFix() {
    useEffect(() => {
        // Only run in browser/Electron environment
        if (typeof window === 'undefined') return;

        // Fix for Electron webview losing keyboard focus when the actively focused 
        // DOM element (like an input or a button inside a modal) is unmounted.
        const handleFocusOut = (e: FocusEvent) => {
            // If relatedTarget is null, focus was lost from the document completely
            // or moved to the body because the active element was removed.
            if (!e.relatedTarget) {
                setTimeout(() => {
                    // Force the focus back to the body/window to restore keyboard events
                    if (!document.activeElement || document.activeElement === document.body) {
                        window.focus();
                        document.body.focus();
                    }
                }, 10);
            }
        };

        // Proactively ensure window has focus when the user interacts via mouse
        const handlePointerDown = () => {
            if (!document.hasFocus()) {
                window.focus();
            }
        };

        document.addEventListener('focusout', handleFocusOut);
        document.addEventListener('pointerdown', handlePointerDown, true);

        return () => {
            document.removeEventListener('focusout', handleFocusOut);
            document.removeEventListener('pointerdown', handlePointerDown, true);
        };
    }, []);

    return null;
}
