'use client';

import React, { useMemo, useState } from 'react';
import {
    Activity,
    Pill,
    Plus,
    Trash2,
    ChevronDown,
    ChevronUp,
    ShieldAlert,
    FileText,
    CheckCircle,
    X,
    AlertTriangle,
} from 'lucide-react';

export interface MedicalHistoryData {
    preExistingDiseases: string;
    chronicConditions?: string;
    hasPastSurgeries?: boolean;
    pastSurgeries?: string;
    familyMedicalHistory?: string;
    smoking?: string;
    smokingDetails?: string;
    alcohol?: string;
    alcoholDetails?: string;
    tobacco?: string;
    tobaccoDetails?: string;
    personalNotes?: string;
}

export interface MedicationItem {
    id?: string;
    medicationName: string;
    dosage?: string;
    frequency?: string;
    reason?: string;
    isActive?: boolean;
}

export interface AllergyItem {
    id?: string;
    allergyType: string;
    allergenName: string;
    reaction?: string;
    severity?: string;
}

interface OPPatientMedicalRecordSectionProps {
    patientId?: string;
    patientName?: string;
    medicalHistory: MedicalHistoryData;
    setMedicalHistory: React.Dispatch<React.SetStateAction<MedicalHistoryData>>;
    medications: MedicationItem[];
    setMedications: React.Dispatch<React.SetStateAction<MedicationItem[]>>;
    allergies: AllergyItem[];
    setAllergies: React.Dispatch<React.SetStateAction<AllergyItem[]>>;
    isLoading?: boolean;
    initialCollapsed?: boolean;
    syncLabel?: string;
}

export const STANDARD_COMORBIDITIES = [
    { code: 'DM', label: 'DM', fullName: 'Diabetes Mellitus' },
    { code: 'HTN', label: 'HTN', fullName: 'Hypertension' },
    { code: 'Seizures', label: 'Seizures', fullName: 'Seizures / Epilepsy' },
    { code: 'Thyroid', label: 'Thyroid', fullName: 'Thyroid Disorder' },
    { code: 'CAD', label: 'CAD', fullName: 'Coronary Artery Disease' },
    { code: 'CKD', label: 'CKD', fullName: 'Chronic Kidney Disease' },
    { code: 'COPD/BA', label: 'COPD/BA', fullName: 'COPD / Bronchial Asthma' },
    { code: 'CVA/TIA', label: 'CVA/TIA', fullName: 'CVA / TIA (Stroke)' },
];

export const OTHER_COMORBIDITY_OPTIONS = [
    'Haemophilia',
    'Bronchial asthma',
    'Arthritis',
    'Cancer',
    'Tuberculosis',
    'Anemia',
    'Jaundice',
    'Gastric Ulcer',
];

export const FAMILY_HISTORY_OPTIONS = [
    'Diabetes',
    'Hypertension',
    'Coronary Artery Disease',
    'Asthma',
    'Cancer',
    'Epilepsy',
    'Stroke',
];

export const mapDiseaseToCode = (name: string): string => {
    const s = name.toLowerCase().trim();
    if (s === 'diabetes' || s === 'dm' || s.includes('diabetes')) return 'DM';
    if (s === 'hypertension' || s === 'htn' || s.includes('hypertension') || s === 'bp') return 'HTN';
    if (s === 'epilepsy' || s === 'seizures' || s === 'seizure') return 'Seizures';
    if (s.includes('thyroid')) return 'Thyroid';
    if (s === 'coronary artery disease' || s === 'cad' || s.includes('coronary')) return 'CAD';
    if (s === 'chronic kidney disease' || s === 'ckd' || s.includes('kidney')) return 'CKD';
    if (s.includes('asthma') || s.includes('copd') || s.includes('bronchial')) return 'COPD/BA';
    if (s.includes('cva') || s.includes('tia') || s.includes('stroke')) return 'CVA/TIA';
    return name.trim();
};

export const isDiseaseActive = (target: string, diseaseList: string[]) => {
    const targetCode = mapDiseaseToCode(target).toLowerCase();
    return diseaseList.some(item => mapDiseaseToCode(item).toLowerCase() === targetCode);
};

function parseConditionsAndDurations(raw: string): { codes: string[]; durations: Record<string, string> } {
    const codes: string[] = [];
    const durations: Record<string, string> = {};
    if (!raw) return { codes, durations };

    raw.split(',')
        .map(s => s.trim())
        .filter(Boolean)
        .forEach(token => {
            const match = token.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
            const name = match ? match[1].trim() : token;
            const dur = match ? match[2].trim() : '';
            const code = mapDiseaseToCode(name);
            if (!code) return;
            if (!codes.includes(code)) codes.push(code);
            if (dur) durations[code] = dur;
        });

    return { codes, durations };
}

function serializeConditions(codes: string[], durations: Record<string, string>): string {
    return codes
        .map(code => {
            const dur = (durations[code] || '').trim();
            return dur ? `${code} (${dur})` : code;
        })
        .join(', ');
}

export default function OPPatientMedicalRecordSection({
    medicalHistory,
    setMedicalHistory,
    medications,
    setMedications,
    allergies,
    setAllergies,
    isLoading = false,
    initialCollapsed = false,
    syncLabel = '(Auto-saved to Patient Profile)',
}: OPPatientMedicalRecordSectionProps) {
    const [isCollapsed, setIsCollapsed] = useState(initialCollapsed);
    const [showAddCustomCondition, setShowAddCustomCondition] = useState(false);
    const [customConditionInput, setCustomConditionInput] = useState('');

    // Local duration map for Patient-Reported Conditions (chronicConditions)
    const [reportedDurations, setReportedDurations] = useState<Record<string, string>>({});

    // Allergy add form state
    const [newAllergy, setNewAllergy] = useState<AllergyItem>({
        allergyType: 'Medicine',
        allergenName: '',
        reaction: '',
        severity: 'Moderate',
    });

    // Structured Regular Medication add form state
    const [newMedName, setNewMedName] = useState('');
    const [newMedDosage, setNewMedDosage] = useState('');
    const [timingMorn, setTimingMorn] = useState('0');
    const [timingNoon, setTimingNoon] = useState('0');
    const [timingEve, setTimingEve] = useState('0');
    const [timingNight, setTimingNight] = useState('0');
    const [quickPattern, setQuickPattern] = useState('');
    const [medDuration, setMedDuration] = useState('0');
    const [medDurationUnit, setMedDurationUnit] = useState('Days');
    const [medInstruction, setMedInstruction] = useState('After Food');
    const [medNotes, setMedNotes] = useState('');

    const { codes: selectedConditions, durations: conditionDurations } = useMemo(
        () => parseConditionsAndDurations(medicalHistory.preExistingDiseases || ''),
        [medicalHistory.preExistingDiseases]
    );

    const familyList = useMemo(
        () => (medicalHistory.familyMedicalHistory || '').split(',').map(s => s.trim()).filter(Boolean),
        [medicalHistory.familyMedicalHistory]
    );

    const selectedFamilyHistory = useMemo(
        () => familyList.filter(f => FAMILY_HISTORY_OPTIONS.includes(f)),
        [familyList]
    );

    const otherFamilyHistory = useMemo(
        () => familyList.filter(f => !FAMILY_HISTORY_OPTIONS.includes(f)).join(', '),
        [familyList]
    );

    const toggleCondition = (code: string) => {
        const exists = selectedConditions.includes(code);
        const nextCodes = exists
            ? selectedConditions.filter(c => c !== code)
            : [...selectedConditions, code];
        const nextDurations = { ...conditionDurations };
        if (exists) delete nextDurations[code];
        setMedicalHistory(prev => ({
            ...prev,
            preExistingDiseases: serializeConditions(nextCodes, nextDurations),
        }));
    };

    const handleAddCustomCondition = (raw: string) => {
        const val = raw.trim();
        if (!val) return;
        const code = mapDiseaseToCode(val);
        if (!selectedConditions.includes(code)) {
            const nextCodes = [...selectedConditions, code];
            setMedicalHistory(prev => ({
                ...prev,
                preExistingDiseases: serializeConditions(nextCodes, conditionDurations),
            }));
        }
        setCustomConditionInput('');
        setShowAddCustomCondition(false);
    };

    const removeCondition = (code: string) => {
        const nextCodes = selectedConditions.filter(c => c !== code);
        const nextDurations = { ...conditionDurations };
        delete nextDurations[code];
        setMedicalHistory(prev => ({
            ...prev,
            preExistingDiseases: serializeConditions(nextCodes, nextDurations),
        }));
    };

    const handleConditionDurationChange = (code: string, val: string) => {
        const nextDurations = { ...conditionDurations, [code]: val };
        setMedicalHistory(prev => ({
            ...prev,
            preExistingDiseases: serializeConditions(selectedConditions, nextDurations),
        }));
    };

    const toggleFamilyCondition = (fam: string) => {
        const exists = selectedFamilyHistory.includes(fam);
        const nextSelected = exists
            ? selectedFamilyHistory.filter(f => f !== fam)
            : [...selectedFamilyHistory, fam];
        const combined = [...nextSelected, ...(otherFamilyHistory ? [otherFamilyHistory] : [])].join(', ');
        setMedicalHistory(prev => ({
            ...prev,
            familyMedicalHistory: combined,
        }));
    };

    const handleOtherFamilyChange = (val: string) => {
        const combined = [...selectedFamilyHistory, ...(val.trim() ? [val.trim()] : [])].join(', ');
        setMedicalHistory(prev => ({
            ...prev,
            familyMedicalHistory: combined,
        }));
    };

    const handleAddAllergy = () => {
        const name = newAllergy.allergenName.trim();
        if (!name) return;
        setAllergies(prev => [
            ...prev,
            {
                allergyType: newAllergy.allergyType || 'Medicine',
                allergenName: name,
                reaction: newAllergy.reaction || '',
                severity: newAllergy.severity || 'Moderate',
            },
        ]);
        setNewAllergy(prev => ({ ...prev, allergenName: '', reaction: '' }));
    };

    const handleRemoveAllergy = (idx: number) => {
        setAllergies(prev => prev.filter((_, i) => i !== idx));
    };

    const handleQuickPatternChange = (pattern: string) => {
        setQuickPattern(pattern);
        if (pattern === '1-0-1') {
            setTimingMorn('1'); setTimingNoon('0'); setTimingEve('0'); setTimingNight('1');
        } else if (pattern === '1-1-1') {
            setTimingMorn('1'); setTimingNoon('1'); setTimingEve('0'); setTimingNight('1');
        } else if (pattern === '1-0-0') {
            setTimingMorn('1'); setTimingNoon('0'); setTimingEve('0'); setTimingNight('0');
        } else if (pattern === '0-0-1') {
            setTimingMorn('0'); setTimingNoon('0'); setTimingEve('0'); setTimingNight('1');
        } else if (pattern === 'SOS') {
            setTimingMorn('0'); setTimingNoon('0'); setTimingEve('0'); setTimingNight('0');
        }
    };

    const handleAddMedication = () => {
        const name = newMedName.trim();
        if (!name) return;
        const timingStr = quickPattern === 'SOS'
            ? 'SOS'
            : `${timingMorn || '0'}-${timingNoon || '0'}-${timingEve || '0'}-${timingNight || '0'}`;
        const freqText = `${timingStr}${medInstruction ? ` (${medInstruction})` : ''}`;
        const durText = Number(medDuration) > 0 ? `${medDuration} ${medDurationUnit}` : '';
        const reasonText = [durText, medNotes.trim()].filter(Boolean).join(' • ');

        setMedications(prev => [
            ...prev,
            {
                medicationName: name,
                dosage: newMedDosage.trim(),
                frequency: freqText,
                reason: reasonText,
                isActive: true,
            },
        ]);

        setNewMedName('');
        setNewMedDosage('');
        setTimingMorn('0');
        setTimingNoon('0');
        setTimingEve('0');
        setTimingNight('0');
        setQuickPattern('');
        setMedDuration('0');
        setMedNotes('');
    };

    const handleRemoveMedication = (idx: number) => {
        setMedications(prev => prev.filter((_, i) => i !== idx));
    };

    const smoking = medicalHistory.smoking || 'NO';
    const alcohol = medicalHistory.alcohol || 'NO';
    const tobacco = medicalHistory.tobacco || 'NO';

    return (
        <div className="space-y-3">
            {/* ── Section 1: Patient Co-Morbidities & Clinical Conditions ── */}
            <div className="bg-white border border-slate-300 shadow-2xs overflow-hidden">
                <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                            <FileText size={13} className="text-teal-700" />
                            <span>Patient Co-Morbidities &amp; Clinical Conditions</span>
                        </h3>
                        <span className={`text-[10px] font-bold px-2 py-0.5 border flex items-center gap-1 ${
                            selectedConditions.length > 0
                                ? 'bg-amber-50 text-amber-900 border-amber-300'
                                : 'bg-slate-100 text-slate-600 border-slate-300'
                        }`}>
                            <Activity size={11} className="text-amber-600" />
                            {selectedConditions.length > 0 ? `${selectedConditions.length} Selected` : 'None Selected'}
                        </span>

                        {isCollapsed && (
                            <div className="flex items-center gap-1.5 ml-1 flex-wrap text-[11px]">
                                {allergies.length > 0 && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold border border-rose-200">
                                        <AlertTriangle className="w-3 h-3 text-rose-600" />
                                        {allergies.length} Allergy Alert
                                    </span>
                                )}
                                {medications.length > 0 && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 font-semibold border border-teal-200">
                                        <Pill className="w-3 h-3 text-teal-700" />
                                        {medications.length} Regular Meds
                                    </span>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="flex items-center gap-2">
                        {isLoading ? (
                            <span className="text-[11px] text-teal-600 animate-pulse font-medium">
                                Auto-fetching patient records...
                            </span>
                        ) : (
                            <span className="text-[11px] text-teal-700 font-medium">
                                {syncLabel}
                            </span>
                        )}
                        <button
                            type="button"
                            onClick={() => setIsCollapsed(!isCollapsed)}
                            className="p-1 rounded text-slate-500 hover:text-slate-800 hover:bg-slate-200 transition-colors cursor-pointer"
                            title={isCollapsed ? 'Expand Details' : 'Collapse'}
                        >
                            {isCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                        </button>
                    </div>
                </div>

                {!isCollapsed && (
                    <div className="p-3 space-y-2.5">
                        {/* Co-Morbidities Buttons */}
                        <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] font-black text-slate-800 uppercase tracking-wide mr-1">
                                    CO-MORBIDITIES :
                                </span>
                                {STANDARD_COMORBIDITIES.map(({ code, label, fullName }) => {
                                    const isChecked = selectedConditions.includes(code);
                                    return (
                                        <button
                                            key={code}
                                            type="button"
                                            onClick={() => toggleCondition(code)}
                                            title={fullName}
                                            className={`text-xs font-bold px-2.5 py-1 border rounded cursor-pointer transition-all flex items-center gap-1.5 ${
                                                isChecked
                                                    ? 'bg-amber-100 text-amber-950 border-amber-400 shadow-2xs ring-1 ring-amber-300'
                                                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50 hover:border-slate-400'
                                            }`}
                                        >
                                            <span className={`w-3.5 h-3.5 rounded-none border flex items-center justify-center text-[10px] font-black ${
                                                isChecked ? 'bg-amber-700 border-amber-700 text-white' : 'border-slate-400 bg-white'
                                            }`}>
                                                {isChecked ? '✓' : ''}
                                            </span>
                                            <span>{label}</span>
                                        </button>
                                    );
                                })}

                                {/* OTHERS Button */}
                                <button
                                    type="button"
                                    onClick={() => setShowAddCustomCondition(!showAddCustomCondition)}
                                    className={`text-xs font-bold px-2.5 py-1 border transition-all cursor-pointer flex items-center gap-1 ${
                                        showAddCustomCondition
                                            ? 'bg-teal-700 text-white border-teal-800'
                                            : 'bg-teal-50 text-teal-800 border-teal-300 hover:bg-teal-100'
                                    }`}
                                >
                                    <Plus size={12} strokeWidth={2.5} />
                                    <span>OTHERS</span>
                                </button>
                            </div>

                            {/* Others Quick Add Panel */}
                            {showAddCustomCondition && (
                                <div className="p-2.5 bg-slate-50 border border-teal-300 flex flex-wrap items-center gap-2 animate-in fade-in duration-100">
                                    <span className="text-[11px] font-bold text-slate-700">Quick Add:</span>
                                    <select
                                        defaultValue=""
                                        onChange={(e) => {
                                            if (e.target.value) handleAddCustomCondition(e.target.value);
                                        }}
                                        className="text-xs border border-slate-300 px-2 py-1 bg-white font-medium focus:outline-none focus:border-teal-600"
                                    >
                                        <option value="" disabled>-- Select Preset --</option>
                                        {OTHER_COMORBIDITY_OPTIONS.map(opt => (
                                            <option key={opt} value={opt} disabled={selectedConditions.includes(opt)}>
                                                {opt}
                                            </option>
                                        ))}
                                    </select>
                                    <input
                                        type="text"
                                        value={customConditionInput}
                                        onChange={(e) => setCustomConditionInput(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                handleAddCustomCondition(customConditionInput);
                                            }
                                        }}
                                        placeholder="Or type custom condition..."
                                        className="w-48 text-xs border border-slate-300 px-2 py-1 bg-white focus:outline-none focus:border-teal-600"
                                    />
                                    {customConditionInput.trim() && (
                                        <button
                                            type="button"
                                            onClick={() => handleAddCustomCondition(customConditionInput)}
                                            className="px-2 py-1 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
                                        >
                                            Add
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => setShowAddCustomCondition(false)}
                                        className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                                        title="Close"
                                    >
                                        <X size={13} />
                                    </button>
                                </div>
                            )}

                            {/* Inline Durations for Active Conditions */}
                            {selectedConditions.length > 0 && (
                                <div className="flex flex-wrap items-center gap-2 pt-1 pb-0.5">
                                    {selectedConditions.map((cond) => (
                                        <div
                                            key={cond}
                                            className="inline-flex items-center gap-1.5 bg-white border border-slate-300 px-2 py-1 shadow-2xs"
                                        >
                                            <span className="text-xs font-bold text-slate-800" title={cond}>
                                                {cond} :
                                            </span>
                                            <input
                                                type="text"
                                                value={conditionDurations[cond] || ''}
                                                onChange={(e) => handleConditionDurationChange(cond, e.target.value)}
                                                placeholder="Dur: e.g. 5 yrs"
                                                className="w-24 px-1.5 py-0.5 bg-slate-50 border border-slate-300 text-xs font-semibold text-slate-900 focus:outline-none focus:border-teal-600 focus:bg-white"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => removeCondition(cond)}
                                                className="text-slate-400 hover:text-rose-600 p-0.5 cursor-pointer"
                                                title={`Remove ${cond}`}
                                            >
                                                <X size={12} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Past Surgeries & Family History Strip */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 border-t border-slate-200">
                            {/* Past Surgeries */}
                            <div className="space-y-1">
                                <div className="flex items-center justify-between">
                                    <label className="text-[10px] font-extrabold text-slate-700 uppercase">
                                        Past Surgeries
                                    </label>
                                    <div className="flex items-center gap-3 text-xs">
                                        <label className="inline-flex items-center gap-1 cursor-pointer font-bold text-slate-700">
                                            <input
                                                type="radio"
                                                name="pmr_hasPastSurgeries"
                                                checked={Boolean(medicalHistory.hasPastSurgeries)}
                                                onChange={() => setMedicalHistory(prev => ({ ...prev, hasPastSurgeries: true }))}
                                                className="text-teal-600 focus:ring-0 cursor-pointer"
                                            />
                                            <span>Yes</span>
                                        </label>
                                        <label className="inline-flex items-center gap-1 cursor-pointer font-bold text-slate-700">
                                            <input
                                                type="radio"
                                                name="pmr_hasPastSurgeries"
                                                checked={!medicalHistory.hasPastSurgeries}
                                                onChange={() => setMedicalHistory(prev => ({ ...prev, hasPastSurgeries: false, pastSurgeries: '' }))}
                                                className="text-teal-600 focus:ring-0 cursor-pointer"
                                            />
                                            <span>No</span>
                                        </label>
                                    </div>
                                </div>
                                {medicalHistory.hasPastSurgeries && (
                                    <input
                                        type="text"
                                        value={medicalHistory.pastSurgeries || ''}
                                        onChange={(e) => setMedicalHistory(prev => ({ ...prev, pastSurgeries: e.target.value }))}
                                        placeholder="e.g. Appendectomy (2020), Cholecystectomy (2022)"
                                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-xs text-slate-800 focus:outline-none focus:border-teal-600 shadow-2xs"
                                    />
                                )}
                            </div>

                            {/* Family Medical History */}
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <label className="block text-[10px] font-extrabold text-slate-700 uppercase">
                                        Family Medical History
                                    </label>
                                    {selectedFamilyHistory.length > 0 && (
                                        <span className="text-[10px] text-amber-700 font-semibold">
                                            {selectedFamilyHistory.length} Selected
                                        </span>
                                    )}
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                    {FAMILY_HISTORY_OPTIONS.map((fam) => {
                                        const isFamChecked = selectedFamilyHistory.includes(fam);
                                        return (
                                            <button
                                                key={fam}
                                                type="button"
                                                onClick={() => toggleFamilyCondition(fam)}
                                                className={`text-[10px] font-bold px-2 py-0.5 border cursor-pointer transition-colors ${
                                                    isFamChecked
                                                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                                                        : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                                                }`}
                                            >
                                                {isFamChecked && '✓ '}
                                                {fam}
                                            </button>
                                        );
                                    })}
                                </div>
                                <input
                                    type="text"
                                    value={otherFamilyHistory}
                                    onChange={(e) => handleOtherFamilyChange(e.target.value)}
                                    placeholder="Other family history notes..."
                                    className="w-full px-2.5 py-1 bg-white border border-slate-300 rounded-none text-xs text-slate-800 focus:outline-none focus:border-teal-600 shadow-2xs"
                                />
                            </div>
                        </div>

                        {/* Personal History & Lifestyle Habits */}
                        <div className="pt-2 border-t border-slate-200 space-y-1.5">
                            <div className="flex items-center justify-between flex-wrap gap-1">
                                <label className="text-[10px] font-extrabold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 bg-teal-600 rounded-full inline-block" />
                                    <span>Personal History &amp; Lifestyle Habits</span>
                                </label>
                                <span className="text-[10px] text-slate-500 font-medium">
                                    Smoking, Alcohol &amp; Tobacco Habits
                                </span>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                                {/* Smoking */}
                                <div className="bg-slate-50/70 border border-slate-300 p-2 space-y-1">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-slate-800">Smoking :</span>
                                        <div className="flex items-center gap-3 text-xs font-bold">
                                            <label className="inline-flex items-center gap-1 cursor-pointer text-slate-800">
                                                <input
                                                    type="radio"
                                                    name="pmr_smoking"
                                                    checked={smoking === 'YES'}
                                                    onChange={() => setMedicalHistory(prev => ({ ...prev, smoking: 'YES' }))}
                                                    className="text-teal-600 focus:ring-0 cursor-pointer"
                                                />
                                                <span>YES</span>
                                            </label>
                                            <label className="inline-flex items-center gap-1 cursor-pointer text-slate-800">
                                                <input
                                                    type="radio"
                                                    name="pmr_smoking"
                                                    checked={smoking === 'NO'}
                                                    onChange={() => setMedicalHistory(prev => ({ ...prev, smoking: 'NO', smokingDetails: '' }))}
                                                    className="text-teal-600 focus:ring-0 cursor-pointer"
                                                />
                                                <span>NO</span>
                                            </label>
                                        </div>
                                    </div>
                                    {smoking === 'YES' && (
                                        <input
                                            type="text"
                                            value={medicalHistory.smokingDetails || ''}
                                            onChange={(e) => setMedicalHistory(prev => ({ ...prev, smokingDetails: e.target.value }))}
                                            placeholder="e.g. 5 cigs/day, 10 yrs"
                                            className="w-full px-2 py-1 bg-white border border-slate-300 rounded-none text-xs text-slate-800 focus:outline-none focus:border-teal-600 shadow-2xs"
                                        />
                                    )}
                                </div>

                                {/* Alcohol */}
                                <div className="bg-slate-50/70 border border-slate-300 p-2 space-y-1">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-slate-800">Alcohol :</span>
                                        <div className="flex items-center gap-3 text-xs font-bold">
                                            <label className="inline-flex items-center gap-1 cursor-pointer text-slate-800">
                                                <input
                                                    type="radio"
                                                    name="pmr_alcohol"
                                                    checked={alcohol === 'YES'}
                                                    onChange={() => setMedicalHistory(prev => ({ ...prev, alcohol: 'YES' }))}
                                                    className="text-teal-600 focus:ring-0 cursor-pointer"
                                                />
                                                <span>YES</span>
                                            </label>
                                            <label className="inline-flex items-center gap-1 cursor-pointer text-slate-800">
                                                <input
                                                    type="radio"
                                                    name="pmr_alcohol"
                                                    checked={alcohol === 'NO'}
                                                    onChange={() => setMedicalHistory(prev => ({ ...prev, alcohol: 'NO', alcoholDetails: '' }))}
                                                    className="text-teal-600 focus:ring-0 cursor-pointer"
                                                />
                                                <span>NO</span>
                                            </label>
                                        </div>
                                    </div>
                                    {alcohol === 'YES' && (
                                        <input
                                            type="text"
                                            value={medicalHistory.alcoholDetails || ''}
                                            onChange={(e) => setMedicalHistory(prev => ({ ...prev, alcoholDetails: e.target.value }))}
                                            placeholder="e.g. Occasional / Regular"
                                            className="w-full px-2 py-1 bg-white border border-slate-300 rounded-none text-xs text-slate-800 focus:outline-none focus:border-teal-600 shadow-2xs"
                                        />
                                    )}
                                </div>

                                {/* Tobacco Chewer */}
                                <div className="bg-slate-50/70 border border-slate-300 p-2 space-y-1">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-slate-800">Tobacco Chewer :</span>
                                        <div className="flex items-center gap-3 text-xs font-bold">
                                            <label className="inline-flex items-center gap-1 cursor-pointer text-slate-800">
                                                <input
                                                    type="radio"
                                                    name="pmr_tobacco"
                                                    checked={tobacco === 'YES'}
                                                    onChange={() => setMedicalHistory(prev => ({ ...prev, tobacco: 'YES' }))}
                                                    className="text-teal-600 focus:ring-0 cursor-pointer"
                                                />
                                                <span>YES</span>
                                            </label>
                                            <label className="inline-flex items-center gap-1 cursor-pointer text-slate-800">
                                                <input
                                                    type="radio"
                                                    name="pmr_tobacco"
                                                    checked={tobacco === 'NO'}
                                                    onChange={() => setMedicalHistory(prev => ({ ...prev, tobacco: 'NO', tobaccoDetails: '' }))}
                                                    className="text-teal-600 focus:ring-0 cursor-pointer"
                                                />
                                                <span>NO</span>
                                            </label>
                                        </div>
                                    </div>
                                    {tobacco === 'YES' && (
                                        <input
                                            type="text"
                                            value={medicalHistory.tobaccoDetails || ''}
                                            onChange={(e) => setMedicalHistory(prev => ({ ...prev, tobaccoDetails: e.target.value }))}
                                            placeholder="e.g. Gutkha, Paan"
                                            className="w-full px-2 py-1 bg-white border border-slate-300 rounded-none text-xs text-slate-800 focus:outline-none focus:border-teal-600 shadow-2xs"
                                        />
                                    )}
                                </div>
                            </div>

                            <input
                                type="text"
                                value={medicalHistory.personalNotes || ''}
                                onChange={(e) => setMedicalHistory(prev => ({ ...prev, personalNotes: e.target.value }))}
                                placeholder="Other personal history / lifestyle notes (e.g. Vegetarian diet, Normal sleep, Regular exercise)..."
                                className="w-full px-2.5 py-1 bg-white border border-slate-300 rounded-none text-xs text-slate-800 focus:outline-none focus:border-teal-600 shadow-2xs"
                            />
                        </div>
                    </div>
                )}
            </div>

            {/* ── Section 2: Known Allergies & Current Regular Medications ── */}
            {!isCollapsed && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {/* Known Allergies */}
                    <div className="bg-white border border-slate-300 p-3 shadow-2xs space-y-2">
                        <div className="flex items-center justify-between pb-1 border-b border-slate-200">
                            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                                <ShieldAlert size={13} className="text-rose-600" />
                                <span>Known Allergies</span>
                            </h4>
                            <span className="text-[10px] font-bold px-1.5 py-0.2 bg-rose-50 text-rose-800 border border-rose-200">
                                {allergies.length} Logged
                            </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                            <select
                                value={newAllergy.allergyType}
                                onChange={(e) => setNewAllergy(prev => ({ ...prev, allergyType: e.target.value }))}
                                className="px-2 py-1 bg-white border border-slate-300 rounded-none text-xs text-slate-800 focus:outline-none shrink-0"
                            >
                                <option value="Medicine">Medicine</option>
                                <option value="Food">Food</option>
                                <option value="Environment">Environment</option>
                                <option value="Other">Other</option>
                            </select>
                            <input
                                type="text"
                                value={newAllergy.allergenName}
                                onChange={(e) => setNewAllergy(prev => ({ ...prev, allergenName: e.target.value }))}
                                placeholder="Allergen (e.g. Penicillin, Sulfa)"
                                className="flex-1 px-2 py-1 bg-white border border-slate-300 rounded-none text-xs text-slate-800 focus:outline-none focus:border-teal-600 shadow-2xs"
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleAddAllergy();
                                    }
                                }}
                            />
                            <button
                                type="button"
                                onClick={handleAddAllergy}
                                className="px-2.5 py-1 bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold rounded-none shadow-2xs flex items-center gap-1 cursor-pointer"
                            >
                                <Plus size={12} />
                                <span>Add</span>
                            </button>
                        </div>

                        <div className="space-y-1 max-h-28 overflow-y-auto">
                            {allergies.length === 0 ? (
                                <p className="text-[11px] text-slate-400 italic py-1">No known allergies logged</p>
                            ) : (
                                allergies.map((a, i) => (
                                    <div key={i} className="flex items-center justify-between px-2 py-1 bg-rose-50/70 border border-rose-200 text-xs">
                                        <span className="font-bold text-rose-900">
                                            [{a.allergyType}] {a.allergenName}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveAllergy(i)}
                                            className="text-rose-600 hover:text-rose-800 p-0.5 cursor-pointer"
                                        >
                                            <Trash2 size={12} />
                                        </button>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    {/* Current Regular Medications */}
                    <div className="bg-white border border-slate-300 p-3 shadow-2xs space-y-2">
                        <div className="flex items-center justify-between pb-1 border-b border-slate-200">
                            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                                <Pill size={13} className="text-teal-700" />
                                <span>Current Regular Medications</span>
                            </h4>
                            <span className="text-[10px] font-bold px-1.5 py-0.2 bg-teal-50 text-teal-800 border border-teal-200">
                                {medications.length} Prescribed
                            </span>
                        </div>

                        <div className="p-2.5 bg-slate-50 border border-slate-200 space-y-2">
                            <div className="flex items-center gap-2">
                                <div className="flex-1">
                                    <label className="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">Medicine Name</label>
                                    <input
                                        type="text"
                                        value={newMedName}
                                        onChange={(e) => setNewMedName(e.target.value)}
                                        placeholder="Medicine (e.g. Tab Metformin)"
                                        className="w-full px-2 py-1 bg-white border border-slate-300 rounded-none text-xs text-slate-800 focus:outline-none focus:border-teal-600 shadow-2xs"
                                    />
                                </div>
                                <div className="w-28 shrink-0">
                                    <label className="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">Dosage</label>
                                    <input
                                        type="text"
                                        value={newMedDosage}
                                        onChange={(e) => setNewMedDosage(e.target.value)}
                                        placeholder="Dosage (500mg)"
                                        className="w-full px-2 py-1 bg-white border border-slate-300 rounded-none text-xs text-slate-800 focus:outline-none focus:border-teal-600 shadow-2xs"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                                {/* Frequency / Timing */}
                                <div className="space-y-1">
                                    <label className="block text-[10px] font-bold text-slate-700">Frequency / Timing</label>
                                    <div className="grid grid-cols-4 gap-1 text-center">
                                        <div>
                                            <span className="block text-[9px] text-slate-500 font-semibold mb-0.5">Morn</span>
                                            <input
                                                type="text"
                                                value={timingMorn}
                                                onChange={(e) => { setTimingMorn(e.target.value); setQuickPattern(''); }}
                                                className="w-full text-center px-1 py-1 bg-white border border-slate-300 rounded-none text-xs font-bold text-slate-800 focus:outline-none focus:border-teal-600"
                                            />
                                        </div>
                                        <div>
                                            <span className="block text-[9px] text-slate-500 font-semibold mb-0.5">Noon</span>
                                            <input
                                                type="text"
                                                value={timingNoon}
                                                onChange={(e) => { setTimingNoon(e.target.value); setQuickPattern(''); }}
                                                className="w-full text-center px-1 py-1 bg-white border border-slate-300 rounded-none text-xs font-bold text-slate-800 focus:outline-none focus:border-teal-600"
                                            />
                                        </div>
                                        <div>
                                            <span className="block text-[9px] text-slate-500 font-semibold mb-0.5">Eve</span>
                                            <input
                                                type="text"
                                                value={timingEve}
                                                onChange={(e) => { setTimingEve(e.target.value); setQuickPattern(''); }}
                                                className="w-full text-center px-1 py-1 bg-white border border-slate-300 rounded-none text-xs font-bold text-slate-800 focus:outline-none focus:border-teal-600"
                                            />
                                        </div>
                                        <div>
                                            <span className="block text-[9px] text-slate-500 font-semibold mb-0.5">Night</span>
                                            <input
                                                type="text"
                                                value={timingNight}
                                                onChange={(e) => { setTimingNight(e.target.value); setQuickPattern(''); }}
                                                className="w-full text-center px-1 py-1 bg-white border border-slate-300 rounded-none text-xs font-bold text-slate-800 focus:outline-none focus:border-teal-600"
                                            />
                                        </div>
                                    </div>
                                    <select
                                        value={quickPattern}
                                        onChange={(e) => handleQuickPatternChange(e.target.value)}
                                        className="w-full mt-1 px-2 py-1 bg-white border border-slate-300 rounded-none text-xs text-slate-700 focus:outline-none focus:border-teal-600 cursor-pointer"
                                    >
                                        <option value="">(or choose quick pattern)</option>
                                        <option value="1-0-1">1-0-1 (Twice Daily)</option>
                                        <option value="1-1-1">1-1-1 (Thrice Daily)</option>
                                        <option value="1-0-0">1-0-0 (Morning only)</option>
                                        <option value="0-0-1">0-0-1 (Bedtime only)</option>
                                        <option value="SOS">SOS (As needed)</option>
                                    </select>
                                </div>

                                {/* Instruction */}
                                <div className="space-y-1.5">
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-700 mb-0.5">Instruction</label>
                                        <select
                                            value={medInstruction}
                                            onChange={(e) => setMedInstruction(e.target.value)}
                                            className="w-full px-2 py-1 bg-white border border-slate-300 rounded-none text-xs text-slate-700 focus:outline-none focus:border-teal-600 cursor-pointer"
                                        >
                                            <option value="After Food">After Food</option>
                                            <option value="Before Food">Before Food</option>
                                            <option value="With Food">With Food</option>
                                            <option value="Empty Stomach">Empty Stomach</option>
                                            <option value="At Bedtime">At Bedtime</option>
                                            <option value="As Directed">As Directed</option>
                                        </select>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-end gap-2 pt-1 border-t border-slate-200">
                                <div className="flex-1">
                                    <label className="block text-[10px] font-bold text-slate-700 mb-0.5">Additional Notes</label>
                                    <input
                                        type="text"
                                        value={medNotes}
                                        onChange={(e) => setMedNotes(e.target.value)}
                                        placeholder="Notes..."
                                        className="w-full px-2 py-1 bg-white border border-slate-300 rounded-none text-xs text-slate-800 focus:outline-none focus:border-teal-600"
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                handleAddMedication();
                                            }
                                        }}
                                    />
                                </div>
                                <button
                                    type="button"
                                    onClick={handleAddMedication}
                                    className="px-3 py-1 bg-rose-800 hover:bg-rose-900 text-white text-xs font-bold rounded-none shadow-2xs flex items-center gap-1 cursor-pointer h-[28px]"
                                >
                                    <Plus size={12} />
                                    <span>Add</span>
                                </button>
                            </div>
                        </div>

                        <div className="space-y-1 max-h-28 overflow-y-auto">
                            {medications.length === 0 ? (
                                <p className="text-[11px] text-slate-400 italic py-1">No regular medications logged</p>
                            ) : (
                                medications.map((m, i) => (
                                    <div key={i} className="flex items-center justify-between px-2 py-1 bg-teal-50/70 border border-teal-200 text-xs gap-2">
                                        <span className="font-semibold text-teal-950 truncate">
                                            <b>{m.medicationName}</b>
                                            {m.dosage ? ` • ${m.dosage}` : ''}
                                            {m.frequency ? ` • ${m.frequency}` : ''}
                                            {m.reason ? ` (${m.reason})` : ''}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveMedication(i)}
                                            className="text-rose-600 hover:text-rose-800 p-0.5 cursor-pointer shrink-0"
                                        >
                                            <Trash2 size={12} />
                                        </button>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
