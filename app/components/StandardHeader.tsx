'use client';

import { useEffect, useState, useMemo } from 'react';
import { RefreshCw, LogOut, Stethoscope, Shield, User, ArrowLeft, Calendar } from 'lucide-react';
import { getHospitalCurrentTime, getHospitalFormattedDate } from '@/lib/utils/time';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { authService, AuthUser } from '@/lib/services/auth.service';
import ModuleGlobalSearch from '@/app/components/ModuleGlobalSearch';

interface StandardHeaderProps {
    title?: string;
    description?: string;
    onSync?: () => void;
    isSyncing?: boolean;
}

export default function StandardHeader({
    title,
    description,
    onSync,
    isSyncing = false
}: StandardHeaderProps) {
    const router = useRouter();
    const pathname = usePathname();
    const isDashboardPage = pathname === '/dashboard';
    const [currentTime, setCurrentTime] = useState(new Date());
    const [timeTick, setTimeTick] = useState(0);
    const [isMounted, setIsMounted] = useState(false);
    const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
    useEffect(() => {
        setIsMounted(true);
        const user = authService.getCurrentUser();
        if (user) {
            setCurrentUser(user);
        }
        // Fetch fresh user profile from server (throttled to at most once per 60s across navigations)
        const lastAuthCheck = typeof window !== 'undefined' ? sessionStorage.getItem('last_header_auth_check') : null;
        const now = Date.now();
        if (!lastAuthCheck || now - parseInt(lastAuthCheck, 10) > 60000) {
            fetch('/api/auth/me')
                .then(res => res.json())
                .then(data => {
                    if (data.success && data.user) {
                        setCurrentUser(data.user);
                        try {
                            localStorage.setItem('hms_user', JSON.stringify(data.user));
                            sessionStorage.setItem('last_header_auth_check', String(Date.now()));
                        } catch { }
                    }
                })
                .catch(() => { });
        }
        // Sync Hospital Timezone & Clinical Clock Configuration once per 5 minutes
        const lastTimeSync = typeof window !== 'undefined' ? sessionStorage.getItem('last_hospital_time_sync') : null;
        if (!lastTimeSync || now - parseInt(lastTimeSync, 10) > 300000) {
            fetch('/api/admin/hospital-settings')
                .then(res => res.json())
                .then(res => {
                    const ts = res?.data?.time_settings;
                    if (res?.success && ts) {
                        try {
                            if (ts.timezone) localStorage.setItem('hospital_timezone', ts.timezone);
                            if (ts.timeFormat) localStorage.setItem('hospital_time_format', ts.timeFormat);
                            if (ts.dateFormat) localStorage.setItem('hospital_date_format', ts.dateFormat);
                            sessionStorage.setItem('last_hospital_time_sync', String(Date.now()));
                            setTimeTick(t => t + 1);
                        } catch { }
                    }
                })
                .catch(() => { });
        }
        const handleTimeConfigUpdated = () => setTimeTick(t => t + 1);
        window.addEventListener('hospital-time-config-updated', handleTimeConfigUpdated);
        const timer = setInterval(() => {
            setCurrentTime(new Date());
        }, 10000);
        return () => {
            clearInterval(timer);
            window.removeEventListener('hospital-time-config-updated', handleTimeConfigUpdated);
        };
    }, []);
    const userDisplay = useMemo(() => {
        if (!currentUser) return null;
        const role = currentUser.role?.toUpperCase();
        const priv = currentUser.privilege?.toUpperCase();
        const username = currentUser.username;
        const fullName = currentUser.fullName?.trim();
        const isDoc = role === 'DOCTOR' || priv === 'DOCTOR' || priv === 'CONSULTANT';
        const isAdm = role === 'ADMIN' || priv === 'ADMIN' || username?.toLowerCase() === 'admin';
        let name = '';
        let roleBadge = '';
        if (isDoc) {
            if (currentUser.doctorInfo?.firstName) {
                const docName = `${currentUser.doctorInfo.firstName} ${currentUser.doctorInfo.lastName || ''}`.trim();
                name = docName.toLowerCase().startsWith('dr.') || docName.toLowerCase().startsWith('dr ') ? docName : `Dr. ${docName}`;
            } else if (fullName) {
                name = fullName.toLowerCase().startsWith('dr.') || fullName.toLowerCase().startsWith('dr ') ? fullName : `Dr. ${fullName}`;
            } else {
                name = username.toLowerCase().startsWith('dr.') || username.toLowerCase().startsWith('dr ') ? username : `Dr. ${username}`;
            }
            roleBadge = 'Doctor';
        } else if (isAdm) {
            name = fullName || (username?.toLowerCase() === 'admin' ? 'Administrator' : `${username}`);
            roleBadge = 'Admin';
        } else {
            name = fullName || username;
            roleBadge = priv || role || 'Staff';
        }
        return { name, roleBadge, isDoc, isAdm };
    }, [currentUser]);
    const formatTime = (date: Date) => {
        void timeTick;
        return getHospitalCurrentTime(date);
    };
    const formatHeaderDate = (date: Date) => {
        void timeTick;
        return getHospitalFormattedDate(date);
    };

    const handleLogout = async () => {
        await authService.logout();
        window.location.href = '/login';
    };

    return (
        <header className="w-full bg-white/95 backdrop-blur-md h-14 flex items-center justify-between px-3 sm:px-5 sticky top-0 z-30 border-t-2 border-t-teal-700 border-b border-slate-200 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            {/* Brand */}
            <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
                <Link
                    href="/dashboard"
                    className="flex items-center gap-2.5 group"
                    title="Return to Main Dashboard"
                >
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-700 to-teal-800 text-white text-xs font-black flex items-center justify-center shadow-xs group-hover:from-teal-800 group-hover:to-teal-900 transition-all">
                        CH
                    </div>
                    <div className="flex flex-col leading-tight">
                        <span className="text-slate-900 text-xs sm:text-sm font-extrabold tracking-tight">
                            Celeris Hospital
                        </span>
                        <span className="text-[9px] font-bold uppercase tracking-wider text-teal-700 hidden sm:block">
                            {title || 'Hospital Management'}
                        </span>
                    </div>
                </Link>
                {title && (
                    <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded-md bg-teal-50 border border-teal-200 text-teal-800 text-[11px] font-semibold" title={description}>
                        {title}
                    </span>
                )}
            </div>

            {/* Global Module Search */}
            <div className="hidden md:flex flex-1 max-w-sm lg:max-w-md mx-3 lg:mx-6 shrink">
                <ModuleGlobalSearch />
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                {/* Time & Date Chip */}
                {isMounted && (
                    <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 border border-slate-200/80 rounded-lg text-[11px] text-slate-600 font-semibold font-mono">
                        <Calendar size={12} className="text-teal-700 shrink-0" />
                        <span>{formatTime(currentTime)} • {formatHeaderDate(currentTime)}</span>
                    </div>
                )}

                {/* Live sync pill */}
                <button
                    onClick={onSync}
                    disabled={isSyncing}
                    className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50/90 border border-emerald-200 rounded-lg px-2.5 py-1.5 hover:bg-emerald-100 transition-colors disabled:opacity-50 cursor-pointer shrink-0"
                    title="Real-time data sync"
                >
                    {isSyncing ? (
                        <RefreshCw size={11} className="animate-spin text-emerald-700" />
                    ) : (
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    )}
                    <span className="hidden sm:inline">{isSyncing ? 'Syncing...' : 'Live Sync'}</span>
                </button>

                {/* Logged In User Pill */}
                {isMounted && userDisplay && (
                    <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-lg">
                        <div className={`w-6 h-6 rounded-md flex items-center justify-center text-white shrink-0 ${userDisplay.isAdm ? 'bg-teal-700' : userDisplay.isDoc ? 'bg-teal-600' : 'bg-slate-700'
                            }`}>
                            {userDisplay.isDoc ? <Stethoscope size={12} /> : userDisplay.isAdm ? <Shield size={12} /> : <User size={12} />}
                        </div>
                        <div className="flex flex-col text-left leading-none max-w-[90px] xs:max-w-[125px] sm:max-w-[155px]">
                            <span className="text-[11px] sm:text-xs font-bold text-slate-900 tracking-tight truncate">
                                {userDisplay.name}
                            </span>
                            <span className="text-[8px] sm:text-[9px] font-extrabold uppercase tracking-wider mt-0.5 truncate text-teal-700">
                                {userDisplay.roleBadge}
                            </span>
                        </div>
                    </div>
                )}

                {/* Return to Dashboard Button (Right Side) */}
                {!isDashboardPage && (
                    <Link
                        href="/dashboard"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-700 text-teal-800 hover:text-white border border-teal-200 hover:border-teal-700 text-xs font-bold transition-colors shrink-0"
                        title="Return to Dashboard"
                    >
                        <ArrowLeft size={13} />
                        <span className="hidden sm:inline">Dashboard</span>
                    </Link>
                )}

                {/* Logout Button */}
                <button
                    onClick={handleLogout}
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-rose-700 border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white hover:bg-rose-50 hover:border-rose-200 transition-colors cursor-pointer shrink-0"
                    title="Logout"
                >
                    <LogOut size={13} />
                    <span className="hidden sm:inline">Logout</span>
                </button>
            </div>
        </header>
    );
}