'use client';
import { useState, useEffect } from 'react';
import { format, addDays, subDays } from 'date-fns';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, CheckCircle, AlertCircle, RotateCw, Phone, ArrowUpRight, MapPin, ArrowLeft, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import PatientQuickView from '@/app/components/patient-hub/PatientQuickView';
import { followupService, PatientFollowUp } from '@/lib/services/followup.service';
export default function FollowUpDashboard() {
    const router = useRouter();
    const [selectedDate, setSelectedDate] = useState<Date>(new Date());
    const [followUps, setFollowUps] = useState<PatientFollowUp[]>([]);
    const [loading, setLoading] = useState(true);
    const [quickViewPatientId, setQuickViewPatientId] = useState<string | null>(null);
    useEffect(() => {
        fetchFollowUps(selectedDate);
    }, [selectedDate]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && quickViewPatientId) {
                setQuickViewPatientId(null);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [quickViewPatientId]);
    const fetchFollowUps = async (date: Date) => {
        setLoading(true);
        try {
            const dateStr = format(date, 'yyyy-MM-dd');
            const data = await followupService.getFollowUpsByDate(dateStr);
            setFollowUps(data || []);
        } catch (error) {
            toast.error('Failed to load follow-ups');
            setFollowUps([]);
        } finally {
            setLoading(false);
        }
    };
    const handleStatusChange = async (id: string, newStatus: string) => {
        const previousFollowUps = [...followUps];
        // Optimistic UI updates
        setFollowUps(prev => prev.map(f => f.id === id ? { ...f, status: newStatus as any } : f));

        try {
            let res;
            if (newStatus === 'COMPLETED') res = await followupService.markComplete(id);
            else if (newStatus === 'MISSED') res = await followupService.markMissed(id);

            if (res && !res.success) {
                toast.error(res.error || `Failed to mark as ${newStatus}`);
                setFollowUps(previousFollowUps);
            } else {
                toast.success(`Follow-up marked as ${newStatus}`);
            }
        } catch (error) {
            toast.error('Unexpected error');
            setFollowUps(previousFollowUps);
        }
    };

    const handleDateChange = (amount: number) => {
        setSelectedDate(prev => amount > 0 ? addDays(prev, amount) : subDays(prev, Math.abs(amount)));
    };

    return (
        <div className="min-h-screen bg-slate-100 p-4 sm:p-6 space-y-4">
            {/* Header & Date Selector Toolbar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-200/90 p-4 rounded-2xl border border-slate-300 shadow-sm">
                <div className="flex items-center gap-3">
                    <Link href="/dashboard" className="p-2 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-300 border border-slate-300 rounded-xl transition-all shadow-2xs">
                        <ArrowLeft size={18} />
                    </Link>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Active Patient Routing & Follow-ups</h1>
                            <span className="bg-indigo-100 text-indigo-800 border border-indigo-300 px-2 py-0.5 rounded-full text-xs font-bold shadow-2xs">
                                {followUps.length} Scheduled
                            </span>
                        </div>
                        <p className="text-slate-600 text-xs font-medium">Daily Station Routing & Consultation Follow-up Register</p>
                    </div>
                </div>

                <div className="flex items-center gap-2 bg-slate-100 border border-slate-300 rounded-xl p-1 shadow-2xs">
                    <button onClick={() => handleDateChange(-1)} className="p-1.5 hover:bg-slate-300 rounded-lg text-slate-600 transition-colors cursor-pointer">
                        <ChevronLeft size={16} />
                    </button>
                    <div className="flex items-center gap-1.5 px-2">
                        <CalendarIcon size={14} className="text-indigo-600" />
                        <span className="text-xs font-bold text-slate-800 min-w-[100px] text-center">
                            {format(selectedDate, 'dd MMM yyyy')}
                        </span>
                    </div>
                    <button onClick={() => handleDateChange(1)} className="p-1.5 hover:bg-slate-300 rounded-lg text-slate-600 transition-colors cursor-pointer">
                        <ChevronRight size={16} />
                    </button>

                    <button
                        onClick={() => setSelectedDate(new Date())}
                        className="ml-1 px-2.5 py-1 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors border border-indigo-200 cursor-pointer shadow-2xs"
                    >
                        Today
                    </button>
                    <button
                        onClick={() => fetchFollowUps(selectedDate)}
                        className="p-1.5 hover:bg-slate-300 text-slate-700 rounded-lg transition-colors cursor-pointer"
                        title="Refresh"
                    >
                        <RefreshCw size={14} className={loading ? 'animate-spin text-blue-600' : ''} />
                    </button>
                </div>
            </div>

            {/* Excel-Style Structured Follow-ups Table Container */}
            <div className="bg-slate-200/90 rounded-2xl shadow-xl border border-slate-300 overflow-hidden">
                {/* Top Accent Line */}
                <div className="h-1 w-full bg-gradient-to-r from-indigo-600 via-blue-600 to-sky-500" />

                <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left">
                        {/* Standard Excel Header */}
                        <thead className="bg-slate-200 border-b border-slate-300">
                            <tr className="divide-x divide-slate-300 text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                                <th className="px-3 py-2.5 text-center w-12 bg-slate-300/60">#</th>
                                <th className="px-3.5 py-2.5 min-w-[130px]">Patient ID</th>
                                <th className="px-4 py-2.5 min-w-[200px]">Patient Name</th>
                                <th className="px-3.5 py-2.5 min-w-[130px]">Contact Phone</th>
                                <th className="px-3.5 py-2.5 min-w-[140px]">Station to Visit</th>
                                <th className="px-4 py-2.5 min-w-[200px]">Reason / Clinical Note</th>
                                <th className="px-3.5 py-2.5 text-center min-w-[110px]">Status</th>
                                <th className="px-3.5 py-2.5 text-center min-w-[130px] bg-slate-300/40">Actions</th>
                            </tr>
                        </thead>

                        {/* Excel Grid Body */}
                        <tbody className="divide-y divide-slate-200 bg-white text-xs">
                            {loading ? (
                                Array.from({ length: 6 }).map((_, i) => (
                                    <tr key={i} className="divide-x divide-slate-200 animate-pulse">
                                        <td className="px-3 py-2.5 text-center bg-slate-50"><div className="h-3 bg-slate-200 rounded w-4 mx-auto" /></td>
                                        <td className="px-3.5 py-2.5"><div className="h-3 bg-slate-200 rounded w-20" /></td>
                                        <td className="px-4 py-2.5"><div className="h-3 bg-slate-200 rounded w-32" /></td>
                                        <td className="px-3.5 py-2.5"><div className="h-3 bg-slate-200 rounded w-24" /></td>
                                        <td className="px-3.5 py-2.5"><div className="h-4 bg-slate-200 rounded w-20" /></td>
                                        <td className="px-4 py-2.5"><div className="h-3 bg-slate-200 rounded w-36" /></td>
                                        <td className="px-3.5 py-2.5 text-center"><div className="h-4 bg-slate-200 rounded w-16 mx-auto" /></td>
                                        <td className="px-3.5 py-2.5 text-center"><div className="h-5 bg-slate-200 rounded w-16 mx-auto" /></td>
                                    </tr>
                                ))
                            ) : followUps.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="px-6 py-12 text-center text-slate-500 font-medium bg-slate-50">
                                        <div className="max-w-xs mx-auto space-y-2">
                                            <MapPin size={32} className="text-slate-400 mx-auto" />
                                            <p className="text-sm font-bold text-slate-700">No Patient Follow-ups</p>
                                            <p className="text-xs text-slate-500">
                                                No active patient station routings scheduled for {format(selectedDate, 'dd MMM yyyy')}.
                                            </p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                followUps.map((followup, index) => {
                                    const isEven = index % 2 === 1;

                                    return (
                                        <tr
                                            key={followup.id}
                                            className={`divide-x divide-slate-200 transition-colors ${isEven ? 'bg-slate-50/70' : 'bg-white'
                                                } hover:bg-blue-50/80`}
                                        >
                                            {/* SL # */}
                                            <td className="px-3 py-2 text-center font-mono text-[11px] font-bold text-slate-500 bg-slate-100/60">
                                                {index + 1}
                                            </td>

                                            {/* Patient ID */}
                                            <td className="px-3.5 py-2 whitespace-nowrap">
                                                <span className="font-mono font-bold text-blue-900 bg-blue-100 border border-blue-300 px-2 py-0.5 rounded text-xs">
                                                    {followup.patient?.patientId || '-'}
                                                </span>
                                            </td>

                                            {/* Patient Name */}
                                            <td className="px-4 py-2 whitespace-nowrap">
                                                <button
                                                    type="button"
                                                    onClick={() => setQuickViewPatientId(followup.patientId)}
                                                    className="font-bold text-slate-900 hover:text-blue-600 hover:underline transition-colors cursor-pointer text-left"
                                                    title="Peek Patient 360"
                                                >
                                                    {followup.patient?.firstName} {followup.patient?.lastName}
                                                </button>
                                            </td>

                                            {/* Phone */}
                                            <td className="px-3.5 py-2 whitespace-nowrap font-mono text-slate-700">
                                                {followup.patient?.phone || '-'}
                                            </td>

                                            {/* Station */}
                                            <td className="px-3.5 py-2 whitespace-nowrap">
                                                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-800 border border-slate-300">
                                                    {followup.stationToVisit}
                                                </span>
                                            </td>

                                            {/* Reason */}
                                            <td className="px-4 py-2 text-slate-600 max-w-[220px] truncate">
                                                {followup.followUpReason || <span className="text-slate-400 italic">Routine Review</span>}
                                            </td>

                                            {/* Status */}
                                            <td className="px-3.5 py-2 text-center whitespace-nowrap">
                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${followup.status === 'COMPLETED'
                                                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                                        : followup.status === 'MISSED'
                                                            ? 'bg-rose-100 text-rose-800 border-rose-300'
                                                            : followup.status === 'RESCHEDULED'
                                                                ? 'bg-sky-100 text-sky-800 border-sky-300'
                                                                : 'bg-amber-100 text-amber-800 border-amber-300'
                                                    }`}>
                                                    {followup.status}
                                                </span>
                                            </td>

                                            {/* Actions */}
                                            <td className="px-3.5 py-2 whitespace-nowrap text-center bg-slate-50/40">
                                                {followup.status === 'PENDING' ? (
                                                    <div className="flex items-center justify-center gap-1.5">
                                                        <button
                                                            onClick={() => handleStatusChange(followup.id, 'COMPLETED')}
                                                            className="px-2 py-1 bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white rounded-md text-[11px] font-bold border border-emerald-200 transition shadow-2xs inline-flex items-center gap-1 cursor-pointer"
                                                            title="Mark as Completed"
                                                        >
                                                            <CheckCircle size={12} />
                                                            <span>Complete</span>
                                                        </button>
                                                        <button
                                                            onClick={() => handleStatusChange(followup.id, 'MISSED')}
                                                            className="px-2 py-1 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white rounded-md text-[11px] font-bold border border-rose-200 transition shadow-2xs inline-flex items-center gap-1 cursor-pointer"
                                                            title="Mark as Missed"
                                                        >
                                                            <AlertCircle size={12} />
                                                            <span>Missed</span>
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <button
                                                        onClick={() => router.push(`/patients/${followup.patientId}?returnUrl=${encodeURIComponent('/followup')}`)}
                                                        className="px-2.5 py-1 bg-slate-100 hover:bg-slate-700 text-slate-700 hover:text-white rounded-md text-[11px] font-bold border border-slate-300 transition shadow-2xs inline-flex items-center gap-1 cursor-pointer"
                                                    >
                                                        <span>Patient</span>
                                                        <ArrowUpRight size={12} />
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Standard Excel Grid Footer */}
                <div className="bg-slate-200/95 border-t border-slate-300 px-4 py-2.5 flex items-center justify-between text-xs">
                    <div className="text-slate-600 font-medium">
                        Total Follow-ups: <span className="font-bold text-slate-900">{followUps.length}</span> Records
                    </div>
                    <div className="text-xs font-bold text-slate-600">
                        Patient Routing & Review Station
                    </div>
                </div>
            </div>

            {/* Patient 360 QuickView Drawer */}
            <PatientQuickView
                patientId={quickViewPatientId}
                isOpen={!!quickViewPatientId}
                onClose={() => setQuickViewPatientId(null)}
            />
        </div>
    );
}
