'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { X, Search, CheckCircle, Save, Loader2, Info } from 'lucide-react';
import { toast } from 'sonner';

interface ManageMedicalHistoryModalProps {
    isOpen: boolean;
    onClose: () => void;
    visit: any;
    onSaved?: (updatedHistory: string) => void;
}

// 36 standard clinical conditions exactly from Image 5
export const ALL_MEDICAL_CONDITIONS = [
    // Column 1
    'Allergy',
    'Bleeding Disorder',
    'Diabetes',
    'Haemophilia',
    'HCV(Hepatitis)',
    'Chronic Liver Disease',
    'Sinusitis',
    'Ulcer',
    'BPH',

    // Column 2
    'Anemia',
    'Breast Feeding',
    'Epilepsy',
    'Coronary Artery Disease',
    'Hypertension',
    'COPD',
    'Cerebrovascular Accident',
    'Tuberculosis',
    'Neurological Disease',

    // Column 3
    'Arthritis',
    'Cancer',
    'Gastric Ulcer',
    'Heart Pacemaker',
    'Jaundice',
    'Psychiatric Care',
    'Hypothyroidism',
    'Ulcerative Colitis',
    'Diabetes mellitus',

    // Column 4
    'Asthma',
    'Cardiac Disease',
    'Glaucoma',
    'HBV(Hepatitis)',
    'Chronic Kidney Disease',
    'Rheumatic Disease',
    'Hyperthyroidism',
    'Crohn\'s Disease',
    'Heart Disease'
];

export default function ManageMedicalHistoryModal({
    isOpen,
    onClose,
    visit,
    onSaved,
}: ManageMedicalHistoryModalProps) {
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedConditions, setSelectedConditions] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [historyLoaded, setHistoryLoaded] = useState(false);

    const patient = visit?.patient || {};
    const patientId = visit?.patientId || patient.id;

    // Load existing medical history on open
    useEffect(() => {
        if (!isOpen || !patientId) return;

        setLoading(true);
        fetch(`/api/patients/${patientId}`)
            .then(res => res.json())
            .then(result => {
                if (result.success && result.data) {
                    const p = result.data;
                    const hist = Array.isArray(p.medicalHistory) ? (p.medicalHistory[0] || {}) : (p.medicalHistory || {});
                    const savedStr = hist.preExistingDiseases || '';
                    if (savedStr) {
                        const parsed = savedStr.split(',').map((s: string) => s.trim()).filter(Boolean);
                        setSelectedConditions(parsed);
                        setHistoryLoaded(true);
                    } else {
                        setSelectedConditions([]);
                        setHistoryLoaded(false);
                    }
                }
            })
            .catch(err => {
                console.error('Error fetching patient medical history:', err);
            })
            .finally(() => {
                setLoading(false);
            });
    }, [isOpen, patientId]);

    const filteredConditions = useMemo(() => {
        if (!searchTerm.trim()) return ALL_MEDICAL_CONDITIONS;
        const q = searchTerm.toLowerCase().trim();
        return ALL_MEDICAL_CONDITIONS.filter(c => c.toLowerCase().includes(q));
    }, [searchTerm]);

    const toggleCondition = (condition: string) => {
        setSelectedConditions(prev => {
            if (prev.includes(condition)) {
                return prev.filter(c => c !== condition);
            } else {
                return [...prev, condition];
            }
        });
    };

    const handleSave = async () => {
        if (!visit?.id) return;
        setSaving(true);
        const loadingToast = toast.loading('Saving Medical History...');

        try {
            const preExistingDiseases = selectedConditions.join(', ');
            const res = await fetch(`/api/op/visits/${visit.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    medicalHistory: {
                        preExistingDiseases,
                    }
                })
            });

            const result = await res.json();
            if (result.success) {
                toast.success('Medical History updated successfully! Auto-synced to Doctor Case Sheet.', { id: loadingToast });
                if (onSaved) onSaved(preExistingDiseases);
                onClose();
            } else {
                toast.error(result.error || 'Failed to save medical history', { id: loadingToast });
            }
        } catch (err: any) {
            console.error('Error saving medical history:', err);
            toast.error(err.message || 'Error saving medical history', { id: loadingToast });
        } finally {
            setSaving(false);
        }
    };

    if (!isOpen || !visit) return null;

    // Calculate age from DOB if available
    const ageDisplay = patient.dateOfBirth
        ? `${Math.floor((new Date().getTime() - new Date(patient.dateOfBirth).getTime()) / (365.25 * 24 * 60 * 60 * 1000))} years`
        : (patient.age ? `${patient.age} years` : '--');

    return (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 overflow-y-auto">
            <div className="bg-white rounded-none border border-slate-300 shadow-2xl w-full max-w-5xl flex flex-col my-auto max-h-[92vh] animate-in fade-in zoom-in-95 duration-150">
                {/* ── Modal Header Banner (Matching Image 5) ── */}
                <div className="border border-sky-400 bg-sky-50 px-4 py-2 flex items-center justify-between shrink-0">
                    <div className="flex-1 text-center">
                        <span className="text-sm font-bold text-sky-800 bg-sky-200/60 px-3 py-0.5 rounded-none tracking-wide">
                            Manage Medical History
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={saving}
                        className="text-red-600 hover:text-red-800 p-1 cursor-pointer transition-colors"
                        title="Close (Esc)"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* ── Patient Demographic Bar (Matching Image 5) ── */}
                <div className="bg-white border-b border-slate-200 px-5 py-2.5 flex flex-wrap items-center justify-between text-xs font-semibold text-slate-800 shrink-0">
                    <div className="flex items-center gap-6">
                        <div>
                            <span className="text-slate-600">Name:</span> <strong className="text-slate-900">{patient.firstName} {patient.lastName}</strong>
                        </div>
                        <div>
                            <span className="text-slate-600">ID:</span> <strong className="text-slate-900">{patient.patientId || patient.id}</strong>
                        </div>
                        <div>
                            <span className="text-slate-600">Age:</span> <strong className="text-slate-900">{ageDisplay}</strong>
                        </div>
                        <div>
                            <span className="text-slate-600">Gender:</span> <strong className="text-slate-900">{patient.gender ? patient.gender[0] : 'M'}</strong>
                        </div>
                        <div className="flex items-center gap-1">
                            <span className="text-slate-600">Mobile:</span> <strong className="text-slate-900">{patient.phone || '0000000000'}</strong>
                            <span title="Patient Information">
                                <Info size={13} className="text-teal-600 cursor-pointer" />
                            </span>
                        </div>
                    </div>

                    {historyLoaded && (
                        <div className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-300 px-2 py-0.5 rounded-none flex items-center gap-1">
                            <CheckCircle size={12} className="text-emerald-600" />
                            <span>Auto-fetched saved history</span>
                        </div>
                    )}
                </div>

                {/* ── Modal Body: Search & 4-Column Checklist ── */}
                <div className="p-5 overflow-y-auto space-y-4 flex-1">
                    {/* Search Bar */}
                    <div className="w-72">
                        <div className="relative">
                            <input
                                type="text"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                placeholder="Search"
                                className="w-full pl-3 pr-8 py-1.5 bg-white border border-slate-300 rounded-none text-xs text-slate-800 focus:outline-none focus:border-teal-600 shadow-2xs"
                            />
                            {searchTerm ? (
                                <button
                                    type="button"
                                    onClick={() => setSearchTerm('')}
                                    className="absolute right-2 top-2 text-slate-400 hover:text-slate-600"
                                >
                                    <X size={13} />
                                </button>
                            ) : (
                                <Search size={13} className="absolute right-2.5 top-2.5 text-slate-400 pointer-events-none" />
                            )}
                        </div>
                    </div>

                    {/* Section Title */}
                    <div className="border-b border-slate-200 pb-1.5 flex items-center justify-between">
                        <h3 className="text-sm font-bold text-slate-900">
                            Medical History
                        </h3>
                        <span className="text-xs text-slate-500 font-medium">
                            {selectedConditions.length} selected
                        </span>
                    </div>

                    {/* 4-Column Checklist (Exact layout from Image 5) */}
                    {loading ? (
                        <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500 text-xs">
                            <Loader2 size={24} className="animate-spin text-teal-600" />
                            <span>Loading patient medical history...</span>
                        </div>
                    ) : filteredConditions.length === 0 ? (
                        <div className="py-8 text-center text-xs text-slate-400">
                            No medical conditions match &quot;{searchTerm}&quot;
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-3 pt-1">
                            {filteredConditions.map((condition) => {
                                const isChecked = selectedConditions.includes(condition);
                                return (
                                    <label
                                        key={condition}
                                        className="flex items-center gap-2 cursor-pointer hover:bg-slate-50 p-1 rounded-none transition-colors select-none"
                                    >
                                        <input
                                            type="checkbox"
                                            checked={isChecked}
                                            onChange={() => toggleCondition(condition)}
                                            className="h-3.5 w-3.5 text-teal-700 rounded-none border-slate-300 focus:ring-teal-500 cursor-pointer"
                                        />
                                        <span className={`text-xs ${isChecked ? 'font-bold text-slate-900' : 'text-slate-700'}`}>
                                            {condition}
                                        </span>
                                    </label>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* ── Modal Footer ── */}
                <div className="bg-slate-50 border-t border-slate-200 px-5 py-3 flex items-center justify-between shrink-0">
                    <p className="text-xs text-slate-500 font-medium">
                        Selected conditions will automatically reflect on the <strong>Doctor&apos;s OP Case Sheet</strong> and repeat visits.
                    </p>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saving}
                            className="px-4 py-1.5 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-none border border-slate-300 transition-colors cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={handleSave}
                            disabled={saving}
                            className="px-5 py-1.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded-none shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                            {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                            <span>Save Medical History</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
