'use client';

import { useState, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import QuickPatientRegistrationModal from './QuickPatientRegistrationModal';
import { patientService } from '@/lib/services/patient.service';
import { hmsStore } from '@/lib/services/store.service';

interface Patient {
    id: string;
    patientId: string;
    firstName: string;
    lastName: string;
    dateOfBirth: string;
    age?: number;
    gender: string;
    phone: string;
    email?: string;
}

interface PatientSearchProps {
    onSelectAction: (patient: Patient) => void;
    selectedPatient?: Patient | null;
}

export default function PatientSearch({ onSelectAction, selectedPatient }: PatientSearchProps) {
    const [search, setSearch] = useState('');
    const [patients, setPatients] = useState<Patient[]>([]);
    const [loading, setLoading] = useState(false);
    const [showResults, setShowResults] = useState(false);
    const [activeIndex, setActiveIndex] = useState(-1);
    const [showQuickRegModal, setShowQuickRegModal] = useState(false);
    const searchRef = useRef<HTMLDivElement>(null);
    const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

    useEffect(() => {
        setActiveIndex(-1);
        itemRefs.current = [];
    }, [patients]);

    useEffect(() => {
        if (activeIndex >= 0 && itemRefs.current[activeIndex]) {
            itemRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
        }
    }, [activeIndex]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
                setShowResults(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        if (selectedPatient) {
            setSearch(`${selectedPatient.firstName} ${selectedPatient.lastName} (${selectedPatient.patientId})`);
            setShowResults(false);
            setPatients([]);
        } else {
            setSearch('');
            setDebouncedQuery('');
            setPatients([]);
            setShowResults(false);
            setLoading(false);
        }
    }, [selectedPatient]);

    // Use a secondary internal string for the search input to handle debouncing
    const [debouncedQuery, setDebouncedQuery] = useState('');
    useEffect(() => {
        const timer = setTimeout(() => {
            if (debouncedQuery.trim().length > 0) {
                performSearch(debouncedQuery);
            } else {
                setPatients([]);
                setShowResults(false);
                setLoading(false);
            }
        }, 150);
        return () => clearTimeout(timer);
    }, [debouncedQuery]);

    const performSearch = async (query: string) => {
        const cleanQuery = query.trim();
        if (!cleanQuery) {
            setPatients([]);
            setShowResults(false);
            setLoading(false);
            return;
        }

        // Check Store Cache only for non-empty queries with results
        const cacheKey = `patientSearch_${cleanQuery.toLowerCase()}`;
        const cached = hmsStore.get<Patient[]>(cacheKey);
        if (cached && cached.length > 0) {
            setPatients(cached);
            setShowResults(true);
            return;
        }

        setLoading(true);
        try {
            const searchResults = await patientService.searchPatients(cleanQuery);
            setPatients(searchResults as any);
            setShowResults(true);
            
            // Cache only if results found
            if (searchResults && searchResults.length > 0) {
                hmsStore.set(cacheKey, searchResults, 30000); // 30s cache
            }
        } catch (error: any) {
            console.error('Error searching patients:', error);
            toast.error('Failed to search patients');
            setPatients([]);
        } finally {
            setLoading(false);
        }
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        setSearch(value);
        setDebouncedQuery(value);
        if (!value.trim()) {
            setPatients([]);
            setShowResults(false);
            setLoading(false);
        }
    };

    const handleSelectPatient = (patient: Patient) => {
        onSelectAction(patient);
        setSearch(`${patient.firstName} ${patient.lastName} (${patient.patientId})`);
        setPatients([]);
        setShowResults(false);
        setActiveIndex(-1);
    };

    const handleClear = () => {
        setSearch('');
        setDebouncedQuery('');
        setPatients([]);
        setShowResults(false);
        setActiveIndex(-1);
        setLoading(false);
        onSelectAction(null as any);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (!showResults || patients.length === 0) {
            if (e.key === 'Escape') {
                setShowResults(false);
                setActiveIndex(-1);
            } else if (e.key === 'ArrowDown' && patients.length > 0) {
                e.preventDefault();
                setShowResults(true);
                setActiveIndex(0);
            }
            return;
        }

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIndex((prev) => (prev < patients.length - 1 ? prev + 1 : 0));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex((prev) => (prev > 0 ? prev - 1 : patients.length - 1));
        } else if (e.key === 'Enter') {
            e.preventDefault();
            const targetIndex = activeIndex >= 0 ? activeIndex : 0;
            if (patients[targetIndex]) {
                handleSelectPatient(patients[targetIndex]);
            }
        } else if (e.key === 'Escape') {
            e.preventDefault();
            setShowResults(false);
            setActiveIndex(-1);
        }
    };

    const handlePatientCreated = (patient: Patient) => {
        onSelectAction(patient);
        setSearch(`${patient.firstName} ${patient.lastName} (${patient.patientId})`);
        setShowResults(false);
    };

    return (
        <div className="relative" ref={searchRef}>
            <div className="flex justify-between items-center mb-1">
                <label className="block text-xs font-semibold text-slate-700">
                    Search Patient <span className="text-rose-500">*</span>
                </label>
                <button
                    type="button"
                    onClick={() => setShowQuickRegModal(true)}
                    className="text-xs font-semibold text-teal-700 hover:text-teal-900 cursor-pointer"
                >
                    + Quick Register
                </button>
            </div>
            <div className="relative">
                <input
                    type="text"
                    value={search}
                    onChange={handleInputChange}
                    onKeyDown={handleKeyDown}
                    onFocus={() => {
                        if (!selectedPatient && search.trim().length > 0 && patients.length > 0) {
                            setShowResults(true);
                        }
                    }}
                    placeholder="Search by (Name/ID), Phone, Address..."
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs pr-8 placeholder:text-slate-400"
                />
                {search && (
                    <button
                        type="button"
                        onClick={handleClear}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer"
                    >
                        ✕
                    </button>
                )}
                {loading && (
                    <div className="absolute right-8 top-1/2 -translate-y-1/2">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-teal-600"></div>
                    </div>
                )}
            </div>

            {showResults && patients.length > 0 && (
                <div className="absolute z-30 w-full mt-1 bg-white rounded border border-slate-200 shadow-lg max-h-56 overflow-y-auto divide-y divide-slate-100">
                    {patients.map((patient, idx) => (
                        <button
                            key={patient.id}
                            ref={(el) => {
                                itemRefs.current[idx] = el;
                            }}
                            type="button"
                            onMouseEnter={() => setActiveIndex(idx)}
                            onClick={() => handleSelectPatient(patient)}
                            className={`w-full px-3 py-2 text-left transition-colors cursor-pointer ${
                                idx === activeIndex
                                    ? 'bg-teal-50 border-l-2 border-l-teal-600'
                                    : 'bg-white hover:bg-slate-50'
                            }`}
                        >
                            <div className="flex justify-between items-center gap-2">
                                <div className="min-w-0">
                                    <p className={`font-semibold text-xs truncate ${idx === activeIndex ? 'text-teal-900' : 'text-slate-800'}`}>
                                        {patient.firstName} {patient.lastName}
                                    </p>
                                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                                        ID: <span className="font-semibold text-teal-700">{patient.patientId}</span> • {patient.phone}
                                    </p>
                                </div>
                                {patient.gender && (
                                    <span className={`shrink-0 text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded border ${
                                        idx === activeIndex
                                            ? 'bg-teal-100/70 text-teal-800 border-teal-200'
                                            : 'bg-slate-100 text-slate-600 border-slate-200'
                                    }`}>
                                        {patient.gender} {patient.age ? `• ${patient.age}y` : ''}
                                    </span>
                                )}
                            </div>
                        </button>
                    ))}
                </div>
            )}

            {showResults && !loading && search.trim().length > 0 && patients.length === 0 && (
                <div className="absolute z-30 w-full mt-1 bg-white rounded border border-slate-200 shadow-lg p-3 text-center">
                    <p className="text-xs text-slate-500 mb-2">No patients found {search ? `matching "${search}"` : ''}</p>
                    <button
                        type="button"
                        onClick={() => setShowQuickRegModal(true)}
                        className="w-full py-1.5 bg-teal-600 text-white rounded text-xs font-semibold hover:bg-teal-700 transition-colors flex items-center justify-center gap-1 cursor-pointer"
                    >
                        <span>+</span> Quick Add New Patient
                    </button>
                </div>
            )}

            <QuickPatientRegistrationModal
                isOpen={showQuickRegModal}
                onCloseAction={() => setShowQuickRegModal(false)}
                onPatientCreatedAction={handlePatientCreated}
            />
        </div>
    );
}

