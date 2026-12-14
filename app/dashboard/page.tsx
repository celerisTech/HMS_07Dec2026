'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
    Users, Bed, Activity, Stethoscope,
    ChevronRight, FlaskConical, Boxes, Settings, Workflow, Package,
    Building2, AlertTriangle, ShieldAlert, FileText, MessageSquare,
    UserPlus, Receipt, Calendar, Home as HomeIcon, PanelLeftClose, PanelLeftOpen,
    IndianRupee, ClipboardList, Search, TrendingUp, CheckCircle2, XCircle,
    Download, Printer, Clock
} from 'lucide-react';
import { toast } from 'sonner';
import DashboardSkeleton from '@/app/components/dashboard/DashboardSkeleton';
import { DashboardBarChart, DashboardDonutChart } from '@/app/components/dashboard/DashboardCharts';
import StandardHeader from '@/app/components/StandardHeader';
import RecentPatientsCard from '@/app/components/patient-hub/RecentPatientsCard';
import {
    canAccessStaffManagement,
    canAccessPatients,
    canAccessIP,
    canAccessCashier,
    canAccessDiagnostics,
    canAccessAssets,
    canAccessWards,
    canAccessStock,
    canAccessOPRegistration,
    hasModulePermission
} from '@/lib/permissions';
import { dashboardService } from '@/lib/services/dashboard.service';
import { authService } from '@/lib/services/auth.service';
import { dashboardCache } from '@/lib/services/dashboard-cache.service';

interface AnalyticsData {
    date?: string;
    revenue: {
        today: number;
        week: number;
        month: number;
    };
    patientFlow: {
        activePatients: number;
        todayAdmissions: number;
        todayDischarges: number;
    };
    occupancy: {
        totalBeds: number;
        occupiedBeds: number;
        availableBeds: number;
        occupancyRate: number;
    };
    financial: {
        outstandingAmount: number;
    };
    kpis?: {
        newPatients: number;
        returningPatients: number;
        income: number;
        billedAmount: number;
        pendingAmount: number;
    };
    topConsultants?: Array<{ name: string; count: number }>;
    topTests?: Array<{ name: string; count: number }>;
    topMedicines?: Array<{ name: string; count: number }>;
    appointmentStats?: {
        scheduled: number;
        checkedIn: number;
        completed: number;
        cancelled: number;
    };
    ipStats?: {
        admitted: number;
        discharged: number;
        occupiedBeds: number;
        availableBeds: number;
    };
    incomeByType?: {
        op: number;
        ip: number;
        labs: number;
    };
    billCounts?: {
        opBills: number;
        ipBills: number;
        labOrders: number;
        pending: number;
        completed: number;
        cancelled: number;
    };
    labStats?: {
        total: number;
        pending: number;
        completed: number;
        cancelled: number;
    };
    labByCategory?: Array<{ name: string; count: number }>;
    topDoctors: Array<{
        id: string;
        firstName: string;
        lastName: string;
        specialization: string | null;
        patientCount: number;
    }>;
    wardStats: Array<{
        id: string;
        name: string;
        type: string;
        totalBeds: number;
        occupiedBeds: number;
        occupancyRate: number;
    }>;
}

interface SessionUser {
    id: string;
    username: string;
    fullName?: string | null;
    role: string;
    privilege: any;
    branch?: string | null;
    employeeId?: string | null;
    doctorInfo?: {
        id?: string;
        firstName?: string;
        lastName?: string;
        specialization?: string | null;
        qualification?: string | null;
    } | null;
}

export default function Home() {
    const [session, setSession] = useState<SessionUser | null>(null);
    const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
    const [analyticsLoading, setAnalyticsLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [pendingOrders, setPendingOrders] = useState<Record<string, unknown>[]>([]);
    const [invQueueCount, setInvQueueCount] = useState<number | null>(null);
    const [doctorOpVisitCount, setDoctorOpVisitCount] = useState<number | null>(null);
    const [approvingDischargeId, setApprovingDischargeId] = useState<string | null>(null);
    const [dateFilterType, setDateFilterType] = useState<'single' | 'range'>('single');
    const [selectedDate, setSelectedDate] = useState(() => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    });
    const [startDate, setStartDate] = useState(() => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    });
    const [endDate, setEndDate] = useState(() => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    });
    const [activeDashTab, setActiveDashTab] = useState<'overview' | 'wards' | 'recent'>('overview');
    const [sidebarExpanded, setSidebarExpanded] = useState(true);
    const [sidebarSearch, setSidebarSearch] = useState('');
    const [frequentVisitCounts, setFrequentVisitCounts] = useState<Record<string, number>>({});

    useEffect(() => {
        try {
            const raw = localStorage.getItem('hms_frequent_pages');
            if (raw) setFrequentVisitCounts(JSON.parse(raw));
        } catch {
            // ignore
        }
    }, []);

    const userRole = session?.role;
    const effectivePrivilege = (session?.privilege || session?.role || '') as string;
    const userPrivilege = effectivePrivilege;
    const roleKey = effectivePrivilege.toUpperCase();
    const isReceptionist = roleKey === 'FRONT_DESK' || roleKey === 'RECEPTIONIST' || (session?.role && (String(session.role).toUpperCase() === 'FRONT_DESK' || String(session.role).toUpperCase() === 'RECEPTIONIST'));
    const isNurse = roleKey === 'NURSE' || String(userRole || '').toUpperCase() === 'NURSE';
    const isDoctor = !isNurse && (roleKey === 'DOCTOR' || roleKey === 'CONSULTANT' || String(userRole || '').toUpperCase() === 'DOCTOR');
    const isLabRole = roleKey.startsWith('LAB_');
    const isAdmin = userRole === 'ADMIN' || userPrivilege === 'ADMIN' || session?.username === 'admin';

    const greetingPrefix = useMemo(() => {
        const h = new Date().getHours();
        if (h < 12) return 'Good Morning';
        if (h < 17) return 'Good Afternoon';
        return 'Good Evening';
    }, []);

    const userInfo = useMemo(() => {
        if (!session) {
            return { displayName: 'User', roleLabel: '', isDoctor: false };
        }
        const username = session.username;
        const role = (session.role || '').toUpperCase();
        const priv = (session.privilege || '').toUpperCase();
        const fullName = session.fullName?.trim();
        const isDoc = role === 'DOCTOR' || priv === 'DOCTOR' || priv === 'CONSULTANT';
        const isAdm = role === 'ADMIN' || priv === 'ADMIN' || username?.toLowerCase() === 'admin';
        let displayName = '';
        let roleLabel = '';
        if (isDoc) {
            if (session.doctorInfo?.firstName) {
                const docName = `${session.doctorInfo.firstName} ${session.doctorInfo.lastName || ''}`.trim();
                displayName = docName.toLowerCase().startsWith('dr.') || docName.toLowerCase().startsWith('dr ') ? docName : `Dr. ${docName}`;
            } else if (fullName) {
                displayName = fullName.toLowerCase().startsWith('dr.') || fullName.toLowerCase().startsWith('dr ') ? fullName : `Dr. ${fullName}`;
            } else {
                displayName = username.toLowerCase().startsWith('dr.') || username.toLowerCase().startsWith('dr ') ? username : `Dr. ${username}`;
            }
            roleLabel = session.doctorInfo?.specialization ? `Consultant • ${session.doctorInfo.specialization}` : 'Attending Physician';
        } else if (isAdm) {
            displayName = fullName || (username?.toLowerCase() === 'admin' ? 'Administrator' : username);
            roleLabel = 'System Administrator';
        } else {
            displayName = fullName || username;
            roleLabel = priv || role || 'Hospital Staff';
        }
        return { displayName, roleLabel, isDoctor: isDoc };
    }, [session]);

    // Strict Role Permissions Matrix checks
    const hasPatientsAccess = !isNurse && (isAdmin || isReceptionist || (effectivePrivilege && canAccessPatients(effectivePrivilege as any, session)) || (session && hasModulePermission(session, 'patient_master', 'view')));
    const canRegisterPatient = !isNurse && (isAdmin || (session && hasModulePermission(session, 'patient_master', 'create')));
    const hasManageOPAccess = isAdmin || isReceptionist || (session && hasModulePermission(session, 'op_management', 'view'));
    const canRegisterOP = isAdmin || isReceptionist || canAccessOPRegistration(session || effectivePrivilege);
    const hasIPAccess = isAdmin || isReceptionist || (effectivePrivilege && canAccessIP(effectivePrivilege as any, session)) || (session && hasModulePermission(session, 'ip_management', 'view'));
    const hasCashierAccess = isAdmin || isReceptionist || (effectivePrivilege && canAccessCashier(effectivePrivilege as any, session));
    const hasDiagnosticsAccess = !isNurse && (isAdmin || (effectivePrivilege && canAccessDiagnostics(effectivePrivilege as any, session)));
    const hasInvestigationBillingAccess = isAdmin || (session && hasModulePermission(session, 'investigation_billing', 'view'));
    const hasAssetsAccess = isAdmin || (effectivePrivilege && canAccessAssets(effectivePrivilege as any, session));
    const hasWardsAccess = isAdmin || (effectivePrivilege && canAccessWards(effectivePrivilege as any, session));
    const hasStockAccess = !isNurse && (isAdmin || (effectivePrivilege && canAccessStock(effectivePrivilege as any, session)));
    const hasStaffManagementAccess = isAdmin || (effectivePrivilege && canAccessStaffManagement(effectivePrivilege as any, session));
    const hasFlowAccess = isAdmin || isReceptionist || (session && hasModulePermission(session, 'patient_process_flow', 'view'));
    const hasPackagesAccess = isAdmin || (session && hasModulePermission(session, 'medical_packages', 'view'));
    const hasQualityAccess = isAdmin || (session && hasModulePermission(session, 'quality_incidents', 'view'));
    const hasInfectionControlAccess = isAdmin || (session && hasModulePermission(session, 'infection_control', 'view'));
    const hasGovernanceAccess = isAdmin || (session && hasModulePermission(session, 'governance_sops', 'view'));
    const hasIPBillingAccess = isAdmin || (session && hasModulePermission(session, 'ip_billing', 'view'));
    const hasConsultantVisitsAccess = !isDoctor && (isAdmin || isReceptionist || (session && hasModulePermission(session, 'consultant_visits', 'view')));
    const hasSettingsAccess = isAdmin || (session && hasModulePermission(session, 'hospital_settings', 'view'));
    const hasGrievancesAccess = isAdmin || (session && hasModulePermission(session, 'patient_grievances', 'view'));
    const hasAppointmentsAccess = isAdmin || (session && hasModulePermission(session, 'appointments', 'view'));
    const hasDailyCollectionAccess = isAdmin || (session && hasModulePermission(session, 'daily_collection', 'view'));

    const fetchAnalytics = useCallback(async (silent = false) => {
        if (!silent) setRefreshing(true);
        try {
            const query = dateFilterType === 'range'
                ? { startDate, endDate, fresh: true }
                : { date: selectedDate, fresh: true };
            const data = await dashboardService.getAnalytics(query);
            if (data) {
                setAnalytics(data as any);
                if (dateFilterType === 'single') dashboardCache.setAnalytics(data);
                setAnalyticsLoading(false);
            }
        } catch (error) {
            console.error('Error fetching analytics:', error);
        } finally {
            setRefreshing(false);
            setAnalyticsLoading(false);
        }
    }, [dateFilterType, selectedDate, startDate, endDate]);

    // Authenticate / refresh user profile once on mount (not on every date filter change)
    useEffect(() => {
        const currentUser = authService.getCurrentUser();
        if (!currentUser) {
            window.location.href = '/login';
            return;
        }
        setSession(currentUser);

        fetch('/api/auth/me')
            .then(res => res.json())
            .then(data => {
                if (data.success && data.user) {
                    setSession(data.user);
                    try {
                        localStorage.setItem('hms_user', JSON.stringify(data.user));
                    } catch { }
                }
            })
            .catch(() => { });
    }, []);

    useEffect(() => {
        const cached = dashboardCache.getAnalytics();
        if (cached && dateFilterType === 'single') {
            setAnalytics(cached);
            setAnalyticsLoading(false);
        }
        fetchAnalytics(!!cached && dateFilterType === 'single');

        const fetchPendingOrders = () => {
            fetch('/api/ip/admission-orders?status=PENDING&limit=5', { cache: 'no-store' })
                .then(r => r.json())
                .then(d => {
                    if (d.success && Array.isArray(d.data)) {
                        setPendingOrders(d.data);
                    }
                })
                .catch(() => {});
        };
        const fetchInvQueueCount = () => {
            fetch('/api/billing/investigations?fresh=true', { cache: 'no-store' })
                .then(r => r.json())
                .then(d => {
                    const q = d?.data?.queue ?? d?.queue;
                    if (d?.success && Array.isArray(q)) {
                        setInvQueueCount(q.length);
                    }
                })
                .catch(() => {});
        };
        const fetchDoctorOpCount = () => {
            const docId = session?.doctorInfo?.id || session?.employeeId;
            if (!isDoctor || !docId) return;
            const qParams = new URLSearchParams({ doctorId: docId, limit: '1', fresh: 'true' });
            if (dateFilterType === 'range' && startDate && endDate) {
                qParams.set('startDate', startDate);
                qParams.set('endDate', endDate);
            } else if (selectedDate) {
                qParams.set('date', selectedDate);
            }
            fetch(`/api/op/visits?${qParams.toString()}`, { cache: 'no-store' })
                .then(r => r.json())
                .then(d => {
                    if (d?.success) {
                        const total = d?.pagination?.total ?? (Array.isArray(d?.data) ? d.data.length : 0);
                        setDoctorOpVisitCount(Number(total || 0));
                    }
                })
                .catch(() => {});
        };
        fetchPendingOrders();
        fetchInvQueueCount();
        fetchDoctorOpCount();

        // Live polling every 4s (when tab is visible) + immediate refresh on focus/visibility
        const refreshAllCounts = () => {
            fetchAnalytics(true);
            fetchPendingOrders();
            fetchInvQueueCount();
            fetchDoctorOpCount();
        };

        const refreshInterval = setInterval(() => {
            if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
            refreshAllCounts();
        }, 4000);

        const handleVisibility = () => {
            if (document.visibilityState === 'visible') {
                refreshAllCounts();
            }
        };
        const handleFocus = () => {
            refreshAllCounts();
        };
        document.addEventListener('visibilitychange', handleVisibility);
        window.addEventListener('focus', handleFocus);

        return () => {
            clearInterval(refreshInterval);
            document.removeEventListener('visibilitychange', handleVisibility);
            window.removeEventListener('focus', handleFocus);
        };
    }, [dateFilterType, selectedDate, startDate, endDate, fetchAnalytics, isDoctor, session?.doctorInfo?.id, session?.employeeId]);

    const handleApproveDischarge = async (admissionId: string, patientName: string) => {
        setApprovingDischargeId(admissionId);
        try {
            const res = await fetch(`/api/ip/admissions/${admissionId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    status: 'discharged',
                    dischargeDate: new Date().toISOString(),
                }),
            });
            const data = await res.json();
            if (!res.ok) {
                toast.error(data?.error || 'Failed to approve discharge');
                return;
            }
            toast.success(`Discharge approved for ${patientName}`);
            fetchAnalytics(true);
        } catch {
            toast.error('Failed to approve discharge');
        } finally {
            setApprovingDischargeId(null);
        }
    };

    // Grouped Left Sidebar Navigation (filtered by role permissions)
    const groupedSidebarSections = useMemo(() => {
        const sc = (analytics as any)?.sidebarCounts;
        const opActiveCount = isDoctor && doctorOpVisitCount !== null
            ? doctorOpVisitCount
            : Number(sc?.manageOp ?? (
                (Number(analytics?.appointmentStats?.checkedIn || 0) +
                Number(analytics?.appointmentStats?.scheduled || 0)) ||
                Number(analytics?.billCounts?.opBills || 0)
            ));
        const ipActiveCount =
            Number(sc?.inPatientServices ?? analytics?.ipStats?.admitted ?? 0);
        const invBillingCount = invQueueCount ?? 0;
        const ipBillingCount = Number(sc?.ipBilling ?? analytics?.ipStats?.admitted ?? 0);
        const pendingLabCount = Number(sc?.diagnostics ?? analytics?.labStats?.pending ?? 0);
        const pendingBillCount = Number(sc?.cashier ?? analytics?.billCounts?.pending ?? 0);
        const activeFlowCount = Number(sc?.patientFlow ?? analytics?.patientFlow?.activePatients ?? 0);

        const sections: {
            title: string;
            items: {
                id: string;
                label: string;
                href: string;
                icon: any;
                allowed: boolean;
                color: string;
                badge?: number;
                badgeClass?: string;
            }[];
        }[] = [
            {
                title: 'Overview',
                items: [
                    { id: 'dashboard', label: 'Dashboard', href: '/dashboard', icon: HomeIcon, allowed: true, color: 'text-[#ea580c]' },
                ],
            },
            {
                title: 'Outpatient (OP)',
                items: [
                    {
                        id: 'patients',
                        label: 'Patient Management',
                        href: (canRegisterPatient || (isReceptionist && !isNurse)) ? '/patients/new' : '/patients',
                        icon: ClipboardList,
                        allowed: Boolean(hasPatientsAccess || canRegisterPatient),
                        color: 'text-blue-400',
                    },
                    {
                        id: 'manage_op',
                        label: 'Manage OP Visits',
                        href: canRegisterOP ? '/op/register' : hasManageOPAccess ? '/op/visits?returnUrl=/dashboard' : '/appointments',
                        icon: Stethoscope,
                        allowed: Boolean(hasManageOPAccess || canRegisterOP || hasAppointmentsAccess),
                        color: 'text-sky-400',
                        badge: opActiveCount,
                    },
                ],
            },
            {
                title: 'Inpatient (IP)',
                items: [
                    {
                        id: 'ip_dashboard',
                        label: 'In Patient Services',
                        href: (isReceptionist && !isNurse)
                            ? '/ip/admissions/new?returnUrl=/dashboard'
                            : hasIPAccess ? '/ip/dashboard' : '/ip/dashboard?tab=wards',
                        icon: Building2,
                        allowed: Boolean(hasIPAccess || hasWardsAccess),
                        color: 'text-indigo-300',
                        badge: ipActiveCount,
                    },
                    { id: 'consultant_visits', label: 'Consultant Visitings', href: '/ip/consultant-visits', icon: Stethoscope, allowed: Boolean(hasConsultantVisitsAccess), color: 'text-emerald-400' },
                ],
            },
            {
                title: 'Billing & Diagnostics',
                items: [
                    { id: 'investigation_billing', label: 'Investigation Billing', href: '/billing/investigation?returnUrl=/dashboard', icon: Receipt, allowed: Boolean(hasInvestigationBillingAccess), color: 'text-teal-400', badge: invBillingCount },
                    { id: 'ip_billing', label: 'IP Billing', href: '/billing/investigation?type=IP&returnUrl=/dashboard', icon: IndianRupee, allowed: Boolean(hasIPBillingAccess), color: 'text-indigo-400', badge: ipBillingCount },
                    { id: 'cashier', label: 'Cashier & Billing', href: '/cashier', icon: Receipt, allowed: Boolean(hasCashierAccess), color: 'text-amber-400', badge: pendingBillCount },
                    { id: 'daily_expenses', label: 'Daily Expenses', href: isAdmin ? '/op/daily-collection#daily-expenses' : '/op/expenses', icon: IndianRupee, allowed: Boolean(isAdmin || isReceptionist), color: 'text-rose-400' },
                    { id: 'diagnostics', label: 'Diagnostics & Lab', href: '/diagnostics', icon: FlaskConical, allowed: Boolean(hasDiagnosticsAccess), color: 'text-teal-300', badge: pendingLabCount },
                    { id: 'packages', label: 'Medical Packages', href: '/packages', icon: Package, allowed: Boolean(hasPackagesAccess), color: 'text-violet-400' },
                ],
            },
            {
                title: 'Operations & Admin',
                items: [
                    { id: 'stock', label: 'Stock & Inventory', href: '/inventory/stock', icon: Boxes, allowed: Boolean(hasStockAccess), color: 'text-emerald-400' },
                    { id: 'assets', label: 'Asset Management', href: '/admin/assets', icon: Boxes, allowed: Boolean(hasAssetsAccess), color: 'text-amber-400' },
                    { id: 'flow', label: 'Patient Flow', href: '/dashboard/flow', icon: Workflow, allowed: Boolean(hasFlowAccess), color: 'text-sky-400', badge: activeFlowCount },
                    { id: 'staff', label: 'Staff & HR Management', href: '/users', icon: Users, allowed: Boolean(hasStaffManagementAccess), color: 'text-purple-400' },
                    { id: 'quality', label: 'Quality & Incidents', href: '/quality/incidents', icon: AlertTriangle, allowed: Boolean(hasQualityAccess), color: 'text-rose-400' },
                    { id: 'infection', label: 'Infection Control', href: '/infection-control', icon: ShieldAlert, allowed: Boolean(hasInfectionControlAccess), color: 'text-rose-300' },
                    { id: 'governance', label: 'Governance & SOPs', href: '/governance', icon: FileText, allowed: Boolean(hasGovernanceAccess), color: 'text-slate-300' },
                    { id: 'grievances', label: 'Patient Grievances', href: '/patient-relations/grievances', icon: MessageSquare, allowed: Boolean(hasGrievancesAccess), color: 'text-amber-300' },
                    { id: 'settings', label: 'Hospital Settings', href: '/settings', icon: Settings, allowed: Boolean(hasSettingsAccess), color: 'text-slate-300' },
                ],
            },
        ];

        const q = sidebarSearch.trim().toLowerCase();
        return sections
            .map(sec => ({
                ...sec,
                items: sec.items.filter(i => i.allowed && (!q || i.label.toLowerCase().includes(q))),
            }))
            .filter(sec => sec.items.length > 0);
    }, [
        sidebarSearch, canRegisterOP, hasManageOPAccess, hasAppointmentsAccess, canRegisterPatient,
        hasPatientsAccess, hasIPAccess, hasWardsAccess, hasConsultantVisitsAccess,
        hasInvestigationBillingAccess, hasIPBillingAccess, hasDailyCollectionAccess,
        hasCashierAccess, hasDiagnosticsAccess, hasStockAccess, hasAssetsAccess,
        hasPackagesAccess, hasFlowAccess, hasStaffManagementAccess, hasQualityAccess,
        hasInfectionControlAccess, hasGovernanceAccess, hasGrievancesAccess, hasSettingsAccess,
        isAdmin, isReceptionist, isNurse, isDoctor, doctorOpVisitCount, analytics, pendingOrders, invQueueCount
    ]);

    const frequentNavItems = useMemo(() => {
        const excludedIds = new Set(['dashboard', 'settings', 'consultant_visits', 'quality', 'infection', 'governance', 'grievances']);
        const allPermitted = groupedSidebarSections
            .flatMap(s => s.items)
            .filter(i => !excludedIds.has(i.id));

        const basePath = (href: string) => href.split('?')[0];
        const priorityIds = ['manage_op', 'patients', 'ip_dashboard', 'investigation_billing', 'ip_billing', 'diagnostics'];
        const pinnedIds = new Set(['investigation_billing', 'ip_billing']);

        const sorted = [...allPermitted].sort((a, b) => {
            const countA = frequentVisitCounts[a.href] ?? frequentVisitCounts[basePath(a.href)] ?? 0;
            const countB = frequentVisitCounts[b.href] ?? frequentVisitCounts[basePath(b.href)] ?? 0;
            if (countB !== countA) return countB - countA;
            const pA = priorityIds.indexOf(a.id);
            const pB = priorityIds.indexOf(b.id);
            return (pA === -1 ? 99 : pA) - (pB === -1 ? 99 : pB);
        });

        const top = sorted.slice(0, 7);
        const topIds = new Set(top.map(i => i.id));
        const missingPinned = sorted.filter(i => pinnedIds.has(i.id) && !topIds.has(i.id));
        if (missingPinned.length === 0) return top;
        return [...top.slice(0, Math.max(0, 7 - missingPinned.length)), ...missingPinned];
    }, [groupedSidebarSections, frequentVisitCounts]);

    const kpis = analytics?.kpis || {
        newPatients: 0,
        returningPatients: 0,
        income: analytics?.revenue?.today || 0,
        billedAmount: analytics?.revenue?.today || 0,
        pendingAmount: analytics?.financial?.outstandingAmount || 0,
    };

    const billCounts = analytics?.billCounts || {
        opBills: 0,
        ipBills: 0,
        labOrders: 0,
        pending: 0,
        completed: 0,
        cancelled: 0,
    };

    const apptPieData = useMemo(() => {
        const a = analytics?.appointmentStats;
        if (!a) return [];
        return [
            { name: 'Checked In', count: a.checkedIn, color: '#0d9488' },
            { name: 'Scheduled', count: a.scheduled, color: '#f97316' },
            { name: 'Completed', count: a.completed, color: '#2563eb' },
            { name: 'Cancelled', count: a.cancelled, color: '#dc2626' },
        ];
    }, [analytics]);

    const ipPieData = useMemo(() => {
        const ip = analytics?.ipStats;
        if (!ip) return [];
        return [
            { name: 'Occupied Beds', count: ip.occupiedBeds, color: '#f97316' },
            { name: 'Available Beds', count: ip.availableBeds, color: '#0d9488' },
            { name: 'Admitted', count: ip.admitted, color: '#2563eb' },
            { name: 'Discharged', count: ip.discharged, color: '#16a34a' },
        ];
    }, [analytics]);

    const incomePieData = useMemo(() => {
        const inc = analytics?.incomeByType;
        if (!inc) return [];
        return [
            { name: 'OP', count: inc.op, color: '#2563eb' },
            { name: 'IP', count: inc.ip, color: '#0d9488' },
            { name: 'Labs', count: inc.labs, color: '#f59e0b' },
        ];
    }, [analytics]);

    return (
        <div className="min-h-screen bg-[#f1f5f9] flex flex-col">
            <StandardHeader
                onSync={() => fetchAnalytics(false)}
                isSyncing={refreshing}
            />

            <div className="flex flex-1 min-h-0">
                {/* ── Light Unified Left Quick-Actions Sidebar ── */}
                <aside
                    className={`bg-white text-slate-700 shrink-0 flex flex-col border-r border-slate-200 transition-all duration-200 z-20 ${
                        sidebarExpanded ? 'w-60' : 'w-14'
                    }`}
                >
                    <div className="h-11 flex items-center justify-between px-3 border-b border-slate-200 bg-slate-50/70">
                        {sidebarExpanded && (
                            <span className="text-[10px] font-extrabold uppercase tracking-widest text-teal-700">
                                Quick Actions
                            </span>
                        )}
                        <button
                            type="button"
                            onClick={() => setSidebarExpanded(prev => !prev)}
                            className="p-1.5 rounded-none hover:bg-slate-200 text-slate-600 hover:text-slate-900 cursor-pointer mx-auto"
                            title={sidebarExpanded ? 'Collapse Sidebar' : 'Expand Quick Actions'}
                        >
                            {sidebarExpanded ? <PanelLeftClose size={15} /> : <PanelLeftOpen size={15} />}
                        </button>
                    </div>

                    {sidebarExpanded && (
                        <div className="p-2 border-b border-slate-200">
                            <div className="relative">
                                <Search size={12} className="absolute left-2.5 top-2 text-slate-400" />
                                <input
                                    type="text"
                                    value={sidebarSearch}
                                    onChange={(e) => setSidebarSearch(e.target.value)}
                                    placeholder="Filter menu..."
                                    className="w-full pl-7 pr-2 py-1 bg-slate-50 border border-slate-300 rounded-none text-[11px] text-slate-800 placeholder-slate-400 focus:outline-none focus:border-teal-600 focus:bg-white"
                                />
                            </div>
                        </div>
                    )}

                    <nav className="flex-1 overflow-y-auto py-2 space-y-3 px-2">
                        {groupedSidebarSections.map((sec) => (
                            <div key={sec.title} className="space-y-0.5">
                                {sidebarExpanded && (
                                    <p className="px-2 pb-1 text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
                                        {sec.title}
                                    </p>
                                )}
                                {sec.items.map((item) => {
                                    const Icon = item.icon;
                                    const isActive = item.id === 'dashboard';
                                    const badgeCount = typeof item.badge === 'number' && item.badge > 0 ? item.badge : 0;
                                    return (
                                        <Link
                                            key={item.id}
                                            href={item.href}
                                            title={badgeCount > 0 ? `${item.label} (${badgeCount})` : item.label}
                                            className={`flex items-center gap-2.5 px-2.5 py-2 rounded-none text-xs font-semibold transition-all ${
                                                isActive
                                                    ? 'bg-teal-50 text-teal-900 border-l-2 border-teal-700'
                                                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                                            } ${sidebarExpanded ? '' : 'justify-center'}`}
                                        >
                                            <span className="relative shrink-0">
                                                <Icon size={16} className={isActive ? 'text-teal-700' : 'text-slate-500'} />
                                                {!sidebarExpanded && badgeCount > 0 && (
                                                    <span className="absolute -top-1.5 -right-2 min-w-[14px] h-[14px] px-0.5 rounded-full bg-teal-700 text-white text-[9px] font-bold flex items-center justify-center leading-none">
                                                        {badgeCount > 99 ? '99+' : badgeCount}
                                                    </span>
                                                )}
                                            </span>
                                            {sidebarExpanded && (
                                                <span className="truncate flex-1">{item.label}</span>
                                            )}
                                            {sidebarExpanded && badgeCount > 0 && (
                                                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none shrink-0 ${item.badgeClass || 'bg-teal-50 text-teal-800 border border-teal-200'}`}>
                                                    {badgeCount > 99 ? '99+' : badgeCount}
                                                </span>
                                            )}
                                            {sidebarExpanded && !isActive && (
                                                <ChevronRight size={12} className="text-slate-400 shrink-0" />
                                            )}
                                        </Link>
                                    );
                                })}
                            </div>
                        ))}
                    </nav>
                </aside>

                {/* ── Main Content Workspace ── */}
                <main className="flex-1 min-w-0 flex flex-col">
                    {/* Sub-navigation Tabs Bar */}
                    <div className="bg-white border-b border-slate-200 px-4 sm:px-6 pt-2 flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-1 text-xs flex-wrap">
                            <button
                                type="button"
                                onClick={() => setActiveDashTab('overview')}
                                className={`px-4 py-2 font-bold rounded-none border-t-2 transition-colors cursor-pointer ${
                                    activeDashTab === 'overview'
                                        ? 'border-[#ea580c] bg-[#f1f5f9] text-[#ea580c] border-x border-slate-200 -mb-[1px]'
                                        : 'border-transparent text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                Dashboard
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveDashTab('recent')}
                                className={`px-4 py-2 font-bold rounded-none border-t-2 transition-colors cursor-pointer ${
                                    activeDashTab === 'recent'
                                        ? 'border-[#ea580c] bg-[#f1f5f9] text-[#ea580c] border-x border-slate-200 -mb-[1px]'
                                        : 'border-transparent text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                Recent Patients
                            </button>

                            {frequentNavItems.map((item) => (
                                <Link
                                    key={item.id}
                                    href={item.href}
                                    className="hidden md:inline-flex items-center px-3.5 py-2 font-semibold rounded-none border-t-2 border-transparent text-slate-600 hover:text-teal-800 hover:bg-slate-50 transition-colors"
                                >
                                    {item.label}
                                </Link>
                            ))}
                        </div>
                    </div>

                    <div className="p-4 sm:p-5 space-y-4 flex-1">
                        {/* Modern Hospital Pulse & Date Filter Header */}
                        <div className="bg-white border border-slate-200 rounded-none px-3.5 py-2.5 shadow-2xs flex flex-wrap xl:flex-nowrap items-center justify-between gap-2.5">
                            <div className="flex flex-wrap xl:flex-nowrap items-center gap-3">
                                <div className="flex items-center gap-2.5 text-xs whitespace-nowrap">
                                    <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                                        <input
                                            type="radio"
                                            name="dashDateFilterType"
                                            checked={dateFilterType === 'single'}
                                            onChange={() => setDateFilterType('single')}
                                            className="accent-teal-700"
                                        />
                                        <span>Single Date</span>
                                    </label>
                                    <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                                        <input
                                            type="radio"
                                            name="dashDateFilterType"
                                            checked={dateFilterType === 'range'}
                                            onChange={() => setDateFilterType('range')}
                                            className="accent-teal-700"
                                        />
                                        <span>Date Range</span>
                                    </label>
                                </div>

                                {dateFilterType === 'single' ? (
                                    <div className="flex items-center gap-2">
                                        <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider whitespace-nowrap">Select Date</span>
                                        <div className="relative w-40">
                                            <Calendar className="absolute left-2 top-2 w-3.5 h-3.5 text-slate-400" />
                                            <input
                                                type="date"
                                                value={selectedDate}
                                                onChange={(e) => setSelectedDate(e.target.value)}
                                                className="w-full pl-7 pr-2 py-1 border border-slate-300 rounded text-xs font-mono font-semibold text-slate-800 focus:outline-none focus:border-teal-600 cursor-pointer"
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-2.5">
                                        <div className="flex items-center gap-1.5">
                                            <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider whitespace-nowrap">From</span>
                                            <input
                                                type="date"
                                                value={startDate}
                                                onChange={(e) => setStartDate(e.target.value)}
                                                className="w-36 px-2 py-1 border border-slate-300 rounded text-xs font-mono font-semibold text-slate-800 focus:outline-none focus:border-teal-600 cursor-pointer"
                                            />
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider whitespace-nowrap">To</span>
                                            <input
                                                type="date"
                                                value={endDate}
                                                onChange={(e) => setEndDate(e.target.value)}
                                                className="w-36 px-2 py-1 border border-slate-300 rounded text-xs font-mono font-semibold text-slate-800 focus:outline-none focus:border-teal-600 cursor-pointer"
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>

                            {!isLabRole && (
                              <div className="flex flex-wrap xl:flex-nowrap items-center gap-2 text-xs whitespace-nowrap">
                                  {hasPatientsAccess ? (
                                      <Link
                                          href="/patients"
                                          className="px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded font-semibold text-slate-700 flex items-center gap-1.5 transition-colors"
                                      >
                                          <Users size={13} className="text-blue-600" />
                                          <span>Active Patients: <b className="text-slate-900">{analytics?.patientFlow?.activePatients ?? 0}</b></span>
                                      </Link>
                                  ) : (
                                      <div className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded font-semibold text-slate-700 flex items-center gap-1.5">
                                          <Users size={13} className="text-blue-600" />
                                          <span>Active Patients: <b className="text-slate-900">{analytics?.patientFlow?.activePatients ?? 0}</b></span>
                                      </div>
                                  )}
                                  {!isNurse && !isDoctor && (
                                      <Link
                                          href="/ip/dashboard?tab=wards"
                                          className="px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded font-semibold text-slate-700 flex items-center gap-1.5 transition-colors"
                                      >
                                          <Bed size={13} className="text-teal-700" />
                                          <span>Bed Occupancy: <b className="text-teal-700">{analytics?.occupancy?.occupancyRate ?? 0}%</b> ({analytics?.occupancy?.occupiedBeds ?? 0}/{analytics?.occupancy?.totalBeds ?? 0})</span>
                                      </Link>
                                  )}
                                  <button
                                      type="button"
                                      onClick={() => {
                                          const dateLabel = dateFilterType === 'range' ? `${startDate}_to_${endDate}` : selectedDate;
                                          const rows = [
                                              ['Celeris Hospital - Analytical Summary Report', dateLabel],
                                              ['Metric', 'Value'],
                                              ['OP Visits', String(kpis.newPatients + kpis.returningPatients)],
                                              ['IP Admissions', String(analytics?.patientFlow?.todayAdmissions ?? 0)],
                                              ['IP Discharges', String(analytics?.patientFlow?.todayDischarges ?? 0)],
                                              ['Bed Occupancy', `${analytics?.occupancy?.occupancyRate ?? 0}% (${analytics?.occupancy?.occupiedBeds ?? 0}/${analytics?.occupancy?.totalBeds ?? 0})`],
                                              ['Lab & Scan Orders', String(billCounts.labOrders)],
                                              ['Completed Labs', String(billCounts.completed)],
                                              ['Total Collection (INR)', String(kpis.income)],
                                          ];
                                          const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
                                          const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                                          const url = URL.createObjectURL(blob);
                                          const a = document.createElement('a');
                                          a.href = url;
                                          a.download = `hospital-analytics-${dateLabel}.csv`;
                                          a.click();
                                          URL.revokeObjectURL(url);
                                      }}
                                      className="px-3 py-1.5 bg-teal-700 hover:bg-teal-800 text-white rounded font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                                      title="Export Analytical Summary CSV"
                                  >
                                      <Download size={13} />
                                      <span>Export CSV</span>
                                  </button>
                                  <button
                                      type="button"
                                      onClick={() => window.print()}
                                      className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                                      title="Print Analytical Report"
                                  >
                                      <Printer size={13} />
                                      <span>Print</span>
                                  </button>
                              </div>
                            )}
                        </div>

                        {/* Doctor IP Admission Orders Alert Banner (Preserved) */}
                        {!isNurse && !isDoctor && pendingOrders.length > 0 && (hasIPAccess || isAdmin || isReceptionist) && (
                            <div className="bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-300 rounded-none p-3.5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-emerald-600 text-white flex items-center justify-center shrink-0 rounded-none shadow-2xs">
                                        <Bed size={19} />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <h3 className="font-bold text-slate-900 text-xs sm:text-sm">
                                                Doctor IP Admission Orders ({pendingOrders.length} Pending)
                                            </h3>
                                            <span className="text-[10px] font-bold bg-emerald-700 text-white px-2 py-0.5 rounded-none uppercase">
                                                Bed Allocation Required
                                            </span>
                                        </div>
                                        <p className="text-[11px] text-slate-600 mt-0.5">
                                            {pendingOrders.length} {pendingOrders.length === 1 ? 'patient' : 'patients'} advised for inpatient admission awaiting bed allocation.
                                        </p>
                                    </div>
                                </div>
                                <Link
                                    href="/ip/admissions/queue"
                                    className="px-3.5 py-2 bg-[#ea580c] hover:bg-orange-700 text-white text-xs font-bold rounded-none shadow-2xs flex items-center gap-1.5 shrink-0 transition-colors"
                                >
                                    <span>Allocate Bed &amp; Process</span>
                                    <ChevronRight size={14} />
                                </Link>
                            </div>
                        )}

                        {analyticsLoading && !analytics ? (
                            <DashboardSkeleton />
                        ) : activeDashTab === 'overview' && isLabRole ? (
                            <>
                                {/* Lab-Focused 4-Card KPIs */}
                                {(() => {
                                    const labTotal = analytics?.labStats?.total ?? billCounts.labOrders;
                                    const labPending = analytics?.labStats?.pending ?? Math.max(0, labTotal - billCounts.completed);
                                    const labCompleted = analytics?.labStats?.completed ?? billCounts.completed;
                                    const labCancelled = analytics?.labStats?.cancelled ?? 0;

                                    return (
                                        <>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                                                <Link
                                                    href="/diagnostics?status=ALL"
                                                    className="bg-white border border-slate-200 hover:border-sky-400 rounded p-3.5 shadow-2xs hover:shadow-md transition-all group"
                                                >
                                                    <div className="flex items-center justify-between mb-1.5">
                                                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Lab &amp; Scan Orders</span>
                                                        <span className="w-7 h-7 rounded bg-sky-50 text-sky-600 flex items-center justify-center">
                                                            <FlaskConical size={14} />
                                                        </span>
                                                    </div>
                                                    <p className="text-2xl font-black text-slate-900 font-mono group-hover:text-sky-700 transition-colors">
                                                        {labTotal}
                                                    </p>
                                                    <p className="text-[10px] text-slate-500 mt-0.5">Total diagnostic orders on selected date</p>
                                                </Link>

                                                <Link
                                                    href="/diagnostics?status=PENDING"
                                                    className="bg-white border border-slate-200 hover:border-amber-400 rounded p-3.5 shadow-2xs hover:shadow-md transition-all group"
                                                >
                                                    <div className="flex items-center justify-between mb-1.5">
                                                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Pending Labs</span>
                                                        <span className="w-7 h-7 rounded bg-amber-50 text-amber-600 flex items-center justify-center">
                                                            <Activity size={14} />
                                                        </span>
                                                    </div>
                                                    <p className="text-2xl font-black text-amber-700 font-mono">
                                                        {labPending}
                                                    </p>
                                                    <p className="text-[10px] text-slate-500 mt-0.5">Awaiting sample / report entry</p>
                                                </Link>

                                                <Link
                                                    href="/diagnostics?status=COMPLETED"
                                                    className="bg-white border border-slate-200 hover:border-emerald-400 rounded p-3.5 shadow-2xs hover:shadow-md transition-all group"
                                                >
                                                    <div className="flex items-center justify-between mb-1.5">
                                                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Completed Labs</span>
                                                        <span className="w-7 h-7 rounded bg-emerald-50 text-emerald-700 flex items-center justify-center">
                                                            <CheckCircle2 size={14} />
                                                        </span>
                                                    </div>
                                                    <p className="text-2xl font-black text-emerald-700 font-mono">
                                                        {labCompleted}
                                                    </p>
                                                    <p className="text-[10px] text-slate-500 mt-0.5">Reports verified &amp; completed</p>
                                                </Link>

                                                <Link
                                                    href="/diagnostics?status=CANCELLED"
                                                    className="bg-white border border-slate-200 hover:border-rose-400 rounded p-3.5 shadow-2xs hover:shadow-md transition-all group"
                                                >
                                                    <div className="flex items-center justify-between mb-1.5">
                                                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Cancelled Labs</span>
                                                        <span className="w-7 h-7 rounded bg-rose-50 text-rose-600 flex items-center justify-center">
                                                            <XCircle size={14} />
                                                        </span>
                                                    </div>
                                                    <p className="text-2xl font-black text-rose-700 font-mono">
                                                        {labCancelled}
                                                    </p>
                                                    <p className="text-[10px] text-slate-500 mt-0.5">Cancelled diagnostic requests</p>
                                                </Link>
                                            </div>

                                            {/* Lab Analytics Charts + Daily Lab Counters */}
                                            <div className="flex flex-col xl:flex-row gap-4 items-stretch">
                                                <div className="flex-1 min-w-0 grid grid-cols-1 md:grid-cols-3 gap-4">
                                                    <div className="bg-white border border-slate-200 rounded-none p-4 shadow-2xs">
                                                        <div className="flex items-center justify-between mb-3">
                                                            <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">Top 5 Tests</h3>
                                                            <span className="text-[10px] font-semibold text-slate-400">Diagnostics</span>
                                                        </div>
                                                        <DashboardDonutChart items={analytics?.topTests || []} centerLabel="Tests" />
                                                    </div>

                                                    <div className="bg-white border border-slate-200 rounded-none p-4 shadow-2xs">
                                                        <div className="flex items-center justify-between mb-3">
                                                            <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">Lab Order Status</h3>
                                                            <span className="text-[10px] font-semibold text-slate-400">Breakdown</span>
                                                        </div>
                                                        <DashboardDonutChart
                                                            items={[
                                                                ...(labCompleted > 0 ? [{ name: 'Completed', count: labCompleted, color: '#0d9488' }] : []),
                                                                ...(labPending > 0 ? [{ name: 'Pending', count: labPending, color: '#f59e0b' }] : []),
                                                                ...(labCancelled > 0 ? [{ name: 'Cancelled', count: labCancelled, color: '#e11d48' }] : []),
                                                            ]}
                                                            centerLabel="Labs"
                                                        />
                                                    </div>

                                                    <div className="bg-white border border-slate-200 rounded-none p-4 shadow-2xs">
                                                        <div className="flex items-center justify-between mb-3">
                                                            <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">Tests by Category</h3>
                                                            <span className="text-[10px] font-semibold text-slate-400">Volume</span>
                                                        </div>
                                                        <DashboardBarChart
                                                            items={analytics?.labByCategory || []}
                                                            emptyText="No lab categories recorded"
                                                        />
                                                    </div>
                                                </div>

                                                <div className="w-full xl:w-52 shrink-0 bg-white border border-slate-200 rounded-none p-3.5 shadow-2xs flex flex-col justify-between gap-3">
                                                    <div>
                                                        <h3 className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-2.5">
                                                            Daily Lab Counters
                                                        </h3>
                                                        <div className="grid grid-cols-2 xl:grid-cols-1 gap-2">
                                                            <Link href="/diagnostics?status=ALL" className="flex items-center justify-between p-2 rounded-none bg-slate-50 hover:bg-sky-50 border border-slate-100 transition-colors">
                                                                <span className="text-[11px] font-semibold text-slate-700">Lab Orders</span>
                                                                <span className="text-sm font-black font-mono text-sky-700">{labTotal}</span>
                                                            </Link>
                                                            <Link href="/diagnostics?status=PENDING" className="flex items-center justify-between p-2 rounded-none bg-amber-50/70 hover:bg-amber-100/70 border border-amber-200/60 transition-colors">
                                                                <span className="text-[11px] font-semibold text-amber-900">Pending</span>
                                                                <span className="text-sm font-black font-mono text-amber-700">{labPending}</span>
                                                            </Link>
                                                            <Link href="/diagnostics?status=COMPLETED" className="flex items-center justify-between p-2 rounded-none bg-emerald-50/70 hover:bg-emerald-100/70 border border-emerald-200/60 transition-colors">
                                                                <span className="text-[11px] font-semibold text-emerald-900 flex items-center gap-1">
                                                                    <CheckCircle2 size={11} /> Done Labs
                                                                </span>
                                                                <span className="text-sm font-black font-mono text-emerald-700">{labCompleted}</span>
                                                            </Link>
                                                            <Link href="/diagnostics?status=CANCELLED" className="flex items-center justify-between p-2 rounded-none bg-rose-50/70 hover:bg-rose-100/70 border border-rose-200/60 transition-colors">
                                                                <span className="text-[11px] font-semibold text-rose-900 flex items-center gap-1">
                                                                    <XCircle size={11} /> Cancelled
                                                                </span>
                                                                <span className="text-sm font-black font-mono text-rose-700">{labCancelled}</span>
                                                            </Link>
                                                        </div>
                                                    </div>

                                                    <Link
                                                        href="/diagnostics"
                                                        className="w-full py-2 px-3 bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-bold rounded-none transition-colors flex items-center justify-center gap-1.5"
                                                    >
                                                        <FlaskConical size={12} />
                                                        <span>Open Diagnostics &amp; Lab</span>
                                                    </Link>
                                                </div>
                                            </div>
                                        </>
                                    );
                                })()}
                            </>
                        ) : activeDashTab === 'overview' && isDoctor ? (
                            <>
                                {/* Doctor-Focused 3-Card Clinical KPIs + IP Discharge Approval Queue */}
                                {(() => {
                                    const activeIpPatients = Number(
                                        (analytics as any)?.sidebarCounts?.inPatientServices ??
                                        analytics?.occupancy?.occupiedBeds ??
                                        0
                                    );
                                    const opVisitCount = doctorOpVisitCount !== null
                                        ? doctorOpVisitCount
                                        : (kpis.newPatients + kpis.returningPatients);
                                    const dischargePendingList: any[] = Array.isArray((analytics as any)?.dischargePendingAdmissions)
                                        ? (analytics as any).dischargePendingAdmissions
                                        : [];

                                    return (
                                        <>
                                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                                                <Link
                                                    href="/op/visits"
                                                    className="bg-white border border-slate-200 hover:border-teal-400 rounded p-3.5 shadow-2xs hover:shadow-md transition-all group"
                                                >
                                                    <div className="flex items-center justify-between mb-1.5">
                                                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">OP Visits</span>
                                                        <span className="w-7 h-7 rounded bg-teal-50 text-teal-700 flex items-center justify-center">
                                                            <Stethoscope size={14} />
                                                        </span>
                                                    </div>
                                                    <p className="text-2xl font-black text-slate-900 font-mono group-hover:text-teal-700 transition-colors">
                                                        {opVisitCount}
                                                    </p>
                                                    <p className="text-[10px] text-slate-500 mt-0.5">Your appointed OP patients</p>
                                                </Link>

                                                <Link
                                                    href="/ip/dashboard"
                                                    className="bg-white border border-slate-200 hover:border-indigo-400 rounded p-3.5 shadow-2xs hover:shadow-md transition-all group"
                                                >
                                                    <div className="flex items-center justify-between mb-1.5">
                                                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">IP Patients</span>
                                                        <span className="w-7 h-7 rounded bg-indigo-50 text-indigo-600 flex items-center justify-center">
                                                            <Bed size={14} />
                                                        </span>
                                                    </div>
                                                    <p className="text-2xl font-black text-slate-900 font-mono group-hover:text-indigo-700 transition-colors">
                                                        {activeIpPatients}
                                                    </p>
                                                    <p className="text-[10px] text-slate-500 mt-0.5">
                                                        Active inpatients ({analytics?.patientFlow?.todayAdmissions ?? 0} admitted today)
                                                    </p>
                                                </Link>

                                                <a
                                                    href="#doctor-discharge-approval"
                                                    className="bg-white border border-slate-200 hover:border-amber-400 rounded p-3.5 shadow-2xs hover:shadow-md transition-all group"
                                                >
                                                    <div className="flex items-center justify-between mb-1.5">
                                                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">IP Discharge Pending</span>
                                                        <span className="w-7 h-7 rounded bg-amber-50 text-amber-700 flex items-center justify-center">
                                                            <Clock size={14} />
                                                        </span>
                                                    </div>
                                                    <p className="text-2xl font-black text-amber-700 font-mono">
                                                        {dischargePendingList.length}
                                                    </p>
                                                    <p className="text-[10px] text-slate-500 mt-0.5">Nurse-initiated discharge approvals</p>
                                                </a>
                                            </div>

                                            {/* IP Discharge Approval Screen + Daily Clinical Counters */}
                                            <div className="flex flex-col xl:flex-row gap-4 items-stretch">
                                                <div
                                                    id="doctor-discharge-approval"
                                                    className="flex-1 min-w-0 bg-white border border-slate-200 rounded-none p-4 shadow-2xs flex flex-col"
                                                >
                                                    <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
                                                        <div className="flex items-center gap-2">
                                                            <Clock size={15} className="text-amber-600" />
                                                            <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                                                                IP Discharge Pending — Doctor Approval
                                                            </h3>
                                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-800 border border-teal-200">
                                                                {dischargePendingList.length}
                                                            </span>
                                                        </div>
                                                        <Link
                                                            href="/ip/dashboard"
                                                            className="text-[11px] font-bold text-teal-700 hover:underline"
                                                        >
                                                            View All Inpatients &rarr;
                                                        </Link>
                                                    </div>

                                                    {dischargePendingList.length === 0 ? (
                                                        <div className="flex-1 flex flex-col items-center justify-center py-8 text-center text-slate-400">
                                                            <CheckCircle2 size={24} className="text-emerald-500 mb-2" />
                                                            <p className="text-xs font-semibold text-slate-600">No nurse-initiated discharge requests pending approval</p>
                                                            <p className="text-[11px] text-slate-400 mt-0.5">When a nurse initiates a patient discharge, it will appear here for your approval.</p>
                                                        </div>
                                                    ) : (
                                                        <div className="overflow-x-auto">
                                                            <table className="w-full text-left border-collapse text-xs">
                                                                <thead>
                                                                    <tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-500 bg-slate-50">
                                                                        <th className="py-2 px-2.5">Patient</th>
                                                                        <th className="py-2 px-2.5">Ward / Bed</th>
                                                                        <th className="py-2 px-2.5">Initiated By</th>
                                                                        <th className="py-2 px-2.5">Diagnosis</th>
                                                                        <th className="py-2 px-2.5 text-right">Action</th>
                                                                    </tr>
                                                                </thead>
                                                                <tbody className="divide-y divide-slate-100">
                                                                    {dischargePendingList.map((adm) => {
                                                                        const match = String(adm.notes || '').match(/\[DISCHARGE_PENDING:([^|\]]+)(?:\|([^\]]+))?\]/);
                                                                        const requestedBy = match?.[1] || 'Staff Nurse';
                                                                        const requestedAt = match?.[2] ? new Date(match[2]).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
                                                                        const patientName = `${adm.patient?.firstName || ''} ${adm.patient?.lastName || ''}`.trim() || 'Patient';
                                                                        const cleanDiag = String(adm.diagnosis || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
                                                                        return (
                                                                            <tr key={adm.id} className="hover:bg-slate-50">
                                                                                <td className="py-2.5 px-2.5">
                                                                                    <div className="font-bold text-slate-900">{patientName}</div>
                                                                                    <div className="text-[10px] font-mono text-slate-500">
                                                                                        {adm.patient?.patientId || adm.admissionNumber} · {adm.patient?.age || '-'}Y {adm.patient?.gender?.[0] || ''}
                                                                                    </div>
                                                                                </td>
                                                                                <td className="py-2.5 px-2.5 text-slate-700 font-medium">
                                                                                    <div>{adm.ward?.wardName || 'Ward'}</div>
                                                                                    <div className="text-[10px] font-mono text-slate-500">{adm.roomNumber || '-'} · {adm.bedNumber || '-'}</div>
                                                                                </td>
                                                                                <td className="py-2.5 px-2.5">
                                                                                    <div className="font-semibold text-amber-800">{requestedBy}</div>
                                                                                    {requestedAt && <div className="text-[10px] text-slate-500">{requestedAt}</div>}
                                                                                </td>
                                                                                <td className="py-2.5 px-2.5 max-w-[200px] truncate text-slate-600" title={cleanDiag}>
                                                                                    {cleanDiag || '-'}
                                                                                </td>
                                                                                <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                                                                                    <div className="inline-flex items-center gap-1.5">
                                                                                        <Link
                                                                                            href={`/ip/admissions/${adm.id}?tab=discharge&returnUrl=/dashboard`}
                                                                                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[11px] font-bold transition-colors"
                                                                                        >
                                                                                            Review
                                                                                        </Link>
                                                                                        <button
                                                                                            type="button"
                                                                                            disabled={approvingDischargeId === adm.id}
                                                                                            onClick={() => handleApproveDischarge(adm.id, patientName)}
                                                                                            className="px-2.5 py-1 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white rounded text-[11px] font-bold transition-colors cursor-pointer"
                                                                                        >
                                                                                            {approvingDischargeId === adm.id ? 'Approving...' : 'Approve'}
                                                                                        </button>
                                                                                    </div>
                                                                                </td>
                                                                            </tr>
                                                                        );
                                                                    })}
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="w-full xl:w-52 shrink-0 bg-white border border-slate-200 rounded-none p-3.5 shadow-2xs flex flex-col justify-between gap-3">
                                                    <div>
                                                        <h3 className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-2.5">
                                                            Daily Clinical Counters
                                                        </h3>
                                                        <div className="grid grid-cols-2 xl:grid-cols-1 gap-2">
                                                            <Link href="/op/visits" className="flex items-center justify-between p-2 rounded-none bg-slate-50 hover:bg-teal-50 border border-slate-100 transition-colors">
                                                                <span className="text-[11px] font-semibold text-slate-700">OP Visits</span>
                                                                <span className="text-sm font-black font-mono text-teal-700">{opVisitCount}</span>
                                                            </Link>
                                                            <Link href="/ip/dashboard" className="flex items-center justify-between p-2 rounded-none bg-slate-50 hover:bg-indigo-50 border border-slate-100 transition-colors">
                                                                <span className="text-[11px] font-semibold text-slate-700">IP Patients</span>
                                                                <span className="text-sm font-black font-mono text-indigo-700">{activeIpPatients}</span>
                                                            </Link>
                                                            <a href="#doctor-discharge-approval" className="flex items-center justify-between p-2 rounded-none bg-amber-50/70 hover:bg-amber-100/70 border border-amber-200/60 transition-colors">
                                                                <span className="text-[11px] font-semibold text-amber-900">Discharge Pending</span>
                                                                <span className="text-sm font-black font-mono text-amber-700">{dischargePendingList.length}</span>
                                                            </a>
                                                        </div>
                                                    </div>

                                                    <button
                                                        type="button"
                                                        onClick={() => setActiveDashTab('recent')}
                                                        className="w-full py-2 px-3 bg-slate-900 hover:bg-teal-800 text-white text-[11px] font-bold rounded-none transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                                                    >
                                                        <Users size={12} />
                                                        <span>Recent Patients</span>
                                                    </button>
                                                </div>
                                            </div>
                                        </>
                                    );
                                })()}
                            </>
                        ) : activeDashTab === 'overview' ? (
                            <>
                                {/* Simple Hospital Summary KPIs */}
                                <div className={`grid grid-cols-1 sm:grid-cols-2 ${isReceptionist ? 'lg:grid-cols-2' : 'lg:grid-cols-4'} gap-3.5`}>
                                    <Link
                                        href="/op/visits"
                                        className="bg-white border border-slate-200 hover:border-teal-400 rounded p-3.5 shadow-2xs hover:shadow-md transition-all group"
                                    >
                                        <div className="flex items-center justify-between mb-1.5">
                                            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">OP Visits</span>
                                            <span className="w-7 h-7 rounded bg-teal-50 text-teal-700 flex items-center justify-center">
                                                <Stethoscope size={14} />
                                            </span>
                                        </div>
                                        <p className="text-2xl font-black text-slate-900 font-mono group-hover:text-teal-700 transition-colors">
                                            {kpis.newPatients + kpis.returningPatients}
                                        </p>
                                        <p className="text-[10px] text-slate-500 mt-0.5">Outpatient visits on selected date</p>
                                    </Link>

                                    <Link
                                        href="/ip/dashboard"
                                        className="bg-white border border-slate-200 hover:border-indigo-400 rounded p-3.5 shadow-2xs hover:shadow-md transition-all group"
                                    >
                                        <div className="flex items-center justify-between mb-1.5">
                                            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">IP Admissions</span>
                                            <span className="w-7 h-7 rounded bg-indigo-50 text-indigo-600 flex items-center justify-center">
                                                <Bed size={14} />
                                            </span>
                                        </div>
                                        <p className="text-2xl font-black text-slate-900 font-mono group-hover:text-indigo-700 transition-colors">
                                            {Number((analytics as any)?.sidebarCounts?.inPatientServices ?? analytics?.occupancy?.occupiedBeds ?? 0)}
                                        </p>
                                        <p className="text-[10px] text-slate-500 mt-0.5">
                                            {analytics?.occupancy?.occupiedBeds ?? 0}/{analytics?.occupancy?.totalBeds ?? 0} beds occupied ({analytics?.occupancy?.occupancyRate ?? 0}%)
                                        </p>
                                    </Link>

                                    {!isReceptionist && (
                                        <Link
                                            href="/diagnostics"
                                            className="bg-white border border-slate-200 hover:border-sky-400 rounded p-3.5 shadow-2xs hover:shadow-md transition-all group"
                                        >
                                            <div className="flex items-center justify-between mb-1.5">
                                                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Lab &amp; Scans</span>
                                                <span className="w-7 h-7 rounded bg-sky-50 text-sky-600 flex items-center justify-center">
                                                    <FlaskConical size={14} />
                                                </span>
                                            </div>
                                            <p className="text-2xl font-black text-slate-900 font-mono group-hover:text-sky-700 transition-colors">
                                                {billCounts.labOrders}
                                            </p>
                                            <p className="text-[10px] text-slate-500 mt-0.5">{billCounts.completed} completed</p>
                                        </Link>
                                    )}

                                    {!isReceptionist && (
                                        <Link
                                            href="/op/daily-collection"
                                            className="bg-white border border-slate-200 hover:border-emerald-400 rounded p-3.5 shadow-2xs hover:shadow-md transition-all group"
                                        >
                                            <div className="flex items-center justify-between mb-1.5">
                                                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Total Collection</span>
                                                <span className="w-7 h-7 rounded bg-emerald-50 text-emerald-700 flex items-center justify-center">
                                                    <IndianRupee size={14} />
                                                </span>
                                            </div>
                                            <p className="text-2xl font-black text-emerald-700 font-mono">
                                                ₹{kpis.income.toLocaleString('en-IN')}
                                            </p>
                                            <p className="text-[10px] text-slate-500 mt-0.5">OP, IP &amp; Lab revenue collected</p>
                                        </Link>
                                    )}
                                </div>

                                {/* Analytics Grid + Right Live Activity Strip */}
                                <div className="flex flex-col xl:flex-row gap-4 items-stretch">
                                    <div className="flex-1 min-w-0 space-y-4">
                                        {/* Row 1: Top 5 Ranked Bars (Hide Top 5 Tests, Top 5 Medicines & Income Breakdown for Receptionist) */}
                                        {isReceptionist ? (
                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                                <div className="bg-white border border-slate-200 rounded-none p-4 shadow-2xs">
                                                    <div className="flex items-center justify-between mb-3">
                                                        <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">Top 5 Consultants</h3>
                                                        <span className="text-[10px] font-semibold text-slate-400">By Visits</span>
                                                    </div>
                                                    <DashboardDonutChart items={analytics?.topConsultants || []} centerLabel="Visits" />
                                                </div>
                                                <div className="bg-white border border-slate-200 rounded-none p-4 shadow-2xs">
                                                    <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide mb-2">Appointments</h3>
                                                    <DashboardDonutChart items={apptPieData} centerLabel="Appts" />
                                                </div>
                                                <div className="bg-white border border-slate-200 rounded-none p-4 shadow-2xs">
                                                    <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide mb-2">IP &amp; Bed Stats</h3>
                                                    <DashboardDonutChart items={ipPieData} centerLabel="Beds/IP" />
                                                </div>
                                            </div>
                                        ) : (
                                            <>
                                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                                    <div className="bg-white border border-slate-200 rounded-none p-4 shadow-2xs">
                                                        <div className="flex items-center justify-between mb-3">
                                                            <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">Top 5 Consultants</h3>
                                                            <span className="text-[10px] font-semibold text-slate-400">By Visits</span>
                                                        </div>
                                                        <DashboardDonutChart items={analytics?.topConsultants || []} centerLabel="Visits" />
                                                    </div>
                                                    <div className="bg-white border border-slate-200 rounded-none p-4 shadow-2xs">
                                                        <div className="flex items-center justify-between mb-3">
                                                            <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">Top 5 Tests</h3>
                                                            <span className="text-[10px] font-semibold text-slate-400">Diagnostics</span>
                                                        </div>
                                                        <DashboardDonutChart items={analytics?.topTests || []} centerLabel="Tests" />
                                                    </div>
                                                    <div className="bg-white border border-slate-200 rounded-none p-4 shadow-2xs">
                                                        <div className="flex items-center justify-between mb-3">
                                                            <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">Top 5 Medicines</h3>
                                                            <span className="text-[10px] font-semibold text-slate-400">Prescribed</span>
                                                        </div>
                                                        <DashboardDonutChart items={analytics?.topMedicines || []} centerLabel="Meds" />
                                                    </div>
                                                </div>

                                                {/* Row 2: Modern Ring Charts */}
                                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                                    <div className="bg-white border border-slate-200 rounded-none p-4 shadow-2xs">
                                                        <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide mb-2">Appointments</h3>
                                                        <DashboardDonutChart items={apptPieData} centerLabel="Appts" />
                                                    </div>
                                                    <div className="bg-white border border-slate-200 rounded-none p-4 shadow-2xs">
                                                        <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide mb-2">IP &amp; Bed Stats</h3>
                                                        <DashboardDonutChart items={ipPieData} centerLabel="Beds/IP" />
                                                    </div>
                                                    <div className="bg-white border border-slate-200 rounded-none p-4 shadow-2xs">
                                                        <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide mb-2">Income Breakdown</h3>
                                                        <DashboardDonutChart items={incomePieData} valuePrefix="₹" centerLabel="Revenue" />
                                                    </div>
                                                </div>
                                            </>
                                        )}
                                    </div>

                                    {/* Right Live Counter Strip */}
                                    <div className="w-full xl:w-48 shrink-0 bg-white border border-slate-200 rounded-none p-3.5 shadow-2xs flex flex-col justify-between gap-3">
                                        <div>
                                            <h3 className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-2.5">
                                                Daily Counters
                                            </h3>
                                            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-1 gap-2">
                                                <Link href="/op/visits" className="flex items-center justify-between p-2 rounded-none bg-slate-50 hover:bg-teal-50 border border-slate-100 transition-colors">
                                                    <span className="text-[11px] font-semibold text-slate-700">OP Visits</span>
                                                    <span className="text-sm font-black font-mono text-teal-700">{billCounts.opBills}</span>
                                                </Link>
                                                <Link href="/billing/investigation?type=IP" className="flex items-center justify-between p-2 rounded-none bg-slate-50 hover:bg-indigo-50 border border-slate-100 transition-colors">
                                                    <span className="text-[11px] font-semibold text-slate-700">IP Bills</span>
                                                    <span className="text-sm font-black font-mono text-indigo-700">{billCounts.ipBills}</span>
                                                </Link>
                                                {!isReceptionist && (
                                                    <Link href="/diagnostics" className="flex items-center justify-between p-2 rounded-none bg-slate-50 hover:bg-sky-50 border border-slate-100 transition-colors">
                                                        <span className="text-[11px] font-semibold text-slate-700">Lab Orders</span>
                                                        <span className="text-sm font-black font-mono text-sky-700">{billCounts.labOrders}</span>
                                                    </Link>
                                                )}
                                                <Link href="/billing/invoices" className="flex items-center justify-between p-2 rounded-none bg-amber-50/70 hover:bg-amber-100/70 border border-amber-200/60 transition-colors">
                                                    <span className="text-[11px] font-semibold text-amber-900">Pending</span>
                                                    <span className="text-sm font-black font-mono text-amber-700">{billCounts.pending}</span>
                                                </Link>
                                                {!isReceptionist && (
                                                    <Link href="/diagnostics" className="flex items-center justify-between p-2 rounded-none bg-emerald-50/70 hover:bg-emerald-100/70 border border-emerald-200/60 transition-colors">
                                                        <span className="text-[11px] font-semibold text-emerald-900 flex items-center gap-1">
                                                            <CheckCircle2 size={11} /> Done Labs
                                                        </span>
                                                        <span className="text-sm font-black font-mono text-emerald-700">{billCounts.completed}</span>
                                                    </Link>
                                                )}
                                                <div className="flex items-center justify-between p-2 rounded-none bg-rose-50/70 border border-rose-200/60">
                                                    <span className="text-[11px] font-semibold text-rose-900 flex items-center gap-1">
                                                        <XCircle size={11} /> Cancelled
                                                    </span>
                                                    <span className="text-sm font-black font-mono text-rose-700">{billCounts.cancelled}</span>
                                                </div>
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => setActiveDashTab('recent')}
                                            className="w-full py-2 px-3 bg-slate-900 hover:bg-teal-800 text-white text-[11px] font-bold rounded-none transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                                        >
                                            <Users size={12} />
                                            <span>Recent Patients</span>
                                        </button>
                                    </div>
                                </div>
                            </>
                        ) : activeDashTab === 'wards' ? (
                            <div className="space-y-4">
                                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
                                    <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider mb-3">
                                        Ward &amp; Bed Occupancy Breakdown
                                    </h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                        {(analytics?.wardStats || []).map(w => (
                                            <div key={w.id} className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                                                <div className="flex items-center justify-between mb-1">
                                                    <span className="text-xs font-bold text-slate-900">{w.name}</span>
                                                    <span className="text-[10px] font-bold px-1.5 py-0.5 bg-teal-50 text-teal-800 border border-teal-200 rounded">
                                                        {w.occupancyRate}%
                                                    </span>
                                                </div>
                                                <p className="text-[11px] text-slate-600 mb-2">
                                                    {w.occupiedBeds} / {w.totalBeds} Beds Occupied
                                                </p>
                                                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                                                    <div className="h-full bg-teal-700 rounded-full" style={{ width: `${w.occupancyRate}%` }} />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
                                    <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider mb-3">
                                        Active IP Load by Consultant
                                    </h3>
                                    {(analytics?.topDoctors || []).length === 0 ? (
                                        <p className="text-xs text-slate-500 italic">No active inpatient admissions recorded.</p>
                                    ) : (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                            {(analytics?.topDoctors || []).map(doc => (
                                                <div key={doc.id} className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                                                    <div>
                                                        <p className="text-xs font-bold text-slate-900">Dr. {doc.firstName} {doc.lastName}</p>
                                                        <p className="text-[10px] text-slate-500">{doc.specialization || 'General'}</p>
                                                    </div>
                                                    <span className="px-2.5 py-0.5 bg-teal-700 text-white text-xs font-bold rounded-full font-mono">
                                                        {doc.patientCount} IP
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <RecentPatientsCard hideWorkspace={isLabRole || !hasPatientsAccess} />
                        )}
                    </div>
                </main>
            </div>
        </div>
    );
}
