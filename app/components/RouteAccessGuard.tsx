'use client';

import React, { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { authService } from '@/lib/services/auth.service';
import {
    Privilege,
    canAccessAssets,
    canAccessBilling,
    canAccessCashier,
    canAccessDailyCollection,
    canAccessDiagnostics,
    canAccessIP,
    canAccessOP,
    canAccessOPRegistration,
    canAccessPatients,
    canAccessStaffManagement,
    canAccessStock,
    canAccessWards,
    hasModulePermission,
} from '@/lib/permissions';

const PUBLIC_PATHS = ['/', '/login', '/unauthorized'];

function canUserAccessPath(pathname: string, session: any): boolean {
    if (!pathname || PUBLIC_PATHS.includes(pathname)) return true;
    if (!session) return true; // Unauthenticated redirects are handled by page/AuthInterceptor

    const roleUpper = String(session.role || '').toUpperCase();
    const privUpper = String(session.privilege || session.role || '').toUpperCase() as Privilege;
    const isAdmin = roleUpper === 'ADMIN' || privUpper === 'ADMIN';
    if (isAdmin) return true;

    const isReceptionist = privUpper === 'RECEPTIONIST' || privUpper === 'FRONT_DESK';

    // Dashboard is the home workspace for all authenticated staff
    if (pathname === '/dashboard' || pathname === '/dashboard/flow') {
        if (pathname === '/dashboard/flow') {
            return isReceptionist || hasModulePermission(session, 'patient_process_flow', 'view');
        }
        return true;
    }

    // Staff & User Management (/users, /employees)
    if (pathname.startsWith('/users') || pathname.startsWith('/employees')) {
        return canAccessStaffManagement(privUpper, session) || hasModulePermission(session, 'user_accounts_roles', 'view');
    }

    // Hospital Settings (/settings)
    if (pathname.startsWith('/settings')) {
        return hasModulePermission(session, 'hospital_settings', 'view');
    }

    // Diagnostics & Lab Services (/diagnostics)
    if (pathname.startsWith('/diagnostics')) {
        return canAccessDiagnostics(privUpper, session);
    }

    // Investigation Billing (/billing/investigation)
    if (pathname.startsWith('/billing/investigation')) {
        return hasModulePermission(session, 'investigation_billing', 'view') || hasModulePermission(session, 'ip_billing', 'view');
    }

    // IP Billing (/billing/ip)
    if (pathname.startsWith('/billing/ip')) {
        return hasModulePermission(session, 'ip_billing', 'view');
    }

    // General Billing & Invoices (/billing)
    if (pathname.startsWith('/billing')) {
        return canAccessBilling(privUpper, session) || canAccessCashier(privUpper, session);
    }

    // Cashier Counter (/cashier)
    if (pathname.startsWith('/cashier')) {
        return canAccessCashier(privUpper, session);
    }

    // Reconciliation (/reconciliation)
    if (pathname.startsWith('/reconciliation')) {
        return hasModulePermission(session, 'daily_reconciliation', 'view') || hasModulePermission(session, 'reconciliation', 'view');
    }

    // Medical Packages (/packages)
    if (pathname.startsWith('/packages')) {
        return hasModulePermission(session, 'medical_packages', 'view');
    }

    // Appointments (/appointments)
    if (pathname.startsWith('/appointments')) {
        return hasModulePermission(session, 'appointments', 'view');
    }

    // OP Daily Collection (/op/daily-collection)
    if (pathname.startsWith('/op/daily-collection')) {
        return isReceptionist || canAccessDailyCollection(privUpper, session);
    }

    // OP Registration (/op/register)
    if (pathname.startsWith('/op/register')) {
        return canAccessOPRegistration(session || privUpper);
    }

    // OP Case Sheet (/op/visits/[id]) - blocked for Receptionist
    if (pathname.startsWith('/op/visits/')) {
        return !isReceptionist && (canAccessOP(privUpper, session) || hasModulePermission(session, 'doctor_notes', 'view'));
    }

    // OP Visits & Other OP Screens (/op)
    if (pathname.startsWith('/op')) {
        return isReceptionist || canAccessOP(privUpper, session) || hasModulePermission(session, 'op_management', 'view');
    }

    // IP Wards (/ip/wards)
    if (pathname.startsWith('/ip/wards')) {
        return canAccessWards(privUpper, session);
    }

    // IP Consultant Visits (/ip/consultant-visits)
    if (pathname.startsWith('/ip/consultant-visits')) {
        return hasModulePermission(session, 'consultant_visits', 'view');
    }

    // IP New Admission (/ip/admissions/new)
    if (pathname.startsWith('/ip/admissions/new')) {
        return isReceptionist || hasModulePermission(session, 'ip_management', 'create');
    }

    // IP Dashboard & Admissions (/ip)
    if (pathname.startsWith('/ip')) {
        return isReceptionist || canAccessIP(privUpper, session) || hasModulePermission(session, 'ip_management', 'view');
    }

    // New Patient Registration (/patients/new)
    if (pathname.startsWith('/patients/new')) {
        return isReceptionist || hasModulePermission(session, 'patient_master', 'create');
    }

    // Patients (/patients)
    if (pathname.startsWith('/patients')) {
        if (pathname.startsWith('/patients/') && !pathname.startsWith('/patients/new')) {
            if (canAccessIP(privUpper, session) || canAccessOP(privUpper, session)) return true;
        }
        return isReceptionist || canAccessPatients(privUpper, session) || hasModulePermission(session, 'patient_master', 'view');
    }

    // Inventory & Pharmacy (/inventory, /pharmacy)
    if (pathname.startsWith('/inventory')) {
        return canAccessStock(privUpper, session);
    }

    // Admin Assets (/admin/assets)
    if (pathname.startsWith('/admin/assets')) {
        return canAccessAssets(privUpper, session);
    }

    // Quality, Infection Control, Governance, Patient Relations
    if (pathname.startsWith('/infection-control')) {
        return hasModulePermission(session, 'infection_control', 'view');
    }
    if (pathname.startsWith('/quality')) {
        return hasModulePermission(session, 'quality_incidents', 'view');
    }
    if (pathname.startsWith('/governance')) {
        return hasModulePermission(session, 'governance_sops', 'view');
    }
    if (pathname.startsWith('/patient-relations')) {
        return hasModulePermission(session, 'patient_grievances', 'view');
    }

    return true;
}

export default function RouteAccessGuard({ children }: { children: React.ReactNode }) {
    const pathname = usePathname() || '/';
    const router = useRouter();
    const isPublic = PUBLIC_PATHS.includes(pathname);

    const [accessState, setAccessState] = useState<'checking' | 'allowed' | 'denied'>(
        isPublic ? 'allowed' : 'checking'
    );

    useEffect(() => {
        if (isPublic) {
            setAccessState('allowed');
            return;
        }
        const session = authService.getCurrentUser();
        const allowed = canUserAccessPath(pathname, session);
        setAccessState(allowed ? 'allowed' : 'denied');

        if (allowed && pathname !== '/dashboard' && pathname !== '/dashboard/flow') {
            const recordFrequentPage = () => {
                try {
                    const normalizePath = (p: string) => {
                        if (p.startsWith('/op/visits')) return '/op/visits';
                        if (p.startsWith('/op/register')) return '/op/register';
                        if (p.startsWith('/op/daily-collection')) return '/op/daily-collection';
                        if (p.startsWith('/ip/admissions/new')) return '/ip/admissions/new';
                        if (p.startsWith('/ip/consultant-visits')) return '/ip/consultant-visits';
                        if (p.startsWith('/ip')) return '/ip/dashboard';
                        if (p.startsWith('/patients/new')) return '/patients/new';
                        if (p.startsWith('/patients')) return '/patients';
                        if (p.startsWith('/billing/investigation')) return '/billing/investigation';
                        if (p.startsWith('/billing/ip')) return '/billing/investigation?type=IP';
                        if (p.startsWith('/billing')) return '/billing/invoices';
                        if (p.startsWith('/diagnostics')) return '/diagnostics';
                        if (p.startsWith('/appointments')) return '/appointments';
                        if (p.startsWith('/cashier')) return '/cashier';
                        if (p.startsWith('/inventory') || p.startsWith('/pharmacy')) return '/inventory/stock';
                        if (p.startsWith('/admin/assets')) return '/admin/assets';
                        if (p.startsWith('/users') || p.startsWith('/employees')) return '/users';
                        if (p.startsWith('/settings')) return '/settings';
                        return p;
                    };
                    const key = normalizePath(pathname);
                    const raw = localStorage.getItem('hms_frequent_pages');
                    const counts: Record<string, number> = raw ? JSON.parse(raw) : {};
                    counts[key] = (counts[key] || 0) + 1;
                    localStorage.setItem('hms_frequent_pages', JSON.stringify(counts));
                } catch {
                    // ignore storage errors
                }
            };
            if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
                (window as any).requestIdleCallback(recordFrequentPage);
            } else {
                setTimeout(recordFrequentPage, 0);
            }
        }
    }, [pathname, isPublic]);

    if (accessState === 'checking') {
        return <div className="min-h-screen bg-[#f8fafc]" />;
    }

    if (accessState === 'denied') {
        return (
            <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center p-4">
                <div className="bg-white border border-slate-300 rounded-lg shadow-sm max-w-md w-full p-6 text-center space-y-4">
                    <div className="w-12 h-12 rounded-full bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
                        <ShieldAlert size={24} />
                    </div>
                    <div className="space-y-1.5">
                        <h2 className="text-base font-bold text-slate-900">Access Restricted</h2>
                        <p className="text-xs text-slate-600 leading-relaxed">
                            Your account role does not have permission to view this screen.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => router.replace('/dashboard')}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded shadow-xs transition-colors cursor-pointer"
                    >
                        <ArrowLeft size={14} />
                        <span>Back to Dashboard</span>
                    </button>
                </div>
            </div>
        );
    }

    return <>{children}</>;
}
