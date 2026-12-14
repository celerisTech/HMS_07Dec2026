'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  FileText, Printer, Save, CheckCircle2, AlertCircle, Clock,
  Search, ShieldCheck, Activity, Stethoscope, Scissors, Droplets,
  Calendar, User, Check, RefreshCw, ChevronLeft, ChevronRight, ChevronDown, FileCheck, Filter,
  Sparkles, Layers, AlertTriangle, Baby, CheckSquare, Square,
  ClipboardCheck, UserCheck, Heart, ArrowRight, Eye, Edit3,
  Plus, Trash2, Pill, Zap, Star, BookmarkPlus, RotateCcw, X, Lock, PenTool, Loader2
} from 'lucide-react';
import { toast } from 'sonner';
import { HOSPITAL_FORMS_REGISTRY, FormDefinition, HospitalHeaderConfig } from '@/lib/reports/hospital-forms-registry';
import { printStandardHospitalForm, generateStandardHospitalFormHtml, FormPatientContext } from '@/lib/reports/form-generator';
import { CustomFormDefinition } from '@/lib/reports/custom-forms-types';
import { generateDynamicFormA4Html } from '@/lib/reports/dynamic-form-generator';
import DynamicFormInteractiveRenderer from '@/app/components/forms/DynamicFormInteractiveRenderer';
import { getHospitalCurrentTime } from '@/lib/utils/time';
import InvestigationInlineView from '@/app/components/op/InvestigationInlineView';
import PrescriptionInlineView from '@/app/components/op/PrescriptionInlineView';
import { formatDate } from '@/lib/utils/format';
import { getInitialFormDefaults, extractLastOpClinicalData, extractLastOpPrescriptions } from './standard-forms/getInitialFormDefaults';
import RH007DoctorProgressNotesView from './standard-forms/RH007DoctorProgressNotesView';
import StopMedicationModal, { StopModalState, DiscontinuationType } from './standard-forms/modals/StopMedicationModal';
import BedsideSignatureModal, { SignatureModalState } from './standard-forms/modals/BedsideSignatureModal';
import RH012DrugChartMARView from './standard-forms/RH012DrugChartMARView';
import { validateVital } from './standard-forms/validateVital';
import { renderInteractiveFields } from './standard-forms/StandardFormsInteractiveRenderer';
import { resolvePatientClinicalContext } from '@/lib/clinical/patient-clinical-context';
export { validateVital };

interface StandardFormsWorkspaceTabProps {
  admissionId: string;
  admission: any;
  defaultFormCode?: string;
  hideSidebar?: boolean;
  onNavigateForm?: (formCode: string) => void;
  readOnly?: boolean;
  readOnlyDoctorForms?: boolean;
}

// ------------------------------------------------------------------------------------------------
// LOGICAL CLINICAL CARE-PATHWAY STAGES (STRICT HOSPITAL CHRONOLOGICAL ORDER)
// ------------------------------------------------------------------------------------------------
interface ClinicalStage {
  id: string;
  label: string;
  tamilLabel: string;
  icon: any;
  color: string;
  badgeBg: string;
  formCodes: string[];
}

const CLINICAL_STAGES: ClinicalStage[] = [
  {
    id: 'STAGE_ADMISSION',
    label: '1. Admission & Consents',
    tamilLabel: 'சேர்க்கை & சட்ட ஒப்புதல்கள்',
    icon: ShieldCheck,
    color: 'text-indigo-600',
    badgeBg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    formCodes: ['RH/001_CARD', 'RH/002', 'RH/015', 'RH/016', 'RH/017', 'RH/028', 'RH/040']
  },
  {
    id: 'STAGE_OT_SURGERY',
    label: '2. OT & Surgical Suite',
    tamilLabel: 'அறுவை சிகிச்சை அரங்கு',
    icon: Scissors,
    color: 'text-rose-600',
    badgeBg: 'bg-rose-50 text-rose-700 border-rose-200',
    formCodes: ['RH/018', 'RH/019', 'RH/020', 'RH/021', 'RH/022', 'RH/023', 'RH/024', 'RH/025', 'RH/026', 'RH/032']
  },
  {
    id: 'STAGE_WARD_MONITORING',
    label: '3. Inpatient Ward Monitoring',
    tamilLabel: 'வார்டு கண்காணிப்பு & சிகிச்சை',
    icon: Activity,
    color: 'text-teal-600',
    badgeBg: 'bg-teal-50 text-teal-700 border-teal-200',
    formCodes: ['RH/006', 'RH/007', 'RH/008', 'RH/009', 'RH/010', 'RH/011', 'RH/012', 'RH/013', 'RH/014', 'RH/030']
  },
  {
    id: 'STAGE_TRANSFUSION_SPECIALIZED',
    label: '4. Transfusion & Specialized',
    tamilLabel: 'இரத்தப் பரிமாற்றம் & சிறப்புப் பிரிவு',
    icon: Droplets,
    color: 'text-amber-600',
    badgeBg: 'bg-amber-50 text-amber-700 border-amber-200',
    formCodes: ['RH/028', 'HEMODIALYSIS_FLOW', 'RH/027', 'RH/034']
  },
  {
    id: 'STAGE_MATERNITY_NEONATAL',
    label: '5. Maternity & Neonatal',
    tamilLabel: 'மகப்பேறு & பச்சிளங்குழந்தை',
    icon: Baby,
    color: 'text-pink-600',
    badgeBg: 'bg-pink-50 text-pink-700 border-pink-200',
    formCodes: ['RH/001', 'RH/033', 'RH/035']
  },
  {
    id: 'STAGE_EMERGENCY_MLC',
    label: '6. Emergency & Medico-Legal (MLC)',
    tamilLabel: 'விபத்து & அவசர சிகிச்சை (MLC)',
    icon: AlertTriangle,
    color: 'text-orange-600',
    badgeBg: 'bg-orange-50 text-orange-700 border-orange-200',
    formCodes: ['RH/039', 'POLICE_INTIMATION', 'WOUND_CERTIFICATE', 'RH/000', 'RH/005A', 'RH/005B']
  },
  {
    id: 'STAGE_MRD_DISCHARGE',
    label: '7. MRD, Certificates & Clearance',
    tamilLabel: 'வெளியேற்றம் & மருத்துவச் சான்றிதழ்கள்',
    icon: FileCheck,
    color: 'text-emerald-600',
    badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    formCodes: ['RH/036', 'RH/037', 'RH/038']
  }
];

// Contextual trigger badge explaining exactly WHEN this form is needed in the hospital
export const FORM_TRIGGER_MAP: Record<string, { trigger: string; badge: string }> = {
  'RH/001_CARD': { trigger: 'Mandatory on Admission (IP Face Sheet)', badge: 'bg-emerald-50 text-emerald-800 border-emerald-300' },
  'RH/002': { trigger: 'Mandatory on Admission (General Consent)', badge: 'bg-emerald-50 text-emerald-800 border-emerald-300' },
  'RH/015': { trigger: 'High-Risk / ICU Escalation Only', badge: 'bg-amber-50 text-amber-800 border-amber-300' },
  'RH/016': { trigger: 'Pre-Operative / Surgical Cases Only', badge: 'bg-rose-50 text-rose-800 border-rose-300' },
  'RH/017': { trigger: 'Pre-Anaesthetic Consent (PAC)', badge: 'bg-rose-50 text-rose-800 border-rose-300' },
  'RH/028': { trigger: 'Blood & Component Transfusion Only', badge: 'bg-red-50 text-red-800 border-red-300' },
  'RH/040': { trigger: 'DAMA / LAMA Exit Declaration', badge: 'bg-purple-50 text-purple-800 border-purple-300' },
  'RH/018': { trigger: 'Ward-to-OT Handover Protocol', badge: 'bg-blue-50 text-blue-800 border-blue-300' },
  'RH/019': { trigger: 'Intraoperative WHO Safety Protocol', badge: 'bg-blue-50 text-blue-800 border-blue-300' },
  'RH/020': { trigger: 'OT Holding Bay Pre-Induction Check', badge: 'bg-blue-50 text-blue-800 border-blue-300' },
  'RH/021': { trigger: 'Pre-Anaesthetic Evaluation (PAC)', badge: 'bg-blue-50 text-blue-800 border-blue-300' },
  'RH/022': { trigger: 'Intraoperative Anaesthesia Timeline', badge: 'bg-blue-50 text-blue-800 border-blue-300' },
  'RH/023': { trigger: 'Surgeon Operative Procedure Notes', badge: 'bg-blue-50 text-blue-800 border-blue-300' },
  'RH/024': { trigger: 'PACU Recovery Room Record', badge: 'bg-blue-50 text-blue-800 border-blue-300' },
  'RH/025': { trigger: 'OT-to-Ward Return Handover Checklist', badge: 'bg-blue-50 text-blue-800 border-blue-300' },
  'RH/026': { trigger: 'PACU Discharge Readiness Score (≥9)', badge: 'bg-blue-50 text-blue-800 border-blue-300' },
  'RH/032': { trigger: 'Intraoperative Sponge & Needle Counts', badge: 'bg-blue-50 text-blue-800 border-blue-300' },
  'RH/006': { trigger: 'Ward Admission Exam (First 2 Hours)', badge: 'bg-teal-50 text-teal-800 border-teal-300' },
  'RH/007': { trigger: 'Daily Doctor Rounds Progress Notes', badge: 'bg-teal-50 text-teal-800 border-teal-300' },
  'RH/008': { trigger: 'Ward Nurse Initial Bedside Assessment', badge: 'bg-teal-50 text-teal-800 border-teal-300' },
  'RH/009': { trigger: '24/7 Nursing Shift Progress Notes', badge: 'bg-teal-50 text-teal-800 border-teal-300' },
  'RH/010': { trigger: 'Critical / Hourly Vitals Monitoring', badge: 'bg-teal-50 text-teal-800 border-teal-300' },
  'RH/011': { trigger: 'Daily Graphic TPR Vitals Sheet', badge: 'bg-teal-50 text-teal-800 border-teal-300' },
  'RH/012': { trigger: 'Daily Medication Administration Record (MAR)', badge: 'bg-teal-50 text-teal-800 border-teal-300' },
  'RH/013': { trigger: '24-Hour Fluid Balance (Intake / Output)', badge: 'bg-teal-50 text-teal-800 border-teal-300' },
  'RH/014': { trigger: 'Diabetic Blood Sugar & Insulin Tracking', badge: 'bg-teal-50 text-teal-800 border-teal-300' },
  'RH/030': { trigger: 'Serial Diagnostic & Lab Results Log', badge: 'bg-teal-50 text-teal-800 border-teal-300' },
  'HEMODIALYSIS_FLOW': { trigger: 'Dialysis Unit Parameters & Flow Chart', badge: 'bg-amber-50 text-amber-800 border-amber-300' },
  'RH/027': { trigger: 'Day Care Surgeries & Ambulatory Care', badge: 'bg-amber-50 text-amber-800 border-amber-300' },
  'RH/034': { trigger: 'Infertility Workup & Follicular Study', badge: 'bg-amber-50 text-amber-800 border-amber-300' },
  'RH/001': { trigger: 'Post-Delivery Neonatal Case Sheet Only', badge: 'bg-pink-50 text-pink-800 border-pink-300' },
  'RH/033': { trigger: 'Antenatal Pregnancy Trimester Records', badge: 'bg-pink-50 text-pink-800 border-pink-300' },
  'RH/035': { trigger: 'Childhood Immunization Schedule (IAP)', badge: 'bg-pink-50 text-pink-800 border-pink-300' },
  'RH/039': { trigger: 'Medico-Legal (MLC) & Trauma Cases Only', badge: 'bg-orange-50 text-orange-800 border-orange-300' },
  'POLICE_INTIMATION': { trigger: 'Statutory Police Station Dispatch Foil', badge: 'bg-orange-50 text-orange-800 border-orange-300' },
  'WOUND_CERTIFICATE': { trigger: 'Medico-Legal Wound Certificate', badge: 'bg-orange-50 text-orange-800 border-orange-300' },
  'RH/036': { trigger: 'Discharge Sick Leave Medical Certificate', badge: 'bg-emerald-50 text-emerald-800 border-emerald-300' },
  'RH/037': { trigger: 'Fitness to Resume Duty Certificate', badge: 'bg-emerald-50 text-emerald-800 border-emerald-300' },
  'RH/038': { trigger: 'MRD Case Sheet Audit (On Discharge)', badge: 'bg-emerald-50 text-emerald-800 border-emerald-300' }
};

function toDatetimeLocalString(val: any): string {
  if (!val) return '';
  if (typeof val !== 'string') return '';
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(val)) {
    return val.slice(0, 16);
  }
  const dmyMatch = val.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:\s+(?:at\s+)?(\d{1,2}):(\d{2}))?/i);
  if (dmyMatch) {
    const day = dmyMatch[1].padStart(2, '0');
    const month = dmyMatch[2].padStart(2, '0');
    const year = dmyMatch[3];
    const hour = (dmyMatch[4] || '00').padStart(2, '0');
    const min = (dmyMatch[5] || '00').padStart(2, '0');
    return `${year}-${month}-${day}T${hour}:${min}`;
  }
  const dateObj = new Date(val);
  if (!isNaN(dateObj.getTime())) {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())}T${pad(dateObj.getHours())}:${pad(dateObj.getMinutes())}`;
  }
  return '';
}


// Clinical vital signs validation helpers extracted to standard-forms/validateVital.ts

// In-memory cache for standard forms to make tab switching instant across forms
const standardFormsMemoryCache: Record<string, Record<string, any>> = {};

export default function StandardFormsWorkspaceTab({
  admissionId,
  admission,
  defaultFormCode,
  hideSidebar = false,
  onNavigateForm,
  readOnly = false,
  readOnlyDoctorForms = false,
}: StandardFormsWorkspaceTabProps) {
  const [selectedStageId, setSelectedStageId] = useState<string>('STAGE_WARD_MONITORING');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFormCode, setSelectedFormCode] = useState(defaultFormCode || 'RH/009');
  const isReadOnly = Boolean(readOnly || (readOnlyDoctorForms && (selectedFormCode === 'RH/006' || selectedFormCode === 'RH/007')));
  const [savedFormsMap, setSavedFormsMapState] = useState<Record<string, any>>(() => {
    return standardFormsMemoryCache[admissionId] || {};
  });

  const setSavedFormsMap = (updater: React.SetStateAction<Record<string, any>>) => {
    setSavedFormsMapState(prev => {
      const next = typeof updater === 'function' ? (updater as (prev: Record<string, any>) => Record<string, any>)(prev) : updater;
      if (admissionId) {
        standardFormsMemoryCache[admissionId] = next;
      }
      return next;
    });
  };
  const [customForms, setCustomForms] = useState<CustomFormDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hospitalBranding, setHospitalBranding] = useState<HospitalHeaderConfig | undefined>(undefined);

  // Compulsory Auto-Save tracking refs
  const lastSavedSnapshotRef = React.useRef<string>('');
  const loadedFormCodeRef = React.useRef<string>('');
  const skipNextHydrationForCodeRef = React.useRef<string | null>(null);
  const autoSaveTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const pushedHourlySigRef = React.useRef<string>('');
  const latestAutoSaveStateRef = React.useRef<{
    selectedFormCode: string;
    formData: Record<string, any>;
    completedBy: string;
    admissionId: string;
    admission: any;
    customForms: CustomFormDefinition[];
  }>({
    selectedFormCode,
    formData: {},
    completedBy: '',
    admissionId,
    admission,
    customForms: []
  });

  const buildAutoSavePayload = (codeToSave: string, dataToSave: Record<string, any>, byUser: string, adm: any, cForms: CustomFormDefinition[]) => {
    const def = HOSPITAL_FORMS_REGISTRY.find(f => f.code === codeToSave)
      || cForms.find(c => `CUSTOM/${c.id}` === codeToSave)
      || { code: codeToSave, title: codeToSave };

    let preparedData = dataToSave;
    if (codeToSave === 'RH/007') {
      const tDate = formatDate(new Date());
      const rounds = { ...(dataToSave.dailyRounds || {}) };
      const currentVitals = dataToSave.vitals || rounds[tDate]?.vitals || null;
      const currentRoundTime = rounds[tDate]?.roundTime || (dataToSave.roundDate === tDate ? dataToSave.roundTime : '') || new Date().toTimeString().slice(0, 5);
      rounds[tDate] = {
        ...(rounds[tDate] || {}),
        dateStr: tDate,
        roundTime: currentRoundTime,
        vitals: currentVitals,
        subjectiveComplaints: dataToSave.subjectiveComplaints || '',
        objectiveFindings: dataToSave.objectiveFindings || '',
        assessment: dataToSave.assessment || '',
        treatmentPlan: dataToSave.treatmentPlan || dataToSave.orders || '',
        orders: dataToSave.orders || dataToSave.treatmentPlan || '',
        prescriptions: Array.isArray(dataToSave.prescriptions) ? dataToSave.prescriptions : [],
        investigations: Array.isArray(dataToSave.investigations) ? dataToSave.investigations : [],
        doctorName: rounds[tDate]?.doctorName || byUser || (adm?.doctor ? `Dr. ${adm.doctor.firstName} ${adm.doctor.lastName}` : ''),
        isSaved: true
      };
      preparedData = {
        ...dataToSave,
        roundDate: tDate,
        roundTime: currentRoundTime,
        vitals: currentVitals,
        dailyRounds: rounds
      };
    }

    const isIncompleteRh008 = codeToSave === 'RH/008' && (!dataToSave.morseAssessed || !dataToSave.bradenAssessed);
    return {
      formCode: codeToSave,
      formTitle: def.title,
      admissionId,
      patientId: adm?.patientId || adm?.patient?.id,
      uhid: adm?.patient?.patientId || 'UHID',
      formData: preparedData,
      status: isIncompleteRh008 ? 'DRAFT' : 'COMPLETED',
      completedBy: byUser || (adm?.doctor ? `Dr. ${adm.doctor.firstName} ${adm.doctor.lastName}` : 'Attending Doctor')
    };
  };

  const flushAutoSave = React.useCallback((codeToSave: string, dataToSave: Record<string, any>, useKeepAlive = false) => {
    if (readOnly || (readOnlyDoctorForms && (codeToSave === 'RH/006' || codeToSave === 'RH/007'))) return;
    if (!admissionId || !codeToSave || !dataToSave || Object.keys(dataToSave).length === 0) return;
    if (loadedFormCodeRef.current !== codeToSave) return;
    const rawSnap = JSON.stringify(dataToSave);
    if (rawSnap === lastSavedSnapshotRef.current) return;

    const { completedBy: byUser, admission: adm, customForms: cForms } = latestAutoSaveStateRef.current;
    const payload = buildAutoSavePayload(codeToSave, dataToSave, byUser, adm, cForms);

    lastSavedSnapshotRef.current = rawSnap;
    if (codeToSave === latestAutoSaveStateRef.current.selectedFormCode) {
      skipNextHydrationForCodeRef.current = codeToSave;
    }
    setSavedFormsMap(prev => ({
      ...prev,
      [codeToSave]: {
        ...(prev[codeToSave] || {}),
        formCode: codeToSave,
        updatedAt: new Date().toISOString(),
        parsedData: payload.formData
      }
    }));

    fetch('/api/clinical/standard-forms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      ...(useKeepAlive ? { keepalive: true } : {})
    }).then(() => {
      // Push complete Hourly Vitals (RH/010) row to Daily Doctor Progress / observations once all vital fields are filled
      if (codeToSave === 'RH/010' && Array.isArray(payload.formData?.observations)) {
        const completeRows = payload.formData.observations.filter((r: any) =>
          Boolean(
            String(r?.temp || '').trim() &&
            String(r?.pulse || '').trim() &&
            String(r?.bp || '').trim() &&
            String(r?.spo2 || '').trim() &&
            String(r?.rr || '').trim() &&
            String(r?.gcs || '').trim()
          )
        );
        if (completeRows.length > 0) {
          const latestRow = completeRows[completeRows.length - 1];
          const sig = JSON.stringify({
            d: latestRow.date,
            t: latestRow.time,
            temp: latestRow.temp,
            pulse: latestRow.pulse,
            bp: latestRow.bp,
            spo2: latestRow.spo2,
            rr: latestRow.rr,
            gcs: latestRow.gcs
          });
          if (sig !== pushedHourlySigRef.current) {
            pushedHourlySigRef.current = sig;
            // Parse DD/MM/YYYY + HH:mm into ISO timestamp
            let obsIso = new Date().toISOString();
            const dParts = String(latestRow.date || '').split('/');
            if (dParts.length === 3) {
              const tParts = String(latestRow.time || '00:00').split(':');
              const dt = new Date(
                Number(dParts[2]),
                Number(dParts[1]) - 1,
                Number(dParts[0]),
                Number(tParts[0] || 0),
                Number(tParts[1] || 0)
              );
              if (!isNaN(dt.getTime())) obsIso = dt.toISOString();
            }
            fetch(`/api/ip/admissions/${admissionId}/observations`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                observationDate: obsIso,
                temperature: String(latestRow.temp).trim(),
                bloodPressure: String(latestRow.bp).trim(),
                pulse: String(latestRow.pulse).trim(),
                respiratoryRate: String(latestRow.rr).trim(),
                spO2: String(latestRow.spo2).trim(),
                notes: `From Nurse Hourly Vitals (RH/010) · GCS: ${String(latestRow.gcs).trim()}/15`,
                staffSignature: String(latestRow.nurseSign || byUser || 'Staff RN').trim()
              }),
              ...(useKeepAlive ? { keepalive: true } : {})
            }).then(() => {
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('ip-observations-updated'));
              }
            }).catch(() => {});
          }
        }
      }
    }).catch(err => console.warn('Auto-save failed:', err));
  }, [admissionId]);

  const switchFormCode = React.useCallback((nextCode: string) => {
    if (!nextCode || nextCode === latestAutoSaveStateRef.current.selectedFormCode) return;
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    const { selectedFormCode: prevCode, formData: prevData } = latestAutoSaveStateRef.current;
    flushAutoSave(prevCode, prevData);
    setSelectedFormCode(nextCode);
  }, [flushAutoSave]);

  useEffect(() => {
    if (defaultFormCode && defaultFormCode !== selectedFormCode) {
      switchFormCode(defaultFormCode);
    }
  }, [defaultFormCode, selectedFormCode, switchFormCode]);

  // Fetch dynamic hospital branding configuration
  useEffect(() => {
    fetch('/api/hospital/branding')
      .then(r => r.json())
      .then(res => {
        if (res.success && res.data) {
          const d = res.data;
          setHospitalBranding({
            hospitalName: d.hospitalName || 'RITHEESH HOSPITAL',
            hospitalTamilName: d.hospitalTamilName || 'ரித்தீஷ் மருத்துவமனை',
            addressLine1: d.address || 'No. 113/28, Mysore Trunk Road, SRN Lane, VIP Nagar',
            addressLine2: d.addressLine2 || 'Rangasamuthiram, Sathyamangalam, Erode - 638 402',
            phone1: d.phone || '04295 224544',
            phone2: d.emergencyPhone || '94421 79699',
            email: d.email || 'ritheeshhospital@gmail.com',
            nabhText: d.nabhStatus || 'PRE-ACCREDITED',
            tagline: d.subTitle || 'PRE-ENTRY LEVEL NABH HOSPITAL',
            logoUrl: d.logoUrl || ''
          });
        }
      })
      .catch(() => {});
  }, []);

  // Fetch custom forms dynamically configured via Hospital Forms Manager
  useEffect(() => {
    fetch('/api/clinical/custom-forms')
      .then(r => r.json())
      .then(res => {
        if (res.success && Array.isArray(res.data)) {
          setCustomForms(res.data);
        }
      })
      .catch(() => {});
  }, []);

  // Fetch Clinical Risk Assessments (Morse Fall & Braden Bedsore)
  const [clinicalRiskAssessments, setClinicalRiskAssessments] = useState<any[]>([]);
  useEffect(() => {
    if (admissionId) {
      fetch(`/api/clinical/risk-assessments?admissionId=${admissionId}`)
        .then(r => r.json())
        .then(res => {
          if (res.success && Array.isArray(res.data)) {
            setClinicalRiskAssessments(res.data);
          }
        })
        .catch(() => {});
    }
  }, [admissionId, selectedFormCode]);

  // Active form working data
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [completedBy, setCompletedBy] = useState('');
  const [doctors, setDoctors] = useState<any[]>([]);
  const [nurses, setNurses] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [staffDropdown, setStaffDropdown] = useState<'DOCTOR' | 'NURSE' | 'ANAESTHETIST' | 'INPUT' | null>(null);
  const [signatureModal, setSignatureModal] = useState<{ role: 'NURSE' | 'DOCTOR' | 'INCHARGE' | 'DUTY_NURSE'; title: string; nurseName?: string } | null>(null);

  // In-App Discontinue / Adverse Drug Reaction Modal (replaces unsupported window.prompt)
  const [stopModal, setStopModal] = useState<{
    isOpen: boolean;
    medIndex: number;
    medName: string;
    source: 'RH007' | 'RH012';
  } | null>(null);
  const [stopType, setStopType] = useState<DiscontinuationType>('DOCTOR_STOP');
  const [stopReason, setStopReason] = useState('Fever subsided / Clinical improvement (Doctor Stopped)');
  const [replacementDrug, setReplacementDrug] = useState('');
  const [stoppedByDoctor, setStoppedByDoctor] = useState('');

  const normalizeDrugKey = (n: string) => {
    return (n || '')
      .toLowerCase()
      .replace(/\(.*?\)/g, '')
      .replace(/[^a-z0-9]/g, '')
      .trim();
  };

  const updateDailyRoundsMedStatus = (dailyRounds: any, targetKey: string, patch: Record<string, any>) => {
    if (!dailyRounds || typeof dailyRounds !== 'object') return dailyRounds;
    return Object.fromEntries(
      Object.entries(dailyRounds).map(([dt, roundVal]: [string, any]) => {
        if (!roundVal || !Array.isArray(roundVal.prescriptions)) return [dt, roundVal];
        return [
          dt,
          {
            ...roundVal,
            prescriptions: roundVal.prescriptions.map((p: any) =>
              normalizeDrugKey(p.name || p.medicineName || '') === targetKey ? { ...p, ...patch } : p
            )
          }
        ];
      })
    );
  };

  const handleConfirmStopMedication = () => {
    if (!stopModal) return;
    const nowStr = `${new Date().toLocaleDateString('en-GB')} ${getHospitalCurrentTime()}`;
    const defaultDoc = admission?.doctor 
      ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim() 
      : (doctors[0] ? `Dr. ${doctors[0].firstName} ${doctors[0].lastName || ''}`.trim() : '');
    const doctorName = stoppedByDoctor.trim() || defaultDoc;
    const targetKey = normalizeDrugKey(stopModal.medName);

    // 1. Update RH/012 Drug Chart (MAR) medications & IV fluids
    const currentMarFormData = selectedFormCode === 'RH/012' 
      ? { ...formData } 
      : { ...(savedFormsMap['RH/012']?.parsedData || {}) };
    const marMeds = Array.isArray(currentMarFormData.medications) ? [...currentMarFormData.medications] : [];
    const marIvFluids = Array.isArray(currentMarFormData.ivFluids) ? [...currentMarFormData.ivFluids] : [];
    
    marMeds.forEach((m: any, idx: number) => {
      const k = normalizeDrugKey(m.name || m.medicineName || '');
      if (k === targetKey || (!targetKey && stopModal.source === 'RH012' && idx === stopModal.medIndex)) {
        marMeds[idx] = {
          ...m,
          status: 'STOPPED',
          stopType: stopType,
          stoppedDate: nowStr,
          stoppedReason: stopReason.trim(),
          stoppedBy: doctorName,
          replacementDrug: replacementDrug.trim()
        };
      }
    });

    marIvFluids.forEach((iv: any, idx: number) => {
      const k = normalizeDrugKey(iv.name || '');
      if ((targetKey && k === targetKey) || (stopModal.source === 'RH012' && idx === stopModal.medIndex && (k === targetKey || !targetKey))) {
        marIvFluids[idx] = {
          ...iv,
          status: 'STOPPED',
          stopType: stopType,
          stopDateTime: nowStr,
          stoppedDate: nowStr,
          stoppedReason: stopReason.trim(),
          stoppedBy: doctorName,
          replacementDrug: replacementDrug.trim(),
          stopLog: { time: nowStr, nurse: doctorName }
        };
      }
    });

    // 2. Update RH/007 Doctor Progress Notes prescriptions
    const currentDocFormData = selectedFormCode === 'RH/007' 
      ? { ...formData } 
      : { ...(savedFormsMap['RH/007']?.parsedData || {}) };
    const docPrescriptions = Array.isArray(currentDocFormData.prescriptions) ? [...currentDocFormData.prescriptions] : [];
    
    docPrescriptions.forEach((p: any, idx: number) => {
      const k = normalizeDrugKey(p.name || p.medicineName || '');
      if (k === targetKey || (stopModal.source === 'RH007' && idx === stopModal.medIndex)) {
        docPrescriptions[idx] = {
          ...p,
          status: 'STOPPED',
          stopType: stopType,
          stoppedDate: nowStr,
          stoppedReason: stopReason.trim(),
          stoppedBy: doctorName,
          replacementDrug: replacementDrug.trim()
        };
      }
    });

    // 3. Update RH/006 Admission Exam prescriptions if present
    const currentAdmFormData = { ...(savedFormsMap['RH/006']?.parsedData || {}) };
    const admPrescriptions = Array.isArray(currentAdmFormData.prescriptions) ? [...currentAdmFormData.prescriptions] : [];
    admPrescriptions.forEach((p: any, idx: number) => {
      const k = normalizeDrugKey(p.name || p.medicineName || '');
      if (k === targetKey) {
        admPrescriptions[idx] = {
          ...p,
          status: 'STOPPED',
          stopType: stopType,
          stoppedDate: nowStr,
          stoppedReason: stopReason.trim(),
          stoppedBy: doctorName,
          replacementDrug: replacementDrug.trim()
        };
      }
    });

    // 4. Auto-add Replacement Drug if specified
    if (replacementDrug.trim()) {
      const repKey = normalizeDrugKey(replacementDrug);
      if (!marMeds.some((m: any) => normalizeDrugKey(m.name || '') === repKey)) {
        marMeds.push({
          id: `mar-sub-${Date.now()}`,
          name: replacementDrug.trim(),
          dose: '1 Tab',
          route: 'Oral',
          frequency: '1-0-1',
          duration: '1d',
          startDate: new Date().toLocaleDateString('en-GB'),
          prescribedBy: doctorName,
          status: 'ACTIVE',
          administrations: []
        });
      }
      if (!docPrescriptions.some((p: any) => normalizeDrugKey(p.name || '') === repKey)) {
        docPrescriptions.push({
          id: `doc-sub-${Date.now()}`,
          name: replacementDrug.trim(),
          dosage: '1 Tab',
          route: 'Oral',
          frequency: '1-0-1',
          duration: '1d',
          instructions: 'After Food (Replacement for stopped drug)',
          isTodayOrder: true,
          prescribedDate: new Date().toLocaleDateString('en-GB'),
          status: 'ACTIVE'
        });
      }
    }

    const updatedDailyRounds = updateDailyRoundsMedStatus(currentDocFormData.dailyRounds, targetKey, {
      status: 'STOPPED',
      stopType: stopType,
      stoppedDate: nowStr,
      stoppedReason: stopReason.trim(),
      stoppedBy: doctorName,
      replacementDrug: replacementDrug.trim()
    });

    const updatedMarData = { ...currentMarFormData, medications: marMeds, ivFluids: marIvFluids };
    const updatedDocData = { ...currentDocFormData, prescriptions: docPrescriptions, dailyRounds: updatedDailyRounds };
    const updatedAdmData = { ...currentAdmFormData, prescriptions: admPrescriptions };

    // Update active screen state
    if (selectedFormCode === 'RH/012') {
      setFormData(updatedMarData);
    } else if (selectedFormCode === 'RH/007') {
      setFormData(updatedDocData);
    } else if (selectedFormCode === 'RH/006') {
      setFormData(updatedAdmData);
    }

    // Update savedFormsMap for all three forms immediately
    setSavedFormsMap(prev => ({
      ...prev,
      'RH/012': { ...(prev['RH/012'] || {}), parsedData: updatedMarData },
      'RH/007': { ...(prev['RH/007'] || {}), parsedData: updatedDocData },
      'RH/006': { ...(prev['RH/006'] || {}), parsedData: updatedAdmData }
    }));

    // Auto-persist both forms to standard-forms API
    const savePayloads = [
      {
        formCode: 'RH/012',
        formTitle: 'Drug Chart (MAR)',
        admissionId,
        patientId: admission?.patientId || admission?.patient?.id,
        uhid: admission?.patient?.patientId || 'UHID',
        formData: updatedMarData,
        status: 'COMPLETED',
        completedBy: completedBy || doctorName
      },
      {
        formCode: 'RH/007',
        formTitle: 'Progress Notes (Daily Rounds)',
        admissionId,
        patientId: admission?.patientId || admission?.patient?.id,
        uhid: admission?.patient?.patientId || 'UHID',
        formData: updatedDocData,
        status: 'COMPLETED',
        completedBy: completedBy || doctorName
      }
    ];

    Promise.all(savePayloads.map(payload =>
      fetch('/api/clinical/standard-forms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).catch(err => console.error(`Auto-save ${payload.formCode} failed:`, err))
    )).then(() => {
      fetchSavedForms();
    });

    toast.warning(`⛔ ${stopModal.medName} discontinued across Drug Chart & Doctor Progress Notes!`);
    setStopModal(null);
  };

  const handleResumeMedication = (medName: string) => {
    const targetKey = normalizeDrugKey(medName);

    // 1. Update RH/012 Drug Chart (MAR) medications
    const currentMarFormData = selectedFormCode === 'RH/012' 
      ? { ...formData } 
      : { ...(savedFormsMap['RH/012']?.parsedData || {}) };
    const marMeds = Array.isArray(currentMarFormData.medications) ? [...currentMarFormData.medications] : [];
    const marIvFluids = Array.isArray(currentMarFormData.ivFluids) ? [...currentMarFormData.ivFluids] : [];
    
    marMeds.forEach((m: any, idx: number) => {
      const k = normalizeDrugKey(m.name || m.medicineName || '');
      if (k === targetKey) {
        marMeds[idx] = {
          ...m,
          status: 'ACTIVE',
          stoppedDate: undefined,
          stoppedReason: undefined,
          stoppedBy: undefined,
          replacementDrug: undefined
        };
      }
    });

    marIvFluids.forEach((iv: any, idx: number) => {
      const k = normalizeDrugKey(iv.name || '');
      if (k === targetKey) {
        const { stopLog: _sl, ...rest } = iv;
        marIvFluids[idx] = {
          ...rest,
          status: 'ACTIVE',
          stopDateTime: '',
          stoppedDate: undefined,
          stoppedReason: undefined,
          stoppedBy: undefined,
          replacementDrug: undefined
        };
      }
    });

    // 2. Update RH/007 Doctor Progress Notes prescriptions
    const currentDocFormData = selectedFormCode === 'RH/007' 
      ? { ...formData } 
      : { ...(savedFormsMap['RH/007']?.parsedData || {}) };
    const docPrescriptions = Array.isArray(currentDocFormData.prescriptions) ? [...currentDocFormData.prescriptions] : [];
    
    docPrescriptions.forEach((p: any, idx: number) => {
      const k = normalizeDrugKey(p.name || p.medicineName || '');
      if (k === targetKey) {
        docPrescriptions[idx] = {
          ...p,
          status: 'ACTIVE',
          stoppedDate: undefined,
          stoppedReason: undefined,
          stoppedBy: undefined,
          replacementDrug: undefined
        };
      }
    });

    // 3. Update RH/006 Admission Exam prescriptions if present
    const currentAdmFormData = { ...(savedFormsMap['RH/006']?.parsedData || {}) };
    const admPrescriptions = Array.isArray(currentAdmFormData.prescriptions) ? [...currentAdmFormData.prescriptions] : [];
    admPrescriptions.forEach((p: any, idx: number) => {
      const k = normalizeDrugKey(p.name || p.medicineName || '');
      if (k === targetKey) {
        admPrescriptions[idx] = {
          ...p,
          status: 'ACTIVE',
          stoppedDate: undefined,
          stoppedReason: undefined,
          stoppedBy: undefined,
          replacementDrug: undefined
        };
      }
    });

    const updatedDailyRounds = updateDailyRoundsMedStatus(currentDocFormData.dailyRounds, targetKey, {
      status: 'ACTIVE',
      stopType: undefined,
      stoppedDate: undefined,
      stoppedReason: undefined,
      stoppedBy: undefined,
      replacementDrug: undefined
    });

    const updatedMarData = { ...currentMarFormData, medications: marMeds, ivFluids: marIvFluids };
    const updatedDocData = { ...currentDocFormData, prescriptions: docPrescriptions, dailyRounds: updatedDailyRounds };
    const updatedAdmData = { ...currentAdmFormData, prescriptions: admPrescriptions };

    // Update active screen state
    if (selectedFormCode === 'RH/012') {
      setFormData(updatedMarData);
    } else if (selectedFormCode === 'RH/007') {
      setFormData(updatedDocData);
    } else if (selectedFormCode === 'RH/006') {
      setFormData(updatedAdmData);
    }

    // Update savedFormsMap for all three forms immediately
    setSavedFormsMap(prev => ({
      ...prev,
      'RH/012': { ...(prev['RH/012'] || {}), parsedData: updatedMarData },
      'RH/007': { ...(prev['RH/007'] || {}), parsedData: updatedDocData },
      'RH/006': { ...(prev['RH/006'] || {}), parsedData: updatedAdmData }
    }));

    // Auto-persist active/saved forms to standard-forms API
    const savePayloads: any[] = [];
    if (selectedFormCode === 'RH/012' || savedFormsMap['RH/012']) {
      savePayloads.push({
        formCode: 'RH/012',
        formTitle: 'Drug Chart (MAR)',
        admissionId,
        patientId: admission?.patientId || admission?.patient?.id,
        uhid: admission?.patient?.patientId || 'UHID',
        formData: updatedMarData,
        status: 'COMPLETED',
        completedBy: completedBy || 'Attending Doctor'
      });
    }
    if (selectedFormCode === 'RH/007' || savedFormsMap['RH/007']) {
      savePayloads.push({
        formCode: 'RH/007',
        formTitle: 'Progress Notes (Daily Rounds)',
        admissionId,
        patientId: admission?.patientId || admission?.patient?.id,
        uhid: admission?.patient?.patientId || 'UHID',
        formData: updatedDocData,
        status: 'COMPLETED',
        completedBy: completedBy || 'Attending Doctor'
      });
    }

    Promise.all(savePayloads.map(payload =>
      fetch('/api/clinical/standard-forms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).catch(err => console.error(`Auto-save ${payload.formCode} failed:`, err))
    )).then(() => {
      fetchSavedForms();
    });

    toast.success(`Restored ${medName} to ACTIVE across Drug Chart & Doctor Progress Notes.`);
  };

  const handleDeleteMedicationCrossForm = async (medName: string) => {
    if (!medName) return;
    const targetKey = normalizeDrugKey(medName);
    if (!targetKey) return;

    // 1. Update RH/012 Drug Chart (MAR) medications
    const currentMarFormData = selectedFormCode === 'RH/012' 
      ? { ...formData } 
      : { ...(savedFormsMap['RH/012']?.parsedData || {}) };
    const rawMarMeds = Array.isArray(currentMarFormData.medications) ? currentMarFormData.medications : [];
    const updatedMarMeds = rawMarMeds.filter((m: any) => normalizeDrugKey(m.name || m.medicineName || '') !== targetKey);
    const updatedMarData = { ...currentMarFormData, medications: updatedMarMeds };

    // 2. Update RH/007 Doctor Progress Notes prescriptions & dailyRounds
    const currentDocFormData = selectedFormCode === 'RH/007' 
      ? { ...formData } 
      : { ...(savedFormsMap['RH/007']?.parsedData || {}) };
    const rawDocPrescriptions = Array.isArray(currentDocFormData.prescriptions) ? currentDocFormData.prescriptions : [];
    const updatedDocPrescriptions = rawDocPrescriptions.filter((p: any) => normalizeDrugKey(p.name || p.medicineName || '') !== targetKey);
    
    // Also clean from dailyRounds in RH/007 if present
    const updatedDailyRounds = { ...(currentDocFormData.dailyRounds || {}) };
    Object.keys(updatedDailyRounds).forEach(dateKey => {
      if (Array.isArray(updatedDailyRounds[dateKey]?.prescriptions)) {
        updatedDailyRounds[dateKey] = {
          ...updatedDailyRounds[dateKey],
          prescriptions: updatedDailyRounds[dateKey].prescriptions.filter((p: any) => normalizeDrugKey(p.name || p.medicineName || '') !== targetKey)
        };
      }
    });
    const updatedDocData = { 
      ...currentDocFormData, 
      prescriptions: updatedDocPrescriptions,
      dailyRounds: updatedDailyRounds
    };

    // 3. Update RH/006 Admission Exam prescriptions if present
    const currentAdmFormData = { ...(savedFormsMap['RH/006']?.parsedData || {}) };
    const rawAdmPrescriptions = Array.isArray(currentAdmFormData.prescriptions) ? currentAdmFormData.prescriptions : [];
    const updatedAdmPrescriptions = rawAdmPrescriptions.filter((p: any) => normalizeDrugKey(p.name || p.medicineName || '') !== targetKey);
    const updatedAdmData = { ...currentAdmFormData, prescriptions: updatedAdmPrescriptions };

    // Update active screen state
    if (selectedFormCode === 'RH/012') {
      setFormData(updatedMarData);
    } else if (selectedFormCode === 'RH/007') {
      setFormData(updatedDocData);
    } else if (selectedFormCode === 'RH/006') {
      setFormData(updatedAdmData);
    }

    // Update savedFormsMap for all three forms immediately
    setSavedFormsMap(prev => ({
      ...prev,
      'RH/012': { ...(prev['RH/012'] || {}), parsedData: updatedMarData },
      'RH/007': { ...(prev['RH/007'] || {}), parsedData: updatedDocData },
      'RH/006': { ...(prev['RH/006'] || {}), parsedData: updatedAdmData }
    }));

    // If medication exists in live admission medications DB, delete it from DB as well
    const matchedMeds = liveAdmissionMeds.filter(
      (m: any) => normalizeDrugKey(m.medicineName || m.name || '') === targetKey
    );
    for (const med of matchedMeds) {
      if (med.id) {
        try {
          await fetch(`/api/ip/admissions/${admissionId}/medications?medId=${med.id}`, {
            method: 'DELETE'
          });
        } catch (err) {
          console.error('Failed to delete medication from DB:', err);
        }
      }
    }
    setLiveAdmissionMeds(prev => prev.filter(m => normalizeDrugKey(m.medicineName || m.name || '') !== targetKey));

    // Auto-persist active/saved forms to standard-forms API
    const savePayloads: any[] = [];
    if (selectedFormCode === 'RH/012' || savedFormsMap['RH/012']) {
      savePayloads.push({
        formCode: 'RH/012',
        formTitle: 'Drug Chart (MAR)',
        admissionId,
        patientId: admission?.patientId || admission?.patient?.id,
        uhid: admission?.patient?.patientId || 'UHID',
        formData: updatedMarData,
        status: 'COMPLETED',
        completedBy: completedBy || 'Attending Doctor'
      });
    }
    if (selectedFormCode === 'RH/007' || savedFormsMap['RH/007']) {
      savePayloads.push({
        formCode: 'RH/007',
        formTitle: 'Progress Notes (Daily Rounds)',
        admissionId,
        patientId: admission?.patientId || admission?.patient?.id,
        uhid: admission?.patient?.patientId || 'UHID',
        formData: updatedDocData,
        status: 'COMPLETED',
        completedBy: completedBy || 'Attending Doctor'
      });
    }

    Promise.all(savePayloads.map(payload =>
      fetch('/api/clinical/standard-forms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).catch(err => console.error(`Auto-save ${payload.formCode} failed:`, err))
    )).then(() => {
      fetchSavedForms();
    });

    toast.success(`Removed ${medName} from Doctor Progress and Drug Chart.`);
  };

  const LOCKED_DIAG_STATUSES = new Set(['BILLED', 'PAID', 'COMPLETED', 'IN_PROGRESS', 'VERIFIED']);
  const isDiagRecordLocked = (rec: any): boolean => {
    if (!rec) return false;
    const s1 = String(rec.itemStatus || rec.status || '').toUpperCase();
    const s2 = String(rec.orderStatus || '').toUpperCase();
    return LOCKED_DIAG_STATUSES.has(s1) || LOCKED_DIAG_STATUSES.has(s2);
  };

  const handleDeleteInvestigationCrossForm = async (
    testName: string,
    itemIds?: string[],
    options?: { rowIdx?: number; roundDate?: string; removeAllOccurrences?: boolean }
  ): Promise<boolean> => {
    const cleanName = String(testName || '').trim();
    const targetKey = normalizeDrugKey(cleanName);
    if (!cleanName && (!itemIds || itemIds.length === 0)) return false;

    const idSet = new Set((itemIds || []).filter(Boolean));
    // Find matching live DB records (by IDs if provided, else by testName prioritizing admissionId)
    let matchedDbItems = idSet.size > 0
      ? liveAdmissionDiags.filter((it: any) => it?.id && idSet.has(it.id))
      : [];

    if (matchedDbItems.length === 0 && targetKey) {
      const admMatches = liveAdmissionDiags.filter(
        (it: any) => it?.orderAdmissionId === admissionId && normalizeDrugKey(it.testName || it.name || it.bodyPart || it.scanType || '') === targetKey
      );
      const patMatches = liveAdmissionDiags.filter(
        (it: any) => normalizeDrugKey(it.testName || it.name || it.bodyPart || it.scanType || '') === targetKey
      );
      matchedDbItems = admMatches.length > 0 ? admMatches : patMatches;
    }

    const lockedItem = matchedDbItems.find(isDiagRecordLocked);
    if (lockedItem) {
      toast.error(`Cannot delete "${cleanName}": it has already been billed or processed.`);
      return false;
    }

    const dbIdsToDelete = Array.from(new Set([
      ...Array.from(idSet),
      ...matchedDbItems.map((it: any) => it.id).filter(Boolean)
    ]));

    if (admissionId && (dbIdsToDelete.length > 0 || targetKey)) {
      try {
        const res = await fetch(`/api/ip/admissions/${admissionId}/diagnostics`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            itemIds: dbIdsToDelete,
            testName: cleanName
          })
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || json?.success === false) {
          toast.error(json?.error || `Cannot delete "${cleanName}".`);
          fetchLiveAdmissionOrders();
          return false;
        }
      } catch (err) {
        console.error('Failed to delete diagnostic investigation from DB:', err);
        toast.error('Network error while deleting investigation');
        return false;
      }
    }

    const removeAll = options?.removeAllOccurrences !== false && !options?.roundDate;
    const todayStr = formatDate(new Date());

    const filterInvArray = (list: any[], rowIdx?: number, singleOnly?: boolean): any[] => {
      if (!Array.isArray(list)) return [];
      if (typeof rowIdx === 'number' && rowIdx >= 0 && rowIdx < list.length && singleOnly) {
        return list.filter((_, i) => i !== rowIdx);
      }
      let removedOnce = false;
      return list.filter((item: any) => {
        const n = typeof item === 'string'
          ? item
          : (item?.testName || item?.name || item?.service?.name || item?.testMaster?.name || '');
        const matchesKey = targetKey ? normalizeDrugKey(n) === targetKey : false;
        const matchesId = item?.id && dbIdsToDelete.includes(item.id);
        if (matchesId || matchesKey) {
          if (singleOnly && removedOnce) return true;
          removedOnce = true;
          return false;
        }
        return true;
      });
    };

    const filterR30Tests = (tests: any[], singleOnly?: boolean): any[] => {
      if (!Array.isArray(tests)) return [];
      let removedOnce = false;
      return tests.filter((t: any) => {
        if (isDiagRecordLocked(t)) return true;
        const n = t?.testName || t?.name || '';
        const matchesKey = targetKey ? normalizeDrugKey(n) === targetKey : false;
        const matchesId = t?.id && dbIdsToDelete.includes(t.id);
        if (matchesId || matchesKey) {
          if (singleOnly && removedOnce) return true;
          removedOnce = true;
          return false;
        }
        return true;
      });
    };

    const singleOnly = !removeAll;
    const formsToSave: Array<{ formCode: string; formTitle: string; formData: Record<string, any> }> = [];
    const updatedMapPatch: Record<string, any> = {};

    // Update active form data
    let nextActiveFormData = { ...formData };
    if (selectedFormCode === 'RH/007' && options?.roundDate && options.roundDate !== todayStr) {
      const rounds = { ...(formData.dailyRounds || {}) };
      const rData = rounds[options.roundDate] || { dateStr: options.roundDate };
      rounds[options.roundDate] = {
        ...rData,
        investigations: filterInvArray(rData.investigations || [], options.rowIdx, singleOnly)
      };
      nextActiveFormData = { ...formData, dailyRounds: rounds };
    } else if (selectedFormCode === 'RH/007') {
      const nextInvs = filterInvArray(formData.investigations || [], options?.rowIdx, singleOnly);
      const rounds = { ...(formData.dailyRounds || {}) };
      if (rounds[todayStr]) {
        rounds[todayStr] = {
          ...rounds[todayStr],
          investigations: filterInvArray(rounds[todayStr].investigations || [], undefined, singleOnly)
        };
      }
      nextActiveFormData = { ...formData, investigations: nextInvs, dailyRounds: rounds };
    } else {
      nextActiveFormData = {
        ...formData,
        investigations: filterInvArray(formData.investigations || [], options?.rowIdx, singleOnly)
      };
    }

    setFormData(nextActiveFormData);
    lastSavedSnapshotRef.current = JSON.stringify(nextActiveFormData);

    const activeTitle = (HOSPITAL_FORMS_REGISTRY as any)[selectedFormCode]?.title || selectedFormCode;
    updatedMapPatch[selectedFormCode] = {
      ...(savedFormsMap[selectedFormCode] || {}),
      formCode: selectedFormCode,
      formTitle: activeTitle,
      parsedData: nextActiveFormData
    };
    formsToSave.push({
      formCode: selectedFormCode,
      formTitle: activeTitle,
      formData: nextActiveFormData
    });

    // Cross-clean RH/006 and RH/008 if removing all occurrences of the test (e.g. from RH/006 or RH/008)
    if (removeAll) {
      ['RH/006', 'RH/008'].forEach((codeKey) => {
        if (codeKey !== selectedFormCode && savedFormsMap[codeKey]?.parsedData) {
          const prevData = savedFormsMap[codeKey].parsedData;
          if (Array.isArray(prevData.investigations)) {
            const nextInvs = filterInvArray(prevData.investigations, undefined, false);
            if (nextInvs.length !== prevData.investigations.length) {
              const nextData = { ...prevData, investigations: nextInvs };
              const fTitle = (HOSPITAL_FORMS_REGISTRY as any)[codeKey]?.title || codeKey;
              updatedMapPatch[codeKey] = {
                ...savedFormsMap[codeKey],
                parsedData: nextData
              };
              formsToSave.push({ formCode: codeKey, formTitle: fTitle, formData: nextData });
            }
          }
        }
      });
    }

    // Cross-clean RH/030 (Laboratory & Diagnostics Log)
    if (selectedFormCode !== 'RH/030' && savedFormsMap['RH/030']?.parsedData) {
      const r30Prev = savedFormsMap['RH/030'].parsedData;
      const r30NextTests = filterR30Tests(r30Prev.tests || [], singleOnly);
      if (r30NextTests.length !== (r30Prev.tests || []).length) {
        const r30NextData = { ...r30Prev, tests: r30NextTests };
        updatedMapPatch['RH/030'] = {
          ...savedFormsMap['RH/030'],
          formCode: 'RH/030',
          formTitle: 'Laboratory & Diagnostics Log',
          parsedData: r30NextData
        };
        formsToSave.push({
          formCode: 'RH/030',
          formTitle: 'Laboratory & Diagnostics Log',
          formData: r30NextData
        });
      }
    }

    setSavedFormsMap(prev => ({ ...prev, ...updatedMapPatch }));

    // Optimistically update live diagnostic state
    const deletedIdSet = new Set(dbIdsToDelete);
    setLiveAdmissionDiags(prev => prev.filter((it: any) => {
      if (it?.id && deletedIdSet.has(it.id)) return false;
      if (removeAll && targetKey && !isDiagRecordLocked(it)) {
        const k = normalizeDrugKey(it.testName || it.name || it.bodyPart || it.scanType || '');
        if (k === targetKey) return false;
      }
      return true;
    }));
    setLiveDiagnosticOrders(prev => prev
      .map((order: any) => ({
        ...order,
        items: (order.items || []).filter((it: any) => {
          if (it?.id && deletedIdSet.has(it.id)) return false;
          if (removeAll && targetKey && !LOCKED_DIAG_STATUSES.has(String(it.status || '').toUpperCase()) && !LOCKED_DIAG_STATUSES.has(String(order.status || '').toUpperCase())) {
            const rawName = (it.bodyPart && it.bodyPart !== 'N/A' ? it.bodyPart : it.scanType) || '';
            if (normalizeDrugKey(rawName) === targetKey) return false;
          }
          return true;
        })
      }))
      .filter((order: any) => (order.items || []).length > 0)
    );

    // Persist updated forms to DB
    Promise.all(
      formsToSave.map((item) =>
        fetch('/api/clinical/standard-forms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            formCode: item.formCode,
            formTitle: item.formTitle,
            admissionId,
            patientId: admission?.patientId || admission?.patient?.id,
            uhid: admission?.patient?.patientId || 'UHID',
            formData: item.formData,
            status: 'COMPLETED',
            completedBy: completedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor')
          })
        }).catch(err => console.error(`Auto-save ${item.formCode} after delete failed:`, err))
      )
    ).then(() => {
      fetchLiveAdmissionOrders();
      fetchSavedForms();
    });

    toast.success(`Removed "${cleanName}" from Care Plan & billing/lab queues.`);
    return true;
  };

  // Modals for OP consultation-style Investigation and Prescription screens in Inpatient
  const [showInvestigationModal, setShowInvestigationModal] = useState(false);
  const [showPrescriptionModal, setShowPrescriptionModal] = useState(false);

  // Live admission database records (ip_medications & diagnostic orders)
  const [liveAdmissionMeds, setLiveAdmissionMeds] = useState<any[]>([]);
  const [liveAdmissionDiags, setLiveAdmissionDiags] = useState<any[]>([]);
  const [liveDiagnosticOrders, setLiveDiagnosticOrders] = useState<any[]>([]);
  const [hasLoadedLiveDiags, setHasLoadedLiveDiags] = useState(false);

  const anaesthetists = useMemo(() => {
    return doctors.filter(d => {
      const spec = (d.specialization || '').toLowerCase();
      return spec.includes('anesth') || spec.includes('anaesth') || spec.includes('critical');
    });
  }, [doctors]);

  // Unified, deduplicated clinical staff directory for in-app selection
  const allClinicalStaff = useMemo(() => {
    const list: { name: string; role: string; type: 'DOCTOR' | 'NURSE' | 'ANAESTHETIST' | 'OTHER' }[] = [];
    const seen = new Set<string>();

    const addStaff = (name: string, role: string, type: 'DOCTOR' | 'NURSE' | 'ANAESTHETIST' | 'OTHER') => {
      const clean = (name || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      list.push({ name: clean, role, type });
    };

    if (admission?.doctor) {
      const docName = `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim();
      addStaff(docName, 'Admitting Doctor', 'DOCTOR');
    }

    doctors.forEach(d => {
      const dName = `Dr. ${d.firstName} ${d.lastName || ''}`.trim();
      addStaff(dName, d.specialization ? `${d.specialization}` : 'Consultant Doctor', 'DOCTOR');
    });

    anaesthetists.forEach(a => {
      const aName = `Dr. ${a.firstName} ${a.lastName || ''}`.trim();
      addStaff(aName, 'Anaesthesiologist', 'ANAESTHETIST');
    });

    nurses.forEach(n => {
      const nName = `${n.firstName} ${n.lastName || ''}`.trim();
      addStaff(nName, 'Staff Nurse', 'NURSE');
    });

    addStaff('Duty Medical Officer (RMO)', 'Hospital RMO', 'OTHER');
    addStaff('Staff Nurse / Duty Nurse', 'Duty Nurse', 'OTHER');

    return list;
  }, [admission, doctors, anaesthetists, nurses]);

  useEffect(() => {
    // Fetch active doctors
    fetch('/api/employees?type=DOCTOR&status=ACTIVE&limit=100')
      .then(r => r.json())
      .then(res => {
        if (res.success && Array.isArray(res.data)) {
          setDoctors(res.data);
        }
      })
      .catch(() => {});

    // Fetch active staff nurses (NURSE role only)
    fetch('/api/employees?type=NURSE&status=ACTIVE&limit=100')
      .then(r => r.json())
      .then(res => {
        if (res.success && Array.isArray(res.data)) {
          const onlyNurses = res.data.filter((e: any) => e.employeeType === 'NURSE');
          setNurses(onlyNurses.length > 0 ? onlyNurses : res.data);
        }
      })
      .catch(() => {});

    // Fetch all active employees (Auditors, Admins, Clinical Staff)
    fetch('/api/employees?status=ACTIVE&limit=200')
      .then(r => r.json())
      .then(res => {
        if (res.success && Array.isArray(res.data)) {
          setEmployees(res.data);
        }
      })
      .catch(() => {});
  }, []);

  // Fetch hospital branding
  useEffect(() => {
    fetch('/api/hospital/branding')
      .then(r => r.json())
      .then(res => {
        if (res.success && res.data) {
          setHospitalBranding({
            hospitalName: res.data.hospitalName,
            hospitalTamilName: res.data.hospitalTamilName || (res.data.hospitalName === 'SARASWATHI HOSPITAL' ? 'சரஸ்வதி மருத்துவமனை' : ''),
            addressLine1: res.data.address || '',
            addressLine2: '',
            phone1: res.data.phone || '',
            phone2: res.data.emergencyPhone || '',
            email: res.data.email || '',
            nabhText: res.data.nabhStatus || 'NABH ACCREDITED',
            tagline: res.data.subTitle || '',
            logoUrl: res.data.logoUrl || ''
          });
        }
      })
      .catch(() => {});
  }, []);

  // Fetch live admission orders from DB (medications & diagnostics)
  const fetchLiveAdmissionOrders = async () => {
    if (!admissionId) return;
    try {
      const [medsRes, diagsRes] = await Promise.all([
        fetch(`/api/ip/admissions/${admissionId}/medications?fresh=true`),
        fetch(`/api/ip/admissions/${admissionId}/diagnostics`)
      ]);
      if (medsRes.ok) {
        const medsJson = await medsRes.json();
        if (Array.isArray(medsJson)) {
          setLiveAdmissionMeds(medsJson);
        }
      }
      if (diagsRes.ok) {
        const diagsJson = await diagsRes.json();
        if (Array.isArray(diagsJson)) {
          const flatItems: any[] = [];
          diagsJson.forEach((order: any) => {
            if (Array.isArray(order.items)) {
              order.items.forEach((it: any) => {
                const testName = (it.bodyPart && it.bodyPart !== 'N/A') ? it.bodyPart : (it.scanType || it.name || it.testName || '');
                flatItems.push({
                  id: it.id,
                  orderId: order.id,
                  name: testName,
                  testName: testName,
                  bodyPart: it.bodyPart,
                  scanType: it.scanType,
                  category: it.category || order.category || 'Laboratory',
                  notes: it.notes || order.notes || '',
                  urgency: order.urgency || 'Routine',
                  result: it.result || '',
                  status: it.status || order.status || 'PENDING',
                  itemStatus: it.status || 'PENDING',
                  orderStatus: order.status || 'PENDING_PAYMENT',
                  orderAdmissionId: order.admissionId || null,
                  orderOpVisitId: order.opVisitId || null,
                  attachmentUrl: it.attachmentUrl || null,
                  cost: it.cost,
                  updatedAt: it.updatedAt,
                  createdAt: it.createdAt,
                  doctor: order.doctor ? `Dr. ${order.doctor.firstName} ${order.doctor.lastName || ''}`.trim() : undefined
                });
              });
            }
          });
          setLiveDiagnosticOrders(diagsJson);
          setLiveAdmissionDiags(flatItems);
          setHasLoadedLiveDiags(true);
        }
      }
    } catch (e) {
      console.warn('Could not fetch live admission orders:', e);
    }
  };

  // Fetch all saved forms for this admission
  const fetchSavedForms = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/clinical/standard-forms?admissionId=${admissionId}`);
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          const map: Record<string, any> = {};
          json.data.forEach((row: any) => {
            // json.data is ordered by updatedAt DESC; keep the newest record and do not overwrite with older duplicates
            if (!map[row.formCode]) {
              const parsed = typeof row.formData === 'string' ? JSON.parse(row.formData) : row.formData;
              map[row.formCode] = {
                ...row,
                parsedData: parsed
              };
            }
          });
          setSavedFormsMap(map);
        }
      }
    } catch (e) {
      console.error('Error fetching saved forms:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSavedForms();
    fetchLiveAdmissionOrders();
    const handleRefreshEvents = () => {
      fetchSavedForms();
    };
    window.addEventListener('standard-forms-updated', handleRefreshEvents);
    window.addEventListener('ip-observations-updated', handleRefreshEvents);
    return () => {
      window.removeEventListener('standard-forms-updated', handleRefreshEvents);
      window.removeEventListener('ip-observations-updated', handleRefreshEvents);
    };
  }, [admissionId]);

  // When selected form changes, load saved data or defaults with live DB fallback
  useEffect(() => {
    if (skipNextHydrationForCodeRef.current === selectedFormCode) {
      skipNextHydrationForCodeRef.current = null;
      return;
    }
    if (
      loadedFormCodeRef.current === selectedFormCode &&
      lastSavedSnapshotRef.current &&
      JSON.stringify(latestAutoSaveStateRef.current.formData) !== lastSavedSnapshotRef.current
    ) {
      return;
    }
    const existing = savedFormsMap[selectedFormCode];
    if (!existing && loading) {
      return;
    }

    const mapLiveMedForForm = (m: any) => ({
      id: m.id,
      name: (m.medicineName || m.name || '').trim(),
      dose: m.dosage || m.dose || '',
      route: m.route || 'Oral',
      interval: m.frequency || m.interval || 'Every 8 Hours (Q8H)',
      duration: m.duration || '0 Days',
      instructions: m.instructions || '',
      startDate: m.startDate ? new Date(m.startDate).toLocaleDateString('en-GB') : new Date().toLocaleDateString('en-GB'),
      prescribedBy: m.prescribedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor'),
      status: m.status,
      stoppedDate: m.stoppedDate,
      stoppedReason: m.stoppedReason,
      stoppedBy: m.stoppedBy,
      replacementDrug: m.replacementDrug
    });

    const collectOpPrescriptions = (adm: any): any[] => {
      const fromStructured = extractLastOpPrescriptions(adm) || [];
      const seenKeys = new Set<string>(
        fromStructured.map((m: any) => (m.name || m.medicineName || '').toLowerCase().trim()).filter(Boolean)
      );
      const combined = [...fromStructured];
      const opVisits = Array.isArray(adm?.patient?.opVisits) ? adm.patient.opVisits : [];
      for (const v of opVisits) {
        if (!v?.notes || typeof v.notes !== 'string' || !v.notes.trim().startsWith('{')) continue;
        try {
          const parsedNotes = JSON.parse(v.notes);
          const noteMeds = Array.isArray(parsedNotes?.prescriptions)
            ? parsedNotes.prescriptions
            : (Array.isArray(parsedNotes?.prescribedMedications) ? parsedNotes.prescribedMedications : []);
          noteMeds.forEach((m: any, idx: number) => {
            const rawName = (m.name || m.drugName || m.medicineName || '').trim();
            const key = rawName.toLowerCase();
            if (!key || seenKeys.has(key)) return;
            seenKeys.add(key);
            combined.push({
              id: m.id || `op-note-rx-${v.id || 'v'}-${idx}`,
              name: rawName,
              dose: m.dose || m.dosage || '',
              route: m.route || 'Oral',
              interval: m.interval || m.frequency || '1 - 0 - 0 - 1',
              duration: m.duration || '0 Days',
              instructions: m.instructions || m.foodTiming || '',
              startDate: m.startDate || (v.visitDate ? new Date(v.visitDate).toLocaleDateString('en-GB') : new Date().toLocaleDateString('en-GB')),
              prescribedBy: v.doctor ? `Dr. ${v.doctor.firstName} ${v.doctor.lastName || ''}`.trim() : (adm?.doctor ? `Dr. ${adm.doctor.firstName} ${adm.doctor.lastName || ''}`.trim() : 'OP Doctor')
            });
          });
        } catch {
          // Ignore non-JSON OP visit notes
        }
      }
      return combined;
    };

    const hydrateRh009Orders = (targetObj: Record<string, any>) => {
      const todayDateStr = formatDate(new Date());
      const getInvName = (inv: any) => (typeof inv === 'string'
        ? inv
        : (inv?.testName || inv?.name || (inv?.bodyPart && inv.bodyPart !== 'N/A' ? inv.bodyPart : inv?.scanType) || inv?.service?.name || inv?.testMaster?.name || '')
      ).trim();

      // 1. Hydrate Ordered Investigations (live DB OP+IP diagnostics, admission orders, RH/006, RH/007, RH/030)
      const admissionDbOrders = Array.isArray(admission?.diagnosticOrders)
        ? admission.diagnosticOrders.flatMap((o: any) =>
            o?.status === 'CANCELLED'
              ? []
              : (Array.isArray(o.items)
                  ? o.items.map((it: any) => ({
                      ...it,
                      category: o.category || it.category || 'Laboratory',
                      doctor: o.doctor ? `Dr. ${o.doctor.firstName} ${o.doctor.lastName || ''}`.trim() : undefined
                    }))
                  : [])
          )
        : [];
      const r6Inv = Array.isArray(savedFormsMap['RH/006']?.parsedData?.investigations)
        ? savedFormsMap['RH/006'].parsedData.investigations
        : [];
      const r7Inv = Array.isArray(savedFormsMap['RH/007']?.parsedData?.investigations)
        ? savedFormsMap['RH/007'].parsedData.investigations
        : [];
      const r7DailyInv = Object.values(savedFormsMap['RH/007']?.parsedData?.dailyRounds || {})
        .flatMap((r: any) => (Array.isArray(r?.investigations) ? r.investigations : []));
      const r30Inv = Array.isArray(savedFormsMap['RH/030']?.parsedData?.tests)
        ? savedFormsMap['RH/030'].parsedData.tests.map((t: any) => ({
            id: t.id,
            name: t.testName || t.name || '',
            testName: t.testName || t.name || '',
            category: t.department || t.category || 'Laboratory',
            status: t.status || 'PENDING',
            result: t.result || '',
            attachmentUrl: t.attachmentUrl || null,
            orderedBy: t.orderedBy,
            date: t.date
          }))
        : [];

      const liveInvByName = new Map<string, any>();
      const liveInvById = new Map<string, any>();
      [...(liveAdmissionDiags || []), ...admissionDbOrders].forEach((inv: any) => {
        if (!inv || inv?.status === 'CANCELLED') return;
        if (inv.id) liveInvById.set(String(inv.id), inv);
        const k = getInvName(inv).toLowerCase();
        if (k && !liveInvByName.has(k)) liveInvByName.set(k, inv);
      });

      const currentInvs = Array.isArray(targetObj.investigations)
        ? targetObj.investigations.map((inv: any) => {
            const k = getInvName(inv).toLowerCase();
            const liveMatch = (inv?.id && liveInvById.get(String(inv.id))) || (k ? liveInvByName.get(k) : null);
            return liveMatch && typeof inv === 'object'
              ? {
                  ...inv,
                  status: liveMatch.status || inv.status,
                  result: liveMatch.result || inv.result,
                  attachmentUrl: liveMatch.attachmentUrl || inv.attachmentUrl
                }
              : inv;
          })
        : [];
      const seenInvIds = new Set<string>(currentInvs.map((inv: any) => inv?.id).filter(Boolean).map(String));
      const seenInvNames = new Set<string>(currentInvs.map((inv: any) => getInvName(inv).toLowerCase()).filter(Boolean));

      [...(liveAdmissionDiags || []), ...admissionDbOrders, ...r6Inv, ...r7Inv, ...r7DailyInv, ...r30Inv].forEach((inv: any) => {
        if (!inv || inv?.status === 'CANCELLED') return;
        const name = getInvName(inv);
        const nameKey = name.toLowerCase();
        const idStr = inv?.id ? String(inv.id) : '';
        if (!nameKey) return;
        if ((idStr && seenInvIds.has(idStr)) || seenInvNames.has(nameKey)) return;
        if (idStr) seenInvIds.add(idStr);
        seenInvNames.add(nameKey);
        currentInvs.push(
          typeof inv === 'string'
            ? { name, testName: name, category: 'Laboratory', status: 'PENDING' }
            : {
                ...inv,
                name: name || inv.name,
                testName: inv.testName || name,
                category: inv.category || inv.department || inv.type || 'Laboratory'
              }
        );
      });
      if (currentInvs.length > 0) {
        targetObj.investigations = currentInvs;
      }

      // 2. Hydrate Nurse Medications (RH/007, RH/006, RH/012 MAR, live DB meds, and OP prescriptions)
      const r7TodayMeds = Array.isArray(savedFormsMap['RH/007']?.parsedData?.dailyRounds?.[todayDateStr]?.prescriptions)
        ? savedFormsMap['RH/007'].parsedData.dailyRounds[todayDateStr].prescriptions
        : [];
      const r7Meds = Array.isArray(savedFormsMap['RH/007']?.parsedData?.prescriptions)
        ? savedFormsMap['RH/007'].parsedData.prescriptions
        : [];
      const r6Meds = Array.isArray(savedFormsMap['RH/006']?.parsedData?.prescriptions)
        ? savedFormsMap['RH/006'].parsedData.prescriptions
        : [];
      const r12Meds = Array.isArray(savedFormsMap['RH/012']?.parsedData?.medications)
        ? savedFormsMap['RH/012'].parsedData.medications
        : [];
      const liveMeds = (Array.isArray(liveAdmissionMeds) ? liveAdmissionMeds : []).map(mapLiveMedForForm);
      const opMeds = collectOpPrescriptions(admission);

      const stoppedMap = new Map<string, any>();
      [...r12Meds, ...(Array.isArray(savedFormsMap['RH/012']?.parsedData?.stoppedMeds) ? savedFormsMap['RH/012'].parsedData.stoppedMeds : []), ...r7Meds].forEach((m: any) => {
        if (m?.status === 'STOPPED' || m?.stoppedReason || m?.isDiscontinued) {
          const k = normalizeDrugKey(m.name || m.medicineName || '');
          if (k && !stoppedMap.has(k)) stoppedMap.set(k, m);
        }
      });

      const currentMeds = Array.isArray(targetObj.prescriptions) ? [...targetObj.prescriptions] : [];
      const seenMedKeys = new Set<string>(
        currentMeds.map((m: any) => normalizeDrugKey(m.name || m.medicineName || '')).filter(Boolean)
      );

      [...r7TodayMeds, ...r7Meds, ...r6Meds, ...r12Meds, ...liveMeds, ...opMeds].forEach((med: any, idx: number) => {
        const rawName = (med?.name || med?.medicineName || '').trim();
        const k = normalizeDrugKey(rawName);
        if (!k || seenMedKeys.has(k)) return;
        seenMedKeys.add(k);
        currentMeds.push({
          ...med,
          id: med.id || `r9-rx-${Date.now()}-${idx}`,
          name: rawName,
          dose: med.dose || med.dosage || '',
          route: med.route || 'Oral',
          interval: med.interval || med.frequency || 'Every 8 Hours (Q8H)',
          duration: med.duration || '0 Days',
          instructions: med.instructions || '',
          startDate: med.startDate || todayDateStr,
          prescribedBy: med.prescribedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor')
        });
      });

      if (currentMeds.length > 0) {
        targetObj.prescriptions = currentMeds.map((m: any) => {
          const k = normalizeDrugKey(m.name || m.medicineName || '');
          const stoppedInfo = k ? stoppedMap.get(k) : null;
          if (!stoppedInfo) return m;
          return {
            ...m,
            status: 'STOPPED',
            stoppedDate: m.stoppedDate || stoppedInfo.stoppedDate,
            stoppedReason: m.stoppedReason || stoppedInfo.stoppedReason || 'Stopped in Drug Chart (MAR)',
            stoppedBy: m.stoppedBy || stoppedInfo.stoppedBy,
            replacementDrug: m.replacementDrug || stoppedInfo.replacementDrug
          };
        });
      }
    };

    if (existing && existing.parsedData) {
      const merged = { ...existing.parsedData };
      // For RH/006 and RH/008, auto-fill missing OP Examination, Vitals Modifiers & Systemic Exam from last OP visit
      if (selectedFormCode === 'RH/006' || selectedFormCode === 'RH/008') {
        const lastOp = extractLastOpClinicalData(admission);
        const onExamBoolKeys = [
          'conscious', 'drowsy', 'oriented', 'disoriented',
          'febrile', 'afebrile', 'pallor', 'icterus',
          'cyanosis', 'clubbing', 'lymphadenopathy', 'edema'
        ];
        const hasAnySavedOnExam = onExamBoolKeys.some((k) => merged[k] === true);
        Object.keys(lastOp).forEach((k) => {
          if (onExamBoolKeys.includes(k)) {
            if (!hasAnySavedOnExam && lastOp[k] === true) {
              merged[k] = true;
            }
          } else if (merged[k] === undefined || merged[k] === '' || merged[k] === null) {
            merged[k] = lastOp[k];
          }
        });
      }

      // For RH/006, ensure clinical context fallbacks and prescriptions from live DB are merged:
      if (selectedFormCode === 'RH/006') {
        const clinicalContext = resolvePatientClinicalContext(admission);
        if (!merged.provisionalDiagnosis) {
          merged.provisionalDiagnosis = admission?.diagnosis || '';
        }
        if (!merged.chiefComplaints) {
          merged.chiefComplaints = admission?.chiefComplaint || admission?.patient?.opVisits?.[0]?.complaint || admission?.notes || '';
        }
        if (!merged.pastMedicalHistory || merged.pastMedicalHistory === 'None / Nil') {
          merged.pastMedicalHistory = clinicalContext.pastMedicalHistoryDisplay || 'None / Nil';
        }
        if (!merged.pastSurgicalHistory) {
          merged.pastSurgicalHistory = clinicalContext.pastSurgeriesDisplay || 'None / Nil Past Surgeries';
        }
        if (merged.hasDM === undefined) merged.hasDM = clinicalContext.comorbidities.hasDM;
        if (merged.hasHTN === undefined) merged.hasHTN = clinicalContext.comorbidities.hasHTN;
        if (merged.hasCAD === undefined) merged.hasCAD = clinicalContext.comorbidities.hasCAD;
        if (merged.hasAsthma === undefined) merged.hasAsthma = clinicalContext.comorbidities.hasAsthma;

        // Auto-populate baseline vitals if not already set
        const baseObs = clinicalContext.sortedObservationDates.length > 0
          ? clinicalContext.getObservationForDate(clinicalContext.sortedObservationDates[0])
          : null;
        if (!merged.bloodPressure && !merged.bp) {
          merged.bloodPressure = admission?.vitals?.bloodPressure || baseObs?.bloodPressure || admission?.patient?.opVisits?.[0]?.bloodPressure || '';
          merged.bp = merged.bloodPressure;
        }
        if (!merged.pulse && !merged.pulseRate) {
          merged.pulse = admission?.vitals?.pulse || admission?.vitals?.pulseRate || baseObs?.pulse || admission?.patient?.opVisits?.[0]?.pulseRate || '';
          merged.pulseRate = merged.pulse;
        }
        if (!merged.temperature && !merged.temp) {
          merged.temperature = admission?.vitals?.temperature || admission?.vitals?.temp || baseObs?.temperature || admission?.patient?.opVisits?.[0]?.temperature || '';
          merged.temp = merged.temperature;
        }
        if (!merged.spO2 && !merged.saturation) {
          merged.spO2 = admission?.vitals?.spO2 || admission?.vitals?.saturation || baseObs?.spO2 || admission?.patient?.opVisits?.[0]?.saturation || '';
          merged.saturation = merged.spO2;
        }
        if (!merged.respiratoryRate && !merged.rr) {
          merged.respiratoryRate = admission?.vitals?.respiratoryRate || admission?.vitals?.rr || baseObs?.respiratoryRate || admission?.patient?.opVisits?.[0]?.respiratoryRate || '';
          merged.rr = merged.respiratoryRate;
        }
        const rh008Pain = savedFormsMap?.['RH/008']?.parsedData?.painScore ?? savedFormsMap?.['RH/008']?.parsedData?.overallPainScore;
        const hasRh008Pain = rh008Pain !== undefined && rh008Pain !== null && String(rh008Pain).trim() !== '' && String(rh008Pain).toLowerCase() !== 'null';
        if (
          merged.painScore === undefined ||
          merged.painScore === '' ||
          merged.painScore === null ||
          String(merged.painScore).toLowerCase() === 'null' ||
          (String(merged.painScore) === '0' && hasRh008Pain && String(rh008Pain) !== '0')
        ) {
          const rawPain = hasRh008Pain ? rh008Pain : (admission?.vitals?.painScore ?? baseObs?.painScore);
          merged.painScore = rawPain !== undefined && rawPain !== null && String(rawPain).toLowerCase() !== 'null' ? String(rawPain) : '0';
        }

        const currentPrescriptions = Array.isArray(merged.prescriptions) ? merged.prescriptions : [];
        const existingNames = new Set(currentPrescriptions.map((m: any) => (m.name || m.medicineName || '').toLowerCase().trim()));
        const missingFromDb: any[] = [];
        const seenNew = new Set<string>();

        const candidateMeds = [
          ...liveAdmissionMeds.map(mapLiveMedForForm),
          ...collectOpPrescriptions(admission)
        ];

        candidateMeds.forEach((m: any, idx: number) => {
          const rawName = (m.name || m.medicineName || '').trim();
          const cleanKey = rawName.toLowerCase();
          if (cleanKey && !existingNames.has(cleanKey) && !seenNew.has(cleanKey)) {
            seenNew.add(cleanKey);
            missingFromDb.push({
              ...m,
              id: m.id || `op-ip-rx-${Date.now()}-${idx}`,
              name: rawName,
              dose: m.dose || m.dosage || '',
              route: m.route || 'Oral',
              interval: m.interval || m.frequency || 'Every 8 Hours (Q8H)',
              duration: m.duration || '0 Days',
              instructions: m.instructions || '',
              startDate: m.startDate || new Date().toLocaleDateString('en-GB'),
              prescribedBy: m.prescribedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor')
            });
          }
        });

        if (missingFromDb.length > 0) {
          merged.prescriptions = [...currentPrescriptions, ...missingFromDb];
        }

        if ((!Array.isArray(merged.investigations) || merged.investigations.length === 0) && liveAdmissionDiags.length > 0) {
          merged.investigations = liveAdmissionDiags;
        }
      }

      if (selectedFormCode === 'RH/009') {
        hydrateRh009Orders(merged);
      }

      // For RH/007 (Daily Doctor Rounds), manage multi-day round history:
      if (selectedFormCode === 'RH/007') {
        const todayDateStr = formatDate(new Date());
        const lastSavedDateStr = merged.roundDate || (existing.updatedAt ? formatDate(existing.updatedAt) : null);

        // Ensure dailyRounds record map exists
        if (!merged.dailyRounds || typeof merged.dailyRounds !== 'object') {
          merged.dailyRounds = {};
        }

        // Preserve previous day's saved notes under its own date
        if (lastSavedDateStr && (merged.subjectiveComplaints || merged.assessment || merged.vitals)) {
          if (!merged.dailyRounds[lastSavedDateStr]) {
            merged.dailyRounds[lastSavedDateStr] = {
              dateStr: lastSavedDateStr,
              vitals: merged.vitals || null,
              subjectiveComplaints: merged.subjectiveComplaints || '',
              objectiveFindings: merged.objectiveFindings || '',
              assessment: merged.assessment || '',
              treatmentPlan: merged.treatmentPlan || merged.orders || '',
              orders: merged.orders || merged.treatmentPlan || '',
              prescriptions: Array.isArray(merged.prescriptions) ? merged.prescriptions : [],
              investigations: Array.isArray(merged.investigations) ? merged.investigations : [],
              isSaved: true
            };
          } else if (merged.vitals && !merged.dailyRounds[lastSavedDateStr].vitals) {
            merged.dailyRounds[lastSavedDateStr].vitals = merged.vitals;
          }
        }

        // If today is a new day and today's round note is not yet recorded, start fresh for today
        if (lastSavedDateStr && lastSavedDateStr !== todayDateStr) {
          if (!merged.dailyRounds[todayDateStr]) {
            // Brand new day: Clean slate for today's morning round!
            merged.subjectiveComplaints = '';
            merged.objectiveFindings = '';
            merged.assessment = '';
            merged.treatmentPlan = '';
            merged.orders = '';

            // Auto-populate yesterday's prescribed medications into Today's Round Orders
            const yesterdayMeds = (Array.isArray(merged.dailyRounds[lastSavedDateStr]?.prescriptions) && merged.dailyRounds[lastSavedDateStr].prescriptions.length > 0)
              ? merged.dailyRounds[lastSavedDateStr].prescriptions
              : (Array.isArray(existing.parsedData?.prescriptions) && existing.parsedData.prescriptions.length > 0
                ? existing.parsedData.prescriptions
                : (Array.isArray(merged.prescriptions) ? merged.prescriptions : []));

            merged.prescriptions = yesterdayMeds.map((med: any) => ({
              ...med,
              id: `rx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              startDate: todayDateStr,
              dateStr: todayDateStr,
              isTodayOrder: true,
              autoPopulatedFrom: lastSavedDateStr
            }));

            merged.investigations = [];
            merged.vitals = null;
          } else {
            // Already drafted for today: load today's draft
            const todayData = merged.dailyRounds[todayDateStr];
            merged.subjectiveComplaints = todayData.subjectiveComplaints || '';
            merged.objectiveFindings = todayData.objectiveFindings || '';
            merged.assessment = todayData.assessment || '';
            merged.treatmentPlan = todayData.treatmentPlan || todayData.orders || '';
            merged.orders = todayData.orders || todayData.treatmentPlan || '';
            const existingTodayPrescriptions = Array.isArray(todayData.prescriptions) ? todayData.prescriptions : [];
            if (existingTodayPrescriptions.length === 0) {
              // If today's draft had no prescriptions yet, pull from yesterday
              const yesterdayMeds = (Array.isArray(merged.dailyRounds[lastSavedDateStr]?.prescriptions) && merged.dailyRounds[lastSavedDateStr].prescriptions.length > 0)
                ? merged.dailyRounds[lastSavedDateStr].prescriptions
                : (Array.isArray(existing.parsedData?.prescriptions) ? existing.parsedData.prescriptions : []);
              merged.prescriptions = yesterdayMeds.map((med: any) => ({
                ...med,
                id: `rx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                startDate: todayDateStr,
                dateStr: todayDateStr,
                isTodayOrder: true,
                autoPopulatedFrom: lastSavedDateStr
              }));
            } else {
              merged.prescriptions = existingTodayPrescriptions;
            }
            merged.investigations = Array.isArray(todayData.investigations) ? todayData.investigations : [];
            merged.vitals = todayData.vitals || merged.vitals || null;
          }
          merged.roundDate = todayDateStr;
        } else {
          // If viewing today or same day, ensure merged.vitals is retained from todayData
          const todayData = merged.dailyRounds[todayDateStr];
          if (todayData?.vitals) {
            merged.vitals = todayData.vitals;
          } else if (merged.vitals && todayData) {
            todayData.vitals = merged.vitals;
          }
        }

        if (Array.isArray(merged.prescriptions)) {
          // Strictly keep only orders that were explicitly created today with isTodayOrder === true
          merged.prescriptions = merged.prescriptions.filter((m: any) => {
            const pDate = m.dateStr || m.startDate;
            return m.isTodayOrder === true && pDate === todayDateStr;
          });
          if (Array.isArray(merged.investigations)) {
            merged.investigations = merged.investigations.filter((t: any) => {
              const tDate = t.dateStr || t.date || (t.createdAt ? formatDate(t.createdAt) : null);
              return t.isTodayOrder === true && tDate === todayDateStr;
            });
          }
        }

        // Auto-populate Today's Prescriptions if still empty and today's round is not yet saved
        if ((!Array.isArray(merged.prescriptions) || merged.prescriptions.length === 0) && !merged.dailyRounds?.[todayDateStr]?.isSaved) {
          const r6Meds = Array.isArray(savedFormsMap['RH/006']?.parsedData?.prescriptions)
            ? savedFormsMap['RH/006'].parsedData.prescriptions
            : [];
          const activeLiveMeds = (Array.isArray(liveAdmissionMeds) ? liveAdmissionMeds : [])
            .filter((m: any) => String(m?.status || '').toUpperCase() !== 'STOPPED')
            .map((m: any) => ({
              id: m.id,
              name: m.medicineName || m.name,
              dose: m.dosage || m.dose || '',
              route: m.route || 'Oral',
              interval: m.frequency || m.interval || 'Every 8 Hours (Q8H)',
              duration: m.duration || '1 Day (Today)',
              instructions: m.instructions || '',
              prescribedBy: m.prescribedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor')
            }));
          const sourcePool = [...r6Meds, ...activeLiveMeds];
          const seenAuto = new Set<string>();
          const autoPopulated: any[] = [];
          sourcePool.forEach((med: any) => {
            const k = normalizeDrugKey(med.name || med.medicineName || '');
            if (!k || seenAuto.has(k) || med.status === 'STOPPED' || med.stoppedReason) return;
            seenAuto.add(k);
            autoPopulated.push({
              ...med,
              id: med.id || `rx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              startDate: todayDateStr,
              dateStr: todayDateStr,
              isTodayOrder: true,
              autoPopulated: true
            });
          });
          if (autoPopulated.length > 0) {
            merged.prescriptions = autoPopulated;
          }
        }

        // CRITICAL CROSS-SYNC: Any medication stopped in RH/012 Drug Chart (MAR) MUST show as STOPPED in RH/007!
        const marMeds = savedFormsMap['RH/012']?.parsedData?.medications || [];
        const stoppedMarMap = new Map();
        marMeds.forEach((m: any) => {
          if (m.status === 'STOPPED' || m.stoppedReason) {
            const k = normalizeDrugKey(m.name || m.medicineName || '');
            if (k) stoppedMarMap.set(k, m);
          }
        });

        if (Array.isArray(merged.prescriptions)) {
          merged.prescriptions = merged.prescriptions.map((p: any) => {
            const k = normalizeDrugKey(p.name || p.medicineName || '');
            const stoppedInMar = stoppedMarMap.get(k);
            if (stoppedInMar) {
              return {
                ...p,
                status: 'STOPPED',
                stoppedDate: p.stoppedDate || stoppedInMar.stoppedDate,
                stoppedReason: p.stoppedReason || stoppedInMar.stoppedReason || 'Stopped in Drug Chart (MAR)',
                stoppedBy: p.stoppedBy || stoppedInMar.stoppedBy,
                replacementDrug: p.replacementDrug || stoppedInMar.replacementDrug
              };
            }
            return p;
          });
        }
      }

      // For RH/012 (Drug Chart), auto-merge any new doctor-prescribed medications so nurse sees them immediately
      if (selectedFormCode === 'RH/012') {
        const todayDateStr = formatDate(new Date());
        const r7Prescriptions = Array.isArray(savedFormsMap['RH/007']?.parsedData?.prescriptions)
          ? savedFormsMap['RH/007'].parsedData.prescriptions
          : [];
        const r7DailyToday = Array.isArray(savedFormsMap['RH/007']?.parsedData?.dailyRounds?.[todayDateStr]?.prescriptions)
          ? savedFormsMap['RH/007'].parsedData.dailyRounds[todayDateStr].prescriptions
          : [];
        const r7AllDailyMeds = Object.values(savedFormsMap['RH/007']?.parsedData?.dailyRounds || {})
          .flatMap((r: any) => (Array.isArray(r?.prescriptions) ? r.prescriptions : []));
        const r6Prescriptions = Array.isArray(savedFormsMap['RH/006']?.parsedData?.prescriptions)
          ? savedFormsMap['RH/006'].parsedData.prescriptions
          : [];
        const r9Prescriptions = Array.isArray(savedFormsMap['RH/009']?.parsedData?.prescriptions)
          ? savedFormsMap['RH/009'].parsedData.prescriptions
          : [];
        const docMeds = [...r7Prescriptions, ...r7DailyToday, ...r7AllDailyMeds, ...r6Prescriptions, ...r9Prescriptions];
        const sourceMeds = [...docMeds, ...liveAdmissionMeds];
        const isSosOrStatFreq = (freq: string = '') => {
          const f = String(freq || '').trim().toUpperCase();
          return f === 'SOS' || f === 'STAT' || f === 'PRN' || /\b(SOS|STAT|PRN)\b/.test(f);
        };
        const isIvFluidItem = (m: any) =>
          Boolean(m?.isIvFluid) ||
          m?.duration === 'IV Fluid' ||
          String(m?.frequency || m?.interval || '').startsWith('IV_FLUID') ||
          String(m?.notes || m?.instruction || '').includes('[IV_FLUID]');

        let currentMeds = Array.isArray(merged.medications) ? [...merged.medications] : [];
        const currentSosMeds = Array.isArray(merged.sosMedications) ? [...merged.sosMedications] : [];
        const currentIvFluids = Array.isArray(merged.ivFluids) ? [...merged.ivFluids] : [];
        const existingSosNames = new Set(currentSosMeds.map((s: any) => (s.name || s.medicineName || '').toLowerCase().trim()).filter(Boolean));
        const existingIvKeys = new Set(
          currentIvFluids.map((iv: any) => `${(iv.name || '').toLowerCase().trim()}|${(iv.totalVolume || '').toLowerCase().trim()}`)
        );
        const missingSosMeds: any[] = [];
        const missingIvFluids: any[] = [];

        const buildIvRow = (m: any, idx: number) => {
          const rawName = (m.name || m.medicineName || '').trim();
          const rawNote = String(m.instruction || m.notes || '');
          const volMatch = rawNote.match(/Volume:\s*([^|]+)/i);
          const rateMatch = rawNote.match(/Rate:\s*([^|]+)/i);
          const addMatch = rawNote.match(/Additives:\s*([^|\[]+)/i);
          const totalVolume = volMatch ? volMatch[1].trim() : (m.dose || m.dosage || '500 ml');
          const rateMlHr = rateMatch ? rateMatch[1].trim() : (m.interval && m.interval !== 'IV_FLUID' ? m.interval : '75 ml/hr');
          const additives = addMatch ? addMatch[1].trim() : 'Nil';
          return {
            id: m.id || `iv-${Date.now()}-${idx}`,
            sourceMedId: m.id || undefined,
            date: m.startDate || formatDate(new Date()),
            time: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
            name: rawName,
            totalVolume,
            rateMlHr,
            additives,
            prescriberName: m.prescribedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor'),
            prescriberSign: 'Signed',
            orderReceivedBy: completedBy || 'Staff RN',
            stopDateTime: ''
          };
        };

        // Move any IV Fluid or unadministered SOS/STAT medications out of Scheduled Meds
        currentMeds = currentMeds.filter((m: any, idx: number) => {
          if (isIvFluidItem(m)) {
            const rawName = (m.name || m.medicineName || '').trim();
            const totalVolume = m.dose || m.dosage || '500 ml';
            const k = `${rawName.toLowerCase()}|${totalVolume.toLowerCase()}`;
            if (rawName && !existingIvKeys.has(k)) {
              existingIvKeys.add(k);
              missingIvFluids.push(buildIvRow(m, idx));
            }
            return false;
          }
          const freq = m.frequency || m.interval || '';
          const hasDoses = Boolean(m.day1 || m.day2 || m.day3 || m.day4 || (m.slotSignatures && Object.keys(m.slotSignatures).length > 0));
          if (isSosOrStatFreq(freq) && !hasDoses) {
            const rawName = (m.name || m.medicineName || '').trim();
            const k = rawName.toLowerCase();
            if (k && !existingSosNames.has(k)) {
              existingSosNames.add(k);
              missingSosMeds.push({
                id: m.id || `sos-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                date: m.startDate || formatDate(new Date()),
                name: rawName.toUpperCase(),
                dose: m.dose || m.dosage || '',
                route: m.route || 'Oral',
                indication: m.indication || m.instructions || m.notes || '',
                timeToBeGiven: String(freq).toUpperCase().includes('STAT') ? 'STAT' : 'SOS',
                prescriberName: m.prescribedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor'),
                prescriberSign: 'Signed',
                administeredBy: '',
                givenTime: ''
              });
            }
            return false;
          }
          return true;
        });

        const existingNames = new Set(currentMeds.map((m: any) => (m.name || m.medicineName || '').toLowerCase().trim()));
        const missingMeds: any[] = [];
        const seenNew = new Set<string>();

        // Build stopped & active maps from doctor progress notes
        const docPrescriptions = [...r7Prescriptions, ...r7DailyToday];
        const stoppedDocMap = new Map();
        const activeDocMap = new Map();
        docPrescriptions.forEach((p: any) => {
          const k = normalizeDrugKey(p.name || p.medicineName || '');
          if (!k) return;
          if (p.status === 'STOPPED' || p.stoppedReason) {
            stoppedDocMap.set(k, p);
          } else {
            activeDocMap.set(k, p);
          }
        });

        // Cross-sync existing MAR medications with Doctor Progress Notes
        currentMeds.forEach((m: any, idx: number) => {
          const k = normalizeDrugKey(m.name || m.medicineName || '');
          const stoppedInDoc = stoppedDocMap.get(k);
          const activeInDoc = activeDocMap.get(k);

          if (stoppedInDoc && m.status !== 'STOPPED') {
            currentMeds[idx] = {
              ...m,
              status: 'STOPPED',
              stoppedDate: m.stoppedDate || stoppedInDoc.stoppedDate,
              stoppedReason: m.stoppedReason || stoppedInDoc.stoppedReason || 'Stopped in Doctor Notes',
              stoppedBy: m.stoppedBy || stoppedInDoc.stoppedBy,
              replacementDrug: m.replacementDrug || stoppedInDoc.replacementDrug
            };
          } else if (activeInDoc) {
            // Re-prescribed or currently active in today's Doctor Progress Notes!
            // Update dose, route, frequency, duration and active coverage
            currentMeds[idx] = {
              ...m,
              status: 'ACTIVE',
              dose: activeInDoc.dose || activeInDoc.dosage || m.dose,
              route: activeInDoc.route || m.route || 'Oral',
              frequency: activeInDoc.interval || activeInDoc.frequency || m.frequency,
              duration: activeInDoc.duration || m.duration,
              startDate: m.startDate || activeInDoc.startDate || activeInDoc.dateStr || todayDateStr,
              reorderedDate: activeInDoc.dateStr || activeInDoc.startDate || todayDateStr
            };
          }
        });

        sourceMeds.forEach((m: any, idx: number) => {
          const rawName = (m.name || m.medicineName || '').trim();
          const cleanKey = rawName.toLowerCase();
          const normKey = normalizeDrugKey(rawName);
          const stoppedInDoc = stoppedDocMap.get(normKey);
          const isStopped = m.status === 'STOPPED' || !!m.stoppedReason || !!stoppedInDoc;
          const freqStr = m.interval || m.frequency || '';

          if (!cleanKey) return;

          if (isIvFluidItem(m) && !isStopped) {
            const ivRow = buildIvRow(m, idx);
            const k = `${ivRow.name.toLowerCase()}|${ivRow.totalVolume.toLowerCase()}`;
            if (!existingIvKeys.has(k)) {
              existingIvKeys.add(k);
              missingIvFluids.push(ivRow);
            }
            return;
          }

          if (isSosOrStatFreq(freqStr) && !isStopped) {
            if (!existingSosNames.has(cleanKey)) {
              existingSosNames.add(cleanKey);
              missingSosMeds.push({
                id: m.id || `sos-order-${idx + 1}-${Date.now()}`,
                date: m.startDate || m.dateStr || todayDateStr,
                name: rawName.toUpperCase(),
                dose: m.dose || m.dosage || '',
                route: m.route || 'Oral',
                indication: m.indication || m.instructions || m.notes || '',
                timeToBeGiven: String(freqStr).toUpperCase().includes('STAT') ? 'STAT' : 'SOS',
                prescriberName: m.prescribedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor'),
                prescriberSign: 'Signed',
                administeredBy: '',
                givenTime: ''
              });
            }
            return;
          }

          if (!existingNames.has(cleanKey) && !seenNew.has(cleanKey)) {
            seenNew.add(cleanKey);
            missingMeds.push({
              id: m.id || `mar-order-${idx + 1}-${Date.now()}`,
              name: rawName,
              dose: m.dose || m.dosage || '',
              route: m.route || 'Oral',
              frequency: freqStr || 'Every 8 Hours (Q8H)',
              startDate: m.startDate || m.dateStr || todayDateStr,
              duration: (m.duration && m.duration !== '5 days' && m.duration !== '5 Days' && m.duration !== '5') ? m.duration : '1d',
              prescribedBy: m.prescribedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor'),
              status: isStopped ? 'STOPPED' : 'ACTIVE',
              stoppedDate: isStopped ? (m.stoppedDate || stoppedInDoc?.stoppedDate || todayDateStr) : undefined,
              stoppedReason: isStopped ? (m.stoppedReason || stoppedInDoc?.stoppedReason || 'Stopped by Doctor') : undefined,
              stoppedBy: isStopped ? (m.stoppedBy || stoppedInDoc?.stoppedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor')) : undefined,
              replacementDrug: m.replacementDrug || stoppedInDoc?.replacementDrug || undefined,
              administrations: Array.isArray(m.administrations) ? m.administrations : [],
              day1: '',
              day2: '',
              day3: '',
              nurseSign: ''
            });
          }
        });

        if (missingMeds.length > 0) {
          merged.medications = [...currentMeds, ...missingMeds];
        } else {
          merged.medications = currentMeds;
        }
        if (missingSosMeds.length > 0) {
          merged.sosMedications = [...currentSosMeds, ...missingSosMeds];
        }
        if (missingIvFluids.length > 0) {
          merged.ivFluids = [...currentIvFluids, ...missingIvFluids];
        }
      }

      // For RH/030 (Lab & Diagnostics Log), auto-merge doctor ordered investigations (preserving N separate rows for Nx / multiple orders)
      if (selectedFormCode === 'RH/030') {
        const todayDateStr = formatDate(new Date());
        const r6Inv = Array.isArray(savedFormsMap['RH/006']?.parsedData?.investigations)
          ? savedFormsMap['RH/006'].parsedData.investigations
          : [];
        const r7Inv = Array.isArray(savedFormsMap['RH/007']?.parsedData?.investigations)
          ? savedFormsMap['RH/007'].parsedData.investigations
          : [];
        const r7DailyInv = Object.values(savedFormsMap['RH/007']?.parsedData?.dailyRounds || {})
          .flatMap((r: any) => Array.isArray(r.investigations) ? r.investigations : []);
        const generalInv = [
          ...(Array.isArray(savedFormsMap['RH/000']?.parsedData?.investigations) ? savedFormsMap['RH/000'].parsedData.investigations : []),
          ...(Array.isArray(savedFormsMap['RH/005A']?.parsedData?.investigations) ? savedFormsMap['RH/005A'].parsedData.investigations : []),
          ...(Array.isArray(savedFormsMap['RH/005B']?.parsedData?.investigations) ? savedFormsMap['RH/005B'].parsedData.investigations : []),
        ];
        const admissionDbOrders = Array.isArray(admission?.diagnosticOrders)
          ? admission.diagnosticOrders.flatMap((o: any) => (o?.status === 'CANCELLED' ? [] : (Array.isArray(o.items) ? o.items.map((it: any) => ({ ...it, category: o.category || it.category, doctor: o.doctor })) : [])))
          : [];

        const getInvName = (inv: any) => (typeof inv === 'string'
          ? inv
          : (inv?.testName || inv?.name || (inv?.bodyPart && inv.bodyPart !== 'N/A' ? inv.bodyPart : inv?.scanType) || inv?.service?.name || inv?.testMaster?.name || '')
        ).trim();

        const dbByKey = new Map<string, any[]>();
        const seenDbIds = new Set<string>();
        [...(liveAdmissionDiags || []), ...admissionDbOrders].forEach((inv: any) => {
          if (!inv || inv?.status === 'CANCELLED') return;
          if (inv.id) {
            const idStr = String(inv.id);
            if (seenDbIds.has(idStr)) return;
            seenDbIds.add(idStr);
          }
          const rawName = getInvName(inv);
          const cleanKey = normalizeDrugKey(rawName);
          if (!cleanKey) return;
          const arr = dbByKey.get(cleanKey) || [];
          arr.push(inv);
          dbByKey.set(cleanKey, arr);
        });

        const formSlotsByKey = new Map<string, any[]>();
        [...r6Inv, ...r7Inv, ...r7DailyInv, ...generalInv].forEach((inv: any) => {
          if (!inv) return;
          const rawName = getInvName(inv);
          const cleanKey = normalizeDrugKey(rawName);
          if (!cleanKey) return;
          const qty = typeof inv === 'object' ? Math.max(1, Number(inv.quantity || 1)) : 1;
          const arr = formSlotsByKey.get(cleanKey) || [];
          for (let q = 0; q < qty; q++) {
            arr.push(inv);
          }
          formSlotsByKey.set(cleanKey, arr);
        });

        const currentTests = Array.isArray(merged.tests) ? [...merged.tests] : [];
        let hasUpdatedExisting = false;
        const existingCountByKey = new Map<string, number>();
        const occurrenceIndexByKey = new Map<string, number>();
        currentTests.forEach((t: any, idx: number) => {
          const k = normalizeDrugKey(t.testName || t.name || '');
          if (k) {
            const occ = occurrenceIndexByKey.get(k) || 0;
            occurrenceIndexByKey.set(k, occ + 1);
            existingCountByKey.set(k, (existingCountByKey.get(k) || 0) + 1);
            const dbList = dbByKey.get(k) || [];
            const dbItem = dbList[occ] || dbList[0];
            if (dbItem) {
              const dbHasResult = Boolean(dbItem.result || dbItem.attachmentUrl || (dbItem.status && dbItem.status !== 'PENDING'));
              if (dbHasResult && (!t.result || t.status === 'PENDING' || (!t.attachmentUrl && dbItem.attachmentUrl))) {
                currentTests[idx] = {
                  ...t,
                  id: dbItem.id || t.id,
                  result: dbItem.result || t.result || '',
                  attachmentUrl: dbItem.attachmentUrl || t.attachmentUrl || null,
                  status: dbItem.status && dbItem.status !== 'PENDING' ? dbItem.status : t.status
                };
                hasUpdatedExisting = true;
              }
            }
          }
        });

        const missingTests: any[] = [];
        const allKeys = new Set<string>([...Array.from(formSlotsByKey.keys()), ...Array.from(dbByKey.keys())]);
        const defaultDoc = admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor';

        allKeys.forEach((cleanKey) => {
          const dbList = dbByKey.get(cleanKey) || [];
          const formList = formSlotsByKey.get(cleanKey) || [];
          const totalCount = Math.max(dbList.length, formList.length);
          const existingCount = existingCountByKey.get(cleanKey) || 0;

          for (let i = existingCount; i < totalCount; i++) {
            const dbItem = dbList[i];
            const formItem = formList[i] || formList[0];
            const src = dbItem || formItem;
            if (!src) continue;
            const rawName = getInvName(src);
            const dept = typeof src === 'object' ? (src.category || src.department || src.type || 'Laboratory') : 'Laboratory';
            const date = dbItem?.createdAt
              ? formatDate(dbItem.createdAt)
              : (src.date || src.dateStr || (src.createdAt ? formatDate(src.createdAt) : todayDateStr));
            missingTests.push({
              id: dbItem?.id || `inv-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
              date,
              testName: rawName,
              department: dept,
              result: dbItem?.result || '',
              attachmentUrl: dbItem?.attachmentUrl || null,
              normalRange: src.normalRange || src.range || '',
              status: dbItem?.status || src.status || 'PENDING',
              orderedBy: src.orderedBy || src.prescribedBy || defaultDoc
            });
          }
        });

        if (missingTests.length > 0 || hasUpdatedExisting) {
          merged.tests = [...currentTests, ...missingTests];
        }
      }

      loadedFormCodeRef.current = selectedFormCode;
      lastSavedSnapshotRef.current = JSON.stringify(merged);
      setFormData(merged);
      setCompletedBy(existing.completedBy || '');
    } else {
      const defaults = getInitialFormDefaults(selectedFormCode, admission);
      // For RH/006, auto-populate live DB prescriptions and investigations
      if (selectedFormCode === 'RH/006') {
        const dbMeds = liveAdmissionMeds.map(mapLiveMedForForm);
        const opMeds = collectOpPrescriptions(admission);
        const combinedMeds: any[] = [...dbMeds];
        const seenMedNames = new Set(dbMeds.map((m: any) => (m.name || '').toLowerCase().trim()).filter(Boolean));
        opMeds.forEach((m: any) => {
          const key = (m.name || '').toLowerCase().trim();
          if (key && !seenMedNames.has(key)) {
            seenMedNames.add(key);
            combinedMeds.push(m);
          }
        });
        if (combinedMeds.length > 0) {
          defaults.prescriptions = combinedMeds;
        }
        if (liveAdmissionDiags.length > 0) {
          defaults.investigations = liveAdmissionDiags;
        }
        const rh008Pain = savedFormsMap?.['RH/008']?.parsedData?.painScore ?? savedFormsMap?.['RH/008']?.parsedData?.overallPainScore;
        if (rh008Pain !== undefined && rh008Pain !== null && String(rh008Pain).trim() !== '' && String(rh008Pain).toLowerCase() !== 'null') {
          defaults.painScore = String(rh008Pain);
          if (defaults.vitals && typeof defaults.vitals === 'object') {
            defaults.vitals.pain = String(rh008Pain);
          }
        }
      }
      if (selectedFormCode === 'RH/009') {
        hydrateRh009Orders(defaults);
      }
      // For RH/007 (Pending Entry), auto-populate Today's Prescriptions from RH/006, live DB meds, or last OP meds
      if (selectedFormCode === 'RH/007') {
        const todayDateStr = formatDate(new Date());
        const r6Meds = Array.isArray(savedFormsMap['RH/006']?.parsedData?.prescriptions)
          ? savedFormsMap['RH/006'].parsedData.prescriptions
          : [];
        const activeLiveMeds = (Array.isArray(liveAdmissionMeds) ? liveAdmissionMeds : [])
          .filter((m: any) => String(m?.status || '').toUpperCase() !== 'STOPPED')
          .map((m: any) => ({
            id: m.id,
            name: m.medicineName || m.name,
            dose: m.dosage || m.dose || '',
            route: m.route || 'Oral',
            interval: m.frequency || m.interval || 'Every 8 Hours (Q8H)',
            duration: m.duration || '1 Day (Today)',
            instructions: m.instructions || '',
            prescribedBy: m.prescribedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor')
          }));
        const opMeds = (r6Meds.length === 0 && activeLiveMeds.length === 0) ? collectOpPrescriptions(admission) : [];
        const marMeds = savedFormsMap['RH/012']?.parsedData?.medications || [];
        const stoppedSet = new Set(
          marMeds
            .filter((m: any) => m.status === 'STOPPED' || m.stoppedReason)
            .map((m: any) => normalizeDrugKey(m.name || m.medicineName || ''))
            .filter(Boolean)
        );
        const seenAuto = new Set<string>();
        const autoPrescriptions: any[] = [];
        [...r6Meds, ...activeLiveMeds, ...opMeds].forEach((med: any) => {
          const k = normalizeDrugKey(med.name || med.medicineName || '');
          if (!k || seenAuto.has(k) || stoppedSet.has(k) || med.status === 'STOPPED' || med.stoppedReason) return;
          seenAuto.add(k);
          autoPrescriptions.push({
            ...med,
            id: med.id || `rx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            startDate: todayDateStr,
            dateStr: todayDateStr,
            isTodayOrder: true,
            autoPopulated: true
          });
        });
        if (autoPrescriptions.length > 0) {
          defaults.prescriptions = autoPrescriptions;
        }
      }
      // For RH/012 (Drug Chart), auto-prefill from doctor prescriptions so nurse sees them immediately
      if (selectedFormCode === 'RH/012') {
        const todayDateStr = formatDate(new Date());
        const r7Prescriptions = Array.isArray(savedFormsMap['RH/007']?.parsedData?.prescriptions)
          ? savedFormsMap['RH/007'].parsedData.prescriptions
          : [];
        const r7DailyToday = Array.isArray(savedFormsMap['RH/007']?.parsedData?.dailyRounds?.[todayDateStr]?.prescriptions)
          ? savedFormsMap['RH/007'].parsedData.dailyRounds[todayDateStr].prescriptions
          : [];
        const r7AllDailyMeds = Object.values(savedFormsMap['RH/007']?.parsedData?.dailyRounds || {})
          .flatMap((r: any) => (Array.isArray(r?.prescriptions) ? r.prescriptions : []));
        const r6Prescriptions = Array.isArray(savedFormsMap['RH/006']?.parsedData?.prescriptions)
          ? savedFormsMap['RH/006'].parsedData.prescriptions
          : [];
        const r9Prescriptions = Array.isArray(savedFormsMap['RH/009']?.parsedData?.prescriptions)
          ? savedFormsMap['RH/009'].parsedData.prescriptions
          : [];
        const docMeds = [...r7Prescriptions, ...r7DailyToday, ...r7AllDailyMeds, ...r6Prescriptions, ...r9Prescriptions];
        const sourceMeds = [...docMeds, ...liveAdmissionMeds];
        const seenNew = new Set<string>();
        const seenSosNew = new Set<string>();
        const seenIvNew = new Set<string>();
        const mappedList: any[] = [];
        const mappedSosList: any[] = [];
        const mappedIvList: any[] = [];
        const isSosOrStatFreq = (freq: string = '') => {
          const f = String(freq || '').trim().toUpperCase();
          return f === 'SOS' || f === 'STAT' || f === 'PRN' || /\b(SOS|STAT|PRN)\b/.test(f);
        };
        const isIvFluidItem = (m: any) =>
          Boolean(m?.isIvFluid) ||
          m?.duration === 'IV Fluid' ||
          String(m?.frequency || m?.interval || '').startsWith('IV_FLUID') ||
          String(m?.notes || m?.instruction || '').includes('[IV_FLUID]');
        sourceMeds.forEach((m: any, idx: number) => {
          const rawName = (m.name || m.medicineName || '').trim();
          const cleanKey = rawName.toLowerCase();
          const isStopped = m.status === 'STOPPED' || !!m.stoppedReason;
          const freqStr = m.interval || m.frequency || '';
          if (!cleanKey) return;

          if (isIvFluidItem(m) && !isStopped) {
            const rawNote = String(m.instruction || m.notes || '');
            const volMatch = rawNote.match(/Volume:\s*([^|]+)/i);
            const rateMatch = rawNote.match(/Rate:\s*([^|]+)/i);
            const addMatch = rawNote.match(/Additives:\s*([^|\[]+)/i);
            const totalVolume = volMatch ? volMatch[1].trim() : (m.dose || m.dosage || '500 ml');
            const rateMlHr = rateMatch ? rateMatch[1].trim() : (m.interval && m.interval !== 'IV_FLUID' ? m.interval : '75 ml/hr');
            const additives = addMatch ? addMatch[1].trim() : 'Nil';
            const k = `${cleanKey}|${totalVolume.toLowerCase()}`;
            if (!seenIvNew.has(k)) {
              seenIvNew.add(k);
              mappedIvList.push({
                id: m.id || `iv-order-${idx + 1}-${Date.now()}`,
                sourceMedId: m.id || undefined,
                date: m.startDate || m.dateStr || todayDateStr,
                time: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
                name: rawName,
                totalVolume,
                rateMlHr,
                additives,
                prescriberName: m.prescribedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor'),
                prescriberSign: 'Signed',
                orderReceivedBy: completedBy || 'Staff RN',
                stopDateTime: ''
              });
            }
            return;
          }

          if (isSosOrStatFreq(freqStr) && !isStopped) {
            if (!seenSosNew.has(cleanKey)) {
              seenSosNew.add(cleanKey);
              mappedSosList.push({
                id: m.id || `sos-order-${idx + 1}-${Date.now()}`,
                date: m.startDate || m.dateStr || todayDateStr,
                name: rawName.toUpperCase(),
                dose: m.dose || m.dosage || '',
                route: m.route || 'Oral',
                indication: m.indication || m.instructions || m.notes || '',
                timeToBeGiven: String(freqStr).toUpperCase().includes('STAT') ? 'STAT' : 'SOS',
                prescriberName: m.prescribedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor'),
                prescriberSign: 'Signed',
                administeredBy: '',
                givenTime: ''
              });
            }
            return;
          }

          if (!seenNew.has(cleanKey)) {
            seenNew.add(cleanKey);
            mappedList.push({
              id: m.id || `mar-order-${idx + 1}-${Date.now()}`,
              name: rawName,
              dose: m.dose || m.dosage || '',
              route: m.route || 'Oral',
              frequency: freqStr || 'Every 8 Hours (Q8H)',
              startDate: m.startDate || m.dateStr || todayDateStr,
              duration: (m.duration && m.duration !== '5 days' && m.duration !== '5 Days' && m.duration !== '5') ? m.duration : '1d',
              prescribedBy: m.prescribedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor'),
              status: isStopped ? 'STOPPED' : 'ACTIVE',
              stoppedDate: m.stoppedDate,
              stoppedReason: m.stoppedReason,
              stoppedBy: m.stoppedBy,
              replacementDrug: m.replacementDrug,
              administrations: Array.isArray(m.administrations) ? m.administrations : [],
              day1: '',
              day2: '',
              day3: '',
              nurseSign: ''
            });
          }
        });
        if (mappedList.length > 0) {
          defaults.medications = mappedList;
        }
        if (mappedSosList.length > 0) {
          defaults.sosMedications = mappedSosList;
        }
        if (mappedIvList.length > 0) {
          defaults.ivFluids = mappedIvList;
        }
      }

      // For RH/030 (Lab & Diagnostics Log), auto-prefill from doctor ordered investigations (preserving N separate rows for Nx / multiple orders)
      if (selectedFormCode === 'RH/030') {
        const todayDateStr = formatDate(new Date());
        const r6Inv = Array.isArray(savedFormsMap['RH/006']?.parsedData?.investigations)
          ? savedFormsMap['RH/006'].parsedData.investigations
          : [];
        const r7Inv = Array.isArray(savedFormsMap['RH/007']?.parsedData?.investigations)
          ? savedFormsMap['RH/007'].parsedData.investigations
          : [];
        const r7DailyInv = Object.values(savedFormsMap['RH/007']?.parsedData?.dailyRounds || {})
          .flatMap((r: any) => Array.isArray(r.investigations) ? r.investigations : []);
        const generalInv = [
          ...(Array.isArray(savedFormsMap['RH/000']?.parsedData?.investigations) ? savedFormsMap['RH/000'].parsedData.investigations : []),
          ...(Array.isArray(savedFormsMap['RH/005A']?.parsedData?.investigations) ? savedFormsMap['RH/005A'].parsedData.investigations : []),
          ...(Array.isArray(savedFormsMap['RH/005B']?.parsedData?.investigations) ? savedFormsMap['RH/005B'].parsedData.investigations : []),
        ];
        const admissionDbOrders = Array.isArray(admission?.diagnosticOrders)
          ? admission.diagnosticOrders.flatMap((o: any) => (o?.status === 'CANCELLED' ? [] : (Array.isArray(o.items) ? o.items.map((it: any) => ({ ...it, category: o.category || it.category, doctor: o.doctor })) : [])))
          : [];

        const getInvName = (inv: any) => (typeof inv === 'string'
          ? inv
          : (inv?.testName || inv?.name || (inv?.bodyPart && inv.bodyPart !== 'N/A' ? inv.bodyPart : inv?.scanType) || inv?.service?.name || inv?.testMaster?.name || '')
        ).trim();

        const dbByKey = new Map<string, any[]>();
        const seenDbIds = new Set<string>();
        [...(liveAdmissionDiags || []), ...admissionDbOrders].forEach((inv: any) => {
          if (!inv || inv?.status === 'CANCELLED') return;
          if (inv.id) {
            const idStr = String(inv.id);
            if (seenDbIds.has(idStr)) return;
            seenDbIds.add(idStr);
          }
          const rawName = getInvName(inv);
          const cleanKey = normalizeDrugKey(rawName);
          if (!cleanKey) return;
          const arr = dbByKey.get(cleanKey) || [];
          arr.push(inv);
          dbByKey.set(cleanKey, arr);
        });

        const formSlotsByKey = new Map<string, any[]>();
        [...r6Inv, ...r7Inv, ...r7DailyInv, ...generalInv].forEach((inv: any) => {
          if (!inv) return;
          const rawName = getInvName(inv);
          const cleanKey = normalizeDrugKey(rawName);
          if (!cleanKey) return;
          const qty = typeof inv === 'object' ? Math.max(1, Number(inv.quantity || 1)) : 1;
          const arr = formSlotsByKey.get(cleanKey) || [];
          for (let q = 0; q < qty; q++) {
            arr.push(inv);
          }
          formSlotsByKey.set(cleanKey, arr);
        });

        const initialTests: any[] = [];
        const allKeys = new Set<string>([...Array.from(formSlotsByKey.keys()), ...Array.from(dbByKey.keys())]);
        const defaultDoc = admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor';

        allKeys.forEach((cleanKey) => {
          const dbList = dbByKey.get(cleanKey) || [];
          const formList = formSlotsByKey.get(cleanKey) || [];
          const totalCount = Math.max(dbList.length, formList.length);

          for (let i = 0; i < totalCount; i++) {
            const dbItem = dbList[i];
            const formItem = formList[i] || formList[0];
            const src = dbItem || formItem;
            if (!src) continue;
            const rawName = getInvName(src);
            const dept = typeof src === 'object' ? (src.category || src.department || src.type || 'Laboratory') : 'Laboratory';
            const date = dbItem?.createdAt
              ? formatDate(dbItem.createdAt)
              : (src.date || src.dateStr || (src.createdAt ? formatDate(src.createdAt) : todayDateStr));
            initialTests.push({
              id: dbItem?.id || `inv-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
              date,
              testName: rawName,
              department: dept,
              result: dbItem?.result || '',
              normalRange: src.normalRange || src.range || '',
              status: dbItem?.status || src.status || 'PENDING',
              orderedBy: src.orderedBy || src.prescribedBy || defaultDoc
            });
          }
        });
        if (initialTests.length > 0) {
          defaults.tests = initialTests;
        }
      }

      loadedFormCodeRef.current = selectedFormCode;
      lastSavedSnapshotRef.current = JSON.stringify(defaults);
      setFormData(defaults);
      setCompletedBy(admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Duty Medical Officer');
    }
  }, [selectedFormCode, savedFormsMap, loading, admission, admissionId, liveAdmissionMeds, liveAdmissionDiags]);

  
  const handleClearForm = async () => {
    if (isReadOnly) return;
    setSavedFormsMap(prev => {
      const next = { ...prev };
      delete next[selectedFormCode];
      return next;
    });
    const blankDefaults = getInitialFormDefaults(selectedFormCode, admission);
    const clean: Record<string, any> = {};
    Object.keys(blankDefaults).forEach(k => {
      if (Array.isArray(blankDefaults[k])) clean[k] = [];
      else if (typeof blankDefaults[k] === 'boolean') clean[k] = false;
      else clean[k] = '';
    });
    clean.observations = [];
    clean.entries = [];
    clean.readings = [];
    clean.medications = [];
    clean.tests = [];
    clean.temp = '';
    clean.bp = '';
    clean.pulse = '';
    clean.rr = '';
    clean.spo2 = '';
    setFormData(clean);
    setCompletedBy('');

    try {
      if (admissionId && selectedFormCode) {
        await fetch(`/api/clinical/standard-forms?admissionId=${admissionId}&formCode=${encodeURIComponent(selectedFormCode)}`, {
          method: 'DELETE'
        });
      }
    } catch (e) {
      console.warn('Could not delete saved record from DB:', e);
    }

    toast.info('Form cleared to blank state');
  };


  // Active custom form definition (if selected form is a custom dynamic form)
  const selectedCustomForm = useMemo(() => {
    return customForms.find(cf => cf.code.toUpperCase() === selectedFormCode.toUpperCase());
  }, [customForms, selectedFormCode]);

  const currentFormDef = useMemo(() => {
    if (selectedCustomForm) {
      return {
        code: selectedCustomForm.code,
        title: selectedCustomForm.title,
        category: (selectedCustomForm.category as any) || 'INPATIENT_MONITORING',
        pageCount: selectedCustomForm.pageCount || 1,
        description: selectedCustomForm.description || '',
        bilingual: false
      };
    }
    return HOSPITAL_FORMS_REGISTRY.find(f => f.code === selectedFormCode) || HOSPITAL_FORMS_REGISTRY[0];
  }, [selectedFormCode, selectedCustomForm]);

  const activeClinicalStages = useMemo(() => {
    return CLINICAL_STAGES.map(stage => {
      const addedCodes = customForms
        .filter(cf => (cf.stage || 'STAGE_WARD_MONITORING') === stage.id)
        .map(cf => cf.code);
      return {
        ...stage,
        formCodes: Array.from(new Set([...stage.formCodes, ...addedCodes]))
      };
    });
  }, [customForms]);

  // Stage lookup for the current form
  const currentStage = useMemo(() => {
    return activeClinicalStages.find(s => s.formCodes.includes(selectedFormCode)) || activeClinicalStages[0];
  }, [selectedFormCode, activeClinicalStages]);

  // Ordered list of forms based on Clinical Stages
  const orderedFormsList = useMemo(() => {
    const registryMap = new Map<string, FormDefinition>();
    HOSPITAL_FORMS_REGISTRY.forEach(f => registryMap.set(f.code, f));
    customForms.forEach(cf => {
      registryMap.set(cf.code, {
        code: cf.code,
        title: cf.title,
        category: (cf.category as any) || 'INPATIENT_MONITORING',
        pageCount: cf.pageCount || 1,
        description: cf.description || '',
        bilingual: false
      });
    });

    const result: { stage: ClinicalStage; forms: FormDefinition[] }[] = [];

    activeClinicalStages.forEach(stage => {
      const formsForStage: FormDefinition[] = [];
      stage.formCodes.forEach(code => {
        const def = registryMap.get(code);
        if (def && !formsForStage.some(x => x.code === def.code)) {
          formsForStage.push(def);
        }
      });
      if (formsForStage.length > 0) {
        result.push({ stage, forms: formsForStage });
      }
    });

    return result;
  }, [customForms, activeClinicalStages]);

  // Filtered forms based on stage selection and search query
  const displayedForms = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();

    return orderedFormsList
      .filter(section => {
        if (selectedStageId !== 'ALL' && section.stage.id !== selectedStageId) return false;
        return true;
      })
      .map(section => {
        const matching = section.forms.filter(f => {
          if (!q) return true;
          return (
            f.code.toLowerCase().includes(q) ||
            f.title.toLowerCase().includes(q) ||
            (f.tamilTitle && f.tamilTitle.toLowerCase().includes(q)) ||
            f.description.toLowerCase().includes(q)
          );
        });
        return {
          ...section,
          forms: matching
        };


      })
      .filter(section => section.forms.length > 0);
  }, [orderedFormsList, selectedStageId, searchQuery]);

  // Overall completion metrics
  const totalCompletedCount = useMemo(() => {
    return Object.keys(savedFormsMap).length;
  }, [savedFormsMap]);

  const handleSaveForm = async () => {
    if (isReadOnly) return;
    setSaving(true);
    try {
      // Mandatory Validation for RH/008 (Nursing Initial Assessment): Inpatient Risk Assessments (Morse & Braden)
      if (selectedFormCode === 'RH/008') {
        const isMorseDone = Boolean(formData.morseAssessed);
        const isBradenDone = Boolean(formData.bradenAssessed);
        if (!isMorseDone || !isBradenDone) {
          const missing: string[] = [];
          if (!isMorseDone) missing.push('Morse Fall Risk Scale');
          if (!isBradenDone) missing.push('Braden Bedsore Risk Scale');
          toast.error(`Inpatient Risk Assessment Required: Please evaluate and complete ${missing.join(' and ')} before saving Nursing Initial Assessment!`, {
            duration: 6000
          });
          setSaving(false);
          const el = document.getElementById('inpatient-risk-assessment-section');
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
      }

      const payload = {
        formCode: selectedFormCode,
        formTitle: currentFormDef.title,
        admissionId,
        patientId: admission?.patientId || admission?.patient?.id,
        uhid: admission?.patient?.patientId || 'UHID',
        formData: selectedFormCode === 'RH/007' ? (() => {
          const tDate = formatDate(new Date());
          const rounds = { ...(formData.dailyRounds || {}) };
          const currentVitals = formData.vitals || rounds[tDate]?.vitals || null;
          const currentRoundTime = rounds[tDate]?.roundTime || (formData.roundDate === tDate ? formData.roundTime : '') || new Date().toTimeString().slice(0, 5);
          rounds[tDate] = {
            ...(rounds[tDate] || {}),
            dateStr: tDate,
            roundTime: currentRoundTime,
            vitals: currentVitals,
            subjectiveComplaints: formData.subjectiveComplaints || '',
            objectiveFindings: formData.objectiveFindings || '',
            assessment: formData.assessment || '',
            treatmentPlan: formData.treatmentPlan || formData.orders || '',
            orders: formData.orders || formData.treatmentPlan || '',
            prescriptions: Array.isArray(formData.prescriptions) ? formData.prescriptions : [],
            investigations: Array.isArray(formData.investigations) ? formData.investigations : [],
            doctorName: completedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : ''),
            isSaved: true
          };
          return {
            ...formData,
            roundDate: tDate,
            roundTime: currentRoundTime,
            vitals: currentVitals,
            dailyRounds: rounds
          };
        })() : (selectedFormCode === 'RH/006' ? (() => {
          const ctx = resolvePatientClinicalContext(admission);
          const bp = formData.bloodPressure !== undefined ? formData.bloodPressure : (formData.bp || admission?.vitals?.bloodPressure || admission?.patient?.opVisits?.[0]?.bloodPressure || '');
          const pulse = formData.pulse !== undefined ? formData.pulse : (formData.pulseRate || admission?.vitals?.pulse || admission?.vitals?.pulseRate || admission?.patient?.opVisits?.[0]?.pulseRate || '');
          const temp = formData.temperature !== undefined ? formData.temperature : (formData.temp || admission?.vitals?.temperature || admission?.patient?.opVisits?.[0]?.temperature || '');
          const spO2 = formData.spO2 !== undefined ? formData.spO2 : (formData.saturation || admission?.vitals?.spO2 || admission?.patient?.opVisits?.[0]?.saturation || '');
          const rr = formData.respiratoryRate !== undefined ? formData.respiratoryRate : (formData.rr || admission?.vitals?.respiratoryRate || admission?.patient?.opVisits?.[0]?.respiratoryRate || '');
          const pain = formData.painScore !== undefined ? formData.painScore : (formData.pain || '0');
          const trimmedDiet = (formData.diet || '').trim();
          const existingDietHistory = Array.isArray(formData.dietHistory) ? formData.dietHistory : [];
          const shouldAppendDiet =
            trimmedDiet.length > 0 &&
            (existingDietHistory.length === 0 || (existingDietHistory[0]?.diet || '').trim() !== trimmedDiet);
          const nextDietHistory = shouldAppendDiet
            ? [
                {
                  id: `diet-${Date.now()}`,
                  diet: trimmedDiet,
                  recordedAt: new Date().toISOString(),
                  recordedBy: completedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim() : 'Attending Doctor')
                },
                ...existingDietHistory
              ]
            : existingDietHistory;

          return {
            ...formData,
            dietHistory: nextDietHistory,
            bloodPressure: bp,
            bp,
            pulse,
            temperature: temp,
            temp,
            spO2,
            respiratoryRate: rr,
            rr,
            painScore: pain,
            vitals: { bp, pulse, temp, spO2, rr, pain },
            hasDM: formData.hasDM !== undefined ? !!formData.hasDM : ctx.comorbidities.hasDM,
            hasHTN: formData.hasHTN !== undefined ? !!formData.hasHTN : ctx.comorbidities.hasHTN,
            hasCAD: formData.hasCAD !== undefined ? !!formData.hasCAD : ctx.comorbidities.hasCAD,
            hasAsthma: formData.hasAsthma !== undefined ? !!formData.hasAsthma : ctx.comorbidities.hasAsthma,
            pastMedicalHistory: formData.pastMedicalHistory !== undefined ? formData.pastMedicalHistory : (ctx.pastMedicalHistoryDisplay || ''),
            pastSurgicalHistory: formData.pastSurgicalHistory !== undefined ? formData.pastSurgicalHistory : (ctx.pastSurgeriesDisplay || ''),
            provisionalDiagnosis: formData.provisionalDiagnosis !== undefined && formData.provisionalDiagnosis !== '' ? formData.provisionalDiagnosis : (admission?.diagnosis || ''),
            chiefComplaints: formData.chiefComplaints !== undefined && formData.chiefComplaints !== '' ? formData.chiefComplaints : (admission?.chiefComplaint || admission?.patient?.opVisits?.[0]?.complaint || admission?.notes || '')
          };
        })() : (selectedFormCode === 'RH/008' ? (() => {
          const mTotal = Number(formData.morseTotal ?? ((Number(formData.morseHistory) || 0) + (Number(formData.morseSecondary) || 0) + (Number(formData.morseAid) || 0) + (Number(formData.morseIV) || 0) + (Number(formData.morseGait) || 0) + (Number(formData.morseMental) || 0)));
          const mRisk = formData.morseRiskLevel || (mTotal >= 45 ? 'High Fall Risk' : mTotal >= 25 ? 'Moderate Fall Risk' : 'Low Fall Risk');
          const bTotal = Number(formData.bradenTotal ?? ((Number(formData.bradenSensory) || 4) + (Number(formData.bradenMoisture) || 4) + (Number(formData.bradenActivity) || 4) + (Number(formData.bradenMobility) || 4) + (Number(formData.bradenNutrition) || 3) + (Number(formData.bradenFriction) || 3)));
          const bRisk = formData.bradenRiskLevel || (bTotal <= 9 ? 'Very High Risk' : bTotal <= 12 ? 'High Risk' : bTotal <= 14 ? 'Moderate Risk' : bTotal <= 18 ? 'Mild Risk' : 'No Risk');

          const riskArr = [
            {
              assessmentType: 'MORSE_FALL',
              totalScore: mTotal,
              riskLevel: mRisk,
              details: {
                historyOfFalls: formData.morseHistory ?? 0,
                secondaryDiagnosis: formData.morseSecondary ?? 0,
                ambulatoryAid: formData.morseAid ?? 0,
                ivTherapy: formData.morseIV ?? 0,
                gait: formData.morseGait ?? 0,
                mentalStatus: formData.morseMental ?? 0
              },
              interventions: Array.isArray(formData.morseInterventions) ? formData.morseInterventions.join('; ') : (formData.morseInterventions || ''),
              assessedBy: formData.morseAssessor || formData.staffName || completedBy || 'Staff Nurse',
              assessedAt: formData.completedDate || new Date().toISOString()
            },
            {
              assessmentType: 'BRADEN_BEDSORE',
              totalScore: bTotal,
              riskLevel: bRisk,
              details: {
                sensoryPerception: formData.bradenSensory ?? 4,
                moisture: formData.bradenMoisture ?? 4,
                activity: formData.bradenActivity ?? 4,
                mobility: formData.bradenMobility ?? 4,
                nutrition: formData.bradenNutrition ?? 3,
                frictionAndShear: formData.bradenFriction ?? 3
              },
              interventions: Array.isArray(formData.bradenInterventions) ? formData.bradenInterventions.join('; ') : (formData.bradenInterventions || ''),
              assessedBy: formData.bradenAssessor || formData.staffName || completedBy || 'Staff Nurse',
              assessedAt: formData.completedDate || new Date().toISOString()
            }
          ];

          return {
            ...formData,
            morseTotal: mTotal,
            morseRiskLevel: mRisk,
            bradenTotal: bTotal,
            bradenRiskLevel: bRisk,
            clinicalRiskAssessments: riskArr
          };
        })() : formData)),
        status: 'COMPLETED',
        completedBy:
          completedBy ||
          formData.surgeonName ||
          formData.operatingSurgeon ||
          formData.doctorName ||
          formData.anaesthetistName ||
          formData.scrubNurseName ||
          (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim() : '') ||
          'Clinical Staff'
      };



      const res = await fetch('/api/clinical/standard-forms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        toast.success(`${selectedFormCode}: Saved to Patient Electronic Medical Record!`);
        const fd = payload.formData as Record<string, any>;
        if (admission && fd) {
          if (fd.provisionalDiagnosis) admission.diagnosis = fd.provisionalDiagnosis;
          if (fd.chiefComplaints) admission.chiefComplaint = fd.chiefComplaints;
          if (fd.plan) admission.notes = fd.plan;
          if (fd.bloodPressure || fd.pulse || fd.temperature || fd.spO2) {
            admission.vitals = {
              bloodPressure: fd.bloodPressure,
              pulse: fd.pulse,
              temperature: fd.temperature,
              spO2: fd.spO2,
              respiratoryRate: fd.respiratoryRate,
              painScore: fd.painScore
            };
          }
        }

        // Also sync initial vitals from RH/006 directly to admission observations table
        if (selectedFormCode === 'RH/006' && (fd.bloodPressure || fd.pulse || fd.temperature || fd.spO2)) {
          fetch(`/api/ip/admissions/${admissionId}/observations`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              observationDate: admission?.admissionDate || admission?.createdAt || new Date().toISOString(),
              temperature: fd.temperature || null,
              bloodPressure: fd.bloodPressure || null,
              pulse: fd.pulse || null,
              respiratoryRate: fd.respiratoryRate || null,
              spO2: fd.spO2 || null,
              painScore: fd.painScore ? parseInt(fd.painScore, 10) : null,
              notes: 'Initial Medical Assessment Baseline (RH/006)'
            })
          })
            .then(() => {
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('ip-observations-updated'));
              }
            })
            .catch(e => console.error('Error syncing RH006 vitals to observations:', e));
        }

        // Sync Morse & Braden risk assessments to backend clinical risk assessments table, and sync Pain Score to RH/006
        if (selectedFormCode === 'RH/008') {
          const nursePain = fd.painScore ?? fd.overallPainScore;
          if (nursePain !== undefined && nursePain !== null && String(nursePain).trim() !== '') {
            const painStr = String(nursePain);
            const existingR6 = savedFormsMap?.['RH/006']?.parsedData;
            if (existingR6 && typeof existingR6 === 'object') {
              const updatedR6 = {
                ...existingR6,
                painScore: painStr,
                vitals: { ...(existingR6.vitals || {}), pain: painStr }
              };
              setSavedFormsMap(prev => ({
                ...prev,
                'RH/006': { ...(prev['RH/006'] || {}), parsedData: updatedR6 }
              }));
              fetch('/api/clinical/standard-forms', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  admissionId,
                  formCode: 'RH/006',
                  formTitle: 'Inpatient Initial Medical Assessment',
                  formData: updatedR6,
                  completedBy: savedFormsMap?.['RH/006']?.completedBy || completedBy || 'Doctor'
                })
              }).catch(() => {});
            }
          }
          const mRec = Array.isArray(fd.clinicalRiskAssessments) ? fd.clinicalRiskAssessments.find((r: any) => r.assessmentType === 'MORSE_FALL') : null;
          const bRec = Array.isArray(fd.clinicalRiskAssessments) ? fd.clinicalRiskAssessments.find((r: any) => r.assessmentType === 'BRADEN_BEDSORE') : null;

          if (mRec) {
            fetch('/api/clinical/risk-assessments', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                admissionId,
                patientId: admission?.patientId || admission?.patient?.id,
                ...mRec
              })
            }).catch(e => console.error('Error auto-syncing Morse assessment:', e));
          }

          if (bRec) {
            fetch('/api/clinical/risk-assessments', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                admissionId,
                patientId: admission?.patientId || admission?.patient?.id,
                ...bRec
              })
            }).catch(e => console.error('Error auto-syncing Braden assessment:', e));
          }

          if (Array.isArray(fd.clinicalRiskAssessments)) {
            setClinicalRiskAssessments(fd.clinicalRiskAssessments);
          }
        }

        // Cross-sync investigations from RH/006, RH/007, or RH/009 into RH/030 (Lab & Diagnostics Log) automatically
        if ((selectedFormCode === 'RH/006' || selectedFormCode === 'RH/007' || selectedFormCode === 'RH/009') && Array.isArray(fd.investigations) && fd.investigations.length > 0) {
          const currentR30 = { ...(savedFormsMap['RH/030']?.parsedData || {}) };
          const currentTests = Array.isArray(currentR30.tests) ? [...currentR30.tests] : [];
          const existingCountByKey = new Map<string, number>();
          currentTests.forEach((t: any) => {
            const tk = normalizeDrugKey(t.testName || t.name || '');
            if (tk) existingCountByKey.set(tk, (existingCountByKey.get(tk) || 0) + 1);
          });
          const seenInFormByKey = new Map<string, number>();
          let hasNewTests = false;

          fd.investigations.forEach((inv: any, idx: number) => {
            const rawName = (typeof inv === 'string' ? inv : (inv.testName || inv.name || inv.service?.name || inv.testMaster?.name || '')).trim();
            const k = normalizeDrugKey(rawName);
            if (!k) return;
            const qty = typeof inv === 'object' ? Math.max(1, Number(inv.quantity || 1)) : 1;
            const prevFormCount = seenInFormByKey.get(k) || 0;
            const nextFormCount = prevFormCount + qty;
            seenInFormByKey.set(k, nextFormCount);

            const existingCount = existingCountByKey.get(k) || 0;
            const startOcc = Math.max(prevFormCount, existingCount);
            for (let occ = startOcc; occ < nextFormCount; occ++) {
              hasNewTests = true;
              existingCountByKey.set(k, (existingCountByKey.get(k) || 0) + 1);
              currentTests.push({
                id: `inv-${Date.now()}-${idx}-${occ}-${Math.random().toString(36).slice(2, 6)}`,
                date: inv.date || inv.dateStr || formatDate(new Date()),
                testName: rawName,
                department: typeof inv === 'object' ? (inv.category || inv.department || inv.type || 'Laboratory') : 'Laboratory',
                result: '',
                normalRange: inv.normalRange || inv.range || '',
                status: 'PENDING',
                orderedBy: completedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor')
              });
            }
          });

          if (hasNewTests) {
            const updatedR30Data = { ...currentR30, tests: currentTests };
            setSavedFormsMap(prev => ({
              ...prev,
              'RH/030': {
                ...(prev['RH/030'] || {}),
                formCode: 'RH/030',
                formTitle: 'Laboratory & Diagnostics Log',
                admissionId,
                updatedAt: new Date().toISOString(),
                parsedData: updatedR30Data
              }
            }));

            fetch('/api/clinical/standard-forms', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                formCode: 'RH/030',
                formTitle: 'Laboratory & Diagnostics Log',
                admissionId,
                patientId: admission?.patientId || admission?.patient?.id,
                uhid: admission?.patient?.patientId || 'UHID',
                formData: updatedR30Data,
                status: 'COMPLETED',
                completedBy: completedBy || 'Attending Doctor'
              })
            }).catch(e => console.error('Auto-sync RH030 failed:', e));
          }
        }
        // Immediately keep savedFormsMap fresh with saved data and current timestamp so UI never reverts
        lastSavedSnapshotRef.current = JSON.stringify(formData);
        setSavedFormsMap(prev => ({
          ...prev,
          [selectedFormCode]: {
            ...(prev[selectedFormCode] || {}),
            formCode: selectedFormCode,
            updatedAt: new Date().toISOString(),
            parsedData: payload.formData
          }
        }));
        fetchSavedForms();
      } else {
        toast.error('Failed to save form');
      }
    } catch (err: any) {
      console.error(err);
      toast.error('Network error saving form: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  // Keep latest state ref synced for tab-switch & unmount flushes
  latestAutoSaveStateRef.current = {
    selectedFormCode,
    formData,
    completedBy,
    admissionId,
    admission,
    customForms
  };

  // Compulsory debounced auto-save (1s after last edit)
  useEffect(() => {
    if (loadedFormCodeRef.current !== selectedFormCode) return;
    if (!formData || Object.keys(formData).length === 0) return;
    if (JSON.stringify(formData) === lastSavedSnapshotRef.current) return;

    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      flushAutoSave(selectedFormCode, formData);
    }, 1000);

    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
    };
  }, [formData, selectedFormCode, flushAutoSave]);

  // Flush any pending unsaved edits when leaving the workspace or closing tab
  useEffect(() => {
    const handlePageHide = () => {
      const { selectedFormCode: code, formData: fd } = latestAutoSaveStateRef.current;
      flushAutoSave(code, fd, true);
    };
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      const { selectedFormCode: code, formData: fd } = latestAutoSaveStateRef.current;
      flushAutoSave(code, fd, true);
    };
  }, [flushAutoSave]);

  // Keyboard shortcut for quick & fast entry: Ctrl+S / Cmd+S saves the form immediately
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveForm();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedFormCode, formData, completedBy, admissionId]);

  const buildPatientContext = (): FormPatientContext => {
    const docName = completedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim() : 'Dr. In-Charge');
    return {
      patientName: `${admission?.patient?.firstName || ''} ${admission?.patient?.lastName || ''}`.trim() || 'Patient',
      age: admission?.patient?.age,
      gender: admission?.patient?.gender,
      uhid: admission?.patient?.patientId,
      ipNo: admission?.admissionNumber || admission?.id,
      wardRoom: `${admission?.ward?.wardName || 'Ward'} / Room ${admission?.roomNumber || ''} Bed ${admission?.bedNumber || ''}`,
      consultantName: docName,
      doctorName: docName,
      date: new Date().toLocaleDateString('en-GB'),
      admissionDate: admission?.admissionDate,
      phone: admission?.patient?.phone || '',
      address: admission?.patient?.address || '',
      diagnosis: formData.provisionalDiagnosis || admission?.diagnosis || '',
      chiefComplaint: formData.chiefComplaints || admission?.chiefComplaint || admission?.patient?.opVisits?.[0]?.complaint || admission?.notes || '',
      bloodPressure: formData.bloodPressure || formData.bp || admission?.vitals?.bloodPressure || '',
      pulse: formData.pulse || formData.pulseRate || admission?.vitals?.pulse || admission?.vitals?.pulseRate || '',
      temperature: formData.temperature || formData.temp || admission?.vitals?.temperature || admission?.vitals?.temp || '',
      spO2: formData.spO2 || formData.saturation || admission?.vitals?.spO2 || '',
      respiratoryRate: formData.respiratoryRate || formData.rr || admission?.vitals?.respiratoryRate || admission?.vitals?.rr || '',
      painScore: formData.painScore !== undefined ? formData.painScore : (admission?.vitals?.painScore || '0')
    };
  };

  const getMergedFormData = () => {
    const clinicalContext = resolvePatientClinicalContext(admission);
    const liveMedMap = new Map<string, any[]>();
    (Array.isArray(liveAdmissionMeds) ? liveAdmissionMeds : []).forEach((it: any) => {
      if ((it?.status || '').toUpperCase() === 'STOPPED') return;
      const rawName = it?.medicineName || it?.name || '';
      const key = normalizeDrugKey(rawName);
      if (key) {
        const arr = liveMedMap.get(key) || [];
        arr.push(it);
        liveMedMap.set(key, arr);
      }
    });
    const basePrescriptions = Array.isArray(formData.prescriptions) ? formData.prescriptions : [];
    const enrichedPrescriptions = basePrescriptions.map((m: any) => {
      const rawName = m?.name || m?.medicineName || '';
      const key = normalizeDrugKey(rawName);
      const matches = [...(key ? (liveMedMap.get(key) || []) : [])].sort(
        (a: any, b: any) => new Date(a?.createdAt || 0).getTime() - new Date(b?.createdAt || 0).getTime()
      );
      const localQty = Number(m?.quantity || 1);
      const qty = Math.max(localQty, matches.length);
      const formatDt = (raw: any) =>
        raw
          ? new Date(raw).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })
          : null;
      const orderHistory = Array.from({ length: qty }, (_, i) => {
        const dbIt = matches[i];
        const histIt = Array.isArray(m?.orderHistory) ? m.orderHistory[i] : null;
        return {
          time: formatDt(dbIt?.createdAt) || histIt?.time || (Array.isArray(m?.orderTimes) && m.orderTimes[i]) || m?.dateStr || '',
          freq: dbIt?.frequency || histIt?.freq || m?.interval || m?.frequency || '-'
        };
      });
      return { ...m, quantity: qty, orderHistory };
    });

    const liveDiagMap = new Map<string, any[]>();
    (Array.isArray(liveAdmissionDiags) ? liveAdmissionDiags : []).forEach((it: any) => {
      if (it?.status === 'CANCELLED') return;
      const rawName = (it?.bodyPart && it.bodyPart !== 'N/A' ? it.bodyPart : it?.scanType) || it?.testName || it?.name || '';
      const key = normalizeDrugKey(rawName);
      if (key) {
        const arr = liveDiagMap.get(key) || [];
        arr.push(it);
        liveDiagMap.set(key, arr);
      }
    });
    const baseInvestigations = Array.isArray(formData.investigations) ? formData.investigations : [];
    const enrichedInvestigations = baseInvestigations.map((inv: any) => {
      const rawName = typeof inv === 'string' ? inv : (inv?.testName || inv?.name || inv?.service?.name || inv?.testMaster?.name || '');
      const key = normalizeDrugKey(rawName);
      const matches = key ? (liveDiagMap.get(key) || []) : [];
      const localQty = typeof inv === 'object' ? Number(inv?.quantity || 1) : 1;
      const qty = Math.max(localQty, matches.length);
      const orderTimes = matches
        .map((m: any) =>
          m?.createdAt
            ? new Date(m.createdAt).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })
            : (m?.dateStr || '')
        )
        .filter(Boolean);
      return typeof inv === 'string'
        ? { name: inv, category: 'Laboratory', quantity: qty, orderTimes }
        : { ...inv, quantity: qty, orderTimes };
    });

    return {
      chiefComplaints: formData.chiefComplaints !== undefined && formData.chiefComplaints !== ''
        ? formData.chiefComplaints
        : (admission?.chiefComplaint || admission?.patient?.opVisits?.[0]?.complaint || admission?.notes || ''),
      pastMedicalHistory: formData.pastMedicalHistory !== undefined && formData.pastMedicalHistory !== ''
        ? formData.pastMedicalHistory
        : (clinicalContext.pastMedicalHistoryDisplay || 'None / Nil'),
      pastSurgicalHistory: formData.pastSurgicalHistory !== undefined && formData.pastSurgicalHistory !== ''
        ? formData.pastSurgicalHistory
        : (clinicalContext.pastSurgeriesDisplay || 'None / Nil Past Surgeries'),
      bloodPressure: formData.bloodPressure || formData.bp || admission?.vitals?.bloodPressure || admission?.patient?.opVisits?.[0]?.bloodPressure || '',
      pulse: formData.pulse || formData.pulseRate || admission?.vitals?.pulse || admission?.vitals?.pulseRate || admission?.patient?.opVisits?.[0]?.pulseRate || '',
      temperature: formData.temperature || formData.temp || admission?.vitals?.temperature || admission?.vitals?.temp || admission?.patient?.opVisits?.[0]?.temperature || '',
      spO2: formData.spO2 || formData.saturation || admission?.vitals?.spO2 || admission?.patient?.opVisits?.[0]?.saturation || '',
      respiratoryRate: formData.respiratoryRate || formData.rr || admission?.vitals?.respiratoryRate || admission?.vitals?.rr || admission?.patient?.opVisits?.[0]?.respiratoryRate || '',
      painScore: formData.painScore !== undefined ? formData.painScore : (admission?.vitals?.painScore || '0'),
      cvs: formData.cvs || 'S1, S2 heard, no murmurs',
      rs: formData.rs || 'Bilateral vesicular breath sounds',
      pa: formData.pa || formData.abdomen || 'Soft, non-tender, no organomegaly',
      provisionalDiagnosis: formData.provisionalDiagnosis !== undefined && formData.provisionalDiagnosis !== ''
        ? formData.provisionalDiagnosis
        : (admission?.diagnosis || ''),
      plan: formData.plan || '',
      clinicalRiskAssessments: (() => {
        const liveRisk: any[] = [];
        if (formData.morseAssessed || formData.morseTotal !== undefined || formData.morseHistory !== undefined) {
          const mTotal = Number(formData.morseTotal ?? ((Number(formData.morseHistory) || 0) + (Number(formData.morseSecondary) || 0) + (Number(formData.morseAid) || 0) + (Number(formData.morseIV) || 0) + (Number(formData.morseGait) || 0) + (Number(formData.morseMental) || 0)));
          const mRisk = formData.morseRiskLevel || (mTotal >= 45 ? 'High Fall Risk' : mTotal >= 25 ? 'Moderate Fall Risk' : 'Low Fall Risk');
          liveRisk.push({
            assessmentType: 'MORSE_FALL',
            totalScore: mTotal,
            riskLevel: mRisk,
            details: {
              historyOfFalls: formData.morseHistory ?? 0,
              secondaryDiagnosis: formData.morseSecondary ?? 0,
              ambulatoryAid: formData.morseAid ?? 0,
              ivTherapy: formData.morseIV ?? 0,
              gait: formData.morseGait ?? 0,
              mentalStatus: formData.morseMental ?? 0
            },
            interventions: Array.isArray(formData.morseInterventions) ? formData.morseInterventions.join('; ') : (formData.morseInterventions || ''),
            assessedBy: formData.morseAssessor || formData.staffName || completedBy || 'Staff Nurse',
            assessedAt: formData.completedDate || new Date().toISOString()
          });
        }
        if (formData.bradenAssessed || formData.bradenTotal !== undefined || formData.bradenSensory !== undefined) {
          const bTotal = Number(formData.bradenTotal ?? ((Number(formData.bradenSensory) || 4) + (Number(formData.bradenMoisture) || 4) + (Number(formData.bradenActivity) || 4) + (Number(formData.bradenMobility) || 4) + (Number(formData.bradenNutrition) || 3) + (Number(formData.bradenFriction) || 3)));
          const bRisk = formData.bradenRiskLevel || (bTotal <= 9 ? 'Very High Risk' : bTotal <= 12 ? 'High Risk' : bTotal <= 14 ? 'Moderate Risk' : bTotal <= 18 ? 'Mild Risk' : 'No Risk');
          liveRisk.push({
            assessmentType: 'BRADEN_BEDSORE',
            totalScore: bTotal,
            riskLevel: bRisk,
            details: {
              sensoryPerception: formData.bradenSensory ?? 4,
              moisture: formData.bradenMoisture ?? 4,
              activity: formData.bradenActivity ?? 4,
              mobility: formData.bradenMobility ?? 4,
              nutrition: formData.bradenNutrition ?? 3,
              frictionAndShear: formData.bradenFriction ?? 3
            },
            interventions: Array.isArray(formData.bradenInterventions) ? formData.bradenInterventions.join('; ') : (formData.bradenInterventions || ''),
            assessedBy: formData.bradenAssessor || formData.staffName || completedBy || 'Staff Nurse',
            assessedAt: formData.completedDate || new Date().toISOString()
          });
        }
        if (liveRisk.length > 0) return liveRisk;
        return clinicalRiskAssessments.length > 0 ? clinicalRiskAssessments : (formData.clinicalRiskAssessments || []);
      })(),
      ...formData,
      investigations: enrichedInvestigations,
      prescriptions: enrichedPrescriptions,
      completedBy
    };
  };

  const handlePrintReplica = () => {
    try {
      const mergedData = getMergedFormData();
      if (selectedCustomForm) {
        const html = generateDynamicFormA4Html({
          formDef: selectedCustomForm,
          context: buildPatientContext(),
          hospitalConfig: hospitalBranding,
          customData: mergedData
        });
        const printWin = window.open('', '_blank', 'width=900,height=950');
        if (printWin) {
          printWin.document.open();
          printWin.document.write(html);
          printWin.document.close();
          printWin.focus();
          setTimeout(() => { printWin.print(); }, 350);
        }
        toast.success(`Printing official replica: ${selectedFormCode}`);
        return;
      }

      printStandardHospitalForm({
        formCode: selectedFormCode,
        context: buildPatientContext(),
        hospitalConfig: hospitalBranding,
        customData: mergedData
      });
      toast.success(`Printing official replica: ${selectedFormCode}`);
    } catch (err: any) {
      toast.error('Print trigger failed: ' + err.message);
    }
  };

  const isFormSaved = !!savedFormsMap[selectedFormCode];
  const savedMeta = savedFormsMap[selectedFormCode];

  // Dual view mode: 'entry' (interactive form fields) or 'preview' (live A4 printable replica)
  const [activeViewMode, setActiveViewMode] = useState<'entry' | 'preview'>('entry');
  const [previewLanguage, setPreviewLanguage] = useState<'EN' | 'TA' | 'BILINGUAL'>('EN');

  // Real-time A4 document preview HTML
  const previewHtml = useMemo(() => {
    try {
      const mergedData = getMergedFormData();
      if (selectedCustomForm) {
        return generateDynamicFormA4Html({
          formDef: selectedCustomForm,
          context: buildPatientContext(),
          hospitalConfig: hospitalBranding,
          customData: mergedData
        });
      }
      return generateStandardHospitalFormHtml({
        formCode: selectedFormCode,
        context: buildPatientContext(),
        hospitalConfig: hospitalBranding,
        language: previewLanguage,
        customData: mergedData
      });
    } catch (err: any) {
      return `<!DOCTYPE html><html><body style="font-family:sans-serif;padding:30px;color:#dc2626;"><h3>Preview Generation Error</h3><p>${err?.message || 'Could not render template.'}</p></body></html>`;
    }
  }, [selectedFormCode, formData, completedBy, hospitalBranding, previewLanguage, admission, selectedCustomForm, clinicalRiskAssessments, liveAdmissionDiags, liveAdmissionMeds]);

  return (
    <div className={`${hideSidebar ? 'bg-white' : 'bg-slate-50 border border-slate-300 rounded-lg shadow-sm'} flex-1 flex flex-col font-sans h-full overflow-hidden`}>
      {/* Autocomplete datalist for active Doctors */}
      <datalist id="active-doctors-list">
        {admission?.doctor && (
          <option value={`Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim()} label="★ Admitting Doctor" />
        )}
        {doctors.map(d => {
          const dFull = `Dr. ${d.firstName} ${d.lastName || ''}`.trim();
          return <option key={`doc-${d.id}`} value={dFull} label={d.specialization ? `${dFull} (${d.specialization})` : dFull} />;
        })}
        <option value="Duty Medical Officer (RMO)" />
        <option value="Casualty Medical Officer (CMO)" />
        <option value="Consultant Physician" />
        <option value="Consultant Surgeon" />
      </datalist>

      {/* Autocomplete datalist for Nurses exclusively */}
      <datalist id="active-nurses-list">
        {nurses.map(n => {
          const nurseFull = `${n.firstName} ${n.lastName || ''}`.trim();
          return <option key={n.id} value={nurseFull} label={`${nurseFull} (Staff Nurse)`} />;
        })}
        <option value="Staff Nurse / Duty Nurse" />
        <option value="ICU Staff Nurse" />
        <option value="OT Scrub Nurse" />
        <option value="PACU Recovery Nurse" />
      </datalist>

      {/* Autocomplete datalist for Anaesthetists */}
      <datalist id="active-anaesthetists-list">
        {anaesthetists.map(a => {
          const aFull = `Dr. ${a.firstName} ${a.lastName || ''}`.trim();
          return <option key={`anes-${a.id}`} value={aFull} label={`${aFull} (Anaesthesiologist)`} />;
        })}
        {doctors.map(d => {
          const dFull = `Dr. ${d.firstName} ${d.lastName || ''}`.trim();
          return <option key={`anes-doc-${d.id}`} value={dFull} label={d.specialization ? `${dFull} (${d.specialization})` : dFull} />;
        })}
        <option value="Dr. Duty Anaesthesiologist" />
        <option value="Dr. On-Call Anaesthetist" />
      </datalist>

      {/* Autocomplete datalist for MRD Auditors & Hospital Record Officers */}
      <datalist id="active-auditors-list">
        {employees.map(e => {
          const full = `${e.firstName} ${e.lastName || ''}`.trim();
          return <option key={`aud-${e.id}`} value={full} label={`${full} (${e.employeeType})`} />;
        })}
        <option value="MRD Medical Record Officer" />
        <option value="Senior Medical Record Auditor" />
        <option value="NABH Quality Audit Officer" />
        <option value="Medical Superintendent" />
      </datalist>

      {/* Common Frequency Presets */}
      <datalist id="frequency-presets-list">
        <option value="OD (Once Daily)" />
        <option value="BD (Twice Daily - 1-0-1)" />
        <option value="TID (Thrice Daily - 1-1-1)" />
        <option value="QID (Four Times Daily - 1-1-1-1)" />
        <option value="STAT (Immediately)" />
        <option value="SOS / PRN (As Needed)" />
        <option value="HS (At Bedtime)" />
        <option value="Q4H (Every 4 Hours)" />
        <option value="Q6H (Every 6 Hours)" />
        <option value="Q8H (Every 8 Hours)" />
      </datalist>

      {/* Autocomplete datalist for both Doctors & Nurses (deduplicated) */}
      <datalist id="active-clinical-staff-list">
        {allClinicalStaff.map((s, idx) => (
          <option key={`cs-${idx}`} value={s.name} label={`${s.name} (${s.role})`} />
        ))}
      </datalist>
      {/* ── Top Clinical Header Bar (Only visible in Master Standard Forms view) ────────────────── */}
      {!hideSidebar && (
        <div className="bg-white border-b border-slate-200 px-4 py-2 flex items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center text-white shadow-xs">
              <ClipboardCheck size={16} />
            </div>
            <h2 className="text-sm font-semibold text-slate-900 tracking-tight">
              NABH Hospital Standard Clinical Forms
            </h2>
          </div>

          {/* Action Controls & Completion Meter */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded text-xs font-medium text-slate-700">
              <CheckCircle2 size={13} className="text-emerald-600" />
              <span>{totalCompletedCount} Form{totalCompletedCount !== 1 ? 's' : ''} Documented</span>
            </div>
          </div>
        </div>
      )}

      {/* ── Main Two-Column Fixed-Height Clinical Workspace ──────────────── */}
      <div className={`grid grid-cols-1 ${hideSidebar ? 'lg:grid-cols-1' : 'lg:grid-cols-12'} flex-1 h-full min-h-0 bg-white overflow-hidden`}>
        {/* ── LEFT COLUMN: Compact Fast Form Selector (4 Cols) ───────────── */}
        {!hideSidebar && (
          <div className="lg:col-span-4 border-r border-slate-200 bg-slate-50 flex flex-col h-full overflow-hidden">
          {/* Search Box & Stage Selector */}
          <div className="p-3 bg-white border-b border-slate-200 shrink-0 space-y-2.5">
            {/* Search Input with Clear Button */}
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 text-slate-400" size={14} />
              <input
                type="text"
                placeholder="Search form code, title or keyword..."
                className="w-full pl-8 pr-7 py-1.5 border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-600 focus:border-teal-600 bg-slate-50 placeholder:text-slate-400"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-2 text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer"
                  title="Clear search"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Stage Quick Dropdown Selector */}
            <div className="flex items-center gap-1.5">
              <label className="text-[10px] font-bold text-slate-500 uppercase shrink-0">
                Care Stage:
              </label>
              <select
                value={selectedStageId}
                onChange={e => setSelectedStageId(e.target.value)}
                aria-label="Filter forms by clinical stage"
                className="w-full text-xs font-semibold py-1 px-2 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-600 focus:border-teal-600 cursor-pointer"
              >
                <option value="ALL">All Clinical Stages (All Forms)</option>
                {activeClinicalStages.map(s => {
                  const count = s.formCodes.length;
                  const savedCount = s.formCodes.filter(c => !!savedFormsMap[c]).length;
                  return (
                    <option key={s.id} value={s.id}>
                      {s.label} ({savedCount}/{count} Saved)
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          {/* Compact Forms List with Internal Scrollbar */}
          <div className="overflow-y-auto flex-1 p-2 space-y-2 divide-y divide-slate-100">
            {displayedForms.map(section => {
              const StageIcon = section.stage.icon;
              return (
                <div key={section.stage.id} className="pt-2 first:pt-0 space-y-1">
                  {/* Compact Stage Header */}
                  <div className="px-2 py-1 flex items-center justify-between text-[11px] font-bold text-slate-600 bg-slate-100/80 rounded">
                    <div className="flex items-center gap-1.5 truncate">
                      <StageIcon size={12} className={section.stage.color} />
                      <span className="truncate">{section.stage.label}</span>
                    </div>
                    <span className="text-[10px] text-slate-500 font-mono font-bold shrink-0">
                      {section.forms.length}
                    </span>
                  </div>

                  {/* Compact Form Rows (~38px height) */}
                  <div className="space-y-1">
                    {section.forms.map(form => {
                      const isSelected = form.code === selectedFormCode;
                      const isSaved = !!savedFormsMap[form.code];

                      return (
                        <button
                          key={form.code}
                          type="button"
                          onClick={() => {
                            switchFormCode(form.code);
                          }}
                          className={`w-full text-left px-2.5 py-1.5 rounded-md transition-colors flex items-center justify-between gap-2 cursor-pointer border ${
                            isSelected
                              ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                              : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <div className="min-w-0 flex-1 flex items-center gap-1.5">
                            <span className={`text-[10px] font-mono font-medium px-1.5 py-0.5 rounded shrink-0 ${
                              isSelected
                                ? 'bg-slate-800 text-slate-200 border border-slate-700'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}>
                              {form.code}
                            </span>
                            <span className={`text-xs font-medium truncate ${isSelected ? 'text-white' : 'text-slate-800'}`} title={form.title}>
                              {form.title}
                            </span>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {isSaved ? (
                              <span className={`text-[9px] font-medium px-1.5 py-0.5 rounded flex items-center gap-0.5 ${
                                isSelected ? 'bg-emerald-600 text-white' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              }`}>
                                ✓ Saved
                              </span>
                            ) : (
                              <span className={`text-[9px] font-medium px-1.5 py-0.5 rounded ${
                                isSelected ? 'text-slate-300' : 'text-slate-400'
                              }`}>
                                Pending
                              </span>
                            )}
                            <ChevronRight
                              size={13}
                              className={`shrink-0 transition-transform ${isSelected ? 'text-white translate-x-0.5' : 'text-slate-300'}`}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        )}

        {/* ── RIGHT COLUMN: Dual-Mode Medical Workspace ───────────── */}
        <div className={`${hideSidebar ? 'lg:col-span-1' : 'lg:col-span-8'} bg-white flex flex-col h-full min-h-0 overflow-hidden`}>
          {/* Active Form Header Strip (Solid pinned at top of workspace) */}
          <div className="px-4 py-2 bg-white border-b border-slate-200 flex items-center justify-between flex-wrap gap-2 shrink-0 z-10 shadow-2xs">
            <div className="min-w-0 flex items-center gap-2 flex-wrap">
              {!hideSidebar && (
                <>
                  <span className="text-xs font-mono font-semibold text-slate-700 shrink-0">
                    {currentFormDef.code}
                  </span>
                  <span className="text-slate-300">|</span>
                  <span className="text-xs font-semibold text-slate-900 truncate">
                    {currentFormDef.title}
                  </span>
                </>
              )}
              {isFormSaved ? (
                <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1 shrink-0">
                  <CheckCircle2 size={12} className="text-emerald-600" />
                  <span>Saved ({new Date(savedMeta.updatedAt).toLocaleDateString('en-GB')})</span>
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 flex items-center gap-1 shrink-0">
                  <Clock size={11} className="text-slate-500" />
                  <span>Pending Entry</span>
                </span>
              )}

              {/* Attending Doctor / Staff Selector (hidden on Doctor Workspace, Nurse Initial Assessment, Drug Chart, Hourly Vitals & Nurses Notes) */}
              {!['RH/006', 'RH/007', 'RH/008', 'RH/009', 'RH/010', 'RH/012'].includes(selectedFormCode) && (
              <div className="flex items-center gap-1.5 flex-wrap ml-1 pl-2 border-l border-slate-300">
                <span className="font-bold text-slate-700 uppercase text-[10px] whitespace-nowrap">
                  Attending Doctor / Staff:
                </span>

                {/* Minimal Doctor Text Selector */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setStaffDropdown(staffDropdown === 'DOCTOR' ? null : 'DOCTOR')}
                    className={`text-xs font-semibold py-0.5 px-1 cursor-pointer transition flex items-center gap-0.5 hover:underline ${
                      staffDropdown === 'DOCTOR'
                        ? 'text-blue-800 underline font-bold'
                        : 'text-blue-700 hover:text-blue-900'
                    }`}
                    title="Click to select a Doctor"
                  >
                    <span>Doctor</span>
                    <ChevronDown size={11} className={staffDropdown === 'DOCTOR' ? 'rotate-180 transition-transform text-blue-800' : 'transition-transform text-blue-500'} />
                  </button>

                  {staffDropdown === 'DOCTOR' && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setStaffDropdown(null)} />
                      <div className="absolute top-full left-0 mt-1 w-64 bg-white border border-slate-300 rounded shadow-lg z-50 py-1 text-xs max-h-60 overflow-y-auto">
                        <div className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase border-b border-slate-100">
                          Select Attending Doctor
                        </div>
                        {admission?.doctor && (
                          <button
                            type="button"
                            onClick={() => {
                              setCompletedBy(`Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim());
                              setStaffDropdown(null);
                            }}
                            className="w-full text-left px-3 py-1.5 hover:bg-blue-50 text-blue-700 font-bold flex items-center justify-between cursor-pointer border-b border-slate-100"
                          >
                            <span>Dr. {admission.doctor.firstName} {admission.doctor.lastName || ''}</span>
                            <span className="text-[10px] text-blue-600 bg-blue-100 px-1.5 py-0.5 rounded font-bold">Admitting</span>
                          </button>
                        )}
                        {doctors.map(d => {
                          const dName = `Dr. ${d.firstName} ${d.lastName || ''}`.trim();
                          return (
                            <button
                              key={d.id}
                              type="button"
                              onClick={() => {
                                setCompletedBy(dName);
                                setStaffDropdown(null);
                              }}
                              className="w-full text-left px-3 py-1.5 hover:bg-slate-100 text-slate-800 font-medium cursor-pointer"
                            >
                              {dName} {d.specialization && <span className="text-slate-500 text-[11px]">({d.specialization})</span>}
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => {
                            setCompletedBy('Duty Medical Officer (RMO)');
                            setStaffDropdown(null);
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-slate-100 text-slate-700 italic border-t border-slate-100 cursor-pointer"
                        >
                          Duty Medical Officer (RMO)
                        </button>
                      </div>
                    </>
                  )}
                </div>

                <span className="text-slate-300">/</span>

                {/* Minimal Nurse Text Selector */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setStaffDropdown(staffDropdown === 'NURSE' ? null : 'NURSE')}
                    className={`text-xs font-semibold py-0.5 px-1 cursor-pointer transition flex items-center gap-0.5 hover:underline ${
                      staffDropdown === 'NURSE'
                        ? 'text-teal-800 underline font-bold'
                        : 'text-teal-700 hover:text-teal-900'
                    }`}
                    title="Click to select a Staff Nurse"
                  >
                    <span>Nurse</span>
                    <ChevronDown size={11} className={staffDropdown === 'NURSE' ? 'rotate-180 transition-transform text-teal-800' : 'transition-transform text-teal-500'} />
                  </button>

                  {staffDropdown === 'NURSE' && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setStaffDropdown(null)} />
                      <div className="absolute top-full left-0 mt-1 w-60 bg-white border border-slate-300 rounded shadow-lg z-50 py-1 text-xs max-h-60 overflow-y-auto">
                        <div className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase border-b border-slate-100">
                          Select Staff Nurse
                        </div>
                        {nurses.map(n => {
                          const nName = `${n.firstName} ${n.lastName || ''}`.trim();
                          return (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => {
                                setCompletedBy(`${nName} (Staff Nurse)`);
                                if (selectedFormCode === 'RH/012') {
                                  setFormData(prev => ({ ...prev, dutyNurse: `Sr. ${nName} (RN)` }));
                                }
                                setStaffDropdown(null);
                              }}
                              className="w-full text-left px-3 py-1.5 hover:bg-teal-50 text-slate-800 font-medium flex items-center justify-between cursor-pointer"
                            >
                              <span>{nName}</span>
                              <span className="text-[10px] text-teal-600 bg-teal-50 px-1 rounded">Nurse</span>
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => {
                            setCompletedBy('Staff Nurse / Duty Nurse');
                            if (selectedFormCode === 'RH/012') {
                              setFormData(prev => ({ ...prev, dutyNurse: 'Staff Nurse (RN)' }));
                            }
                            setStaffDropdown(null);
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-slate-100 text-slate-700 italic border-t border-slate-100 cursor-pointer"
                        >
                          Staff Nurse / Duty Nurse
                        </button>
                      </div>
                    </>
                  )}
                </div>

                <span className="text-slate-300">/</span>

                {/* Minimal Anaesthesia Text Selector */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setStaffDropdown(staffDropdown === 'ANAESTHETIST' ? null : 'ANAESTHETIST')}
                    className={`text-xs font-semibold py-0.5 px-1 cursor-pointer transition flex items-center gap-0.5 hover:underline ${
                      staffDropdown === 'ANAESTHETIST'
                        ? 'text-rose-800 underline font-bold'
                        : 'text-rose-700 hover:text-rose-900'
                    }`}
                    title="Click to select an Anaesthetist"
                  >
                    <span>Anaesthesia</span>
                    <ChevronDown size={11} className={staffDropdown === 'ANAESTHETIST' ? 'rotate-180 transition-transform text-rose-800' : 'transition-transform text-rose-500'} />
                  </button>

                  {staffDropdown === 'ANAESTHETIST' && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setStaffDropdown(null)} />
                      <div className="absolute top-full left-0 mt-1 w-64 bg-white border border-slate-300 rounded shadow-lg z-50 py-1 text-xs max-h-60 overflow-y-auto">
                        <div className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase border-b border-slate-100">
                          Select Anaesthetist
                        </div>
                        {(anaesthetists.length > 0 ? anaesthetists : doctors).map(a => {
                          const aName = `Dr. ${a.firstName} ${a.lastName || ''}`.trim();
                          return (
                            <button
                              key={a.id}
                              type="button"
                              onClick={() => {
                                setCompletedBy(`${aName} (Anaesthesiologist)`);
                                setStaffDropdown(null);
                              }}
                              className="w-full text-left px-3 py-1.5 hover:bg-rose-50 text-slate-800 font-medium flex items-center justify-between cursor-pointer"
                            >
                              <span>{aName}</span>
                              <span className="text-[10px] text-rose-600 bg-rose-50 px-1 rounded">Anaesth</span>
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => {
                            setCompletedBy('Dr. Duty Anaesthesiologist');
                            setStaffDropdown(null);
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-slate-100 text-slate-700 italic border-t border-slate-100 cursor-pointer"
                        >
                          Dr. Duty Anaesthesiologist
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {/* In-App Custom Combobox Input (Replaces Native Chrome Datalist) */}
                <div className="relative flex items-center ml-1">
                  <input
                    type="text"
                    autoComplete="off"
                    placeholder="Type or select staff..."
                    className="font-medium text-slate-800 bg-white border border-slate-300 rounded px-2 py-0.5 text-xs w-48 pr-11 focus:outline-none focus:ring-1 focus:ring-teal-600 shadow-xs"
                    value={completedBy}
                    onChange={e => {
                      setCompletedBy(e.target.value);
                      if (staffDropdown !== 'INPUT') setStaffDropdown('INPUT');
                    }}
                    onFocus={() => setStaffDropdown('INPUT')}
                  />
                  <div className="absolute right-1 flex items-center gap-0.5">
                    {completedBy && (
                      <button
                        type="button"
                        onClick={() => {
                          setCompletedBy('');
                          setStaffDropdown('INPUT');
                        }}
                        className="text-slate-400 hover:text-slate-600 text-[11px] font-bold px-0.5 cursor-pointer"
                        title="Clear field"
                      >
                        ✕
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setStaffDropdown(staffDropdown === 'INPUT' ? null : 'INPUT')}
                      className="text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                      title="Toggle staff list"
                    >
                      <ChevronDown size={11} className={staffDropdown === 'INPUT' ? 'rotate-180 transition-transform text-teal-700' : 'transition-transform text-slate-400'} />
                    </button>
                  </div>

                  {staffDropdown === 'INPUT' && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setStaffDropdown(null)} />
                      <div className="absolute top-full left-0 mt-1 w-64 bg-white border border-slate-300 rounded-md shadow-xl z-50 py-1 text-xs max-h-60 overflow-y-auto">
                        <div className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase border-b border-slate-100 flex items-center justify-between">
                          <span>Clinical Staff Directory</span>
                          <span className="text-[9px] text-teal-600 font-medium">In-App List</span>
                        </div>
                        {(() => {
                          const query = (completedBy || '').toLowerCase().trim();
                          const filtered = allClinicalStaff.filter(s =>
                            !query || s.name.toLowerCase().includes(query) || s.role.toLowerCase().includes(query)
                          );
                          if (filtered.length === 0) {
                            return (
                              <div className="px-3 py-2 text-slate-400 italic text-center text-xs">
                                No matching staff found
                              </div>
                            );
                          }
                          return filtered.map((staff, idx) => (
                            <button
                              key={`${staff.name}-${idx}`}
                              type="button"
                              onClick={() => {
                                setCompletedBy(staff.name);
                                setStaffDropdown(null);
                              }}
                              className="w-full text-left px-3 py-1.5 hover:bg-teal-50 text-slate-800 font-medium flex items-center justify-between cursor-pointer transition-colors border-b border-slate-50 last:border-b-0"
                            >
                              <span className="truncate pr-2">{staff.name}</span>
                              <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                                staff.type === 'DOCTOR' ? 'bg-blue-50 text-blue-700' :
                                staff.type === 'NURSE' ? 'bg-teal-50 text-teal-700' :
                                staff.type === 'ANAESTHETIST' ? 'bg-rose-50 text-rose-700' :
                                'bg-slate-100 text-slate-600'
                              }`}>
                                {staff.role}
                              </span>
                            </button>
                          ));
                        })()}
                      </div>
                    </>
                  )}
                </div>
              </div>
              )}
            </div>

            {/* Minimal Action Controls: wordings style */}
            <div className="flex items-center gap-3 flex-wrap text-xs">
              {/* Minimal Text Mode Switcher */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveViewMode('entry')}
                  className={`flex items-center gap-1 py-0.5 transition cursor-pointer border-b-2 font-semibold ${
                    activeViewMode === 'entry'
                      ? 'text-blue-700 border-blue-600 font-bold'
                      : 'text-slate-500 hover:text-slate-800 border-transparent'
                  }`}
                >
                  <Edit3 size={12} />
                  <span>Data Entry</span>
                </button>
                <span className="text-slate-300">/</span>
                <button
                  type="button"
                  onClick={() => setActiveViewMode('preview')}
                  className={`flex items-center gap-1 py-0.5 transition cursor-pointer border-b-2 font-semibold ${
                    activeViewMode === 'preview'
                      ? 'text-blue-700 border-blue-600 font-bold'
                      : 'text-slate-500 hover:text-slate-800 border-transparent'
                  }`}
                >
                  <Eye size={12} />
                  <span>Live Preview</span>
                </button>
              </div>

              {activeViewMode === 'preview' && (
                <div className="flex items-center gap-1 text-xs">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Lang:</span>
                  <select
                    value={previewLanguage}
                    onChange={e => setPreviewLanguage(e.target.value as any)}
                    aria-label="Select preview language"
                    className="text-xs font-semibold py-0.5 px-1 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-600 cursor-pointer"
                  >
                    <option value="EN">English</option>
                    <option value="TA">Tamil (தமிழ்)</option>
                    <option value="BILINGUAL">Bilingual</option>
                  </select>
                </div>
              )}

              {activeViewMode === 'preview' && selectedFormCode === 'RH/012' && (
                <div className="flex items-center gap-1 text-xs">
                  <span className="text-[10px] font-bold text-emerald-800 uppercase">Sheet:</span>
                  <select
                    value={formData.activeMarSheet || Math.ceil(parseInt(String(formData.activeMarDay || 'day1').replace(/\D/g, '') || '1', 10) / 4) || 1}
                    onChange={e => {
                      const sVal = Number(e.target.value);
                      setFormData(prev => ({ ...prev, activeMarSheet: sVal }));
                    }}
                    aria-label="Select MAR Sheet / Cycle"
                    className="text-xs font-bold py-0.5 px-1 border border-emerald-300 rounded bg-white text-emerald-900 cursor-pointer focus:ring-1 focus:ring-emerald-500"
                  >
                    <option value={1}>Sheet 1 (Days 1 - 4)</option>
                    <option value={2}>Sheet 2 (Days 5 - 8)</option>
                    <option value={3}>Sheet 3 (Days 9 - 12)</option>
                    <option value={4}>Sheet 4 (Days 13 - 16)</option>
                  </select>
                </div>
              )}

              <button
                type="button"
                onClick={handlePrintReplica}
                className="flex items-center gap-1 text-slate-600 hover:text-slate-900 font-medium hover:underline transition cursor-pointer"
                title="Print PDF replica"
              >
                <Printer size={12} />
                <span>Print PDF</span>
              </button>

              {isReadOnly ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 text-amber-800 border border-amber-300 rounded-md text-[11px] font-bold">
                  <Lock size={11} />
                  <span>View Only</span>
                </span>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleClearForm}
                    className="flex items-center gap-1 text-slate-500 hover:text-rose-600 font-medium hover:underline transition cursor-pointer"
                    title="Clear all fields in this form"
                  >
                    <RotateCcw size={11} />
                    <span>Clear</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveForm}
                    disabled={saving}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
                  >
                    {saving ? <RefreshCw size={11} className="animate-spin text-slate-300" /> : <Save size={12} />}
                    <span>{saving ? 'Saving...' : 'Save'}</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* VIEW MODE 1: INTERACTIVE DATA ENTRY */}
          {activeViewMode === 'entry' && (
            <div className="flex-1 flex flex-col bg-slate-50/40 overflow-y-auto min-h-0">
              {/* Form Interactive Fields Content (High-density across ALL forms) */}
              <div className="flex-1 p-3.5 space-y-3">
                {loading && !savedFormsMap[selectedFormCode] ? (
                  <div className="p-8 text-center text-xs font-semibold text-slate-500 flex items-center justify-center gap-2">
                    <Loader2 size={15} className="animate-spin text-blue-600" />
                    <span>Loading saved form data...</span>
                  </div>
                ) : (
                  <fieldset disabled={isReadOnly} className={`contents ${isReadOnly ? '[&_input]:bg-slate-50 [&_textarea]:bg-slate-50 [&_select]:bg-slate-50' : ''}`}>
                    {renderInteractiveFields(
                      selectedFormCode,
                      formData,
                      isReadOnly ? (() => {}) : setFormData,
                      hasLoadedLiveDiags ? { ...admission, diagnosticOrders: liveDiagnosticOrders } : admission,
                      doctors,
                      nurses,
                      employees,
                      selectedCustomForm,
                      () => {
                        if (selectedFormCode === 'RH/009' && !String(formData.nurseName || '').trim()) {
                          toast.error('Please select which Nurse is adding the investigation (mandatory)');
                          return;
                        }
                        setShowInvestigationModal(true);
                      },
                      () => {
                        if (selectedFormCode === 'RH/009' && !String(formData.nurseName || '').trim()) {
                          toast.error('Please select which Nurse is adding the medication (mandatory)');
                          return;
                        }
                        setShowPrescriptionModal(true);
                      },
                      savedFormsMap,
                      (code: string) => switchFormCode(code),
                      liveAdmissionMeds,
                      liveAdmissionDiags,
                      completedBy,
                      (role: 'NURSE' | 'DOCTOR' | 'INCHARGE' | 'DUTY_NURSE', title: string, nurseName?: string) => setSignatureModal({ role, title, nurseName }),
                      (medIndex: number, medName: string, source: 'RH007' | 'RH012') => {
                        const defaultDoc = admission?.doctor 
                          ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim() 
                          : (doctors[0] ? `Dr. ${doctors[0].firstName} ${doctors[0].lastName || ''}`.trim() : '');
                        setStopModal({ isOpen: true, medIndex, medName, source });
                        setStopType('DOCTOR_STOP');
                        setStopReason('Fever subsided / Clinical improvement (Doctor Stopped)');
                        setReplacementDrug('');
                        setStoppedByDoctor(defaultDoc);
                      },
                      handleResumeMedication,
                      handleDeleteMedicationCrossForm,
                      handleDeleteInvestigationCrossForm
                    )}
                  </fieldset>
                )}
              </div>
            </div>
          )}

          {/* VIEW MODE 2: LIVE A4 PRINTABLE DOCUMENT PREVIEW */}
          {activeViewMode === 'preview' && (
            <div className="flex-1 flex flex-col overflow-hidden bg-white h-full min-h-0">
              <iframe
                srcDoc={previewHtml}
                title={`Live Preview: ${selectedFormCode}`}
                className="w-full flex-1 border-0 bg-white min-h-0"
              />
            </div>
          )}
        </div>
      </div>

      {/* ── Dynamic OP-Style Investigation Modal for Inpatient ── */}
      {showInvestigationModal && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-6 animate-in fade-in duration-150">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-7xl max-h-[92vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 bg-indigo-600 rounded text-white shadow-xs">
                  <Activity size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold tracking-wide flex items-center gap-2">
                    <span>🔬 Inpatient Diagnostic & Laboratory Investigations Order</span>
                    <span className="text-[10px] bg-teal-500/30 text-teal-200 border border-teal-400/40 px-2.5 py-0.5 rounded-full font-mono font-bold">
                      Investigation &amp; Treatment Billing
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    Patient: <strong className="text-white">{admission?.patient?.firstName} {admission?.patient?.lastName || ''}</strong> ({admission?.patient?.patientId || 'UHID'}) &bull; Bed: <span className="text-teal-300 font-semibold">{admission?.bed?.bedNumber || admission?.room?.roomNumber || 'Ward'}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowInvestigationModal(false)}
                className="text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 p-1.5 rounded-lg transition cursor-pointer"
                title="Close Modal"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body: Exact OP Investigation View */}
            <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-slate-50">
              <InvestigationInlineView
                admissionId={admissionId}
                admission={admission}
                visit={{
                  patient: admission?.patient,
                  doctor: admission?.doctor,
                  diagnosticOrders: admission?.diagnosticOrders || []
                }}
                onRefresh={() => {
                  fetchSavedForms();
                }}
                onSyncInvestigations={async (newTests) => {
                  const targetFormCode = selectedFormCode || 'RH/006';
                  const targetTitle = (HOSPITAL_FORMS_REGISTRY as any)[targetFormCode]?.title || targetFormCode;
                  const todayStr = formatDate(new Date());
                  const targetRoundDate = (targetFormCode === 'RH/007' && formData.activeRoundDate) ? formData.activeRoundDate : todayStr;
                  const parseRoundMs = (dStr: string) => {
                    const p = String(dStr || '').split('/');
                    return p.length === 3 ? new Date(Number(p[2]), Number(p[1]) - 1, Number(p[0])).getTime() : 0;
                  };
                  const existingSource = (targetFormCode === 'RH/007' && targetRoundDate !== todayStr)
                    ? (Array.isArray(formData.dailyRounds?.[targetRoundDate]?.investigations) ? formData.dailyRounds[targetRoundDate].investigations : [])
                    : (Array.isArray(formData.investigations) ? formData.investigations : []);
                  const existing = [...existingSource];
                  const updatedInvestigations = existing.map((item: any) =>
                    typeof item === 'string'
                      ? { id: Date.now().toString() + Math.random().toString(36).slice(2, 6), name: item, category: 'Laboratory', quantity: 1 }
                      : { ...item, quantity: Number(item?.quantity || 1) }
                  );
                  const toAppend: any[] = [];

                  const nurseOrderAuthor = targetFormCode === 'RH/009' ? (formData.nurseName || '') : '';
                  (Array.isArray(newTests) ? newTests : []).forEach((t: any) => {
                    const n = (typeof t === 'string' ? t : (t?.testName || t?.name || t?.service?.name || '')).toLowerCase().trim();
                    if (!n) return;
                    const existingIdx = updatedInvestigations.findIndex((ex: any) => {
                      const exName = (typeof ex === 'string' ? ex : (ex?.name || ex?.testName || ex?.service?.name || '')).toLowerCase().trim();
                      return exName === n;
                    });
                    if (existingIdx >= 0) {
                      const prevItem = updatedInvestigations[existingIdx];
                      updatedInvestigations[existingIdx] = {
                        ...prevItem,
                        quantity: Number(prevItem.quantity || 1) + 1,
                        dateStr: targetRoundDate,
                        isTodayOrder: true,
                        ...(nurseOrderAuthor ? { nurseName: nurseOrderAuthor, orderedBy: nurseOrderAuthor } : {})
                      };
                      toAppend.push({
                        id: t?.id || `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                        name: t?.testName || t?.name || prevItem.name || prevItem.testName || 'Diagnostic Test',
                        category: t?.category || t?.department || prevItem.category || 'Laboratory',
                        dateStr: targetRoundDate,
                        ...(nurseOrderAuthor ? { nurseName: nurseOrderAuthor, orderedBy: nurseOrderAuthor } : {})
                      });
                    } else {
                      const newItem = {
                        id: t?.id || Date.now().toString() + Math.random().toString(36).slice(2, 6),
                        name: t?.testName || t?.name || (typeof t === 'string' ? t : 'Diagnostic Test'),
                        category: t?.category || t?.department || 'Laboratory',
                        urgency: t?.urgency || 'Routine',
                        notes: t?.notes || '',
                        quantity: 1,
                        dateStr: targetRoundDate,
                        isTodayOrder: true,
                        ...(nurseOrderAuthor ? { nurseName: nurseOrderAuthor, orderedBy: nurseOrderAuthor } : {})
                      };
                      updatedInvestigations.push(newItem);
                      toAppend.push(newItem);
                    }
                  });
                  let updatedFormData: Record<string, any> = {
                    ...formData,
                    investigations: updatedInvestigations
                  };
                  if (targetFormCode === 'RH/007') {
                    const rounds = { ...(formData.dailyRounds || {}) };
                    rounds[targetRoundDate] = {
                      ...(rounds[targetRoundDate] || {}),
                      dateStr: targetRoundDate,
                      investigations: updatedInvestigations,
                      isSaved: true
                    };
                    // Forward-populate newly added investigations to all upcoming daily rounds (> targetRoundDate up to today)
                    const targetMs = parseRoundMs(targetRoundDate);
                    const todayMs = parseRoundMs(todayStr);
                    const futureDates = new Set<string>(Object.keys(rounds));
                    futureDates.add(todayStr);
                    if (targetMs > 0 && todayMs >= targetMs) {
                      const cursor = new Date(targetMs);
                      cursor.setDate(cursor.getDate() + 1);
                      let guard = 0;
                      while (cursor.getTime() <= todayMs && guard < 90) {
                        const dd = String(cursor.getDate()).padStart(2, '0');
                        const mm = String(cursor.getMonth() + 1).padStart(2, '0');
                        const yyyy = cursor.getFullYear();
                        futureDates.add(`${dd}/${mm}/${yyyy}`);
                        cursor.setDate(cursor.getDate() + 1);
                        guard++;
                      }
                    }
                    futureDates.forEach((d) => {
                      const dMs = parseRoundMs(d);
                      if (dMs > targetMs && (!todayMs || dMs <= todayMs)) {
                        const prevInvs = Array.isArray(rounds[d]?.investigations) ? [...rounds[d].investigations] : [];
                        const existingKeys = new Set(prevInvs.map((x: any) => String(x?.name || x?.testName || '').toLowerCase().trim()).filter(Boolean));
                        toAppend.forEach((inv: any) => {
                          const k = String(inv?.name || inv?.testName || '').toLowerCase().trim();
                          if (k && !existingKeys.has(k)) {
                            existingKeys.add(k);
                            prevInvs.push({ ...inv, dateStr: d, isTodayOrder: true, autoPopulatedFrom: targetRoundDate });
                          }
                        });
                        rounds[d] = { ...(rounds[d] || { dateStr: d }), investigations: prevInvs };
                      }
                    });
                    updatedFormData = {
                      ...formData,
                      dailyRounds: rounds,
                      investigations: targetRoundDate === todayStr ? updatedInvestigations : (rounds[todayStr]?.investigations || formData.investigations || [])
                    };
                  }
                  setFormData(updatedFormData);

                  // Cross-sync every newly ordered investigation (including 2x / repeat orders) into RH/030 (Lab & Diagnostics Log)
                  const currentR30Data = selectedFormCode === 'RH/030'
                    ? { ...formData }
                    : { ...(savedFormsMap['RH/030']?.parsedData || {}) };
                  const currentR30Tests = Array.isArray(currentR30Data.tests) ? [...currentR30Data.tests] : [];

                  toAppend.forEach((inv: any, idx: number) => {
                    const tName = inv.name || inv.testName;
                    if (tName) {
                      currentR30Tests.push({
                        id: `inv-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
                        date: inv.dateStr || formatDate(new Date()),
                        testName: tName,
                        department: inv.category || 'Laboratory',
                        result: '',
                        normalRange: '',
                        status: 'PENDING',
                        orderedBy: inv.nurseName || inv.orderedBy || completedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor')
                      });
                    }
                  });
                  const updatedR30Data = { ...currentR30Data, tests: currentR30Tests };

                  // Keep savedFormsMap fresh immediately for both target form and RH/030
                  setSavedFormsMap(prev => ({
                    ...prev,
                    [targetFormCode]: {
                      ...(prev[targetFormCode] || {}),
                      admissionId,
                      formCode: targetFormCode,
                      formTitle: targetTitle,
                      parsedData: updatedFormData,
                      status: 'COMPLETED'
                    },
                    'RH/030': {
                      ...(prev['RH/030'] || {}),
                      admissionId,
                      formCode: 'RH/030',
                      formTitle: 'Laboratory & Diagnostics Log',
                      parsedData: updatedR30Data,
                      status: 'COMPLETED'
                    }
                  }));

                  // Auto-persist both forms to DB
                  try {
                    await Promise.all([
                      fetch('/api/clinical/standard-forms', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          formCode: targetFormCode,
                          formTitle: targetTitle,
                          admissionId,
                          patientId: admission?.patientId || admission?.patient?.id,
                          uhid: admission?.patient?.patientId || 'UHID',
                          formData: updatedFormData,
                          status: 'COMPLETED',
                          completedBy: completedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor')
                        })
                      }),
                      fetch('/api/clinical/standard-forms', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          formCode: 'RH/030',
                          formTitle: 'Laboratory & Diagnostics Log',
                          admissionId,
                          patientId: admission?.patientId || admission?.patient?.id,
                          uhid: admission?.patient?.patientId || 'UHID',
                          formData: updatedR30Data,
                          status: 'COMPLETED',
                          completedBy: completedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor')
                        })
                      })
                    ]);
                  } catch (err) {
                    console.error(`Auto-save ${targetFormCode} & RH/030 investigations failed`, err);
                  }

                  fetchLiveAdmissionOrders();
                  toast.success(`⚡ Saved ${updatedInvestigations.length} investigation(s) to ${targetFormCode} & IP Final Bill!`);
                }}
              />
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── Dynamic OP-Style Prescription Modal for Inpatient ── */}
      {showPrescriptionModal && (() => {
        // Universal Prescription Items for Modal:
        // Gathers baseline prescriptions and always cross-syncs the latest discontinued status from BOTH RH/012 (MAR) and RH/007 (Doctor Notes)
        let rawList: any[] = [];
        if (selectedFormCode === 'RH/007') {
          const activeDt = formData.activeRoundDate;
          if (activeDt && Array.isArray(formData.dailyRounds?.[activeDt]?.prescriptions) && formData.dailyRounds[activeDt].prescriptions.length > 0) {
            rawList = formData.dailyRounds[activeDt].prescriptions;
          } else if (Array.isArray(formData.prescriptions) && formData.prescriptions.length > 0) {
            rawList = formData.prescriptions;
          }
        } else if (selectedFormCode === 'RH/006' && Array.isArray(formData.prescriptions) && formData.prescriptions.length > 0) {
          rawList = formData.prescriptions;
        } else if (selectedFormCode === 'RH/009' && Array.isArray(formData.prescriptions) && formData.prescriptions.length > 0) {
          rawList = formData.prescriptions;
        } else if (Array.isArray(savedFormsMap['RH/007']?.parsedData?.prescriptions) && savedFormsMap['RH/007'].parsedData.prescriptions.length > 0) {
          rawList = savedFormsMap['RH/007'].parsedData.prescriptions;
        } else if (Array.isArray(savedFormsMap['RH/006']?.parsedData?.prescriptions) && savedFormsMap['RH/006'].parsedData.prescriptions.length > 0) {
          rawList = savedFormsMap['RH/006'].parsedData.prescriptions;
        } else if (Array.isArray(savedFormsMap['RH/012']?.parsedData?.medications) && savedFormsMap['RH/012'].parsedData.medications.length > 0) {
          rawList = savedFormsMap['RH/012'].parsedData.medications;
        } else if (Array.isArray(liveAdmissionMeds) && liveAdmissionMeds.length > 0) {
          rawList = liveAdmissionMeds;
        }

        // Master stopped map from BOTH RH/012 Drug Chart (MAR) AND RH/007 Doctor Notes
        const stoppedMap = new Map<string, any>();
        const marMeds = savedFormsMap['RH/012']?.parsedData?.medications || [];
        marMeds.forEach((m: any) => {
          if (m.status === 'STOPPED' || m.stoppedReason) {
            const k = normalizeDrugKey(m.name || m.medicineName || '');
            if (k) stoppedMap.set(k, m);
          }
        });

        const docMeds = savedFormsMap['RH/007']?.parsedData?.prescriptions || [];
        docMeds.forEach((p: any) => {
          if (p.status === 'STOPPED' || p.stoppedReason) {
            const k = normalizeDrugKey(p.name || p.medicineName || '');
            if (k && !stoppedMap.has(k)) stoppedMap.set(k, p);
          }
        });

        const universalItems = rawList.map((m: any) => {
          const k = normalizeDrugKey(m.name || m.medicineName || '');
          const stoppedInfo = stoppedMap.get(k);
          if (stoppedInfo) {
            return {
              ...m,
              status: 'STOPPED',
              stoppedReason: stoppedInfo.stoppedReason || m.stoppedReason || 'Discontinued',
              stoppedDate: stoppedInfo.stoppedDate || m.stoppedDate,
              stoppedBy: stoppedInfo.stoppedBy || m.stoppedBy,
              replacementDrug: stoppedInfo.replacementDrug || m.replacementDrug
            };
          }
          return m;
        });

        return typeof document !== 'undefined' ? createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-6 animate-in fade-in duration-150">
            <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-7xl max-h-[92vh] flex flex-col overflow-hidden">
              {/* Modal Header */}
              <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 bg-teal-600 rounded text-white shadow-xs">
                    <Pill size={18} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold tracking-wide flex items-center gap-2">
                      <span>💊 Inpatient Medication Order & Ward Drug Schedule</span>

                    </h3>
                    <p className="text-[11px] text-slate-300">
                      Patient: <strong className="text-white">{admission?.patient?.firstName} {admission?.patient?.lastName || ''}</strong> ({admission?.patient?.patientId || 'UHID'}) &bull; Bed: <span className="text-teal-300 font-semibold">{admission?.bed?.bedNumber || admission?.room?.roomNumber || 'Ward'}</span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPrescriptionModal(false)}
                  className="text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 p-1.5 rounded-lg transition cursor-pointer"
                  title="Close Modal"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Modal Body: Exact OP Prescription View */}
              <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-slate-50">
                <PrescriptionInlineView
                  admissionId={admissionId}
                  admission={admission}
                  patient={admission?.patient}
                  visitStatus={admission?.status || 'ACTIVE'}
                  initialItems={universalItems}
                  onClose={() => {
                    setShowPrescriptionModal(false);
                    fetchLiveAdmissionOrders();
                  }}
                  visitVitals={{
                    weight: admission?.weight || formData.weight,
                    height: admission?.height || formData.height,
                    bloodPressure: formData.bp,
                    saturation: formData.spo2,
                    temperature: formData.temp,
                    pulseRate: formData.pulse
                  }}
                  patientAllergies={admission?.patient?.allergies ? (Array.isArray(admission.patient.allergies) ? admission.patient.allergies : [{ allergenName: admission.patient.allergies }]) : []}
                  diagnosis={formData.provisionalDiagnosis || ''}
                  onSyncPrescriptions={async (newMeds) => {
                    const todayDateStr = formatDate(new Date());
                    // Clinical Target Form: RH/007 Doctor Progress Notes, RH/006 Initial Assessment, or RH/009 Nurses Notes
                    const targetFormCode = selectedFormCode === 'RH/006'
                      ? 'RH/006'
                      : selectedFormCode === 'RH/009'
                        ? 'RH/009'
                        : 'RH/007';
                    const targetTitle = targetFormCode === 'RH/006'
                      ? 'Initial Medical Assessment'
                      : targetFormCode === 'RH/009'
                        ? 'Nurses Notes (24/7)'
                        : 'Progress Notes (Daily Rounds)';
                    const targetRoundDate = (targetFormCode === 'RH/007' && formData.activeRoundDate) ? formData.activeRoundDate : todayDateStr;
                    const parseRoundMs = (dStr: string) => {
                      const p = String(dStr || '').split('/');
                      return p.length === 3 ? new Date(Number(p[2]), Number(p[1]) - 1, Number(p[0])).getTime() : 0;
                    };
                    const defaultNurseOrDoc = targetFormCode === 'RH/009'
                      ? (formData.nurseName || completedBy || 'Staff Nurse')
                      : (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor');
                    const mapped = newMeds.map((m: any) => ({
                      id: m.id || Date.now().toString() + Math.random().toString(36).slice(2, 6),
                      name: m.name || m.medicineName,
                      dose: m.dosage || m.dose || '',
                      route: m.type === 'Injection' ? 'IV' : (m.type === 'IV Infusion' ? 'IV Infusion' : (m.route || 'Oral')),
                      interval: m.frequency || m.interval || 'Every 8 Hours (Q8H)',
                      duration: (m.duration || '').replace(/^×\s*/, '') || (m.status === 'STOPPED' ? 'Stopped' : '1 Day (Today)'),
                      instructions: m.instruction || m.instructions || m.notes || '',
                      startDate: targetFormCode === 'RH/007' ? targetRoundDate : (m.startDate || targetRoundDate),
                      dateStr: targetRoundDate,
                      isTodayOrder: true,
                      createdAt: m.createdAt,
                      status: m.status || (m.stoppedReason ? 'STOPPED' : 'ACTIVE'),
                      stoppedReason: m.stoppedReason,
                      stoppedDate: m.stoppedDate,
                      replacementDrug: m.replacementDrug,
                      prescribedBy: targetFormCode === 'RH/009' ? (formData.nurseName || m.prescribedBy || defaultNurseOrDoc) : (m.prescribedBy || defaultNurseOrDoc),
                      ...(targetFormCode === 'RH/009' ? { nurseName: formData.nurseName || '' } : {})
                    }));

                    const baseTargetData = selectedFormCode === targetFormCode
                      ? { ...formData }
                      : { ...(savedFormsMap[targetFormCode]?.parsedData || {}) };
                    
                    const existingPrescriptions = (targetFormCode === 'RH/007' && targetRoundDate !== todayDateStr)
                      ? (Array.isArray(baseTargetData.dailyRounds?.[targetRoundDate]?.prescriptions) ? baseTargetData.dailyRounds[targetRoundDate].prescriptions : [])
                      : (Array.isArray(baseTargetData.prescriptions) ? baseTargetData.prescriptions : []);
                    const mergedMap = new Map<string, any>();

                    const formatHistTime = (rawDate?: any, fallback?: string) => {
                      if (rawDate) {
                        const d = new Date(rawDate);
                        if (!isNaN(d.getTime())) {
                          return d.toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
                        }
                      }
                      return fallback || new Date().toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
                    };

                    // 1. Seed mergedMap with all existing prescriptions (preserving quantity, orderHistory & countedIds)
                    existingPrescriptions.forEach((p: any) => {
                      const k = normalizeDrugKey(p.name || p.medicineName || '');
                      if (!k) return;
                      const prevIds: string[] = Array.isArray(p.countedIds) ? p.countedIds : (p.id ? [String(p.id)] : []);
                      const prevHistory = Array.isArray(p.orderHistory) && p.orderHistory.length > 0
                        ? p.orderHistory
                        : Array.from({ length: Number(p.quantity || 1) }, (_, i) => ({
                            time: (Array.isArray(p.orderTimes) && p.orderTimes[i]) || formatHistTime(p.createdAt, p.dateStr),
                            freq: p.interval || p.frequency || 'Q8H',
                            dose: p.dose || p.dosage || '—',
                            status: p.status || 'ACTIVE'
                          }));
                      mergedMap.set(k, {
                        ...p,
                        quantity: Math.max(Number(p.quantity || 1), prevHistory.length),
                        orderHistory: prevHistory,
                        countedIds: prevIds
                      });
                    });

                    // 2. Merge incoming mapped prescriptions: only increment quantity for genuinely new IDs
                    mapped.forEach((m: any) => {
                      const k = normalizeDrugKey(m.name || m.medicineName || '');
                      if (!k) return;
                      const mId = String(m.id || '');
                      const entryTime = formatHistTime(m.createdAt, m.dateStr);
                      const entryItem = {
                        time: entryTime,
                        freq: m.interval || m.frequency || 'Q8H',
                        dose: m.dose || m.dosage || '—',
                        status: m.status || 'ACTIVE'
                      };
                      const prev = mergedMap.get(k);
                      if (prev) {
                        const countedIds: string[] = Array.isArray(prev.countedIds) ? prev.countedIds : [];
                        if (mId && countedIds.includes(mId)) {
                          // Already counted — keep existing quantity & orderHistory
                          mergedMap.set(k, {
                            ...prev,
                            ...m,
                            quantity: prev.quantity,
                            orderHistory: prev.orderHistory,
                            countedIds
                          });
                        } else {
                          // New prescription of the same drug — increment quantity and append history
                          mergedMap.set(k, {
                            ...m,
                            quantity: Number(prev.quantity || 1) + 1,
                            orderHistory: [...prev.orderHistory, entryItem],
                            countedIds: mId ? [...countedIds, mId] : countedIds
                          });
                        }
                      } else {
                        mergedMap.set(k, {
                          ...m,
                          quantity: Number(m.quantity || 1),
                          orderHistory: Array.isArray(m.orderHistory) && m.orderHistory.length > 0 ? m.orderHistory : [entryItem],
                          countedIds: mId ? [mId] : []
                        });
                      }
                    });

                    const finalPrescriptions = Array.from(mergedMap.values());
                    
                    const rounds = { ...(baseTargetData.dailyRounds || {}) };
                    rounds[targetRoundDate] = {
                      ...(rounds[targetRoundDate] || {}),
                      dateStr: targetRoundDate,
                      prescriptions: finalPrescriptions,
                      isSaved: true
                    };

                    if (targetFormCode === 'RH/007') {
                      // Forward-populate active medications from targetRoundDate to all upcoming rounds up to today
                      const targetMs = parseRoundMs(targetRoundDate);
                      const todayMs = parseRoundMs(todayDateStr);
                      const futureDates = new Set<string>(Object.keys(rounds));
                      futureDates.add(todayDateStr);
                      if (targetMs > 0 && todayMs >= targetMs) {
                        const cursor = new Date(targetMs);
                        cursor.setDate(cursor.getDate() + 1);
                        let guard = 0;
                        while (cursor.getTime() <= todayMs && guard < 90) {
                          const dd = String(cursor.getDate()).padStart(2, '0');
                          const mm = String(cursor.getMonth() + 1).padStart(2, '0');
                          const yyyy = cursor.getFullYear();
                          futureDates.add(`${dd}/${mm}/${yyyy}`);
                          cursor.setDate(cursor.getDate() + 1);
                          guard++;
                        }
                      }
                      futureDates.forEach((d) => {
                        const dMs = parseRoundMs(d);
                        if (dMs > targetMs && (!todayMs || dMs <= todayMs)) {
                          const prevList = Array.isArray(rounds[d]?.prescriptions) ? [...rounds[d].prescriptions] : [];
                          const existingKeys = new Set(prevList.map((p: any) => normalizeDrugKey(p.name || p.medicineName || '')).filter(Boolean));
                          finalPrescriptions.forEach((p: any) => {
                            const k = normalizeDrugKey(p.name || p.medicineName || '');
                            if (k && !existingKeys.has(k) && p.status !== 'STOPPED' && !p.stoppedReason) {
                              existingKeys.add(k);
                              prevList.push({
                                ...p,
                                id: p.id || `rx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                                dateStr: d,
                                startDate: targetRoundDate,
                                isTodayOrder: true,
                                autoPopulatedFrom: targetRoundDate
                              });
                            }
                          });
                          rounds[d] = { ...(rounds[d] || { dateStr: d }), prescriptions: prevList };
                        }
                      });
                    }

                    const updatedTargetData = {
                      ...baseTargetData,
                      activeRoundDate: targetRoundDate,
                      roundDate: targetFormCode === 'RH/007' ? todayDateStr : targetRoundDate,
                      prescriptions: (targetFormCode === 'RH/007' && targetRoundDate !== todayDateStr)
                        ? (rounds[todayDateStr]?.prescriptions || baseTargetData.prescriptions || [])
                        : finalPrescriptions,
                      dailyRounds: rounds
                    };

                    if (selectedFormCode === targetFormCode) {
                      setFormData(updatedTargetData);
                    }

                    // Cross-sync into RH/012 Drug Chart (MAR) medications & IV fluids immediately
                    const currentMarData = selectedFormCode === 'RH/012'
                      ? { ...formData }
                      : { ...(savedFormsMap['RH/012']?.parsedData || {}) };
                    const isIvFluidItem = (m: any) =>
                      Boolean(m?.isIvFluid) ||
                      m?.duration === 'IV Fluid' ||
                      m?.interval === 'IV_FLUID' ||
                      m?.frequency === 'IV_FLUID' ||
                      String(m?.notes || m?.instruction || '').includes('[IV_FLUID]');

                    const currentMarMeds = Array.isArray(currentMarData.medications)
                      ? currentMarData.medications.filter((m: any) => !isIvFluidItem(m))
                      : [];
                    const currentIvFluids = Array.isArray(currentMarData.ivFluids) ? [...currentMarData.ivFluids] : [];
                    const marNames = new Set(currentMarMeds.map((m: any) => normalizeDrugKey(m.name || m.medicineName || '')));
                    const ivKeys = new Set(
                      currentIvFluids.map((iv: any) => `${(iv.name || '').toLowerCase().trim()}|${(iv.totalVolume || '').toLowerCase().trim()}|${(iv.rateMlHr || '').toLowerCase().trim()}`)
                    );

                    finalPrescriptions.forEach((p: any) => {
                      if (isIvFluidItem(p)) {
                        const rawName = (p.name || p.medicineName || '').trim();
                        if (!rawName) return;
                        const rawNote = String(p.instruction || p.notes || '');
                        const volMatch = rawNote.match(/Volume:\s*([^|]+)/i);
                        const rateMatch = rawNote.match(/Rate:\s*([^|]+)/i);
                        const addMatch = rawNote.match(/Additives:\s*([^|\[]+)/i);
                        const totalVolume = volMatch ? volMatch[1].trim() : (p.dose || p.dosage || '500 ml');
                        const rateMlHr = rateMatch ? rateMatch[1].trim() : (p.interval && p.interval !== 'IV_FLUID' ? p.interval : '75 ml/hr');
                        const additives = addMatch ? addMatch[1].trim() : 'Nil';
                        const ivKey = `${rawName.toLowerCase()}|${totalVolume.toLowerCase()}|${rateMlHr.toLowerCase()}`;
                        if (!ivKeys.has(ivKey)) {
                          ivKeys.add(ivKey);
                          currentIvFluids.push({
                            id: p.id || `iv-order-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                            sourceMedId: p.id || undefined,
                            date: new Date().toLocaleDateString('en-GB'),
                            time: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
                            name: rawName,
                            totalVolume,
                            rateMlHr,
                            additives,
                            prescriberName: p.prescribedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor'),
                            prescriberSign: 'Signed',
                            orderReceivedBy: completedBy || 'Staff RN',
                            stopDateTime: ''
                          });
                        }
                        return;
                      }

                      const k = normalizeDrugKey(p.name || p.medicineName || '');
                      if (k && !marNames.has(k)) {
                        marNames.add(k);
                        currentMarMeds.push({
                          id: p.id || `mar-order-${Date.now()}`,
                          name: p.name,
                          dose: p.dose || p.dosage || '1 Tab',
                          route: p.route || 'Oral',
                          frequency: p.interval || p.frequency || '1-0-1',
                          startDate: p.startDate || todayDateStr,
                          duration: p.duration || '1d',
                          prescribedBy: p.prescribedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor'),
                          status: p.status || 'ACTIVE',
                          administrations: []
                        });
                      }
                    });
                    const updatedMarData = { ...currentMarData, medications: currentMarMeds, ivFluids: currentIvFluids };
                    if (selectedFormCode === 'RH/012') {
                      setFormData(updatedMarData);
                    }

                    // Keep savedFormsMap fresh immediately for both target form and MAR
                    setSavedFormsMap(prev => ({
                      ...prev,
                      [targetFormCode]: {
                        ...(prev[targetFormCode] || {}),
                        admissionId,
                        formCode: targetFormCode,
                        formTitle: targetTitle,
                        parsedData: updatedTargetData,
                        status: 'COMPLETED'
                      },
                      'RH/012': {
                        ...(prev['RH/012'] || {}),
                        admissionId,
                        formCode: 'RH/012',
                        formTitle: 'Drug Chart (MAR)',
                        parsedData: updatedMarData,
                        status: 'COMPLETED'
                      }
                    }));

                    // Auto-persist both forms to DB
                    const savePayloads = [
                      {
                        formCode: targetFormCode,
                        formTitle: targetTitle,
                        admissionId,
                        patientId: admission?.patientId || admission?.patient?.id,
                        uhid: admission?.patient?.patientId || 'UHID',
                        formData: updatedTargetData,
                        status: 'COMPLETED',
                        completedBy: completedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor')
                      },
                      {
                        formCode: 'RH/012',
                        formTitle: 'Drug Chart (MAR)',
                        admissionId,
                        patientId: admission?.patientId || admission?.patient?.id,
                        uhid: admission?.patient?.patientId || 'UHID',
                        formData: updatedMarData,
                        status: 'COMPLETED',
                        completedBy: completedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor')
                      }
                    ];

                    // When nurse adds medications from RH/009 Nurses Notes, also cross-sync into RH/007 Daily Doctor Progress
                    if (targetFormCode === 'RH/009') {
                      const existingR7 = { ...(savedFormsMap['RH/007']?.parsedData || {}) };
                      const r7Prescriptions = Array.isArray(existingR7.prescriptions) ? [...existingR7.prescriptions] : [];
                      const r7Keys = new Set(r7Prescriptions.map((p: any) => normalizeDrugKey(p.name || p.medicineName || '')).filter(Boolean));
                      finalPrescriptions.forEach((p: any) => {
                        const k = normalizeDrugKey(p.name || p.medicineName || '');
                        if (k && !r7Keys.has(k)) {
                          r7Keys.add(k);
                          r7Prescriptions.push({ ...p, dateStr: p.dateStr || todayDateStr, startDate: p.startDate || todayDateStr, isTodayOrder: true });
                        }
                      });
                      const r7Rounds = { ...(existingR7.dailyRounds || {}) };
                      const r7TodayRound = r7Rounds[todayDateStr] || { dateStr: todayDateStr };
                      const r7TodayList = Array.isArray(r7TodayRound.prescriptions) ? [...r7TodayRound.prescriptions] : [...r7Prescriptions];
                      const r7TodayKeys = new Set(r7TodayList.map((p: any) => normalizeDrugKey(p.name || p.medicineName || '')).filter(Boolean));
                      finalPrescriptions.forEach((p: any) => {
                        const k = normalizeDrugKey(p.name || p.medicineName || '');
                        if (k && !r7TodayKeys.has(k)) {
                          r7TodayKeys.add(k);
                          r7TodayList.push({ ...p, dateStr: p.dateStr || todayDateStr, startDate: p.startDate || todayDateStr, isTodayOrder: true });
                        }
                      });
                      r7Rounds[todayDateStr] = { ...r7TodayRound, dateStr: todayDateStr, prescriptions: r7TodayList };
                      savePayloads.push({
                        formCode: 'RH/007',
                        formTitle: 'Progress Notes (Daily Rounds)',
                        admissionId,
                        patientId: admission?.patientId || admission?.patient?.id,
                        uhid: admission?.patient?.patientId || 'UHID',
                        formData: {
                          ...existingR7,
                          prescriptions: r7Prescriptions,
                          dailyRounds: r7Rounds
                        },
                        status: 'COMPLETED',
                        completedBy: completedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor')
                      });
                    }

                    try {
                      await Promise.all(savePayloads.map(payload =>
                        fetch('/api/clinical/standard-forms', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify(payload)
                        })
                      ));
                    } catch (err) {
                      console.error(`Auto-save prescriptions failed`, err);
                    }

                    fetchLiveAdmissionOrders();
                    fetchSavedForms();
                    toast.success(`⚡ Saved ${finalPrescriptions.length} prescription(s) to ${targetTitle} & Drug Chart!`);
                  }}
                />
              </div>
            </div>
          </div>,
          document.body
        ) : null;
      })()}

      {/* ── Discontinue / Adverse Drug Reaction Modal (In-App Dialog - NO window.prompt) ── */}
      <StopMedicationModal
        modalState={stopModal}
        stopType={stopType}
        setStopType={setStopType}
        stopReason={stopReason}
        setStopReason={setStopReason}
        replacementDrug={replacementDrug}
        setReplacementDrug={setReplacementDrug}
        stoppedByDoctor={stoppedByDoctor}
        setStoppedByDoctor={setStoppedByDoctor}
        doctors={doctors}
        admittingDoctorName={admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim() : ''}
        onClose={() => setStopModal(null)}
        onConfirm={handleConfirmStopMedication}
      />

      {/* ── Official Bedside E-Signature Canvas Modal ── */}
      <BedsideSignatureModal
        modalState={signatureModal}
        onClose={() => setSignatureModal(null)}
        onSaveSignature={(dataUrl, role) => {
          if (role === 'INCHARGE') {
            setFormData(prev => ({ ...prev, inchargeNurseSignImg: dataUrl }));
            if (dataUrl) toast.success('✓ Ward Incharge signature captured via mouse pad!');
          } else if (role === 'DUTY_NURSE' || role === 'NURSE') {
            const targetNurseRaw = signatureModal?.nurseName || formData.dutyNurse || 'Staff Nurse';
            const activeNurse = targetNurseRaw
              .replace(/^Sr\.?\s*/i, '')
              .replace(/\(RN\)/i, '')
              .replace(/Staff Nurse/i, '')
              .trim() || 'Staff Nurse';

            setFormData(prev => {
              const sigMap = { ...(prev.nurseSignatureMap || {}) };
              sigMap[activeNurse] = dataUrl;
              sigMap[targetNurseRaw] = dataUrl;

              // Persist to browser-level signature bank for instant 1-click reuse across shifts & charts
              if (typeof window !== 'undefined' && dataUrl) {
                try {
                  const bank = JSON.parse(localStorage.getItem('hospital_nurse_signatures') || '{}');
                  bank[activeNurse] = dataUrl;
                  bank[targetNurseRaw] = dataUrl;
                  localStorage.setItem('hospital_nurse_signatures', JSON.stringify(bank));
                } catch (_) {}
              }

              // Cascading sync: Update all dose slots across the chart where this nurse signed
              const currentMeds = Array.isArray(prev.medications) ? [...prev.medications] : [];
              const updatedMeds = currentMeds.map((med: any) => {
                if (!med.slotSignatures) return med;
                const nextSigs = { ...med.slotSignatures };
                let changed = false;
                Object.keys(nextSigs).forEach(slotKey => {
                  const slotNurse = nextSigs[slotKey]?.nurse;
                  if (slotNurse === activeNurse || slotNurse === targetNurseRaw) {
                    nextSigs[slotKey] = {
                      ...nextSigs[slotKey],
                      sigImg: dataUrl
                    };
                    changed = true;
                  }
                });
                return changed ? { ...med, slotSignatures: nextSigs } : med;
              });

              const currentHeaderClean = (prev.dutyNurse || '')
                .replace(/^Sr\.?\s*/i, '')
                .replace(/\(RN\)/i, '')
                .replace(/Staff Nurse/i, '')
                .trim() || 'Staff Nurse';
              const isCurrentDutyNurse = activeNurse === currentHeaderClean || targetNurseRaw === (prev.dutyNurse || '');

              return {
                ...prev,
                medications: updatedMeds,
                nurseSignImg: isCurrentDutyNurse ? dataUrl : prev.nurseSignImg,
                dutyNurseSignImg: isCurrentDutyNurse ? dataUrl : prev.dutyNurseSignImg,
                seniorNurseSignImg: (activeNurse.toLowerCase().includes('incharge') || activeNurse.toLowerCase().includes('in-charge')) ? dataUrl : prev.seniorNurseSignImg,
                nurseSignatureMap: sigMap
              };
            });
            if (dataUrl) toast.success(`✓ Bedside Nurse E-Signature captured for ${signatureModal?.nurseName || 'Nurse'}!`);
          } else {
            setFormData(prev => ({ ...prev, consultantSignImg: dataUrl }));
            if (dataUrl) toast.success('✓ Consultant signature captured via mouse pad!');
          }
        }}
        savedSignature={
          signatureModal?.role === 'INCHARGE'
            ? (formData.inchargeNurseSignImg || '')
            : signatureModal?.role === 'DUTY_NURSE' || signatureModal?.role === 'NURSE'
            ? (() => {
                const targetNurseRaw = signatureModal?.nurseName || formData.dutyNurse || 'Staff Nurse';
                const activeNurse = targetNurseRaw
                  .replace(/^Sr\.?\s*/i, '')
                  .replace(/\(RN\)/i, '')
                  .replace(/Staff Nurse/i, '')
                  .trim() || 'Staff Nurse';

                // Strictly check signature map for this specific nurse
                let s = formData.nurseSignatureMap?.[activeNurse] || formData.nurseSignatureMap?.[targetNurseRaw] || '';

                // If not found in map, check browser localStorage bank for this specific nurse
                if (!s && typeof window !== 'undefined') {
                  try {
                    const bank = JSON.parse(localStorage.getItem('hospital_nurse_signatures') || '{}');
                    s = bank[activeNurse] || bank[targetNurseRaw] || '';
                  } catch (_) {}
                }

                // Strictly return this nurse's own signature or empty string '' so canvas opens completely clean/blank
                return s;
              })()
            : formData.consultantSignImg
        }
      />
    </div>
  );
}
