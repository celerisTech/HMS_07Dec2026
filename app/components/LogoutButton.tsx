'use client';

import { useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { toast } from 'sonner';
import { useState, useEffect } from 'react';
import { authService } from '@/lib/services/auth.service';

interface SessionUser {
    id: string;
    username: string;
    role: string;
}

export default function LogoutButton() {
    const router = useRouter();
    const [user, setUser] = useState<SessionUser | null>(null);

    useEffect(() => {
        // Get current user from localStorage
        const currentUser = authService.getCurrentUser();
        setUser(currentUser);
    }, []);

    const handleLogout = async () => {
        try {
            await authService.logout();
            toast.success('Logged out successfully');
            router.push('/login');
            router.refresh();
        } catch (error) {
            toast.error('Failed to logout');
        }
    };

    if (!user) return null;

    return (
        <div className="flex items-center gap-3 bg-white px-4 py-2 rounded-lg border border-gray-200">
            <div className="text-sm">
                <div className="font-medium text-gray-900">{user.username}</div>
                <div className="text-xs text-gray-500">{user.role}</div>
            </div>
            <button
                onClick={handleLogout}
                className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 rounded-md transition-colors"
                title="Logout"
            >
                <LogOut size={16} />
                <span>Logout</span>
            </button>
        </div>
    );
}
