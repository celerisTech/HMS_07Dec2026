'use client';

import { useState, useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import { Stethoscope, Check, Clock, Search, X, RefreshCw, IndianRupee, Sparkles } from 'lucide-react';
import { hmsStore } from '@/lib/services/store.service';

interface Doctor {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    specialization?: string;
    phone?: string;
    email?: string;
    consultationFee?: number;
    availability: {
        startTime: string;
        endTime: string;
        maxTokens: number;
        bookedTokens?: number;
        nextToken?: number;
        availableTokens: number;
        isAvailable: boolean;
    };
}

interface DoctorSelectionProps {
    visitDate: string;
    onSelect: (doctor: Doctor | null) => void;
    selectedDoctor?: Doctor | null;
    refreshKey?: number;
}

export default function DoctorSelection({ visitDate, onSelect, selectedDoctor, refreshKey }: DoctorSelectionProps) {
    const [doctors, setDoctors] = useState<Doctor[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    useEffect(() => {
        if (visitDate) {
            const cacheKey = `avail_doctors_${visitDate}`;
            const cached = hmsStore.get<Doctor[]>(cacheKey);
            if (cached && cached.length > 0) {
                setDoctors(cached);
                fetchAvailableDoctors(visitDate, false);
            } else {
                fetchAvailableDoctors(visitDate, true);
            }
        } else {
            setDoctors([]);
            onSelect(null);
        }
    }, [visitDate, refreshKey]);

    const fetchAvailableDoctors = async (date: string, showSpinner = true) => {
        if (showSpinner) setLoading(true);
        try {
            const response = await fetch(`/api/employees/available-doctors?date=${date}`);
            const result = await response.json();

            if (result.success) {
                setDoctors(result.data);
                hmsStore.set(`avail_doctors_${date}`, result.data, 60000); // 1 min cache
                if (result.data.length === 0 && showSpinner) {
                    if (result.message) {
                        toast.warning(result.message);
                    } else {
                        toast.warning('No doctors available on this date. Please check doctor availability settings.');
                    }
                }
            } else {
                if (showSpinner) toast.error(result.error || 'Failed to fetch doctors');
                if (!showSpinner) setDoctors([]);
            }
        } catch (error: any) {
            console.error('Error fetching doctors:', error);
            if (showSpinner) toast.error('Failed to fetch available doctors');
        } finally {
            setLoading(false);
        }
    };

    // Filter doctors based on typed search query
    const filteredDoctors = useMemo(() => {
        if (!searchQuery.trim()) return doctors;
        const q = searchQuery.toLowerCase().trim();
        return doctors.filter(doctor => {
            const fullName = `${doctor.firstName} ${doctor.lastName}`.toLowerCase();
            const spec = (doctor.specialization || '').toLowerCase();
            const code = doctor.employeeCode.toLowerCase();
            return fullName.includes(q) || spec.includes(q) || code.includes(q);
        });
    }, [doctors, searchQuery]);

    const handleSelectDoctor = (doctor: Doctor) => {
        if (!doctor.availability.isAvailable) {
            toast.error('This doctor has no available tokens');
            return;
        }
        onSelect(doctor);
    };

    const handleClear = () => {
        onSelect(null);
        setSearchQuery('');
    };

    if (!visitDate) {
        return (
            <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Stethoscope size={14} className="text-teal-600" />
                    <span>Select Consulting Doctor</span>
                </div>
                <div className="p-3 text-center text-xs text-slate-500 bg-white border border-slate-200 rounded">
                    Please select a visit date first
                </div>
            </div>
        );
    }

    const availableCount = doctors.filter(d => d.availability.isAvailable).length;

    return (
        <div className="space-y-2.5">
            {/* Header: Title & Availability Count */}
            <div className="flex justify-between items-center">
                <div className="flex items-center gap-1.5">
                    <Stethoscope size={14} className="text-teal-600" />
                    <span className="text-xs font-semibold text-slate-800">
                        Consulting Doctor <span className="text-rose-500">*</span>
                    </span>
                </div>
                <div className="flex items-center gap-2">
                    {doctors.length > 0 && (
                        <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                            {availableCount} Available Today
                        </span>
                    )}
                    <button
                        type="button"
                        onClick={() => visitDate && fetchAvailableDoctors(visitDate)}
                        disabled={loading}
                        title="Refresh doctor availability and tokens"
                        className="p-1 text-slate-500 hover:text-teal-600 hover:bg-slate-200 rounded transition cursor-pointer"
                    >
                        <RefreshCw size={13} className={loading ? 'animate-spin text-teal-600' : ''} />
                    </button>
                </div>
            </div>

            {/* Minimal Search/Filter Input */}
            {doctors.length > 3 && (
                <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Quick filter doctor or department..."
                        className="w-full pl-8 pr-7 py-1 text-xs bg-white border border-slate-300 rounded text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-teal-500 shadow-2xs"
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                        >
                            <X size={12} />
                        </button>
                    )}
                </div>
            )}

            {/* Loading & Empty States */}
            {loading ? (
                <div className="p-4 text-center text-xs text-slate-500 bg-white border border-slate-200 rounded flex items-center justify-center gap-2">
                    <div className="w-3.5 h-3.5 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
                    <span>Loading available doctors...</span>
                </div>
            ) : doctors.length === 0 ? (
                <div className="p-3 text-center bg-amber-50 border border-amber-200 rounded">
                    <p className="text-xs font-semibold text-amber-800">No doctors scheduled on this date</p>
                    <p className="text-[11px] text-amber-700 mt-0.5">Please check doctor duty roster or choose another date.</p>
                </div>
            ) : (
                /* Doctor Quick Allocation Cards Deck */
                <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
                    {filteredDoctors.length === 0 ? (
                        <div className="p-3 text-center text-xs text-slate-500 bg-white border border-slate-200 rounded">
                            No doctors match "{searchQuery}"
                        </div>
                    ) : (
                        filteredDoctors.map((doctor) => {
                            const isSelected = selectedDoctor?.id === doctor.id;
                            const isAvailable = doctor.availability.isAvailable;
                            const nextToken = doctor.availability.nextToken || 1;
                            const available = doctor.availability.availableTokens;
                            const max = doctor.availability.maxTokens;

                            return (
                                <div
                                    key={doctor.id}
                                    onClick={() => handleSelectDoctor(doctor)}
                                    className={`
                                        group relative p-2.5 rounded border transition-all cursor-pointer select-none flex items-center justify-between
                                        ${isSelected
                                            ? 'bg-teal-50/90 border-teal-500 ring-2 ring-teal-300 shadow-xs'
                                            : isAvailable
                                            ? 'bg-white hover:bg-slate-50/90 border-slate-200 hover:border-teal-400 shadow-2xs'
                                            : 'bg-slate-100 opacity-60 border-slate-200 cursor-not-allowed'}
                                    `}
                                >
                                    {/* Left: Avatar & Info */}
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <div className={`w-8 h-8 rounded flex items-center justify-center font-bold text-xs shrink-0 ${
                                            isSelected
                                                ? 'bg-teal-600 text-white'
                                                : isAvailable
                                                ? 'bg-slate-100 text-slate-700 border border-slate-200'
                                                : 'bg-slate-200 text-slate-400'
                                        }`}>
                                            Dr
                                        </div>
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                <h4 className="text-xs font-bold text-slate-900 truncate">
                                                    Dr. {doctor.firstName} {doctor.lastName}
                                                </h4>
                                                {doctor.specialization && (
                                                    <span className="text-[10px] text-teal-700 bg-teal-50 border border-teal-200 px-1.5 py-0.2 rounded font-medium">
                                                        {doctor.specialization}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                                                <Clock size={11} className="text-slate-400" />
                                                <span>{doctor.availability.startTime} - {doctor.availability.endTime}</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Right: Token & Allocation Status */}
                                    <div className="flex items-center gap-2 shrink-0">
                                        <div className="text-right">
                                            <div className="flex items-center justify-end gap-1">
                                                <span className={`text-[10px] px-1.5 py-0.5 rounded font-extrabold ${
                                                    isSelected
                                                        ? 'bg-teal-700 text-white'
                                                        : 'bg-teal-50 text-teal-700 border border-teal-200'
                                                }`}>
                                                    Next: #{nextToken}
                                                </span>
                                                <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                                                    isAvailable
                                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                        : 'bg-rose-50 text-rose-700 border border-rose-200'
                                                }`}>
                                                    {isAvailable ? `${available}/${max}` : 'Full'}
                                                </span>
                                            </div>
                                            {doctor.consultationFee !== undefined && (
                                                <div className="text-[10px] font-semibold text-slate-600 mt-0.5 flex items-center justify-end gap-0.5">
                                                    <span>Fee:</span>
                                                    <span className="text-blue-700 font-bold">₹{doctor.consultationFee}</span>
                                                </div>
                                            )}
                                        </div>

                                        {/* Selection Checkmark */}
                                        <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                                            isSelected
                                                ? 'bg-teal-600 text-white'
                                                : 'border border-slate-300 text-transparent group-hover:border-teal-400'
                                        }`}>
                                            <Check size={12} strokeWidth={3} />
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            )}

            {/* Selected Doctor Status Confirmation Pill */}
            {selectedDoctor && (
                <div className="bg-teal-50 border border-teal-200 rounded p-2 text-xs flex items-center justify-between shadow-2xs animate-in fade-in duration-150">
                    <div className="flex items-center gap-1.5 text-teal-900 font-medium truncate">
                        <Sparkles size={13} className="text-teal-600 shrink-0" />
                        <span className="truncate">
                            Allocated: <strong>Dr. {selectedDoctor.firstName} {selectedDoctor.lastName}</strong>
                            {selectedDoctor.specialization ? ` (${selectedDoctor.specialization})` : ''}
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={handleClear}
                        className="text-[11px] text-teal-700 hover:text-teal-900 font-semibold underline shrink-0 cursor-pointer ml-2"
                    >
                        Change
                    </button>
                </div>
            )}
        </div>
    );
}
