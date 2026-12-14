'use client';

import { useState, useEffect, useMemo, useCallback, useRef, Suspense } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { format } from 'date-fns';
import {
  ArrowLeft, MessageSquare, Stethoscope, Activity, FlaskConical,
  Pill, Clipboard, Save, CheckCircle, X, Download, Maximize2,
  Paperclip, Eye, Sparkles, Plus, ChevronRight, Thermometer,
  Heart, Wind, Droplets, Weight, TestTube2, ClipboardList, FileText,
  Printer, Mail, Search, Check, Edit2, Trash2, Info, ChevronDown, Bed, ShieldAlert,
  Send, Loader2, Clock
} from 'lucide-react';
// Client-safe dynamic toast to prevent Next.js SSR vendor-chunk missing module errors
const toast = {
  success: (msg: string, opts?: any) => {
    if (typeof window !== 'undefined') {
      import('sonner').then(m => m.toast.success(msg, opts)).catch(() => {});
    }
  },
  error: (msg: string, opts?: any) => {
    if (typeof window !== 'undefined') {
      import('sonner').then(m => m.toast.error(msg, opts)).catch(() => {});
    }
  },
  info: (msg: string, opts?: any) => {
    if (typeof window !== 'undefined') {
      import('sonner').then(m => m.toast.info(msg, opts)).catch(() => {});
    }
  },
  warning: (msg: string, opts?: any) => {
    if (typeof window !== 'undefined') {
      import('sonner').then(m => m.toast.warning(msg, opts)).catch(() => {});
    }
  },
};
import InvestigationInlineView from '@/app/components/op/InvestigationInlineView';
import PrescriptionInlineView from '@/app/components/op/PrescriptionInlineView';
import ConfirmDialog from '@/app/components/ConfirmDialog';
import FollowUpBanner from '@/app/components/followup/FollowUpBanner';
import AIAssistButton from '@/app/components/ai/AIAssistButton';
import ChiefComplaintPicklistModal from '@/app/components/op/ChiefComplaintPicklistModal';
import DiagnosisPicklistModal from '@/app/components/op/DiagnosisPicklistModal';
import OPCaseSheetPrintModal from '@/app/components/op/OPCaseSheetPrintModal';
import ClinicalRichTextEditor from '@/app/components/clinical/ClinicalRichTextEditor';
import { ICD10_MASTER_DATA, searchICD10InMemory, type ICD10Entry } from '@/lib/data/icd10-catalog';
import { TREATMENT_MASTER_CATALOG, type TreatmentItem, type AdvisedTreatmentItem } from '@/lib/data/treatment-catalog';
import DiagnosticResultsSummary from '@/app/components/op/treatment/DiagnosticResultsSummary';
import { OPCaseSheetData } from '@/lib/reports/op-case-sheet-generator';
import { OPCaseSheetConfig, DEFAULT_OP_CASESHEET_CONFIG } from '@/lib/config/op-casesheet-config';
import { opVisitService } from '@/lib/services/op-visit.service';
import { authService } from '@/lib/services/auth.service';
import { canAccessDoctorCaseSheet, canEditDoctorCaseSheet } from '@/lib/permissions';
import {
  type MedicalHistoryData,
  type MedicationItem,
  type AllergyItem
} from '@/app/components/op/OPPatientMedicalRecordSection';
import {
  type StructuredDiagnosis,
  getRecommendedTestsForDiagnoses
} from '@/lib/clinical/diagnosis-recommendations';

// Helper to map OP Registration disease names to Case Sheet abbreviations
const mapDiseaseToCode = (name: string): string | null => {
  const s = name.toLowerCase().trim();
  if (s === 'diabetes' || s === 'dm' || s.includes('diabetes')) return 'DM';
  if (s === 'hypertension' || s === 'htn' || s.includes('hypertension') || s.includes('bp')) return 'HTN';
  if (s === 'epilepsy' || s === 'seizures' || s === 'seizure') return 'Seizures';
  if (s.includes('thyroid')) return 'Thyroid';
  if (s === 'coronary artery disease' || s === 'cad' || s.includes('coronary')) return 'CAD';
  if (s === 'chronic kidney disease' || s === 'ckd' || s.includes('kidney')) return 'CKD';
  if (s.includes('asthma') || s.includes('copd') || s.includes('bronchial')) return 'COPD/BA';
  if (s.includes('cva') || s.includes('tia') || s.includes('stroke')) return 'CVA/TIA';
  return null;
};

function cleanDoctorNotes(text: string | null | undefined): string {
  if (!text) return '';
  // Split on [LAB REPORT - and strip any automated lab dumps
  const chunks = text.split(/(?=\[LAB REPORT -)/g);
  const kept = chunks.map(chunk => {
    if (chunk.startsWith('[LAB REPORT -')) {
      const parts = chunk.split(/\n\n+/);
      return parts.slice(1).join('\n\n').trim();
    }
    return chunk.trim();
  }).filter(Boolean);
  return kept.join('\n\n').trim();
}

// ICD-10 Standard Treatment & Procedure Bundling mapping
const capitalizeFirstLetter = (val: any): string => {
  if (!val) return '';
  const str = String(val).trim();
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
};

const getRecommendedTreatmentsForDiagnoses = (diagnoses: StructuredDiagnosis[]) => {
  const map: { conditionMatch: string[]; treatmentName: string; defaultQty: number; rate: number }[] = [
    { conditionMatch: ['back pain', 'spondylosis', 'm54', 'm47'], treatmentName: 'Physiotherapy - Lumbar Traction', defaultQty: 5, rate: 350 },
    { conditionMatch: ['back pain', 'spondylosis', 'm54', 'm47', 'osteoarthritis', 'm17'], treatmentName: 'Physiotherapy - Ultrasonic Therapy (UST)', defaultQty: 5, rate: 250 },
    { conditionMatch: ['cervical', 'neck', 'm50'], treatmentName: 'Physiotherapy - Cervical Traction', defaultQty: 5, rate: 300 },
    { conditionMatch: ['stroke', 'cva', 'hemiplegia', 'i63'], treatmentName: 'Neuro Rehabilitation & Gait Training', defaultQty: 10, rate: 500 },
    { conditionMatch: ['fracture', 'wound', 'injury', 's00', 't98'], treatmentName: 'Wound Dressing (Aseptic)', defaultQty: 1, rate: 150 },
    { conditionMatch: ['asthma', 'bronchitis', 'copd', 'j45'], treatmentName: 'Nebulization Therapy (Per Sitting)', defaultQty: 2, rate: 100 },
  ];

  const results: { treatmentName: string; defaultQty: number; rate: number; forCondition: string }[] = [];
  const seen = new Set<string>();

  diagnoses.forEach(diag => {
    const text = `${diag.code} ${diag.description} ${diag.section}`.toLowerCase();
    map.forEach(item => {
      if (item.conditionMatch.some(k => text.includes(k))) {
        if (!seen.has(item.treatmentName)) {
          seen.add(item.treatmentName);
          results.push({
            treatmentName: item.treatmentName,
            defaultQty: item.defaultQty,
            rate: item.rate,
            forCondition: diag.code || diag.description
          });
        }
      }
    });
  });

  return results;
};

type TabKey = 'casesheet' | 'investigation' | 'lab_report' | 'diagnosis' | 'prescription' | 'treatment';

const TABS: { key: TabKey; label: string; icon: any }[] = [
  { key: 'casesheet',     label: 'OP Case Sheet', icon: ClipboardList },
  { key: 'investigation', label: 'Investigation', icon: FlaskConical },
  { key: 'lab_report',    label: 'Lab Report',    icon: FileText },
  { key: 'diagnosis',     label: 'Diagnosis',     icon: Stethoscope },
  { key: 'prescription',  label: 'Prescription',  icon: Pill },
  { key: 'treatment',     label: 'Treatment',     icon: Activity },
];

function OPVisitDetailsContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnUrl = searchParams.get('returnUrl');

  const [visit, setVisit] = useState<any>(null);
  const [patientVisits, setPatientVisits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(() => {
    try {
      return authService.getCurrentUser();
    } catch (e) {
      return null;
    }
  });

  useEffect(() => {
    fetch('/api/auth/me')
      .then(res => res.json())
      .then(res => {
        if (res.success && res.user) {
          setCurrentUser(res.user);
        }
      })
      .catch(() => {});
  }, []);
  const [savingConsultation, setSavingConsultation] = useState(false);
  const [expandedImage, setExpandedImage] = useState<string | null>(null);
  const [showCompleteConfirm, setShowCompleteConfirm] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('casesheet');
  const [showPrintModal, setShowPrintModal] = useState(false);

  // Modals state
  const [showComplaintPicklist, setShowComplaintPicklist] = useState(false);
  const [showDiagnosisPicklist, setShowDiagnosisPicklist] = useState(false);
  const [complaintDurationVal, setComplaintDurationVal] = useState('3');
  const [complaintDurationUnit, setComplaintDurationUnit] = useState('Days');

  // ── Structured ICD-10 Diagnoses (matching Image 1 & 2) ──
  const [icd10Diagnoses, setIcd10Diagnoses] = useState<StructuredDiagnosis[]>([]);
  const [icd10Input, setIcd10Input] = useState('');
  const [selectedIcd10Item, setSelectedIcd10Item] = useState<ICD10Entry | null>(null);
  const [additionalFindingsInput, setAdditionalFindingsInput] = useState('');
  const [editingFindingId, setEditingFindingId] = useState<string | null>(null);
  const [editingFindingText, setEditingFindingText] = useState('');
  const [icd10SearchResults, setIcd10SearchResults] = useState<ICD10Entry[]>([]);
  const [showIcd10Dropdown, setShowIcd10Dropdown] = useState(false);

  // ── Advised Treatments (matching Image 3 & 4) ──
  const [advisedTreatments, setAdvisedTreatments] = useState<AdvisedTreatmentItem[]>([]);
  const [selectedTreatmentName, setSelectedTreatmentName] = useState('Physiotherapy');
  const [treatmentQuantity, setTreatmentQuantity] = useState<number>(1);
  const [treatmentNotes, setTreatmentNotes] = useState('');
  const [treatmentExpectedDate, setTreatmentExpectedDate] = useState('');

  // Clinical History & Alerts (Auto-synced from OP Registration)
  const [prescribedMedications, setPrescribedMedications] = useState<any[]>([]);

  // Case Sheet Form Fields (Common Universal Outpatient Layout)
  const [smoking, setSmoking] = useState<boolean | null>(null);
  const [alcohol, setAlcohol] = useState<boolean | null>(null);
  const [allergy, setAllergy] = useState<boolean | null>(null);
  const [allergyDetails, setAllergyDetails] = useState('');
  const [comorbidities, setComorbidities] = useState<string[]>([]);
  const [conditionDurations, setConditionDurations] = useState<Record<string, string>>({});
  const [newComorbidityInput, setNewComorbidityInput] = useState('');
  const [showAddComorbidity, setShowAddComorbidity] = useState(false);
  const [duration, setDuration] = useState('');
  const [pastSurgeries, setPastSurgeries] = useState('');
  const [familyHistory, setFamilyHistory] = useState('');
  const [regularMedicationsText, setRegularMedicationsText] = useState('');

  // Dynamic OP Case Sheet Configuration & Dynamic Field States
  const [caseSheetConfig, setCaseSheetConfig] = useState<OPCaseSheetConfig>(DEFAULT_OP_CASESHEET_CONFIG);
  const [examinationState, setExaminationState] = useState<Record<string, boolean>>({});
  const [investigationsState, setInvestigationsState] = useState<Record<string, string>>({});
  const [systemicState, setSystemicState] = useState<Record<string, string>>({});
  const [vitalsState, setVitalsState] = useState<Record<string, string>>({});
  const [vitalsOptionsState, setVitalsOptionsState] = useState<Record<string, string[]>>({});

  // General Physical Examination (On Examination Checkboxes - All UNTICKED by default)
  const [conscious, setConscious] = useState(false);
  const [drowsy, setDrowsy] = useState(false);
  const [oriented, setOriented] = useState(false);
  const [disoriented, setDisoriented] = useState(false);
  const [febrile, setFebrile] = useState(false);
  const [afebrile, setAfebrile] = useState(false);
  const [pallor, setPallor] = useState(false);
  const [icterus, setIcterus] = useState(false);
  const [cyanosis, setCyanosis] = useState(false);
  const [clubbing, setClubbing] = useState(false);
  const [lymphadenopathy, setLymphadenopathy] = useState(false);
  const [edema, setEdema] = useState(false);
  const [hydration, setHydration] = useState<'Fair' | 'Poor' | ''>('');

  // Vitals Modifiers (Default: R, UL, Sitting, RA)
  const [bpArm, setBpArm] = useState<'R' | 'L' | ''>('R');
  const [bpExtremity, setBpExtremity] = useState<'UL' | 'LL' | ''>('UL');
  const [bpPosition, setBpPosition] = useState<'Sitting' | 'Supine' | ''>('Sitting');
  const [spo2Source, setSpo2Source] = useState<'RA' | 'O2' | ''>('RA');
  const [spo2FlowRate, setSpo2FlowRate] = useState('');

  // Systemic Examination (Predefined clinical defaults, editable anytime)
  const [cvs, setCvs] = useState('S1, S2 heard, no murmurs');
  const [rs, setRs] = useState('Bilateral vesicular breath sounds');
  const [pa, setPa] = useState('Soft, non-tender, no organomegaly');
  const [gcsE, setGcsE] = useState('4');
  const [gcsV, setGcsV] = useState('5');
  const [gcsM, setGcsM] = useState('6');
  const [movingAll4Limbs, setMovingAll4Limbs] = useState(true);
  const [pupilsR, setPupilsR] = useState('3');
  const [pupilsL, setPupilsL] = useState('3');
  const [pupilsRRtl, setPupilsRRtl] = useState(true);
  const [pupilsLRtl, setPupilsLRtl] = useState(true);
  const [systemicNotes, setSystemicNotes] = useState('');

  // Investigations Grid (17 Parameters)
  const [invHb, setInvHb] = useState('');
  const [invTlc, setInvTlc] = useState('');
  const [invPlt, setInvPlt] = useState('');
  const [invUrea, setInvUrea] = useState('');
  const [invCreat, setInvCreat] = useState('');
  const [invEgfr, setInvEgfr] = useState('');
  const [invNa, setInvNa] = useState('');
  const [invK, setInvK] = useState('');
  const [invHco3, setInvHco3] = useState('');
  const [invRbs, setInvRbs] = useState('');
  const [invFbs, setInvFbs] = useState('');
  const [invPpbs, setInvPpbs] = useState('');
  const [invHba1c, setInvHba1c] = useState('');
  const [invEcg, setInvEcg] = useState('');
  const [invTchol, setInvTchol] = useState('');
  const [invTgl, setInvTgl] = useState('');
  const [invLdl, setInvLdl] = useState('');
  const [invOthers, setInvOthers] = useState('');
  const [reviewDate, setReviewDate] = useState('');

  // Auto-save & save-on-exit state & refs
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [lastSavedTime, setLastSavedTime] = useState<Date | null>(null);

  const latestPayloadRef = useRef<any>(null);
  const latestVisitIdRef = useRef<string | null>(null);
  const isDirtyRef = useRef<boolean>(false);
  const initialLoadedRef = useRef<boolean>(false);
  const lastSavedPayloadStrRef = useRef<string>('');
  const isSavingRef = useRef<boolean>(false);
  const hasPendingLocalDraftRef = useRef<boolean>(false);
  const performSaveConsultationRef = useRef<((opts?: { silent?: boolean; isAutoSave?: boolean }) => Promise<boolean>) | null>(null);

  const handleNavigateBack = useCallback(async () => {
    if (isDirtyRef.current && performSaveConsultationRef.current) {
      await performSaveConsultationRef.current({ silent: true });
    } else if (isSavingRef.current) {
      let count = 0;
      while (isSavingRef.current && count < 10) {
        await new Promise(r => setTimeout(r, 100));
        count++;
      }
    }
    if (returnUrl) {
      router.push(returnUrl);
    } else {
      router.push('/op/visits');
    }
  }, [returnUrl, router]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName)) return;
      if (e.key === 'Escape') {
        if (expandedImage) { setExpandedImage(null); return; }
        if (showPrintModal) { setShowPrintModal(false); return; }
        if (showCompleteConfirm) { setShowCompleteConfirm(false); return; }
        handleNavigateBack();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [expandedImage, showPrintModal, showCompleteConfirm, handleNavigateBack]);

  useEffect(() => {
    fetchCurrentUser();
    fetchVisitDetails();
  }, [params.id]);

  const liveLabSyncInFlightRef = useRef(false);

  const applyCompletedLabAutoFill = useCallback((diagnosticOrders: any[]) => {
    const normKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9+]/g, '');
    const matchInvKey = (rawLabel: string): string | null => {
      const n = normKey(rawLabel);
      if (!n) return null;
      if (n === 'hb' || n.includes('haemoglobin') || n.includes('hemoglobin')) return 'hb';
      if (n === 'tlc' || n.includes('totalwbc') || n === 'wbc' || n.includes('wbccount') || n.includes('leucocyte') || n.includes('leukocyte')) return 'tlc';
      if (n === 'plt' || n.includes('platelet')) return 'plt';
      if (n === 'urea' || n.includes('bloodurea') || n === 'bun') return 'urea';
      if (n === 'creat' || n.includes('creatinine') || n === 'screat') return 'creat';
      if (n.includes('egfr')) return 'egfr';
      if (n === 'na' || n === 'na+' || n.includes('sodium')) return 'na';
      if (n === 'k' || n === 'k+' || n.includes('potassium')) return 'k';
      if (n.includes('hco3') || n.includes('bicarbonate')) return 'hco3';
      if (n === 'rbs' || n.includes('randombloodsugar') || n.includes('randomglucose')) return 'rbs';
      if (n === 'fbs' || n.includes('fastingbloodsugar') || n.includes('fastingglucose')) return 'fbs';
      if (n === 'ppbs' || n.includes('postprandial') || n.includes('ppbloodsugar')) return 'ppbs';
      if (n.includes('hba1c') || n.includes('glycatedh')) return 'hba1c';
      if (n === 'ecg' || n.includes('electrocardiogram')) return 'ecg';
      if (n === 'tchol' || n.includes('totalcholesterol') || n.includes('cholesteroltotal')) return 'tchol';
      if (n === 'tgl' || n.includes('triglyceride')) return 'tgl';
      if (n === 'ldl' || n.includes('ldlcholesterol')) return 'ldl';
      return null;
    };

    const autoInv: Record<string, string> = {};
    for (const order of (diagnosticOrders || [])) {
      for (const item of (order.items || [])) {
        if (String(item.status || '').toUpperCase() !== 'COMPLETED' || !item.result) continue;
        const testLabel = item.bodyPart && item.bodyPart !== 'N/A' ? item.bodyPart : (item.scanType || '');
        let parsed: any = null;
        if (typeof item.result === 'object') {
          parsed = item.result;
        } else if (typeof item.result === 'string') {
          const t = item.result.trim();
          if (t.startsWith('{') && t.endsWith('}')) {
            try { parsed = JSON.parse(t); } catch { parsed = { text: t }; }
          } else {
            parsed = { text: t };
          }
        }
        if (!parsed) continue;

        if (Array.isArray(parsed.parameters)) {
          for (const p of parsed.parameters) {
            const val = p?.value !== undefined && p?.value !== null ? String(p.value).trim() : '';
            if (!val) continue;
            const k = matchInvKey(String(p.name || ''));
            if (k && !autoInv[k]) autoInv[k] = val;
          }
        }
        for (const [rawK, rawV] of Object.entries(parsed)) {
          if (['parameters', 'findings', 'impression', 'summary', 'attachmentUrl', 'completedDate', 'scanType', 'testName', 'patientName', 'bodyPart', 'text'].includes(rawK)) continue;
          if (typeof rawV === 'object' || rawV === null || rawV === undefined) continue;
          const val = String(rawV).trim();
          if (!val) continue;
          const k = matchInvKey(rawK);
          if (k && !autoInv[k]) autoInv[k] = val;
        }
        const singleKey = matchInvKey(testLabel);
        if (singleKey && !autoInv[singleKey]) {
          const fallbackVal = singleKey === 'ecg'
            ? (parsed.impression || parsed.findings || parsed.text || '')
            : (parsed.text || parsed.impression || parsed.findings || '');
          if (String(fallbackVal).trim()) {
            autoInv[singleKey] = String(fallbackVal).trim();
          }
        }
      }
    }

    if (Object.keys(autoInv).length === 0) return;
    setInvestigationsState(prev => {
      const next: Record<string, any> = { ...autoInv };
      Object.keys(prev || {}).forEach((k) => {
        if (prev[k] !== undefined && prev[k] !== null && String(prev[k]).trim() !== '') {
          next[k] = prev[k];
        }
      });
      return next;
    });
    if (autoInv.hb) setInvHb(prev => prev || autoInv.hb);
    if (autoInv.tlc) setInvTlc(prev => prev || autoInv.tlc);
    if (autoInv.plt) setInvPlt(prev => prev || autoInv.plt);
    if (autoInv.urea) setInvUrea(prev => prev || autoInv.urea);
    if (autoInv.creat) setInvCreat(prev => prev || autoInv.creat);
    if (autoInv.egfr) setInvEgfr(prev => prev || autoInv.egfr);
    if (autoInv.na) setInvNa(prev => prev || autoInv.na);
    if (autoInv.k) setInvK(prev => prev || autoInv.k);
    if (autoInv.hco3) setInvHco3(prev => prev || autoInv.hco3);
    if (autoInv.rbs) setInvRbs(prev => prev || autoInv.rbs);
    if (autoInv.fbs) setInvFbs(prev => prev || autoInv.fbs);
    if (autoInv.ppbs) setInvPpbs(prev => prev || autoInv.ppbs);
    if (autoInv.hba1c) setInvHba1c(prev => prev || autoInv.hba1c);
    if (autoInv.ecg) setInvEcg(prev => prev || autoInv.ecg);
    if (autoInv.tchol) setInvTchol(prev => prev || autoInv.tchol);
    if (autoInv.tgl) setInvTgl(prev => prev || autoInv.tgl);
    if (autoInv.ldl) setInvLdl(prev => prev || autoInv.ldl);
  }, []);

  // Surgical live-sync for lab reports & order statuses without overwriting unsaved clinical form text
  const syncLiveLabOrders = useCallback(async () => {
    const visitId = params.id as string;
    if (!visitId || liveLabSyncInFlightRef.current) return;
    liveLabSyncInFlightRef.current = true;
    try {
      const freshVisit = await opVisitService.getVisitById(visitId, { fresh: true });
      if (!freshVisit) return;
      const freshOrders = (freshVisit as any).diagnosticOrders || [];
      setVisit((prev: any) => prev ? {
        ...prev,
        status: freshVisit.status,
        currentStation: (freshVisit as any).currentStation,
        diagnosticOrders: freshOrders,
        bills: (freshVisit as any).bills ?? prev.bills,
        paymentRequests: (freshVisit as any).paymentRequests ?? prev.paymentRequests,
      } : prev);
      applyCompletedLabAutoFill(freshOrders);
    } catch {
      // Background sync failure is non-fatal
    } finally {
      liveLabSyncInFlightRef.current = false;
    }
  }, [params.id, applyCompletedLabAutoFill]);

  const hasPendingLabItems = useMemo(() => {
    return ((visit as any)?.diagnosticOrders || []).some((o: any) =>
      (o.items || []).some((it: any) => {
        const st = String(it.status || '').toUpperCase();
        return st !== 'COMPLETED' && st !== 'CANCELLED';
      })
    );
  }, [visit]);

  useEffect(() => {
    const shouldLivePoll =
      activeTab === 'lab_report' ||
      activeTab === 'investigation' ||
      hasPendingLabItems;

    if (!shouldLivePoll) return;

    if (activeTab === 'lab_report' || activeTab === 'investigation') {
      syncLiveLabOrders();
    }

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      syncLiveLabOrders();
    }, 5000);

    const handleResumeSync = () => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        syncLiveLabOrders();
      }
    };
    window.addEventListener('focus', handleResumeSync);
    document.addEventListener('visibilitychange', handleResumeSync);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleResumeSync);
      document.removeEventListener('visibilitychange', handleResumeSync);
    };
  }, [activeTab, hasPendingLabItems, syncLiveLabOrders]);

  const fetchCurrentUser = async () => {
    try {
      const user = authService.getCurrentUser();
      if (user) setCurrentUser(user);
    } catch (error) {
      console.error('Error fetching user:', error);
    }
  };

  const fetchCaseSheetConfig = async () => {
    try {
      const configRes = await fetch('/api/admin/hospital-settings');
      const configJson = await configRes.json();
      if (configJson.success && configJson.data?.op_casesheet_config) {
        setCaseSheetConfig(configJson.data.op_casesheet_config);
      }
    } catch (err) {
      console.warn('Could not fetch dynamic case sheet config; using defaults:', err);
    }
  };

  const fetchVisitDetails = async () => {
    try {
      await fetchCaseSheetConfig();

      const visitData = await opVisitService.getVisitById(params.id as string, { fresh: true });
      if (visitData) {
        const cleanId = visitData.id;
        let syncedDraft: any = null;
        try {
          if (visitData.status === 'COMPLETED') {
            localStorage.removeItem(`hms_casesheet_draft_${cleanId}`);
          } else {
            const rawDraft = localStorage.getItem(`hms_casesheet_draft_${cleanId}`);
            if (rawDraft) {
              const parsedDraft = JSON.parse(rawDraft);
              if (parsedDraft && parsedDraft.updatedAt && parsedDraft.payload) {
                const serverUpdatedAt = visitData.updatedAt ? new Date(visitData.updatedAt).getTime() : 0;
                // Apply local un-synced draft if it is newer than the persisted DB record
                if (parsedDraft.updatedAt > serverUpdatedAt) {
                  syncedDraft = parsedDraft.payload;
                } else {
                  localStorage.removeItem(`hms_casesheet_draft_${cleanId}`);
                }
              }
            }
          }
        } catch {}

        const effectiveVisitData = syncedDraft
          ? {
              ...visitData,
              ...(syncedDraft.chiefComplaint !== undefined ? { chiefComplaint: syncedDraft.chiefComplaint } : {}),
              ...(syncedDraft.diagnosis !== undefined ? { diagnosis: syncedDraft.diagnosis } : {}),
              ...(syncedDraft.postDiagnosticSummary !== undefined ? { postDiagnosticSummary: syncedDraft.postDiagnosticSummary } : {}),
              ...(syncedDraft.weight !== undefined ? { weight: syncedDraft.weight } : {}),
              ...(syncedDraft.height !== undefined ? { height: syncedDraft.height } : {}),
              ...(syncedDraft.bloodPressure !== undefined ? { bloodPressure: syncedDraft.bloodPressure } : {}),
              ...(syncedDraft.pulseRate !== undefined ? { pulseRate: syncedDraft.pulseRate } : {}),
              ...(syncedDraft.respiratoryRate !== undefined ? { respiratoryRate: syncedDraft.respiratoryRate } : {}),
              ...(syncedDraft.saturation !== undefined ? { saturation: syncedDraft.saturation } : {}),
              ...(syncedDraft.temperature !== undefined ? { temperature: syncedDraft.temperature } : {}),
              ...(syncedDraft.notes !== undefined ? { notes: syncedDraft.notes } : {}),
            }
          : visitData;

        const cleanedSummary = cleanDoctorNotes(effectiveVisitData.postDiagnosticSummary);

        // Parse structured notes if present
        let notesData: any = {};
        if (effectiveVisitData.notes) {
          try {
            if (typeof effectiveVisitData.notes === 'string' && effectiveVisitData.notes.trim().startsWith('{')) {
              notesData = JSON.parse(effectiveVisitData.notes);
            }
          } catch (e) {}
        }

        const effRespRate = (effectiveVisitData as any).respiratoryRate 
          || notesData.respiratoryRate 
          || notesData.vitals?.respiratoryRate 
          || '';

        setVisit({ 
          ...effectiveVisitData, 
          respiratoryRate: effRespRate,
          postDiagnosticSummary: cleanedSummary 
        });

        // Restore structured ICD-10 diagnoses and advised treatments saved in notes
        hasPendingLocalDraftRef.current = Boolean(syncedDraft);
        if (Array.isArray(notesData.icd10Diagnoses)) {
          setIcd10Diagnoses(notesData.icd10Diagnoses);
        }
        if (Array.isArray(notesData.advisedTreatments)) {
          setAdvisedTreatments(notesData.advisedTreatments);
        }

        const p = visitData.patient || {};
        const hist = Array.isArray(p.medicalHistory) ? (p.medicalHistory[0] || {}) : (p.medicalHistory || {});
        const pPreExistingStr = hist.preExistingDiseases || '';
        const preExistingList = pPreExistingStr.split(',').map((s: string) => s.trim()).filter(Boolean);

        // Map registration disease names to Case Sheet codes or clean condition names (exclude habits & allergy)
        const mappedCodes: string[] = [];
        preExistingList.forEach((disease: string) => {
          const dLower = disease.toLowerCase().trim();
          if (dLower.includes('smoking') || dLower.includes('tobacco') || dLower.includes('alcohol') || dLower === 'allergy') {
            return;
          }
          const code = mapDiseaseToCode(disease);
          if (code) {
            mappedCodes.push(code);
          } else {
            mappedCodes.push(disease);
          }
        });

        // Set Co-morbidities: use explicitly saved Case Sheet list when present, otherwise seed from registration
        const hasSavedComorbidities = Array.isArray(notesData.comorbidities);
        const savedComorbidities: string[] = hasSavedComorbidities ? notesData.comorbidities : [];
        const cleanSaved = savedComorbidities.filter((c: string) => c !== 'OTHERS' && c.toLowerCase() !== 'allergy');
        const cleanMapped = mappedCodes.filter((c: string) => c !== 'OTHERS' && c.toLowerCase() !== 'allergy');
        const mergedComorbidities: string[] = hasSavedComorbidities ? Array.from(new Set(cleanSaved)) : Array.from(new Set(cleanMapped));
        setComorbidities(mergedComorbidities);

        // Auto-detect Smoking from OP Registration or saved notes
        let hasSmoking: boolean | null = null;
        if (notesData.smoking !== undefined && notesData.smoking !== null) {
          hasSmoking = notesData.smoking;
        } else if (preExistingList.some((s: string) => s.toLowerCase().includes('smoking') || s.toLowerCase().includes('tobacco'))) {
          hasSmoking = true;
        } else if (pPreExistingStr) {
          hasSmoking = false;
        }
        setSmoking(hasSmoking);

        // Auto-detect Alcohol from OP Registration or saved notes
        let hasAlcohol: boolean | null = null;
        if (notesData.alcohol !== undefined && notesData.alcohol !== null) {
          hasAlcohol = notesData.alcohol;
        } else if (preExistingList.some((s: string) => s.toLowerCase().includes('alcohol'))) {
          hasAlcohol = true;
        } else if (pPreExistingStr) {
          hasAlcohol = false;
        }
        setAlcohol(hasAlcohol);

        // Auto-detect Allergies from OP Registration or saved notes
        const patientAllergies = p.allergies || [];
        let hasAllergy: boolean | null = null;
        let allgDetails = '';
        if (notesData.allergy !== undefined && notesData.allergy !== null) {
          hasAllergy = notesData.allergy;
          allgDetails = notesData.allergyDetails || '';
        } else if (patientAllergies.length > 0) {
          hasAllergy = true;
          allgDetails = patientAllergies.map((a: any) => `${a.allergenName}${a.severity ? ` (${a.severity})` : ''}${a.reaction ? `: ${a.reaction}` : ''}`).join(', ');
        } else if (p.id) {
          hasAllergy = false;
        }
        setAllergy(hasAllergy);
        setAllergyDetails(allgDetails);

        // Check hist.notes for structured clinical notes saved from Nurse Triage
        let histNotes: any = {};
        if (hist.notes) {
          try {
            if (typeof hist.notes === 'string' && hist.notes.trim().startsWith('{')) {
              histNotes = JSON.parse(hist.notes);
            }
          } catch {}
        }

        // Individual condition durations from Triage or notes (support both Record<string,string> and legacy [{c,d}] array)
        let initDurations: Record<string, string> = {};
        if (Array.isArray(notesData.conditionDurations)) {
          notesData.conditionDurations.forEach((item: any) => {
            if (item && typeof item === 'object' && item.c && item.d !== undefined) {
              initDurations[String(item.c)] = String(item.d);
            }
          });
        } else if (notesData.conditionDurations && typeof notesData.conditionDurations === 'object') {
          initDurations = { ...notesData.conditionDurations };
        } else if (Array.isArray(histNotes.conditionDurations)) {
          histNotes.conditionDurations.forEach((item: any) => {
            if (item && typeof item === 'object' && item.c && item.d !== undefined) {
              initDurations[String(item.c)] = String(item.d);
            }
          });
        } else if (histNotes.conditionDurations && typeof histNotes.conditionDurations === 'object') {
          initDurations = { ...histNotes.conditionDurations };
        }

        // Duration of co-morbidities from Triage or notes
        const initialDuration = notesData.duration 
          || histNotes.duration 
          || '';
        let cleanDuration = initialDuration;
        if (mergedComorbidities.length === 1 && cleanDuration) {
          const prefixRegex = new RegExp(`^${mergedComorbidities[0]}[:\\-\\s]+`, 'i');
          cleanDuration = cleanDuration.replace(prefixRegex, '').trim();
        }
        setDuration(cleanDuration);

        // Parse legacy duration if conditionDurations is empty
        if (initialDuration && Object.keys(initDurations).length === 0) {
          if (initialDuration.includes(':')) {
            initialDuration.split(',').forEach((part: string) => {
              const [k, v] = part.split(':').map((s: string) => s.trim());
              if (k && v) initDurations[k] = v;
            });
          } else if (mergedComorbidities.length === 1) {
            initDurations[mergedComorbidities[0]] = initialDuration;
          }
        }
        setConditionDurations(initDurations);

        // Past Surgeries from OP Registration, Triage, or notes
        const initialPastSurgeries = notesData.pastSurgeries !== undefined
          ? String(notesData.pastSurgeries || '')
          : ((histNotes.pastSurgeries && histNotes.pastSurgeries.trim())
            || hist.pastSurgeries
            || (hist.hasPastSurgeries === false ? 'None' : ''));
        setPastSurgeries(initialPastSurgeries || '');

        // Family Medical History from OP Registration, Triage, or notes
        const initialFamilyHistory = notesData.familyHistory !== undefined
          ? String(notesData.familyHistory || '')
          : ((histNotes.familyHistory && histNotes.familyHistory.trim())
            || hist.familyMedicalHistory
            || '');
        setFamilyHistory(initialFamilyHistory || '');

        // Regular Medications from OP Registration, Triage, or notes (one per line)
        const patientMeds = p.regularMedications || [];
        const medsSummary = patientMeds
          .map((m: any, idx: number) => `${idx + 1}. ${m.medicationName}${m.dosage ? ` ${m.dosage}` : ''}${m.frequency ? ` (${m.frequency})` : ''}`)
          .filter(Boolean)
          .join('\n');
        const initialMeds = notesData.regularMedications !== undefined
          ? String(notesData.regularMedications || '')
          : ((histNotes.regularMedications && histNotes.regularMedications.trim())
            || medsSummary
            || '');
        setRegularMedicationsText(initialMeds || '');

        // Dynamic Examination State
        const ex = notesData.examination || {};
        setExaminationState(ex);
        setHydration(ex.hydration || '');
        setConscious(ex.conscious === true);
        setDrowsy(ex.drowsy === true);
        setOriented(ex.oriented === true);
        setDisoriented(ex.disoriented === true);
        setFebrile(ex.febrile === true);
        setAfebrile(ex.afebrile === true);
        setPallor(ex.pallor === true);
        setIcterus(ex.icterus === true);
        setCyanosis(ex.cyanosis === true);
        setClubbing(ex.clubbing === true);
        setLymphadenopathy(ex.lymphadenopathy === true);
        setEdema(ex.edema === true);

        // Vitals (Only set if explicitly saved, otherwise empty)
        const vt = notesData.vitals || {};
        const mergedVitals = { ...(vt.customVitals || vt || {}) };
        if (effRespRate && !mergedVitals.respiratoryRate) {
          mergedVitals.respiratoryRate = effRespRate;
        }
        setVitalsState(mergedVitals);
        setVitalsOptionsState(vt.selectedOptions || {});
        setBpArm(vt.bpArm || 'R');
        setBpExtremity(vt.bpExtremity || 'UL');
        setBpPosition(vt.bpPosition || 'Sitting');
        setSpo2Source(vt.spo2Source || 'RA');
        setSpo2FlowRate(vt.spo2FlowRate || '');

        // Systemic Exam (Use saved values if present, otherwise predefined normal defaults)
        const sx = notesData.systemicExam || {};
        const capSx: Record<string, any> = {};
        Object.keys(sx).forEach(k => {
          if (typeof sx[k] === 'string') {
            capSx[k] = capitalizeFirstLetter(sx[k]);
          } else {
            capSx[k] = sx[k];
          }
        });
        const resolvedCvs = sx.cvs !== undefined ? capitalizeFirstLetter(sx.cvs) : capitalizeFirstLetter('S1, S2 heard, no murmurs');
        const resolvedRs = sx.rs !== undefined ? capitalizeFirstLetter(sx.rs) : capitalizeFirstLetter('Bilateral vesicular breath sounds');
        const resolvedPa = sx.pa !== undefined ? capitalizeFirstLetter(sx.pa) : capitalizeFirstLetter('Soft, non-tender, no organomegaly');
        setSystemicState({
          ...capSx,
          cvs: resolvedCvs,
          rs: resolvedRs,
          pa: resolvedPa,
        });
        setCvs(resolvedCvs);
        setRs(resolvedRs);
        setPa(resolvedPa);
        const cns = sx.cns || {};
        const hasSavedCns = Boolean(sx.cns);
        setGcsE(cns.gcsE || (hasSavedCns ? '' : '4'));
        setGcsV(cns.gcsV || (hasSavedCns ? '' : '5'));
        setGcsM(cns.gcsM || (hasSavedCns ? '' : '6'));
        setMovingAll4Limbs(hasSavedCns ? cns.movingAll4Limbs === true : true);
        setPupilsR(cns.pupilsR || (hasSavedCns ? '' : '3'));
        setPupilsL(cns.pupilsL || (hasSavedCns ? '' : '3'));
        setPupilsRRtl(hasSavedCns ? cns.pupilsRRtl === true : true);
        setPupilsLRtl(hasSavedCns ? cns.pupilsLRtl === true : true);
        setSystemicNotes(sx.notes || '');
        const initialReviewDate = notesData.reviewDate
          ? String(notesData.reviewDate).slice(0, 10)
          : ((visitData as any).followUps?.[0]?.scheduledDate
            ? new Date((visitData as any).followUps[0].scheduledDate).toISOString().slice(0, 10)
            : '');
        setReviewDate(initialReviewDate);

        // Investigations (merge saved notes with completed lab report results)
        const inv = notesData.investigations || {};
        const autoInv: Record<string, string> = {};
        const normKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9+]/g, '');
        const matchInvKey = (rawLabel: string): string | null => {
          const n = normKey(rawLabel);
          if (!n) return null;
          if (n === 'hb' || n.includes('haemoglobin') || n.includes('hemoglobin')) return 'hb';
          if (n === 'tlc' || n.includes('totalwbc') || n === 'wbc' || n.includes('wbccount') || n.includes('leucocyte') || n.includes('leukocyte')) return 'tlc';
          if (n === 'plt' || n.includes('platelet')) return 'plt';
          if (n === 'urea' || n.includes('bloodurea') || n === 'bun') return 'urea';
          if (n === 'creat' || n.includes('creatinine') || n === 'screat') return 'creat';
          if (n.includes('egfr')) return 'egfr';
          if (n === 'na' || n === 'na+' || n.includes('sodium')) return 'na';
          if (n === 'k' || n === 'k+' || n.includes('potassium')) return 'k';
          if (n.includes('hco3') || n.includes('bicarbonate')) return 'hco3';
          if (n === 'rbs' || n.includes('randombloodsugar') || n.includes('randomglucose')) return 'rbs';
          if (n === 'fbs' || n.includes('fastingbloodsugar') || n.includes('fastingglucose')) return 'fbs';
          if (n === 'ppbs' || n.includes('postprandial') || n.includes('ppbloodsugar')) return 'ppbs';
          if (n.includes('hba1c') || n.includes('glycatedh')) return 'hba1c';
          if (n === 'ecg' || n.includes('electrocardiogram')) return 'ecg';
          if (n === 'tchol' || n.includes('totalcholesterol') || n.includes('cholesteroltotal')) return 'tchol';
          if (n === 'tgl' || n.includes('triglyceride')) return 'tgl';
          if (n === 'ldl' || n.includes('ldlcholesterol')) return 'ldl';
          return null;
        };

        for (const order of ((visitData as any).diagnosticOrders || [])) {
          for (const item of (order.items || [])) {
            if (String(item.status || '').toUpperCase() !== 'COMPLETED' || !item.result) continue;
            const testLabel = item.bodyPart && item.bodyPart !== 'N/A' ? item.bodyPart : (item.scanType || '');
            let parsed: any = null;
            if (typeof item.result === 'object') {
              parsed = item.result;
            } else if (typeof item.result === 'string') {
              const t = item.result.trim();
              if (t.startsWith('{') && t.endsWith('}')) {
                try { parsed = JSON.parse(t); } catch { parsed = { text: t }; }
              } else {
                parsed = { text: t };
              }
            }
            if (!parsed) continue;

            if (Array.isArray(parsed.parameters)) {
              for (const p of parsed.parameters) {
                const val = p?.value !== undefined && p?.value !== null ? String(p.value).trim() : '';
                if (!val) continue;
                const k = matchInvKey(String(p.name || ''));
                if (k && !autoInv[k]) autoInv[k] = val;
              }
            }

            for (const [rawK, rawV] of Object.entries(parsed)) {
              if (['parameters', 'findings', 'impression', 'summary', 'attachmentUrl', 'completedDate', 'scanType', 'testName', 'patientName', 'bodyPart', 'text'].includes(rawK)) continue;
              if (typeof rawV === 'object' || rawV === null || rawV === undefined) continue;
              const val = String(rawV).trim();
              if (!val) continue;
              const k = matchInvKey(rawK);
              if (k && !autoInv[k]) autoInv[k] = val;
            }

            const singleKey = matchInvKey(testLabel);
            if (singleKey && !autoInv[singleKey]) {
              const fallbackVal = singleKey === 'ecg'
                ? (parsed.impression || parsed.findings || parsed.text || '')
                : (parsed.text || parsed.impression || parsed.findings || '');
              if (String(fallbackVal).trim()) {
                autoInv[singleKey] = String(fallbackVal).trim();
              }
            }
          }
        }

        const mergedInv: Record<string, any> = { ...autoInv };
        Object.keys(inv).forEach((k) => {
          if (inv[k] !== undefined && inv[k] !== null && String(inv[k]).trim() !== '') {
            mergedInv[k] = inv[k];
          }
        });

        setInvestigationsState(mergedInv);
        setInvHb(mergedInv.hb || '');
        setInvTlc(mergedInv.tlc || '');
        setInvPlt(mergedInv.plt || '');
        setInvUrea(mergedInv.urea || '');
        setInvCreat(mergedInv.creat || '');
        setInvEgfr(mergedInv.egfr || '');
        setInvNa(mergedInv.na || '');
        setInvK(mergedInv.k || '');
        setInvHco3(mergedInv.hco3 || '');
        setInvRbs(mergedInv.rbs || '');
        setInvFbs(mergedInv.fbs || '');
        setInvPpbs(mergedInv.ppbs || '');
        setInvHba1c(mergedInv.hba1c || '');
        setInvEcg(mergedInv.ecg || '');
        setInvTchol(mergedInv.tchol || '');
        setInvTgl(mergedInv.tgl || '');
        setInvLdl(mergedInv.ldl || '');
        setInvOthers(mergedInv.others || '');

        // Pre-fetch visit prescriptions for case sheet print preview (merge with any unsaved local draft)
        fetch(`/api/op/visits/${visitData.id}/prescriptions`)
          .then(r => r.json())
          .then(res => {
            const dbItems: any[] = (res.success && Array.isArray(res.data))
              ? res.data.filter((p: any) => p.opVisitId === visitData.id).flatMap((p: any) => p.items || [])
              : [];
            let localDraft: any[] = [];
            try {
              const saved = localStorage.getItem(`hms_rx_draft_op_${visitData.id}`);
              if (saved) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed)) localDraft = parsed;
              }
            } catch {}

            if (localDraft.length > 0) {
              const existingIds = new Set(localDraft.map((it: any) => it.id));
              const merged = [...localDraft, ...dbItems.filter((it: any) => !existingIds.has(it.id))];
              setPrescribedMedications(merged);
            } else if (dbItems.length > 0) {
              setPrescribedMedications(dbItems);
            }
          })
          .catch(() => {});

        if (visitData.patientId) fetchPatientVisits(visitData.patientId);
      } else {
        toast.error('Visit not found');
      }
    } catch (error: any) {
      console.error('Error fetching visit:', error);
      toast.error('Failed to fetch visit details');
    } finally {
      setLoading(false);
    }
  };

  const fetchPatientVisits = async (patientId: string) => {
    try {
      const response = await fetch(`/api/op/visits?patientId=${patientId}&limit=1000`);
      const result = await response.json();
      if (result.success) setPatientVisits(result.data || []);
    } catch (error: any) {
      console.error('Error fetching patient visits:', error);
    }
  };

  const formatComplaintSentence = (rawComplaint: string) => {
    const clean = rawComplaint.replace(/^[•\-\s]+/, '').trim();
    if (!clean) return '';
    const hasDuration = /(\bx\s*\d+|\bfor\s+\d+|\bsince\s+)/i.test(clean);
    if (hasDuration) {
      return /^complaints?\s+of\b/i.test(clean) ? clean : `Complaints Of ${clean}`;
    }
    const durVal = complaintDurationVal.trim();
    const durStr = durVal ? ` X ${durVal} ${complaintDurationUnit}` : '';
    return `Complaints Of ${clean}${durStr}`;
  };

  const handleApplyChiefComplaints = (selected: string[]) => {
    if (!selected || selected.length === 0) return;
    const formattedList = selected.map((c) => formatComplaintSentence(c)).filter(Boolean).join('\n');
    if (!formattedList) return;
    setVisit((prev: any) => {
      const existing = prev?.chiefComplaint?.trim();
      const updated = existing ? `${existing}\n${formattedList}` : formattedList;
      return { ...prev, chiefComplaint: updated };
    });
  };

  const handleQuickAddDiagnosis = (diagName: string, preferCode?: string) => {
    // 1. Append to Rich Text Diagnosis editor
    // 1. Find best matching ICD-10 entry first so Diagnosis text and ICD-10 table stay 100% aligned
    const results = searchICD10InMemory(preferCode || diagName, 'All', 5);
    const item = results.length > 0 ? results[0] : null;
    const displayLine = item
      ? (item.section || `${item.code} - ${item.description}`)
      : diagName;

    const appendDiagnosisHtml = (prevHtml: string | undefined, newLinesHtml: string) => {
      const raw = (prevHtml || '').trim();
      const plain = raw.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, '').trim();
      return plain ? `${raw}${newLinesHtml}` : newLinesHtml;
    };

    setVisit((prev: any) => ({
      ...prev,
      diagnosis: appendDiagnosisHtml(prev?.diagnosis, `<div>• ${displayLine}</div>`),
    }));

    // 2. Add to ICD-10 table automatically
    if (item && !icd10Diagnoses.some(d => d.code.toLowerCase() === item.code.toLowerCase())) {
      setIcd10Diagnoses((prev) => [
        ...prev,
        {
          id: `quick-${Date.now()}-${item.code}`,
          code: item.code,
          description: item.description,
          chapter: item.chapter,
          sectionRef: item.sectionRef,
          section: item.section,
          subSection: item.subSection || '',
          additionalFindings: ''
        }
      ]);
      toast.success(`Added "${displayLine}" and linked ICD-10 [${item.code}]`);
    } else {
      toast.success(`Added "${displayLine}" to Diagnosis`);
    }
  };

  const handleApplyDiagnosis = (selected: string[]) => {
    if (!selected || selected.length === 0) return;

    // Auto-match each picked diagnosis to its exact ICD-10 entry so Diagnosis text & ICD-10 table match
    const newIcdRows: StructuredDiagnosis[] = [];
    const linesArr: string[] = [];

    selected.forEach((d) => {
      const results = searchICD10InMemory(d, 'All', 5);
      const item = results.length > 0 ? results[0] : null;
      const sectionLabel = item ? (item.section || `${item.code} - ${item.description}`) : d;
      linesArr.push(`<div>• ${sectionLabel}</div>`);

      if (item &&
          !icd10Diagnoses.some(ex => ex.code.toLowerCase() === item.code.toLowerCase()) &&
          !newIcdRows.some(ex => ex.code.toLowerCase() === item.code.toLowerCase())) {
        newIcdRows.push({
          id: `pick-${Date.now()}-${Math.random()}`,
          code: item.code,
          description: item.description,
          chapter: item.chapter,
          sectionRef: item.sectionRef,
          section: item.section || `${item.code} - ${item.description}`,
          subSection: item.subSection || '',
          additionalFindings: ''
        });
      }
    });

    const lines = linesArr.join('');
    setVisit((prev: any) => {
      const raw = (prev?.diagnosis || '').trim();
      const plain = raw.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, '').trim();
      return {
        ...prev,
        diagnosis: plain ? `${raw}${lines}` : lines,
      };
    });

    if (newIcdRows.length > 0) {
      setIcd10Diagnoses((prev) => [...prev, ...newIcdRows]);
    }
    toast.success(`Applied ${selected.length} diagnosis(es) with ICD-10 codes`);
  };

  // ── ICD-10 Dynamic Handlers (matching Image 1 & 2) ──
  const handleIcd10Search = (val: string) => {
    setIcd10Input(val);
    if (!val.trim()) {
      setIcd10SearchResults([]);
      setShowIcd10Dropdown(false);
      return;
    }
    const results = searchICD10InMemory(val, 'All', 25);
    setIcd10SearchResults(results);
    setShowIcd10Dropdown(results.length > 0);
  };

  const handleSelectIcd10 = (item: ICD10Entry) => {
    setSelectedIcd10Item(item);
    setIcd10Input(`${item.code} → ${item.description}`);
    setShowIcd10Dropdown(false);
  };

  const handleAddDiagnosisRow = () => {
    if (!selectedIcd10Item && !icd10Input.trim()) {
      toast.error('Please enter or select an ICD-10 code');
      return;
    }

    const item = selectedIcd10Item || {
      id: icd10Input.trim().toUpperCase(),
      code: icd10Input.trim().split(' ')[0] || 'ICD10',
      description: icd10Input.trim(),
      chapter: 'Clinical Diagnoses & Guidelines',
      sectionRef: 'General Diagnosis',
      section: icd10Input.trim(),
      subSection: '',
      category: 'General'
    };

    const newEntry: StructuredDiagnosis = {
      id: Date.now().toString(),
      code: item.code,
      description: item.description,
      chapter: item.chapter,
      sectionRef: item.sectionRef,
      section: item.section || `${item.code} - ${item.description}`,
      subSection: item.subSection || '',
      additionalFindings: additionalFindingsInput.trim()
    };

    setIcd10Diagnoses(prev => [...prev, newEntry]);

    // Append to diagnosis rich text cleanly
    const addLineHtml = `<div>• ${newEntry.section}${newEntry.additionalFindings ? ` (Findings: ${newEntry.additionalFindings})` : ''}</div>`;
    setVisit((prev: any) => {
      const raw = (prev?.diagnosis || '').trim();
      const plain = raw.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, '').trim();
      return {
        ...prev,
        diagnosis: plain ? `${raw}${addLineHtml}` : addLineHtml,
      };
    });

    // Reset inputs
    setIcd10Input('');
    setSelectedIcd10Item(null);
    setAdditionalFindingsInput('');
    toast.success(`Added ${newEntry.code} to Diagnosis`);
  };

  const handleRemoveDiagnosisRow = (id: string) => {
    setIcd10Diagnoses(prev => prev.filter(d => d.id !== id));
    toast.info('Diagnosis row removed');
  };

  const handleSaveAdditionalFinding = (id: string) => {
    setIcd10Diagnoses(prev => prev.map(d => d.id === id ? { ...d, additionalFindings: editingFindingText } : d));
    setEditingFindingId(null);
    setEditingFindingText('');
    toast.success('Additional findings updated');
  };

  // ── Treatment Handlers (matching Image 3 & 4) ──
  const [sendingTreatmentsToCashier, setSendingTreatmentsToCashier] = useState(false);

  const handleAddTreatmentRow = () => {
    if (!selectedTreatmentName.trim()) {
      toast.error('Please select or type a treatment name');
      return;
    }

    const master = TREATMENT_MASTER_CATALOG.find(t => t.name.toLowerCase() === selectedTreatmentName.trim().toLowerCase());
    const rate = master?.defaultRate || 500;
    const qty = Number(treatmentQuantity) || 1;

    const newTreatment: AdvisedTreatmentItem = {
      id: Date.now().toString(),
      treatmentName: selectedTreatmentName.trim(),
      quantity: qty,
      notes: treatmentNotes.trim(),
      expectedDate: treatmentExpectedDate || '',
      rate,
      total: rate * qty,
      isBilled: false
    };

    setAdvisedTreatments(prev => [...prev, newTreatment]);

    // Clear inputs for next selection
    setSelectedTreatmentName('');
    setTreatmentNotes('');
    setTreatmentQuantity(1);
    setTreatmentExpectedDate('');
    toast.success(`Advised treatment added: ${newTreatment.treatmentName}`);
  };

  const handleSendTreatmentsToCashier = async () => {
    if (!advisedTreatments || advisedTreatments.length === 0) {
      toast.error('No treatments advised to send to cashier');
      return;
    }
    setSendingTreatmentsToCashier(true);
    try {
      const res = await fetch(`/api/op/visits/${visit.id}/treatment-billing`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ treatments: advisedTreatments }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success('Advised treatments queued for Cashier payment successfully!');
        setAdvisedTreatments(prev => prev.map(t => ({ ...t, isBilled: true })));
        if (fetchVisitDetails) {
          fetchVisitDetails();
        }
      } else {
        toast.error(data.error || 'Failed to send treatments to cashier');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Error sending treatments to cashier');
    } finally {
      setSendingTreatmentsToCashier(false);
    }
  };

  const handleRemoveTreatmentRow = (id: string) => {
    setAdvisedTreatments(prev => prev.filter(t => t.id !== id));
    toast.info('Advised treatment removed');
  };

  const toggleComorbidity = (code: string) => {
    if (isReadOnly) return;
    setComorbidities((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const getConditionDuration = (item: string) => {
    if (conditionDurations[item]) return conditionDurations[item];
    const code = mapDiseaseToCode(item);
    if (code && conditionDurations[code]) return conditionDurations[code];
    for (const [k, v] of Object.entries(conditionDurations)) {
      if (mapDiseaseToCode(k) === item || k.toLowerCase() === item.toLowerCase()) return v;
    }
    return '';
  };

  const updateConditionDuration = (item: string, val: string) => {
    if (isReadOnly) return;
    setConditionDurations(prev => {
      const next = { ...prev, [item]: val };
      const code = mapDiseaseToCode(item);
      if (code) next[code] = val;
      return next;
    });
  };

  const removeComorbidity = (item: string) => {
    if (isReadOnly) return;
    setComorbidities(prev => prev.filter(c => c !== item));
    setConditionDurations(prev => {
      const copy = { ...prev };
      delete copy[item];
      const code = mapDiseaseToCode(item);
      if (code) delete copy[code];
      return copy;
    });
  };

  const handleAddComorbidity = (cond: string) => {
    if (isReadOnly || !cond.trim()) return;
    const trimmed = cond.trim();
    if (!comorbidities.includes(trimmed)) {
      setComorbidities(prev => [...prev, trimmed]);
    }
    setNewComorbidityInput('');
    setShowAddComorbidity(false);
  };

  // Auto-calculated BMI
  const computedBmi = useMemo(() => {
    const w = parseFloat(visit?.weight);
    const h = parseFloat(visit?.height) / 100;
    if (w > 0 && h > 0) {
      return (w / (h * h)).toFixed(2);
    }
    return '';
  }, [visit?.weight, visit?.height]);

  // GCS Total
  const gcsTotal = useMemo(() => {
    const e = parseInt(gcsE, 10) || 0;
    const v = parseInt(gcsV, 10) || 0;
    const m = parseInt(gcsM, 10) || 0;
    if (e || v || m) return String(e + v + m);
    return '';
  }, [gcsE, gcsV, gcsM]);

  const userPriv = (currentUser?.privilege || currentUser?.role || '').toUpperCase();
  const canViewCaseSheet = canAccessDoctorCaseSheet(currentUser, userPriv);
  const canEditCaseSheet = canEditDoctorCaseSheet(currentUser, userPriv);
  const isCompleted = visit?.status === 'COMPLETED';
  const isReadOnly = isCompleted || !canEditCaseSheet;

  // Dynamic computed dictionaries for printable case sheet and export
  const dynamicExam = useMemo(() => {
    const res: Record<string, boolean> = { ...examinationState };
    if (conscious) res['conscious'] = true;
    if (drowsy) res['drowsy'] = true;
    if (oriented) res['oriented'] = true;
    if (disoriented) res['disoriented'] = true;
    if (febrile) res['febrile'] = true;
    if (afebrile) res['afebrile'] = true;
    if (pallor) res['pallor'] = true;
    if (icterus) res['icterus'] = true;
    if (cyanosis) res['cyanosis'] = true;
    if (clubbing) res['clubbing'] = true;
    if (lymphadenopathy) res['lymphadenopathy'] = true;
    if (edema) res['edema'] = true;
    return res;
  }, [examinationState, conscious, drowsy, oriented, disoriented, febrile, afebrile, pallor, icterus, cyanosis, clubbing, lymphadenopathy, edema]);

  const capitalizeFirstLetter = (val: any): string => {
    if (!val) return '';
    const str = String(val).trim();
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
  };

  const dynamicSys = useMemo(() => {
    const rawCvs = systemicState['cvs'] ?? cvs;
    const rawRs = systemicState['rs'] ?? rs;
    const rawPa = systemicState['pa'] ?? pa;

    const formattedSys: Record<string, any> = {};
    Object.keys(systemicState).forEach(k => {
      formattedSys[k] = capitalizeFirstLetter(systemicState[k]);
    });

    return {
      ...formattedSys,
      cvs: capitalizeFirstLetter(rawCvs),
      rs: capitalizeFirstLetter(rawRs),
      pa: capitalizeFirstLetter(rawPa),
      notes: systemicNotes,
      cns: {
        gcsE,
        gcsV,
        gcsM,
        gcsTotal: (gcsE || gcsV || gcsM) ? String((parseInt(gcsE, 10) || 0) + (parseInt(gcsV, 10) || 0) + (parseInt(gcsM, 10) || 0)) : '',
        movingAll4Limbs,
        pupilsR,
        pupilsL,
        pupilsRRtl,
        pupilsLRtl,
      }
    };
  }, [systemicState, cvs, rs, pa, systemicNotes, gcsE, gcsV, gcsM, movingAll4Limbs, pupilsR, pupilsL, pupilsRRtl, pupilsLRtl]);

  const dynamicInv = useMemo(() => {
    return {
      ...investigationsState,
      hb: investigationsState['hb'] ?? invHb,
      tlc: investigationsState['tlc'] ?? invTlc,
      plt: investigationsState['plt'] ?? invPlt,
      urea: investigationsState['urea'] ?? invUrea,
      creat: investigationsState['creat'] ?? invCreat,
      egfr: investigationsState['egfr'] ?? invEgfr,
      na: investigationsState['na'] ?? invNa,
      k: investigationsState['k'] ?? invK,
      hco3: investigationsState['hco3'] ?? invHco3,
      rbs: investigationsState['rbs'] ?? invRbs,
      fbs: investigationsState['fbs'] ?? invFbs,
      ppbs: investigationsState['ppbs'] ?? invPpbs,
      hba1c: investigationsState['hba1c'] ?? invHba1c,
      ecg: investigationsState['ecg'] ?? invEcg,
      tchol: investigationsState['tchol'] ?? invTchol,
      tgl: investigationsState['tgl'] ?? invTgl,
      ldl: investigationsState['ldl'] ?? invLdl,
      others: investigationsState['others'] ?? invOthers,
    };
  }, [investigationsState, invHb, invTlc, invPlt, invUrea, invCreat, invEgfr, invNa, invK, invHco3, invRbs, invFbs, invPpbs, invHba1c, invEcg, invTchol, invTgl, invLdl, invOthers]);

  const buildSavePayload = useCallback(() => {
    if (!visit?.id) return null;

    const condDurationsList = comorbidities
      .map(c => {
        const d = getConditionDuration(c);
        return d ? { c, d } : null;
      })
      .filter(Boolean) as { c: string; d: string }[];

    const condDurationsMap: Record<string, string> = {};
    condDurationsList.forEach(({ c, d }) => {
      condDurationsMap[c] = d;
    });

    let durationsSummary = '';
    if (condDurationsList.length === 1) {
      durationsSummary = condDurationsList[0].d;
    } else if (condDurationsList.length > 1) {
      durationsSummary = condDurationsList.map(x => `${x.c}: ${x.d}`).join(', ');
    }

    const structuredNotes = JSON.stringify({
      smoking,
      alcohol,
      allergy,
      allergyDetails,
      comorbidities,
      duration: durationsSummary || duration,
      conditionDurations: condDurationsMap,
      pastSurgeries,
      familyHistory,
      regularMedications: regularMedicationsText,
      examination: {
        ...examinationState,
        ...dynamicExam,
        hydration,
      },
      vitals: {
        ...vitalsState,
        pulseRate: visit.pulseRate,
        bloodPressure: visit.bloodPressure,
        saturation: visit.saturation,
        respiratoryRate: visit.respiratoryRate,
        temperature: visit.temperature,
        bpArm,
        bpExtremity,
        bpPosition,
        spo2Source,
        spo2FlowRate,
        customVitals: vitalsState,
        selectedOptions: vitalsOptionsState,
      },
      systemicExam: {
        ...dynamicSys,
      },
      investigations: {
        ...dynamicInv,
      },
      icd10Diagnoses: icd10Diagnoses || [],
      advisedTreatments: advisedTreatments || [],
      reviewDate: reviewDate || null,
    });

    return {
      chiefComplaint: visit.chiefComplaint,
      diagnosis: visit.diagnosis,
      postDiagnosticSummary: visit.postDiagnosticSummary,
      weight: visit.weight,
      height: visit.height,
      bloodPressure: visit.bloodPressure,
      pulseRate: visit.pulseRate,
      respiratoryRate: visit.respiratoryRate,
      saturation: visit.saturation,
      temperature: visit.temperature,
      notes: structuredNotes,
      reviewDate: reviewDate || null,
    };
  }, [
    visit,
    comorbidities,
    conditionDurations,
    duration,
    smoking,
    alcohol,
    allergy,
    allergyDetails,
    pastSurgeries,
    familyHistory,
    regularMedicationsText,
    examinationState,
    dynamicExam,
    hydration,
    vitalsState,
    bpArm,
    bpExtremity,
    bpPosition,
    spo2Source,
    spo2FlowRate,
    vitalsOptionsState,
    dynamicSys,
    dynamicInv,
    reviewDate,
    icd10Diagnoses,
    advisedTreatments,
  ]);

  const performSaveConsultation = useCallback(async (opts?: { silent?: boolean; isAutoSave?: boolean }): Promise<boolean> => {
    const isSilent = opts?.silent ?? false;
    const isAutoSave = opts?.isAutoSave ?? false;

    if (!visit?.id || isCompleted || !canEditCaseSheet) return false;
    if (isSavingRef.current) return false;

    const payload = buildSavePayload();
    if (!payload) return false;

    const savedStr = JSON.stringify(payload);
    let hasNewerEdits = false;

    isSavingRef.current = true;
    setSavingConsultation(true);
    if (isAutoSave) {
      setAutoSaveStatus('saving');
    } else if (!isSilent) {
      toast.info('Saving consultation findings...', { id: 'save-consultation' });
    }

    try {
      const result = await opVisitService.updateVisit(visit.id, payload as any);
      if (result.success) {
        lastSavedPayloadStrRef.current = savedStr;
        const currentLatestStr = latestPayloadRef.current ? JSON.stringify(latestPayloadRef.current) : savedStr;
        hasNewerEdits = currentLatestStr !== savedStr;

        if (!hasNewerEdits) {
          latestPayloadRef.current = payload;
          latestVisitIdRef.current = visit.id;
          isDirtyRef.current = false;
          setAutoSaveStatus('saved');
          setLastSavedTime(new Date());
          try {
            localStorage.removeItem(`hms_casesheet_draft_${visit.id}`);
          } catch {}
        } else {
          isDirtyRef.current = true;
          setAutoSaveStatus('saving');
        }

        if (!isSilent) {
          toast.success('Patient consultation saved successfully', { id: 'save-consultation' });
        }
        return true;
      } else {
        if (!isSilent) {
          toast.error(result.error || 'Failed to save findings', { id: 'save-consultation' });
        }
        setAutoSaveStatus('idle');
        return false;
      }
    } catch (error) {
      if (!isSilent) {
        toast.error('Sync failed. Please check connection.', { id: 'save-consultation' });
      }
      setAutoSaveStatus('idle');
      return false;
    } finally {
      isSavingRef.current = false;
      setSavingConsultation(false);
      if (hasNewerEdits && performSaveConsultationRef.current) {
        setTimeout(() => {
          if (isDirtyRef.current && !isSavingRef.current && performSaveConsultationRef.current) {
            performSaveConsultationRef.current({ silent: true, isAutoSave: true });
          }
        }, 300);
      }
    }
  }, [visit?.id, isCompleted, canEditCaseSheet, buildSavePayload]);

  useEffect(() => {
    performSaveConsultationRef.current = performSaveConsultation;
  }, [performSaveConsultation]);

  const handleSaveConsultation = async () => {
    await performSaveConsultation({ silent: false });
  };

  const handleCompleteConsultation = async () => {
    if (!visit?.id) return;
    const previousStatus = visit.status;
    const finalPayload = buildSavePayload();
    setSavingConsultation(true);

    try {
      const result = await opVisitService.updateVisit(visit.id, {
        ...(finalPayload || {}),
        status: 'COMPLETED',
        currentStation: 'COMPLETED',
      } as any);

      if (result.success) {
        if (finalPayload) {
          lastSavedPayloadStrRef.current = JSON.stringify(finalPayload);
          latestPayloadRef.current = finalPayload;
          isDirtyRef.current = false;
        }
        try {
          localStorage.removeItem(`hms_casesheet_draft_${visit.id}`);
        } catch {}
        setVisit({ ...visit, ...(finalPayload ? { notes: finalPayload.notes } : {}), status: 'COMPLETED' });
        toast.success('Consultation completed and locked');
        router.push(returnUrl || '/op/visits');
      } else {
        toast.error(result.error || 'Failed to complete consultation');
        setVisit({ ...visit, status: previousStatus });
      }
    } catch (error) {
      toast.error('Network error. Consultation status reverted.');
      setVisit({ ...visit, status: previousStatus });
    } finally {
      setSavingConsultation(false);
      setShowCompleteConfirm(false);
    }
  };

  // Baseline initial load check
  useEffect(() => {
    if (visit?.id && !initialLoadedRef.current && !loading) {
      const timer = setTimeout(() => {
        const init = buildSavePayload();
        if (init) {
          latestPayloadRef.current = init;
          latestVisitIdRef.current = visit.id;
          initialLoadedRef.current = true;
          if (hasPendingLocalDraftRef.current) {
            hasPendingLocalDraftRef.current = false;
            lastSavedPayloadStrRef.current = '__pending_sync__';
            isDirtyRef.current = true;
            setAutoSaveStatus('saving');
            if (performSaveConsultationRef.current) {
              performSaveConsultationRef.current({ silent: true, isAutoSave: true });
            }
          } else {
            lastSavedPayloadStrRef.current = JSON.stringify(init);
          }
        }
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [visit?.id, loading, buildSavePayload]);

  // Keep latestPayloadRef and latestVisitIdRef updated on every change
  useEffect(() => {
    if (visit?.id) {
      const current = buildSavePayload();
      if (current) {
        latestPayloadRef.current = current;
        latestVisitIdRef.current = visit.id;
      }
    }
  }, [visit?.id, buildSavePayload]);

  // Debounced auto-save
  useEffect(() => {
    if (!initialLoadedRef.current || isCompleted || !canEditCaseSheet || !visit?.id) return;

    const currentPayload = buildSavePayload();
    if (!currentPayload) return;

    const currentStr = JSON.stringify(currentPayload);
    if (lastSavedPayloadStrRef.current && currentStr !== lastSavedPayloadStrRef.current) {
      isDirtyRef.current = true;
      latestPayloadRef.current = currentPayload;
      latestVisitIdRef.current = visit.id;
      setAutoSaveStatus('saving');
      try {
        localStorage.setItem(
          `hms_casesheet_draft_${visit.id}`,
          JSON.stringify({ updatedAt: Date.now(), payload: currentPayload })
        );
      } catch {}

      const timer = setTimeout(() => {
        if (isDirtyRef.current && !isSavingRef.current && performSaveConsultationRef.current) {
          performSaveConsultationRef.current({ silent: true, isAutoSave: true });
        }
      }, 600);

      return () => clearTimeout(timer);
    }
  }, [buildSavePayload, isCompleted, canEditCaseSheet, visit?.id]);

  // Auto-save on pagehide / beforeunload / unmount / popstate
  useEffect(() => {
    const handlePageExit = () => {
      if (isDirtyRef.current && latestVisitIdRef.current && latestPayloadRef.current) {
        try {
          fetch(`/api/op/visits/${latestVisitIdRef.current}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(latestPayloadRef.current),
            keepalive: true,
          }).catch(() => {});
        } catch (e) {}
      }
    };
    window.addEventListener('pagehide', handlePageExit);
    window.addEventListener('beforeunload', handlePageExit);
    window.addEventListener('popstate', handlePageExit);
    return () => {
      window.removeEventListener('pagehide', handlePageExit);
      window.removeEventListener('beforeunload', handlePageExit);
      window.removeEventListener('popstate', handlePageExit);
      handlePageExit();
    };
  }, []);

  // Printable OP Case Sheet Data
  const printableCaseSheetData = useMemo<OPCaseSheetData>(() => {
    const p = visit?.patient || {};

    // 1. Diagnosis: Combine ICD-10 structured diagnoses & rich text diagnosis
    const diagList: string[] = [];
    if (icd10Diagnoses && icd10Diagnoses.length > 0) {
      icd10Diagnoses.forEach(d => {
        const desc = d.section || d.description || d.code;
        const note = d.additionalFindings ? ` (${d.additionalFindings})` : '';
        diagList.push(`${d.code ? d.code + ' - ' : ''}${desc}${note}`);
      });
    }
    if (visit?.diagnosis) {
      const cleanDiag = visit.diagnosis.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (cleanDiag && !diagList.some(item => cleanDiag.includes(item))) {
        diagList.push(cleanDiag);
      }
    }
    const finalDiagnosis = diagList.join('; ') || visit?.diagnosis || '';

    // 2. Ordered Investigations from doctor's diagnostic orders
    const orderedTests = (visit?.diagnosticOrders || [])
      .flatMap((o: any) => (o.items || []).filter((i: any) => i.status !== 'CANCELLED'))
      .map((i: any) => i.bodyPart || i.scanType)
      .filter(Boolean);

    // 3. Prescriptions: Map real-time prescribed drugs for Rx Plan of Care table
    const mappedPrescriptions = (prescribedMedications || []).map((m: any, idx: number) => {
      let routeVal = (m.route || '').toUpperCase();
      if (!routeVal && m.type) {
        const t = m.type.toUpperCase();
        if (['TAB', 'CAP', 'SYR', 'SUSP', 'DROPS', 'PO', 'ORAL'].includes(t)) routeVal = 'PO';
        else if (['INJ', 'IV'].includes(t)) routeVal = 'IV';
        else if (t === 'IM') routeVal = 'IM';
        else if (t === 'SC') routeVal = 'SC';
        else if (t === 'ID') routeVal = 'ID';
        else if (t === 'PN') routeVal = 'PN';
      }
      if (!routeVal) routeVal = 'PO';

      let mVal = '-', aVal = '-', eVal = '-', nVal = '-';
      const freq = (m.frequency || '').trim().toUpperCase();
      if (freq.includes('-')) {
        const parts = freq.split('-');
        if (parts.length === 3) {
          mVal = parts[0] || '0';
          aVal = parts[1] || '0';
          eVal = parts[2] || '0';
          nVal = '-';
        } else if (parts.length >= 4) {
          mVal = parts[0] || '0';
          aVal = parts[1] || '0';
          eVal = parts[2] || '0';
          nVal = parts[3] || '0';
        }
      } else if (freq === 'OD') {
        mVal = '1'; aVal = '0'; eVal = '0'; nVal = '0';
      } else if (freq === 'BD') {
        mVal = '1'; aVal = '0'; eVal = '1'; nVal = '0';
      } else if (freq === 'TDS') {
        mVal = '1'; aVal = '1'; eVal = '1'; nVal = '0';
      } else if (freq === 'QDS') {
        mVal = '1'; aVal = '1'; eVal = '1'; nVal = '1';
      } else if (freq === 'HS' || freq === 'NIGHT') {
        mVal = '0'; aVal = '0'; eVal = '0'; nVal = '1';
      }

      let foodTiming = (m.beforeAfterFood || '').trim();
      if (foodTiming.toLowerCase().includes('after') || foodTiming.toUpperCase() === 'A/F') {
        foodTiming = 'A/F';
      } else if (foodTiming.toLowerCase().includes('before') || foodTiming.toUpperCase() === 'B/F') {
        foodTiming = 'B/F';
      } else if (foodTiming.toLowerCase().includes('with') || foodTiming.toUpperCase() === 'W/F') {
        foodTiming = 'W/F';
      }

      return {
        sNo: idx + 1,
        drugName: m.genericName || m.name || m.medicineName || m.drugName || '',
        name: m.name || m.medicineName || m.drugName || '',
        genericName: m.genericName || '',
        dose: m.dosage || m.dose || '',
        route: routeVal,
        frequency: freq,
        m: mVal,
        a: aVal,
        e: eVal,
        n: nVal,
        foodTiming,
        duration: m.duration || ''
      };
    });

    // 4. Treatments: Map advised treatments from Treatment tab for Remarks
    const mappedTreatments = (advisedTreatments || []).map((t: any) => ({
      treatmentName: t.treatmentName,
      quantity: t.quantity,
      rate: t.rate,
      notes: t.notes,
      expectedDate: t.expectedDate || ''
    }));

    // 5. Follow-up review date
    const rawReviewDate = reviewDate || visit?.followUps?.[0]?.scheduledDate || '';
    const followUpDate = rawReviewDate
      ? (() => {
          const parsed = new Date(
            typeof rawReviewDate === 'string' && !rawReviewDate.includes('T')
              ? `${rawReviewDate}T00:00:00`
              : rawReviewDate
          );
          return isNaN(parsed.getTime()) ? String(rawReviewDate) : format(parsed, 'dd/MM/yyyy');
        })()
      : '';

    const doctorName = visit?.doctor ? `${visit.doctor.firstName} ${visit.doctor.lastName || ''}`.trim() : '';

    return {
      uhid: p.patientId || visit?.patientId || '',
      patientName: `${p.firstName || ''} ${p.lastName || ''}`.trim() || 'Patient',
      age: p.age ? `${p.age}` : '',
      gender: p.gender || '',
      weight: visit?.weight || '',
      height: visit?.height || '',
      bmi: computedBmi,
      date: visit?.visitDate ? format(new Date(visit.visitDate), 'dd/MM/yyyy') : format(new Date(), 'dd/MM/yyyy'),
      smoking,
      alcohol,
      allergy,
      allergyDetails,
      comorbidities,
      conditionDurations: (() => {
        const map: Record<string, string> = { ...conditionDurations };
        for (const c of comorbidities) {
          const d = getConditionDuration(c);
          if (d) map[c] = d;
        }
        return map;
      })(),
      duration: (() => {
        const condDurations = comorbidities
          .map(c => {
            const d = getConditionDuration(c);
            return d ? { c, d } : null;
          })
          .filter(Boolean) as { c: string; d: string }[];

        let durStr = '';
        if (condDurations.length === 1) {
          durStr = condDurations[0].d;
        } else if (condDurations.length > 1) {
          durStr = condDurations.map(x => `${x.c}: ${x.d}`).join(', ');
        } else {
          durStr = duration || '';
        }

        if (comorbidities.length === 1 && durStr) {
          const prefixRegex = new RegExp(`^${comorbidities[0]}[:\\-\\s]+`, 'i');
          durStr = durStr.replace(prefixRegex, '').trim();
        }
        return durStr;
      })(),
      complaints: visit?.chiefComplaint || '',
      config: caseSheetConfig,
      examination: dynamicExam,
      /* fallback */ _oldExam: {
        conscious,
        drowsy,
        oriented,
        disoriented,
        febrile,
        afebrile,
        pallor,
        icterus,
        cyanosis,
        clubbing,
        lymphadenopathy,
        edema,
        hydration,
      },
      vitals: {
        ...vitalsState,
        pulseRate: visit?.pulseRate || '',
        bloodPressure: visit?.bloodPressure || '',
        bpArm,
        bpExtremity,
        bpPosition,
        saturation: visit?.saturation || '',
        spo2Source,
        spo2FlowRate,
        respiratoryRate: (visit as any)?.respiratoryRate || vitalsState?.respiratoryRate || '',
        temperature: visit?.temperature || vitalsState['temperature'] || '',
        customVitals: vitalsState,
        selectedOptions: vitalsOptionsState,
      },
      systemicExam: dynamicSys,
      /* fallback */ _oldSys: {
        cvs,
        rs,
        pa,
        notes: systemicNotes,
        cns: {
          gcsE,
          gcsV,
          gcsM,
          gcsTotal,
          movingAll4Limbs,
          pupilsR,
          pupilsL,
          pupilsRRtl,
          pupilsLRtl,
        }
      },
      investigations: dynamicInv,
      /* fallback */ _oldInv: {
        hb: invHb,
        tlc: invTlc,
        plt: invPlt,
        urea: invUrea,
        creat: invCreat,
        egfr: invEgfr,
        na: invNa,
        k: invK,
        hco3: invHco3,
        rbs: invRbs,
        fbs: invFbs,
        ppbs: invPpbs,
        hba1c: invHba1c,
        ecg: invEcg,
        tchol: invTchol,
        tgl: invTgl,
        ldl: invLdl,
        others: invOthers,
      },
      provisionalDiagnosis: finalDiagnosis,
      orderedInvestigations: orderedTests,
      prescriptions: mappedPrescriptions,
      treatments: mappedTreatments,
      treatmentNotes: visit?.postDiagnosticSummary || '',
      reviewDate: followUpDate,
      consultantName: doctorName,
      pastSurgeries,
      familyHistory,
      regularMedications: regularMedicationsText,
    };
  }, [
    visit,
    reviewDate,
    computedBmi,
    smoking,
    alcohol,
    allergy,
    allergyDetails,
    comorbidities,
    duration,
    pastSurgeries,
    familyHistory,
    regularMedicationsText,
    conscious,
    drowsy,
    oriented,
    disoriented,
    febrile,
    afebrile,
    pallor,
    icterus,
    cyanosis,
    clubbing,
    lymphadenopathy,
    edema,
    hydration,
    bpArm,
    bpExtremity,
    bpPosition,
    spo2Source,
    spo2FlowRate,
    cvs,
    rs,
    pa,
    gcsE,
    gcsV,
    gcsM,
    gcsTotal,
    movingAll4Limbs,
    pupilsR,
    pupilsL,
    pupilsRRtl,
    pupilsLRtl,
    invHb,
    invTlc,
    invPlt,
    invUrea,
    invCreat,
    invEgfr,
    invNa,
    invK,
    invHco3,
    invRbs,
    invFbs,
    invPpbs,
    invHba1c,
    invEcg,
    invTchol,
    invTgl,
    invLdl,
    invOthers,
    caseSheetConfig,
    vitalsState,
    vitalsOptionsState,
    dynamicExam,
    dynamicSys,
    dynamicInv,
    icd10Diagnoses,
    prescribedMedications,
    advisedTreatments,
  ]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-100">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-teal-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-semibold text-slate-500">Loading OP Case Sheet...</p>
        </div>
      </div>
    );
  }

  if (!visit) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4 bg-slate-100 p-6 text-center">
        <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-sm w-full shadow-md space-y-4">
          <p className="text-base font-bold text-slate-800">Visit Not Found</p>
          <p className="text-xs text-slate-500">
            The visit record could not be loaded or may still be synchronizing.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              onClick={handleNavigateBack}
              className="flex items-center gap-1.5 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-50 transition cursor-pointer"
            >
              <ArrowLeft size={14} /> Back
            </button>
            <button
              onClick={() => {
                setLoading(true);
                fetchVisitDetails();
              }}
              className="flex items-center gap-1.5 px-4 py-2 bg-teal-600 text-white rounded-lg text-xs font-bold hover:bg-teal-700 transition cursor-pointer"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!canViewCaseSheet) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4 bg-slate-100 p-4">
        <div className="bg-white border border-slate-200 rounded-lg p-6 max-w-md w-full text-center shadow-lg space-y-4">
          <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mx-auto border border-amber-200">
            <ShieldAlert size={26} />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Access Restricted</h2>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Doctor OP Case Sheet is restricted to clinical Doctors. Your account (<strong>{userPriv || 'Staff'}</strong>) does not have permission to view or edit consultation case sheets.
            </p>
          </div>
          <button
            onClick={() => router.push(returnUrl || '/op/visits')}
            className="w-full py-2 bg-teal-600 hover:bg-teal-700 text-white rounded text-xs font-bold transition-colors cursor-pointer shadow-xs"
          >
            ← Return to Manage OP
          </button>
        </div>
      </div>
    );
  }

  const patientName = visit.patient ? `${visit.patient.firstName} ${visit.patient.lastName || ''}`.trim() : 'Patient';
  const patientAge = visit.patient?.age ? `${visit.patient.age} years` : '—';
  const patientGender = visit.patient?.gender ? visit.patient.gender.charAt(0).toUpperCase() : '—';
  const visitDateFormatted = visit?.visitDate
    ? new Date(visit.visitDate).toLocaleDateString('en-GB')
    : new Date().toLocaleDateString('en-GB');

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col relative text-slate-800">
      
      {/* ── Top App Bar ────────────────────────────────────────────────────── */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-2.5 flex items-center justify-between sticky top-0 z-30 shadow-xs">
        <div className="flex items-center gap-3">
          <button
            onClick={handleNavigateBack}
            className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
            title="Back"
          >
            <ArrowLeft size={16} />
          </button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-sm font-bold text-slate-900">OP Case Sheet</h1>
              <span className="font-mono font-bold text-teal-900 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded text-[11px]">
                Token #{visit.tokenNumber || '1'}
              </span>
              <span className="font-mono font-bold text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded text-[11px]">
                {visit.patient?.patientId}
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide border ${
                isCompleted
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                  : 'bg-blue-100 text-blue-800 border-blue-200'
              }`}>
                {visit.status || 'IN_PROGRESS'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Dr. {visit.doctor?.firstName} {visit.doctor?.lastName} · {visit.doctor?.specialization || 'Consultant'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Print OP Case Sheet Trigger (Common Universal Case Sheet Without Header / Footer) */}
          <button
            onClick={() => setShowPrintModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-teal-700 hover:bg-teal-800 text-white font-bold text-[11px] rounded transition-all cursor-pointer shadow-xs"
            title="Print Standard OP Case Sheet"
          >
            <Printer size={13} />
            <span>Print OP Case Sheet</span>
          </button>

          {visit?.patientId && (
            <button
              onClick={async () => {
                if (isDirtyRef.current && performSaveConsultationRef.current) {
                  await performSaveConsultationRef.current({ silent: true });
                }
                const icdCodesText = icd10Diagnoses.map(d => `[${d.code}] ${d.description}`).join(', ');
                const cleanHtmlDiag = (visit.diagnosis || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
                const fullDiagnosis = [icdCodesText, cleanHtmlDiag].filter(Boolean).join(' - ');

                const q = new URLSearchParams({
                  patientId: visit.patientId,
                  doctorId: visit.doctorId || '',
                  diagnosis: fullDiagnosis,
                  chiefComplaint: visit.chiefComplaint || '',
                  bloodPressure: visit.bloodPressure || '',
                  temperature: visit.temperature || '',
                  pulseRate: visit.pulseRate || '',
                  saturation: visit.saturation || '',
                  weight: visit.weight || '',
                  opVisitId: visit.id,
                  pathway: 'OP_TRANSFER',
                  returnUrl: `/op/visits/${visit.id}`
                });
                router.push(`/ip/admissions/new?${q.toString()}`);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded transition-colors cursor-pointer shadow-xs"
              title="Transfer / Admit Patient to In-Patient (IP) Ward"
            >
              <Bed size={13} />
              <span>Admit to IP</span>
            </button>
          )}

          {visit?.patientId && (
            <button
              onClick={async () => {
                if (isDirtyRef.current && performSaveConsultationRef.current) {
                  await performSaveConsultationRef.current({ silent: true });
                }
                router.push(`/patients/${visit.patientId}?returnUrl=${encodeURIComponent(`/op/visits/${visit.id}`)}`);
              }}
              className="px-3 py-1.5 text-[11px] font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded transition-colors cursor-pointer"
            >
              Patient Workspace
            </button>
          )}

          {/* Auto-save Status Badge */}
          {!isCompleted && canEditCaseSheet && (
            <div className="flex items-center text-[11px] font-medium transition-all select-none">
              {autoSaveStatus === 'saving' && (
                <span className="flex items-center gap-1 text-amber-700 bg-amber-50 border border-amber-200 px-2 py-1 rounded shadow-2xs">
                  <Loader2 size={11} className="animate-spin text-amber-600" />
                  <span>Auto-saving draft...</span>
                </span>
              )}
              {autoSaveStatus === 'saved' && (
                <span className="flex items-center gap-1 text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded shadow-2xs" title={lastSavedTime ? `Last saved at ${format(lastSavedTime, 'h:mm:ss a')}` : undefined}>
                  <Check size={11} className="text-emerald-600" />
                  <span>Auto-saved{lastSavedTime ? ` ${format(lastSavedTime, 'h:mm a')}` : ''}</span>
                </span>
              )}
            </div>
          )}

          <button
            onClick={handleSaveConsultation}
            disabled={savingConsultation || isCompleted || !canEditCaseSheet}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#f0ad4e] hover:bg-[#ec971f] text-white font-bold text-[11px] rounded transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-xs"
            title={!canEditCaseSheet ? "Only authorized Doctors can edit Case Sheet" : "Save Draft"}
          >
            <Save size={13} />
            Save Draft
          </button>

          <button
            onClick={() => setShowCompleteConfirm(true)}
            disabled={savingConsultation || isCompleted || !canEditCaseSheet}
            className="flex items-center gap-1.5 px-4 py-1.5 bg-[#2bb673] hover:bg-[#259b62] text-white font-bold text-[11px] rounded shadow-xs transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            title={!canEditCaseSheet ? "Only authorized Doctors can complete consultations" : "Complete Consultation"}
          >
            {savingConsultation ? (
              <><div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" /><span>Saving...</span></>
            ) : (
              <><CheckCircle size={13} /><span>{isCompleted ? 'Completed' : 'Complete Consultation'}</span></>
            )}
          </button>
        </div>
      </div>

      {/* ── View-Only Access Notice for Non-Doctor Roles ───────────────────── */}
      {!canEditCaseSheet && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2 flex items-center justify-between text-xs text-amber-900 font-medium shrink-0 shadow-2xs">
          <div className="flex items-center gap-2">
            <Info size={16} className="text-amber-600 shrink-0" />
            <span>
              <strong>Read-Only Mode:</strong> Doctor Case Sheet clinical entry, diagnosis, and treatment plan can only be edited by authorized <strong>Doctors</strong>. Your account (<strong>{userPriv || 'Staff'}</strong>) has view-only access.
            </span>
          </div>
          <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 rounded shrink-0">
            View Only
          </span>
        </div>
      )}

      {/* ── Tabs Bar ──────────────────────────────────────────────────────── */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 pt-2">
        <div className="flex items-center gap-2 max-w-6xl mx-auto">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-1.5 px-4 py-2 text-xs font-bold transition-all border-b-2 cursor-pointer ${
                  isActive
                    ? 'border-teal-600 text-teal-800 bg-teal-50/60 rounded-t'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
                {tab.key === 'investigation' && visit?.diagnosticOrders?.length > 0 && (
                  <span className="ml-1 px-1.5 py-0.2 bg-teal-100 text-teal-800 rounded-full text-[10px]">
                    {visit.diagnosticOrders.length}
                  </span>
                )}
                {tab.key === 'lab_report' && visit?.diagnosticOrders?.length > 0 && (
                  <span className="ml-1 px-1.5 py-0.2 bg-teal-100 text-teal-800 rounded-full text-[10px]">
                    {visit.diagnosticOrders.reduce((acc: number, o: any) => acc + (o.items?.length || 0), 0)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Main Workspace Container ────────────────────────────────────────── */}
      <div className={`flex-1 max-w-6xl w-full mx-auto px-4 py-4 space-y-4 pb-16 ${isCompleted ? 'op-casesheet-completed' : ''}`}>
        {isCompleted && (
          <style>{`
            .op-casesheet-completed input:disabled:not([type="checkbox"]):not([type="radio"]),
            .op-casesheet-completed textarea:disabled,
            .op-casesheet-completed select:disabled {
              opacity: 1 !important;
              color: #0f172a !important;
              -webkit-text-fill-color: #0f172a !important;
              font-weight: 600 !important;
            }
            .op-casesheet-completed input:disabled::placeholder,
            .op-casesheet-completed textarea:disabled::placeholder {
              color: #94a3b8 !important;
              -webkit-text-fill-color: #94a3b8 !important;
              font-weight: 400 !important;
            }
            .op-casesheet-completed input[type="checkbox"]:disabled:checked,
            .op-casesheet-completed input[type="radio"]:disabled:checked {
              opacity: 1 !important;
            }
            .op-casesheet-completed input[type="checkbox"]:disabled:not(:checked),
            .op-casesheet-completed input[type="radio"]:disabled:not(:checked) {
              opacity: 0.45 !important;
            }
            .op-casesheet-completed label:has(input:disabled:checked),
            .op-casesheet-completed input:disabled:checked + span {
              color: #0f172a !important;
              font-weight: 700 !important;
              opacity: 1 !important;
            }
            .op-casesheet-completed label:has(input:disabled:not(:checked)) {
              color: #94a3b8 !important;
            }
          `}</style>
        )}
        
        {/* FollowUp Banner */}
        {visit?.patient && visit?.followUps && visit.followUps.length > 0 && (
          <FollowUpBanner followUps={visit.followUps} />
        )}

        {/* ════════════════ TAB 1: OP CASE SHEET (COMMON CLINICAL FORM WITHOUT HEADER / FOOTER) ════════════════ */}
        {activeTab === 'casesheet' && (
          <div
            className="bg-white border border-slate-300 rounded shadow-2xs p-4 text-xs space-y-3"
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              const target = e.target as HTMLElement | null;
              if (!target || target.tagName !== 'INPUT') return;
              const inputEl = target as HTMLInputElement;
              if (inputEl.disabled) return;
              const t = (inputEl.type || '').toLowerCase();
              if (t === 'checkbox' || t === 'radio') {
                e.preventDefault();
                inputEl.click();
              } else if (t === 'text' || t === 'number') {
                e.preventDefault();
                const container = e.currentTarget;
                const focusables = Array.from(
                  container.querySelectorAll<HTMLElement>('input:not([disabled]), textarea:not([disabled]), select:not([disabled])')
                );
                const idx = focusables.indexOf(inputEl);
                if (idx >= 0 && idx + 1 < focusables.length) {
                  focusables[idx + 1].focus();
                }
              }
            }}
          >
            
            {/* Top Demographics & Habits Box */}
            <div className="border border-slate-300 rounded overflow-hidden bg-slate-50/40">
              
              {/* Row 1: UHID | Wt | Date */}
              <div className="grid grid-cols-1 sm:grid-cols-12 border-b border-slate-200 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 py-1.5 px-2.5 items-center">
                <div className="sm:col-span-5 flex items-center gap-2 py-0.5">
                  <span className="font-bold text-slate-900">UHID :</span>
                  <span className="font-mono font-bold text-teal-800">{visit.patient?.patientId || '—'}</span>
                </div>
                <div className="sm:col-span-3 flex items-center gap-2 py-0.5 sm:px-2">
                  <span className="font-bold text-slate-900">Wt :</span>
                  <input
                    type="text"
                    value={visit.weight || ''}
                    onChange={(e) => setVisit({ ...visit, weight: e.target.value })}
                    disabled={isReadOnly}
                    placeholder="70 kg"
                    className="w-20 px-2 py-0.5 bg-white border border-slate-300 rounded font-semibold text-xs focus:ring-1 focus:ring-teal-600 focus:border-teal-600"
                  />
                </div>
                <div className="sm:col-span-4 flex items-center gap-2 py-0.5 sm:px-2">
                  <span className="font-bold text-slate-900">Date :</span>
                  <span className="font-semibold text-slate-800">{visitDateFormatted}</span>
                </div>
              </div>

              {/* Row 2: Name | Ht | Smoking */}
              <div className="grid grid-cols-1 sm:grid-cols-12 border-b border-slate-200 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 py-1.5 px-2.5 items-center">
                <div className="sm:col-span-5 flex items-center gap-2 py-0.5">
                  <span className="font-bold text-slate-900">Name :</span>
                  <span className="font-bold text-slate-900 text-xs">{patientName}</span>
                </div>
                <div className="sm:col-span-3 flex items-center gap-2 py-0.5 sm:px-2">
                  <span className="font-bold text-slate-900">Ht :</span>
                  <input
                    type="text"
                    value={visit.height || ''}
                    onChange={(e) => setVisit({ ...visit, height: e.target.value })}
                    disabled={isReadOnly}
                    placeholder="170 cm"
                    className="w-20 px-2 py-0.5 bg-white border border-slate-300 rounded font-semibold text-xs focus:ring-1 focus:ring-teal-600 focus:border-teal-600"
                  />
                </div>
                <div className="sm:col-span-4 flex items-center gap-3 py-0.5 sm:px-2">
                  <span className="font-bold text-slate-900">Smoking :</span>
                  <label className="inline-flex items-center gap-1 cursor-pointer">
                    <input
                      type="radio"
                      name="f_smoking"
                      checked={smoking === true}
                      onChange={() => setSmoking(true)}
                      disabled={isReadOnly}
                      className="accent-teal-700"
                    />
                    <span className="font-semibold">YES</span>
                  </label>
                  <label className="inline-flex items-center gap-1 cursor-pointer ml-1">
                    <input
                      type="radio"
                      name="f_smoking"
                      checked={smoking === false}
                      onChange={() => setSmoking(false)}
                      disabled={isReadOnly}
                      className="accent-teal-700"
                    />
                    <span className="font-semibold">NO</span>
                  </label>
                </div>
              </div>

              {/* Row 3: Age/Sex | BMI | Alcohol */}
              <div className="grid grid-cols-1 sm:grid-cols-12 border-b border-slate-200 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 py-1.5 px-2.5 items-center">
                <div className="sm:col-span-5 flex items-center gap-2 py-0.5">
                  <span className="font-bold text-slate-900">Age/Sex :</span>
                  <span className="font-semibold text-slate-800">{patientAge}</span>
                  <span className="text-slate-400">|</span>
                  <label className="inline-flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={patientGender === 'M' || patientGender === 'Male'}
                      readOnly
                      className="accent-teal-700"
                    />
                    <span className="font-semibold">M</span>
                  </label>
                  <label className="inline-flex items-center gap-1 ml-1">
                    <input
                      type="checkbox"
                      checked={patientGender === 'F' || patientGender === 'Female'}
                      readOnly
                      className="accent-teal-700"
                    />
                    <span className="font-semibold">F</span>
                  </label>
                </div>
                <div className="sm:col-span-3 flex items-center gap-2 py-0.5 sm:px-2">
                  <span className="font-bold text-slate-900">BMI :</span>
                  <span className="font-bold text-slate-800 px-1.5 py-0.5 bg-white border border-slate-300 rounded">
                    {computedBmi || '—'}
                  </span>
                </div>
                <div className="sm:col-span-4 flex items-center gap-3 py-0.5 sm:px-2">
                  <span className="font-bold text-slate-900">Alcohol :</span>
                  <label className="inline-flex items-center gap-1 cursor-pointer">
                    <input
                      type="radio"
                      name="f_alcohol"
                      checked={alcohol === true}
                      onChange={() => setAlcohol(true)}
                      disabled={isReadOnly}
                      className="accent-teal-700"
                    />
                    <span className="font-semibold">YES</span>
                  </label>
                  <label className="inline-flex items-center gap-1 cursor-pointer ml-1">
                    <input
                      type="radio"
                      name="f_alcohol"
                      checked={alcohol === false}
                      onChange={() => setAlcohol(false)}
                      disabled={isReadOnly}
                      className="accent-teal-700"
                    />
                    <span className="font-semibold">NO</span>
                  </label>
                </div>
              </div>

              {/* Row 4: CO-MORBIDITIES (ONLY checked conditions with individual durations) | Allergy */}
              <div className="grid grid-cols-1 sm:grid-cols-12 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 py-2 px-2.5 items-start">
                <div className="sm:col-span-8 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900 text-xs shrink-0">CO-MORBIDITIES :</span>

                    {comorbidities.length === 0 ? (
                      <span className="text-xs text-slate-400 italic">None recorded</span>
                    ) : (
                      comorbidities.map((cond: string) => (
                        <div
                          key={cond}
                          className="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded px-2 py-0.5 shadow-2xs"
                        >
                          <span className="font-bold text-slate-900 text-xs">{cond}</span>
                          <span className="text-[10px] text-slate-500 font-semibold uppercase">Dur:</span>
                          <input
                            type="text"
                            value={getConditionDuration(cond)}
                            onChange={(e) => updateConditionDuration(cond, e.target.value)}
                            disabled={isReadOnly}
                            placeholder="e.g. 5 yrs"
                            className="w-20 sm:w-24 px-1.5 py-0.5 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600 focus:border-teal-600"
                          />
                          {!isReadOnly && (
                            <button
                              type="button"
                              onClick={() => removeComorbidity(cond)}
                              className="text-slate-400 hover:text-red-600 transition-colors ml-0.5 p-0.5 cursor-pointer"
                              title={`Remove ${cond}`}
                            >
                              <X size={12} />
                            </button>
                          )}
                        </div>
                      ))
                    )}

                    {/* + Add Condition selector for Doctor */}
                    {!isReadOnly && (
                      <div className="relative inline-block">
                        {showAddComorbidity ? (
                          <div className="flex items-center gap-1 bg-white border border-slate-300 rounded p-1 shadow-md">
                            <select
                              onChange={(e) => {
                                if (e.target.value && e.target.value !== '__custom__') {
                                  handleAddComorbidity(e.target.value);
                                }
                              }}
                              defaultValue=""
                              className="text-xs border border-slate-300 rounded px-1.5 py-0.5 bg-white font-medium cursor-pointer"
                            >
                              <option value="" disabled>-- Select Condition --</option>
                              {['DM', 'HTN', 'Seizures', 'Thyroid', 'CAD', 'CKD', 'COPD/BA', 'CVA/TIA', 'Haemophilia', 'Bronchial asthma', 'Arthritis', 'Cancer', 'Tuberculosis', 'Anemia', 'Jaundice', 'Gastric Ulcer', '__custom__'].map((opt) => (
                                <option key={opt} value={opt} disabled={comorbidities.includes(opt)}>
                                  {opt === '__custom__' ? '+ Type Custom Condition...' : opt}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={newComorbidityInput}
                              onChange={(e) => setNewComorbidityInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAddComorbidity(newComorbidityInput);
                                }
                              }}
                              placeholder="or type here..."
                              className="w-28 text-xs border border-slate-300 rounded px-1.5 py-0.5"
                            />
                            {newComorbidityInput.trim() && (
                              <button
                                type="button"
                                onClick={() => handleAddComorbidity(newComorbidityInput)}
                                className="px-1.5 py-0.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded cursor-pointer"
                              >
                                Add
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setShowAddComorbidity(false);
                                setNewComorbidityInput('');
                              }}
                              className="text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                              title="Cancel"
                            >
                              <X size={13} />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setShowAddComorbidity(true)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 hover:text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded px-2 py-0.5 transition-colors cursor-pointer"
                          >
                            <Plus size={12} strokeWidth={2.5} />
                            <span>Add Condition</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="sm:col-span-4 sm:px-2 pt-1 sm:pt-0">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">Allergy :</span>
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="radio"
                        name="f_allergy"
                        checked={allergy === true}
                        onChange={() => setAllergy(true)}
                        disabled={isReadOnly}
                        className="accent-teal-700"
                      />
                      <span className="font-semibold">YES</span>
                    </label>
                    <label className="inline-flex items-center gap-1 cursor-pointer ml-1">
                      <input
                        type="radio"
                        name="f_allergy"
                        checked={allergy === false}
                        onChange={() => setAllergy(false)}
                        disabled={isReadOnly}
                        className="accent-teal-700"
                      />
                      <span className="font-semibold">NO</span>
                    </label>
                  </div>
                  {allergy && (
                    <input
                      type="text"
                      value={allergyDetails}
                      onChange={(e) => setAllergyDetails(e.target.value)}
                      disabled={isReadOnly}
                      placeholder="Specify allergen (e.g. Penicillin, Sulfa)..."
                      className="w-full mt-1 px-2 py-0.5 bg-white border border-slate-300 rounded text-[11px] text-slate-800 focus:ring-1 focus:ring-teal-600"
                    />
                  )}
                </div>
              </div>

              {/* Row 5: Past Surgeries & Family Medical History (Auto-fetched from OP Registration) */}
              <div className="grid grid-cols-1 sm:grid-cols-12 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-t border-slate-200 py-1.5 px-2.5 items-center bg-slate-50/30 text-xs">
                <div className="sm:col-span-6 flex items-center gap-2 py-0.5">
                  <span className="font-bold text-slate-900 shrink-0">Past Surgeries :</span>
                  <input
                    type="text"
                    value={pastSurgeries}
                    onChange={(e) => setPastSurgeries(e.target.value)}
                    disabled={isReadOnly}
                    placeholder="e.g. Appendectomy or None"
                    className="flex-1 px-2 py-0.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 focus:ring-1 focus:ring-teal-600 focus:border-teal-600"
                  />
                </div>
                <div className="sm:col-span-6 flex items-center gap-2 py-0.5 sm:px-2">
                  <span className="font-bold text-slate-900 shrink-0">Family History :</span>
                  <input
                    type="text"
                    value={familyHistory}
                    onChange={(e) => setFamilyHistory(e.target.value)}
                    disabled={isReadOnly}
                    placeholder="e.g. Diabetes, Hypertension or None"
                    className="flex-1 px-2 py-0.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 focus:ring-1 focus:ring-teal-600 focus:border-teal-600"
                  />
                </div>
              </div>

              {/* Row 6: Current Regular Medications (Auto-fetched from OP Registration / Triage, one by one) */}
              <div className="border-t border-slate-200 py-1.5 px-2.5 bg-slate-50/20 flex items-start gap-2 text-xs">
                <span className="font-bold text-slate-900 shrink-0 pt-1">Current Medications :</span>
                <textarea
                  rows={Math.max(2, (regularMedicationsText || '').split(/\r?\n/).filter(Boolean).length)}
                  value={regularMedicationsText}
                  onChange={(e) => setRegularMedicationsText(e.target.value)}
                  disabled={isReadOnly}
                  placeholder="1. Tab Metformin 500mg (1-0-1)&#10;2. Tab Atorvastatin 10mg (0-0-1)"
                  className="flex-1 px-2 py-1 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 focus:ring-1 focus:ring-teal-600 focus:border-teal-600 leading-relaxed resize-y"
                />
              </div>

            </div>

            {/* Split Section: COMPLAINTS & ON EXAMINATION */}
            <div className="grid grid-cols-1 lg:grid-cols-12 border border-slate-300 rounded overflow-hidden divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
              
              {/* Left Column: COMPLAINTS */}
              <div className="lg:col-span-6 p-3 flex flex-col justify-between bg-white">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <h3 className="font-black text-slate-900 uppercase tracking-wide text-xs">
                      COMPLAINTS :
                    </h3>
                    {!isReadOnly && (
                      <AIAssistButton
                        fieldName="Chief Complaints"
                        fieldType="CHIEF_COMPLAINT"
                        currentValue={visit?.chiefComplaint}
                        patientContext={{
                          age: visit?.patient?.age,
                          gender: visit?.patient?.gender,
                          bloodPressure: visit?.bloodPressure,
                          saturation: visit?.saturation,
                          weight: visit?.weight,
                        }}
                        onApply={(text) => setVisit((prev: any) => ({ ...prev, chiefComplaint: text }))}
                      />
                    )}
                  </div>

                  <textarea
                    value={visit?.chiefComplaint || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setVisit((prev: any) => ({ ...prev, chiefComplaint: val }));
                    }}
                    disabled={isReadOnly}
                    rows={8}
                    placeholder="Record chief complaints and duration (e.g. Fever x 3 days, cough, throat pain)..."
                    className="w-full p-2.5 bg-white border border-slate-300 rounded text-xs text-slate-900 focus:ring-1 focus:ring-teal-600 focus:border-teal-600 resize-none leading-relaxed disabled:bg-slate-50 disabled:text-slate-700"
                  />
                </div>

                {!isReadOnly && (
                  <div className="pt-2 flex items-center justify-between flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setShowComplaintPicklist(true)}
                      className="text-[11px] font-bold text-teal-700 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={12} /> Choose from Complaints List
                    </button>
                    <div className="flex items-center gap-1 flex-wrap">
                      <div className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 mr-1">
                        <span className="text-[10px] font-bold text-slate-500">Dur:</span>
                        <input
                          type="text"
                          value={complaintDurationVal}
                          onChange={(e) => setComplaintDurationVal(e.target.value)}
                          className="w-7 text-center text-[10px] font-bold text-slate-800 bg-white border border-slate-300 rounded px-0.5 py-0 outline-none focus:border-teal-600"
                          title="Duration number"
                        />
                        <select
                          value={complaintDurationUnit}
                          onChange={(e) => setComplaintDurationUnit(e.target.value)}
                          className="text-[10px] font-semibold text-slate-700 bg-transparent outline-none cursor-pointer"
                        >
                          <option value="Days">Days</option>
                          <option value="Weeks">Weeks</option>
                          <option value="Months">Months</option>
                          <option value="Hours">Hours</option>
                        </select>
                      </div>
                      {['Fever', 'Cough', 'Chest pain', 'Headache'].map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => {
                            const sentence = formatComplaintSentence(chip);
                            setVisit((prev: any) => {
                              const existing = prev?.chiefComplaint?.trim();
                              const updated = existing ? `${existing}\n${sentence}` : sentence;
                              return { ...prev, chiefComplaint: updated };
                            });
                          }}
                          className="text-[10px] bg-slate-100 text-slate-700 hover:bg-teal-50 hover:text-teal-800 border border-slate-200 rounded px-1.5 py-0.5 cursor-pointer"
                        >
                          +{chip}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Right Column: ON EXAMINATION & VITALS */}
              <div className="lg:col-span-6 p-3 bg-white flex flex-col justify-between">
                <div>
                  <h3 className="font-black text-slate-900 uppercase tracking-wide text-xs mb-2">
                    ON EXAMINATION :
                  </h3>

                  {/* Dynamic Examination Checkboxes Grid matching Image 2 Layout */}
                  {(() => {
                    const activeItems = (caseSheetConfig?.examinationItems || DEFAULT_OP_CASESHEET_CONFIG.examinationItems || []).filter((e: any) => e.active);
                    const findItem = (key: string) => activeItems.find((e: any) => e.key.toLowerCase() === key.toLowerCase());

                    const renderItem = (key: string, defaultLabel: string) => {
                      const item = findItem(key);
                      const label = item?.label || defaultLabel;
                      const isChecked = examinationState[key] ?? false;
                      return (
                        <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => setExaminationState(prev => ({ ...prev, [key]: e.target.checked }))}
                            disabled={isReadOnly}
                            className="accent-teal-700 w-3.5 h-3.5 rounded"
                          />
                          <span className="font-semibold text-slate-800 text-[11px]">{label}</span>
                        </label>
                      );
                    };

                    const standardKeys = ['conscious', 'drowsy', 'oriented', 'disoriented', 'febrile', 'afebrile', 'pallor', 'icterus', 'cyanosis', 'clubbing', 'lymphadenopathy', 'edema'];
                    const customItems = activeItems.filter((e: any) => !standardKeys.includes(e.key.toLowerCase()));

                    return (
                      <div className="space-y-1 text-xs mb-2">
                        {/* Row 1: Conscious / Drowsy */}
                        <div className="grid grid-cols-3 gap-x-2">
                          {renderItem('conscious', 'Conscious')}
                          {renderItem('drowsy', 'Drowsy')}
                          <div></div>
                        </div>

                        {/* Row 2: Oriented / Disoriented */}
                        <div className="grid grid-cols-3 gap-x-2">
                          {renderItem('oriented', 'Oriented')}
                          {renderItem('disoriented', 'Disoriented')}
                          <div></div>
                        </div>

                        {/* Row 3: Febrile / Afebrile */}
                        <div className="grid grid-cols-3 gap-x-2">
                          {renderItem('febrile', 'Febrile')}
                          {renderItem('afebrile', 'Afebrile')}
                          <div></div>
                        </div>

                        {/* Row 4: Pallor / Icterus / Cyanosis */}
                        <div className="grid grid-cols-3 gap-x-2">
                          {renderItem('pallor', 'Pallor')}
                          {renderItem('icterus', 'Icterus')}
                          {renderItem('cyanosis', 'Cyanosis')}
                        </div>

                        {/* Row 5: Clubbing / Lymphadenopathy / Edema */}
                        <div className="grid grid-cols-3 gap-x-2">
                          {renderItem('clubbing', 'Clubbing')}
                          {renderItem('lymphadenopathy', 'Lymphadenopathy')}
                          {renderItem('edema', 'Edema')}
                        </div>

                        {/* Custom items from config if any */}
                        {customItems.length > 0 && (
                          <div className="grid grid-cols-3 gap-y-1 gap-x-2 pt-1 border-t border-slate-100">
                            {customItems.map((item: any) => renderItem(item.key, item.label))}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Hydration: aligned in 3 columns matching paper sheet */}
                  <div className="grid grid-cols-3 gap-x-2 items-center border-t border-slate-200 pt-1.5 mb-2.5">
                    <span className="font-bold text-slate-900 text-[11px]">Hydration :</span>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                      <input type="radio" name="fc_hydration" checked={hydration === 'Fair'} onClick={() => setHydration(prev => prev === 'Fair' ? '' : 'Fair')} onChange={() => {}} disabled={isReadOnly} className="accent-teal-700 w-3.5 h-3.5" />
                      <span className="font-semibold text-slate-800 text-[11px]">Fair</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                      <input type="radio" name="fc_hydration" checked={hydration === 'Poor'} onClick={() => setHydration(prev => prev === 'Poor' ? '' : 'Poor')} onChange={() => {}} disabled={isReadOnly} className="accent-teal-700 w-3.5 h-3.5" />
                      <span className="font-semibold text-slate-800 text-[11px]">Poor</span>
                    </label>
                  </div>

                  {/* VITALS Sub-box */}
                  <div className="border-t-2 border-dashed border-slate-200 pt-2 space-y-2">
                    <h4 className="font-black text-slate-900 uppercase text-xs">VITALS :</h4>

                    {(caseSheetConfig?.vitalsParameters || DEFAULT_OP_CASESHEET_CONFIG.vitalsParameters || [])
                      .filter((v: any) => v.active)
                      .map((item: any) => {
                        const isStandard = ['pulseRate', 'bloodPressure', 'saturation', 'respiratoryRate', 'temperature'].includes(item.key);
                        const value = isStandard
                          ? ((visit as any)[item.key] ?? vitalsState[item.key] ?? '')
                          : (vitalsState[item.key] ?? '');
                        const options: string[] = item.options || [];

                        return (
                          <div key={item.id} className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="w-36 font-bold text-slate-800 shrink-0 text-xs">{item.label} :</span>
                              <input
                                type="text"
                                value={value}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setVitalsState(prev => ({ ...prev, [item.key]: val }));
                                  if (isStandard) {
                                    setVisit((prev: any) => ({ ...prev, [item.key]: val }));
                                  }
                                }}
                                disabled={isReadOnly}
                                placeholder={item.placeholder || (item.key === 'pulseRate' ? '72' : item.key === 'bloodPressure' ? '120/80' : item.key === 'saturation' ? '98' : item.key === 'respiratoryRate' ? '18' : item.key === 'temperature' ? '98.4' : '')}
                                className={`${item.key === 'bloodPressure' ? 'w-24' : 'w-20'} px-2 py-0.5 bg-white border border-slate-300 rounded font-semibold text-xs focus:ring-1 focus:ring-teal-600 focus:border-teal-600`}
                              />
                              {item.unit && <span className="text-slate-600 font-medium text-xs">{item.unit}</span>}
                            </div>

                            {/* Sub-options (e.g. R, L, UL, LL, Sitting, Supine, RA, O2 L/min, or custom options) */}
                            {options.length > 0 && (
                              <div className="ml-36 flex flex-wrap items-center gap-2 text-[11px] text-slate-700">
                                {options.map((opt: string, idx: number) => {
                                  let isSelected = false;
                                  if (item.key === 'bloodPressure') {
                                    if (opt === 'R') isSelected = bpArm === 'R';
                                    else if (opt === 'L') isSelected = bpArm === 'L';
                                    else if (opt === 'UL') isSelected = bpExtremity === 'UL';
                                    else if (opt === 'LL') isSelected = bpExtremity === 'LL';
                                    else if (opt === 'Sitting') isSelected = bpPosition === 'Sitting';
                                    else if (opt === 'Supine') isSelected = bpPosition === 'Supine';
                                    else isSelected = (vitalsOptionsState[item.key] || []).includes(opt);
                                  } else if (item.key === 'saturation') {
                                    if (opt === 'RA') isSelected = spo2Source === 'RA';
                                    else if (opt === 'O2 L/min' || opt === 'O2') isSelected = spo2Source === 'O2';
                                    else isSelected = (vitalsOptionsState[item.key] || []).includes(opt);
                                  } else {
                                    isSelected = (vitalsOptionsState[item.key] || []).includes(opt);
                                  }

                                  const handleToggle = () => {
                                    if (isReadOnly) return;
                                    if (item.key === 'bloodPressure') {
                                      if (opt === 'R') setBpArm(prev => prev === 'R' ? '' : 'R');
                                      else if (opt === 'L') setBpArm(prev => prev === 'L' ? '' : 'L');
                                      else if (opt === 'UL') setBpExtremity(prev => prev === 'UL' ? '' : 'UL');
                                      else if (opt === 'LL') setBpExtremity(prev => prev === 'LL' ? '' : 'LL');
                                      else if (opt === 'Sitting') setBpPosition(prev => prev === 'Sitting' ? '' : 'Sitting');
                                      else if (opt === 'Supine') setBpPosition(prev => prev === 'Supine' ? '' : 'Supine');
                                      else {
                                        setVitalsOptionsState(prev => {
                                          const curr = prev[item.key] || [];
                                          const next = curr.includes(opt) ? curr.filter(x => x !== opt) : [...curr, opt];
                                          return { ...prev, [item.key]: next };
                                        });
                                      }
                                    } else if (item.key === 'saturation') {
                                      if (opt === 'RA') setSpo2Source(prev => prev === 'RA' ? '' : 'RA');
                                      else if (opt === 'O2 L/min' || opt === 'O2') setSpo2Source(prev => prev === 'O2' ? '' : 'O2');
                                      else {
                                        setVitalsOptionsState(prev => {
                                          const curr = prev[item.key] || [];
                                          const next = curr.includes(opt) ? curr.filter(x => x !== opt) : [...curr, opt];
                                          return { ...prev, [item.key]: next };
                                        });
                                      }
                                    } else {
                                      setVitalsOptionsState(prev => {
                                        const curr = prev[item.key] || [];
                                        const next = curr.includes(opt) ? curr.filter(x => x !== opt) : [...curr, opt];
                                        return { ...prev, [item.key]: next };
                                      });
                                    }
                                  };

                                  return (
                                    <span key={idx} className="inline-flex items-center gap-1">
                                      {(opt === 'UL' || opt === 'Sitting') && <span className="text-slate-300 mr-1">|</span>}
                                      <label className="inline-flex items-center gap-1 cursor-pointer select-none">
                                        <input
                                          type="radio"
                                          name={`vital_opt_${item.id}_${idx}`}
                                          checked={isSelected}
                                          onClick={handleToggle}
                                          onChange={() => {}}
                                          disabled={isReadOnly}
                                          className="accent-teal-700"
                                        />
                                        <span>{opt}</span>
                                      </label>
                                      {(opt === 'O2 L/min' || opt === 'O2') && isSelected && (
                                        <input
                                          type="text"
                                          value={spo2FlowRate}
                                          onChange={(e) => setSpo2FlowRate(e.target.value)}
                                          disabled={isReadOnly}
                                          placeholder="Flow"
                                          className="w-14 px-1 py-0.5 border border-slate-300 rounded text-[10px]"
                                        />
                                      )}
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>

                </div>
              </div>

            </div>

            {/* Lower Section: SYSTEMIC EXAMINATION & INVESTIGATIONS */}
            <div className="grid grid-cols-1 lg:grid-cols-12 border border-slate-300 rounded overflow-hidden divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
              
              {/* Left Column: SYSTEMIC EXAMINATION */}
              <div className="lg:col-span-6 p-3 bg-white space-y-2">
                <h3 className="font-black text-slate-900 uppercase tracking-wide text-xs mb-1">
                  SYSTEMIC EXAMINATION :
                </h3>

                {/* Dynamic Systemic Sections */}
                {(caseSheetConfig?.systemicSections || []).filter((s: any) => s.active).map((item: any) => (
                  <div key={item.id} className="flex items-center gap-2">
                    <span className="w-40 font-bold text-slate-800 shrink-0">{item.label} :</span>
                    <input
                      type="text"
                      value={systemicState[item.key] ?? (item.key === 'cvs' ? cvs : item.key === 'rs' ? rs : item.key === 'pa' ? pa : '')}
                      onChange={(e) => {
                        let val = e.target.value;
                        if (val && val.length > 0) {
                          val = val.charAt(0).toUpperCase() + val.slice(1);
                        }
                        setSystemicState(prev => ({ ...prev, [item.key]: val }));
                        if (item.key === 'cvs') setCvs(val);
                        if (item.key === 'rs') setRs(val);
                        if (item.key === 'pa') setPa(val);
                      }}
                      onBlur={(e) => {
                        let val = e.target.value.trim();
                        if (val) {
                          val = val.charAt(0).toUpperCase() + val.slice(1);
                          setSystemicState(prev => ({ ...prev, [item.key]: val }));
                          if (item.key === 'cvs') setCvs(val);
                          if (item.key === 'rs') setRs(val);
                          if (item.key === 'pa') setPa(val);
                        }
                      }}
                      disabled={isReadOnly}
                      placeholder={item.placeholder || 'Findings...'}
                      className="flex-1 px-2 py-1 bg-white border border-slate-300 rounded text-xs focus:ring-1 focus:ring-teal-600 focus:border-teal-600"
                    />
                  </div>
                ))}

                <div className="border-t border-slate-200 pt-2 space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-900">Central Nervous System :</span>
                    <span className="font-semibold text-slate-700">GCS :</span>
                    <span>E</span>
                    <input
                      type="text"
                      value={gcsE}
                      onChange={(e) => setGcsE(e.target.value)}
                      disabled={isReadOnly}
                      placeholder="4"
                      className="w-9 px-1 py-0.5 text-center font-bold bg-white border border-slate-300 rounded text-xs"
                    />
                    <span>V</span>
                    <input
                      type="text"
                      value={gcsV}
                      onChange={(e) => setGcsV(e.target.value)}
                      disabled={isReadOnly}
                      placeholder="5"
                      className="w-9 px-1 py-0.5 text-center font-bold bg-white border border-slate-300 rounded text-xs"
                    />
                    <span>M</span>
                    <input
                      type="text"
                      value={gcsM}
                      onChange={(e) => setGcsM(e.target.value)}
                      disabled={isReadOnly}
                      placeholder="6"
                      className="w-9 px-1 py-0.5 text-center font-bold bg-white border border-slate-300 rounded text-xs"
                    />
                    <span>=</span>
                    <span className="font-bold text-slate-800 px-1.5 py-0.5 bg-slate-100 border border-slate-300 rounded">
                      {gcsTotal || '—'}
                    </span>
                    <span className="text-slate-600 font-medium">/15</span>
                  </div>

                  <div className="pl-2">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={movingAll4Limbs}
                        onChange={(e) => setMovingAll4Limbs(e.target.checked)}
                        disabled={isReadOnly}
                        className="accent-teal-700 w-3.5 h-3.5"
                      />
                      <span className="font-bold text-slate-800">Moving All 4 Limbs</span>
                    </label>

                    <div className="flex items-center gap-6 mt-2 flex-wrap">
                      <span className="font-bold text-slate-900">Pupils :</span>

                      {/* Right Pupil */}
                      <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2 py-1 rounded">
                        <span className="font-bold px-1.5 py-0.5 bg-white border border-slate-300 rounded text-[10px]">R</span>
                        <input
                          type="text"
                          value={pupilsR}
                          onChange={(e) => setPupilsR(e.target.value)}
                          disabled={isReadOnly}
                          placeholder="3"
                          className="w-10 px-1 py-0.5 text-center bg-white border border-slate-300 rounded text-xs"
                        />
                        <span>mm</span>
                        <label className="inline-flex items-center gap-1 ml-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={pupilsRRtl}
                            onChange={(e) => setPupilsRRtl(e.target.checked)}
                            disabled={isReadOnly}
                            className="accent-teal-700"
                          />
                          <span className="text-[11px] font-semibold">RTL</span>
                        </label>
                      </div>

                      {/* Left Pupil */}
                      <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2 py-1 rounded">
                        <span className="font-bold px-1.5 py-0.5 bg-white border border-slate-300 rounded text-[10px]">L</span>
                        <input
                          type="text"
                          value={pupilsL}
                          onChange={(e) => setPupilsL(e.target.value)}
                          disabled={isReadOnly}
                          placeholder="3"
                          className="w-10 px-1 py-0.5 text-center bg-white border border-slate-300 rounded text-xs"
                        />
                        <span>mm</span>
                        <label className="inline-flex items-center gap-1 ml-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={pupilsLRtl}
                            onChange={(e) => setPupilsLRtl(e.target.checked)}
                            disabled={isReadOnly}
                            className="accent-teal-700"
                          />
                          <span className="text-[11px] font-semibold">RTL</span>
                        </label>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 mt-2.5 pt-2 border-t border-slate-200/80">
                      <span className="font-bold text-slate-900 shrink-0 pt-1">Notes :</span>
                      <textarea
                        rows={2}
                        value={systemicNotes}
                        onChange={(e) => setSystemicNotes(e.target.value)}
                        disabled={isReadOnly}
                        placeholder="Additional systemic examination notes..."
                        className="flex-1 px-2 py-1 bg-white border border-slate-300 rounded text-xs focus:ring-1 focus:ring-teal-600 focus:border-teal-600 resize-y"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: INVESTIGATIONS (17 Form Parameters) */}
              <div className="lg:col-span-6 p-3 bg-white space-y-2">
                <h3 className="font-black text-slate-900 uppercase tracking-wide text-xs mb-1">
                  INVESTIGATIONS :
                </h3>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(caseSheetConfig?.investigationParameters || []).filter((i: any) => i.active).map((item: any) => {
                    const val = investigationsState[item.key] ?? (
                      item.key === 'hb' ? invHb :
                      item.key === 'tlc' ? invTlc :
                      item.key === 'plt' ? invPlt :
                      item.key === 'urea' ? invUrea :
                      item.key === 'creat' ? invCreat :
                      item.key === 'egfr' ? invEgfr :
                      item.key === 'na' ? invNa :
                      item.key === 'k' ? invK :
                      item.key === 'hco3' ? invHco3 :
                      item.key === 'rbs' ? invRbs :
                      item.key === 'fbs' ? invFbs :
                      item.key === 'ppbs' ? invPpbs :
                      item.key === 'hba1c' ? invHba1c :
                      item.key === 'ecg' ? invEcg :
                      item.key === 'tchol' ? invTchol :
                      item.key === 'tgl' ? invTgl :
                      item.key === 'ldl' ? invLdl :
                      item.key === 'others' ? invOthers : ''
                    );
                    const isWide = item.key === 'others' || item.key === 'ecg';
                    return (
                      <div key={item.id} className={`flex items-center gap-1 ${isWide ? 'col-span-2 sm:col-span-3' : ''}`}>
                        <span className="font-bold text-slate-800 shrink-0 text-xs min-w-[50px]">{item.label} :</span>
                        <input
                          type="text"
                          value={val}
                          onChange={(e) => {
                            const v = e.target.value;
                            setInvestigationsState(prev => ({ ...prev, [item.key]: v }));
                            if (item.key === 'hb') setInvHb(v);
                            else if (item.key === 'tlc') setInvTlc(v);
                            else if (item.key === 'plt') setInvPlt(v);
                            else if (item.key === 'urea') setInvUrea(v);
                            else if (item.key === 'creat') setInvCreat(v);
                            else if (item.key === 'egfr') setInvEgfr(v);
                            else if (item.key === 'na') setInvNa(v);
                            else if (item.key === 'k') setInvK(v);
                            else if (item.key === 'hco3') setInvHco3(v);
                            else if (item.key === 'rbs') setInvRbs(v);
                            else if (item.key === 'fbs') setInvFbs(v);
                            else if (item.key === 'ppbs') setInvPpbs(v);
                            else if (item.key === 'hba1c') setInvHba1c(v);
                            else if (item.key === 'ecg') setInvEcg(v);
                            else if (item.key === 'tchol') setInvTchol(v);
                            else if (item.key === 'tgl') setInvTgl(v);
                            else if (item.key === 'ldl') setInvLdl(v);
                            else if (item.key === 'others') setInvOthers(v);
                          }}
                          disabled={isReadOnly}
                          placeholder={item.placeholder || (item.unit ? `in ${item.unit}` : '')}
                          className="w-full px-1.5 py-0.5 bg-white border border-slate-300 rounded text-xs focus:ring-1 focus:ring-teal-500"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>

            {/* Bottom Nav to Next Tab */}
            <div className="flex justify-between pt-2">
              <span className="text-[11px] text-slate-400 italic">
                * Clean Universal Case Sheet — Ready for consultation and printing.
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('investigation')}
                className="flex items-center gap-1.5 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded transition-colors cursor-pointer"
              >
                Next: Investigation <ChevronRight size={13} />
              </button>
            </div>

          </div>
        )}

        {/* ════════════════ TAB 2: INVESTIGATION (SEPARATE AS BEFORE - IMAGE 2) ════════════════ */}
        {activeTab === 'investigation' && (
          <div className="bg-white border border-slate-300 rounded-lg p-5 shadow-xs space-y-5">
            <InvestigationInlineView
              opVisitId={visit.id}
              visit={visit}
              isReadOnly={isReadOnly}
              onRefresh={fetchVisitDetails}
              expandedImage={expandedImage}
              setExpandedImage={setExpandedImage}
              icd10Diagnoses={icd10Diagnoses}
            />

            {/* Bottom Nav */}
            <div className="flex justify-between pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setActiveTab('casesheet')}
                className="px-3 py-1.5 border border-slate-300 text-xs font-semibold rounded text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('lab_report')}
                className="flex items-center gap-1.5 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded transition-colors cursor-pointer"
              >
                Next: Lab Report <ChevronRight size={13} />
              </button>
            </div>
          </div>
        )}

        {/* ════════════════ TAB 3: LAB REPORT (DIAGNOSTIC & LAB RESULTS) ════════════════ */}
        {activeTab === 'lab_report' && (
          <div className="bg-white border border-slate-300 rounded-lg p-5 shadow-xs space-y-5">
            <DiagnosticResultsSummary
              diagnosticOrders={visit?.diagnosticOrders || []}
              patient={visit?.patient}
              doctorName={visit?.doctor ? `Dr. ${visit.doctor.firstName} ${visit.doctor.lastName || ''}`.trim() : undefined}
              onViewImage={setExpandedImage}
              onOrderMore={() => setActiveTab('investigation')}
            />

            {/* Bottom Nav */}
            <div className="flex justify-between pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setActiveTab('investigation')}
                className="px-3 py-1.5 border border-slate-300 text-xs font-semibold rounded text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('diagnosis')}
                className="flex items-center gap-1.5 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded transition-colors cursor-pointer"
              >
                Next: Diagnosis <ChevronRight size={13} />
              </button>
            </div>
          </div>
        )}

        {/* ════════════════ TAB 4: DIAGNOSIS (MATCHING IMAGE 1 & 2) ════════════════ */}
        {activeTab === 'diagnosis' && (
          <div className="bg-white border border-slate-300 rounded-lg p-5 shadow-xs space-y-6">
            
            {/* Top Area: Diagnosis with Rich Text Toolbar (Image 1) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800">
                  Diagnosis :
                </label>
                {!isReadOnly && (
                  <AIAssistButton
                    fieldName="Diagnosis"
                    fieldType="DIAGNOSIS"
                    currentValue={visit?.diagnosis || ''}
                    patientContext={{
                      age: visit?.patient?.age,
                      gender: visit?.patient?.gender,
                      bloodPressure: visit?.bloodPressure,
                      saturation: visit?.saturation,
                      temperature: visit?.temperature,
                      weight: visit?.weight,
                    }}
                    onApply={(text) => setVisit({ ...visit, diagnosis: text })}
                  />
                )}
              </div>

              {/* Rich Text Editor with Formatting Toolbar */}
              <ClinicalRichTextEditor
                value={visit?.diagnosis || ''}
                onChange={(html) => setVisit({ ...visit, diagnosis: html })}
                disabled={isReadOnly}
                minHeight="110px"
                placeholder="Document clinical diagnoses, fever type, acute/chronic conditions..."
              />
            </div>

            {/* ── Choose from the Diagnosis list (Quick Clinical Favorites & ICD-10) ── */}
            <div className="space-y-3 pt-2 border-t border-slate-200">
              {!isReadOnly ? (
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setShowDiagnosisPicklist(true)}
                    className="text-xs font-bold text-[#b85a1a] hover:text-[#923f0c] hover:underline flex items-center gap-1.5 cursor-pointer group transition-colors text-left"
                    title="Click to open Choose From The Diagnosis List picklist modal"
                  >
                    <Plus size={13} className="text-[#b85a1a] stroke-[3] group-hover:scale-125 transition-transform" />
                    <span className="underline decoration-[#b85a1a]/40 hover:decoration-[#b85a1a]">
                      Choose from the Diagnosis list
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDiagnosisPicklist(true)}
                    className="text-[11px] font-semibold text-teal-700 hover:text-teal-900 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={12} className="stroke-[3]" />
                    Open Specialty Picklist
                  </button>
                </div>
              ) : (
                icd10Diagnoses.length > 0 && (
                  <div className="text-xs font-bold text-slate-700">
                    Recorded Diagnoses (ICD-10)
                  </div>
                )
              )}

             
              {/* Input Row: ICD10 + Additional Findings + Add button (Image 1) */}
              {!isReadOnly && (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end bg-slate-50/70 p-3 rounded border border-slate-200">
                  {/* ICD10 Search with Autocomplete */}
                  <div className="md:col-span-6 relative">
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      ICD10
                    </label>
                    <input
                      type="text"
                      value={icd10Input}
                      onChange={(e) => handleIcd10Search(e.target.value)}
                      onFocus={() => {
                        if (icd10Input.trim()) setShowIcd10Dropdown(true);
                      }}
                      placeholder="Type code or disease name (e.g. A33, Tetanus, Dengue, A78)..."
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                    />

                    {/* Autocomplete Dropdown (Matching Image 1) */}
                    {showIcd10Dropdown && icd10SearchResults.length > 0 && (
                      <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-300 rounded shadow-lg z-50 max-h-56 overflow-y-auto divide-y divide-slate-100">
                        {icd10SearchResults.map((item) => (
                          <div
                            key={item.id}
                            onClick={() => handleSelectIcd10(item)}
                            className="p-2 hover:bg-purple-50 text-xs text-slate-800 cursor-pointer flex items-center justify-between transition-colors"
                          >
                            <span className="font-semibold text-purple-900">
                              {item.code} &rarr; <span className="font-normal text-slate-700">{item.description}</span>
                            </span>
                            <span className="text-[10px] text-slate-400 bg-slate-100 px-1 py-0.5 rounded shrink-0">
                              {item.sectionRef}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Additional Findings */}
                  <div className="md:col-span-4">
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      Additional Findings
                    </label>
                    <input
                      type="text"
                      value={additionalFindingsInput}
                      onChange={(e) => setAdditionalFindingsInput(e.target.value)}
                      placeholder="Clinical stage, severity, complications, or notes..."
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                    />
                  </div>

                  {/* Add Button (Purple as in Image 1) */}
                  <div className="md:col-span-2">
                    <button
                      type="button"
                      onClick={handleAddDiagnosisRow}
                      className="w-full py-1.5 px-4 bg-[#581c87] hover:bg-[#4a1470] text-white text-xs font-bold rounded shadow-2xs transition-colors cursor-pointer flex items-center justify-center gap-1"
                    >
                      Add
                    </button>
                  </div>
                </div>
              )}

              {/* ── Structured Diagnosis Table (Matching Image 2) ── */}
              <div className="border border-slate-200 rounded overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-[#f8fafc] text-[#b85a1a] font-bold border-b border-slate-200 text-[11px]">
                        <th className="py-2.5 px-3 w-12 text-center">S.No</th>
                        <th className="py-2.5 px-3">Chapter</th>
                        <th className="py-2.5 px-3">Section Ref</th>
                        <th className="py-2.5 px-3">Section</th>
                        <th className="py-2.5 px-3">Sub Section</th>
                        <th className="py-2.5 px-3">Additional Findings</th>
                        <th className="py-2.5 px-3 w-10 text-center"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-slate-800 bg-white">
                      {icd10Diagnoses.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-6 text-center text-slate-400 italic">
                            No structured ICD-10 diagnoses added. Search code above and click Add.
                          </td>
                        </tr>
                      ) : (
                        icd10Diagnoses.map((diag, index) => (
                          <tr key={diag.id || index} className="hover:bg-slate-50 transition-colors">
                            <td className="py-2.5 px-3 text-center text-slate-600 font-mono">{index + 1}.</td>
                            <td className="py-2.5 px-3 text-slate-800 text-[11px]">{diag.chapter}</td>
                            <td className="py-2.5 px-3 text-slate-700 text-[11px] font-semibold">{diag.sectionRef}</td>
                            <td className="py-2.5 px-3 font-bold text-slate-900">{diag.section}</td>
                            <td className="py-2.5 px-3 text-slate-600">{diag.subSection || '-'}</td>
                            <td className="py-2.5 px-3 text-slate-700">
                              {editingFindingId === diag.id ? (
                                <div className="flex items-center gap-1">
                                  <input
                                    type="text"
                                    value={editingFindingText}
                                    onChange={(e) => setEditingFindingText(e.target.value)}
                                    className="border border-teal-400 rounded px-1.5 py-0.5 text-xs bg-white w-full"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleSaveAdditionalFinding(diag.id)}
                                    className="text-xs text-teal-700 font-bold px-1.5 hover:underline"
                                  >
                                    Save
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-center gap-1.5">
                                  <span>{diag.additionalFindings || '-'}</span>
                                  {!isReadOnly && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingFindingId(diag.id);
                                        setEditingFindingText(diag.additionalFindings || '');
                                      }}
                                      title="Edit additional findings"
                                      className="text-slate-400 hover:text-[#b85a1a] transition-colors p-0.5"
                                    >
                                      <Edit2 size={11} />
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              {!isReadOnly && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveDiagnosisRow(diag.id)}
                                  title="Remove diagnosis"
                                  className="text-slate-400 hover:text-rose-600 font-bold transition-colors p-0.5 cursor-pointer"
                                >
                                  <X size={13} className="stroke-[3]" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Bottom Nav */}
            <div className="flex justify-between pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setActiveTab('lab_report')}
                className="px-3 py-1.5 border border-slate-300 text-xs font-semibold rounded text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('prescription')}
                className="flex items-center gap-1.5 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded transition-colors cursor-pointer"
              >
                Next: Prescription <ChevronRight size={13} />
              </button>
            </div>
          </div>
        )}

        {/* ════════════════ TAB 4: PRESCRIPTION ════════════════ */}
        {activeTab === 'prescription' && (
          <div className="bg-white border border-slate-300 rounded-lg p-5 shadow-xs space-y-4">
            <PrescriptionInlineView
              opVisitId={visit.id}
              visitStatus={visit.status}
              isReadOnly={isReadOnly}
              patient={visit?.patient}
              visitVitals={{
                weight: visit?.weight,
                height: visit?.height,
                bloodPressure: visit?.bloodPressure,
                saturation: visit?.saturation,
                temperature: visit?.temperature,
                pulseRate: visit?.pulseRate,
              }}
              patientAllergies={visit?.patient?.allergies}
              diagnosis={visit?.diagnosis}
              adviceText={visit?.postDiagnosticSummary || ''}
              onAdviceChange={(val) => setVisit({ ...visit, postDiagnosticSummary: val })}
              onCompleteConsultation={() => setShowCompleteConfirm(true)}
              onUpdateVitals={async (vitalsData: any) => {
                try {
                  const res = await fetch(`/api/op/visits/${visit.id}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(vitalsData),
                  });
                  const resJson = await res.json();
                  if (resJson.success) {
                    setVisit((prev: any) => ({ ...prev, ...vitalsData }));
                    toast.success('Vitals updated successfully');
                  }
                } catch (e) {
                  console.error('Failed to update vitals:', e);
                }
              }}
              initialItems={prescribedMedications}
              onSyncPrescriptions={(items) => setPrescribedMedications(items)}
            />

            {/* Bottom Nav */}
            <div className="flex justify-between pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setActiveTab('diagnosis')}
                className="px-3 py-1.5 border border-slate-300 text-xs font-semibold rounded text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('treatment')}
                className="flex items-center gap-1.5 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded transition-colors cursor-pointer"
              >
                Next: Treatment <ChevronRight size={13} />
              </button>
            </div>
          </div>
        )}

        {/* ════════════════ TAB 5: TREATMENT (MATCHING IMAGE 3 & 4) ════════════════ */}
        {activeTab === 'treatment' && (
          <div className="bg-white border border-slate-300 rounded-lg p-5 shadow-xs space-y-6">

            {/* ── Section 1: Treatment Advised (Image 4) ── */}
            <div className="space-y-3">
              <div className="border-b border-slate-200 pb-2 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-800">
                    Treatment Advised
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Advise clinical procedures, physiotherapy, wound care, and nursing interventions.
                  </p>
                </div>
               
              </div>

              {/* Auto Bundling Suggestions based on Diagnoses (Neutral OP Manage Theme) */}
              {icd10Diagnoses && icd10Diagnoses.length > 0 && getRecommendedTreatmentsForDiagnoses(icd10Diagnoses).length > 0 && (
                <div className="bg-slate-50 border border-slate-300 rounded p-2.5 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1">
                      Recommended Procedure Bundles:
                    </span>
                    {getRecommendedTreatmentsForDiagnoses(icd10Diagnoses).map((proc, idx) => {
                      const isAdded = advisedTreatments.some(t => t.treatmentName === proc.treatmentName);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            if (!isAdded) {
                              setAdvisedTreatments(prev => [
                                ...prev,
                                {
                                  id: `bundled-${Date.now()}-${idx}`,
                                  treatmentName: proc.treatmentName,
                                  quantity: proc.defaultQty,
                                  rate: proc.rate,
                                  total: proc.rate * proc.defaultQty,
                                  notes: `Recommended protocol for ${proc.forCondition}`,
                                  expectedDate: ''
                                }
                              ]);
                              toast.success(`Bundled protocol: ${proc.treatmentName}`);
                            }
                          }}
                          className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer shadow-2xs flex items-center gap-1 transition-all border ${
                            isAdded
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
                          }`}
                          title="Click to 1-click bundle this procedure into Advised Treatments"
                        >
                          {isAdded ? (
                            <Check size={11} className="stroke-[3] text-emerald-600" />
                          ) : (
                            <Plus size={11} className="stroke-[3] text-slate-500" />
                          )}
                          <span>{proc.treatmentName} ({proc.defaultQty} sessions) - ₹{proc.rate * proc.defaultQty}</span>
                          {isAdded && <span className="text-[9px] font-bold text-emerald-700 ml-0.5">✓ Added</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Inline Form Row (Image 4): Select Treatments + Quantity + Add notes + Expected Completion Date + Add */}
              {!isReadOnly && (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end bg-slate-50/70 p-3 rounded border border-slate-200">
                  {/* Select Treatments */}
                  <div className="sm:col-span-4">
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      Select Treatments :
                    </label>
                    <input
                      type="text"
                      list="treatment-options"
                      value={selectedTreatmentName}
                      onChange={(e) => setSelectedTreatmentName(e.target.value)}
                      placeholder="e.g. Physiotherapy, Dressing, Nebulization..."
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                    />
                    <datalist id="treatment-options">
                      {TREATMENT_MASTER_CATALOG.map((t) => (
                        <option key={t.id} value={t.name}>
                          {t.category} - ₹{t.defaultRate}
                        </option>
                      ))}
                    </datalist>
                  </div>

                  {/* Quantity */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      Quantity
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={treatmentQuantity}
                      onChange={(e) => setTreatmentQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs text-center"
                    />
                  </div>

                  {/* Add notes */}
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      Add notes
                    </label>
                    <input
                      type="text"
                      value={treatmentNotes}
                      onChange={(e) => setTreatmentNotes(e.target.value)}
                      placeholder="e.g. Daily session, lower back, sterile..."
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                    />
                  </div>

                  {/* Expected Completion Date */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      Expected Completion Date
                    </label>
                    <input
                      type="date"
                      value={treatmentExpectedDate}
                      onChange={(e) => setTreatmentExpectedDate(e.target.value)}
                      className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                    />
                  </div>

                  {/* Add button (Purple) */}
                  <div className="sm:col-span-1">
                    <button
                      type="button"
                      onClick={handleAddTreatmentRow}
                      className="w-full py-1.5 px-2 bg-[#581c87] hover:bg-[#4a1470] text-white text-xs font-bold rounded shadow-2xs transition-colors cursor-pointer flex items-center justify-center gap-1"
                    >
                      +Add
                    </button>
                  </div>
                </div>
              )}

              {/* Advised Treatments Table */}
              <div className="border border-slate-200 rounded overflow-hidden shadow-2xs">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#f8fafc] text-[#b85a1a] font-bold border-b border-slate-200 text-[11px]">
                      <th className="py-2.5 px-3 w-12 text-center">S.No</th>
                      <th className="py-2.5 px-3">Treatment / Procedure</th>
                      <th className="py-2.5 px-3 w-16 text-center">Qty</th>
                      <th className="py-2.5 px-3">Notes / Instructions</th>
                      <th className="py-2.5 px-3 w-32">Expected Date</th>
                      <th className="py-2.5 px-3 w-28 text-right">Est. Rate</th>
                      <th className="py-2.5 px-3 w-10 text-center"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white font-medium text-slate-800">
                    {advisedTreatments.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-5 text-center text-slate-400 italic">
                          No clinical treatments advised yet. Select a treatment above and click +Add.
                        </td>
                      </tr>
                    ) : (
                      advisedTreatments.map((t, idx) => (
                        <tr key={t.id || idx} className="hover:bg-slate-50 transition-colors">
                          <td className="py-2 px-3 text-center text-slate-500 font-mono">{idx + 1}.</td>
                          <td className="py-2 px-3 font-bold text-slate-900">{t.treatmentName}</td>
                          <td className="py-2 px-3 text-center font-mono">{t.quantity}</td>
                          <td className="py-2 px-3 text-slate-600">{t.notes || '-'}</td>
                          <td className="py-2 px-3 text-slate-600 text-[11px]">{t.expectedDate || '-'}</td>
                          <td className="py-2 px-3 text-right font-mono font-semibold text-teal-800">
                            ₹{(t.rate * t.quantity).toFixed(2)}
                          </td>
                          <td className="py-2 px-3 text-center">
                            {!isReadOnly && (
                              <button
                                type="button"
                                onClick={() => handleRemoveTreatmentRow(t.id)}
                                title="Remove treatment"
                                className="text-slate-400 hover:text-rose-600 font-bold transition-colors cursor-pointer"
                              >
                                <X size={13} className="stroke-[3]" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Rx Advised Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-slate-700">Rx Advised :</span>
                  {advisedTreatments.map((t) => (
                    <span
                      key={t.id}
                      className="px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-900 border border-purple-200 text-[11px] font-semibold"
                    >
                      {t.treatmentName} ({t.quantity})
                    </span>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSendTreatmentsToCashier}
                    disabled={advisedTreatments.length === 0 || sendingTreatmentsToCashier || isReadOnly}
                    className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                    title="Send advised clinical treatments to Cashier for payment collection"
                  >
                    {sendingTreatmentsToCashier ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
                    Send to Cashier / Billing
                  </button>
                </div>
              </div>
            </div>



            {/* ── Section 2: Treatment Billed (Image 3 & 4) ── */}
            <div className="space-y-3 pt-4 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-800">
                  Treatment Billed
                </h3>
                <span className="text-[11px] text-slate-500">
                  Paid / billed clinical procedures collected by Cashier
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap text-xs">
                <span className="font-bold text-slate-700">Rx Billed :</span>
                {(() => {
                  const billedItemsList: Array<{ id: string; name: string; amount: number; status: 'PAID' | 'PENDING'; ref?: string }> = [];

                  // 1. Check visit.billingItems
                  if (Array.isArray(visit?.billingItems)) {
                    visit.billingItems.forEach((item: any) => {
                      billedItemsList.push({
                        id: item.id,
                        name: item.description,
                        amount: Number(item.amount || 0),
                        status: 'PAID',
                        ref: 'Cashier'
                      });
                    });
                  }

                  // 2. Check visit.bills with procedure/treatment items
                  if (Array.isArray(visit?.bills)) {
                    visit.bills.forEach((b: any) => {
                      const isPaid = (b.paymentStatus || '').toLowerCase() === 'paid';
                      if (Array.isArray(b.items)) {
                        b.items.forEach((item: any) => {
                          const desc = (item.description || '').toLowerCase();
                          if (!desc.includes('consultation') && !desc.includes('registration') && !desc.includes('investigation')) {
                            billedItemsList.push({
                              id: item.id,
                              name: item.description,
                              amount: Number(item.amount || (item.quantity * item.unitPrice) || 0),
                              status: isPaid ? 'PAID' : 'PENDING',
                              ref: b.billNumber
                            });
                          }
                        });
                      }
                    });
                  }

                  // 3. Check visit.paymentRequests
                  if (Array.isArray(visit?.paymentRequests)) {
                    visit.paymentRequests.forEach((pr: any) => {
                      if (pr.requestType === 'TREATMENT' || pr.requestType === 'PROCEDURE') {
                        const isPaid = (pr.status || '').toUpperCase() === 'PAID';
                        const exists = billedItemsList.some(b => b.name === pr.notes || b.ref === pr.invoiceNumber);
                        if (!exists) {
                          billedItemsList.push({
                            id: pr.id,
                            name: pr.notes?.replace('Clinical Treatments Advised: ', '') || 'Advised Treatment',
                            amount: Number(pr.amount || 0),
                            status: isPaid ? 'PAID' : 'PENDING',
                            ref: pr.invoiceNumber || pr.requestNumber
                          });
                        }
                      }
                    });
                  }

                  if (billedItemsList.length === 0) {
                    return (
                      <span className="text-slate-400 italic text-[11px]">
                        No treatments billed at cashier yet. (Once advised treatments are sent and paid at cashier, they will appear here).
                      </span>
                    );
                  }

                  return billedItemsList.map((item, idx) => (
                    <span
                      key={item.id || idx}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold border flex items-center gap-1.5 ${
                        item.status === 'PAID'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : 'bg-amber-50 text-amber-800 border-amber-300'
                      }`}
                    >
                      {item.status === 'PAID' ? <CheckCircle size={11} className="text-emerald-600" /> : <Clock size={11} className="text-amber-600" />}
                      <span>{item.name}</span>
                      <strong className="font-mono">₹{item.amount.toFixed(2)}</strong>
                      <span className={`text-[9px] px-1.5 py-0.2 rounded font-bold uppercase ${
                        item.status === 'PAID' ? 'bg-emerald-200 text-emerald-900' : 'bg-amber-200 text-amber-900'
                      }`}>
                        {item.status === 'PAID' ? 'Paid' : 'Pending at Cashier'}
                      </span>
                    </span>
                  ));
                })()}
              </div>

              {/* Review Date (syncs with Upcoming Appointments & OP Case Sheet Print Preview) */}
              <div className="pt-2 border-t border-slate-100">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="text-xs font-bold text-slate-800 whitespace-nowrap">
                    Review Date :
                  </label>
                  <input
                    type="date"
                    value={reviewDate}
                    onChange={(e) => setReviewDate(e.target.value)}
                    disabled={isReadOnly}
                    className="px-3 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-500 disabled:bg-slate-100"
                  />
                  {reviewDate && !isReadOnly && (
                    <button
                      type="button"
                      onClick={() => setReviewDate('')}
                      className="text-[11px] text-rose-600 hover:text-rose-800 font-semibold cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                  <span className="text-[11px] text-slate-500">
                    Scheduled review date will automatically appear in Upcoming Appointments and OP Case Sheet Print Preview.
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom Nav */}
            <div className="flex justify-between pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setActiveTab('prescription')}
                className="px-3 py-1.5 border border-slate-300 text-xs font-semibold rounded text-slate-700 hover:bg-slate-100"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setShowCompleteConfirm(true)}
                disabled={isCompleted || savingConsultation || !canEditCaseSheet}
                className="flex items-center gap-1.5 px-4 py-2 bg-[#2bb673] hover:bg-[#259b62] text-white text-xs font-bold rounded shadow-xs transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                title={!canEditCaseSheet ? "Only authorized Doctors can complete consultations" : "Mark Complete"}
              >
                <CheckCircle size={13} /> {isCompleted ? 'Completed' : 'Mark Complete'}
              </button>
            </div>
          </div>
        )}

      </div>

      {/* ── Chief Complaint Picklist Modal ── */}
      <ChiefComplaintPicklistModal
        isOpen={showComplaintPicklist}
        onClose={() => setShowComplaintPicklist(false)}
        onApply={handleApplyChiefComplaints}
        currentValue={visit?.chiefComplaint || ''}
      />

      {/* ── Diagnosis Picklist Modal ── */}
      <DiagnosisPicklistModal
        isOpen={showDiagnosisPicklist && !isReadOnly}
        onClose={() => setShowDiagnosisPicklist(false)}
        onApply={handleApplyDiagnosis}
        currentValue={visit?.diagnosis || ''}
      />

      {/* ── Dynamic Universal OP Case Sheet Print Modal ── */}
      <OPCaseSheetPrintModal
        isOpen={showPrintModal}
        onClose={() => setShowPrintModal(false)}
        data={printableCaseSheetData}
      />

      {/* ── Confirm Consultation Complete Dialog ── */}
      <ConfirmDialog
        isOpen={showCompleteConfirm}
        title="Complete Consultation"
        message="Are you sure you want to mark this consultation as complete? You may not be able to edit it later."
        onConfirm={handleCompleteConsultation}
        onCancel={() => setShowCompleteConfirm(false)}
        isLoading={savingConsultation}
        isDestructive={false}
        confirmText="Mark as Complete"
      />

      {/* ── Expanded Scan / Image Modal ── */}
      {expandedImage && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setExpandedImage(null)}
        >
          <div
            className="relative w-full max-w-4xl h-[85vh] flex flex-col bg-white rounded-lg border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-3.5 border-b border-slate-200 bg-slate-50">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Scan Preview</h4>
              <div className="flex items-center gap-2">
                <a
                  href={expandedImage}
                  download="diagnostic_scan.jpg"
                  className="px-3 py-1.5 text-slate-700 hover:bg-slate-200 border border-slate-300 rounded text-xs font-bold flex items-center gap-1"
                >
                  <Download size={13} /> Download
                </a>
                <button onClick={() => setExpandedImage(null)} className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-200 rounded transition-colors cursor-pointer">
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-900/10 flex items-center justify-center p-4">
              <img src={expandedImage} alt="Expanded scan" className="max-w-full max-h-full object-contain" />
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

export default function OPVisitDetailsPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600"></div>
      </div>
    }>
      <OPVisitDetailsContent />
    </Suspense>
  );
}
