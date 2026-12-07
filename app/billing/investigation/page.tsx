'use client';

import React, { Suspense, useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Stethoscope, RefreshCw } from 'lucide-react';
import StandardHeader from '@/app/components/StandardHeader';
import InvestigationBillingScreen from '@/app/components/billing/InvestigationBillingScreen';
import { authService } from '@/lib/services/auth.service';
import { hasModulePermission } from '@/lib/permissions';

export default function InvestigationBillingPage() {
    return (
        <Suspense fallback={null}>
            <InvestigationBillingContent />
        </Suspense>
    );
}

function InvestigationBillingContent() {
    const searchParams = useSearchParams();
    const router = useRouter();

    const visitId = searchParams.get('visitId') || undefined;
    const admissionId = searchParams.get('admissionId') || undefined;
    const patientId = searchParams.get('patientId') || undefined;
    const sectionParam = (searchParams.get('section') || 'ALL').toUpperCase();
    const initialSection = sectionParam === 'TREATMENT' ? 'TREATMENT' : sectionParam === 'INVESTIGATION' ? 'INVESTIGATION' : 'ALL';
    const returnUrl = searchParams.get('returnUrl') || '/dashboard';

    const typeParam = (searchParams.get('type') || (admissionId ? 'IP' : 'OP')).toUpperCase();
    const isIP = typeParam === 'IP';

    const [currentUser, setCurrentUser] = useState<any | null>(null);
    const [mounted, setMounted] = useState(false);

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
    const isAdmin = userPriv === 'ADMIN';
    const canManageOP = isAdmin || (currentUser ? hasModulePermission(currentUser, 'op_management', 'view') : false);
    const canInvestigationBilling = isAdmin || (currentUser ? hasModulePermission(currentUser, 'investigation_billing', 'view') : false);

    if (!mounted) {
        return (
            <div className="min-h-screen bg-[#f8fafc] flex flex-col font-sans text-slate-800">
                <StandardHeader />
                <div className="bg-[#f1f5f9] border-b border-slate-300 px-4 pt-1 flex items-center justify-between text-xs shrink-0 h-9" />
            </div>
        );
    }

    if (currentUser && !canInvestigationBilling) {
        return (
            <div className="min-h-screen bg-[#f8fafc] flex flex-col font-sans text-slate-800">
                <StandardHeader />
                <div className="max-w-md mx-auto mt-20 p-6 bg-white border border-rose-200 rounded shadow-xs text-center space-y-3">
                    <div className="w-12 h-12 mx-auto rounded-full bg-rose-50 flex items-center justify-center text-rose-600 font-bold text-xl">
                        ⚠️
                    </div>
                    <h2 className="text-base font-bold text-slate-900">Access Restricted</h2>
                    <p className="text-xs text-slate-600 leading-relaxed">
                        Your account (<strong>{userPriv || 'Staff'}</strong>) does not have permission to view or collect payments for <strong>Investigation Billing</strong>.
                    </p>
                    <div className="pt-2">
                        <Link href="/op/register" className="px-4 py-2 bg-teal-600 text-white text-xs font-semibold rounded hover:bg-teal-700 transition">
                            Go to OP Registration
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#f8fafc] flex flex-col font-sans text-slate-800">
            <StandardHeader />

            {/* ── Top Breadcrumb & Action Bar (Clean Header) ── */}
            <div className="bg-white border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
                <div className="flex items-center gap-2 flex-wrap">
                    <Link
                        href="/dashboard"
                        className="px-2.5 py-1 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded flex items-center gap-1.5 transition cursor-pointer"
                    >
                        <ArrowLeft size={13} />
                        <span>Dashboard</span>
                    </Link>
                    <span className="text-slate-300">/</span>
                    <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-teal-900 uppercase tracking-wider flex items-center gap-1.5">
                            <Stethoscope size={14} className="text-teal-700" />
                            <span>{isIP ? 'IP BILLING' : 'INVESTIGATION & TREATMENT BILLING'}</span>
                        </span>
                        <span className={`font-extrabold px-2 py-0.5 rounded-full text-[10px] shadow-2xs text-white ${isIP ? 'bg-indigo-700' : 'bg-teal-800'}`}>
                            {isIP ? 'IP Counter' : 'Cashier Billing'}
                        </span>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => window.location.reload()}
                        className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded flex items-center gap-1.5 transition cursor-pointer border border-slate-200"
                        title="Refresh Page"
                    >
                        <RefreshCw size={12} />
                        <span>Refresh</span>
                    </button>
                </div>
            </div>

            {/* ── Main Single Page Container ── */}
            <main className="flex-1 w-full max-w-[1750px] mx-auto px-3 sm:px-4 py-3 flex flex-col space-y-3">
                <InvestigationBillingScreen
                    initialVisitId={visitId}
                    initialAdmissionId={admissionId}
                    initialPatientId={patientId}
                    initialPatientType={isIP ? 'IP' : 'OP'}
                    lockPatientType={isIP}
                    initialSection={initialSection}
                    isModal={false}
                    onClose={() => router.push(returnUrl)}
                />
            </main>
        </div>
    );
}
