'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

export default function ElectronMenuHandler() {
    const router = useRouter();

    useEffect(() => {
        // Only run in Electron environment
        if (typeof window === 'undefined' || !window.electronAPI) {
            return;
        }

        // Handle navigation from menu
        window.electronAPI.onNavigate((path: string) => {
            router.push(path);
        });

        // Handle show about dialog
        window.electronAPI.onShowAbout(async () => {
            const appName = await window.electronAPI!.getAppName();
            const appVersion = await window.electronAPI!.getAppVersion();
            
            toast.info(`${appName} v${appVersion}`, {
                description: 'Hospital Management System',
                duration: 5000,
            });
        });

        // Cleanup listeners on unmount
        return () => {
            if (window.electronAPI) {
                window.electronAPI.removeAllListeners('navigate');
                window.electronAPI.removeAllListeners('show-about');
            }
        };
    }, [router]);

    return null; // This component doesn't render anything
}

