/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars, react-hooks/rules-of-hooks, react-hooks/exhaustive-deps, react/no-unescaped-entities */
'use client';

import { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  User, Calendar, Activity, Building, Bed, Stethoscope,
  Heart, Thermometer, Wind, AlertTriangle, Plus, Clock,
  Phone, Mail, MapPin, Save, ShieldAlert, Info, Edit2, Check, X,
  Pill, Microscope, FileText, CheckCircle2, Layers, Search,
  ChevronDown, ChevronUp, RefreshCw, FileSpreadsheet, Eye, ClipboardList
} from 'lucide-react';
import { toast } from 'sonner';
import { formatCurrency, formatDate } from '@/lib/utils/format';
import { hmsStore } from '@/lib/services/store.service';
import LabReportSheet, { generateLabReportPrintHtml } from '@/app/components/diagnostics/LabReportSheet';
import OPPatientMedicalRecordSection, {
  type MedicalHistoryData,
  type MedicationItem,
  type AllergyItem
} from '@/app/components/op/OPPatientMedicalRecordSection';

interface StayMedication {
  id?: string;
  name: string;
  dosage: string;
  route: string;
  frequency: string;
  duration: string;
  instructions: string;
  dateStr: string;
  timestamp: number;
  doctorName: string;
  source: string;
}

interface StayDiagnostic {
  id?: string;
  name: string;
  category: string;
  status: string;
  result?: string | null;
  dateStr: string;
  timestamp: number;
  doctorName: string;
  source: string;
}

interface StayDoctorNote {
  id: string;
  dateStr: string;
  timestamp: number;
  dayNumber: number;
  doctorName: string;
  subjective?: string;
  objective?: string;
  assessment?: string;
  plan?: string;
  vitals?: any;
  visitTime?: string;
  signature?: string;
  nurseStaffName?: string;
  specialization?: string;
  isConsultantVisit?: boolean;
}

const normalizeDateStr = (dateVal: any, fallbackDateStr: string = ''): { displayStr: string; timestamp: number } => {
  if (!dateVal) {
    return { displayStr: fallbackDateStr || 'Admission Day', timestamp: 0 };
  }
  if (typeof dateVal === 'string' && /^\d{2}\/\d{2}\/\d{4}$/.test(dateVal.trim())) {
    const [d, m, y] = dateVal.trim().split('/').map(Number);
    const ts = new Date(y, m - 1, d).getTime();
    return { displayStr: dateVal.trim(), timestamp: isNaN(ts) ? 0 : ts };
  }
  try {
    const d = new Date(dateVal);
    if (!isNaN(d.getTime())) {
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const yyyy = d.getFullYear();
      return { displayStr: `${dd}/${mm}/${yyyy}`, timestamp: d.getTime() };
    }
  } catch {}
  return { displayStr: String(dateVal), timestamp: 0 };
};

const getDayNumber = (roundTimestamp: number, admissionDateVal: any): number => {
  if (!admissionDateVal || !roundTimestamp) return 1;
  const admTs = new Date(admissionDateVal).getTime();
  if (isNaN(admTs)) return 1;
  const diffDays = Math.floor((roundTimestamp - admTs) / (1000 * 60 * 60 * 24));
  return Math.max(1, diffDays + 1);
};

interface Observation {
  id: string;
  observationDate: string;
  temperature: string | null;
  bloodPressure: string | null;
  pulse: string | null;
  respiratoryRate: string | null;
  notes: string | null;
}

interface PatientAllergy {
  id: string;
  allergyType: string;
  allergenName: string;
  severity: string | null;
}

export default function OverviewTab({ admission, onRefresh }: { admission: any; onRefresh?: () => void }) {
  const [observations, setObservations] = useState<Observation[]>([]);
  const [showAddVitals, setShowAddVitals] = useState(false);
  const [loading, setLoading] = useState(false);

  // Doctor editing state
  const [isEditingDoctor, setIsEditingDoctor] = useState(false);
  const [doctorList, setDoctorList] = useState<any[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [updatingDoctor, setUpdatingDoctor] = useState(false);

  // Clinical History & Alerts State (Auto-saved to Patient Profile - Image 2)
  const [medicalHistory, setMedicalHistory] = useState<MedicalHistoryData>({
    preExistingDiseases: '',
    chronicConditions: '',
    hasPastSurgeries: false,
    pastSurgeries: '',
    familyMedicalHistory: '',
  });
  const [medications, setMedications] = useState<MedicationItem[]>([]);
  const [allergies, setAllergies] = useState<AllergyItem[]>([]);
  const [loadingClinicalData, setLoadingClinicalData] = useState(false);
  const [savingClinicalData, setSavingClinicalData] = useState(false);

  const [newVitals, setNewVitals] = useState({
    temperature: '',
    bloodPressure: '',
    pulse: '',
    respiratoryRate: '',
    notes: ''
  });

  // ── Inpatient Stay Clinical Summary (Date by Date Prescriptions, Lab Tests, SOAP) ──
  const [stayMeds, setStayMeds] = useState<StayMedication[]>([]);
  const [stayDiags, setStayDiags] = useState<StayDiagnostic[]>([]);
  const [stayDoctorNotes, setStayDoctorNotes] = useState<StayDoctorNote[]>([]);
  const [loadingStayData, setLoadingStayData] = useState(false);
  const [activeTimelineTab, setActiveTimelineTab] = useState<'all' | 'meds' | 'diags' | 'notes'>('all');
  const [timelineSearch, setTimelineSearch] = useState('');
  const [expandedDates, setExpandedDates] = useState<Record<string, boolean>>({});

  // Quick-view modal state when clicking [ 1 Meds ], [ 2 Tests ], or [ 2 Visits ]
  const [selectedPreviewModal, setSelectedPreviewModal] = useState<{
    title: string;
    dateStr: string;
    dayNum: number;
    type: 'meds' | 'diags' | 'notes';
    doctorListStr: string;
    items: any[];
  } | null>(null);
  const [selectedReportDiag, setSelectedReportDiag] = useState<StayDiagnostic | null>(null);

  const parseDiagResult = (raw: any): any => {
    if (!raw) return null;
    if (typeof raw === 'object') return raw;
    if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        try {
          return JSON.parse(trimmed);
        } catch {
          return null;
        }
      }
    }
    return null;
  };

  useEffect(() => {
    if (admission?.observations) {
      setObservations(admission.observations);
    }
    if (admission?.doctorId) {
      setSelectedDoctorId(admission.doctorId);
    }
    
    // Additional background fetch for fresh observations
    if (admission?.id) {
       const obsKey = `admission_obs_${admission.id}`;
       const cachedObs = hmsStore.get<Observation[]>(obsKey);
       if (cachedObs) setObservations(cachedObs);
       fetchObservations();
    }
    
    // Check doctor cache
    const docKey = 'active_doctors';
    const cachedDocs = hmsStore.get<any[]>(docKey);
    if (cachedDocs) setDoctorList(cachedDocs);


    // Auto-fetch patient clinical history & alerts (Image 2)
    const pId = admission?.patient?.id || admission?.patientId;
    if (pId) {
      // Immediate seed from admission.patient if available
      const pInit = admission?.patient;
      if (pInit) {
        const histInit = Array.isArray(pInit.medicalHistory) ? (pInit.medicalHistory[0] || {}) : (pInit.medicalHistory || {});
        if (histInit.preExistingDiseases || histInit.familyMedicalHistory || histInit.pastSurgeries) {
          setMedicalHistory({
            preExistingDiseases: histInit.preExistingDiseases || '',
            chronicConditions: histInit.chronicConditions || '',
            hasPastSurgeries: !!(histInit.pastSurgeries && histInit.pastSurgeries.trim()),
            pastSurgeries: histInit.pastSurgeries || '',
            familyMedicalHistory: histInit.familyMedicalHistory || '',
          });
        }
        const cleanInitMeds = (Array.isArray(pInit.regularMedications) ? pInit.regularMedications : [])
          .filter((m: any) => !m.reason || !m.reason.includes('From OP Visit Prescription'));
        if (cleanInitMeds.length > 0) {
          setMedications(cleanInitMeds.map((m: any) => ({
            id: m.id,
            medicationName: m.medicationName,
            dosage: m.dosage || '',
            frequency: m.frequency || '',
            reason: m.reason || '',
            isActive: m.isActive ?? true,
          })));
        }
        if (Array.isArray(pInit.allergies) && pInit.allergies.length > 0) {
          setAllergies(pInit.allergies.map((a: any) => ({
            id: a.id,
            allergyType: a.allergyType || 'Medicine',
            allergenName: a.allergenName || a.allergyName || '',
            reaction: a.reaction || '',
            severity: a.severity || 'Moderate',
          })));
        }
      }

      setLoadingClinicalData(true);
      fetch(`/api/patients/${pId}`)
        .then(r => r.json())
        .then(res => {
          if (res.success && res.data) {
            const p = res.data;
            const hist = Array.isArray(p.medicalHistory) ? (p.medicalHistory[0] || {}) : (p.medicalHistory || {});
            setMedicalHistory({
              preExistingDiseases: hist.preExistingDiseases || '',
              chronicConditions: hist.chronicConditions || '',
              hasPastSurgeries: !!(hist.pastSurgeries && hist.pastSurgeries.trim()),
              pastSurgeries: hist.pastSurgeries || '',
              familyMedicalHistory: hist.familyMedicalHistory || '',
            });

            const cleanPMeds = (Array.isArray(p.regularMedications) ? p.regularMedications : [])
              .filter((m: any) => !m.reason || !m.reason.includes('From OP Visit Prescription'));
            if (cleanPMeds.length > 0) {
              setMedications(cleanPMeds.map((m: any) => ({
                id: m.id,
                medicationName: m.medicationName,
                dosage: m.dosage || '',
                frequency: m.frequency || '',
                reason: m.reason || '',
                isActive: m.isActive ?? true,
              })));
            } else {
              setMedications([]);
            }

            if (Array.isArray(p.allergies)) {
              setAllergies(p.allergies.map((a: any) => ({
                id: a.id,
                allergyType: a.allergyType || 'Medicine',
                allergenName: a.allergenName || a.allergyName || '',
                reaction: a.reaction || '',
                severity: a.severity || 'Moderate',
              })));
            } else {
              setAllergies([]);
            }
          }
        })
        .catch(err => console.error('Error fetching patient clinical data:', err))
        .finally(() => setLoadingClinicalData(false));
    }



    if (admission?.id) {
      fetchStayClinicalData();
    }
  }, [admission]);

  // Real-time synchronization when consultant visits are logged or deleted
  useEffect(() => {
    const handleVisitsUpdated = (e: any) => {
      if (!e?.detail?.admissionId || e.detail.admissionId === admission?.id) {
        fetchStayClinicalData();
      }
    };
    window.addEventListener('consultant-visits-updated', handleVisitsUpdated);
    return () => {
      window.removeEventListener('consultant-visits-updated', handleVisitsUpdated);
    };
  }, [admission?.id]);

  const handleSaveClinicalHistory = async () => {
    const pId = admission?.patient?.id || admission?.patientId;
    if (!pId) return;
    setSavingClinicalData(true);
    try {
      const res = await fetch(`/api/patients/${pId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          medicalHistory,
          medications,
          allergies,
        }),
      });
      if (!res.ok) throw new Error('Failed to update clinical records');
      toast.success('Clinical history & alerts saved successfully');
      if (onRefresh) onRefresh();
    } catch (err: any) {
      toast.error(err.message || 'Failed to save clinical history');
    } finally {
      setSavingClinicalData(false);
    }
  };

  const fetchStayClinicalData = async () => {
    if (!admission?.id) return;
    setLoadingStayData(true);
    try {
      const [medsRes, diagsRes, notesRes, formsRes, visitsRes] = await Promise.all([
        fetch(`/api/ip/admissions/${admission.id}/medications?fresh=true`).catch(() => null),
        fetch(`/api/ip/admissions/${admission.id}/diagnostics`).catch(() => null),
        fetch(`/api/ip/admissions/${admission.id}/doctor-notes`).catch(() => null),
        fetch(`/api/clinical/standard-forms?admissionId=${admission.id}`).catch(() => null),
        fetch(`/api/ip/consultant-visits?admissionId=${admission.id}`).catch(() => null),
      ]);

      let liveMeds: any[] = [];
      let liveDiags: any[] = [];
      let liveNotes: any[] = [];
      let liveVisits: any[] = [];
      const formsMap: Record<string, any> = {};

      if (visitsRes && visitsRes.ok) {
        const vd = await visitsRes.json();
        if (vd.success && Array.isArray(vd.rawVisits)) {
          liveVisits = vd.rawVisits;
        } else if (vd.success && Array.isArray(vd.dayWiseList)) {
          liveVisits = vd.dayWiseList.flatMap((g: any) => g.visits || []);
        }
      }

      if (medsRes && medsRes.ok) {
        const md = await medsRes.json();
        liveMeds = Array.isArray(md) ? md : [];
      }
      if (diagsRes && diagsRes.ok) {
        const dd = await diagsRes.json();
        liveDiags = Array.isArray(dd) ? dd : (dd.data || []);
      }
      if (notesRes && notesRes.ok) {
        const nd = await notesRes.json();
        liveNotes = Array.isArray(nd) ? nd : [];
      }
      if (formsRes && formsRes.ok) {
        const fd = await formsRes.json();
        if (fd.success && Array.isArray(fd.data)) {
          fd.data.forEach((row: any) => {
            let parsed = row.formData;
            if (typeof parsed === 'string') {
              try { parsed = JSON.parse(parsed); } catch {}
            }
            formsMap[row.formCode] = { ...row, parsedData: parsed };
          });
        }
      }

      const defaultDoctorName = admission.doctor
        ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim()
        : 'Attending Doctor';
      const admissionDateFormatted = formatDate(admission.admissionDate);

      // ── 1. GATHER ALL INPATIENT MEDICATIONS ──
      const gatheredMeds: StayMedication[] = [];
      const seenMedKeys = new Set<string>();

      // A. Live Inpatient Medications (/api/ip/admissions/[id]/medications) - preserve each order separately
      liveMeds.forEach((m: any) => {
        const dInfo = normalizeDateStr(m.startDate || m.createdAt, admissionDateFormatted);
        const name = (m.medicineName || m.name || '').trim();
        const doc = m.prescribedBy || defaultDoctorName;
        const key = `${name.toLowerCase()}_${dInfo.displayStr}`;
        if (name) {
          seenMedKeys.add(key);
          gatheredMeds.push({
            id: m.id,
            name,
            dosage: m.dosage || m.dose || '—',
            route: m.route || 'Oral',
            frequency: m.frequency || m.interval || '—',
            duration: m.duration ? (String(m.duration).includes('day') ? m.duration : `${m.duration} days`) : '—',
            instructions: (m.notes || m.instructions || 'As advised').replace(/\[PHARMA_DEDUCT:[^\]]+\]/g, '').trim() || 'As advised',
            dateStr: dInfo.displayStr,
            timestamp: dInfo.timestamp,
            doctorName: doc,
            source: 'Drug Chart (MAR)'
          });
        }
      });

      // B. RH/007 Daily Rounds Prescriptions
      const r7Data = formsMap['RH/007']?.parsedData;
      if (r7Data) {
        const rounds = r7Data.dailyRounds || {};
        Object.entries(rounds).forEach(([rDate, rData]: [string, any]) => {
          const dInfo = normalizeDateStr(rData?.roundDate || rDate, admissionDateFormatted);
          const doc = rData?.doctorName || rData?.completedBy || defaultDoctorName;
          if (Array.isArray(rData?.prescriptions)) {
            rData.prescriptions.forEach((p: any) => {
              const name = (p.medicineName || p.name || '').trim();
              const key = `${name.toLowerCase()}_${dInfo.displayStr}`;
              if (name && !seenMedKeys.has(key)) {
                seenMedKeys.add(key);
                gatheredMeds.push({
                  id: p.id,
                  name,
                  dosage: p.dosage || p.dose || '—',
                  route: p.route || 'Oral',
                  frequency: p.frequency || p.interval || '—',
                  duration: p.duration ? (String(p.duration).includes('day') ? p.duration : `${p.duration} days`) : '—',
                  instructions: p.instructions || p.reason || 'Doctor Round Order',
                  dateStr: dInfo.displayStr,
                  timestamp: dInfo.timestamp,
                  doctorName: doc,
                  source: 'Doctor Round'
                });
              }
            });
          }
        });

        if (Array.isArray(r7Data.prescriptions)) {
          const rootDate = normalizeDateStr(r7Data.roundDate || formsMap['RH/007']?.updatedAt, admissionDateFormatted);
          const rootDoc = r7Data.completedBy || defaultDoctorName;
          r7Data.prescriptions.forEach((p: any) => {
            const name = (p.medicineName || p.name || '').trim();
            const key = `${name.toLowerCase()}_${rootDate.displayStr}`;
            if (name && !seenMedKeys.has(key)) {
              seenMedKeys.add(key);
              gatheredMeds.push({
                id: p.id,
                name,
                dosage: p.dosage || '—',
                route: p.route || 'Oral',
                frequency: p.frequency || '—',
                duration: p.duration ? (String(p.duration).includes('day') ? p.duration : `${p.duration} days`) : '—',
                instructions: p.instructions || p.reason || 'Doctor Round Order',
                dateStr: rootDate.displayStr,
                timestamp: rootDate.timestamp,
                doctorName: rootDoc,
                source: 'Doctor Round'
              });
            }
          });
        }
      }

      // C. RH/006 Initial Assessment Prescriptions
      const r6Data = formsMap['RH/006']?.parsedData;
      if (r6Data && Array.isArray(r6Data.prescriptions)) {
        const r6Date = normalizeDateStr(formsMap['RH/006']?.createdAt || admission.admissionDate, admissionDateFormatted);
        const r6Doc = r6Data.completedBy || defaultDoctorName;
        r6Data.prescriptions.forEach((p: any) => {
          const name = (p.medicineName || p.name || '').trim();
          const key = `${name.toLowerCase()}_${r6Date.displayStr}`;
          if (name && !seenMedKeys.has(key)) {
            seenMedKeys.add(key);
            const histList = Array.isArray(p.orderHistory) && p.orderHistory.length > 0
              ? p.orderHistory
              : Array.from({ length: Math.max(1, Number(p.quantity || 1)) }, () => ({
                  freq: p.frequency || p.interval || '—',
                  dose: p.dosage || p.dose || '—'
                }));
            histList.forEach((h: any, hIdx: number) => {
              gatheredMeds.push({
                id: `${p.id || name}-${hIdx}`,
                name,
                dosage: h.dose || p.dosage || p.dose || '—',
                route: p.route || 'Oral',
                frequency: h.freq || p.frequency || p.interval || '—',
                duration: p.duration ? (String(p.duration).includes('day') ? p.duration : `${p.duration} days`) : '—',
                instructions: p.instructions || p.reason || 'Initial Care Plan',
                dateStr: r6Date.displayStr,
                timestamp: r6Date.timestamp,
                doctorName: r6Doc,
                source: 'Initial Assessment (RH/006)'
              });
            });
          }
        });
      }

      setStayMeds(gatheredMeds);

      // ── 2. GATHER ALL INPATIENT DIAGNOSTIC & LAB ORDERS ──
      const gatheredDiags: StayDiagnostic[] = [];
      const seenDiagKeys = new Set<string>();

      // A. Live Diagnostic Orders (preserve each ordered item separately so 2x orders show 2 entries)
      const diagCountByKey = new Map<string, number>();
      const seenLiveDiagIds = new Set<string>();
      liveDiags.forEach((order: any) => {
        if (order?.status === 'CANCELLED') return;
        const dInfo = normalizeDateStr(order.createdAt, admissionDateFormatted);
        const doc = order.doctor ? `Dr. ${order.doctor.firstName} ${order.doctor.lastName || ''}`.trim() : defaultDoctorName;
        if (Array.isArray(order.items)) {
          order.items.forEach((it: any) => {
            if (it?.status === 'CANCELLED') return;
            if (it.id) {
              const idStr = String(it.id);
              if (seenLiveDiagIds.has(idStr)) return;
              seenLiveDiagIds.add(idStr);
            }
            const name = ((it.bodyPart && it.bodyPart !== 'N/A' ? it.bodyPart : it.scanType) || it.name || 'Diagnostic Investigation').trim();
            const key = `${name.toLowerCase()}_${dInfo.displayStr}`;
            diagCountByKey.set(key, (diagCountByKey.get(key) || 0) + 1);
            gatheredDiags.push({
              id: it.id,
              name,
              category: it.scanType || 'Laboratory / Imaging',
              status: it.status || order.status || 'ORDERED',
              result: it.result || it.findings || it.notes || null,
              dateStr: dInfo.displayStr,
              timestamp: dInfo.timestamp,
              doctorName: doc,
              source: 'Inpatient Diagnostics'
            });
          });
        }
      });

      const pushFormDiagOccurrences = (t: any, dInfo: { displayStr: string; timestamp: number }, doc: string, source: string) => {
        const name = (typeof t === 'string' ? t : (t.testName || t.name || t.service?.name || '')).trim();
        if (!name) return;
        const key = `${name.toLowerCase()}_${dInfo.displayStr}`;
        const qty = typeof t === 'object' ? Math.max(1, Number(t.quantity || 1)) : 1;
        const existingCount = diagCountByKey.get(key) || 0;
        for (let occ = existingCount; occ < qty; occ++) {
          diagCountByKey.set(key, (diagCountByKey.get(key) || 0) + 1);
          gatheredDiags.push({
            id: typeof t === 'object' && occ === 0 ? t.id : undefined,
            name,
            category: typeof t === 'object' ? (t.department || t.category || 'Laboratory') : 'Laboratory',
            status: typeof t === 'object' ? (t.status || 'ORDERED') : 'ORDERED',
            result: typeof t === 'object' ? (t.result || t.notes || null) : null,
            dateStr: dInfo.displayStr,
            timestamp: dInfo.timestamp,
            doctorName: doc,
            source
          });
        }
      };

      // B. RH/007 Daily Rounds Investigations
      if (r7Data) {
        const rounds = r7Data.dailyRounds || {};
        Object.entries(rounds).forEach(([rDate, rData]: [string, any]) => {
          const dInfo = normalizeDateStr(rData?.roundDate || rDate, admissionDateFormatted);
          const doc = rData?.doctorName || rData?.completedBy || defaultDoctorName;
          if (Array.isArray(rData?.investigations)) {
            rData.investigations.forEach((t: any) => pushFormDiagOccurrences(t, dInfo, doc, 'Doctor Round'));
          }
        });

        if (Array.isArray(r7Data.investigations)) {
          const rootDate = normalizeDateStr(r7Data.roundDate || formsMap['RH/007']?.updatedAt, admissionDateFormatted);
          const rootDoc = r7Data.completedBy || defaultDoctorName;
          r7Data.investigations.forEach((t: any) => pushFormDiagOccurrences(t, rootDate, rootDoc, 'Doctor Round'));
        }
      }

      // C. RH/006 Initial Assessment Investigations
      if (r6Data && Array.isArray(r6Data.investigations)) {
        const r6Date = normalizeDateStr(formsMap['RH/006']?.createdAt || admission.admissionDate, admissionDateFormatted);
        const r6Doc = r6Data.completedBy || defaultDoctorName;
        r6Data.investigations.forEach((t: any) => pushFormDiagOccurrences(t, r6Date, r6Doc, 'Initial Assessment (RH/006)'));
      }

      setStayDiags(gatheredDiags);

      // ── 3. GATHER ALL DOCTOR PROGRESS SOAP NOTES ──
      const gatheredNotes: StayDoctorNote[] = [];
      const seenNoteDates = new Set<string>();

      liveNotes.forEach((n: any) => {
        const dInfo = normalizeDateStr(n.roundDate || n.createdAt, admissionDateFormatted);
        const doc = n.doctor ? `Dr. ${n.doctor.firstName} ${n.doctor.lastName || ''}`.trim() : defaultDoctorName;
        seenNoteDates.add(dInfo.displayStr);
        gatheredNotes.push({
          id: n.id,
          dateStr: dInfo.displayStr,
          timestamp: dInfo.timestamp,
          dayNumber: n.dayNumber || getDayNumber(dInfo.timestamp, admission.admissionDate),
          doctorName: doc,
          assessment: n.notes || '',
          plan: n.plan || '',
          vitals: null
        });
      });

      if (r7Data) {
        const rounds = r7Data.dailyRounds || {};
        Object.entries(rounds).forEach(([rDate, rData]: [string, any]) => {
          const dInfo = normalizeDateStr(rData?.roundDate || rDate, admissionDateFormatted);
          const doc = rData?.doctorName || rData?.completedBy || defaultDoctorName;
          if (!seenNoteDates.has(dInfo.displayStr) && (rData?.soap || rData?.assessment || rData?.vitals || rData?.plan)) {
            seenNoteDates.add(dInfo.displayStr);
            gatheredNotes.push({
              id: `r7-${rDate}`,
              dateStr: dInfo.displayStr,
              timestamp: dInfo.timestamp,
              dayNumber: rData?.dayNumber || getDayNumber(dInfo.timestamp, admission.admissionDate),
              doctorName: doc,
              subjective: rData?.soap?.subjective || rData?.subjective || '',
              objective: rData?.soap?.objective || rData?.objective || '',
              assessment: rData?.soap?.assessment || rData?.assessment || '',
              plan: rData?.soap?.plan || rData?.plan || '',
              vitals: rData?.vitals || rData?.soap?.vitals || null
            });
          }
        });
      }

      // C. Consultant Bedside Visits (/api/ip/consultant-visits)
      liveVisits.forEach((v: any) => {
        const dInfo = normalizeDateStr(v.visitDate, admissionDateFormatted);
        const doc = v.doctorName || defaultDoctorName;
        gatheredNotes.push({
          id: `cv-${v.id}`,
          dateStr: dInfo.displayStr,
          timestamp: dInfo.timestamp,
          dayNumber: v.dayNumber || getDayNumber(dInfo.timestamp, admission.admissionDate),
          doctorName: doc,
          assessment: v.remarks || 'Bedside Doctor Rounds',
          plan: v.specialization ? `Consultant: ${v.specialization}` : '',
          vitals: null,
          visitTime: v.visitTime,
          signature: v.signature || v.nurseStaffName || 'Staff Nurse',
          nurseStaffName: v.nurseStaffName,
          specialization: v.specialization,
          isConsultantVisit: true,
        });
      });

      setStayDoctorNotes(gatheredNotes);

      // Default expand all date bundles
      const allDates = Array.from(new Set([
        ...gatheredMeds.map(m => m.dateStr),
        ...gatheredDiags.map(d => d.dateStr),
        ...gatheredNotes.map(n => n.dateStr)
      ]));
      const expInit: Record<string, boolean> = {};
      allDates.forEach(d => { expInit[d] = true; });
      setExpandedDates(expInit);

    } catch (err) {
      console.error('Error fetching stay clinical data:', err);
    } finally {
      setLoadingStayData(false);
    }
  };

  const fetchObservations = async () => {
    try {
      const res = await fetch(`/api/ip/admissions/${admission.id}/observations`);
      if (res.ok) {
        const data = await res.json();
        setObservations(data);
        hmsStore.set(`admission_obs_${admission.id}`, data, 60000);
      }
    } catch (error) {
      console.error('Error fetching observations:', error);
    }
  };

  const fetchDoctors = async () => {
    try {
      const res = await fetch('/api/employees?type=DOCTOR&status=ACTIVE&limit=100');
      if (res.ok) {
        const result = await res.json();
        if (result.success) {
          setDoctorList(result.data);
          hmsStore.set('active_doctors', result.data, 300000); // 5m TTL
        }
      }
    } catch (error) {
      console.error('Error fetching doctors:', error);
      toast.error('Failed to load doctor list');
    }
  };

  const startEditingDoctor = () => {
    setIsEditingDoctor(true);
    if (doctorList.length === 0) {
      fetchDoctors();
    }
  };

  const handleSaveDoctor = async () => {
    if (!selectedDoctorId) return toast.error('Please select a doctor');
    setUpdatingDoctor(true);
    try {
      const res = await fetch(`/api/ip/admissions/${admission.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ doctorId: selectedDoctorId })
      });
      if (res.ok) {
        toast.success('Attending doctor updated');
        setIsEditingDoctor(false);
        if (onRefresh) onRefresh();
      } else {
        const errorData = await res.json();
        toast.error(errorData.error || 'Failed to update doctor');
      }
    } catch (error) {
      console.error('Error updating doctor:', error);
      toast.error('Error updating doctor');
    } finally {
      setUpdatingDoctor(false);
    }
  };

  const handleAddVitals = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`/api/ip/admissions/${admission.id}/observations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newVitals,
          observationDate: new Date().toISOString()
        })
      });

      if (res.ok) {
        setShowAddVitals(false);
        setNewVitals({ temperature: '', bloodPressure: '', pulse: '', respiratoryRate: '', notes: '' });
        fetchObservations();
        toast.success('Vitals recorded');
      }
    } catch (error) {
      console.error('Error adding vitals:', error);
      toast.error('Failed to add vitals');
    } finally {
      setLoading(false);
    }
  };

  if (!admission) return null;

  const latestVitals = observations[0];
  const daysAdmitted = Math.max(1, Math.ceil(
    (new Date().getTime() - new Date(admission.admissionDate).getTime()) / (1000 * 60 * 60 * 24)
  ));

  const patientInitials = `${admission.patient?.firstName?.[0] || 'P'}${admission.patient?.lastName?.[0] || ''}`.toUpperCase();
  const currentCharges = admission.surgeryPackagePrice
    ? `${formatCurrency(parseFloat(admission.surgeryPackagePrice))} (Fixed)`
    : formatCurrency(parseFloat(admission.ward?.dailyRoomCharge || '0') * daysAdmitted);

  const allDatesSorted: [string, { timestamp: number; meds: StayMedication[]; diags: StayDiagnostic[]; notes: StayDoctorNote[]; doctorNames: Set<string> }][] = useMemo(() => {
    const datesMap: Record<string, { timestamp: number; meds: StayMedication[]; diags: StayDiagnostic[]; notes: StayDoctorNote[]; doctorNames: Set<string> }> = {};

    stayDiags.forEach(d => {
      if (!datesMap[d.dateStr]) datesMap[d.dateStr] = { timestamp: d.timestamp, meds: [], diags: [], notes: [], doctorNames: new Set() };
      datesMap[d.dateStr].diags.push(d);
      if (d.doctorName) datesMap[d.dateStr].doctorNames.add(d.doctorName);
    });

    stayDoctorNotes.forEach(n => {
      if (!datesMap[n.dateStr]) datesMap[n.dateStr] = { timestamp: n.timestamp, meds: [], diags: [], notes: [], doctorNames: new Set() };
      datesMap[n.dateStr].notes.push(n);
      if (n.doctorName) datesMap[n.dateStr].doctorNames.add(n.doctorName);
    });

    return Object.entries(datesMap).sort((a, b) => b[1].timestamp - a[1].timestamp);
  }, [stayDiags, stayDoctorNotes]);

  return (
    <div className="space-y-4 animate-in fade-in duration-300 text-left">

      {/* ── Unified Patient & Admission Quick-Dossier (Clean & Simple, No Box-in-Box) ── */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs p-5 space-y-4">

        {/* Top: Patient Identity & Primary Badges */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3.5">
            {/* Patient Avatar Circle */}
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-teal-600 to-teal-800 text-white font-bold text-lg flex items-center justify-center shadow-xs shrink-0">
              {patientInitials}
            </div>

            {/* Name & Quick Metadata */}
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-bold text-slate-900 leading-tight">
                  {admission.patient?.firstName} {admission.patient?.lastName}
                </h2>
                <span className="font-mono font-bold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded text-xs">
                  {admission.patient?.patientId || 'UHID —'}
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  {admission.status?.toUpperCase() || 'ADMITTED'}
                </span>
              </div>

              {/* Sub-info Line: Age, Gender, Blood Group, Phone */}
              <div className="flex items-center gap-3 text-xs text-slate-600 mt-1 flex-wrap font-medium">
                <span>{admission.patient?.age || '—'} Y · {admission.patient?.gender || '—'}</span>
                <span className="text-slate-300">•</span>
                {admission.patient?.bloodGroup && (
                  <>
                    <span className="font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 text-[11px] uppercase">
                      Blood: {admission.patient.bloodGroup.replace('_', ' ')}
                    </span>
                    <span className="text-slate-300">•</span>
                  </>
                )}
                <span className="flex items-center gap-1 text-slate-700">
                  <Phone size={12} className="text-teal-600" />
                  {admission.patient?.phone === '0000000000' || admission.patient?.phone === '9999999999' || !admission.patient?.phone
                    ? <span className="italic text-slate-400">No phone</span>
                    : admission.patient.phone}
                </span>
                {admission.admissionType && (
                  <>
                    <span className="text-slate-300">•</span>
                    <span className="text-blue-700 font-semibold uppercase">{admission.admissionType}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Quick Charges Counter */}
          <div className="flex md:flex-col md:items-end justify-between items-center shrink-0 bg-teal-50/60 md:bg-transparent p-2.5 md:p-0 rounded-lg border border-teal-100 md:border-0">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              {admission.surgeryPackageName ? 'Package Rate' : 'Current Room Charges'}
            </span>
            <span className="text-lg md:text-xl font-black text-teal-800 font-mono">
              {currentCharges}
            </span>
          </div>
        </div>

        {/* Middle: Horizontal Stay Details Strip (Clean Stats Line) */}
        <div className="bg-slate-50/70 rounded-lg p-3.5 border border-slate-200/70 grid grid-cols-2 md:grid-cols-4 gap-4">
          {/* Location / Ward / Bed */}
          <div>
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-0.5 flex items-center gap-1">
              <Building size={12} className="text-slate-400" /> Ward & Bed
            </div>
            <div className="text-sm font-bold text-slate-900">
              {admission.ward?.wardName || 'Ward'} · Bed <span className="text-blue-700 font-mono font-bold">{admission.bedNumber || '—'}</span>
            </div>
          </div>

          {/* Attending Doctor */}
          <div>
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-0.5 flex items-center gap-1">
              <Stethoscope size={12} className="text-slate-400" /> Attending Doctor
            </div>
            {!isEditingDoctor ? (
              <div
                onClick={startEditingDoctor}
                className="flex items-center gap-1.5 text-sm font-bold text-blue-700 hover:text-blue-800 cursor-pointer group"
                title="Click to change doctor"
              >
                <span>{admission.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Not Assigned'}</span>
                <Edit2 size={12} className="text-slate-400 group-hover:text-blue-600 transition-colors" />
              </div>
            ) : (
              <div className="flex items-center gap-1">
                <select
                  className="bg-white text-xs font-semibold text-slate-900 border border-slate-300 rounded px-1.5 py-0.5 outline-none focus:ring-1 focus:ring-blue-500 max-w-[130px]"
                  value={selectedDoctorId}
                  onChange={(e) => setSelectedDoctorId(e.target.value)}
                  disabled={updatingDoctor}
                >
                  <option value="">Select Doctor</option>
                  {doctorList.map(doc => (
                    <option key={doc.id} value={doc.id}>Dr. {doc.firstName} {doc.lastName}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleSaveDoctor}
                  disabled={updatingDoctor}
                  className="p-1 bg-blue-600 text-white rounded hover:bg-blue-700 cursor-pointer"
                  title="Save"
                >
                  <Check size={11} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingDoctor(false)}
                  disabled={updatingDoctor}
                  className="p-1 bg-slate-200 text-slate-700 rounded hover:bg-slate-300 cursor-pointer"
                  title="Cancel"
                >
                  <X size={11} />
                </button>
              </div>
            )}
          </div>

          {/* Admitted Date */}
          <div>
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-0.5 flex items-center gap-1">
              <Calendar size={12} className="text-slate-400" /> Admitted On
            </div>
            <div className="text-sm font-bold text-slate-900">
              {formatDate(admission.admissionDate)}
            </div>
          </div>

          {/* Duration of Stay */}
          <div>
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-0.5 flex items-center gap-1">
              <Clock size={12} className="text-slate-400" /> Duration of Stay
            </div>
            <div className="text-sm font-bold text-teal-800">
              <span className="text-base font-black font-mono">{daysAdmitted}</span> Days Admitted
            </div>
          </div>
        </div>

        {/* Bottom: Chief Complaint / Reason for Admission Strip */}
        {(admission.chiefComplaint || admission.notes) && (
          <div className="bg-amber-50/80 border border-amber-200/80 rounded-lg px-4 py-2.5 flex items-center gap-2.5 text-xs">
            <AlertTriangle size={15} className="text-amber-600 shrink-0" />
            <span className="font-bold text-amber-950 uppercase tracking-wide shrink-0">
              Chief Complaint / Reason:
            </span>
            <span className="text-slate-800 font-semibold italic truncate">
              "{admission.chiefComplaint || admission.notes}"
            </span>
          </div>
        )}

        {/* Critical Allergies Alert Strip (if any) */}
        {admission.patient?.allergies?.length > 0 && (
          <div className="bg-rose-50/70 border border-rose-200/80 rounded-lg px-4 py-2.5 flex items-center justify-between flex-wrap gap-2 text-xs">
            <div className="flex items-center gap-2 font-bold text-rose-800 uppercase tracking-wide">
              <ShieldAlert size={15} className="text-rose-600" />
              <span>Critical Allergies:</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {admission.patient.allergies.map((allergy: PatientAllergy) => (
                <span
                  key={allergy.id}
                  className="px-2 py-0.5 bg-white text-rose-800 font-bold rounded border border-rose-200 text-xs shadow-2xs"
                >
                  {allergy.allergenName.toUpperCase()} {allergy.severity && `(${allergy.severity})`}
                </span>
              ))}
            </div>
          </div>
        )}

      </div>

      {/* ── Inpatient Stay Clinical Summary & Orders History (Date-by-Date & Doctor-by-Doctor) ── */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Section Header */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-teal-600 text-white rounded-md shadow-2xs">
                <FileSpreadsheet size={16} />
              </div>
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                Inpatient Stay Clinical Summary & Doctor Orders
              </h3>
              <span className="text-xs font-mono font-bold bg-teal-100 text-teal-800 px-2 py-0.5 rounded-full border border-teal-200">
                {stayDiags.length + stayDoctorNotes.length} Orders &amp; Visits Logged
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Date-by-date chronological record of Doctor Rounds and Diagnostic Lab Tests from IP Admission.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={fetchStayClinicalData}
              disabled={loadingStayData}
              className="p-1.5 text-slate-600 hover:text-slate-900 bg-white border border-slate-300 rounded hover:bg-slate-50 transition cursor-pointer flex items-center gap-1 text-xs font-medium"
              title="Refresh timeline from live charts"
            >
              <RefreshCw size={13} className={loadingStayData ? 'animate-spin text-teal-600' : ''} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const allEx = Object.values(expandedDates).every(Boolean);
                const next: Record<string, boolean> = {};
                allDatesSorted.forEach(([d]) => { next[d] = !allEx; });
                setExpandedDates(next);
              }}
              className="px-2.5 py-1 text-slate-700 bg-white border border-slate-300 rounded text-xs font-medium hover:bg-slate-50 transition cursor-pointer"
            >
              {Object.values(expandedDates).every(Boolean) ? 'Collapse All' : 'Expand All'}
            </button>
          </div>
        </div>

        {/* Filter Strip & Search */}
        <div className="p-3 bg-white border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          {/* Filter Tabs */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveTimelineTab('all')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                activeTimelineTab === 'all'
                  ? 'bg-teal-700 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Layers size={13} />
              <span>All Stay Orders</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                activeTimelineTab === 'all' ? 'bg-teal-900 text-white' : 'bg-slate-300 text-slate-800'
              }`}>
                {stayDiags.length + stayDoctorNotes.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTimelineTab('diags')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                activeTimelineTab === 'diags'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200'
              }`}
            >
              <Microscope size={13} />
              <span>Lab & Diagnostic Tests</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                activeTimelineTab === 'diags' ? 'bg-indigo-800 text-white' : 'bg-indigo-200 text-indigo-900'
              }`}>
                {stayDiags.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTimelineTab('notes')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                activeTimelineTab === 'notes'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200'
              }`}
            >
              <Stethoscope size={13} />
              <span>Doctor Visits &amp; Rounds</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                activeTimelineTab === 'notes' ? 'bg-amber-800 text-white' : 'bg-amber-200 text-amber-900'
              }`}>
                {stayDoctorNotes.length}
              </span>
            </button>
          </div>

          {/* Quick Search */}
          <div className="relative w-full sm:w-64">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search test, doctor..."
              value={timelineSearch}
              onChange={(e) => setTimelineSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded text-xs font-medium text-slate-900 focus:outline-none focus:border-teal-500 focus:bg-white transition"
            />
          </div>
        </div>

        {/* Timeline Content */}
        <div className="p-4 space-y-4">
          {loadingStayData ? (
            <div className="py-12 text-center text-slate-500 text-xs">
              <RefreshCw size={24} className="animate-spin text-teal-600 mx-auto mb-2" />
              <p className="font-semibold">Loading inpatient clinical stay timeline...</p>
            </div>
          ) : allDatesSorted.length === 0 ? (
            <div className="py-10 text-center border-2 border-dashed border-slate-200 rounded-lg p-6">
              <ClipboardList size={32} className="text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-bold text-slate-700">No round orders or prescriptions logged yet.</p>
              <p className="text-[11px] text-slate-400 mt-1 max-w-md mx-auto">
                Orders prescribed by doctors during Inpatient Rounds (RH/007) or Initial Medical Assessment (RH/006) will automatically organize here chronologically.
              </p>
            </div>
          ) : (
            allDatesSorted.map(([dateStr, dateBundle]) => {
              // Apply search filter
              const q = timelineSearch.toLowerCase().trim();
              const matchingMeds = dateBundle.meds.filter(m =>
                !q || m.name.toLowerCase().includes(q) || m.doctorName.toLowerCase().includes(q) || m.instructions.toLowerCase().includes(q)
              );
              const matchingDiags = dateBundle.diags.filter(d =>
                !q || d.name.toLowerCase().includes(q) || d.doctorName.toLowerCase().includes(q) || d.category.toLowerCase().includes(q)
              );
              const matchingNotes = dateBundle.notes.filter(n =>
                !q || n.doctorName.toLowerCase().includes(q) || (n.assessment || '').toLowerCase().includes(q) || (n.plan || '').toLowerCase().includes(q)
              );

              // Filter by tab
              const showDiags = (activeTimelineTab === 'all' || activeTimelineTab === 'diags') && matchingDiags.length > 0;
              const showNotes = (activeTimelineTab === 'all' || activeTimelineTab === 'notes') && matchingNotes.length > 0;

              if (!showDiags && !showNotes && q) return null;

              const isExpanded = expandedDates[dateStr] !== false;
              const dayNum = getDayNumber(dateBundle.timestamp, admission.admissionDate);
              const doctorListStr = Array.from(dateBundle.doctorNames).join(', ') || (admission.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim() : 'Attending Doctor');

              return (
                <div key={dateStr} className="border border-slate-200 rounded-lg overflow-hidden shadow-2xs">
                  {/* Date Header Strip */}
                  <div
                    onClick={() => setExpandedDates(prev => ({ ...prev, [dateStr]: !isExpanded }))}
                    className="px-4 py-2.5 bg-slate-100/80 hover:bg-slate-200/70 border-b border-slate-200 flex items-center justify-between cursor-pointer transition select-none flex-wrap gap-2"
                  >
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-teal-700 text-white rounded text-xs font-bold font-mono shadow-2xs">
                        <Calendar size={12} />
                        <span>{dateStr}</span>
                      </span>
                      <span className="px-2 py-0.5 bg-slate-200 text-slate-700 rounded text-[11px] font-bold">
                        Day {dayNum}
                      </span>
                      <span className="flex items-center gap-1 text-xs font-semibold text-slate-700">
                        <Stethoscope size={13} className="text-teal-700" />
                        <span>Attending / Prescribed By: <strong className="text-slate-900">{doctorListStr}</strong></span>
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {matchingDiags.length > 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedPreviewModal({
                              title: `Ordered Lab & Diagnostics (${matchingDiags.length})`,
                              dateStr,
                              dayNum,
                              type: 'diags',
                              doctorListStr,
                              items: matchingDiags
                            });
                          }}
                          className="px-2.5 py-1 bg-indigo-100 hover:bg-indigo-200 text-indigo-900 text-[11px] font-bold rounded-md border border-indigo-300 flex items-center gap-1.5 cursor-pointer transition-all hover:scale-105 active:scale-95 shadow-2xs group"
                          title="Click to view details of lab & diagnostic tests for this date"
                        >
                          <Microscope size={12} className="text-indigo-700 group-hover:rotate-12 transition-transform" />
                          <span>{matchingDiags.length} Tests</span>
                          <Eye size={11} className="text-indigo-600 opacity-70 group-hover:opacity-100" />
                        </button>
                      )}
                      {matchingNotes.length > 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedPreviewModal({
                              title: `Doctor Bedside Visits (${matchingNotes.length})`,
                              dateStr,
                              dayNum,
                              type: 'notes',
                              doctorListStr,
                              items: matchingNotes
                            });
                          }}
                          className="px-2.5 py-1 bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-bold rounded-md border border-amber-300 flex items-center gap-1.5 cursor-pointer transition-all hover:scale-105 active:scale-95 shadow-2xs group font-mono"
                          title="Click to view doctor round visit notes for this date"
                        >
                          <Stethoscope size={12} className="text-amber-800 group-hover:scale-110 transition-transform" />
                          <span>{matchingNotes.length} Visits</span>
                          <Eye size={11} className="text-amber-700 opacity-70 group-hover:opacity-100" />
                        </button>
                      )}
                      <div className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] text-slate-600 hover:text-slate-900 bg-white border border-slate-300 font-semibold shadow-2xs">
                        <span>{isExpanded ? 'Hide' : 'Show Details'}</span>
                        {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                      </div>
                    </div>
                  </div>

                  {/* Date Content Body */}
                  {isExpanded && (
                    <div className="p-3.5 space-y-4 bg-white">

                      {/* ── Sub-Section B: Diagnostic Investigations & Lab Tests ── */}
                      {showDiags && (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900 uppercase tracking-wider">
                              <Microscope size={14} className="text-indigo-600" />
                              <span>Diagnostic & Laboratory Tests Ordered on {dateStr} ({matchingDiags.length})</span>
                            </div>
                            <span className="text-[11px] text-slate-500 font-medium italic">
                              Syncs with RH/030 Diagnostics Log
                            </span>
                          </div>

                          <div className="border border-slate-200 rounded-lg overflow-x-auto">
                            <table className="w-full text-left text-xs border-collapse">
                              <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 text-[11px] uppercase tracking-wider">
                                <tr>
                                  <th className="py-2 px-3 w-8 text-center">#</th>
                                  <th className="py-2 px-3">Test / Investigation Name</th>
                                  <th className="py-2 px-3">Category / Department</th>
                                  <th className="py-2 px-3">Ordered By</th>
                                  <th className="py-2 px-3 text-center">Status</th>
                                  <th className="py-2 px-3">Findings / Results / Notes</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                                {matchingDiags.map((diag, idx) => (
                                  <tr key={`${diag.name}-${idx}`} className="hover:bg-indigo-50/30 transition-colors">
                                    <td className="py-2 px-3 text-center text-slate-400 font-mono text-[11px]">{idx + 1}</td>
                                    <td className="py-2 px-3 font-bold text-slate-900 flex items-center gap-1.5">
                                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 shrink-0" />
                                      <span>{diag.name}</span>
                                    </td>
                                    <td className="py-2 px-3">
                                      <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[11px] font-medium border border-slate-200">
                                        {diag.category}
                                      </span>
                                    </td>
                                    <td className="py-2 px-3 text-slate-700 font-semibold">{diag.doctorName}</td>
                                    <td className="py-2 px-3 text-center">
                                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                                        diag.status?.toUpperCase() === 'COMPLETED'
                                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                          : diag.status?.toUpperCase() === 'IN_PROGRESS' || diag.status?.toUpperCase() === 'SAMPLE_COLLECTED'
                                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                                          : 'bg-blue-50 text-blue-700 border-blue-200'
                                      }`}>
                                        {diag.status || 'ORDERED'}
                                      </span>
                                    </td>
                                    <td className="py-2 px-3 text-slate-700">
                                      {diag.result ? (() => {
                                        const parsed = parseDiagResult(diag.result);
                                        const summaryText = parsed?.impression || parsed?.findings || parsed?.summary || (typeof diag.result === 'string' && !parsed ? diag.result : '');
                                        return (
                                          <div className="flex items-center gap-2 flex-wrap">
                                            <button
                                              type="button"
                                              onClick={() => setSelectedReportDiag(diag)}
                                              className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 hover:text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-2.5 py-1 rounded cursor-pointer transition-colors"
                                            >
                                              <Eye size={12} /> View Report
                                            </button>
                                            {summaryText && (
                                              <span className="text-[11px] text-slate-600 truncate max-w-[220px]" title={summaryText}>
                                                {summaryText}
                                              </span>
                                            )}
                                          </div>
                                        );
                                      })() : (
                                        <span className="text-slate-400 italic text-[11px]">Awaiting Lab Processing</span>
                                      )}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {/* ── Sub-Section C: Doctor SOAP Notes ── */}
                      {showNotes && (
                        <div className="space-y-2 pt-2 border-t border-slate-100">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 uppercase tracking-wider">
                            <Stethoscope size={14} className="text-amber-700" />
                            <span>Doctor Bedside Visits &amp; Rounds on {dateStr} ({matchingNotes.length})</span>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {matchingNotes.map((note, idx) => (
                              <div key={`${note.id}-${idx}`} className="p-3 bg-amber-50/50 rounded-lg border border-amber-200/80 space-y-2 text-xs">
                                <div className="flex items-center justify-between border-b border-amber-200/60 pb-1.5">
                                  <span className="font-bold text-slate-900 flex items-center gap-1">
                                    <Stethoscope size={12} className="text-amber-700" />
                                    <span>{note.doctorName}</span>
                                    {note.specialization && (
                                      <span className="text-[10px] text-slate-500 font-normal">
                                        ({note.specialization})
                                      </span>
                                    )}
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    {note.visitTime && (
                                      <span className="font-black text-teal-900 bg-teal-100 border border-teal-200 px-1.5 py-0.2 rounded text-[10px]">
                                        {note.visitTime}
                                      </span>
                                    )}
                                    <span className="font-mono text-[10px] text-amber-800 font-bold bg-amber-100 px-1.5 py-0.2 rounded">
                                      Day {note.dayNumber} {note.isConsultantVisit ? 'Visit' : 'Round'}
                                    </span>
                                  </div>
                                </div>

                                {note.nurseStaffName && (
                                  <div className="text-[11px] text-slate-600 flex items-center justify-between bg-amber-100/40 px-2 py-1 rounded">
                                    <span>Staff Nurse: <strong>{note.nurseStaffName}</strong></span>
                                    {note.signature && <span className="text-[10px] text-teal-700 font-bold">Signed</span>}
                                  </div>
                                )}

                                {note.subjective && (
                                  <div>
                                    <span className="font-bold text-slate-600 uppercase text-[10px] block">Subjective Complaints:</span>
                                    <p className="text-slate-800 mt-0.5">{note.subjective}</p>
                                  </div>
                                )}

                                {note.vitals && (
                                  <div className="bg-white p-2 rounded border border-amber-200 text-[11px]">
                                    <span className="font-bold text-slate-600 uppercase text-[10px] block mb-1">Bedside Vitals:</span>
                                    <div className="flex items-center gap-3 flex-wrap font-mono">
                                      {note.vitals.bloodPressure && <span>BP: <strong>{note.vitals.bloodPressure}</strong></span>}
                                      {note.vitals.pulseRate && <span>Pulse: <strong>{note.vitals.pulseRate} bpm</strong></span>}
                                      {note.vitals.temperature && <span>Temp: <strong>{note.vitals.temperature}°F</strong></span>}
                                      {note.vitals.saturation && <span>SpO2: <strong>{note.vitals.saturation}%</strong></span>}
                                      {note.vitals.respiratoryRate && <span>RR: <strong>{note.vitals.respiratoryRate}/M</strong></span>}
                                    </div>
                                  </div>
                                )}

                                {note.assessment && (
                                  <div>
                                    <span className="font-bold text-slate-600 uppercase text-[10px] block">
                                      {note.isConsultantVisit ? 'Ward / Bedside Remarks:' : 'Clinical Assessment / Diagnosis:'}
                                    </span>
                                    <p className="text-slate-800 font-semibold mt-0.5">{note.assessment}</p>
                                  </div>
                                )}

                                {note.plan && (
                                  <div>
                                    <span className="font-bold text-slate-600 uppercase text-[10px] block">Orders / Plan Directives:</span>
                                    <p className="text-slate-700 mt-0.5">{note.plan}</p>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* ── Diagnostic Lab Report Modal ── */}
      {selectedReportDiag && typeof document !== 'undefined' && (() => {
        const parsed = parseDiagResult(selectedReportDiag.result);
        const patientName = admission?.patient ? `${admission.patient.firstName} ${admission.patient.lastName || ''}`.trim() : 'Patient';
        const paramsList = parsed?.parameters || (parsed ? Object.entries(parsed)
          .filter(([k, v]) => !['findings', 'impression', 'summary', 'attachmentUrl', 'completedDate', 'scanType', 'testName', 'patientName', 'bodyPart', 'text'].includes(k) && typeof v !== 'object')
          .map(([k, v]) => ({ name: k, value: String(v), unit: '', range: 'Normal Limits', status: 'NORMAL' })) : []);
        const impressionText = parsed?.impression || parsed?.summary || '';
        const findingsText = parsed?.findings || parsed?.notes || parsed?.text || (typeof selectedReportDiag.result === 'string' && !parsed ? selectedReportDiag.result : '');

        const handlePrintReport = () => {
          const html = generateLabReportPrintHtml({
            uhid: admission?.patient?.patientId || '—',
            patientName,
            age: admission?.patient?.age || '',
            gender: admission?.patient?.gender || '',
            refDoctor: selectedReportDiag.doctorName || 'Attending Doctor',
            reportNo: selectedReportDiag.id ? String(selectedReportDiag.id).slice(-4) : '1547',
            reportDate: selectedReportDiag.dateStr || 'Today',
            department: selectedReportDiag.category || 'Laboratory',
            testTitle: selectedReportDiag.name,
            specimen: 'BLOOD',
            parameters: paramsList,
            impression: impressionText,
            findings: findingsText
          });
          const win = window.open('', '_blank', 'width=900,height=750');
          if (!win) {
            toast.error('Please allow pop-ups to print the report');
            return;
          }
          win.document.open();
          win.document.write(html);
          win.document.close();
          setTimeout(() => { win.focus(); win.print(); }, 250);
        };

        return createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-2xs animate-in fade-in duration-150"
            onClick={() => setSelectedReportDiag(null)}
          >
            <div
              className="bg-white rounded-xl shadow-2xl border border-slate-300 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-4 overflow-y-auto space-y-4 flex-1">
                <LabReportSheet
                  uhid={admission?.patient?.patientId || '—'}
                  patientName={patientName}
                  age={admission?.patient?.age || ''}
                  gender={admission?.patient?.gender || ''}
                  refDoctor={selectedReportDiag.doctorName || 'Attending Doctor'}
                  reportNo={selectedReportDiag.id ? String(selectedReportDiag.id).slice(-4) : '1547'}
                  reportDate={selectedReportDiag.dateStr || 'Today'}
                  department={selectedReportDiag.category || 'Laboratory'}
                  testTitle={selectedReportDiag.name}
                  specimen="BLOOD"
                  status={selectedReportDiag.status}
                  parameters={paramsList}
                  impression={impressionText}
                  findings={findingsText}
                  onPrint={handlePrintReport}
                />
              </div>
              <div className="px-5 py-3 bg-slate-100 border-t border-slate-200 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedReportDiag(null)}
                  className="px-4 py-2 bg-slate-700 hover:bg-slate-800 text-white text-xs font-bold rounded-lg cursor-pointer transition-colors"
                >
                  Close Report
                </button>
              </div>
            </div>
          </div>,
          document.body
        );
      })()}

      {/* ── Quick-View Modal Dialog for Meds / Tests / Visits ── */}
      {selectedPreviewModal && (
        <div 
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setSelectedPreviewModal(null)}
        >
          <div 
            className="max-w-2xl w-full bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className={`p-4 border-b flex items-center justify-between ${
              selectedPreviewModal.type === 'meds' 
                ? 'bg-blue-50/80 border-blue-100' 
                : selectedPreviewModal.type === 'diags'
                  ? 'bg-indigo-50/80 border-indigo-100'
                  : 'bg-amber-50/80 border-amber-100'
            }`}>
              <div className="flex items-center gap-2.5">
                <div className={`p-2 rounded-xl text-white ${
                  selectedPreviewModal.type === 'meds' 
                    ? 'bg-blue-600' 
                    : selectedPreviewModal.type === 'diags'
                      ? 'bg-indigo-600'
                      : 'bg-amber-600'
                }`}>
                  {selectedPreviewModal.type === 'meds' && <Pill size={18} />}
                  {selectedPreviewModal.type === 'diags' && <Microscope size={18} />}
                  {selectedPreviewModal.type === 'notes' && <Stethoscope size={18} />}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{selectedPreviewModal.title}</h3>
                    <span className="px-2 py-0.5 bg-white border border-slate-200 rounded-full text-[11px] font-bold text-slate-700 shadow-2xs">
                      {selectedPreviewModal.dateStr} (Day {selectedPreviewModal.dayNum})
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5 flex items-center gap-1 font-medium">
                    <Stethoscope size={11} className="text-teal-700" />
                    <span>Doctor: <strong className="text-slate-800">{selectedPreviewModal.doctorListStr}</strong></span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedPreviewModal(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white/80 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-4 overflow-y-auto flex-1 space-y-3">
              {selectedPreviewModal.type === 'meds' && (
                <div className="border border-blue-100 rounded-xl overflow-hidden shadow-2xs">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-blue-50/80 text-blue-900 border-b border-blue-100 font-bold">
                        <th className="py-2.5 px-3 w-8 text-center">#</th>
                        <th className="py-2.5 px-3">Medicine Name</th>
                        <th className="py-2.5 px-3">Dose & Route</th>
                        <th className="py-2.5 px-3">Frequency</th>
                        <th className="py-2.5 px-3">Duration</th>
                        <th className="py-2.5 px-3">Instructions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-blue-50 bg-white">
                      {selectedPreviewModal.items.map((med: any, idx: number) => (
                        <tr key={idx} className="hover:bg-blue-50/40 transition-colors">
                          <td className="py-2.5 px-3 text-center text-slate-400 font-semibold">{idx + 1}</td>
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                              <Pill size={12} className="text-blue-600 shrink-0" />
                              <span>{med.name}</span>
                            </div>
                            <span className="text-[10px] text-slate-400">Prescribed by {med.doctorName || selectedPreviewModal.doctorListStr}</span>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="px-1.5 py-0.5 bg-blue-100 text-blue-800 rounded font-semibold text-[11px]">{med.dosage || 'Standard'}</span>
                              <span className="px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded font-medium text-[10px]">{med.route || 'Oral'}</span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-blue-900">{med.frequency || '1-0-1'}</td>
                          <td className="py-2.5 px-3 text-slate-600">{med.duration || 'As directed'}</td>
                          <td className="py-2.5 px-3">
                            <span className="text-slate-700 italic bg-amber-50 text-amber-900 px-2 py-0.5 rounded border border-amber-200/60 font-medium text-[11px]">
                              {med.instructions || 'After Food'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {selectedPreviewModal.type === 'diags' && (
                <div className="border border-indigo-100 rounded-xl overflow-hidden shadow-2xs">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-indigo-50/80 text-indigo-900 border-b border-indigo-100 font-bold">
                        <th className="py-2.5 px-3 w-8 text-center">#</th>
                        <th className="py-2.5 px-3">Investigation / Test Name</th>
                        <th className="py-2.5 px-3">Department</th>
                        <th className="py-2.5 px-3">Ordered By</th>
                        <th className="py-2.5 px-3">Status / Result</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-indigo-50 bg-white">
                      {selectedPreviewModal.items.map((diag: any, idx: number) => (
                        <tr key={idx} className="hover:bg-indigo-50/40 transition-colors">
                          <td className="py-2.5 px-3 text-center text-slate-400 font-semibold">{idx + 1}</td>
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                              <Microscope size={12} className="text-indigo-600 shrink-0" />
                              <span>{diag.name}</span>
                            </div>
                            <span className="text-[10px] text-slate-400">Order Source: {diag.source || 'NABH Round'}</span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 bg-indigo-50 text-indigo-800 rounded-md border border-indigo-200/60 font-semibold text-[11px]">
                              {diag.category || 'Laboratory'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-medium text-slate-700">
                            {diag.doctorName || selectedPreviewModal.doctorListStr}
                          </td>
                          <td className="py-2.5 px-3">
                            {diag.result ? (
                              <div className="text-[11px]">
                                <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold mr-1">REPORT READY</span>
                                <span className="font-mono text-slate-700">{diag.result}</span>
                              </div>
                            ) : (
                              <span className="px-2 py-0.5 bg-blue-100 text-blue-800 rounded font-bold text-[10px] uppercase">
                                {diag.status || 'ORDERED'}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {selectedPreviewModal.type === 'notes' && (
                <div className="space-y-3">
                  {selectedPreviewModal.items.map((note: any, idx: number) => (
                    <div key={idx} className="p-3.5 bg-amber-50/40 border border-amber-200 rounded-xl space-y-2.5">
                      <div className="flex items-center justify-between pb-2 border-b border-amber-200/60">
                        <div className="flex items-center gap-2">
                          <Stethoscope size={14} className="text-amber-800" />
                          <span className="font-bold text-xs text-slate-900">{note.doctorName || 'Attending Physician'}</span>
                          {note.specialization && (
                            <span className="px-2 py-0.5 bg-white text-slate-700 rounded text-[10px] border border-amber-200 font-medium">
                              {note.specialization}
                            </span>
                          )}
                        </div>
                        {note.visitTime && (
                          <span className="flex items-center gap-1 text-[11px] text-slate-600 font-mono">
                            <Clock size={11} className="text-slate-400" />
                            <span>{note.visitTime}</span>
                          </span>
                        )}
                      </div>

                      {note.subjective && (
                        <div>
                          <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Subjective Complaints:</span>
                          <p className="text-xs text-slate-800 font-medium mt-0.5">{note.subjective}</p>
                        </div>
                      )}

                      {note.assessment && (
                        <div>
                          <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Clinical Assessment:</span>
                          <p className="text-xs text-slate-800 font-medium mt-0.5">{note.assessment}</p>
                        </div>
                      )}

                      {note.plan && (
                        <div>
                          <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Treatment Directives / Orders:</span>
                          <p className="text-xs text-teal-900 bg-teal-50 p-2 rounded border border-teal-100 font-medium mt-0.5">{note.plan}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setExpandedDates(prev => ({ ...prev, [selectedPreviewModal.dateStr]: true }));
                  setSelectedPreviewModal(null);
                }}
                className="px-3 py-1.5 text-xs font-bold text-teal-700 hover:text-teal-900 hover:bg-teal-50 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Layers size={13} />
                <span>Expand Full Timeline Details For {selectedPreviewModal.dateStr}</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedPreviewModal(null)}
                className="px-4 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

function VitalCard({ icon, label, value, unit, color }: { icon: React.ReactNode; label: string; value: string; unit: string; color: string }) {
  const colorMap: Record<string, string> = {
    rose: 'bg-rose-50 text-rose-600 border-rose-100',
    blue: 'bg-blue-50 text-blue-600 border-blue-100',
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    amber: 'bg-amber-50 text-amber-600 border-amber-100'
  };

  return (
    <div className={`p-5 rounded-2xl border ${colorMap[color]} shadow-sm group hover:scale-[1.02] transition-all duration-300`}>
      <div className="flex items-center gap-2 mb-3 opacity-80">
        {icon}
        <span className="text-[10px] font-black uppercase tracking-tighter">{label}</span>
      </div>
      <div className="flex items-baseline gap-1">
        <span className="text-2xl font-black tracking-tight">{value}</span>
        <span className="text-[10px] font-bold opacity-60 uppercase">{unit}</span>
      </div>
    </div>
  );
}
