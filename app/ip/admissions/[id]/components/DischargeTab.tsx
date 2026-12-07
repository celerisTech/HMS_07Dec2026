'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  Save, Printer, CheckCircle, AlertTriangle, Calendar,
  FileText, Pill, ClipboardList, Loader2, X, Activity,
  User, Building, Stethoscope, Microscope, ChevronDown, ChevronRight,
  Heart, Clock, Receipt, Download, Droplet, Brain, Trash2, HeartPulse, Bed,
  FileSignature, ArrowLeft, ChevronUp, Scissors, Sparkles, Eye, CheckCircle2,
  ArrowRight, CheckSquare, Square, Layers, ListFilter, PhoneCall, ShieldAlert,
  Utensils, Ban, UserCheck
} from 'lucide-react';
import { toast } from 'sonner';
import { formatCurrency, formatDate } from '@/lib/utils/format';
import { authService } from '@/lib/services/auth.service';
import IPMedicineAutocomplete from './IPMedicineAutocomplete';
import ICD10Search from '@/app/components/clinical/ICD10Search';
import DischargeReportContent from './discharge/DischargeReportContent';

const STANDARD_DISCHARGE_ADVICE = `Take prescribed medications regularly as directed.
Maintain adequate rest and hydration.
Keep surgical dressing clean and dry.
Report immediately to casualty in case of any emergency warning signs.`;

function formatDocxDate(date: any): string {
  if (!date) return '-';
  try {
    const d = new Date(date);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-');
  } catch {
    return '-';
  }
}

function parseLabItemResults(it: any) {
  if (!it.result) {
    return [{
      parameter: it.bodyPart || it.scanType,
      admission: 'Normal',
      discharge: 'Normal',
      refRange: '-'
    }];
  }
  try {
    if (typeof it.result === 'string' && it.result.trim().startsWith('{')) {
      const parsed = JSON.parse(it.result);
      if (Array.isArray(parsed.parameters) && parsed.parameters.length > 0) {
        return parsed.parameters.map((p: any) => ({
          parameter: String(p.name || it.bodyPart || it.scanType),
          admission: `${p.value || ''} ${p.unit || ''}`.trim() || 'Normal',
          discharge: `${p.value || ''} ${p.unit || ''}`.trim() || 'Normal',
          refRange: String(p.range || '-')
        }));
      }
      if (parsed.summary || parsed.impression || parsed.findings) {
        const text = String(parsed.summary || parsed.impression || parsed.findings);
        return [{
          parameter: it.bodyPart || it.scanType,
          admission: text,
          discharge: text,
          refRange: '-'
        }];
      }
    }
  } catch {}
  return [{
    parameter: it.bodyPart || it.scanType,
    admission: typeof it.result === 'string' ? it.result : 'Normal',
    discharge: typeof it.result === 'string' ? it.result : 'Normal',
    refRange: '-'
  }];
}

type DischargeStage = 'diagnosis' | 'examination' | 'investigations' | 'course' | 'advice';

const STAGES: { id: DischargeStage; label: string; shortLabel: string; icon: any; stepNumber: number }[] = [
  { id: 'diagnosis', label: '1. Diagnosis & History', shortLabel: 'Diagnosis & History', icon: Activity, stepNumber: 1 },
  { id: 'examination', label: '2. Examination & Vitals', shortLabel: 'Exam & Vitals', icon: Stethoscope, stepNumber: 2 },
  { id: 'investigations', label: '3. Investigations & Labs', shortLabel: 'Investigations', icon: Microscope, stepNumber: 3 },
  { id: 'course', label: '4. Hospital Course & Surgeries', shortLabel: 'Course & Surgery', icon: Building, stepNumber: 4 },
  { id: 'advice', label: '5. Discharge Rx & NABH Advice', shortLabel: 'Rx & Advice', icon: Pill, stepNumber: 5 },
];

export default function DischargeTab({ admissionId, admission }: { admissionId: string; admission?: any }) {
  const router = useRouter();

  // ── Discharge form fields (with NABH 5th Edition Standards) ─────────────
  const [summary, setSummary] = useState({
    diagnosis: '',
    treatmentGiven: '',
    dischargeAdvice: '',
    followUpDate: '',
    conditionAtDischarge: 'Stable',
    dischargeType: 'PLANNED', // PLANNED | LAMA | DAMA | TRANSFERRED | ABSCONDED | EXPIRED
    admittingDiagnosis: '',
    presentingComplaints: '',
    pastMedicalHistory: '',
    surgicalHistory: '',
    drugAllergies: '',
    familyHistory: '',
    socialHistory: '',
    systemicExamination: '',
    hospitalCourse: '',

    // NABH Mandatory Clauses
    dietaryAdvice: 'Normal balanced diet with adequate oral hydration.',
    activityRestrictions: 'Normal ambulation as tolerated. Avoid lifting heavy weights (>5kg).',
    woundCareAdvice: '',
    emergencyPhone: '+91 99448 47682 / 0424-2223344 (24/7 Casualty)',
    emergencyRedFlags: 'Severe chest discomfort, sudden breathlessness, fever > 101°F, excessive wound bleeding/soakage, persistent vomiting, altered sensorium.',
    pendingReports: 'All routine lab & radiology reports verified and handed over. Nil pending.',
    attendantName: '',
    attendantRelation: 'Self',
    explainedLanguage: 'Tamil & English',

    // Dynamic Table Data
    admissionSpO2: '',
    admissionGCS: '15/15',
    dischargeSpO2: '',
    laboratoryResults: [] as any[],
    imagingMicrobiology: '',
    dischargeMedications: [] as any[],
    followUpAppointments: [] as any[],
  });

  // ── Clinical data fetched from all APIs ───────────────────────────────────
  const [meds, setMeds] = useState<any[]>([]);
  const [diagnostics, setDiagnostics] = useState<any[]>([]);
  const [procedures, setProcedures] = useState<any[]>([]);
  const [vitals, setVitals] = useState<any[]>([]);
  const [doctorNotes, setDoctorNotes] = useState<any[]>([]);
  const [surgicalNotes, setSurgicalNotes] = useState<any[]>([]);
  const [savedForms, setSavedForms] = useState<Record<string, any>>({});
  const [billing, setBilling] = useState<any>(null);
  const [ipBillRequest, setIpBillRequest] = useState<any>(null);
  const [dataLoading, setDataLoading] = useState(true);

  // ── UX & Navigation States ─────────────────────────────────────────────────
  const [viewMode, setViewMode] = useState<'steps' | 'continuous'>('continuous');
  const [activeStage, setActiveStage] = useState<DischargeStage>('diagnosis');
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<'checklist' | 'vitals' | 'diagnostics'>('checklist');

  // Interactive Pre-Discharge Checklist (NABH COP.18 / PRE.4)
  const [checklist, setChecklist] = useState({
    billCleared: false,
    medsReconciled: true,
    summaryExplained: true,
    warningSignsExplained: true,
    followUpScheduled: false,
    itemsReturned: true,
  });

  // ── Form State ─────────────────────────────────────────────────────────────
  const [saving, setSaving] = useState(false);
  const [autoSaving, setAutoSaving] = useState(false);
  const [autoSavedAt, setAutoSavedAt] = useState<string | null>(null);
  const [discharging, setDischarging] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saved, setSaved] = useState(false);
  const isInitializedRef = useRef(false);
  const lastSavedSnapshotRef = useRef('');
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestSummaryRef = useRef(summary);
  latestSummaryRef.current = summary;
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [localPendingRequest, setLocalPendingRequest] = useState<{ by: string; at: string } | null>(null);
  const [cancelledPending, setCancelledPending] = useState(false);

  useEffect(() => {
    setCurrentUser(authService.getCurrentUser());
  }, []);

  const userRole = String(currentUser?.role || '').toUpperCase();
  const userPriv = String(currentUser?.privilege || '').toUpperCase();
  const isNurse = userRole === 'NURSE' || userPriv === 'NURSE';

  const pendingMatch = typeof admission?.notes === 'string'
    ? admission.notes.match(/\[DISCHARGE_PENDING:([^|\]]+)\|([^\]]+)\]/)
    : null;
  const isDischargePending = !cancelledPending && (Boolean(localPendingRequest) || Boolean(pendingMatch));
  const pendingRequestedBy = localPendingRequest?.by || pendingMatch?.[1] || 'Staff Nurse';
  const pendingRequestedAt = localPendingRequest?.at || pendingMatch?.[2] || '';
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    diagnoses: true,
    history: true,
    examination: true,
    investigations: true,
    course: true,
    advice: true,
  });
  const reportRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadingDocx, setDownloadingDocx] = useState(false);

  const toggleSection = (id: string) => {
    setOpenSections(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const expandAll = () => {
    setOpenSections({
      diagnoses: true,
      history: true,
      examination: true,
      investigations: true,
      course: true,
      advice: true,
    });
  };

  const collapseAll = () => {
    setOpenSections({
      diagnoses: false,
      history: false,
      examination: false,
      investigations: false,
      course: false,
      advice: false,
    });
  };

  const isAdmitted = admission?.status === 'admitted';

  const daysAdmitted = Math.max(1, Math.ceil(
    (new Date().getTime() - new Date(admission?.admissionDate).getTime()) / (1000 * 60 * 60 * 24)
  ));

  // Sync checklist with real data
  useEffect(() => {
    if (ipBillRequest?.status === 'PAID') {
      setChecklist(c => ({ ...c, billCleared: true }));
    }
    if (summary.followUpAppointments?.length > 0 || !!summary.followUpDate) {
      setChecklist(c => ({ ...c, followUpScheduled: true }));
    }
  }, [ipBillRequest, summary.followUpAppointments, summary.followUpDate]);

  // ── Fetch everything on mount ─────────────────────────────────────────────
  useEffect(() => {
    const load = async () => {
      setDataLoading(true);
      try {
        const [summaryRes, medsRes, diagRes, procRes, vitalsRes, billingRes, notesRes, surgRes, formsRes] = await Promise.all([
          fetch(`/api/ip/admissions/${admissionId}/discharge`),
          fetch(`/api/ip/admissions/${admissionId}/medications`),
          fetch(`/api/ip/admissions/${admissionId}/diagnostics`),
          fetch(`/api/ip/admissions/${admissionId}/procedures`),
          fetch(`/api/ip/admissions/${admissionId}/observations`),
          fetch(`/api/billing/ip/${admissionId}/calculate`),
          fetch(`/api/ip/admissions/${admissionId}/doctor-notes`),
          fetch(`/api/ip/admissions/${admissionId}/surgical-notes`),
          fetch(`/api/clinical/standard-forms?admissionId=${admissionId}`)
        ]);

        let fetchedMeds: any[] = [];
        let fetchedDiag: any[] = [];
        let fetchedProc: any[] = [];
        let fetchedVitals: any[] = [];
        let notesList: any[] = [];
        let fetchedFormsMap: Record<string, any> = {};

        if (formsRes && formsRes.ok) {
          try {
            const fd = await formsRes.json();
            if (fd.success && Array.isArray(fd.data)) {
              fd.data.forEach((row: any) => {
                fetchedFormsMap[row.formCode] = row;
              });
              setSavedForms(fetchedFormsMap);
            }
          } catch {}
        }

        if (medsRes.ok) { const d = await medsRes.json(); fetchedMeds = Array.isArray(d) ? d : []; setMeds(fetchedMeds); }
        if (diagRes.ok) { const d = await diagRes.json(); fetchedDiag = Array.isArray(d) ? d : (d.data || []); setDiagnostics(fetchedDiag); }
        if (procRes.ok) { const d = await procRes.json(); fetchedProc = Array.isArray(d) ? d : []; setProcedures(fetchedProc); }
        if (vitalsRes.ok) { const d = await vitalsRes.json(); fetchedVitals = Array.isArray(d) ? d : []; setVitals(fetchedVitals); }
        if (notesRes.ok) {
          try {
            const nd = await notesRes.json();
            if (Array.isArray(nd)) { notesList = nd; setDoctorNotes(nd); }
          } catch {}
        }
        if (surgRes && surgRes.ok) {
          try {
            const sd = await surgRes.json();
            if (Array.isArray(sd)) setSurgicalNotes(sd);
          } catch {}
        }
        if (billingRes.ok) { const d = await billingRes.json(); if (d.success) setBilling(d.data); }
        try {
          const d = await (await fetch(`/api/cashier/payment-requests?admissionId=${admissionId}&type=IP_FINAL_BILL&status=ALL`)).json();
          if (d.success && d.data?.length > 0) setIpBillRequest(d.data[0]);
        } catch {}

        // ── Gather all Diagnostic Investigations from DB + Clinical Standard Forms (RH/006 & RH/007) ──
        const allInvestigationsList: any[] = [];
        const seenDiagNames = new Set<string>();

        fetchedDiag.forEach((o: any) => {
          const docName = o.doctor ? `Dr. ${o.doctor.firstName} ${o.doctor.lastName || ''}`.trim() : '';
          const dateStr = o.createdAt ? formatDocxDate(o.createdAt) : '';
          (o.items || []).forEach((it: any) => {
            const name = [it.scanType, it.bodyPart].filter(Boolean).join(' - ') || it.name || 'Diagnostic Investigation';
            const key = name.toLowerCase().trim();
            if (!seenDiagNames.has(key)) {
              seenDiagNames.add(key);
              allInvestigationsList.push({
                ...it,
                name,
                doctorName: docName,
                dateStr,
                status: it.status || 'Ordered'
              });
            }
          });
        });

        const r7FormsDiags: any[] = [];
        const r7Daily = fetchedFormsMap?.['RH/007']?.parsedData?.dailyRounds || {};
        Object.entries(r7Daily).forEach(([rDate, rData]: [string, any]) => {
          const doc = rData?.doctorName || rData?.completedBy || '';
          if (Array.isArray(rData?.investigations)) {
            rData.investigations.forEach((t: any) => {
              r7FormsDiags.push({ t, doc, date: rData?.roundDate || rDate });
            });
          }
        });
        if (Array.isArray(fetchedFormsMap?.['RH/007']?.parsedData?.investigations)) {
          const rDate = fetchedFormsMap['RH/007']?.parsedData?.roundDate || '';
          const doc = fetchedFormsMap['RH/007']?.parsedData?.completedBy || '';
          fetchedFormsMap['RH/007'].parsedData.investigations.forEach((t: any) => {
            r7FormsDiags.push({ t, doc, date: rDate });
          });
        }
        if (Array.isArray(fetchedFormsMap?.['RH/006']?.parsedData?.investigations)) {
          const doc = fetchedFormsMap['RH/006']?.parsedData?.completedBy || '';
          fetchedFormsMap['RH/006'].parsedData.investigations.forEach((t: any) => {
            r7FormsDiags.push({ t, doc, date: 'Admission' });
          });
        }

        r7FormsDiags.forEach(({ t, doc, date }) => {
          const name = (typeof t === 'string' ? t : (t.testName || t.name || t.service?.name || '')).trim();
          const key = name.toLowerCase();
          if (name && !seenDiagNames.has(key)) {
            seenDiagNames.add(key);
            allInvestigationsList.push({
              scanType: typeof t === 'object' ? (t.department || t.category || 'Diagnostic Test') : 'Diagnostic Test',
              bodyPart: name,
              name,
              doctorName: doc,
              dateStr: date,
              status: typeof t === 'object' ? (t.status || 'Completed') : 'Completed',
              result: typeof t === 'object' ? (t.result || t.notes || null) : null
            });
          }
        });

        const diagItems = allInvestigationsList.map((it: any) => {
          const docPart = it.doctorName ? ` (by ${it.doctorName})` : '';
          const datePart = it.dateStr ? ` [${it.dateStr}]` : '';
          return `${it.bodyPart || it.name || it.scanType}: ${it.status || 'Completed'}${docPart}${datePart}`;
        }).join('\n');

        const procItems = fetchedProc.map((p: any) => `${p.procedureName}${p.performedBy ? ` (by ${p.performedBy})` : ''}`).join('\n');
        const autoCourse = notesList.length > 0 ? notesList.map((n: any) => `Day ${n.dayNumber} (${formatDocxDate(n.roundDate)}): ${n.notes}${n.plan ? ` [Plan: ${n.plan}]` : ''}`).join('\n\n') : '';
        const vitalNotesList = fetchedVitals.map((v: any) => v.notes?.trim()).filter(Boolean);
        const autoSystemicExam = vitalNotesList.length > 0 ? Array.from(new Set(vitalNotesList)).join('\n') : '';

        // Extract comprehensive patient medical, surgical, and family history from DB checkboxes and clinical forms
        const pMedHistList: any[] = Array.isArray(admission?.patient?.medicalHistory)
          ? admission.patient.medicalHistory
          : (admission?.patient?.medicalHistory ? [admission.patient.medicalHistory] : []);

        const medParts: string[] = [];
        if (fetchedFormsMap?.['RH/006']?.parsedData?.pastMedicalHistory) {
          medParts.push(fetchedFormsMap['RH/006'].parsedData.pastMedicalHistory);
        }
        pMedHistList.forEach(mh => {
          if (mh?.preExistingDiseases) medParts.push(mh.preExistingDiseases);
          if (mh?.chronicConditions) medParts.push(mh.chronicConditions);
        });

        const uniqueMed: string[] = [];
        medParts.forEach(item => {
          item.split(/[,;\n]+/).map((s: string) => s.trim()).filter(Boolean).forEach((part: string) => {
            if (!uniqueMed.some(u => u.toLowerCase() === part.toLowerCase())) {
              uniqueMed.push(part);
            }
          });
        });
        const autoPastMedical = uniqueMed.length > 0 ? uniqueMed.join(', ') : '';

        // Surgical History
        let autoSurgical = fetchedFormsMap?.['RH/006']?.parsedData?.pastSurgicalHistory || '';
        if (!autoSurgical) {
          for (const mh of pMedHistList) {
            if (mh?.pastSurgeries && mh.pastSurgeries.trim()) {
              autoSurgical = mh.pastSurgeries.trim();
              break;
            }
            if (mh?.hasPastSurgeries === false) {
              autoSurgical = 'No past surgeries';
              break;
            }
          }
        }

        // Family History
        const famParts: string[] = [];
        pMedHistList.forEach(mh => {
          if (mh?.familyMedicalHistory) famParts.push(mh.familyMedicalHistory);
        });
        const uniqueFam: string[] = [];
        famParts.forEach(item => {
          item.split(/[,;\n]+/).map((s: string) => s.trim()).filter(Boolean).forEach((part: string) => {
            if (!uniqueFam.some(u => u.toLowerCase() === part.toLowerCase())) {
              uniqueFam.push(part);
            }
          });
        });
        const autoFamily = uniqueFam.length > 0 ? uniqueFam.join(', ') : '';

        // ── Gather all Prescriptions from DB + Clinical Standard Forms (RH/006 & RH/007) ──
        const allStayMeds: any[] = [...fetchedMeds];
        const seenStayMedNames = new Set<string>(fetchedMeds.map((m: any) => (m.medicineName || m.medicine?.name || '').toLowerCase().trim()));

        const r7FormsMeds: any[] = [];
        Object.entries(r7Daily).forEach(([rDate, rData]: [string, any]) => {
          const doc = rData?.doctorName || rData?.completedBy || '';
          if (Array.isArray(rData?.prescriptions)) {
            rData.prescriptions.forEach((p: any) => {
              r7FormsMeds.push({ p, doc, date: rData?.roundDate || rDate });
            });
          }
        });
        if (Array.isArray(fetchedFormsMap?.['RH/007']?.parsedData?.prescriptions)) {
          const rDate = fetchedFormsMap['RH/007']?.parsedData?.roundDate || '';
          const doc = fetchedFormsMap['RH/007']?.parsedData?.completedBy || '';
          fetchedFormsMap['RH/007'].parsedData.prescriptions.forEach((p: any) => {
            r7FormsMeds.push({ p, doc, date: rDate });
          });
        }
        if (Array.isArray(fetchedFormsMap?.['RH/006']?.parsedData?.prescriptions)) {
          const doc = fetchedFormsMap['RH/006']?.parsedData?.completedBy || '';
          fetchedFormsMap['RH/006'].parsedData.prescriptions.forEach((p: any) => {
            r7FormsMeds.push({ p, doc, date: 'Admission' });
          });
        }

        r7FormsMeds.forEach(({ p, doc, date }) => {
          const name = (p.medicineName || p.name || '').trim();
          const key = name.toLowerCase();
          if (name && !seenStayMedNames.has(key)) {
            seenStayMedNames.add(key);
            allStayMeds.push({
              medicineName: name,
              dosage: p.dosage || '1 tab',
              route: p.route || 'Oral',
              frequency: p.frequency || '1-0-1',
              duration: p.duration || '5 days',
              prescribedBy: doc,
              dateStr: date
            });
          }
        });

        // Auto-extract take-home discharge medications from hospital stay
        const oralMedsList = allStayMeds.filter((m: any) => (m.route || 'Oral').toLowerCase() === 'oral');
        const sourceMedsList = oralMedsList.length > 0 ? oralMedsList : allStayMeds;
        const autoDischargeMeds = sourceMedsList.map((m: any) => ({
          drugName: m.medicineName || m.medicine?.name || '',
          dose: m.dosage || '-',
          route: m.route || 'Oral',
          frequency: m.frequency || '-',
          duration: m.duration ? (m.duration.toString().includes('day') ? `${m.duration}` : `${m.duration} days`) : 'Continued'
        }));

        // Auto-extract diagnostic lab orders from all gathered investigations
        const diagLabOrders = allInvestigationsList.flatMap((it: any) => parseLabItemResults(it));

        if (summaryRes.ok) {
          const d = await summaryRes.json();
          if (d) {
            const savedDisMeds = Array.isArray(d.dischargeMedications)
              ? d.dischargeMedications.filter((m: any) => m && m.drugName && m.drugName.trim())
              : [];
            const savedLabResults = Array.isArray(d.laboratoryResults)
              ? d.laboratoryResults.filter((r: any) => r && r.parameter && r.parameter.trim())
              : [];

            setSummary(s => ({
              ...s,
              ...d,
              admittingDiagnosis: d.admittingDiagnosis || admission?.diagnosis || '',
              diagnosis: d.diagnosis || admission?.diagnosis || '',
              presentingComplaints: d.presentingComplaints || admission?.chiefComplaint || '',
              pastMedicalHistory: (d.pastMedicalHistory && d.pastMedicalHistory !== 'Nil') ? d.pastMedicalHistory : (autoPastMedical || 'Nil'),
              surgicalHistory: (d.surgicalHistory && d.surgicalHistory !== 'Nil') ? d.surgicalHistory : (autoSurgical || 'Nil'),
              drugAllergies: d.drugAllergies || (admission?.patient?.allergies?.length ? admission.patient.allergies.map((a: any) => `${a.allergenName}${a.reaction ? ` (${a.reaction})` : ''}`).join(', ') : 'No known drug allergies (NKDA)'),
              familyHistory: (d.familyHistory && d.familyHistory !== 'Nil') ? d.familyHistory : (autoFamily || 'Nil'),
              socialHistory: d.socialHistory || '',
              admissionGCS: d.admissionGCS || '15/15',
              systemicExamination: d.systemicExamination || autoSystemicExam || '',
              treatmentGiven: d.treatmentGiven || procItems,
              hospitalCourse: d.hospitalCourse || autoCourse,
              laboratoryResults: savedLabResults.length > 0 ? savedLabResults : (diagLabOrders.length > 0 ? diagLabOrders : []),
              imagingMicrobiology: d.imagingMicrobiology || diagItems,
              dischargeMedications: savedDisMeds.length > 0 ? savedDisMeds : autoDischargeMeds,
              dischargeAdvice: d.dischargeAdvice || STANDARD_DISCHARGE_ADVICE,
              followUpAppointments: Array.isArray(d.followUpAppointments) ? d.followUpAppointments : [],
              followUpDate: d.followUpDate ? new Date(d.followUpDate).toISOString().split('T')[0] : '',
              dischargeType: d.dischargeType || 'PLANNED',
              dietaryAdvice: d.dietaryAdvice || s.dietaryAdvice,
              activityRestrictions: d.activityRestrictions || s.activityRestrictions,
              woundCareAdvice: d.woundCareAdvice || (surgRes ? 'Keep dressing clean & dry. Suture removal as advised.' : ''),
              emergencyPhone: d.emergencyPhone || s.emergencyPhone,
              emergencyRedFlags: d.emergencyRedFlags || s.emergencyRedFlags,
              pendingReports: d.pendingReports || s.pendingReports,
              attendantName: d.attendantName || `${admission?.patient?.firstName || ''} ${admission?.patient?.lastName || ''}`.trim(),
            }));
          } else {
            // First time pre-fill from admission and patient records
            setSummary(s => ({
              ...s,
              admittingDiagnosis: admission?.diagnosis || '',
              diagnosis: admission?.diagnosis || '',
              presentingComplaints: admission?.chiefComplaint || '',
              pastMedicalHistory: autoPastMedical || 'Nil',
              surgicalHistory: autoSurgical || 'Nil',
              drugAllergies: admission?.patient?.allergies?.length ? admission.patient.allergies.map((a: any) => `${a.allergenName}${a.reaction ? ` (${a.reaction})` : ''}`).join(', ') : 'No known drug allergies (NKDA)',
              familyHistory: autoFamily || 'Nil',
              socialHistory: '',
              admissionGCS: '15/15',
              systemicExamination: autoSystemicExam || '',
              treatmentGiven: procItems,
              hospitalCourse: autoCourse,
              laboratoryResults: diagLabOrders.length > 0 ? diagLabOrders : [],
              imagingMicrobiology: diagItems,
              dischargeMedications: autoDischargeMeds,
              dischargeAdvice: STANDARD_DISCHARGE_ADVICE,
              followUpAppointments: [],
              woundCareAdvice: surgicalNotes.length > 0 ? 'Keep dressing clean & dry. Suture removal on Day 7-10.' : '',
              attendantName: `${admission?.patient?.firstName || ''} ${admission?.patient?.lastName || ''}`.trim(),
            }));
          }
        }
      } catch (e) { console.error(e); }
      finally { setDataLoading(false); }
    };
    load();
  }, [admissionId]);

  // ── Auto-Populate from Inpatient Chart (Unified Clinical Accelerator) ─────
  const handleAutoPopulateAll = () => {
    const normalFindings = `RS: Bilateral air entry clear, no added sounds\nCVS: S1, S2 heard, no murmurs\nP/A: Soft, non-tender, normal bowel sounds\nCNS: Conscious, oriented to time, place and person`;

    const routinePanel = [
      { parameter: 'Haemoglobin (Hb)', admission: '', discharge: '', refRange: '13.0 - 17.0 g/dL' },
      { parameter: 'Total Leucocyte Count (TLC)', admission: '', discharge: '', refRange: '4,000 - 11,000 /µL' },
      { parameter: 'Platelet Count', admission: '', discharge: '', refRange: '1.5 - 4.5 Lakhs/µL' },
      { parameter: 'Random Blood Sugar (RBS)', admission: '', discharge: '', refRange: '70 - 140 mg/dL' },
      { parameter: 'Serum Creatinine', admission: '', discharge: '', refRange: '0.6 - 1.2 mg/dL' },
      { parameter: 'Blood Urea', admission: '', discharge: '', refRange: '15 - 40 mg/dL' },
    ];

    // Gather all diagnostics from live state + saved forms
    const allDiagItemsList: any[] = [...diagnostics.flatMap((o: any) => o.items || [])];
    const seenDiagNames = new Set<string>(allDiagItemsList.map((it: any) => (it.bodyPart || it.name || it.scanType || '').toLowerCase().trim()));

    const r7Daily = savedForms?.['RH/007']?.parsedData?.dailyRounds || {};
    Object.entries(r7Daily).forEach(([rDate, rData]: [string, any]) => {
      const doc = rData?.doctorName || rData?.completedBy || '';
      if (Array.isArray(rData?.investigations)) {
        rData.investigations.forEach((t: any) => {
          const name = (typeof t === 'string' ? t : (t.testName || t.name || t.service?.name || '')).trim();
          if (name && !seenDiagNames.has(name.toLowerCase())) {
            seenDiagNames.add(name.toLowerCase());
            allDiagItemsList.push({
              scanType: typeof t === 'object' ? (t.department || t.category || 'Diagnostic Test') : 'Diagnostic Test',
              bodyPart: name,
              name,
              doctorName: doc,
              dateStr: rData?.roundDate || rDate,
              status: typeof t === 'object' ? (t.status || 'Completed') : 'Completed'
            });
          }
        });
      }
    });

    if (Array.isArray(savedForms?.['RH/007']?.parsedData?.investigations)) {
      savedForms['RH/007'].parsedData.investigations.forEach((t: any) => {
        const name = (typeof t === 'string' ? t : (t.testName || t.name || t.service?.name || '')).trim();
        if (name && !seenDiagNames.has(name.toLowerCase())) {
          seenDiagNames.add(name.toLowerCase());
          allDiagItemsList.push({
            scanType: typeof t === 'object' ? (t.department || t.category || 'Diagnostic Test') : 'Diagnostic Test',
            bodyPart: name,
            name,
            status: 'Completed'
          });
        }
      });
    }

    if (Array.isArray(savedForms?.['RH/006']?.parsedData?.investigations)) {
      savedForms['RH/006'].parsedData.investigations.forEach((t: any) => {
        const name = (typeof t === 'string' ? t : (t.testName || t.name || t.service?.name || '')).trim();
        if (name && !seenDiagNames.has(name.toLowerCase())) {
          seenDiagNames.add(name.toLowerCase());
          allDiagItemsList.push({
            scanType: typeof t === 'object' ? (t.department || t.category || 'Diagnostic Test') : 'Diagnostic Test',
            bodyPart: name,
            name,
            status: 'Completed'
          });
        }
      });
    }

    const diagLabOrders = allDiagItemsList.flatMap((it: any) => parseLabItemResults(it));

    // Gather all meds from live state + saved forms
    const allMedsList: any[] = [...meds];
    const seenMedNames = new Set<string>(meds.map((m: any) => (m.medicineName || m.medicine?.name || '').toLowerCase().trim()));

    Object.entries(r7Daily).forEach(([rDate, rData]: [string, any]) => {
      if (Array.isArray(rData?.prescriptions)) {
        rData.prescriptions.forEach((p: any) => {
          const name = (p.medicineName || p.name || '').trim();
          if (name && !seenMedNames.has(name.toLowerCase())) {
            seenMedNames.add(name.toLowerCase());
            allMedsList.push({
              medicineName: name,
              dosage: p.dosage || '1 tab',
              route: p.route || 'Oral',
              frequency: p.frequency || '1-0-1',
              duration: p.duration || '5 days'
            });
          }
        });
      }
    });

    if (Array.isArray(savedForms?.['RH/007']?.parsedData?.prescriptions)) {
      savedForms['RH/007'].parsedData.prescriptions.forEach((p: any) => {
        const name = (p.medicineName || p.name || '').trim();
        if (name && !seenMedNames.has(name.toLowerCase())) {
          seenMedNames.add(name.toLowerCase());
          allMedsList.push({
            medicineName: name,
            dosage: p.dosage || '1 tab',
            route: p.route || 'Oral',
            frequency: p.frequency || '1-0-1',
            duration: p.duration || '5 days'
          });
        }
      });
    }

    if (Array.isArray(savedForms?.['RH/006']?.parsedData?.prescriptions)) {
      savedForms['RH/006'].parsedData.prescriptions.forEach((p: any) => {
        const name = (p.medicineName || p.name || '').trim();
        if (name && !seenMedNames.has(name.toLowerCase())) {
          seenMedNames.add(name.toLowerCase());
          allMedsList.push({
            medicineName: name,
            dosage: p.dosage || '1 tab',
            route: p.route || 'Oral',
            frequency: p.frequency || '1-0-1',
            duration: p.duration || '5 days'
          });
        }
      });
    }

    const oralOnly = allMedsList.filter((m: any) => (m.route || 'Oral').toLowerCase() === 'oral');
    const toCopy = oralOnly.length > 0 ? oralOnly : allMedsList;
    const autoDisMeds = toCopy.map((m: any) => ({
      drugName: m.medicineName || m.medicine?.name || '',
      dose: m.dosage || '-',
      route: m.route || 'Oral',
      frequency: m.frequency || '-',
      duration: m.duration ? (m.duration.toString().includes('day') ? `${m.duration}` : `${m.duration} days`) : '5 days'
    }));

    const autoCourse = doctorNotes.length > 0
      ? doctorNotes.map((n: any) => `Day ${n.dayNumber} (${formatDocxDate(n.roundDate)}): ${n.notes}${n.plan ? ` [Plan: ${n.plan}]` : ''}`).join('\n\n')
      : '';
    const procItems = procedures.map((p: any) => `${p.procedureName}${p.performedBy ? ` (by ${p.performedBy})` : ''}`).join('\n');
    const diagItems = allDiagItemsList.map((it: any) => {
      const docPart = it.doctorName ? ` (by ${it.doctorName})` : '';
      const datePart = it.dateStr ? ` [${it.dateStr}]` : '';
      return `${it.bodyPart || it.name || it.scanType}: ${it.status || 'Completed'}${docPart}${datePart}`;
    }).join('\n');

    // Extract clinical history from patient records and RH/006
    const pMedHistList: any[] = Array.isArray(admission?.patient?.medicalHistory)
      ? admission.patient.medicalHistory
      : (admission?.patient?.medicalHistory ? [admission.patient.medicalHistory] : []);

    const medParts: string[] = [];
    if (savedForms?.['RH/006']?.parsedData?.pastMedicalHistory) {
      medParts.push(savedForms['RH/006'].parsedData.pastMedicalHistory);
    }
    pMedHistList.forEach(mh => {
      if (mh?.preExistingDiseases) medParts.push(mh.preExistingDiseases);
      if (mh?.chronicConditions) medParts.push(mh.chronicConditions);
    });

    const uniqueMed: string[] = [];
    medParts.forEach(item => {
      item.split(/[,;\n]+/).map((s: string) => s.trim()).filter(Boolean).forEach((part: string) => {
        if (!uniqueMed.some(u => u.toLowerCase() === part.toLowerCase())) {
          uniqueMed.push(part);
        }
      });
    });
    const autoPastMedical = uniqueMed.length > 0 ? uniqueMed.join(', ') : '';

    let autoSurgical = savedForms?.['RH/006']?.parsedData?.pastSurgicalHistory || '';
    if (!autoSurgical) {
      for (const mh of pMedHistList) {
        if (mh?.pastSurgeries && mh.pastSurgeries.trim()) {
          autoSurgical = mh.pastSurgeries.trim();
          break;
        }
        if (mh?.hasPastSurgeries === false) {
          autoSurgical = 'No past surgeries';
          break;
        }
      }
    }

    const famParts: string[] = [];
    pMedHistList.forEach(mh => {
      if (mh?.familyMedicalHistory) famParts.push(mh.familyMedicalHistory);
    });
    const uniqueFam: string[] = [];
    famParts.forEach(item => {
      item.split(/[,;\n]+/).map((s: string) => s.trim()).filter(Boolean).forEach((part: string) => {
        if (!uniqueFam.some(u => u.toLowerCase() === part.toLowerCase())) {
          uniqueFam.push(part);
        }
      });
    });
    const autoFamily = uniqueFam.length > 0 ? uniqueFam.join(', ') : '';

    setSummary(s => ({
      ...s,
      admittingDiagnosis: s.admittingDiagnosis || admission?.diagnosis || '',
      diagnosis: s.diagnosis || admission?.diagnosis || '',
      presentingComplaints: s.presentingComplaints || (admission?.chiefComplaint ? `• ${admission.chiefComplaint}` : ''),
      pastMedicalHistory: autoPastMedical || (s.pastMedicalHistory && s.pastMedicalHistory !== 'Nil' ? s.pastMedicalHistory : 'Nil'),
      surgicalHistory: autoSurgical || (s.surgicalHistory && s.surgicalHistory !== 'Nil' ? s.surgicalHistory : 'Nil'),
      drugAllergies: s.drugAllergies || (admission?.patient?.allergies?.length ? admission.patient.allergies.map((a: any) => `${a.allergenName}${a.reaction ? ` (${a.reaction})` : ''}`).join(', ') : 'No known drug allergies (NKDA)'),
      familyHistory: autoFamily || (s.familyHistory && s.familyHistory !== 'Nil' ? s.familyHistory : 'Nil'),
      socialHistory: s.socialHistory || 'Nil',
      systemicExamination: s.systemicExamination || normalFindings,
      treatmentGiven: s.treatmentGiven || procItems || 'Supportive inpatient care',
      hospitalCourse: s.hospitalCourse || autoCourse || 'Course uneventful during hospital stay. Patient monitored and treated as per protocol.',
      laboratoryResults: s.laboratoryResults?.length > 0 ? s.laboratoryResults : (diagLabOrders.length > 0 ? diagLabOrders : routinePanel),
      imagingMicrobiology: s.imagingMicrobiology || diagItems || 'Routine investigations within normal limits',
      dischargeMedications: s.dischargeMedications?.length > 0 ? s.dischargeMedications : autoDisMeds,
      dischargeAdvice: s.dischargeAdvice || STANDARD_DISCHARGE_ADVICE,
      woundCareAdvice: surgicalNotes.length > 0 ? 'Keep dressing clean & dry. Suture removal on Day 7-10.' : 'Nil surgical wound.',
      attendantName: s.attendantName || `${admission?.patient?.firstName || ''} ${admission?.patient?.lastName || ''}`.trim(),
    }));

    toast.success('⚡ Clinical findings, lab orders, medications & NABH clauses auto-populated!');
  };

  // ── Stage Completion Tracking ──────────────────────────────────────────────
  const isStageComplete = (stageId: DischargeStage) => {
    switch (stageId) {
      case 'diagnosis':
        return Boolean(summary.diagnosis && (summary.presentingComplaints || admission?.chiefComplaint));
      case 'examination':
        return Boolean(summary.systemicExamination);
      case 'investigations':
        return Boolean((summary.laboratoryResults && summary.laboratoryResults.length > 0) || summary.imagingMicrobiology);
      case 'course':
        return Boolean(summary.hospitalCourse || summary.treatmentGiven || surgicalNotes.length > 0);
      case 'advice':
        return Boolean(
          (summary.dischargeMedications && summary.dischargeMedications.length > 0) &&
          (summary.dischargeAdvice || summary.followUpDate || (summary.followUpAppointments && summary.followUpAppointments.length > 0)) &&
          summary.dietaryAdvice && summary.emergencyRedFlags
        );
      default:
        return false;
    }
  };

  const completionStats = useMemo(() => {
    const doneCount = STAGES.filter(s => isStageComplete(s.id)).length;
    const percent = Math.round((doneCount / STAGES.length) * 100);
    return { doneCount, total: STAGES.length, percent };
  }, [summary, admission, surgicalNotes]);

  const buildDischargePayload = (s: typeof summary) => {
    const richAdviceCombined = [
      s.dischargeAdvice,
      `\n[DIET]: ${s.dietaryAdvice}`,
      `[ACTIVITY]: ${s.activityRestrictions}`,
      s.woundCareAdvice ? `[WOUND CARE]: ${s.woundCareAdvice}` : '',
      `[EMERGENCY 24/7 HELPLINE]: ${s.emergencyPhone}`,
      `[DANGER RED FLAGS]: ${s.emergencyRedFlags}`,
      `[PENDING REPORTS]: ${s.pendingReports}`,
    ].filter(Boolean).join('\n');

    return {
      ...s,
      dischargeAdvice: richAdviceCombined,
      conditionAtDischarge: `${s.conditionAtDischarge} (${s.dischargeType})`,
    };
  };

  // ── Debounced Auto-Save on any entry change ───────────────────────────────
  useEffect(() => {
    if (dataLoading || !admissionId) return;
    const snap = JSON.stringify(summary);
    if (!isInitializedRef.current) {
      isInitializedRef.current = true;
      lastSavedSnapshotRef.current = snap;
      return;
    }
    if (snap === lastSavedSnapshotRef.current) return;

    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(async () => {
      setAutoSaving(true);
      try {
        const res = await fetch(`/api/ip/admissions/${admissionId}/discharge`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(buildDischargePayload(summary)),
        });
        if (res.ok) {
          lastSavedSnapshotRef.current = snap;
          setAutoSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        }
      } catch {
        // Silent auto-save fallback
      } finally {
        setAutoSaving(false);
      }
    }, 1200);

    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, [summary, dataLoading, admissionId]);

  // Flush pending changes on unmount
  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
      if (!isInitializedRef.current || !admissionId) return;
      const snap = JSON.stringify(latestSummaryRef.current);
      if (snap !== lastSavedSnapshotRef.current) {
        fetch(`/api/ip/admissions/${admissionId}/discharge`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(buildDischargePayload(latestSummaryRef.current)),
          keepalive: true,
        }).catch(() => {});
      }
    };
  }, [admissionId]);

  // ── Save summary ──────────────────────────────────────────────────────────
  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    setSaving(true);
    try {
      const payload = buildDischargePayload(summary);

      await fetch(`/api/ip/admissions/${admissionId}/discharge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      lastSavedSnapshotRef.current = JSON.stringify(summary);
      setAutoSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      setSaved(true);
      toast.success('Discharge summary saved');
      setTimeout(() => setSaved(false), 3000);
    } catch { toast.error('Failed to save summary'); }
    finally { setSaving(false); }
  };

  // ── Nurse Initiate Discharge Request (Requires Doctor Approval) ────────────
  const handleRequestDischarge = async () => {
    if (ipBillRequest?.status !== 'PAID') {
      toast.error('Full IP bill payment must be completed before initiating discharge.');
      return;
    }
    setDischarging(true);
    try {
      await fetch(`/api/ip/admissions/${admissionId}/discharge`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(summary)
      });
      const res = await fetch(`/api/ip/admissions/${admissionId}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'REQUEST_DISCHARGE', diagnosis: summary.diagnosis })
      });
      if (!res.ok) throw new Error();
      setLocalPendingRequest({
        by: currentUser?.fullName || currentUser?.username || 'Staff Nurse',
        at: new Date().toISOString()
      });
      setCancelledPending(false);
      toast.success('Discharge initiated and sent for Doctor approval!');
    } catch {
      toast.error('Failed to submit discharge request');
    } finally {
      setDischarging(false);
      setShowConfirm(false);
    }
  };

  // ── Cancel Pending Discharge Request (Doctor / Admin) ─────────────────────
  const handleCancelDischargeRequest = async () => {
    setDischarging(true);
    try {
      const res = await fetch(`/api/ip/admissions/${admissionId}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'CANCEL_DISCHARGE_REQUEST' })
      });
      if (!res.ok) throw new Error();
      setLocalPendingRequest(null);
      setCancelledPending(true);
      toast.info('Discharge request cancelled');
    } catch {
      toast.error('Failed to cancel discharge request');
    } finally {
      setDischarging(false);
    }
  };

  // ── Discharge patient (Doctor / Admin Approval) ───────────────────────────
  const handleDischarge = async () => {
    if (isNurse) {
      await handleRequestDischarge();
      return;
    }
    if (ipBillRequest?.status !== 'PAID') {
      toast.error('Full IP bill payment must be completed before discharging.');
      return;
    }
    setDischarging(true);
    try {
      await fetch(`/api/ip/admissions/${admissionId}/discharge`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(summary)
      });
      const res = await fetch(`/api/ip/admissions/${admissionId}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'discharged', dischargeDate: new Date().toISOString(), diagnosis: summary.diagnosis })
      });
      if (!res.ok) throw new Error();
      toast.success('Patient discharged successfully!');
      router.push('/ip/dashboard');
    } catch { toast.error('Failed to discharge patient'); }
    finally { setDischarging(false); setShowConfirm(false); }
  };

  // ── PDF Download (Smart Element-Aware A4 Multi-Page Pagination) ──
  const handleDownloadPDF = async () => {
    if (!reportRef.current) return;
    setDownloading(true);
    toast.info('Generating official NABH Discharge Summary PDF...');
    let stagingContainer: HTMLElement | null = null;
    try {
      const html2canvas = (await import('html2canvas')).default;
      // @ts-ignore
      const { jsPDF } = await import('jspdf/dist/jspdf.umd.min.js');
      const sourceEl = reportRef.current;
      const patientNameDisplay = admission?.patient?.firstName
        ? `${admission.patient.firstName} ${admission.patient.lastName || ''}`.trim()
        : 'Patient';
      const ipNum = admissionId.slice(-6).toUpperCase();
      const headerNode = sourceEl.querySelector('#discharge-report-header');
      const blockNodes = Array.from(sourceEl.querySelectorAll('[data-pdf-block="true"]')) as HTMLElement[];
      if (!headerNode || blockNodes.length === 0) {
        throw new Error('Report template elements missing');
      }
      stagingContainer = document.createElement('div');
      stagingContainer.id = 'staging-discharge-pdf-container';
      stagingContainer.style.position = 'fixed';
      stagingContainer.style.left = '-9999px';
      stagingContainer.style.top = '0';
      stagingContainer.style.width = '794px';
      stagingContainer.style.zIndex = '-9999';
      stagingContainer.style.backgroundColor = '#ffffff';
      document.body.appendChild(stagingContainer);
      const PAGE_WIDTH = 794;
      const PAGE_HEIGHT = 1123;
      const USABLE_PAGE_BOTTOM = 1060;
      interface PageRecord {
        pageDiv: HTMLElement;
        contentDiv: HTMLElement;
        footerIndicator: HTMLElement;
      }
      const pages: PageRecord[] = [];
      function createPage(pageNum: number): PageRecord {
        const pageDiv = document.createElement('div');
        pageDiv.style.width = `${PAGE_WIDTH}px`;
        pageDiv.style.height = `${PAGE_HEIGHT}px`;
        pageDiv.style.maxHeight = `${PAGE_HEIGHT}px`;
        pageDiv.style.boxSizing = 'border-box';
        pageDiv.style.padding = '24px 36px 36px 36px';
        pageDiv.style.position = 'relative';
        pageDiv.style.backgroundColor = '#ffffff';
        pageDiv.style.fontFamily = 'Arial, Helvetica, sans-serif';
        pageDiv.style.fontSize = '9pt';
        pageDiv.style.lineHeight = '1.35';
        pageDiv.style.color = '#000000';
        pageDiv.style.overflow = 'hidden';
        if (pageNum === 1) {
          const headerDiv = document.createElement('div');
          headerDiv.style.marginBottom = '6px';
          headerDiv.appendChild(headerNode!.cloneNode(true));
          pageDiv.appendChild(headerDiv);
        }
        const contentDiv = document.createElement('div');
        contentDiv.style.display = 'block';
        contentDiv.style.width = '100%';
        contentDiv.style.boxSizing = 'border-box';
        pageDiv.appendChild(contentDiv);
        const footerDiv = document.createElement('div');
        footerDiv.style.position = 'absolute';
        footerDiv.style.bottom = '12px';
        footerDiv.style.left = '36px';
        footerDiv.style.right = '36px';
        footerDiv.style.paddingTop = '6px';
        footerDiv.style.borderTop = '1px solid #1B4F8A';
        footerDiv.style.display = 'flex';
        footerDiv.style.justifyContent = 'space-between';
        footerDiv.style.alignItems = 'center';
        footerDiv.style.fontSize = '8pt';
        footerDiv.style.color = '#777777';
        const confSpan = document.createElement('span');
        confSpan.textContent = 'This document is confidential and intended solely for the patient and treating physician.';
        footerDiv.appendChild(confSpan);
        const footerIndicator = document.createElement('span');
        footerIndicator.style.fontWeight = 'bold';
        footerIndicator.textContent = `Page ${pageNum}`;
        footerDiv.appendChild(footerIndicator);
        pageDiv.appendChild(footerDiv);
        stagingContainer!.appendChild(pageDiv);
        return { pageDiv, contentDiv, footerIndicator };
      }
      let curPage = createPage(1);
      pages.push(curPage);
      for (const blockEl of blockNodes) {
        const clone = blockEl.cloneNode(true) as HTMLElement;
        clone.style.marginBottom = '8px';
        curPage.contentDiv.appendChild(clone);
        const contentBottom = curPage.contentDiv.offsetTop + curPage.contentDiv.offsetHeight;
        if (contentBottom > USABLE_PAGE_BOTTOM && curPage.contentDiv.children.length > 1) {
          curPage.contentDiv.removeChild(clone);
          curPage = createPage(pages.length + 1);
          pages.push(curPage);
          curPage.contentDiv.appendChild(clone);
        }
      }
      const totalPages = pages.length;
      pages.forEach((p, idx) => {
        p.footerIndicator.textContent = `Page ${idx + 1} of ${totalPages}`;
      });
      const pdf = new jsPDF('p', 'mm', 'a4');
      for (let i = 0; i < pages.length; i++) {
        stagingContainer.innerHTML = '';
        stagingContainer.appendChild(pages[i].pageDiv);
        await new Promise(r => setTimeout(r, 60));
        const canvas = await (html2canvas as any)(pages[i].pageDiv, {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff',
          logging: false
        });
        const imgData = canvas.toDataURL('image/png');
        if (i > 0) pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, 0, 210, 297, undefined, 'FAST');
      }
      const filePatientName = admission?.patient?.firstName
        ? `${admission.patient.firstName}_${admission.patient.lastName || ''}`.trim()
        : 'Patient';
      pdf.save(`NABH_Discharge_Summary_${filePatientName}_IP${ipNum}.pdf`);
      toast.success('Discharge Summary PDF downloaded cleanly!');
    } catch (err) {
      console.error('Error generating PDF:', err);
      toast.error('Failed to generate PDF. You can also use Print -> Save as PDF.');
    } finally {
      if (stagingContainer && document.body.contains(stagingContainer)) {
        document.body.removeChild(stagingContainer);
      }
      setDownloading(false);
    }
  };

  // ── Word (.docx) Direct Download ──
  const handleDownloadDocx = async () => {
    setDownloadingDocx(true);
    toast.info('Generating official Word (.docx) document...');
    try {
      const res = await fetch(`/api/ip/admissions/${admissionId}/discharge/docx`);
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || 'Failed to generate Word document');
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      const safeName = (admission?.patient?.firstName || 'Patient').replace(/\s+/g, '_');
      const ipNum = admissionId.slice(-6).toUpperCase();
      a.download = `Discharge_Summary_${safeName}_IP${ipNum}.docx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success('Word (.docx) document downloaded!');
    } catch (err: any) {
      console.error('Error downloading docx:', err);
      toast.error(err?.message || 'Failed to download Word document');
    } finally {
      setDownloadingDocx(false);
    }
  };

  const latestVital = vitals[0];
  const admissionVital = vitals.length > 0 ? vitals[vitals.length - 1] : null;
  const allDiagItems = diagnostics.flatMap((o: any) => o.items || []);

  const currentStageIndex = STAGES.findIndex(s => s.id === activeStage);
  const nextStage = currentStageIndex < STAGES.length - 1 ? STAGES[currentStageIndex + 1] : null;
  const prevStage = currentStageIndex > 0 ? STAGES[currentStageIndex - 1] : null;

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      {/* Print CSS Rules */}
      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm 12mm 12mm 12mm;
          }
          section, div {
            break-inside: auto;
            page-break-inside: auto;
          }
          table {
            break-inside: auto;
            page-break-inside: auto;
          }
          tr {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
          h1, h2, h3 {
            break-after: avoid !important;
            page-break-after: avoid !important;
          }
          [data-no-break="true"] {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
        }
      `}} />

      {/* ── Hidden Print-Only Discharge Summary Report Matching discharge_summary.docx EXACTLY ── */}
      <div
        id="discharge-report-content"
        ref={reportRef}
        className="hidden print:block p-8 bg-white text-black font-sans mx-auto shadow-none"
        style={{ fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '9pt', lineHeight: '1.35', maxWidth: '820px' }}
      >
        <DischargeReportContent
          admission={admission}
          admissionId={admissionId}
          summary={summary}
          meds={meds}
          diagnostics={diagnostics}
          procedures={procedures}
          vitals={vitals}
          doctorNotes={doctorNotes}
          surgicalNotes={surgicalNotes}
          latestVital={latestVital}
          admissionVital={admissionVital}
          allDiagItems={allDiagItems}
        />
      </div>

      {/* ── Main Interactive Screen UI (Hidden on Print) ──────────────── */}
      <div className="print:hidden space-y-4">

     

        {/* ── CLEAN STICKY ACTION BAR ─────────────────────── */}
        <div className="sticky top-0 z-20 bg-white text-slate-800 border border-slate-300 rounded shadow-sm px-3 py-2 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <span className="text-sm font-black text-slate-900 uppercase tracking-tight">Discharge Summary</span>
            <span className="text-[11px] font-bold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">
              {completionStats.doneCount}/{completionStats.total} Sections Ready
            </span>
            {autoSaving ? (
              <span className="text-[11px] font-semibold text-blue-700 flex items-center gap-1">
                <Loader2 size={11} className="animate-spin" /> Auto-saving...
              </span>
            ) : autoSavedAt ? (
              <span className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
                <CheckCircle2 size={11} /> Auto-saved {autoSavedAt}
              </span>
            ) : null}
          </div>

          {/* Right: Clean Actions */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={handleAutoPopulateAll}
              className="px-2.5 py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded text-xs font-semibold transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
              title="Auto-fill from inpatient chart"
            >
              <Sparkles size={13} className="text-amber-200" /> Auto-Fill
            </button>

            {/* Purple Button: Preview */}
            <button
              type="button"
              onClick={() => setShowPreviewModal(true)}
              className="px-2.5 py-1.5 bg-purple-800 hover:bg-purple-900 text-white rounded text-xs font-semibold transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <Eye size={13} /> Preview Document
            </button>

            {/* Green Button: Save */}
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-semibold transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              {saving ? <Loader2 className="animate-spin" size={13} /> : saved ? <CheckCircle size={13} /> : <Save size={13} />}
              {saved ? 'Saved!' : 'Save Summary'}
            </button>

            {/* Slate Button: PDF */}
            <button
              type="button"
              onClick={handleDownloadPDF}
              disabled={downloading}
              className="px-2.5 py-1.5 bg-slate-700 hover:bg-slate-800 text-white rounded text-xs font-semibold transition flex items-center gap-1 shadow-2xs cursor-pointer"
            >
              {downloading ? <Loader2 className="animate-spin" size={13} /> : <Download size={13} />} PDF
            </button>

            {/* White/Slate: Word */}
            <button
              type="button"
              onClick={handleDownloadDocx}
              disabled={downloadingDocx}
              className="px-2.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded text-xs font-semibold transition flex items-center gap-1 shadow-2xs cursor-pointer"
            >
              {downloadingDocx ? <Loader2 className="animate-spin" size={13} /> : <FileText size={13} />} Word
            </button>

            {/* White/Slate: Print */}
            <button
              type="button"
              onClick={() => window.print()}
              className="px-2.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded text-xs font-semibold transition flex items-center gap-1 shadow-2xs cursor-pointer"
              title="Print summary"
            >
              <Printer size={13} />
            </button>

            {/* Discharge Button */}
            {isAdmitted && isNurse && (
              isDischargePending ? (
                <span className="px-3 py-1.5 text-xs font-semibold rounded bg-amber-50 text-amber-800 border border-amber-300 flex items-center gap-1.5 ml-1">
                  <Clock size={13} className="text-amber-600" /> Pending Dr. Approval
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowConfirm(true)}
                  disabled={discharging || ipBillRequest?.status !== 'PAID'}
                  title={ipBillRequest?.status !== 'PAID' ? 'Full IP bill payment must be completed before initiating discharge' : 'Initiate Discharge'}
                  className={`px-3 py-1.5 text-xs font-semibold rounded transition flex items-center gap-1.5 ml-1 shadow-2xs ${
                    ipBillRequest?.status === 'PAID'
                      ? 'bg-amber-600 hover:bg-amber-700 text-white cursor-pointer'
                      : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                  }`}
                >
                  <CheckCircle size={13} /> Initiate Discharge
                </button>
              )
            )}
            {isAdmitted && !isNurse && (
              <div className="flex items-center gap-1.5 ml-1">
                {isDischargePending && (
                  <button
                    type="button"
                    onClick={handleCancelDischargeRequest}
                    disabled={discharging}
                    className="px-2.5 py-1.5 text-xs font-semibold rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 transition cursor-pointer"
                    title="Reject nurse discharge request"
                  >
                    Reject
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowConfirm(true)}
                  disabled={discharging || ipBillRequest?.status !== 'PAID'}
                  className={`px-3 py-1.5 text-xs font-semibold rounded transition flex items-center gap-1.5 shadow-2xs ${
                    ipBillRequest?.status === 'PAID'
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer ring-1 ring-emerald-500'
                      : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                  }`}
                >
                  <CheckCircle size={13} /> {isDischargePending ? 'Approve & Discharge' : 'Discharge'}
                </button>
              </div>
            )}
          </div>
        </div>

        {isAdmitted && isDischargePending && (
          <div className={`border rounded px-3 py-2 flex items-center justify-between gap-3 text-xs ${
            isNurse
              ? 'bg-amber-50 border-amber-300 text-amber-900'
              : 'bg-emerald-50 border-emerald-300 text-emerald-900'
          }`}>
            <div className="flex items-center gap-2">
              <Clock size={15} className={isNurse ? 'text-amber-600 shrink-0' : 'text-emerald-600 shrink-0'} />
              <div>
                <span className="font-bold">
                  {isNurse
                    ? 'Discharge Initiated — Pending Doctor Approval'
                    : 'Nurse Initiated Discharge — Awaiting Your Approval'}
                </span>
                <span className="text-[11px] ml-2 opacity-80">
                  Requested by <strong>{pendingRequestedBy}</strong>
                  {pendingRequestedAt ? ` on ${new Date(pendingRequestedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}
                </span>
              </div>
            </div>
            {!isNurse && ipBillRequest?.status !== 'PAID' && (
              <span className="text-[11px] font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded border border-amber-300 shrink-0">
                IP Bill Pending Payment
              </span>
            )}
          </div>
        )}

        {/* ── STAGE STEPPER NAVIGATOR (Visible in Guided Stage View) ──── */}
        {viewMode === 'steps' && (
          <div className="bg-white border border-slate-300 rounded shadow-2xs p-1.5 grid grid-cols-2 md:grid-cols-5 gap-1.5">
            {STAGES.map((st) => {
              const active = activeStage === st.id;
              const complete = isStageComplete(st.id);
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setActiveStage(st.id)}
                  className={`p-2 rounded text-left border transition-all flex items-center justify-between gap-2 cursor-pointer ${
                    active
                      ? 'bg-teal-50 border-teal-600 text-teal-900 shadow-2xs ring-1 ring-teal-500'
                      : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] shrink-0 font-bold ${
                      active ? 'bg-teal-700 text-white' : complete ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'
                    }`}>
                      {complete ? <CheckCircle2 size={12} className="text-emerald-700" /> : st.stepNumber}
                    </div>
                    <div className="truncate">
                      <p className={`text-xs font-bold truncate ${active ? 'text-teal-950' : 'text-slate-800'}`}>
                        {st.shortLabel}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {complete ? 'Complete' : 'Needs review'}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* ── DOCUMENT SECTION JUMP-BAR ───── */}
        {viewMode === 'continuous' && (
          <div className="bg-slate-50 border border-slate-200 rounded p-2 flex items-center flex-wrap gap-1.5 text-xs">
            <span className="font-bold text-slate-500 uppercase text-[10px] mr-1">Jump to:</span>
            {[
              { id: 'sec-patient-info', label: '1. Patient Info' },
              { id: 'sec-diagnoses', label: '2. Diagnosis' },
              { id: 'sec-history', label: '3. Complaints & History' },
              { id: 'sec-examination', label: '4. Exam on Admission' },
              { id: 'sec-investigations', label: '5. Investigations' },
              { id: 'sec-course', label: '6. Treatment & Course' },
              { id: 'sec-advice', label: '7. Discharge Rx & Follow-Up' },
            ].map(j => (
              <button
                key={j.id}
                type="button"
                onClick={() => {
                  const el = document.getElementById(j.id);
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="px-2.5 py-1 bg-white border border-slate-200 hover:border-teal-400 hover:bg-teal-50 text-slate-700 hover:text-teal-900 rounded font-semibold text-[11px] cursor-pointer transition"
              >
                {j.label}
              </button>
            ))}
          </div>
        )}

        {/* ── TWO-COLUMN WORKSPACE: FORM (LEFT) + CLINICAL COMPANION (RIGHT) ── */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 text-left items-start">

          {/* ════ LEFT: EDITABLE CLINICAL FORM ════ */}
          <div className="xl:col-span-9 space-y-4">
            <form onSubmit={handleSave} className="space-y-4">

              {/* ───────────────── PATIENT INFORMATION (Dynamic from Admission) ───────────────── */}
              {(viewMode === 'continuous' || activeStage === 'diagnosis') && (
                <div id="sec-patient-info" className="bg-white rounded border border-slate-300 shadow-2xs overflow-hidden">
                  <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                      <User size={14} className="text-teal-700" />
                      Patient Information
                    </span>
                  </div>
                  <div className="p-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 text-xs">
                    <div className="bg-slate-50/70 border border-slate-200 rounded p-2">
                      <span className="text-[10px] font-bold text-slate-500 uppercase block">Patient Name</span>
                      <span className="font-bold text-slate-900">{admission?.patient?.firstName} {admission?.patient?.lastName}</span>
                    </div>
                    <div className="bg-slate-50/70 border border-slate-200 rounded p-2">
                      <span className="text-[10px] font-bold text-slate-500 uppercase block">Age / Gender</span>
                      <span className="font-bold text-slate-900">{admission?.patient?.age || '—'} Y / {admission?.patient?.gender || '—'}</span>
                    </div>
                    <div className="bg-slate-50/70 border border-slate-200 rounded p-2">
                      <span className="text-[10px] font-bold text-slate-500 uppercase block">Patient ID (UHID)</span>
                      <span className="font-bold font-mono text-teal-800">{admission?.patient?.patientId || '—'}</span>
                    </div>
                    <div className="bg-slate-50/70 border border-slate-200 rounded p-2">
                      <span className="text-[10px] font-bold text-slate-500 uppercase block">IP Number &amp; Ward/Bed</span>
                      <span className="font-bold text-slate-900">
                        IP-{admissionId?.slice(-6).toUpperCase()} &bull; {admission?.ward?.wardName || admission?.roomNumber || 'Ward'}, Bed {admission?.bedNumber || '—'}
                      </span>
                    </div>
                    <div className="bg-slate-50/70 border border-slate-200 rounded p-2">
                      <span className="text-[10px] font-bold text-slate-500 uppercase block">Date of Admission</span>
                      <span className="font-bold text-slate-900">{admission?.admissionDate ? formatDate(admission.admissionDate) : '—'}</span>
                    </div>
                    <div className="bg-slate-50/70 border border-slate-200 rounded p-2">
                      <span className="text-[10px] font-bold text-slate-500 uppercase block">Date of Discharge</span>
                      <span className="font-bold text-slate-900">{admission?.dischargeDate ? formatDate(admission.dischargeDate) : formatDate(new Date())}</span>
                    </div>
                    <div className="bg-slate-50/70 border border-slate-200 rounded p-2">
                      <span className="text-[10px] font-bold text-slate-500 uppercase block">Consultant</span>
                      <span className="font-bold text-slate-900">
                        {admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}` : '—'}
                      </span>
                    </div>
                    <div className="bg-slate-50/70 border border-slate-200 rounded p-2">
                      <span className="text-[10px] font-bold text-slate-500 uppercase block">Department</span>
                      <span className="font-bold text-slate-900">{admission?.doctor?.specialization || 'General Medicine'}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* ───────────────── STAGE 1: DIAGNOSIS, TYPE & HISTORY ───────────────── */}
              {(viewMode === 'continuous' || activeStage === 'diagnosis') && (
                <div id="sec-diagnoses" className="space-y-4">
                  {/* Section 1: Clinical Diagnoses & NABH Discharge Type */}
                  <SectionCard
                    icon={<Activity size={16} />}
                    title="Clinical Diagnoses & Discharge Type"
                    id="diagnoses"
                    expanded={viewMode === 'steps' ? true : !!openSections.diagnoses}
                    onToggle={() => toggleSection('diagnoses')}
                    accent="blue"
                  >
                    <div className="space-y-4">
                      <div className="bg-slate-50 p-3 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-bold text-slate-700 uppercase tracking-wide block mb-1">
                            Discharge Type
                          </label>
                          <select
                            value={summary.dischargeType}
                            onChange={e => setSummary({ ...summary, dischargeType: e.target.value })}
                            className="w-full border border-slate-300 rounded px-3 py-2 text-xs font-bold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                          >
                            <option value="PLANNED">Planned / Routine Discharge</option>
                            <option value="LAMA">LAMA (Left Against Medical Advice)</option>
                            <option value="DAMA">DAMA (Discharge Against Medical Advice)</option>
                            <option value="TRANSFERRED">Transferred / Referred to Higher Center</option>
                            <option value="ABSCONDED">Patient Absconded</option>
                            <option value="EXPIRED">Expired / Death Summary</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-xs font-bold text-slate-700 uppercase tracking-wide block mb-1">
                            Clinical Condition at Discharge
                          </label>
                          <select
                            value={summary.conditionAtDischarge}
                            onChange={e => setSummary({ ...summary, conditionAtDischarge: e.target.value })}
                            className="w-full border border-slate-300 rounded px-3 py-2 text-xs font-bold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                          >
                            {['STABLE', 'IMPROVED', 'RECOVERED', 'REFERRED', 'AGAINST_ADVICE', 'EXPIRED'].map(v => (
                              <option key={v} value={v}>{v.replace('_', ' ')}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Admitting Diagnosis</label>
                        <textarea
                          className="w-full border border-slate-300 rounded p-3 text-sm min-h-[60px] focus:ring-1 focus:ring-teal-500 focus:border-teal-500 resize-none transition-all placeholder:text-slate-300"
                          value={summary.admittingDiagnosis} onChange={e => setSummary({...summary, admittingDiagnosis: e.target.value})}
                          placeholder="Diagnosis at the time of admission..."
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Final Diagnosis (Discharge)</label>
                        </div>
                        <div className="mb-2">
                          <ICD10Search
                            placeholder="Search WHO ICD-10 Code or Disease to insert (e.g. I10, E11.9, K35, Typhoid)..."
                            onSelect={(item) => {
                              const formatted = `[${item.code}] ${item.description}`;
                              setSummary(s => ({
                                ...s,
                                diagnosis: s.diagnosis ? `${s.diagnosis}\n${formatted}` : formatted
                              }));
                              toast.success(`Inserted ICD-10: ${item.code} - ${item.description}`);
                            }}
                          />
                        </div>
                        <textarea
                          className="w-full border border-slate-300 rounded p-3 text-sm min-h-[60px] focus:ring-1 focus:ring-teal-500 focus:border-teal-500 resize-none transition-all placeholder:text-slate-300"
                          value={summary.diagnosis} onChange={e => setSummary({...summary, diagnosis: e.target.value})}
                          placeholder="Confirmed final diagnosis..."
                        />
                      </div>
                    </div>
                  </SectionCard>

                  {/* Section 2 & 3: Presenting Complaints & Patient History */}
                  <div id="sec-history">
                    <SectionCard
                      icon={<ClipboardList size={16} />}
                      title="Section 2 & 3: Presenting Complaints & Patient History"
                      id="history"
                      expanded={viewMode === 'steps' ? true : !!openSections.history}
                      onToggle={() => toggleSection('history')}
                      accent="emerald"
                      badge={summary.presentingComplaints ? 'Complaints Recorded' : 'Needs Input for PDF'}
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="md:col-span-2">
                          <div className="mb-1.5">
                            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                              <ClipboardList size={14} className="text-emerald-600" />
                              Presenting Complaints
                            </label>
                          </div>

                          <textarea
                            className="w-full border border-slate-300 rounded p-2.5 text-xs sm:text-sm min-h-[85px] focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all font-sans leading-relaxed"
                            placeholder="Enter presenting complaints (one per line)..."
                            value={summary.presentingComplaints}
                            onChange={e => setSummary({...summary, presentingComplaints: e.target.value})}
                          />
                        </div>

                        <div>
                          <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Past Medical History</label>
                          <textarea
                            className="w-full border border-slate-300 rounded p-3 text-sm min-h-[60px]"
                            placeholder="e.g. Type 2 Diabetes Mellitus, HTN"
                            value={summary.pastMedicalHistory}
                            onChange={e => setSummary({...summary, pastMedicalHistory: e.target.value})}
                          />
                        </div>
                        <div>
                          <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Surgical History</label>
                          <textarea
                            className="w-full border border-slate-300 rounded p-3 text-sm min-h-[60px]"
                            placeholder="e.g. Appendectomy (2018), Nil"
                            value={summary.surgicalHistory}
                            onChange={e => setSummary({...summary, surgicalHistory: e.target.value})}
                          />
                        </div>
                        <div>
                          <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Drug Allergies</label>
                          <input
                            type="text"
                            className="w-full border border-slate-300 rounded p-3 text-sm font-semibold text-rose-700"
                            placeholder="No known drug allergies (NKDA)"
                            value={summary.drugAllergies}
                            onChange={e => setSummary({...summary, drugAllergies: e.target.value})}
                          />
                        </div>
                        <div>
                          <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Family History</label>
                          <input
                            type="text"
                            className="w-full border border-slate-300 rounded p-3 text-sm"
                            placeholder="No family history of chronic illness / Nil"
                            value={summary.familyHistory}
                            onChange={e => setSummary({...summary, familyHistory: e.target.value})}
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Social/Personal History</label>
                          <input
                            type="text"
                            className="w-full border border-slate-300 rounded p-3 text-sm"
                            placeholder="Non-smoker, non-alcoholic / Nil"
                            value={summary.socialHistory}
                            onChange={e => setSummary({...summary, socialHistory: e.target.value})}
                          />
                        </div>
                      </div>
                    </SectionCard>
                  </div>
                </div>
              )}

              {/* ───────────────── STAGE 2: EXAMINATION & VITALS ───────────────── */}
              {(viewMode === 'continuous' || activeStage === 'examination') && (
                <div id="sec-examination">
                  <SectionCard
                    icon={<Stethoscope size={16} />}
                    title="Examination on Admission & Systemic Examination"
                    id="examination"
                    expanded={viewMode === 'steps' ? true : !!openSections.examination}
                    onToggle={() => toggleSection('examination')}
                    accent="violet"
                    badge={summary.systemicExamination ? 'Systemic Exam Added' : 'Needs Input for PDF'}
                  >
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-1 mb-1">
                            <Brain size={12}/> Admission GCS
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. 15/15"
                            className="w-full border border-slate-300 rounded p-2.5 text-sm focus:ring-1 focus:ring-teal-500 focus:border-teal-500"
                            value={summary.admissionGCS}
                            onChange={e => setSummary({...summary, admissionGCS: e.target.value})}
                          />
                        </div>
                        <div>
                          <label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-1 mb-1">
                            <Activity size={12}/> Admission SpO2 Override
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. 98% (Room Air)"
                            className="w-full border border-slate-300 rounded p-2.5 text-sm focus:ring-1 focus:ring-teal-500 focus:border-teal-500"
                            value={summary.admissionSpO2}
                            onChange={e => setSummary({...summary, admissionSpO2: e.target.value})}
                          />
                        </div>
                        <p className="sm:col-span-2 text-[10px] text-slate-400">
                          * Admission Vitals (Temp, BP, HR, RR) auto-pull from the first recorded vitals observation.
                        </p>
                      </div>

                      <div>
                        <div className="flex items-center justify-between flex-wrap gap-2 mb-1.5">
                          <label className="text-xs font-bold text-violet-800 uppercase tracking-wide flex items-center gap-1.5">
                            <Stethoscope size={14} className="text-violet-600" />
                            Systemic Examination (Printed under Section 4 in PDF)
                          </label>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {latestVital?.notes && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSummary(s => {
                                    const existing = s.systemicExamination ? s.systemicExamination.trim() : '';
                                    const updated = existing ? `${existing}\n• ${latestVital.notes}` : `• ${latestVital.notes}`;
                                    return { ...s, systemicExamination: updated };
                                  });
                                  toast.success('Added vitals note to systemic examination');
                                }}
                                className="text-[11px] font-bold text-teal-800 bg-teal-50 hover:bg-blue-100 border border-blue-200 px-2.5 py-1 rounded flex items-center gap-1 transition shadow-2xs"
                              >
                                📥 Copy Vitals Note
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                const normalFindings = `RS: Bilateral air entry clear, no added sounds\nCVS: S1, S2 heard, no murmurs\nP/A: Soft, non-tender, normal bowel sounds\nCNS: Conscious, oriented to time, place and person`;
                                setSummary(s => ({ ...s, systemicExamination: normalFindings }));
                                toast.success('Inserted standard normal systemic findings');
                              }}
                              className="text-[11px] font-bold text-violet-700 bg-violet-50 hover:bg-violet-100 border border-violet-200 px-2.5 py-1 rounded flex items-center gap-1 transition shadow-2xs"
                            >
                              ⚡ Insert Standard Normal Findings
                            </button>
                          </div>
                        </div>

                        {/* Quick System Chips */}
                        <div className="flex flex-wrap items-center gap-1.5 mb-2 bg-violet-50/50 p-2 rounded border border-violet-100">
                          <span className="text-[10px] font-black text-violet-700 uppercase tracking-wide mr-1">Quick Tags:</span>
                          {[
                            { label: 'RS: Clear', text: 'RS: Bilateral air entry clear, vesicular breath sounds' },
                            { label: 'CVS: Normal', text: 'CVS: S1 S2 heard, no murmurs' },
                            { label: 'P/A: Soft & non-tender', text: 'P/A: Soft, non-tender, no organomegaly' },
                            { label: 'CNS: Conscious & oriented', text: 'CNS: Conscious, alert, oriented to time, place & person' },
                            { label: 'Local: Clean Wound', text: 'Local: Surgical site clean, dressing intact, no erythema' },
                          ].map(item => (
                            <button
                              key={item.label}
                              type="button"
                              onClick={() => {
                                setSummary(s => {
                                  const existing = s.systemicExamination ? s.systemicExamination.trim() : '';
                                  const updated = existing ? `${existing}\n${item.text}` : item.text;
                                  return { ...s, systemicExamination: updated };
                                });
                              }}
                              className="text-[11px] bg-white hover:bg-violet-100 hover:text-violet-800 text-slate-700 px-2 py-0.5 rounded font-medium border border-slate-300 hover:border-violet-300 transition"
                            >
                              + {item.label}
                            </button>
                          ))}
                        </div>

                        <textarea
                          className="w-full border border-slate-300 rounded p-3 text-sm min-h-[110px] focus:ring-1 focus:ring-teal-500 focus:border-teal-500 font-sans text-xs leading-relaxed transition"
                          placeholder="Enter systemic findings:&#10;RS: Bilateral air entry clear&#10;CVS: S1, S2 heard&#10;P/A: Soft, non-tender&#10;CNS: Conscious, oriented"
                          value={summary.systemicExamination}
                          onChange={e => setSummary({...summary, systemicExamination: e.target.value})}
                        />
                      </div>
                    </div>
                  </SectionCard>
                </div>
              )}

              {/* ───────────────── STAGE 3: INVESTIGATIONS & LABS ───────────────── */}
              {(viewMode === 'continuous' || activeStage === 'investigations') && (
                <div id="sec-investigations">
                  <SectionCard
                    icon={<Microscope size={16} />}
                    title="Investigations (Labs, Imaging & Microbiology)"
                    id="investigations"
                    expanded={viewMode === 'steps' ? true : !!openSections.investigations}
                    onToggle={() => toggleSection('investigations')}
                    accent="orange"
                    badge={summary.laboratoryResults?.length ? `${summary.laboratoryResults.length} Lab Rows` : 'Optional'}
                  >
                    <div className="mb-6">
                      <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
                        <div>
                          <label className="text-xs font-bold text-slate-700 uppercase tracking-wide block">Laboratory Results Table</label>
                          <span className="text-[11px] text-slate-500">Key lab values during admission vs discharge (Hb, TLC, Creatinine, Electrolytes, etc.)</span>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => setSummary({...summary, laboratoryResults: [...(summary.laboratoryResults||[]), { parameter: '', admission: '', discharge: '', refRange: '' }]})}
                            className="text-xs text-teal-800 bg-teal-50 border border-teal-200 px-2.5 py-1 rounded font-bold hover:bg-teal-100 transition-colors cursor-pointer"
                          >
                            + Add Lab Row
                          </button>
                        </div>
                      </div>

                      {(!summary.laboratoryResults || summary.laboratoryResults.length === 0) ? (
                        <div className="text-center py-5 bg-slate-50 border border-dashed border-slate-200 rounded text-slate-400 text-xs">
                          No lab results recorded. Click "+ Add Lab Row" to add values.
                        </div>
                      ) : (
                        <div className="overflow-x-auto border border-slate-200 rounded">
                          <table className="w-full text-xs text-left border-collapse">
                            <thead className="bg-slate-100 border-b border-slate-200 text-[10.5px] font-bold text-slate-600 uppercase">
                              <tr>
                                <th className="py-1.5 px-2.5">Parameter</th>
                                <th className="py-1.5 px-2 w-28">Admission</th>
                                <th className="py-1.5 px-2 w-28">Discharge</th>
                                <th className="py-1.5 px-2 w-28">Ref. Range</th>
                                <th className="py-1.5 px-2 w-9 text-center"></th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 bg-white">
                              {summary.laboratoryResults.map((row: any, idx: number) => (
                                <tr key={idx} className="hover:bg-slate-50/70">
                                  <td className="p-1">
                                    <input
                                      type="text"
                                      placeholder="Parameter"
                                      className="w-full border border-slate-200 focus:border-teal-500 rounded px-2 py-1 text-xs outline-none"
                                      value={row.parameter}
                                      onChange={e => { const newLabs = [...summary.laboratoryResults]; newLabs[idx].parameter = e.target.value; setSummary({...summary, laboratoryResults: newLabs}); }}
                                    />
                                  </td>
                                  <td className="p-1">
                                    <input
                                      type="text"
                                      placeholder="Admission"
                                      className="w-full border border-slate-200 focus:border-teal-500 rounded px-2 py-1 text-xs outline-none"
                                      value={row.admission}
                                      onChange={e => { const newLabs = [...summary.laboratoryResults]; newLabs[idx].admission = e.target.value; setSummary({...summary, laboratoryResults: newLabs}); }}
                                    />
                                  </td>
                                  <td className="p-1">
                                    <input
                                      type="text"
                                      placeholder="Discharge"
                                      className="w-full border border-slate-200 focus:border-teal-500 rounded px-2 py-1 text-xs outline-none"
                                      value={row.discharge}
                                      onChange={e => { const newLabs = [...summary.laboratoryResults]; newLabs[idx].discharge = e.target.value; setSummary({...summary, laboratoryResults: newLabs}); }}
                                    />
                                  </td>
                                  <td className="p-1">
                                    <input
                                      type="text"
                                      placeholder="Range"
                                      className="w-full border border-slate-200 focus:border-teal-500 rounded px-2 py-1 text-xs outline-none"
                                      value={row.refRange}
                                      onChange={e => { const newLabs = [...summary.laboratoryResults]; newLabs[idx].refRange = e.target.value; setSummary({...summary, laboratoryResults: newLabs}); }}
                                    />
                                  </td>
                                  <td className="p-1 text-center">
                                    <button
                                      type="button"
                                      onClick={() => { const newLabs = summary.laboratoryResults.filter((_: any, i: number) => i !== idx); setSummary({...summary, laboratoryResults: newLabs}); }}
                                      className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                                      title="Remove row"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    <div className="space-y-4 pt-2 border-t border-slate-200">
                      <div>
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Imaging & Microbiology</label>
                        <textarea className="w-full border border-slate-300 rounded p-3 text-sm min-h-[90px]" placeholder="• Chest X-Ray:&#10;• Blood Culture:" value={summary.imagingMicrobiology} onChange={e => setSummary({...summary, imagingMicrobiology: e.target.value})} />
                      </div>

                      <div className="bg-amber-50/70 border border-amber-200 p-3 rounded">
                        <label className="text-xs font-bold text-amber-900 uppercase tracking-wide flex items-center gap-1.5 mb-1.5">
                          <Clock size={14} className="text-amber-700" />
                          Pending Investigation Reports at Discharge
                        </label>
                        <input
                          type="text"
                          value={summary.pendingReports}
                          onChange={e => setSummary({ ...summary, pendingReports: e.target.value })}
                          placeholder="e.g. Nil pending / Biopsy report expected on..."
                          className="w-full border border-amber-300 rounded p-2 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                        />
                      </div>
                    </div>
                  </SectionCard>
                </div>
              )}

              {/* ───────────────── STAGE 4: COURSE & SURGERIES ───────────────── */}
              {(viewMode === 'continuous' || activeStage === 'course') && (
                <div id="sec-course">
                  <SectionCard
                    icon={<Building size={16} />}
                    title="Section 6 & 7: Hospital Course & Treatment"
                    id="course"
                    expanded={viewMode === 'steps' ? true : !!openSections.course}
                    onToggle={() => toggleSection('course')}
                    accent="blue"
                    badge={surgicalNotes.length > 0 ? `${surgicalNotes.length} Surgeries Logged` : 'Ready'}
                  >
                    <div className="space-y-6">
                      <div>
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Treatment Given (Narrative)</label>
                        <textarea className="w-full border border-slate-300 rounded p-3 text-sm min-h-[80px] mt-1" value={summary.treatmentGiven} onChange={e => setSummary({...summary, treatmentGiven: e.target.value})} />
                      </div>

                      {surgicalNotes && surgicalNotes.length > 0 && (
                        <div className="bg-rose-50/70 border border-rose-200 rounded p-4">
                          <div className="flex items-center justify-between mb-2">
                            <label className="text-xs font-bold text-rose-800 uppercase tracking-wide flex items-center gap-1.5">
                              <Scissors size={14} className="text-rose-600" />
                              System Logged Surgical Notes ({surgicalNotes.length} Procedure{surgicalNotes.length !== 1 ? 's' : ''})
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                const tabBtn = document.querySelector<HTMLButtonElement>('[data-tab="surgical-notes"]');
                                if (tabBtn) tabBtn.click();
                              }}
                              className="text-xs text-rose-700 font-bold hover:underline"
                            >
                              View in Surgical Notes →
                            </button>
                          </div>
                          <div className="space-y-1.5 text-xs text-slate-700">
                            {surgicalNotes.map((sn: any, idx: number) => (
                              <div key={idx} className="bg-white p-2.5 rounded border border-rose-100 flex items-center justify-between">
                                <div>
                                  <span className="font-bold text-slate-900">{sn.surgeryName}</span>
                                  <span className="text-slate-400 mx-1.5">·</span>
                                  <span className="text-slate-500">By {sn.surgeonName} on {formatDate(sn.procedureDate)}</span>
                                </div>
                                <span className="text-[10px] font-bold px-2 py-0.5 bg-rose-100 text-rose-700 rounded">
                                  {sn.anesthesiaType || 'GA'}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {meds && meds.length > 0 && (
                        <div className="bg-slate-50 border border-slate-300 rounded p-4 overflow-hidden">
                          <label className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-3 block">System Logged Inpatient Medications (Auto-Populating on Print)</label>
                          <div className="overflow-x-auto rounded border border-slate-300">
                            <table className="w-full text-xs text-left">
                              <thead className="bg-[#154c79] text-white">
                                <tr>
                                  <th className="px-3 py-2 font-medium">Drug Name</th>
                                  <th className="px-3 py-2 font-medium">Dose</th>
                                  <th className="px-3 py-2 font-medium">Route</th>
                                  <th className="px-3 py-2 font-medium">Freq</th>
                                  <th className="px-3 py-2 font-medium">Duration</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 bg-white">
                                {meds.map((m: any, i: number) => (
                                  <tr key={i} className="hover:bg-slate-50 transition-colors">
                                    <td className="px-3 py-2 text-slate-800 font-medium">{m.medicineName || m.medicine?.name}</td>
                                    <td className="px-3 py-2 text-slate-600">{m.dosage || '-'}</td>
                                    <td className="px-3 py-2 text-slate-600">{m.route || '-'}</td>
                                    <td className="px-3 py-2 text-slate-600">{m.frequency || '-'}</td>
                                    <td className="px-3 py-2 text-slate-600">{m.duration ? `${m.duration} days` : '-'}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      <div>
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Hospital Course & Progress</label>
                        <textarea className="w-full border border-slate-300 rounded p-3 text-sm min-h-[100px] mt-1" value={summary.hospitalCourse} onChange={e => setSummary({...summary, hospitalCourse: e.target.value})} />
                      </div>
                    </div>
                  </SectionCard>
                </div>
              )}

              {/* ───────────────── STAGE 5: DISCHARGE RX & NABH ADVICE ───────────────── */}
              {(viewMode === 'continuous' || activeStage === 'advice') && (
                <div id="sec-advice">
                  <SectionCard
                    icon={<Pill size={16} />}
                    title="Discharge Medications & Follow-Up"
                    id="advice"
                    expanded={viewMode === 'steps' ? true : !!openSections.advice}
                    onToggle={() => toggleSection('advice')}
                    accent="emerald"
                    badge={summary.dischargeMedications?.length ? `${summary.dischargeMedications.length} Take-Home Meds` : 'Ready'}
                  >
                    <div className="space-y-6">

                      {/* Take-Home Medications Table */}
                      <div>
                        <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
                          <div>
                            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide block">Discharge Medications Table (NABH MOM.7 Reconciliation)</label>
                            <span className="text-[11px] text-slate-500">Take-home prescriptions for patient after discharge.</span>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            {meds && meds.length > 0 && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const oralOnly = meds.filter((m: any) => m.route?.toLowerCase() === 'oral');
                                    const toCopy = oralOnly.length > 0 ? oralOnly : meds;
                                    const mapped = toCopy.map((m: any) => ({
                                      drugName: m.medicineName || m.medicine?.name || '',
                                      dose: m.dosage || '',
                                      route: m.route || 'Oral',
                                      frequency: m.frequency || '',
                                      duration: m.duration ? (m.duration.toString().includes('day') ? `${m.duration}` : `${m.duration} days`) : '5 days'
                                    }));
                                    setSummary({ ...summary, dischargeMedications: mapped });
                                    toast.success(`Imported ${mapped.length} oral medications`);
                                  }}
                                  className="text-xs text-teal-800 bg-teal-50 border border-teal-200 px-2.5 py-1.5 rounded font-medium hover:bg-blue-100 transition-colors"
                                >
                                  📥 Import Oral Meds
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const mapped = meds.map((m: any) => ({
                                      drugName: m.medicineName || m.medicine?.name || '',
                                      dose: m.dosage || '',
                                      route: m.route || 'Oral',
                                      frequency: m.frequency || '',
                                      duration: m.duration ? (m.duration.toString().includes('day') ? `${m.duration}` : `${m.duration} days`) : 'Continued'
                                    }));
                                    setSummary({ ...summary, dischargeMedications: mapped });
                                    toast.success(`Imported all ${mapped.length} medications`);
                                  }}
                                  className="text-xs text-slate-700 bg-slate-100 border border-slate-300 px-2.5 py-1.5 rounded font-medium hover:bg-slate-200 transition-colors"
                                >
                                  📥 Import All Meds
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => setSummary({...summary, dischargeMedications: [...(summary.dischargeMedications||[]), { drugName: '', dose: '', route: 'Oral', frequency: '', duration: '' }]})}
                              className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded font-bold hover:bg-emerald-100 transition-colors"
                            >
                              + Add Medication
                            </button>
                          </div>
                        </div>
                        {(!summary.dischargeMedications || summary.dischargeMedications.length === 0) && (
                          <div className="text-center py-6 bg-slate-50 border border-dashed border-slate-200 rounded text-slate-400 text-sm">
                            Click Add Medication or Import Oral Meds to track take-home drugs.
                          </div>
                        )}
                        <div className="space-y-2">
                          {summary.dischargeMedications?.map((m: any, idx: number) => (
                            <div key={idx} className="flex gap-2 items-center bg-slate-50 p-2 rounded border border-slate-200">
                              <div className="flex-1 min-w-[200px]">
                                <IPMedicineAutocomplete
                                  value={m.drugName}
                                  onChange={(val) => {
                                    const newMeds = [...summary.dischargeMedications];
                                    newMeds[idx].drugName = val;
                                    setSummary({ ...summary, dischargeMedications: newMeds });
                                  }}
                                  onSelect={(med) => {
                                    const newMeds = [...summary.dischargeMedications];
                                    newMeds[idx].drugName = med.itemName;
                                    setSummary({ ...summary, dischargeMedications: newMeds });
                                  }}
                                  placeholder="Search Pharmacy Medicine..."
                                  className="w-full border border-slate-300 rounded p-2 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-teal-500"
                                />
                              </div>
                              <input type="text" placeholder="Dose (e.g. 500mg)" className="w-28 border border-slate-300 rounded p-2 text-xs" value={m.dose} onChange={e => { const newMeds = [...summary.dischargeMedications]; newMeds[idx].dose = e.target.value; setSummary({...summary, dischargeMedications: newMeds}); }} />
                              <select className="w-20 border border-slate-300 rounded p-2 text-xs bg-white" value={m.route} onChange={e => { const newMeds = [...summary.dischargeMedications]; newMeds[idx].route = e.target.value; setSummary({...summary, dischargeMedications: newMeds}); }}>
                                <option value="Oral">Oral</option><option value="IV">IV</option><option value="IM">IM</option><option value="SC">SC</option><option value="Topical">Topical</option><option value="Drops">Drops</option>
                              </select>
                              <input type="text" placeholder="Freq (e.g. BID)" className="w-24 border border-slate-300 rounded p-2 text-xs" value={m.frequency} onChange={e => { const newMeds = [...summary.dischargeMedications]; newMeds[idx].frequency = e.target.value; setSummary({...summary, dischargeMedications: newMeds}); }} />
                              <input type="text" placeholder="Duration" className="w-24 border border-slate-300 rounded p-2 text-xs" value={m.duration} onChange={e => { const newMeds = [...summary.dischargeMedications]; newMeds[idx].duration = e.target.value; setSummary({...summary, dischargeMedications: newMeds}); }} />
                              <button type="button" onClick={() => { const newMeds = summary.dischargeMedications.filter((_: any, i: number) => i !== idx); setSummary({...summary, dischargeMedications: newMeds}); }} className="text-slate-400 hover:text-red-500 p-2"><Trash2 size={16}/></button>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* General Instructions */}
                      <div>
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">General Instructions</label>
                        <textarea
                          className="w-full border border-slate-300 rounded p-3 text-sm min-h-[75px] resize-none mt-1"
                          value={summary.dischargeAdvice}
                          onChange={e => setSummary({ ...summary, dischargeAdvice: e.target.value })}
                        />
                      </div>

                      {/* NABH Categorized Diet & Activity Advice (COP.19) */}
                      <div className="bg-slate-50 border border-slate-200 p-3.5 space-y-3">
                        <div className="flex items-center gap-1.5 border-b border-slate-200 pb-2">
                          <Utensils size={15} className="text-emerald-600" />
                          <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                            Categorized Care & Lifestyle Advice (NABH COP.19)
                          </span>
                        </div>

                        {/* Dietary Advice */}
                        <div>
                          <div className="flex items-center justify-between flex-wrap gap-1.5 mb-1">
                            <label className="text-[11px] font-bold text-slate-700 uppercase">Dietary Advice</label>
                            <div className="flex items-center gap-1 flex-wrap">
                              {['Normal Healthy', 'Diabetic Diet', 'Low Salt / HTN', 'Soft Diet', 'High Protein'].map(d => (
                                <button
                                  key={d}
                                  type="button"
                                  onClick={() => setSummary({ ...summary, dietaryAdvice: `${d} with adequate oral fluid intake.` })}
                                  className="text-[10px] bg-white border border-slate-300 px-1.5 py-0.5 hover:bg-emerald-50 text-slate-700 font-medium"
                                >
                                  + {d}
                                </button>
                              ))}
                            </div>
                          </div>
                          <input
                            type="text"
                            value={summary.dietaryAdvice}
                            onChange={e => setSummary({ ...summary, dietaryAdvice: e.target.value })}
                            className="w-full border border-slate-300 rounded p-2 text-xs bg-white"
                          />
                        </div>

                        {/* Physical Activity */}
                        <div>
                          <div className="flex items-center justify-between flex-wrap gap-1.5 mb-1">
                            <label className="text-[11px] font-bold text-slate-700 uppercase">Physical Activity & Restrictions</label>
                            <div className="flex items-center gap-1 flex-wrap">
                              {['Normal Ambulation', 'Avoid Lifting (>5kg)', 'Strict Bed Rest x 3 Days', 'Avoid Strenuous Exercise'].map(a => (
                                <button
                                  key={a}
                                  type="button"
                                  onClick={() => setSummary({ ...summary, activityRestrictions: `${a}. Rest adequately.` })}
                                  className="text-[10px] bg-white border border-slate-300 px-1.5 py-0.5 hover:bg-emerald-50 text-slate-700 font-medium"
                                >
                                  + {a}
                                </button>
                              ))}
                            </div>
                          </div>
                          <input
                            type="text"
                            value={summary.activityRestrictions}
                            onChange={e => setSummary({ ...summary, activityRestrictions: e.target.value })}
                            className="w-full border border-slate-300 rounded p-2 text-xs bg-white"
                          />
                        </div>

                        {/* Wound & Dressing Care */}
                        <div>
                          <div className="flex items-center justify-between flex-wrap gap-1.5 mb-1">
                            <label className="text-[11px] font-bold text-slate-700 uppercase">Wound & Dressing Care (If Surgical / Trauma)</label>
                            <div className="flex items-center gap-1 flex-wrap">
                              {['Keep Dressing Clean & Dry', 'Suture Removal on Day 7-10', 'Nil Surgical Wound'].map(w => (
                                <button
                                  key={w}
                                  type="button"
                                  onClick={() => setSummary({ ...summary, woundCareAdvice: w })}
                                  className="text-[10px] bg-white border border-slate-300 px-1.5 py-0.5 hover:bg-emerald-50 text-slate-700 font-medium"
                                >
                                  + {w}
                                </button>
                              ))}
                            </div>
                          </div>
                          <input
                            type="text"
                            value={summary.woundCareAdvice}
                            onChange={e => setSummary({ ...summary, woundCareAdvice: e.target.value })}
                            placeholder="e.g. Keep dressing clean and dry. Suture removal on Day 7 at OPD."
                            className="w-full border border-slate-300 rounded p-2 text-xs bg-white"
                          />
                        </div>
                      </div>

                      {/* NABH 24/7 Emergency Care & Warning Signs (COP.19 / COP.20) */}
                      <div className="bg-amber-50 border border-amber-300 p-3.5 space-y-3">
                        <div className="flex items-center justify-between border-b border-amber-200 pb-2">
                          <span className="text-xs font-bold text-amber-900 uppercase tracking-wide flex items-center gap-1.5">
                            <ShieldAlert size={15} className="text-amber-700" />
                            Urgent Emergency Care & Red Flag Signs (NABH COP.19 / COP.20)
                          </span>
                        </div>

                        <div>
                          <label className="text-[11px] font-bold text-amber-900 block mb-1">
                            24/7 Casualty & Emergency Helpline Number
                          </label>
                          <input
                            type="text"
                            value={summary.emergencyPhone}
                            onChange={e => setSummary({ ...summary, emergencyPhone: e.target.value })}
                            className="w-full border border-amber-300 rounded p-2 text-xs bg-white font-bold text-amber-900"
                          />
                        </div>

                        <div>
                          <label className="text-[11px] font-bold text-amber-900 block mb-1">
                            Emergency Warning Signs / "Red Flags" (Prompt Casualty Attendance)
                          </label>
                          <textarea
                            value={summary.emergencyRedFlags}
                            onChange={e => setSummary({ ...summary, emergencyRedFlags: e.target.value })}
                            className="w-full border border-amber-300 rounded p-2 text-xs bg-white min-h-[60px]"
                            placeholder="List warning signs when patient must rush to casualty immediately..."
                          />
                        </div>
                      </div>

                      {/* Follow-up Appointments Table */}
                      <div>
                        <div className="flex justify-between items-center mb-3">
                          <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Follow-Up Appointments Table</label>
                          <button type="button" onClick={() => setSummary({...summary, followUpAppointments: [...(summary.followUpAppointments||[]), { date: '', purpose: 'Consultation', department: '' }]})} className="text-xs text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded font-bold hover:bg-emerald-100 transition-colors">+ Add Appointment</button>
                        </div>
                        {(!summary.followUpAppointments || summary.followUpAppointments.length === 0) && (
                          <div className="text-center py-6 bg-slate-50 border border-dashed border-slate-200 rounded text-slate-400 text-sm">
                            No follow-ups scheduled. Click Add Appointment.
                          </div>
                        )}
                        <div className="space-y-2">
                          {summary.followUpAppointments?.map((appt: any, idx: number) => (
                            <div key={idx} className="flex gap-2 items-center bg-slate-50 p-2 rounded border border-slate-200">
                              <input type="date" className="w-[140px] border border-slate-300 rounded p-2 text-xs" value={appt.date} onChange={e => { const newA = [...summary.followUpAppointments]; newA[idx].date = e.target.value; setSummary({...summary, followUpAppointments: newA}); }} />
                              <input type="text" placeholder="Department" className="flex-1 border border-slate-300 rounded p-2 text-xs" value={appt.department} onChange={e => { const newA = [...summary.followUpAppointments]; newA[idx].department = e.target.value; setSummary({...summary, followUpAppointments: newA}); }} />
                              <input type="text" placeholder="Purpose" className="flex-1 border border-slate-300 rounded p-2 text-xs" value={appt.purpose} onChange={e => { const newA = [...summary.followUpAppointments]; newA[idx].purpose = e.target.value; setSummary({...summary, followUpAppointments: newA}); }} />
                              <button type="button" onClick={() => { const newA = summary.followUpAppointments.filter((_: any, i: number) => i !== idx); setSummary({...summary, followUpAppointments: newA}); }} className="text-slate-400 hover:text-red-500 p-2"><Trash2 size={16}/></button>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* NABH Patient / Attendant Handover & Acknowledgment (PRE.4) */}
                      <div className="bg-blue-50/70 border border-blue-200 p-3.5 space-y-2.5">
                        <div className="flex items-center gap-1.5 border-b border-blue-200 pb-1.5">
                          <UserCheck size={15} className="text-teal-800" />
                          <span className="text-xs font-bold text-blue-900 uppercase tracking-wide">
                            Patient / Attendant Handover Acknowledgment (NABH PRE.4)
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div>
                            <label className="text-[10px] font-bold text-blue-900 uppercase block mb-1">Attendant / Patient Name</label>
                            <input
                              type="text"
                              value={summary.attendantName}
                              onChange={e => setSummary({ ...summary, attendantName: e.target.value })}
                              className="w-full border border-blue-300 rounded p-2 text-xs bg-white"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-blue-900 uppercase block mb-1">Relationship</label>
                            <select
                              value={summary.attendantRelation}
                              onChange={e => setSummary({ ...summary, attendantRelation: e.target.value })}
                              className="w-full border border-blue-300 rounded p-2 text-xs bg-white font-medium"
                            >
                              <option value="Self">Self (Patient)</option>
                              <option value="Spouse">Spouse</option>
                              <option value="Son">Son</option>
                              <option value="Daughter">Daughter</option>
                              <option value="Parent">Parent / Guardian</option>
                              <option value="Sibling">Sibling</option>
                              <option value="Relative">Relative</option>
                            </select>
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-blue-900 uppercase block mb-1">Language Explained In</label>
                            <input
                              type="text"
                              value={summary.explainedLanguage}
                              onChange={e => setSummary({ ...summary, explainedLanguage: e.target.value })}
                              className="w-full border border-blue-300 rounded p-2 text-xs bg-white"
                            />
                          </div>
                        </div>
                      </div>

                    </div>
                  </SectionCard>
                </div>
              )}

              {/* ── STAGE BOTTOM NAVIGATION & WORKFLOW BUTTONS ── */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                <div>
                  {viewMode === 'steps' && prevStage && (
                    <button
                      type="button"
                      onClick={() => setActiveStage(prevStage.id)}
                      className="px-4 py-2 bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 rounded text-xs font-bold transition flex items-center gap-1.5"
                    >
                      <ArrowLeft size={14} /> Back to {prevStage.shortLabel}
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 bg-slate-800 text-white hover:bg-slate-700 rounded font-bold text-xs transition flex items-center gap-1.5 shadow-2xs"
                  >
                    {saving ? <Loader2 className="animate-spin" size={14} /> : <Save size={14} />}
                    Save Progress
                  </button>

                  {viewMode === 'steps' && nextStage && (
                    <button
                      type="button"
                      onClick={() => setActiveStage(nextStage.id)}
                      className="px-5 py-2 bg-blue-600 text-white hover:bg-blue-700 rounded font-bold text-xs transition flex items-center gap-1.5 shadow-2xs"
                    >
                      Next: {nextStage.shortLabel} <ArrowRight size={14} />
                    </button>
                  )}

                  {viewMode === 'steps' && !nextStage && (
                    <button
                      type="button"
                      onClick={() => setShowPreviewModal(true)}
                      className="px-5 py-2 bg-emerald-600 text-white hover:bg-emerald-700 rounded font-bold text-xs transition flex items-center gap-1.5 shadow-2xs"
                    >
                      <Eye size={14} /> Finish & Preview Document
                    </button>
                  )}
                </div>
              </div>
            </form>
          </div>

          {/* ════ RIGHT: COMPACT CLINICAL COMPANION SIDEBAR ════ */}
          <div className="xl:col-span-3 space-y-3">

            {/* Compact Companion Tabs in OP Theme */}
            <div className="bg-white border border-slate-300 rounded shadow-2xs overflow-hidden">
              <div className="grid grid-cols-3 border-b border-slate-200 text-xs font-semibold bg-slate-50">
                <button
                  type="button"
                  onClick={() => setSidebarTab('checklist')}
                  className={`py-2 px-1 text-center transition flex items-center justify-center gap-1 cursor-pointer ${
                    sidebarTab === 'checklist' ? 'bg-white border-b-2 border-teal-600 text-teal-900 font-bold' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <CheckSquare size={13} /> NABH Check
                </button>
                <button
                  type="button"
                  onClick={() => setSidebarTab('vitals')}
                  className={`py-2 px-1 text-center transition flex items-center justify-center gap-1 cursor-pointer ${
                    sidebarTab === 'vitals' ? 'bg-white border-b-2 border-teal-600 text-teal-900 font-bold' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <Heart size={13} /> Vitals
                </button>
                <button
                  type="button"
                  onClick={() => setSidebarTab('diagnostics')}
                  className={`py-2 px-1 text-center transition flex items-center justify-center gap-1 cursor-pointer ${
                    sidebarTab === 'diagnostics' ? 'bg-white border-b-2 border-teal-600 text-teal-900 font-bold' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <Microscope size={13} /> Clinical
                </button>
              </div>

              {/* TAB 1: CHECKLIST & BILLING */}
              {sidebarTab === 'checklist' && (
                <div className="p-3 space-y-3">
                  {/* NABH Pre-Discharge Interactive Checklist */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-bold text-xs text-slate-800 uppercase tracking-wide flex items-center gap-1">
                        <CheckCircle size={14} className="text-emerald-600" />
                        Discharge Readiness (COP.18)
                      </p>
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                        {Object.values(checklist).filter(Boolean).length}/6 Done
                      </span>
                    </div>

                    <div className="space-y-1.5 text-xs text-slate-700 bg-slate-50 p-2 rounded border border-slate-200">
                      {[
                        { key: 'billCleared', label: 'Final bill cleared at cashier' },
                        { key: 'medsReconciled', label: 'Take-home medications prescribed (MOM.7)' },
                        { key: 'summaryExplained', label: 'Discharge summary explained in Tamil/English' },
                        { key: 'warningSignsExplained', label: 'Emergency warning signs & helpline given' },
                        { key: 'followUpScheduled', label: 'Follow-up appointment advised' },
                        { key: 'itemsReturned', label: 'Hospital belongings & reports handed over' },
                      ].map((item) => (
                        <label key={item.key} className="flex items-center gap-2 cursor-pointer select-none py-0.5">
                          <input
                            type="checkbox"
                            checked={(checklist as any)[item.key]}
                            onChange={(e) => setChecklist({ ...checklist, [item.key]: e.target.checked })}
                            className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                          />
                          <span className={`text-[11px] ${(checklist as any)[item.key] ? 'line-through text-slate-400' : 'text-slate-700 font-medium'}`}>
                            {item.label}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Billing Breakdown */}
                  {billing && (
                    <div className="pt-2 border-t border-slate-200">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1">
                          <Receipt size={13} className="text-teal-700" />
                          Billing Snapshot
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          ipBillRequest?.status === 'PAID' ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-amber-100 text-amber-800 border border-amber-300'
                        }`}>
                          {ipBillRequest?.status === 'PAID' ? 'PAID' : 'PENDING'}
                        </span>
                      </div>
                      <div className="space-y-1 text-xs">
                        {billing.breakdown && Object.entries(billing.breakdown).slice(0, 4).map(([key, item]: [string, any]) => (
                          <div key={key} className="flex justify-between text-slate-600 text-[11px]">
                            <span className="capitalize">{key.replace(/([A-Z])/g, ' $1')}</span>
                            <span className="font-semibold text-slate-800">{formatCurrency(item.amount)}</span>
                          </div>
                        ))}
                        <div className="flex justify-between text-xs font-bold pt-1.5 border-t border-slate-200 mt-1">
                          <span className="text-slate-700">Total Payable</span>
                          <span className="text-teal-800 font-black">{formatCurrency(billing.subtotal)}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: VITALS SNAPSHOT */}
              {sidebarTab === 'vitals' && (
                <div className="p-3.5 space-y-3">
                  {latestVital ? (
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">Last Recorded Observation</span>
                        <span className="text-[10px] text-slate-400">{new Date(latestVital.observationDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { label: 'Temp', value: latestVital.temperature, unit: '°F' },
                          { label: 'Blood Pressure', value: latestVital.bloodPressure, unit: 'mmHg' },
                          { label: 'Pulse', value: latestVital.pulse, unit: 'bpm' },
                          { label: 'Resp. Rate', value: latestVital.respiratoryRate, unit: '/min' },
                          { label: 'SpO2', value: latestVital.spO2, unit: '%' },
                          { label: 'GCS', value: summary.admissionGCS || '15/15', unit: 'Score' },
                        ].map((v) => v.value ? (
                          <div key={v.label} className="bg-slate-50 p-2 text-center border border-slate-200">
                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{v.label}</p>
                            <p className="text-sm font-black text-slate-800">{v.value}</p>
                            <p className="text-[9px] text-slate-400">{v.unit}</p>
                          </div>
                        ) : null)}
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-6 text-slate-400 text-xs">
                      No vitals recorded during stay.
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: DIAGNOSTICS & PROCEDURES */}
              {sidebarTab === 'diagnostics' && (
                <div className="p-3.5 space-y-3">
                  <div>
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wide block mb-1.5">
                      Diagnostics Ordered ({allDiagItems.length})
                    </span>
                    {allDiagItems.length > 0 ? (
                      <div className="space-y-1 max-h-40 overflow-y-auto">
                        {allDiagItems.map((item: any, i: number) => (
                          <div key={i} className="flex items-center justify-between text-xs py-1 border-b border-slate-100 last:border-0">
                            <span className="text-slate-700 text-[11px] font-medium truncate">• {item.bodyPart || item.scanType}</span>
                            <span className={`text-[9px] font-bold px-1.5 py-0.2 shrink-0 ${
                              item.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                            }`}>
                              {item.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 italic">No diagnostic orders recorded.</p>
                    )}
                  </div>

                  {procedures.length > 0 && (
                    <div className="pt-2 border-t border-slate-200">
                      <span className="text-xs font-bold text-slate-700 uppercase tracking-wide block mb-1.5">
                        Procedures ({procedures.length})
                      </span>
                      <div className="space-y-1 text-xs">
                        {procedures.map((p: any, i: number) => (
                          <div key={i} className="text-[11px] text-slate-700 py-1 border-b border-slate-100 last:border-0">
                            <p className="font-semibold">• {p.procedureName}</p>
                            <p className="text-slate-400 text-[10px]">{p.performedBy ? `By ${p.performedBy}` : ''}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>


          </div>
        </div>

        {/* ── LIVE DOCUMENT PREVIEW MODAL ─────────────────────────────── */}
        {showPreviewModal && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-6 backdrop-blur-xs overflow-y-auto">
            <div className="bg-white rounded-lg w-full max-w-5xl my-auto flex flex-col max-h-[92vh] shadow-2xl border border-slate-300 animate-in zoom-in-95 duration-150 overflow-hidden">
              {/* Modal Header in OP Theme */}
              <div className="p-3 bg-teal-800 text-white flex items-center justify-between flex-wrap gap-2 border-b border-teal-900">
                <div className="flex items-center gap-2">
                  <FileText className="text-teal-200" size={17} />
                  <span className="font-bold text-sm">Discharge Summary Live Document Preview</span>
                  <span className="text-[10px] bg-teal-900 text-teal-200 px-2 py-0.5 border border-teal-700 font-mono font-bold rounded">
                    NABH 5th Edition Accredited Format
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleDownloadPDF}
                    disabled={downloading}
                    className="px-2.5 py-1 bg-slate-700 hover:bg-slate-800 text-white rounded text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
                  >
                    {downloading ? <Loader2 className="animate-spin" size={12} /> : <Download size={12} />} Download PDF
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadDocx}
                    disabled={downloadingDocx}
                    className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-800 rounded text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
                  >
                    {downloadingDocx ? <Loader2 className="animate-spin" size={12} /> : <FileText size={12} />} Word
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-800 rounded text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
                  >
                    <Printer size={12} /> Print
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPreviewModal(false)}
                    className="p-1 text-teal-200 hover:text-white transition ml-1 cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {/* Modal Body: A4 Paper Representation */}
              <div className="flex-1 min-h-0 p-6 overflow-y-auto bg-slate-200/80">
                <div className="bg-white p-8 max-w-[820px] w-full mx-auto shadow-xl border border-slate-300 text-black font-sans" style={{ fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '9pt', lineHeight: '1.35' }}>
                  <DischargeReportContent
                    admission={admission}
                    admissionId={admissionId}
                    summary={summary}
                    meds={meds}
                    diagnostics={diagnostics}
                    procedures={procedures}
                    vitals={vitals}
                    doctorNotes={doctorNotes}
                    surgicalNotes={surgicalNotes}
                    latestVital={latestVital}
                    admissionVital={admissionVital}
                    allDiagItems={allDiagItems}
                  />
                </div>
              </div>

              {/* Modal Footer */}
              <div className="p-3 bg-white border-t border-slate-300 flex items-center justify-between text-xs text-slate-500">
                <span>Exact mirror of output generated by Download PDF and Print.</span>
                <button
                  type="button"
                  onClick={() => setShowPreviewModal(false)}
                  className="px-4 py-1.5 bg-slate-800 text-white font-bold hover:bg-slate-700 transition"
                >
                  Close Preview
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── DISCHARGE CONFIRM MODAL IN OP THEME ───────────────────────── */}
        {showConfirm && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-xs">
            <div className="bg-white rounded-lg p-5 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-150 text-left border border-slate-300">
              <div className="text-center mb-5">
                <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-2.5">
                  <CheckCircle className="text-emerald-600" size={26} />
                </div>
                <h3 className="text-base font-bold text-slate-900 mb-1">
                  {isNurse
                    ? 'Initiate Discharge Request'
                    : isDischargePending
                      ? 'Approve & Confirm Patient Discharge'
                      : 'Confirm Patient Discharge'}
                </h3>
                <p className="text-slate-600 text-xs">
                  {isNurse ? (
                    <>
                      Submit discharge request for <strong>{admission?.patient?.firstName} {admission?.patient?.lastName}</strong> for Doctor approval?
                      The patient will remain admitted until a Doctor approves the discharge.
                    </>
                  ) : (
                    <>
                      Discharge <strong>{admission?.patient?.firstName} {admission?.patient?.lastName}</strong>?
                      This will mark the admission as closed and release the bed.
                    </>
                  )}
                </p>
                <div className="mt-3 bg-slate-50 border border-slate-200 rounded p-2.5 text-left text-xs text-slate-700 space-y-1">
                  <p>• Discharge Classification: <span className="font-bold text-teal-800">{summary.dischargeType}</span></p>
                  <p>• Condition at Discharge: <span className="font-bold text-slate-900">{summary.conditionAtDischarge}</span></p>
                  {isNurse ? (
                    <p>• Status after submit: <span className="font-bold text-amber-700">Pending Doctor Approval (Bed stays occupied)</span></p>
                  ) : (
                    <p>• Bed <span className="font-bold text-teal-800">{admission?.bedNumber}</span> will be released</p>
                  )}
                  <p>• Date: <span className="font-bold text-slate-800">{new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span></p>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setShowConfirm(false)}
                  disabled={discharging}
                  className="flex-1 px-3 py-2 border border-slate-300 rounded font-semibold text-slate-700 hover:bg-slate-50 transition text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={isNurse ? handleRequestDischarge : handleDischarge}
                  disabled={discharging}
                  className={`flex-1 px-3 py-2 text-white rounded font-semibold transition flex items-center justify-center gap-1.5 shadow-2xs text-xs cursor-pointer ${
                    isNurse
                      ? 'bg-amber-600 hover:bg-amber-700'
                      : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  {discharging ? (
                    <><Loader2 className="animate-spin" size={13} /> Processing...</>
                  ) : isNurse ? (
                    <><CheckCircle size={13} /> Send for Doctor Approval</>
                  ) : (
                    <><CheckCircle size={13} /> {isDischargePending ? 'Approve & Discharge' : 'Confirm Discharge'}</>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

function SectionCard({
  icon, title, id, expanded, onToggle, children, accent = 'blue', badge
}: {
  icon: React.ReactNode;
  title: string;
  id: string;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  accent?: 'blue' | 'violet' | 'emerald' | 'orange';
  badge?: string;
}) {
  return (
    <div className="bg-white rounded border border-slate-300 shadow-2xs overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between px-3.5 py-2.5 bg-slate-50/80 hover:bg-slate-100/80 transition-colors border-b border-slate-200 cursor-pointer text-left"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded flex items-center justify-center text-xs border bg-teal-50 text-teal-800 border-teal-200 shrink-0 font-bold">
            {icon}
          </div>
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">{title}</span>
          {badge && (
            <span className="text-[10px] font-bold bg-teal-50 text-teal-800 border border-teal-200 px-2 py-0.5 rounded uppercase tracking-wider">
              {badge}
            </span>
          )}
        </div>
        {expanded ? <ChevronDown size={15} className="text-slate-400" /> : <ChevronRight size={15} className="text-slate-400" />}
      </button>
      {expanded && (
        <div className="p-3.5 space-y-3 animate-in fade-in slide-in-from-top-1 duration-150">
          {children}
        </div>
      )}
    </div>
  );
}
