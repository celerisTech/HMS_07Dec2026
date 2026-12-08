'use client';

import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { Users, Clock, ChevronRight, CheckCircle, User } from 'lucide-react';

interface Doctor {
    id: string;
    firstName: string;
    lastName: string;
    specialization?: string;
}

interface OPVisit {
    id: string;
    tokenNumber: number;
    patient: {
        firstName: string;
        lastName: string;
    };
    status: string;
}

export default function OPDisplayBoard() {
    const [mounted, setMounted] = useState(false);
    const [doctors, setDoctors] = useState<Doctor[]>([]);
    const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
    const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
    const [visits, setVisits] = useState<OPVisit[]>([]);
    const [currentTime, setCurrentTime] = useState<Date | null>(null);

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
        const fetchDoctors = async () => {
            try {
                const today = format(new Date(), 'yyyy-MM-dd');
                const res = await fetch(`/api/employees/available-doctors?date=${today}`);
                const data = await res.json();
                if (data?.success) {
                    const docs = Array.isArray(data.data) ? data.data : [];
                    setDoctors(docs);
                    if (docs.length > 0 && !selectedDoctorId) {
                        setSelectedDoctorId(docs[0].id);
                        setSelectedDoctor(docs[0]);
                    }
                }
            } catch (err) {
                console.error('Failed to fetch doctors', err);
            }
        };
        fetchDoctors();
    }, []);

    useEffect(() => {
        setCurrentTime(new Date());
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        let isMounted = true;

        const fetchVisits = async () => {
            if (!selectedDoctorId) return;
            try {
                const today = format(new Date(), 'yyyy-MM-dd');
                const res = await fetch(`/api/op/visits?doctorId=${selectedDoctorId}&date=${today}&limit=100`);
                const data = await res.json();
                if (data?.success && isMounted) {
                    setVisits(Array.isArray(data.data) ? data.data : []);
                }
            } catch (err) {
                console.error('Failed to fetch visits', err);
            }
        };

        fetchVisits();
        const pollInterval = setInterval(() => {
            if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
            fetchVisits();
        }, 5000);
        const handleVisibility = () => {
            if (document.visibilityState === 'visible') fetchVisits();
        };
        document.addEventListener('visibilitychange', handleVisibility);
        return () => {
            isMounted = false;
            clearInterval(pollInterval);
            document.removeEventListener('visibilitychange', handleVisibility);
        };
    }, [selectedDoctorId]);

    const handleDoctorChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const docId = e.target.value;
        setSelectedDoctorId(docId);
        const doc = doctors.find(d => d.id === docId) || null;
        setSelectedDoctor(doc);
    };

    const currentVisit = visits.find(v => v.status === 'IN_PROGRESS');
    const waitingVisits = visits
        .filter(v => v.status === 'REGISTERED')
        .sort((a, b) => (a.tokenNumber || 0) - (b.tokenNumber || 0));
    const completedVisits = visits
        .filter(v => v.status === 'COMPLETED')
        .sort((a, b) => (b.tokenNumber || 0) - (a.tokenNumber || 0))
        .slice(0, 5);

    if (!mounted) return null;

    return (
        <div 
            className="min-h-screen bg-slate-100 bg-cover bg-center bg-no-repeat bg-fixed flex flex-col font-sans relative"
            style={{ 
                backgroundImage: "url('/BG-DB.png')",
                backgroundAttachment: 'fixed',
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                backgroundColor: '#f1f5f9'
            }}
        >
            {/* Header */}
            <header className="border-b border-slate-200/90 bg-white/95 backdrop-blur-xs px-6 py-4 shrink-0 shadow-2xs">
                <div className="max-w-[1500px] mx-auto w-full flex justify-between items-center">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Celeris Solutions</h1>
                        <p className="text-xs font-medium text-slate-500">Outpatient Department</p>
                    </div>
                    
                    <div className="flex items-center gap-6">
                        <div className="text-right">
                            <div className="text-xs font-semibold text-slate-500">
                                {currentTime ? format(currentTime, 'EEEE, MMMM d, yyyy') : '...'}
                            </div>
                            <div className="text-lg font-bold text-slate-900 font-mono tracking-tight">
                                {currentTime ? format(currentTime, 'hh:mm:ss a') : '...'}
                            </div>
                        </div>

                        <select
                            value={selectedDoctorId}
                            onChange={handleDoctorChange}
                            className="px-4 py-2 bg-white border border-slate-300 rounded-none text-slate-800 text-xs sm:text-sm font-semibold focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 shadow-2xs cursor-pointer"
                        >
                            <option value="" disabled>Select Doctor...</option>
                            {doctors.map(doc => (
                                <option key={doc.id} value={doc.id}>
                                    Dr. {doc.firstName} {doc.lastName}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
            </header>

            {/* Main Content */}
            <main className="flex-1 max-w-[1500px] mx-auto w-full p-6 flex flex-col">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 flex-1 items-stretch">
                    {/* Current Token - Takes 2 columns on desktop */}
                    <div className="md:col-span-2 flex flex-col h-full">
                        <div className="bg-white rounded-none border border-slate-300 shadow-xs flex-1 flex flex-col overflow-hidden">
                            {/* Header */}
                            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
                                <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2.5">
                                    <span className="w-2.5 h-2.5 bg-blue-600 rounded-none inline-block"></span>
                                    Now Serving
                                </h2>
                                {currentVisit && (
                                    <span className="px-2.5 py-0.5 rounded-none text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                        Live Consultation
                                    </span>
                                )}
                            </div>
                            
                            {/* Content Body */}
                            <div className="p-8 flex-1 flex flex-col justify-center items-center bg-white">
                                {currentVisit ? (
                                    <div className="text-center w-full max-w-lg">
                                        <div className="inline-block px-4 py-1.5 bg-slate-100 border border-slate-200 rounded-none mb-6 shadow-2xs">
                                            <span className="text-xs font-bold text-slate-600 uppercase tracking-widest">Token Number</span>
                                        </div>
                                        
                                        <div className="text-8xl md:text-9xl font-black text-slate-900 mb-8 font-mono tracking-tight">
                                            {currentVisit.tokenNumber.toString().padStart(3, '0')}
                                        </div>
                                        
                                        <div className="border-t border-slate-200 pt-6">
                                            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">Patient</p>
                                            <p className="text-2xl md:text-3xl font-bold text-slate-900">
                                                {currentVisit.patient.firstName} {currentVisit.patient.lastName}
                                            </p>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="text-center py-12">
                                        <div className="w-16 h-16 rounded-none bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto mb-4 text-slate-400 shadow-2xs">
                                            <Users className="w-8 h-8 text-slate-400 stroke-[1.75]" />
                                        </div>
                                        <h3 className="text-xl font-bold text-slate-700 mb-1">No Active Consultation</h3>
                                        <p className="text-sm text-slate-400">Waiting for next patient</p>
                                    </div>
                                )}
                            </div>

                            {/* Doctor Footer */}
                            {selectedDoctor && (
                                <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 shrink-0">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className="w-9 h-9 bg-slate-200 border border-slate-300 rounded-none flex items-center justify-center text-slate-700">
                                                <User className="w-5 h-5 text-slate-600" />
                                            </div>
                                            <div>
                                                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Consulting Doctor</p>
                                                <p className="text-sm font-bold text-slate-900">
                                                    Dr. {selectedDoctor.firstName} {selectedDoctor.lastName}
                                                </p>
                                            </div>
                                        </div>
                                        {selectedDoctor.specialization && (
                                            <span className="text-xs font-semibold px-2.5 py-1 bg-white border border-slate-200 rounded-none text-slate-700 shadow-2xs">
                                                {selectedDoctor.specialization}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Waiting List - Takes 1 column on desktop */}
                    <div className="md:col-span-1 flex flex-col h-full">
                        <div className="bg-white rounded-none border border-slate-300 shadow-xs flex-1 flex flex-col overflow-hidden">
                            {/* Header */}
                            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex justify-between items-center shrink-0">
                                <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2.5">
                                    <span className="w-2.5 h-2.5 bg-emerald-600 rounded-none inline-block"></span>
                                    Up Next
                                </h2>
                                <span className="text-xs bg-white text-slate-700 font-bold border border-slate-300 px-2.5 py-1 rounded-none shadow-2xs">
                                    {waitingVisits.length} waiting
                                </span>
                            </div>

                            {/* List or Empty State */}
                            <div className="flex-1 overflow-y-auto flex flex-col bg-white">
                                {waitingVisits.length > 0 ? (
                                    <div className="divide-y divide-slate-100">
                                        {waitingVisits.map((visit, index) => (
                                            <div 
                                                key={visit.id}
                                                className={`px-5 py-3.5 transition-colors ${index === 0 ? 'bg-blue-50/70 border-l-4 border-blue-600' : 'bg-white hover:bg-slate-50'}`}
                                            >
                                                <div className="flex items-center gap-3.5">
                                                    <div className={`w-11 h-11 rounded-none flex items-center justify-center text-base font-bold font-mono border ${
                                                        index === 0 
                                                            ? 'bg-blue-600 text-white border-blue-700 shadow-2xs' 
                                                            : 'bg-slate-100 text-slate-700 border-slate-200'
                                                    }`}>
                                                        {visit.tokenNumber.toString().padStart(2, '0')}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="text-sm font-bold text-slate-900 truncate">
                                                            {visit.patient.firstName} {visit.patient.lastName}
                                                        </p>
                                                        <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
                                                            {index === 0 ? 'Next patient in queue' : `Queue Position #${index + 1}`}
                                                        </p>
                                                    </div>
                                                    {index === 0 && (
                                                        <ChevronRight className="w-5 h-5 text-blue-600 shrink-0" />
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400">
                                        <div className="w-14 h-14 rounded-none bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto mb-3 text-slate-400 shadow-2xs">
                                            <Users className="w-7 h-7 text-slate-400 opacity-60 stroke-[1.75]" />
                                        </div>
                                        <p className="text-sm font-bold text-slate-700">No patients in queue</p>
                                        <p className="text-xs text-slate-400 mt-0.5">Queue is currently clear</p>
                                    </div>
                                )}
                            </div>

                            {/* Footer Area - Aligns with left card footer */}
                            {completedVisits.length > 0 ? (
                                <div className="border-t border-slate-200 bg-slate-50 shrink-0">
                                    <div className="px-6 py-2.5">
                                        <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                                            Recently Completed
                                        </h3>
                                        <div className="space-y-1">
                                            {completedVisits.map(visit => (
                                                <div key={visit.id} className="flex items-center gap-2 text-xs">
                                                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                                    <span className="font-bold text-slate-800">Token {visit.tokenNumber}</span>
                                                    <span className="text-slate-400">·</span>
                                                    <span className="text-slate-600 truncate">
                                                        {visit.patient.firstName} {visit.patient.lastName}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 shrink-0 flex items-center justify-between text-xs text-slate-500">
                                    <span className="font-semibold flex items-center gap-1.5 text-slate-600">
                                        <Clock className="w-4 h-4 text-slate-400" /> Queue Status
                                    </span>
                                    <span className="font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-none text-[11px]">
                                        Active
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}
