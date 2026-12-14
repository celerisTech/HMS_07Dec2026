'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
    X, HeartPulse, Activity, CheckCircle,
    Search, Plus, Trash2, Loader2, Save,
    ShieldAlert, Pill, FileText, Check, Info, Stethoscope
} from 'lucide-react';
import { toast } from 'sonner';
import GenericMedicineSelect from './GenericMedicineSelect';
import ComorbidityDurationInput from './ComorbidityDurationInput';

export interface MedicalHistoryData {
    preExistingDiseases: string;
    chronicConditions?: string;
    hasPastSurgeries?: boolean;
    pastSurgeries?: string;
    familyMedicalHistory?: string;
}

export interface MedicationItem {
    id?: string;
    medicationName: string;
    dosage?: string;
    frequency?: string;
    duration?: string;
    instruction?: string;
    notes?: string;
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

interface NurseTriageModalProps {
    isOpen: boolean;
    onClose: () => void;
    visit: any;
    onSaved: (updatedVisit: any) => void;
}

// Comprehensive 38 clinical conditions merged from Image 1 & Image 3
export const ALL_CLINICAL_CONDITIONS = [
    // Column 1
    'Bleeding Disorder',
    'Diabetes',
    'Diabetes mellitus',
    'Haemophilia',
    'HCV(Hepatitis)',
    'HBV(Hepatitis)',
    'Chronic Liver Disease',
    'Sinusitis',
    'Ulcer',
    'Gastric Ulcer',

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
    'BPH',

    // Column 3
    'Arthritis',
    'Cancer',
    'Heart Pacemaker',
    'Heart Disease',
    'Cardiac Disease',
    'Jaundice',
    'Psychiatric Care',
    'Hypothyroidism',
    'Hyperthyroidism',
    'Ulcerative Colitis',

    // Column 4
    'Asthma',
    'Bronchial asthma',
    'Glaucoma',
    'Chronic Kidney Disease',
    'Rheumatic Disease',
    'Crohn\'s Disease'
];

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

export const mapDiseaseToCode = (name: string): string => {
    const s = name.toLowerCase().trim();
    if (s === 'diabetes' || s === 'dm' || s.includes('diabetes')) return 'DM';
    if (s === 'hypertension' || s === 'htn' || s.includes('hypertension') || s.includes('bp')) return 'HTN';
    if (s === 'epilepsy' || s === 'seizures' || s === 'seizure') return 'Seizures';
    if (s.includes('thyroid')) return 'Thyroid';
    if (s === 'coronary artery disease' || s === 'cad' || s.includes('coronary')) return 'CAD';
    if (s === 'chronic kidney disease' || s === 'ckd' || s.includes('kidney')) return 'CKD';
    if (s.includes('asthma') || s.includes('copd') || s.includes('bronchial')) return 'COPD/BA';
    if (s.includes('cva') || s.includes('tia') || s.includes('stroke')) return 'CVA/TIA';
    return name;
};

export const FAMILY_HISTORY_OPTIONS = [
    'Diabetes',
    'Hypertension',
    'Coronary Artery Disease',
    'Asthma',
    'Cancer',
    'Epilepsy',
    'Stroke'
];

export default function NurseTriageModal({
    isOpen,
    onClose,
    visit,
    onSaved,
}: NurseTriageModalProps) {
    const [loadingPatient, setLoadingPatient] = useState(false);
    const [saving, setSaving] = useState(false);
    const [historyLoaded, setHistoryLoaded] = useState(false);
    const [hasSavedDraft, setHasSavedDraft] = useState(false);
    const draftReadyRef = useRef(false);

    // Vitals State
    const [weight, setWeight] = useState('');
    const [height, setHeight] = useState('');
    const [bloodPressure, setBloodPressure] = useState('');
    const [pulseRate, setPulseRate] = useState('');
    const [saturation, setSaturation] = useState('');
    const [respiratoryRate, setRespiratoryRate] = useState('');
    const [temperature, setTemperature] = useState('');

    // Medical Conditions & Patient Remarks
    const [selectedConditions, setSelectedConditions] = useState<string[]>([]);
    const [otherConditions, setOtherConditions] = useState('');
    const [conditionDurations, setConditionDurations] = useState<Record<string, string>>({});
    const [showAddCustomCondition, setShowAddCustomCondition] = useState(false);
    const [customConditionInput, setCustomConditionInput] = useState('');

    // Past Surgeries & Family History
    const [hasPastSurgeries, setHasPastSurgeries] = useState<'YES' | 'NO'>('NO');
    const [pastSurgeriesText, setPastSurgeriesText] = useState('');
    const [selectedFamilyHistory, setSelectedFamilyHistory] = useState<string[]>([]);
    const [familyConditionDurations, setFamilyConditionDurations] = useState<Record<string, string>>({});
    const [otherFamilyHistory, setOtherFamilyHistory] = useState('');

    // Personal History & Habits (Smoking, Alcohol, Tobacco Habits)
    const [smoking, setSmoking] = useState<'YES' | 'NO'>('NO');
    const [smokingDetails, setSmokingDetails] = useState('');
    const [alcohol, setAlcohol] = useState<'YES' | 'NO'>('NO');
    const [alcoholDetails, setAlcoholDetails] = useState('');
    const [tobacco, setTobacco] = useState<'YES' | 'NO'>('NO');
    const [tobaccoDetails, setTobaccoDetails] = useState('');
    const [personalNotes, setPersonalNotes] = useState('');

    // Regular Medications (Structured Entry matching Prescription)
    const [medications, setMedications] = useState<MedicationItem[]>([]);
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

    // Allergies
    const [allergies, setAllergies] = useState<AllergyItem[]>([]);
    const [newAllergy, setNewAllergy] = useState({
        allergyType: 'Medicine',
        allergenName: '',
        reaction: '',
        severity: 'Moderate'
    });

    // Auto-calculate BMI
    const bmiValue = useMemo(() => {
        const w = parseFloat(weight);
        const h = parseFloat(height);
        if (!w || !h || h <= 0) return null;
        const meters = h / 100;
        const val = w / (meters * meters);
        if (isNaN(val) || !isFinite(val)) return null;
        return val.toFixed(1);
    }, [weight, height]);

    const bmiCategory = useMemo(() => {
        if (!bmiValue) return null;
        const num = parseFloat(bmiValue);
        if (num < 18.5) return { label: 'Underweight', color: 'text-amber-700 bg-amber-50 border-amber-300' };
        if (num < 25) return { label: 'Normal', color: 'text-emerald-700 bg-emerald-50 border-emerald-300' };
        if (num < 30) return { label: 'Overweight', color: 'text-orange-700 bg-orange-50 border-orange-300' };
        return { label: 'Obese', color: 'text-rose-700 bg-rose-50 border-rose-300' };
    }, [bmiValue]);

    // Initialize data from visit & auto-fetch from patient profile
    useEffect(() => {
        if (!isOpen || !visit) {
            draftReadyRef.current = false;
            return;
        }

        draftReadyRef.current = false;
        const draftKey = visit.id ? `nurse_triage_draft_${visit.id}` : null;

        const restoreDraftIfPresent = () => {
            if (!draftKey) {
                setHasSavedDraft(false);
                draftReadyRef.current = true;
                return;
            }
            try {
                const raw = localStorage.getItem(draftKey);
                if (raw) {
                    const d = JSON.parse(raw);
                    if (d && typeof d === 'object') {
                        if (d.weight !== undefined) setWeight(d.weight);
                        if (d.height !== undefined) setHeight(d.height);
                        if (d.bloodPressure !== undefined) setBloodPressure(d.bloodPressure);
                        if (d.pulseRate !== undefined) setPulseRate(d.pulseRate);
                        if (d.saturation !== undefined) setSaturation(d.saturation);
                        if (d.respiratoryRate !== undefined) setRespiratoryRate(d.respiratoryRate);
                        if (d.temperature !== undefined) setTemperature(d.temperature);
                        if (Array.isArray(d.selectedConditions)) setSelectedConditions(d.selectedConditions);
                        if (d.otherConditions !== undefined) setOtherConditions(d.otherConditions);
                        if (d.conditionDurations && typeof d.conditionDurations === 'object') setConditionDurations(d.conditionDurations);
                        if (d.hasPastSurgeries === 'YES' || d.hasPastSurgeries === 'NO') setHasPastSurgeries(d.hasPastSurgeries);
                        if (d.pastSurgeriesText !== undefined) setPastSurgeriesText(d.pastSurgeriesText);
                        if (Array.isArray(d.selectedFamilyHistory)) setSelectedFamilyHistory(d.selectedFamilyHistory);
                        if (d.familyConditionDurations && typeof d.familyConditionDurations === 'object') setFamilyConditionDurations(d.familyConditionDurations);
                        if (d.otherFamilyHistory !== undefined) setOtherFamilyHistory(d.otherFamilyHistory);
                        if (d.smoking === 'YES' || d.smoking === 'NO') setSmoking(d.smoking);
                        if (d.smokingDetails !== undefined) setSmokingDetails(d.smokingDetails);
                        if (d.alcohol === 'YES' || d.alcohol === 'NO') setAlcohol(d.alcohol);
                        if (d.alcoholDetails !== undefined) setAlcoholDetails(d.alcoholDetails);
                        if (d.tobacco === 'YES' || d.tobacco === 'NO') setTobacco(d.tobacco);
                        if (d.tobaccoDetails !== undefined) setTobaccoDetails(d.tobaccoDetails);
                        if (d.personalNotes !== undefined) setPersonalNotes(d.personalNotes);
                        if (Array.isArray(d.medications)) setMedications(d.medications);
                        if (Array.isArray(d.allergies)) setAllergies(d.allergies);
                        setHasSavedDraft(true);
                    }
                } else {
                    setHasSavedDraft(false);
                }
            } catch {
                setHasSavedDraft(false);
            } finally {
                draftReadyRef.current = true;
            }
        };

        // 1. Initialize vitals from current visit
        setWeight(visit.weight ? String(visit.weight) : '');
        setHeight(visit.height ? String(visit.height) : '');
        setBloodPressure(visit.bloodPressure || '');
        setPulseRate(visit.pulseRate ? String(visit.pulseRate) : '');
        setSaturation(visit.saturation ? String(visit.saturation) : '');
        setTemperature(visit.temperature ? String(visit.temperature) : '');

        let initRR = visit.respiratoryRate ? String(visit.respiratoryRate) : '';
        if (!initRR && visit.notes) {
            try {
                const parsed = typeof visit.notes === 'string' && visit.notes.trim().startsWith('{') ? JSON.parse(visit.notes) : visit.notes;
                if (parsed?.vitals?.respiratoryRate) {
                    initRR = String(parsed.vitals.respiratoryRate);
                } else if (parsed?.respiratoryRate) {
                    initRR = String(parsed.respiratoryRate);
                }
            } catch {}
        }
        setRespiratoryRate(initRR);

        const patientId = visit.patientId || visit.patient?.id;
        if (!patientId) {
            restoreDraftIfPresent();
            return;
        }

        // 2. Auto-fetch clinical history, allergies, and medications for repeat/returning patients
        const fetchClinicalHistory = async () => {
            setLoadingPatient(true);
            try {
                const res = await fetch(`/api/patients/${patientId}`);
                const result = await res.json();
                if (result.success && result.data) {
                    const p = result.data;
                    const hist = Array.isArray(p.medicalHistory) ? (p.medicalHistory[0] || {}) : (p.medicalHistory || {});

                    // Parse Doctor-Recorded Clinical Conditions & Co-morbidities
                    const isHabit = (s: string) => {
                        const l = s.toLowerCase();
                        return l.includes('smoking') || l.includes('alcohol') || l.includes('tobacco');
                    };

                    const doctorRecorded: string[] = [];

                    const savedPreStr = hist.preExistingDiseases || '';
                    if (savedPreStr) {
                        const parsed = savedPreStr.split(',').map((s: string) => s.trim()).filter(Boolean);
                        parsed.forEach((c: string) => {
                            if (!isHabit(c)) {
                                const mapped = mapDiseaseToCode(c);
                                if (!doctorRecorded.some(dr => dr.toLowerCase() === mapped.toLowerCase())) {
                                    doctorRecorded.push(mapped);
                                }
                            }
                        });
                    }

                    if (visit.notes) {
                        try {
                            const vNotes = typeof visit.notes === 'string' && visit.notes.trim().startsWith('{') ? JSON.parse(visit.notes) : null;
                            if (vNotes && Array.isArray(vNotes.comorbidities)) {
                                vNotes.comorbidities.forEach((c: string) => {
                                    if (c && !isHabit(c)) {
                                        const mapped = mapDiseaseToCode(c);
                                        if (!doctorRecorded.some(dr => dr.toLowerCase() === mapped.toLowerCase())) {
                                            doctorRecorded.push(mapped);
                                        }
                                    }
                                });
                            }
                            if (vNotes && (vNotes.triageRemarks || vNotes.otherConditions)) {
                                setOtherConditions(vNotes.triageRemarks || vNotes.otherConditions);
                            }
                        } catch {}
                    }

                    setSelectedConditions(doctorRecorded);

                    // Parse Personal History (Smoking, Alcohol, Tobacco Habits)
                    let pSmoking: 'YES' | 'NO' = 'NO';
                    let pSmokingDet = '';
                    let pAlcohol: 'YES' | 'NO' = 'NO';
                    let pAlcoholDet = '';
                    let pTobacco: 'YES' | 'NO' = 'NO';
                    let pTobaccoDet = '';
                    let pNotes = '';

                    // 1. From visit notes JSON
                    if (visit.notes) {
                        try {
                            const vNotes = typeof visit.notes === 'string' && visit.notes.trim().startsWith('{') ? JSON.parse(visit.notes) : null;
                            if (vNotes) {
                                if (vNotes.smoking !== undefined && vNotes.smoking !== null) pSmoking = vNotes.smoking ? 'YES' : 'NO';
                                if (vNotes.alcohol !== undefined && vNotes.alcohol !== null) pAlcohol = vNotes.alcohol ? 'YES' : 'NO';
                                if (vNotes.tobacco !== undefined && vNotes.tobacco !== null) pTobacco = vNotes.tobacco ? 'YES' : 'NO';
                                if (vNotes.personalHistory) {
                                    if (vNotes.personalHistory.smokingDetails) pSmokingDet = vNotes.personalHistory.smokingDetails;
                                    if (vNotes.personalHistory.alcoholDetails) pAlcoholDet = vNotes.personalHistory.alcoholDetails;
                                    if (vNotes.personalHistory.tobaccoDetails) pTobaccoDet = vNotes.personalHistory.tobaccoDetails;
                                    if (vNotes.personalHistory.personalNotes) pNotes = vNotes.personalHistory.personalNotes;
                                }
                            }
                        } catch {}
                    }

                    // 2. From patient medicalHistory notes
                    if (hist.notes) {
                        try {
                            const hNotes = typeof hist.notes === 'string' && hist.notes.trim().startsWith('{') ? JSON.parse(hist.notes) : null;
                            if (hNotes) {
                                if (hNotes.smoking !== undefined && pSmoking === 'NO') pSmoking = hNotes.smoking ? 'YES' : 'NO';
                                if (hNotes.alcohol !== undefined && pAlcohol === 'NO') pAlcohol = hNotes.alcohol ? 'YES' : 'NO';
                                if (hNotes.tobacco !== undefined && pTobacco === 'NO') pTobacco = hNotes.tobacco ? 'YES' : 'NO';
                                if (!pSmokingDet && hNotes.smokingDetails) pSmokingDet = hNotes.smokingDetails;
                                if (!pAlcoholDet && hNotes.alcoholDetails) pAlcoholDet = hNotes.alcoholDetails;
                                if (!pTobaccoDet && hNotes.tobaccoDetails) pTobaccoDet = hNotes.tobaccoDetails;
                                if (!pNotes && hNotes.personalNotes) pNotes = hNotes.personalNotes;
                            }
                        } catch {}
                    }

                    // 3. Fallback from historical preExistingDiseases string
                    if (savedPreStr) {
                        const lowPre = savedPreStr.toLowerCase();
                        if (lowPre.includes('smoking')) pSmoking = 'YES';
                        if (lowPre.includes('alcohol')) pAlcohol = 'YES';
                        if (lowPre.includes('tobacco')) pTobacco = 'YES';
                    }

                    setSmoking(pSmoking);
                    setSmokingDetails(pSmokingDet);
                    setAlcohol(pAlcohol);
                    setAlcoholDetails(pAlcoholDet);
                    setTobacco(pTobacco);
                    setTobaccoDetails(pTobaccoDet);
                    setPersonalNotes(pNotes);

                    // Auto-fetch Duration of Co-morbidities & Individual Condition Durations
                    let pDuration = '';
                    let pConditionDurations: Record<string, string> = {};

                    if (visit.notes) {
                        try {
                            const vNotes = typeof visit.notes === 'string' && visit.notes.trim().startsWith('{') ? JSON.parse(visit.notes) : null;
                            if (vNotes?.duration) pDuration = vNotes.duration;
                            if (vNotes?.conditionDurations && typeof vNotes.conditionDurations === 'object') {
                                pConditionDurations = { ...vNotes.conditionDurations };
                            }
                        } catch {}
                    }
                    if (hist.notes) {
                        try {
                            const hNotes = typeof hist.notes === 'string' && hist.notes.trim().startsWith('{') ? JSON.parse(hist.notes) : null;
                            if (!pDuration && hNotes?.duration) pDuration = hNotes.duration;
                            if (Object.keys(pConditionDurations).length === 0 && hNotes?.conditionDurations && typeof hNotes.conditionDurations === 'object') {
                                pConditionDurations = { ...hNotes.conditionDurations };
                            }
                        } catch {}
                    }
                    if (pDuration && Object.keys(pConditionDurations).length === 0) {
                        if (pDuration.includes(':')) {
                            pDuration.split(',').forEach((part: string) => {
                                const [k, v] = part.split(':').map((s: string) => s.trim());
                                if (k && v) pConditionDurations[k] = v;
                            });
                        } else if (doctorRecorded.length === 1) {
                            pConditionDurations[doctorRecorded[0]] = pDuration;
                        }
                    }
                    setConditionDurations(pConditionDurations);

                    // Past Surgeries
                    if (hist.pastSurgeries && hist.pastSurgeries.trim()) {
                        setHasPastSurgeries('YES');
                        setPastSurgeriesText(hist.pastSurgeries);
                    } else {
                        setHasPastSurgeries('NO');
                        setPastSurgeriesText('');
                    }

                    // Family Medical History & Condition Durations
                    let pFamilyDurations: Record<string, string> = {};
                    if (visit.notes) {
                        try {
                            const vNotes = typeof visit.notes === 'string' && visit.notes.trim().startsWith('{') ? JSON.parse(visit.notes) : null;
                            if (vNotes?.familyConditionDurations && typeof vNotes.familyConditionDurations === 'object') {
                                pFamilyDurations = { ...vNotes.familyConditionDurations };
                            }
                        } catch {}
                    }
                    if (hist.notes) {
                        try {
                            const hNotes = typeof hist.notes === 'string' && hist.notes.trim().startsWith('{') ? JSON.parse(hist.notes) : null;
                            if (Object.keys(pFamilyDurations).length === 0 && hNotes?.familyConditionDurations && typeof hNotes.familyConditionDurations === 'object') {
                                pFamilyDurations = { ...hNotes.familyConditionDurations };
                            }
                        } catch {}
                    }

                    const famStr = hist.familyMedicalHistory || '';
                    if (famStr) {
                        const famParsed = famStr.split(',').map((s: string) => s.trim()).filter(Boolean);
                        const loadedFamList: string[] = [];
                        const otherFamList: string[] = [];
                        famParsed.forEach((item: string) => {
                            const match = item.match(/^([^(]+)\s*\(([^)]+)\)$/);
                            let condName = item;
                            let condDur = '';
                            if (match) {
                                condName = match[1].trim();
                                condDur = match[2].trim();
                            }
                            const matchedOption = FAMILY_HISTORY_OPTIONS.find(fo => fo.toLowerCase() === condName.toLowerCase());
                            if (matchedOption) {
                                if (!loadedFamList.includes(matchedOption)) {
                                    loadedFamList.push(matchedOption);
                                }
                                if (condDur && !pFamilyDurations[matchedOption]) {
                                    pFamilyDurations[matchedOption] = condDur;
                                }
                            } else {
                                otherFamList.push(item);
                            }
                        });

                        setSelectedFamilyHistory(loadedFamList);
                        setOtherFamilyHistory(otherFamList.join(', '));
                    } else {
                        setSelectedFamilyHistory([]);
                        setOtherFamilyHistory('');
                    }
                    setFamilyConditionDurations(pFamilyDurations);

                    // Regular Medications (prioritize visit notes, fallback to patient profile)
                    let loadedMeds: MedicationItem[] = [];
                    if (visit.notes) {
                        try {
                            const vNotes = typeof visit.notes === 'string' && visit.notes.trim().startsWith('{') ? JSON.parse(visit.notes) : null;
                            if (vNotes && Array.isArray(vNotes.medications) && vNotes.medications.length > 0) {
                                loadedMeds = vNotes.medications;
                            }
                        } catch {}
                    }
                    if (loadedMeds.length === 0 && Array.isArray(p.regularMedications) && p.regularMedications.length > 0) {
                        loadedMeds = p.regularMedications.map((m: any) => ({
                            id: m.id,
                            medicationName: m.medicationName,
                            dosage: m.dosage || '',
                            frequency: m.frequency || '',
                            instruction: m.reason || '',
                            isActive: m.isActive ?? true,
                        }));
                    }
                    setMedications(loadedMeds);

                    // Allergies (prioritize visit notes, fallback to patient profile)
                    let loadedAllergies: AllergyItem[] = [];
                    if (visit.notes) {
                        try {
                            const vNotes = typeof visit.notes === 'string' && visit.notes.trim().startsWith('{') ? JSON.parse(visit.notes) : null;
                            if (vNotes && Array.isArray(vNotes.allergies) && vNotes.allergies.length > 0) {
                                loadedAllergies = vNotes.allergies;
                            }
                        } catch {}
                    }
                    if (loadedAllergies.length === 0 && Array.isArray(p.allergies) && p.allergies.length > 0) {
                        loadedAllergies = p.allergies.map((a: any) => ({
                            id: a.id,
                            allergyType: a.allergyType || 'Medicine',
                            allergenName: a.allergenName || a.allergyName || '',
                            reaction: a.reaction || '',
                            severity: a.severity || 'Moderate',
                        }));
                    }
                    setAllergies(loadedAllergies);

                    // Default height/weight from patient profile if not already set on this visit
                    if (!visit.weight && p.weight) setWeight(String(p.weight));
                    if (!visit.height && p.height) setHeight(String(p.height));

                    const hasPriorData = !!(
                        savedPreStr ||
                        hist.pastSurgeries ||
                        hist.familyMedicalHistory ||
                        (Array.isArray(p.allergies) && p.allergies.length > 0) ||
                        (Array.isArray(p.regularMedications) && p.regularMedications.length > 0)
                    );
                    setHistoryLoaded(hasPriorData);
                }
            } catch (err) {
                console.error('Error auto-fetching patient clinical history:', err);
            } finally {
                setLoadingPatient(false);
                restoreDraftIfPresent();
            }
        };

        fetchClinicalHistory();
    }, [isOpen, visit]);

    // Autosave draft to localStorage on every change so closing & reopening preserves data
    useEffect(() => {
        if (!isOpen || !visit?.id || !draftReadyRef.current) return;
        const draftKey = `nurse_triage_draft_${visit.id}`;
        try {
            localStorage.setItem(
                draftKey,
                JSON.stringify({
                    weight,
                    height,
                    bloodPressure,
                    pulseRate,
                    saturation,
                    respiratoryRate,
                    temperature,
                    selectedConditions,
                    otherConditions,
                    conditionDurations,
                    hasPastSurgeries,
                    pastSurgeriesText,
                    selectedFamilyHistory,
                    familyConditionDurations,
                    otherFamilyHistory,
                    smoking,
                    smokingDetails,
                    alcohol,
                    alcoholDetails,
                    tobacco,
                    tobaccoDetails,
                    personalNotes,
                    medications,
                    allergies,
                })
            );
            setHasSavedDraft(true);
        } catch {
            // Ignore storage quota errors
        }
    }, [
        isOpen,
        visit?.id,
        weight,
        height,
        bloodPressure,
        pulseRate,
        saturation,
        respiratoryRate,
        temperature,
        selectedConditions,
        otherConditions,
        conditionDurations,
        hasPastSurgeries,
        pastSurgeriesText,
        selectedFamilyHistory,
        familyConditionDurations,
        otherFamilyHistory,
        smoking,
        smokingDetails,
        alcohol,
        alcoholDetails,
        tobacco,
        tobaccoDetails,
        personalNotes,
        medications,
        allergies,
    ]);

    if (!isOpen || !visit) return null;

    const patient = visit.patient || {};
    const doctor = visit.doctor || {};

    const handleConditionDurationChange = (condition: string, duration: string) => {
        setConditionDurations(prev => ({
            ...prev,
            [condition]: duration
        }));
    };

    const toggleCondition = (code: string) => {
        setSelectedConditions(prev => {
            if (prev.includes(code)) {
                return prev.filter(c => c !== code);
            } else {
                return [...prev, code];
            }
        });
    };

    const removeCondition = (cond: string) => {
        setSelectedConditions(prev => prev.filter(c => c !== cond));
        setConditionDurations(prev => {
            const next = { ...prev };
            delete next[cond];
            return next;
        });
    };

    const handleAddCustomCondition = (condName: string) => {
        const trimmed = condName.trim();
        if (!trimmed) return;
        const code = mapDiseaseToCode(trimmed);
        if (!selectedConditions.some(c => c.toLowerCase() === code.toLowerCase())) {
            setSelectedConditions(prev => [...prev, code]);
        }
        setCustomConditionInput('');
        setShowAddCustomCondition(false);
    };

    // Combined list of selected conditions from checkboxes and other conditions input
    const allSelectedConditionsList = useMemo(() => {
        const list = [...selectedConditions];
        if (otherConditions.trim()) {
            const others = otherConditions.split(',').map(s => s.trim()).filter(Boolean);
            others.forEach(o => {
                if (!list.some(item => item.toLowerCase() === o.toLowerCase())) {
                    list.push(o);
                }
            });
        }
        return list;
    }, [selectedConditions, otherConditions]);

    const toggleFamilyCondition = (condition: string) => {
        setSelectedFamilyHistory(prev => {
            const next = prev.includes(condition)
                ? prev.filter(c => c !== condition)
                : [...prev, condition];
            if (!next.includes(condition)) {
                setFamilyConditionDurations(d => {
                    const copy = { ...d };
                    delete copy[condition];
                    return copy;
                });
            }
            return next;
        });
    };

    const handleQuickPatternChange = (pat: string) => {
        setQuickPattern(pat);
        if (pat === '1-0-1') {
            setTimingMorn('1'); setTimingNoon('0'); setTimingEve('0'); setTimingNight('1');
        } else if (pat === '1-1-1') {
            setTimingMorn('1'); setTimingNoon('1'); setTimingEve('0'); setTimingNight('1');
        } else if (pat === '1-0-0') {
            setTimingMorn('1'); setTimingNoon('0'); setTimingEve('0'); setTimingNight('0');
        } else if (pat === '0-0-1') {
            setTimingMorn('0'); setTimingNoon('0'); setTimingEve('0'); setTimingNight('1');
        } else if (pat === '0-1-0') {
            setTimingMorn('0'); setTimingNoon('1'); setTimingEve('0'); setTimingNight('0');
        } else if (pat === 'SOS') {
            setTimingMorn('0'); setTimingNoon('0'); setTimingEve('0'); setTimingNight('0');
        }
    };

    const handleAddMedication = (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        if (!newMedName.trim()) {
            toast.warning('Please enter medication name');
            return;
        }

        const freqDisplay = quickPattern === 'SOS' 
            ? 'SOS' 
            : (timingEve !== '0'
                ? `${timingMorn}-${timingNoon}-${timingEve}-${timingNight}`
                : (timingMorn !== '0' || timingNoon !== '0' || timingNight !== '0'
                    ? `${timingMorn}-${timingNoon}-${timingNight}`
                    : ''));
        const durationStr = medDuration && medDuration !== '0' ? `${medDuration} ${medDurationUnit}` : '';

        setMedications(prev => [
            ...prev,
            {
                medicationName: newMedName.trim(),
                dosage: newMedDosage.trim() || undefined,
                frequency: freqDisplay || undefined,
                duration: durationStr || undefined,
                instruction: medInstruction || undefined,
                notes: medNotes.trim() || undefined,
                isActive: true
            }
        ]);

        setNewMedName('');
        setNewMedDosage('');
        setTimingMorn('0');
        setTimingNoon('0');
        setTimingEve('0');
        setTimingNight('0');
        setQuickPattern('');
        setMedDuration('0');
        setMedDurationUnit('Days');
        setMedInstruction('After Food');
        setMedNotes('');
    };

    const handleRemoveMedication = (index: number) => {
        setMedications(prev => prev.filter((_, i) => i !== index));
    };

    const handleAddAllergy = (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        if (!newAllergy.allergenName.trim()) return;
        setAllergies(prev => [
            ...prev,
            {
                allergyType: newAllergy.allergyType,
                allergenName: newAllergy.allergenName.trim(),
                reaction: newAllergy.reaction.trim() || undefined,
                severity: newAllergy.severity || undefined
            }
        ]);
        setNewAllergy({ allergyType: 'Medicine', allergenName: '', reaction: '', severity: 'Moderate' });
    };

    const handleRemoveAllergy = (index: number) => {
        setAllergies(prev => prev.filter((_, i) => i !== index));
    };

    // Save Vitals & Clinical History
    const handleSave = async () => {
        setSaving(true);
        const loadingToast = toast.loading('Saving Vitals & Clinical History...');
        try {
            // Combine pre-existing conditions
            const allPre = [...selectedConditions];
            if (otherConditions.trim()) {
                const others = otherConditions.split(',').map(s => s.trim()).filter(Boolean);
                others.forEach(o => {
                    if (!allPre.some(ap => ap.toLowerCase() === o.toLowerCase())) {
                        allPre.push(o);
                    }
                });
            }

            // Combine family history with durations
            const allFam = [...selectedFamilyHistory];
            const familyHistoryParts = [...allFam];
            if (otherFamilyHistory.trim()) {
                const famOthers = otherFamilyHistory.split(',').map(s => s.trim()).filter(Boolean);
                famOthers.forEach(o => {
                    if (!allFam.some(af => af.toLowerCase() === o.toLowerCase())) {
                        familyHistoryParts.push(o);
                    }
                });
            }
            const familyHistorySummary = familyHistoryParts.join(', ');

            const medicalHistoryPayload: MedicalHistoryData = {
                preExistingDiseases: allPre.join(', '),
                chronicConditions: allPre.join(', '),
                hasPastSurgeries: hasPastSurgeries === 'YES',
                pastSurgeries: hasPastSurgeries === 'YES' ? pastSurgeriesText.trim() : '',
                familyMedicalHistory: familyHistorySummary
            };

            // ── Auto-commit any in-progress medication input if nurse didn't click "+ Add" ──
            const finalMedications = [...medications];
            if (newMedName.trim()) {
                const freqDisplay = quickPattern === 'SOS' 
                    ? 'SOS' 
                    : (timingEve !== '0'
                        ? `${timingMorn}-${timingNoon}-${timingEve}-${timingNight}`
                        : (timingMorn !== '0' || timingNoon !== '0' || timingNight !== '0'
                            ? `${timingMorn}-${timingNoon}-${timingNight}`
                            : ''));
                const durationStr = medDuration && medDuration !== '0' ? `${medDuration} ${medDurationUnit}` : '';
                const pendingMed: MedicationItem = {
                    medicationName: newMedName.trim(),
                    dosage: newMedDosage.trim() || undefined,
                    frequency: freqDisplay || undefined,
                    duration: durationStr || undefined,
                    instruction: medInstruction || undefined,
                    notes: medNotes.trim() || undefined,
                    isActive: true
                };
                finalMedications.push(pendingMed);
                setMedications(finalMedications);
                setNewMedName('');
                setNewMedDosage('');
            }

            // ── Auto-commit any in-progress allergy input if nurse didn't click "+ Add" ──
            const finalAllergies = [...allergies];
            if (newAllergy.allergenName.trim()) {
                const pendingAllergy: AllergyItem = {
                    allergyType: newAllergy.allergyType,
                    allergenName: newAllergy.allergenName.trim(),
                    reaction: newAllergy.reaction.trim() || undefined,
                    severity: newAllergy.severity || undefined
                };
                finalAllergies.push(pendingAllergy);
                setAllergies(finalAllergies);
                setNewAllergy({ allergyType: 'Medicine', allergenName: '', reaction: '', severity: 'Moderate' });
            }

            const medsSummary = finalMedications
                .map(m => {
                    let str = m.medicationName;
                    if (m.dosage) str += ` ${m.dosage}`;
                    if (m.frequency) str += ` (${m.frequency})`;
                    if (m.instruction) str += ` - ${m.instruction}`;
                    if (m.duration) str += ` - ${m.duration}`;
                    if (m.notes) str += ` [${m.notes}]`;
                    return str;
                })
                .filter(Boolean)
                .join(', ');

            const pastSurgeriesSummary = hasPastSurgeries === 'YES' ? (pastSurgeriesText.trim() || 'Yes') : 'None';

            // Compile combined duration summary for backwards compatibility
            const validCondDurations = allSelectedConditionsList
                .map(c => conditionDurations[c] ? { c, d: conditionDurations[c] } : null)
                .filter(Boolean) as { c: string; d: string }[];
            const overallDuration = validCondDurations.length === 1
                ? validCondDurations[0].d
                : validCondDurations.map(x => `${x.c}: ${x.d}`).join(', ');

            let existingNotesObj: any = {};
            if (visit.notes) {
                try {
                    if (typeof visit.notes === 'string' && visit.notes.trim().startsWith('{')) {
                        existingNotesObj = JSON.parse(visit.notes);
                    }
                } catch {}
            }
            const existingVitals = existingNotesObj.vitals || {};
            const updatedNotesObj = {
                ...existingNotesObj,
                respiratoryRate: respiratoryRate ? String(respiratoryRate).trim() : null,
                vitals: {
                    ...existingVitals,
                    pulseRate: pulseRate || null,
                    bloodPressure: bloodPressure || null,
                    saturation: saturation || null,
                    temperature: temperature || null,
                    respiratoryRate: respiratoryRate ? String(respiratoryRate).trim() : null,
                },
                comorbidities: allPre,
                conditionDurations,
                duration: overallDuration,
                pastSurgeries: pastSurgeriesSummary,
                familyHistory: familyHistorySummary,
                familyConditionDurations,
                regularMedications: medsSummary,
                medications: finalMedications,
                allergies: finalAllergies,
                smoking: smoking === 'YES',
                smokingDetails: smoking === 'YES' ? smokingDetails.trim() : '',
                alcohol: alcohol === 'YES',
                alcoholDetails: alcohol === 'YES' ? alcoholDetails.trim() : '',
                tobacco: tobacco === 'YES',
                tobaccoDetails: tobacco === 'YES' ? tobaccoDetails.trim() : '',
                personalHistory: {
                    smoking: smoking === 'YES',
                    smokingDetails: smoking === 'YES' ? smokingDetails.trim() : '',
                    alcohol: alcohol === 'YES',
                    alcoholDetails: alcohol === 'YES' ? alcoholDetails.trim() : '',
                    tobacco: tobacco === 'YES',
                    tobaccoDetails: tobacco === 'YES' ? tobaccoDetails.trim() : '',
                    personalNotes: personalNotes.trim(),
                }
            };

            const payload: any = {
                weight: weight || null,
                height: height || null,
                bloodPressure: bloodPressure || null,
                pulseRate: pulseRate || null,
                saturation: saturation || null,
                temperature: temperature || null,
                respiratoryRate: respiratoryRate ? String(respiratoryRate).trim() : null,
                currentStation: 'CONSULTATION', // Ready for doctor consultation
                duration: overallDuration,
                conditionDurations,
                pastSurgeries: pastSurgeriesSummary,
                familyHistory: familyHistorySummary,
                familyConditionDurations,
                regularMedications: medsSummary,
                comorbidities: allPre,
                medicalHistory: medicalHistoryPayload,
                personalHistory: {
                    smoking: smoking === 'YES',
                    smokingDetails: smoking === 'YES' ? smokingDetails.trim() : '',
                    alcohol: alcohol === 'YES',
                    alcoholDetails: alcohol === 'YES' ? alcoholDetails.trim() : '',
                    tobacco: tobacco === 'YES',
                    tobaccoDetails: tobacco === 'YES' ? tobaccoDetails.trim() : '',
                    personalNotes: personalNotes.trim(),
                },
                medications: finalMedications,
                allergies: finalAllergies,
                notes: JSON.stringify(updatedNotesObj)
            };

            const res = await fetch(`/api/op/visits/${visit.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });

            const result = await res.json();
            if (result.success) {
                if (visit?.id) {
                    try {
                        localStorage.removeItem(`nurse_triage_draft_${visit.id}`);
                    } catch {}
                }
                setHasSavedDraft(false);
                toast.success('Vitals & Clinical History saved! Patient sent to Doctor Consultation.', { id: loadingToast });
                onSaved(result.data);
                onClose();
            } else {
                toast.error(result.error || 'Failed to save triage data', { id: loadingToast });
            }
        } catch (err: any) {
            console.error('Error saving nurse triage:', err);
            toast.error(err.message || 'Error saving nurse triage data', { id: loadingToast });
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-2xs p-2 sm:p-3 overflow-y-auto font-sans">
            <div className="bg-white rounded-none border border-slate-300 shadow-2xl w-full max-w-[1500px] max-h-[96vh] flex flex-col my-auto animate-in fade-in zoom-in-95 duration-150">

                {/* ── Header Matching Manage OP Theme ── */}
                <div className="bg-[#f8fafc] border-b border-slate-300 px-4 py-2.5 flex items-center justify-between shrink-0 shadow-2xs">
                    <div className="flex items-center gap-2">
                        <span className="p-1.5 bg-teal-50 border border-teal-200 text-teal-700">
                            <HeartPulse size={16} strokeWidth={2.5} />
                        </span>
                        <div>
                            <div className="flex items-center gap-2">
                                <h2 className="text-sm font-bold text-slate-900 tracking-wide">
                                    Nurse Triage • Clinical Vitals & Medical History
                                </h2>
                                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 bg-teal-700 text-white border border-teal-800">
                                    Token #{visit.tokenNumber}
                                </span>
                                {hasSavedDraft && (
                                    <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200">
                                        Autosaved
                                    </span>
                                )}
                            </div>
                            <p className="text-[11px] text-slate-500 font-medium">
                                Auto-syncs to Doctor's OP Case Sheet & Inpatient (IP) Transfer
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={saving}
                        className="text-slate-400 hover:text-slate-700 p-1 hover:bg-slate-200 rounded-none cursor-pointer transition-colors"
                        title="Close (Esc)"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* ── Patient Context Strip ── */}
                <div className="bg-white border-b border-slate-200 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                        <div className="w-7 h-7 bg-teal-100 text-teal-800 border border-teal-300 font-extrabold flex items-center justify-center text-xs">
                            {patient.firstName ? patient.firstName[0] : 'P'}
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-extrabold text-slate-900 text-sm">
                                {patient.firstName} {patient.lastName}
                            </span>
                            <span className="text-[11px] font-mono font-bold text-slate-600 bg-slate-100 px-1.5 py-0.2 border border-slate-300">
                                {patient.patientId || patient.id}
                            </span>
                            {patient.gender && (
                                <span className="text-[10px] font-bold text-slate-700 bg-slate-100 px-1.5 py-0.2 border border-slate-300">
                                    {patient.gender}
                                </span>
                            )}
                            <span className="text-slate-400">•</span>
                            <span className="text-slate-600">
                                Consulting Dr: <strong className="text-slate-900">Dr. {doctor.firstName} {doctor.lastName}</strong>
                            </span>
                            <span className="text-slate-400">•</span>
                            <span className="text-slate-600">
                                Phone: <strong className="text-slate-900">{patient.phone || '-'}</strong>
                            </span>
                        </div>
                    </div>

                    {/* Returning Patient Auto-fetch Badge */}
                    {historyLoaded && (
                        <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 px-2.5 py-0.5 text-[11px] font-semibold flex items-center gap-1 shadow-2xs">
                            <CheckCircle size={13} className="text-emerald-600" />
                            <span>Auto-fetched saved history from profile</span>
                        </div>
                    )}
                </div>

                {/* ── Modal Scrollable Body: Single Screen View ── */}
                <div className="p-3 sm:p-4 overflow-y-auto space-y-3.5 flex-1 bg-[#f8fafc]">

                    {/* ── Section 1: Clinical Vitals & Measurements ── */}
                    <div className="bg-white border border-slate-300 p-3 shadow-2xs space-y-2">
                        <div className="flex items-center justify-between pb-1.5 border-b border-slate-200">
                            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                                <Activity size={13} className="text-teal-700" />
                                <span>Clinical Vitals & Measurements</span>
                            </h3>
                            <span className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-300 px-2 py-0.5">
                                Mandatory for Doctor Consultation
                            </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 pt-1">
                            {/* Weight */}
                            <div>
                                <label className="block text-[10px] font-extrabold text-slate-600 uppercase mb-0.5">
                                    Weight (kg)
                                </label>
                                <input
                                    type="text"
                                    value={weight}
                                    onChange={(e) => setWeight(e.target.value)}
                                    placeholder="e.g. 70"
                                    className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-none text-xs font-bold text-slate-800 focus:outline-none focus:border-teal-600 shadow-2xs"
                                />
                            </div>

                            {/* Height */}
                            <div>
                                <label className="block text-[10px] font-extrabold text-slate-600 uppercase mb-0.5">
                                    Height (cm)
                                </label>
                                <input
                                    type="text"
                                    value={height}
                                    onChange={(e) => setHeight(e.target.value)}
                                    placeholder="e.g. 170"
                                    className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-none text-xs font-bold text-slate-800 focus:outline-none focus:border-teal-600 shadow-2xs"
                                />
                            </div>

                            {/* BMI (Auto) */}
                            <div>
                                <label className="block text-[10px] font-extrabold text-slate-600 uppercase mb-0.5">
                                    BMI (Calculated)
                                </label>
                                <div className="h-[31px] px-2 bg-slate-50 border border-slate-300 flex items-center justify-between">
                                    <span className="text-xs font-extrabold text-slate-800">
                                        {bmiValue || '—'}
                                    </span>
                                    {bmiCategory && (
                                        <span className={`text-[9px] font-extrabold uppercase px-1 py-0.2 border ${bmiCategory.color}`}>
                                            {bmiCategory.label}
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* BP */}
                            <div>
                                <label className="block text-[10px] font-extrabold text-slate-600 uppercase mb-0.5">
                                    BP (mmHg)
                                </label>
                                <input
                                    type="text"
                                    value={bloodPressure}
                                    onChange={(e) => {
                                        let v = e.target.value.replace(/[^0-9]/g, '');
                                        if (v.length > 3) {
                                            v = v.slice(0, 3) + '/' + v.slice(3, 6);
                                        }
                                        setBloodPressure(v);
                                    }}
                                    maxLength={7}
                                    placeholder="120/80"
                                    className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-none text-xs font-bold text-slate-800 focus:outline-none focus:border-teal-600 shadow-2xs font-mono"
                                />
                            </div>

                            {/* Pulse */}
                            <div>
                                <label className="block text-[10px] font-extrabold text-slate-600 uppercase mb-0.5">
                                    Pulse (bpm)
                                </label>
                                <input
                                    type="text"
                                    value={pulseRate}
                                    onChange={(e) => setPulseRate(e.target.value)}
                                    placeholder="e.g. 72"
                                    className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-none text-xs font-bold text-slate-800 focus:outline-none focus:border-teal-600 shadow-2xs"
                                />
                            </div>

                            {/* SpO2 */}
                            <div>
                                <label className="block text-[10px] font-extrabold text-slate-600 uppercase mb-0.5">
                                    SpO2 (%)
                                </label>
                                <input
                                    type="text"
                                    value={saturation}
                                    onChange={(e) => setSaturation(e.target.value)}
                                    placeholder="e.g. 98"
                                    className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-none text-xs font-bold text-slate-800 focus:outline-none focus:border-teal-600 shadow-2xs"
                                />
                            </div>

                            {/* Resp Rate */}
                            <div>
                                <label className="block text-[10px] font-extrabold text-slate-600 uppercase mb-0.5 truncate" title="Resp Rate (Cycles/min)">
                                    Resp Rate (Cycles/min)
                                </label>
                                <input
                                    type="text"
                                    value={respiratoryRate}
                                    onChange={(e) => setRespiratoryRate(e.target.value)}
                                    placeholder="e.g. 18"
                                    className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-none text-xs font-bold text-slate-800 focus:outline-none focus:border-teal-600 shadow-2xs"
                                />
                            </div>

                            {/* Temp */}
                            <div>
                                <label className="block text-[10px] font-extrabold text-slate-600 uppercase mb-0.5">
                                    Temp (°F)
                                </label>
                                <input
                                    type="text"
                                    value={temperature}
                                    onChange={(e) => setTemperature(e.target.value)}
                                    placeholder="e.g. 98.6"
                                    className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-none text-xs font-bold text-slate-800 focus:outline-none focus:border-teal-600 shadow-2xs"
                                />
                            </div>
                        </div>
                    </div>

                    {/* ── Section 2: Clinical Medical History & Co-Morbidities ── */}
                    <div className="bg-white border border-slate-300 p-3 shadow-2xs space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-200">
                            <div className="flex items-center gap-2">
                                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                                    <FileText size={13} className="text-teal-700" />
                                    <span>Patient Co-Morbidities & Clinical Conditions</span>
                                </h3>
                                <span className={`text-[10px] font-bold px-2 py-0.5 border flex items-center gap-1 ${
                                    selectedConditions.length > 0
                                        ? 'bg-amber-50 text-amber-900 border-amber-300'
                                        : 'bg-slate-100 text-slate-600 border-slate-300'
                                }`}>
                                    <Activity size={11} className="text-amber-600" />
                                    {selectedConditions.length > 0 ? `${selectedConditions.length} Selected` : 'None Selected'}
                                </span>
                            </div>
                            <span className="text-[11px] text-teal-700 font-medium">
                                (Auto-syncs with Doctor OP Case Sheet)
                            </span>
                        </div>

                        {/* Co-Morbidities Buttons matching Sarashwadhy Hospital physical case sheet */}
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

                            {/* Simple Inline Durations for Active Conditions */}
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
                                            <ComorbidityDurationInput
                                                value={conditionDurations[cond] || ''}
                                                onChange={(val) => handleConditionDurationChange(cond, val)}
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
                                                name="hasPastSurgeries"
                                                checked={hasPastSurgeries === 'YES'}
                                                onChange={() => setHasPastSurgeries('YES')}
                                                className="text-teal-600 focus:ring-0"
                                            />
                                            <span>Yes</span>
                                        </label>
                                        <label className="inline-flex items-center gap-1 cursor-pointer font-bold text-slate-700">
                                            <input
                                                type="radio"
                                                name="hasPastSurgeries"
                                                checked={hasPastSurgeries === 'NO'}
                                                onChange={() => {
                                                    setHasPastSurgeries('NO');
                                                    setPastSurgeriesText('');
                                                }}
                                                className="text-teal-600 focus:ring-0"
                                            />
                                            <span>No</span>
                                        </label>
                                    </div>
                                </div>
                                {hasPastSurgeries === 'YES' && (
                                    <input
                                        type="text"
                                        value={pastSurgeriesText}
                                        onChange={(e) => setPastSurgeriesText(e.target.value)}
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
                                    onChange={(e) => setOtherFamilyHistory(e.target.value)}
                                    placeholder="Other family history notes..."
                                    className="w-full px-2.5 py-1 bg-white border border-slate-300 rounded-none text-xs text-slate-800 focus:outline-none focus:border-teal-600 shadow-2xs"
                                />
                            </div>
                        </div>

                        {/* ── Personal History & Habits (Smoking, Alcohol, Tobacco Habits) ── */}
                        <div className="pt-2 border-t border-slate-200 space-y-1.5">
                            <div className="flex items-center justify-between">
                                <label className="text-[10px] font-extrabold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 bg-teal-600 rounded-full inline-block" />
                                    <span>Personal History & Lifestyle Habits</span>
                                </label>
                                <span className="text-[10px] text-slate-500 font-medium">
                                    Auto-fills Doctor OP Case Sheet habits (Smoking & Alcohol)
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
                                                    name="triage_smoking"
                                                    checked={smoking === 'YES'}
                                                    onChange={() => setSmoking('YES')}
                                                    className="text-teal-600 focus:ring-0 cursor-pointer"
                                                />
                                                <span>YES</span>
                                            </label>
                                            <label className="inline-flex items-center gap-1 cursor-pointer text-slate-800">
                                                <input
                                                    type="radio"
                                                    name="triage_smoking"
                                                    checked={smoking === 'NO'}
                                                    onChange={() => {
                                                        setSmoking('NO');
                                                        setSmokingDetails('');
                                                    }}
                                                    className="text-teal-600 focus:ring-0 cursor-pointer"
                                                />
                                                <span>NO</span>
                                            </label>
                                        </div>
                                    </div>
                                    {smoking === 'YES' && (
                                        <input
                                            type="text"
                                            value={smokingDetails}
                                            onChange={(e) => setSmokingDetails(e.target.value)}
                                            placeholder="e.g. 5 cigs/day, 10 yrs"
                                            className="w-full px-2 py-1 bg-white border border-slate-300 rounded-none text-xs text-slate-800 focus:outline-none focus:border-teal-600 shadow-2xs"
                                        />
                                    )}
                                </div>

                                {/* Alcoholic */}
                                <div className="bg-slate-50/70 border border-slate-300 p-2 space-y-1">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-slate-800">Alcohol :</span>
                                        <div className="flex items-center gap-3 text-xs font-bold">
                                            <label className="inline-flex items-center gap-1 cursor-pointer text-slate-800">
                                                <input
                                                    type="radio"
                                                    name="triage_alcohol"
                                                    checked={alcohol === 'YES'}
                                                    onChange={() => setAlcohol('YES')}
                                                    className="text-teal-600 focus:ring-0 cursor-pointer"
                                                />
                                                <span>YES</span>
                                            </label>
                                            <label className="inline-flex items-center gap-1 cursor-pointer text-slate-800">
                                                <input
                                                    type="radio"
                                                    name="triage_alcohol"
                                                    checked={alcohol === 'NO'}
                                                    onChange={() => {
                                                        setAlcohol('NO');
                                                        setAlcoholDetails('');
                                                    }}
                                                    className="text-teal-600 focus:ring-0 cursor-pointer"
                                                />
                                                <span>NO</span>
                                            </label>
                                        </div>
                                    </div>
                                    {alcohol === 'YES' && (
                                        <input
                                            type="text"
                                            value={alcoholDetails}
                                            onChange={(e) => setAlcoholDetails(e.target.value)}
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
                                                    name="triage_tobacco"
                                                    checked={tobacco === 'YES'}
                                                    onChange={() => setTobacco('YES')}
                                                    className="text-teal-600 focus:ring-0 cursor-pointer"
                                                />
                                                <span>YES</span>
                                            </label>
                                            <label className="inline-flex items-center gap-1 cursor-pointer text-slate-800">
                                                <input
                                                    type="radio"
                                                    name="triage_tobacco"
                                                    checked={tobacco === 'NO'}
                                                    onChange={() => {
                                                        setTobacco('NO');
                                                        setTobaccoDetails('');
                                                    }}
                                                    className="text-teal-600 focus:ring-0 cursor-pointer"
                                                />
                                                <span>NO</span>
                                            </label>
                                        </div>
                                    </div>
                                    {tobacco === 'YES' && (
                                        <input
                                            type="text"
                                            value={tobaccoDetails}
                                            onChange={(e) => setTobaccoDetails(e.target.value)}
                                            placeholder="e.g. Gutkha, Paan"
                                            className="w-full px-2 py-1 bg-white border border-slate-300 rounded-none text-xs text-slate-800 focus:outline-none focus:border-teal-600 shadow-2xs"
                                        />
                                    )}
                                </div>
                            </div>

                            {/* General Personal / Lifestyle Notes */}
                            <div>
                                <input
                                    type="text"
                                    value={personalNotes}
                                    onChange={(e) => setPersonalNotes(e.target.value)}
                                    placeholder="Other personal history / lifestyle notes (e.g. Vegetarian diet, Normal sleep, Regular exercise)..."
                                    className="w-full px-2.5 py-1 bg-white border border-slate-300 rounded-none text-xs text-slate-800 focus:outline-none focus:border-teal-600 shadow-2xs"
                                />
                            </div>
                        </div>
                    </div>

                    {/* ── Section 3: Allergies & Current Medications (Compact Integrated) ── */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">

                        {/* Allergies Box */}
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

                            {/* Add allergy inline */}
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
                                    onClick={() => handleAddAllergy()}
                                    className="px-2.5 py-1 bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold rounded-none shadow-2xs flex items-center gap-1 cursor-pointer"
                                >
                                    <Plus size={12} />
                                    <span>Add</span>
                                </button>
                            </div>

                            {/* Allergies list */}
                            <div className="space-y-1 max-h-24 overflow-y-auto">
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

                        {/* Regular Medications Box */}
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

                            {/* Add medication structured form matching Image 2 */}
                            <div className="p-2.5 bg-slate-50 border border-slate-200 space-y-2">
                                {/* Medicine name & dosage row */}
                                <div className="flex items-center gap-2">
                                    <div className="flex-1">
                                        <label className="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">Medicine Name</label>
                                        <GenericMedicineSelect
                                            value={newMedName}
                                            onChange={setNewMedName}
                                            placeholder="Select generic name or type medicine..."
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

                                {/* Timing, Duration, Instruction Grid matching Image 2 */}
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

                                {/* Additional Notes & Add Button */}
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
                                        onClick={() => handleAddMedication()}
                                        className="px-4 py-1.5 bg-[#78184a] hover:bg-[#5e1239] text-white text-xs font-bold rounded-none shadow-2xs flex items-center gap-1 cursor-pointer shrink-0"
                                    >
                                        <Plus size={13} />
                                        <span>Add</span>
                                    </button>
                                </div>
                            </div>

                            {/* Medications list */}
                            <div className="space-y-1 max-h-36 overflow-y-auto pt-1">
                                {medications.length === 0 ? (
                                    <p className="text-[11px] text-slate-400 italic py-1">No regular medications logged</p>
                                ) : (
                                    medications.map((m, i) => (
                                        <div key={i} className="flex items-center justify-between px-2.5 py-1.5 bg-teal-50/70 border border-teal-200 text-xs">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <span className="font-bold text-teal-950">
                                                    {m.medicationName} {m.dosage ? `(${m.dosage})` : ''}
                                                </span>
                                                {m.frequency && (
                                                    <span className="px-1.5 py-0.2 bg-teal-100 text-teal-800 border border-teal-300 font-extrabold text-[10px]">
                                                        {m.frequency}
                                                    </span>
                                                )}
                                                {m.instruction && (
                                                    <span className="px-1.5 py-0.2 bg-slate-100 text-slate-700 border border-slate-200 text-[10px]">
                                                        {m.instruction}
                                                    </span>
                                                )}
                                                {m.duration && (
                                                    <span className="px-1.5 py-0.2 bg-blue-50 text-blue-700 border border-blue-200 font-semibold text-[10px]">
                                                        {m.duration}
                                                    </span>
                                                )}
                                                {m.notes && (
                                                    <span className="text-[10px] text-slate-500 italic">
                                                        [{m.notes}]
                                                    </span>
                                                )}
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveMedication(i)}
                                                className="text-rose-600 hover:text-rose-800 p-0.5 cursor-pointer shrink-0 ml-2"
                                                title="Remove medication"
                                            >
                                                <Trash2 size={12} />
                                            </button>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>

                    </div>
                </div>

                {/* ── Modal Footer ── */}
                <div className="bg-[#f8fafc] border-t border-slate-300 px-4 py-2.5 flex items-center justify-between shrink-0 shadow-2xs">
                    <p className="text-xs text-slate-500 font-medium">
                        Patient status will automatically update to <strong className="text-slate-800">With Doctor (Consultation Queue)</strong> upon saving.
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
                            className="px-5 py-1.5 bg-[#ea580c] hover:bg-[#c2410c] text-white text-xs font-bold rounded-none shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                            {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                            <span>Save Vitals & Send to Doctor</span>
                        </button>
                    </div>
                </div>

            </div>
        </div>
    );
}
