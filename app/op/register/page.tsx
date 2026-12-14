'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import OPRegistrationForm from '@/app/components/op/OPRegistrationForm';
import StandardHeader from '@/app/components/StandardHeader';
import { authService } from '@/lib/services/auth.service';
import { hasModulePermission } from '@/lib/permissions';

export default function OPRegisterPage() {
    const router = useRouter();
    const [currentUser, setCurrentUser] = useState<any | null>(null);
    const [mounted, setMounted] = useState(false);

    // Global ESC key listener to return to Dashboard or previous page
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' || e.key === 'Esc') {
                e.preventDefault();
                e.stopPropagation();
                if (typeof window !== 'undefined' && window.history.length > 1) {
                    router.back();
                } else {
                    router.push('/dashboard');
                }
            }
        };
        window.addEventListener('keydown', handleKeyDown, true);
        return () => window.removeEventListener('keydown', handleKeyDown, true);
    }, [router]);

    useEffect(() => {
        setMounted(true);
        const user = authService.getCurrentUser();
        if (user) setCurrentUser(user);
        fetch('/api/auth/me')
            .then(res => res.json())
            .then(res => {
                if (res.success && res.user) {
                    setCurrentUser(res.user);
                    try {
                        localStorage.setItem('hms_user', JSON.stringify(res.user));
                    } catch { }
                }
            })
            .catch(() => { });
    }, []);

    const userPriv = (currentUser?.privilege || currentUser?.role || '').toUpperCase();
    const isAdmin = userPriv === 'ADMIN' || String(currentUser?.role || '').toUpperCase() === 'ADMIN';
    const isReceptionist = userPriv === 'FRONT_DESK' || userPriv === 'RECEPTIONIST';
    const canManageOP = isAdmin || isReceptionist || (currentUser ? hasModulePermission(currentUser, 'op_management', 'view') : false);
    const canInvestigationBilling = isAdmin || (currentUser ? hasModulePermission(currentUser, 'investigation_billing', 'view') : false);

    if (!mounted) {
        return (
            <div className="min-h-screen bg-[#f8fafc] flex flex-col font-sans text-slate-800">
                <StandardHeader />
                <div className="bg-[#f1f5f9] border-b border-slate-300 px-4 pt-1 flex items-center justify-between text-xs shrink-0 h-9" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#f8fafc] flex flex-col font-sans text-slate-800">
            <StandardHeader />

            {/* ── Sub Navigation Strip matching Manage OP ── */}
            <div className="bg-[#f1f5f9] border-b border-slate-300 px-4 pt-1 flex items-center justify-between text-xs shrink-0">
                <div className="flex items-center gap-1">
                    <span className="px-4 py-1.5 border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 -mb-[1px] font-semibold shadow-2xs">
                        OP Registration
                    </span>
                    {canManageOP && (
                        <Link
                            href="/op/visits"
                            className="px-4 py-1.5 text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50 font-medium transition-colors"
                        >
                            OP Visits
                        </Link>
                    )}
                    <Link
                        href="/appointments"
                        className="px-4 py-1.5 text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50 font-medium transition-colors"
                    >
                        Appointments
                    </Link>
                </div>
                <button
                    type="button"
                    onClick={() => {
                        if (typeof window !== 'undefined' && window.history.length > 1) {
                            router.back();
                        } else {
                            router.push('/dashboard');
                        }
                    }}
                    className="flex items-center gap-1 px-2.5 py-1 text-slate-600 hover:text-slate-900 hover:bg-slate-200 rounded font-semibold text-xs transition cursor-pointer -mt-0.5"
                    title="Return to Dashboard (Esc)"
                >
                    <ArrowLeft size={13} />
                    <span>Back (Esc)</span>
                </button>
            </div>

            <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 py-2 flex flex-col space-y-2">
                <Suspense fallback={
                    <div className="p-8 text-center text-slate-500 text-xs font-medium">
                        Loading registration form...
                    </div>
                }>
                    <OPRegistrationForm />
                </Suspense>
            </main>
        </div>
    );
}
