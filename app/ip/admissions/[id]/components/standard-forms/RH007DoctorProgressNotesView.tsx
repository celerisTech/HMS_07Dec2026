import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Calendar, Activity, Stethoscope, CheckCircle, CheckCircle2,
  Trash2, Zap, Copy, ChevronDown, ChevronRight, Lock,
  Pill, RefreshCw, ArrowUpDown, Loader2, Plus, ClipboardList, Sparkles, AlertTriangle,
  Clock, Pencil, Check
} from 'lucide-react';
import { toast } from 'sonner';
import { formatDate } from '@/lib/utils/format';
import { resolvePatientClinicalContext, normalizeDateToDDMMYYYY } from '@/lib/clinical/patient-clinical-context';

export interface RH007DoctorProgressNotesViewProps {
  data: Record<string, unknown>;
  updateField: (key: string, value: any) => void;
  admission: any;
  doctors?: any[];
  completedBy: string;
  liveAdmissionMeds: any[];
  liveAdmissionDiags: any[];
  savedFormsMap: Record<string, any>;
  onOpenInvestigation?: () => void;
  onOpenPrescription?: () => void;
  onOpenStopMedModal?: (medIndex: number, medName: string, source: 'RH007' | 'RH012') => void;
  onResumeMedication?: (medName: string) => void;
  onDeleteMedication?: (medName: string) => void;
  onDeleteInvestigation?: (
    testName: string,
    itemIds?: string[],
    options?: { rowIdx?: number; roundDate?: string; removeAllOccurrences?: boolean }
  ) => Promise<boolean> | void;
}

export default function RH007DoctorProgressNotesView({
  data,
  updateField,
  admission,
  doctors = [],
  completedBy,
  liveAdmissionMeds,
  liveAdmissionDiags,
  savedFormsMap,
  onOpenInvestigation,
  onOpenPrescription,
  onOpenStopMedModal,
  onResumeMedication,
  onDeleteInvestigation
}: RH007DoctorProgressNotesViewProps) {
  // ── Hospital Stay & Admission Dates (Standard Excel DD/MM/YYYY) ──
  const admissionDateStr = formatDate(admission?.admissionDate || admission?.createdAt || '04/11/2026');
  const todayDateStr = formatDate(new Date());

  const getSystemTime = () => {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  };

  const to24Hour = (timeStr: any) => {
    if (!timeStr || typeof timeStr !== 'string') return getSystemTime();
    const trimmed = timeStr.trim();
    if (/^\d{2}:\d{2}$/.test(trimmed)) return trimmed;
    const match = trimmed.match(/(\d{1,2}):(\d{2})(?:\s*([APap][Mm]))?/);
    if (match) {
      let h = parseInt(match[1], 10);
      const m = match[2];
      const ampm = match[3]?.toUpperCase();
      if (ampm === 'PM' && h < 12) h += 12;
      if (ampm === 'AM' && h === 12) h = 0;
      return `${String(h).padStart(2, '0')}:${m}`;
    }
    return getSystemTime();
  };

  const format12Hour = (time24: string) => {
    if (!time24) return '';
    const [h, m] = time24.split(':');
    if (h === undefined || m === undefined) return time24;
    const hour = parseInt(h, 10);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const hour12 = hour % 12 || 12;
    return `${hour12}:${m} ${ampm}`;
  };

  const toISODate = (dStr: string) => {
    if (!dStr) return '';
    const parts = dStr.split('/');
    if (parts.length === 3) {
      const day = parts[0].padStart(2, '0');
      const month = parts[1].padStart(2, '0');
      const year = parts[2];
      return `${year}-${month}-${day}`;
    }
    return dStr;
  };

  const toDisplayDate = (isoStr: string) => {
    if (!isoStr) return '';
    const parts = isoStr.split('-');
    if (parts.length === 3) {
      const year = parts[0];
      const month = parts[1];
      const day = parts[2];
      return `${day}/${month}/${year}`;
    }
    return isoStr;
  };

  const formatPainScore = (val: any) => {
    if (val === null || val === undefined || val === '' || val === 'null' || val === 'undefined') return '0/10';
    return `${val}/10`;
  };

  // ── Live Bedside Observations & Vitals Resolver ──
  const [liveObservations, setLiveObservations] = useState<unknown[]>(() => {
    if (Array.isArray(admission?.observations) && admission.observations.length > 0) {
      return admission.observations;
    }
    if (Array.isArray(admission?.dailyObservations) && admission.dailyObservations.length > 0) {
      return admission.dailyObservations;
    }
    return [];
  });

  // Keep liveObservations synced with admission.observations from parent
  useEffect(() => {
    if (Array.isArray(admission?.observations) && admission.observations.length > 0) {
      setLiveObservations(admission.observations);
    }
  }, [admission?.observations]);

  useEffect(() => {
    if (!admission?.id) return;
    let isCancelled = false;
    const fetchObservations = async () => {
      try {
        const res = await fetch(`/api/ip/admissions/${admission.id}/observations`);
        if (res.ok) {
          const json = await res.json();
          const list = Array.isArray(json) ? json : (Array.isArray(json?.data) ? json.data : []);
          if (!isCancelled) {
            setLiveObservations(list);
          }
        }
      } catch (err) {
        console.warn('Failed to fetch live observations for RH007', err);
      }
    };
    fetchObservations();

    const handleRefresh = () => {
      fetchObservations();
    };

    window.addEventListener('ip-observations-updated', handleRefresh);
    window.addEventListener('standard-forms-updated', handleRefresh);

    return () => {
      isCancelled = true;
      window.removeEventListener('ip-observations-updated', handleRefresh);
      window.removeEventListener('standard-forms-updated', handleRefresh);
    };
  }, [admission?.id]);

  // ── Live Consultant Visits Resolver (Syncs from Consultant Visiting Card / Rounds) ──
  const [consultantVisits, setConsultantVisits] = useState<any[]>([]);
  useEffect(() => {
    if (!admission?.id) return;
    let isCancelled = false;
    const fetchConsultantVisits = async () => {
      try {
        const res = await fetch(`/api/ip/consultant-visits?admissionId=${admission.id}`);
        if (res.ok) {
          const json = await res.json();
          const list = Array.isArray(json?.rawVisits) ? json.rawVisits : [];
          if (!isCancelled) {
            setConsultantVisits(list);
          }
        }
      } catch (err) {
        console.warn('Failed to fetch consultant visits for RH007', err);
      }
    };
    fetchConsultantVisits();

    const handleRefreshVisits = () => {
      fetchConsultantVisits();
    };
    window.addEventListener('consultant-visits-updated', handleRefreshVisits);
    window.addEventListener('ip-consultant-visits-updated', handleRefreshVisits);
    window.addEventListener('standard-forms-updated', handleRefreshVisits);
    return () => {
      isCancelled = true;
      window.removeEventListener('consultant-visits-updated', handleRefreshVisits);
      window.removeEventListener('ip-consultant-visits-updated', handleRefreshVisits);
      window.removeEventListener('standard-forms-updated', handleRefreshVisits);
    };
  }, [admission?.id]);

  const visitsByDate = useMemo(() => {
    const map: Record<string, any[]> = {};
    (consultantVisits || []).forEach((v: any) => {
      const dateDisplay = v.visitDate ? toDisplayDate(String(v.visitDate).split('T')[0]) : '';
      if (!dateDisplay) return;
      if (!map[dateDisplay]) map[dateDisplay] = [];
      map[dateDisplay].push(v);
    });
    return map;
  }, [consultantVisits]);

  // Helper for sorting DD/MM/YYYY dates descending (newest first)
  function parseDateStrToTimestamp(dStr: string) {
    if (!dStr) return 0;
    const parts = dStr.split('/');
    if (parts.length === 3) {
      const day = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const year = parseInt(parts[2], 10);
      return new Date(year, month, day).getTime();
    }
    return new Date(dStr).getTime() || 0;
  }

  const clinicalContext = useMemo(() => {
    return resolvePatientClinicalContext(admission, liveObservations as any, savedFormsMap);
  }, [admission, liveObservations, savedFormsMap]);

  // Helper to normalize drug name for cross-form matching
  const normalizeDrugKey = (n: string) => {
    return (n || '')
      .toLowerCase()
      .replace(/\(.*?\)/g, '')
      .replace(/[^a-z0-9]/g, '')
      .trim();
  };

  // ── Global Stopped / Discontinued Medications Map (Synchronized Across MAR RH/012, Doctor Notes RH/007, RH/006, DB) ──
  const stoppedMedsMap = useMemo(() => {
    const map = new Map<string, any>();

    const checkAndAdd = (m: any) => {
      if (!m) return;
      const isStopped = m.status === 'STOPPED' || !!m.stoppedReason || m.isDiscontinued === true;
      if (isStopped) {
        const k = normalizeDrugKey(m.name || m.medicineName || '');
        if (k && !map.has(k)) {
          const isDocStop = m.stopType === 'DOCTOR_STOP' || (m.stoppedReason && !m.stoppedReason.toLowerCase().includes('reaction') && !m.stoppedReason.toLowerCase().includes('allergic') && !m.stoppedReason.toLowerCase().includes('intolerance'));
          map.set(k, {
            name: m.name || m.medicineName || 'Medication',
            stopType: m.stopType || (isDocStop ? 'DOCTOR_STOP' : 'ADVERSE_REACTION'),
            stoppedDate: m.stoppedDate || m.dateStr || 'Recorded',
            stoppedReason: m.stoppedReason || (isDocStop ? 'Fever subsided / Course completed' : 'Adverse reaction / Discontinued'),
            stoppedBy: m.stoppedBy || '',
            replacementDrug: m.replacementDrug || ''
          });
        }
      }
    };

    // 1. From RH/012 (Drug Chart MAR)
    const marMeds = savedFormsMap?.['RH/012']?.parsedData?.medications;
    if (Array.isArray(marMeds)) marMeds.forEach(checkAndAdd);

    // 2. From RH/007 saved prescriptions
    const r7Meds = savedFormsMap?.['RH/007']?.parsedData?.prescriptions;
    if (Array.isArray(r7Meds)) r7Meds.forEach(checkAndAdd);

    // 3. From RH/006 saved prescriptions
    const r6Meds = savedFormsMap?.['RH/006']?.parsedData?.prescriptions;
    if (Array.isArray(r6Meds)) r6Meds.forEach(checkAndAdd);

    // 4. From liveAdmissionMeds
    if (Array.isArray(liveAdmissionMeds)) liveAdmissionMeds.forEach(checkAndAdd);

    // 5. From data.prescriptions (current form state)
    if (Array.isArray(data?.prescriptions)) data.prescriptions.forEach(checkAndAdd);

    // 6. From dailyRounds
    const rounds = { ...(savedFormsMap?.['RH/007']?.parsedData?.dailyRounds || {}), ...(data?.dailyRounds || {}) };
    Object.values(rounds).forEach((r: any) => {
      if (Array.isArray(r?.prescriptions)) r.prescriptions.forEach(checkAndAdd);
    });

    return map;
  }, [savedFormsMap, liveAdmissionMeds, data?.prescriptions, data?.dailyRounds]);

  const allStoppedMeds = useMemo(() => {
    return Array.from(stoppedMedsMap.values());
  }, [stoppedMedsMap]);

  // ── Robust Collection: ALL Historical Medications from Live DB + Saved Forms + Daily Rounds ──
  const allHistoricalMeds: any[] = useMemo(() => {
    const list: any[] = [];
    const seenMedKeys = new Set<string>();

    const todayTsLimit = parseDateStrToTimestamp(todayDateStr);
    const pushMedItem = (m: any, dStr: string, defaultDoc: string) => {
      const name = (m.name || m.medicineName || '').trim();
      if (!name) return;
      const dTs = parseDateStrToTimestamp(dStr);
      if (todayTsLimit && dTs > todayTsLimit) return;
      const key = `${name.toLowerCase()}_${dStr}`;
      if (seenMedKeys.has(key)) return;
      seenMedKeys.add(key);

      const normKey = normalizeDrugKey(name);
      const stoppedInfo = stoppedMedsMap.get(normKey);
      const isStopped = m.status === 'STOPPED' || !!m.stoppedReason || m.isDiscontinued === true || !!stoppedInfo;

      list.push({
        id: m.id,
        name,
        dosage: m.dose || m.dosage || '1 Tab',
        route: m.route || 'Oral',
        frequency: m.interval || m.frequency || '1-0-0',
        duration: m.duration ? (String(m.duration).includes('d') || String(m.duration).includes('x') ? m.duration : `${m.duration}d`) : '1d',
        instructions: (m.notes || m.instructions || '').replace(/\[PHARMA_DEDUCT:[^\]]+\]/g, '').trim() || '—',
        prescribedBy: m.prescribedBy || defaultDoc,
        dateStr: dStr,
        status: isStopped ? 'STOPPED' : (m.status || 'ACTIVE'),
        stoppedDate: isStopped ? (m.stoppedDate || stoppedInfo?.stoppedDate || 'Recorded') : undefined,
        stoppedReason: isStopped ? (m.stoppedReason || stoppedInfo?.stoppedReason || 'Adverse reaction / Discontinued') : undefined,
        stoppedBy: isStopped ? (m.stoppedBy || stoppedInfo?.stoppedBy) : undefined,
        replacementDrug: isStopped ? (m.replacementDrug || stoppedInfo?.replacementDrug) : undefined
      });
    };

    // 1. Daily Rounds Prescriptions (from local data.dailyRounds and saved RH/007 DB dailyRounds)
    const combinedDailyRounds: Record<string, any> = {
      ...(savedFormsMap['RH/007']?.parsedData?.dailyRounds || {}),
      ...(data?.dailyRounds || {})
    };

    Object.entries(combinedDailyRounds).forEach(([rDate, rData]: [string, any]) => {
      const docName = rData?.doctorName || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor');
      if (Array.isArray(rData?.prescriptions)) {
        rData.prescriptions.forEach((m: any) => {
          const dStr = m.dateStr || m.startDate || rDate;
          pushMedItem(m, dStr, docName);
        });
      }
    });

    // 2. Active data.prescriptions for today
    if (Array.isArray(data?.prescriptions)) {
      const docName = completedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor');
      data.prescriptions.forEach((m: any) => {
        const dStr = m.dateStr || m.startDate || todayDateStr;
        pushMedItem(m, dStr, docName);
      });
    }

    // 3. Live Admission Medications from DB
    if (Array.isArray(liveAdmissionMeds)) {
      const docName = admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor';
      liveAdmissionMeds.forEach((m: any) => {
        let dStr = admissionDateStr;
        if (m.startDate || m.createdAt) {
          dStr = formatDate(m.startDate || m.createdAt);
        }
        pushMedItem(m, dStr, docName);
      });
    }

    // 4. RH/006 Initial Assessment Prescriptions
    const r6Meds = savedFormsMap['RH/006']?.parsedData?.prescriptions;
    if (Array.isArray(r6Meds)) {
      const docName = admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor';
      r6Meds.forEach((m: any) => {
        const dStr = m.dateStr || m.startDate || admissionDateStr;
        pushMedItem(m, dStr, docName);
      });
    }

    // 5. RH/007 Saved Prescriptions
    const r7Meds = savedFormsMap['RH/007']?.parsedData?.prescriptions;
    if (Array.isArray(r7Meds)) {
      const r7Date = savedFormsMap['RH/007']?.parsedData?.roundDate || (savedFormsMap['RH/007']?.updatedAt ? formatDate(savedFormsMap['RH/007'].updatedAt) : admissionDateStr);
      const docName = admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor';
      r7Meds.forEach((m: any) => {
        const dStr = m.dateStr || m.startDate || r7Date;
        pushMedItem(m, dStr, docName);
      });
    }

    // 6. Forward-populate active medications across every day between admissionDateStr and todayDateStr
    // so missed days (when doctor did not open Daily Progress) still show active ongoing medications
    const admTs = parseDateStrToTimestamp(admissionDateStr);
    const todayTs = parseDateStrToTimestamp(todayDateStr);
    if (admTs && todayTs && admTs <= todayTs && list.length > 0) {
      const calendarDays: string[] = [];
      const admParts = admissionDateStr.split('/');
      const endParts = todayDateStr.split('/');
      if (admParts.length === 3 && endParts.length === 3) {
        const cur = new Date(parseInt(admParts[2], 10), parseInt(admParts[1], 10) - 1, parseInt(admParts[0], 10));
        const end = new Date(parseInt(endParts[2], 10), parseInt(endParts[1], 10) - 1, parseInt(endParts[0], 10));
        let guard = 0;
        while (cur <= end && guard < 120) {
          calendarDays.push(formatDate(cur));
          cur.setDate(cur.getDate() + 1);
          guard++;
        }
      }

      const byDateMap = new Map<string, any[]>();
      list.forEach(item => {
        if (!byDateMap.has(item.dateStr)) byDateMap.set(item.dateStr, []);
        byDateMap.get(item.dateStr)!.push(item);
      });

      const activeCarry = new Map<string, any>();
      calendarDays.forEach(dStr => {
        const dayExplicit = byDateMap.get(dStr) || [];
        // Carry forward active meds from previous days if not already on this date
        activeCarry.forEach((carryMed, drugKey) => {
          const alreadyOnDay = dayExplicit.some(m => normalizeDrugKey(m.name) === drugKey);
          if (!alreadyOnDay) {
            pushMedItem({ ...carryMed, dose: carryMed.dosage, notes: carryMed.instructions }, dStr, carryMed.prescribedBy);
          }
        });
        // Update activeCarry with today's explicit orders
        dayExplicit.forEach(m => {
          const k = normalizeDrugKey(m.name);
          if (!k) return;
          if (m.status === 'STOPPED') {
            activeCarry.delete(k);
          } else {
            activeCarry.set(k, m);
          }
        });
      });
    }

    return list;
  }, [liveAdmissionMeds, savedFormsMap, data?.dailyRounds, data?.prescriptions, completedBy, admission, admissionDateStr, todayDateStr, stoppedMedsMap]);

  // ── Robust Collection: ALL Historical Investigations from Live DB + Saved Forms + Daily Rounds ──
  const allHistoricalDiags: any[] = useMemo(() => {
    const list: any[] = [];
    const seenDiagKeys = new Set<string>();

    const combinedDailyRounds: Record<string, any> = {
      ...(savedFormsMap['RH/007']?.parsedData?.dailyRounds || {}),
      ...(data?.dailyRounds || {})
    };

    // 1. Daily Rounds Investigations
    Object.entries(combinedDailyRounds).forEach(([rDate, rData]: [string, any]) => {
      if (Array.isArray(rData?.investigations)) {
        rData.investigations.forEach((t: any) => {
          const name = (typeof t === 'string' ? t : (t.name || t.testName || t.service?.name || 'Diagnostic Test')).trim();
          const dStr = (typeof t === 'object' && (t.dateStr || t.date)) || rDate;
          const key = `${name.toLowerCase()}_${dStr}`;
          if (name && !seenDiagKeys.has(key)) {
            seenDiagKeys.add(key);
            list.push({
              id: typeof t === 'object' ? t.id : undefined,
              name,
              category: typeof t === 'object' ? (t.category || t.department || 'Laboratory') : 'Laboratory',
              urgency: typeof t === 'object' ? (t.urgency || 'Routine') : 'Routine',
              dateStr: dStr
            });
          }
        });
      }
    });

    // 2. Active data.investigations for today
    if (Array.isArray(data?.investigations)) {
      data.investigations.forEach((t: any) => {
        const name = (typeof t === 'string' ? t : (t.name || t.testName || t.service?.name || 'Diagnostic Test')).trim();
        const dStr = (typeof t === 'object' && (t.dateStr || t.date)) || todayDateStr;
        const key = `${name.toLowerCase()}_${dStr}`;
        if (name && !seenDiagKeys.has(key)) {
          seenDiagKeys.add(key);
          list.push({
            id: typeof t === 'object' ? t.id : undefined,
            name,
            category: typeof t === 'object' ? (t.category || t.department || 'Laboratory') : 'Laboratory',
            urgency: typeof t === 'object' ? (t.urgency || 'Routine') : 'Routine',
            dateStr: dStr
          });
        }
      });
    }

    // 3. Live Admission Investigations
    if (Array.isArray(liveAdmissionDiags)) {
      liveAdmissionDiags.forEach((t: any) => {
        const name = (typeof t === 'string' ? t : (t.name || t.testName || t.service?.name || 'Diagnostic Test')).trim();
        let dStr = admissionDateStr;
        if (t.createdAt) {
          dStr = formatDate(t.createdAt);
        }
        const key = `${name.toLowerCase()}_${dStr}`;
        if (name && !seenDiagKeys.has(key)) {
          seenDiagKeys.add(key);
          list.push({
            id: t.id,
            name,
            category: typeof t === 'object' ? (t.category || t.department || 'Laboratory') : 'Laboratory',
            urgency: t.urgency || 'Routine',
            dateStr: dStr
          });
        }
      });
    }

    // 4. RH/006 Investigations
    const r6Diags = savedFormsMap['RH/006']?.parsedData?.investigations;
    if (Array.isArray(r6Diags)) {
      r6Diags.forEach((t: any) => {
        const name = (typeof t === 'string' ? t : (t.name || t.testName || t.service?.name || 'Diagnostic Test')).trim();
        const dStr = (typeof t === 'object' && (t.dateStr || t.date)) || admissionDateStr;
        const key = `${name.toLowerCase()}_${dStr}`;
        if (name && !seenDiagKeys.has(key)) {
          seenDiagKeys.add(key);
          list.push({
            id: typeof t === 'object' ? t.id : undefined,
            name,
            category: typeof t === 'object' ? (t.category || t.department || 'Laboratory') : 'Laboratory',
            urgency: 'Routine',
            dateStr: dStr
          });
        }
      });
    }

    // 5. RH/007 Saved Investigations
    const r7Diags = savedFormsMap['RH/007']?.parsedData?.investigations;
    if (Array.isArray(r7Diags)) {
      const r7Date = savedFormsMap['RH/007']?.parsedData?.roundDate || (savedFormsMap['RH/007']?.updatedAt ? formatDate(savedFormsMap['RH/007'].updatedAt) : admissionDateStr);
      r7Diags.forEach((t: any) => {
        const name = (typeof t === 'string' ? t : (t.name || t.testName || t.service?.name || 'Diagnostic Test')).trim();
        const dStr = (typeof t === 'object' && (t.dateStr || t.date)) || r7Date;
        const key = `${name.toLowerCase()}_${dStr}`;
        if (name && !seenDiagKeys.has(key)) {
          seenDiagKeys.add(key);
          list.push({
            id: typeof t === 'object' ? t.id : undefined,
            name,
            category: typeof t === 'object' ? (t.category || t.department || 'Laboratory') : 'Laboratory',
            urgency: 'Routine',
            dateStr: dStr
          });
        }
      });
    }

    return list;
  }, [liveAdmissionDiags, savedFormsMap, data?.dailyRounds, data?.investigations, admissionDateStr, todayDateStr]);

  // Helper to compute Day number: e.g. Day 1, Day 2, Day 8, Day 9
  const computeDayNumber = (dStr: string) => {
    const ts = parseDateStrToTimestamp(dStr);
    const admTs = parseDateStrToTimestamp(admissionDateStr);
    if (!ts || !admTs) return 1;
    const diffDays = Math.floor((ts - admTs) / (1000 * 60 * 60 * 24)) + 1;
    return Math.max(1, diffDays);
  };

  // ── Multi-Day Doctor Rounds Data Store ──
  const dailyRounds: Record<string, any> = useMemo(() => {
    const rounds: Record<string, any> = {
      ...(savedFormsMap['RH/007']?.parsedData?.dailyRounds || {}),
      ...(data.dailyRounds || {})
    };

    // Migrate any legacy root SOAP notes into its saved date (e.g. 11/11/2026)
    const rootSavedDate: string = String(data.roundDate || (savedFormsMap['RH/007']?.updatedAt ? formatDate(savedFormsMap['RH/007'].updatedAt) : '11/11/2026'));
    if (!rounds[rootSavedDate] && (data.subjectiveComplaints || data.assessment || data.objectiveFindings || data.treatmentPlan)) {
      rounds[rootSavedDate] = {
        dateStr: rootSavedDate,
        roundTime: (data as any)?.roundTime || (savedFormsMap['RH/007']?.updatedAt ? new Date(savedFormsMap['RH/007'].updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : undefined),
        dayNumber: computeDayNumber(rootSavedDate),
        doctorName: data.completedBy || completedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor'),
        subjectiveComplaints: data.subjectiveComplaints || '',
        objectiveFindings: data.objectiveFindings || '',
        assessment: data.assessment || '',
        treatmentPlan: data.treatmentPlan || data.orders || '',
        orders: data.orders || data.treatmentPlan || '',
        prescriptions: Array.isArray(data.prescriptions) && rootSavedDate !== todayDateStr ? data.prescriptions : [],
        investigations: Array.isArray(data.investigations) && rootSavedDate !== todayDateStr ? data.investigations : [],
        isSaved: true
      };
    }

    return rounds;
  }, [data.dailyRounds, data.roundDate, data.subjectiveComplaints, data.assessment, data.objectiveFindings, data.treatmentPlan, data.prescriptions, data.investigations, admissionDateStr, completedBy, admission, savedFormsMap]);

  // Selected Round Date (Defaults to Today's Date)
  const [selectedRoundDate, setSelectedRoundDate] = useState<string>(todayDateStr);

  useEffect(() => {
    if (data.activeRoundDate !== selectedRoundDate) {
      updateField('activeRoundDate', selectedRoundDate);
    }
  }, [selectedRoundDate]);

  // Group medications by date
  const medsGroupedByDate = useMemo(() => {
    const map: Record<string, any[]> = {};
    allHistoricalMeds.forEach(m => {
      const d = m.dateStr || 'Undated';
      if (!map[d]) map[d] = [];
      map[d].push(m);
    });
    return map;
  }, [allHistoricalMeds]);

  const sortedMedDates = useMemo(() => {
    return Object.keys(medsGroupedByDate).sort((a, b) => parseDateStrToTimestamp(b) - parseDateStrToTimestamp(a));
  }, [medsGroupedByDate]);

  // ── Auto-populate Yesterday's / Latest Previous Round Medications into Today's Round ──
  const autoPopulatedRef = useRef<boolean>(false);

  useEffect(() => {
    autoPopulatedRef.current = false;
  }, [admission?.id]);

  useEffect(() => {
    // Only auto-populate if viewing today
    if (selectedRoundDate !== todayDateStr) return;
    if (autoPopulatedRef.current) return;

    // Check if today already has prescriptions recorded
    const hasTodayMeds = Array.isArray(data?.prescriptions) && data.prescriptions.some((m: any) => {
      const pDate = m.dateStr || m.startDate;
      return !pDate || pDate === todayDateStr;
    });

    if (hasTodayMeds) {
      autoPopulatedRef.current = true;
      return;
    }

    // Find the most recent past round date with prescribed medications
    const pastDates = sortedMedDates.filter(d => d !== todayDateStr && d !== 'Undated');
    if (pastDates.length === 0) return;

    const latestPastDate = pastDates[0];
    const pastMeds = medsGroupedByDate[latestPastDate] || [];

    if (pastMeds.length > 0) {
      autoPopulatedRef.current = true;
      const toAdd = pastMeds.map((med: any) => {
        const normKey = normalizeDrugKey(med.name || med.medicineName || '');
        const stoppedInfo = stoppedMedsMap.get(normKey);
        const isStopped = med.status === 'STOPPED' || !!med.stoppedReason || !!stoppedInfo;
        return {
          id: Date.now().toString() + Math.random().toString(36).slice(2, 6),
          name: med.name || med.medicineName,
          dosage: med.dosage || med.dose || '1 Tab',
          dose: med.dosage || med.dose || '1 Tab',
          route: med.route || 'Oral',
          frequency: med.frequency || med.interval || '1-0-0',
          interval: med.frequency || med.interval || '1-0-0',
          duration: med.duration || '1d',
          instructions: med.instructions !== '—' ? (med.instructions || '') : '',
          prescribedBy: completedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor'),
          startDate: todayDateStr,
          dateStr: todayDateStr,
          isTodayOrder: true,
          status: isStopped ? 'STOPPED' : (med.status || 'ACTIVE'),
          stoppedReason: isStopped ? (med.stoppedReason || stoppedInfo?.stoppedReason || 'Adverse reaction / Discontinued') : undefined,
          stoppedDate: isStopped ? (med.stoppedDate || stoppedInfo?.stoppedDate || 'Recorded') : undefined,
          stoppedBy: isStopped ? (med.stoppedBy || stoppedInfo?.stoppedBy) : undefined,
          replacementDrug: isStopped ? (med.replacementDrug || stoppedInfo?.replacementDrug) : undefined,
          autoPopulatedFrom: latestPastDate
        };
      });

      const existing = Array.isArray(data?.prescriptions) ? data.prescriptions : [];
      updateField('prescriptions', [...existing, ...toAdd]);
      toast.info(`Auto-populated ${toAdd.length} medication(s) from previous round (${latestPastDate}). You can edit or change as needed.`, {
        id: `auto-pop-${latestPastDate}`
      });
    }
  }, [selectedRoundDate, todayDateStr, data?.prescriptions, sortedMedDates, medsGroupedByDate, completedBy, admission, updateField, stoppedMedsMap]);

  // Group investigations by date
  const diagsGroupedByDate = useMemo(() => {
    const map: Record<string, any[]> = {};
    allHistoricalDiags.forEach(t => {
      const d = t.dateStr || 'Undated';
      if (!map[d]) map[d] = [];
      map[d].push(t);
    });
    return map;
  }, [allHistoricalDiags]);

  const sortedDiagDates = useMemo(() => {
    return Object.keys(diagsGroupedByDate).sort((a, b) => parseDateStrToTimestamp(b) - parseDateStrToTimestamp(a));
  }, [diagsGroupedByDate]);

  // Accordion expansion states (bundle by date; click expands/collapses)
  const [expandedMedDates, setExpandedMedDates] = useState<Record<string, boolean>>({});
  const [expandedDiagDates, setExpandedDiagDates] = useState<Record<string, boolean>>({});

  const toggleMedDate = (d: string) => {
    setExpandedMedDates(prev => ({ ...prev, [d]: !prev[d] }));
  };

  const toggleDiagDate = (d: string) => {
    setExpandedDiagDates(prev => ({ ...prev, [d]: !prev[d] }));
  };

  const areAllMedsExpanded = sortedMedDates.length > 0 && sortedMedDates.every(d => !!expandedMedDates[d]);
  const toggleAllMeds = () => {
    if (areAllMedsExpanded) {
      setExpandedMedDates({});
    } else {
      const all: Record<string, boolean> = {};
      sortedMedDates.forEach(d => { all[d] = true; });
      setExpandedMedDates(all);
    }
  };

  const areAllDiagsExpanded = sortedDiagDates.length > 0 && sortedDiagDates.every(d => !!expandedDiagDates[d]);
  const toggleAllDiags = () => {
    if (areAllDiagsExpanded) {
      setExpandedDiagDates({});
    } else {
      const all: Record<string, boolean> = {};
      sortedDiagDates.forEach(d => { all[d] = true; });
      setExpandedDiagDates(all);
    }
  };

  // ── Multi-Day Doctor Rounds Collection & Chronology (Strictly IP Admission Dates Onwards) ──
  const allRoundDates: string[] = useMemo(() => {
    const datesSet = new Set<string>();
    const admTs = parseDateStrToTimestamp(admissionDateStr);
    const todayTs = parseDateStrToTimestamp(todayDateStr);

    // 1. All days between admission date and today (ensures missed days like yesterday appear in tabs)
    if (admTs && todayTs && admTs <= todayTs) {
      const parts = admissionDateStr.split('/');
      if (parts.length === 3) {
        const d = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const y = parseInt(parts[2], 10);
        const curr = new Date(y, m, d);
        const endParts = todayDateStr.split('/');
        const end = new Date(parseInt(endParts[2], 10), parseInt(endParts[1], 10) - 1, parseInt(endParts[0], 10));
        while (curr <= end) {
          datesSet.add(formatDate(curr));
          curr.setDate(curr.getDate() + 1);
        }
      }
    }

    // 2. Existing rounds explicitly created in dailyRounds (up to today)
    Object.keys(dailyRounds).forEach(d => {
      const ts = parseDateStrToTimestamp(d);
      if (!todayTs || ts <= todayTs) {
        datesSet.add(d);
      }
    });

    // 3. Any dates with bedside observations during this IP admission (strictly between admission date and today)
    clinicalContext.sortedObservationDates.forEach(d => {
      const ts = parseDateStrToTimestamp(d);
      if ((!admTs || ts >= admTs) && (!todayTs || ts <= todayTs)) {
        datesSet.add(d);
      }
    });

    // 3b. Any dates with logged Consultant Visits
    Object.keys(visitsByDate).forEach(d => {
      const ts = parseDateStrToTimestamp(d);
      if ((!admTs || ts >= admTs) && (!todayTs || ts <= todayTs)) {
        datesSet.add(d);
      }
    });

    // 4. Admission Date is ALWAYS Day 1 baseline round
    if (admissionDateStr) {
      datesSet.add(admissionDateStr);
    }

    // 5. Always include Today's date
    datesSet.add(todayDateStr);

    return Array.from(datesSet).sort((a, b) => parseDateStrToTimestamp(a) - parseDateStrToTimestamp(b));
  }, [dailyRounds, clinicalContext.sortedObservationDates, visitsByDate, admissionDateStr, todayDateStr]);

  const visitsForSelectedDate = useMemo(() => {
    return visitsByDate[selectedRoundDate] || [];
  }, [visitsByDate, selectedRoundDate]);

  const isViewingToday = selectedRoundDate === todayDateStr;

  // Latest past round date before today (e.g. yesterday)
  const yesterdayDate = useMemo(() => {
    const past = allRoundDates.filter(d => d !== todayDateStr);
    return past.length > 0 ? past[past.length - 1] : null;
  }, [allRoundDates, todayDateStr]);

  // Today's round vitals from local form state or saved rounds
  const activeRoundVitals = useMemo(() => {
    const roundVitals = dailyRounds[selectedRoundDate]?.vitals;
    if (roundVitals && (roundVitals.bp || roundVitals.pulse || roundVitals.temp || roundVitals.spO2 || roundVitals.rr)) {
      return roundVitals;
    }
    if (selectedRoundDate === todayDateStr) {
      const rootV = data.vitals as any;
      if (rootV && (rootV.bp || rootV.pulse || rootV.temp || rootV.spO2 || rootV.rr)) {
        return rootV;
      }
    }
    return null;
  }, [dailyRounds, selectedRoundDate, todayDateStr, data.vitals]);

  // Latest Nurse Hourly Vitals & TPR reading (from RH/010) sorted by Date + Time (minutes)
  const latestHourlyObs: any = useMemo(() => {
    const rh10Obs = savedFormsMap?.['RH/010']?.parsedData?.observations;
    if (!Array.isArray(rh10Obs) || rh10Obs.length === 0) return null;

    const validRows = rh10Obs.filter((o: any) =>
      Boolean(
        (o?.bp && String(o.bp).trim()) ||
        (o?.bloodPressure && String(o.bloodPressure).trim()) ||
        (o?.pulse && String(o.pulse).trim()) ||
        (o?.temp && String(o.temp).trim()) ||
        (o?.temperature && String(o.temperature).trim()) ||
        (o?.spo2 && String(o.spo2).trim()) ||
        (o?.spO2 && String(o.spO2).trim()) ||
        (o?.rr && String(o.rr).trim()) ||
        (o?.respiratoryRate && String(o.respiratoryRate).trim())
      )
    );
    if (validRows.length === 0) return null;

    const toMinutes = (tStr: string) => {
      const m = String(tStr || '').trim().match(/^(\d{1,2}):(\d{2})(?:\s*([APap][Mm]))?/);
      if (!m) return 0;
      let h = parseInt(m[1], 10);
      const min = parseInt(m[2], 10);
      const ampm = m[3]?.toUpperCase();
      if (ampm === 'PM' && h < 12) h += 12;
      if (ampm === 'AM' && h === 12) h = 0;
      return h * 60 + min;
    };

    const sorted = [...validRows].sort((a: any, b: any) => {
      const da = parseDateStrToTimestamp(normalizeDateToDDMMYYYY(a.date) || '');
      const db = parseDateStrToTimestamp(normalizeDateToDDMMYYYY(b.date) || '');
      if (da !== db) return da - db;
      return toMinutes(a.time) - toMinutes(b.time);
    });

    const latest = sorted[sorted.length - 1];
    const dateStr = normalizeDateToDDMMYYYY(latest.date) || todayDateStr;
    const rawTime = String(latest.time || '').trim();
    let hourlyTs = parseDateStrToTimestamp(dateStr);
    const timeMatch = rawTime.match(/^(\d{1,2}):(\d{2})/);
    if (timeMatch) {
      hourlyTs += (parseInt(timeMatch[1], 10) * 60 + parseInt(timeMatch[2], 10)) * 60 * 1000;
    }
    const formUpdatedTs = savedFormsMap?.['RH/010']?.updatedAt ? new Date(savedFormsMap['RH/010'].updatedAt).getTime() : 0;
    const effectiveTs = Math.max(hourlyTs, formUpdatedTs);

    return {
      id: `rh010_latest_${dateStr}_${rawTime}`,
      admissionId: admission?.id,
      observationDate: effectiveTs ? new Date(effectiveTs).toISOString() : new Date().toISOString(),
      effectiveTs,
      dateStr,
      timeStr: rawTime,
      bloodPressure: (latest.bp || latest.bloodPressure || '').toString().trim() || null,
      pulse: (latest.pulse || '').toString().trim() || null,
      temperature: (latest.temp || latest.temperature || '').toString().trim() || null,
      spO2: (latest.spo2 || latest.spO2 || '').toString().trim() || null,
      respiratoryRate: (latest.rr || latest.respiratoryRate || '').toString().trim() || null,
      gcs: (latest.gcs || '').toString().trim() || null,
      painScore: (latest.painScore || '0').toString().trim(),
      notes: 'Latest Nurse Hourly Vitals (RH/010)',
      isFromHourlyVitals: true,
    };
  }, [savedFormsMap, admission?.id, todayDateStr]);

  // Current observation for selected round date (prioritizes latest Hourly Vitals unless doctor explicitly edited after)
  const currentObs: any = useMemo(() => {
    const roundObs = (activeRoundVitals && (activeRoundVitals.bp || activeRoundVitals.pulse || activeRoundVitals.temp || activeRoundVitals.spO2))
      ? {
          id: `round_vitals_${selectedRoundDate}`,
          admissionId: admission?.id,
          observationDate: activeRoundVitals.recordedAt || new Date().toISOString(),
          dateStr: selectedRoundDate,
          timeStr: activeRoundVitals.timeStr || 'Recorded',
          temperature: activeRoundVitals.temp ? String(activeRoundVitals.temp).trim() : null,
          bloodPressure: activeRoundVitals.bp ? String(activeRoundVitals.bp).trim() : null,
          pulse: activeRoundVitals.pulse ? String(activeRoundVitals.pulse).trim() : null,
          spO2: activeRoundVitals.spO2 ? String(activeRoundVitals.spO2).trim() : null,
          respiratoryRate: activeRoundVitals.rr ? String(activeRoundVitals.rr).trim() : null,
          painScore: activeRoundVitals.pain ? String(activeRoundVitals.pain).trim() : '0',
          editedByDoctor: Boolean((activeRoundVitals as any).editedByDoctor),
          notes: 'Doctor Bedside Observation'
        }
      : null;

    // 1. Only an explicit doctor bedside edit made AFTER the latest hourly reading overrides latestHourlyObs
    const explicitDoctorLive: any = (liveObservations || []).find((o: any) => {
      const d = o.dateStr || normalizeDateToDDMMYYYY(o.observationDate);
      const notesStr = String(o.notes || '');
      const isDoctorNote = notesStr.includes('Doctor Bedside') || notesStr.includes('Doctor Round') || notesStr.includes('NABH Round');
      return isDoctorNote && d === selectedRoundDate && (o.bloodPressure || o.pulse || o.temperature || o.spO2);
    });
    const doctorEdit = (roundObs?.editedByDoctor ? roundObs : null) || explicitDoctorLive;
    if (doctorEdit) {
      const docTs = doctorEdit.observationDate ? new Date(doctorEdit.observationDate).getTime() : 0;
      const hourlyTs = latestHourlyObs?.effectiveTs || 0;
      if (!latestHourlyObs || docTs > hourlyTs) {
        return doctorEdit;
      }
    }

    // 2. Always show latest Nurse Hourly Vitals & TPR (RH/010)
    if (latestHourlyObs) {
      return latestHourlyObs;
    }

    // 3. Fallback to newest live observation (API returns DESC order) or round vitals / clinical context
    const live: any = (liveObservations || []).find((o: any) => {
      const d = o.dateStr || normalizeDateToDDMMYYYY(o.observationDate);
      return d === selectedRoundDate && (o.bloodPressure || o.pulse || o.temperature || o.spO2);
    });
    if (live) return live;

    if (roundObs) return roundObs;

    const obsFromContext = clinicalContext.getObservationForDate(selectedRoundDate);
    if (obsFromContext) return obsFromContext;

    return null;
  }, [liveObservations, selectedRoundDate, activeRoundVitals, latestHourlyObs, clinicalContext, admission?.id]);

  // Closest available previous observation when viewing today
  const previousObs = useMemo(() => {
    if (!isViewingToday) return null;
    return clinicalContext.getClosestPreviousObservation(todayDateStr);
  }, [clinicalContext, isViewingToday, todayDateStr]);

  // All chronological observations prior to the currently selected round date (cumulative)
  const priorObservations = useMemo(() => {
    const targetMs = parseDateStrToTimestamp(selectedRoundDate);
    const list = clinicalContext.sortedObservationDates
      .filter(d => parseDateStrToTimestamp(d) < targetMs)
      .map(d => clinicalContext.getObservationForDate(d))
      .filter((obs): obs is NonNullable<typeof obs> => obs !== null);

    if (list.length === 0) {
      const admMs = parseDateStrToTimestamp(admissionDateStr);
      const r6 = savedFormsMap['RH/006']?.parsedData;
      if (admMs <= targetMs && r6 && (r6.bloodPressure || r6.pulse || r6.temperature || r6.spO2 || r6.bp || r6.pulseRate)) {
        list.push({
          id: 'rh006_baseline',
          admissionId: String(admission?.id || ''),
          dateStr: admissionDateStr,
          timeStr: 'Initial Assessment Baseline',
          observationDate: admission?.admissionDate || new Date().toISOString(),
          bloodPressure: r6.bloodPressure ? String(r6.bloodPressure) : (r6.bp ? String(r6.bp) : null),
          pulse: r6.pulse ? String(r6.pulse) : (r6.pulseRate ? String(r6.pulseRate) : null),
          temperature: r6.temperature ? String(r6.temperature) : (r6.temp ? String(r6.temp) : null),
          spO2: r6.spO2 ? String(r6.spO2) : (r6.saturation ? String(r6.saturation) : null),
          respiratoryRate: r6.respiratoryRate ? String(r6.respiratoryRate) : (r6.rr ? String(r6.rr) : null),
          painScore: r6.painScore ? String(r6.painScore) : '0',
          o2FlowRate: null,
          urineOutput: null,
          ivFluids: null,
          notes: 'Initial Admission Baseline Vitals (RH/006)'
        });
      } else if (admMs <= targetMs && admission?.vitals && (admission.vitals.bloodPressure || admission.vitals.pulse)) {
        list.push({
          id: 'admission_baseline',
          admissionId: String(admission?.id || ''),
          dateStr: admissionDateStr,
          timeStr: 'Admission Baseline',
          observationDate: admission?.admissionDate || new Date().toISOString(),
          bloodPressure: admission.vitals.bloodPressure ? String(admission.vitals.bloodPressure) : null,
          pulse: admission.vitals.pulse ? String(admission.vitals.pulse) : null,
          temperature: admission.vitals.temperature ? String(admission.vitals.temperature) : null,
          spO2: admission.vitals.spO2 ? String(admission.vitals.spO2) : null,
          respiratoryRate: admission.vitals.respiratoryRate ? String(admission.vitals.respiratoryRate) : null,
          painScore: admission.vitals.painScore ? String(admission.vitals.painScore) : '0',
          o2FlowRate: null,
          urineOutput: null,
          ivFluids: null,
          notes: 'Initial Admission Baseline Vitals'
        });
      }
    }

    return list;
  }, [clinicalContext, selectedRoundDate, savedFormsMap, admission, admissionDateStr]);

  // Single prior observation (latest prior reading or baseline)
  const priorObs = useMemo(() => {
    if (priorObservations.length === 0) return null;
    return priorObservations[priorObservations.length - 1];
  }, [priorObservations]);

  // Quick Bedside Vitals Entry State
  const [showQuickVitals, setShowQuickVitals] = useState(false);
  const [targetObsToEdit, setTargetObsToEdit] = useState<any>(null);
  const [quickForm, setQuickForm] = useState({
    bp: '',
    pulse: '',
    temp: '',
    spO2: '',
    rr: '',
    pain: '0'
  });
  const [savingVitals, setSavingVitals] = useState(false);

  // Sync quickForm whenever currentObs or activeRoundVitals change (only when not actively editing)
  useEffect(() => {
    if (showQuickVitals) return;
    if (currentObs) {
      setQuickForm({
        bp: currentObs.bloodPressure || '',
        pulse: currentObs.pulse ? String(currentObs.pulse) : '',
        temp: currentObs.temperature ? String(currentObs.temperature) : '',
        spO2: currentObs.spO2 ? String(currentObs.spO2) : '',
        rr: currentObs.respiratoryRate ? String(currentObs.respiratoryRate) : '',
        pain: currentObs.painScore && currentObs.painScore !== 'null' ? String(currentObs.painScore) : '0'
      });
    } else if (activeRoundVitals) {
      setQuickForm({
        bp: activeRoundVitals.bp || '',
        pulse: activeRoundVitals.pulse ? String(activeRoundVitals.pulse) : '',
        temp: activeRoundVitals.temp ? String(activeRoundVitals.temp) : '',
        spO2: activeRoundVitals.spO2 ? String(activeRoundVitals.spO2) : '',
        rr: activeRoundVitals.rr ? String(activeRoundVitals.rr) : '',
        pain: activeRoundVitals.pain ? String(activeRoundVitals.pain) : '0'
      });
    }
  }, [currentObs, activeRoundVitals, showQuickVitals]);

  const formatBpAutoSlash = (raw: string, prevRaw: string) => {
    const cleaned = raw.replace(/[^\d/]/g, '');
    if (prevRaw.endsWith('/') && cleaned === prevRaw.slice(0, -1)) {
      return cleaned;
    }
    if (cleaned.includes('/')) {
      const [sys, ...rest] = cleaned.split('/');
      return `${sys.slice(0, 3)}/${rest.join('').slice(0, 3)}`;
    }
    const digits = cleaned.slice(0, 6);
    if (digits.length <= 3) {
      if (digits.length === 3 && Number(digits[0]) >= 4) {
        return `${digits.slice(0, 2)}/${digits.slice(2)}`;
      }
      return digits;
    }
    const splitIdx = Number(digits[0]) >= 4 ? 2 : 3;
    return `${digits.slice(0, splitIdx)}/${digits.slice(splitIdx, splitIdx + 3)}`;
  };

  // Two-way sync to form data on every keystroke so nothing is lost if main form Save is clicked
  const handleUpdateQuickFormField = (field: 'bp' | 'pulse' | 'temp' | 'spO2' | 'rr' | 'pain', val: string) => {
    if (!showQuickVitals) {
      setShowQuickVitals(true);
    }
    const formattedVal = field === 'bp' ? formatBpAutoSlash(val, quickForm.bp || '') : val;
    const updated = { ...quickForm, [field]: formattedVal };
    setQuickForm(updated);

    const vitalsPayload = {
      bp: updated.bp,
      pulse: updated.pulse,
      temp: updated.temp,
      spO2: updated.spO2,
      rr: updated.rr,
      pain: updated.pain,
      timeStr: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
    };

    const existingDaily = { ...dailyRounds };
    const currentRound = existingDaily[selectedRoundDate] || {
      dateStr: selectedRoundDate,
      dayNumber: computeDayNumber(selectedRoundDate),
      doctorName: completedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor')
    };
    existingDaily[selectedRoundDate] = {
      ...currentRound,
      vitals: vitalsPayload
    };
    updateField('dailyRounds', existingDaily);

    if (selectedRoundDate === todayDateStr) {
      updateField('vitals', vitalsPayload);
    }
  };

  const handleSaveQuickVitals = async () => {
    if (!admission?.id) return;
    setSavingVitals(true);
    try {
      const timeNow = activeRoundTime
        ? format12Hour(activeRoundTime)
        : new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
      let nowIso = targetObsToEdit?.observationDate || new Date().toISOString();
      if (selectedRoundDate) {
        const parts = selectedRoundDate.split('/');
        if (parts.length === 3) {
          const [dd, mm, yyyy] = parts.map(Number);
          const timeParts = String(activeRoundTime || '').split(':').map(Number);
          const now = new Date();
          const hh = timeParts.length >= 2 && !isNaN(timeParts[0]) ? timeParts[0] : now.getHours();
          const min = timeParts.length >= 2 && !isNaN(timeParts[1]) ? timeParts[1] : now.getMinutes();
          nowIso = new Date(yyyy, mm - 1, dd, hh, min, 0).toISOString();
        }
      }
      const vitalsPayload = {
        bp: quickForm.bp || '',
        pulse: quickForm.pulse || '',
        temp: quickForm.temp || '',
        spO2: quickForm.spO2 || '',
        rr: quickForm.rr || '',
        pain: quickForm.pain || '0',
        timeStr: timeNow,
        recordedAt: nowIso
      };

      // 1. Immediately persist to form dailyRounds
      const existingDaily = { ...dailyRounds };
      const currentRound = existingDaily[selectedRoundDate] || {
        dateStr: selectedRoundDate,
        dayNumber: computeDayNumber(selectedRoundDate),
        doctorName: completedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor')
      };
      existingDaily[selectedRoundDate] = {
        ...currentRound,
        vitals: vitalsPayload
      };
      updateField('dailyRounds', existingDaily);

      if (selectedRoundDate === todayDateStr) {
        updateField('vitals', vitalsPayload);
      }

      // 2. Immediately add or update in liveObservations state (strictly 1 reading per round date)
      const isEditingExisting = targetObsToEdit?.id && !targetObsToEdit.id.startsWith('round_vitals_') && !targetObsToEdit.id.startsWith('rh006_') && !targetObsToEdit.id.startsWith('admission_');
      const obsToSave = {
        id: isEditingExisting ? targetObsToEdit.id : (currentObs?.id && !currentObs.id.startsWith('round_vitals_') && !currentObs.id.startsWith('rh006_') && !currentObs.id.startsWith('admission_') ? currentObs.id : `obs-${Date.now()}`),
        admissionId: admission.id,
        observationDate: nowIso,
        dateStr: selectedRoundDate,
        timeStr: timeNow,
        bloodPressure: vitalsPayload.bp || null,
        pulse: vitalsPayload.pulse || null,
        temperature: vitalsPayload.temp || null,
        spO2: vitalsPayload.spO2 || null,
        respiratoryRate: vitalsPayload.rr || null,
        painScore: vitalsPayload.pain ? String(vitalsPayload.pain) : '0',
        notes: isEditingExisting ? (targetObsToEdit.notes || `Bedside Observation (${selectedRoundDate})`) : `Bedside Observation (${selectedRoundDate})`
      };

      setLiveObservations(prev => {
        const existing = Array.isArray(prev) ? prev : [];
        const filtered = existing.filter((o: any) => {
          const d = o.dateStr || normalizeDateToDDMMYYYY(o.observationDate);
          return d !== selectedRoundDate && o.id !== targetObsToEdit?.id;
        });
        return [...filtered, obsToSave];
      });

      // 3. Close editing mode so recorded single card appears
      setShowQuickVitals(false);
      setTargetObsToEdit(null);

      // 5. Fire background DB save (PUT if editing, POST if new reading)
      if (isEditingExisting) {
        await fetch(`/api/ip/admissions/${admission.id}/observations`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: targetObsToEdit.id,
            observationDate: nowIso,
            temperature: vitalsPayload.temp || null,
            bloodPressure: vitalsPayload.bp || null,
            pulse: vitalsPayload.pulse || null,
            respiratoryRate: vitalsPayload.rr || null,
            spO2: vitalsPayload.spO2 || null,
            painScore: vitalsPayload.pain ? parseInt(vitalsPayload.pain, 10) : 0,
            notes: targetObsToEdit.notes || `Bedside Observation (${selectedRoundDate})`
          })
        }).catch(e => console.warn('Background observation update failed:', e));
      } else {
        await fetch(`/api/ip/admissions/${admission.id}/observations`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            observationDate: nowIso,
            temperature: vitalsPayload.temp || null,
            bloodPressure: vitalsPayload.bp || null,
            pulse: vitalsPayload.pulse || null,
            respiratoryRate: vitalsPayload.rr || null,
            spO2: vitalsPayload.spO2 || null,
            painScore: vitalsPayload.pain ? parseInt(vitalsPayload.pain, 10) : 0,
            notes: `Bedside Observation (${selectedRoundDate})`
          })
        }).catch(e => console.warn('Background observation write failed:', e));
      }

      // 6. Also immediately auto-save RH/007 standard-forms entry so vitals NEVER hide/disappear on tab switch
      const formPayload = {
        formCode: 'RH/007',
        formTitle: 'Daily Physician Progress Notes',
        admissionId: admission.id,
        patientId: admission?.patientId || admission?.patient?.id,
        uhid: admission?.patient?.patientId || 'UHID',
        formData: {
          ...data,
          roundDate: selectedRoundDate,
          vitals: vitalsPayload,
          dailyRounds: existingDaily,
          objectiveFindings: activeSOAP.objective || ''
        },
        status: 'COMPLETED',
        completedBy: completedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim() : 'Attending Doctor')
      };
      await fetch('/api/clinical/standard-forms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formPayload)
      }).catch(e => console.error('Error auto-saving RH/007 form data:', e));

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('ip-observations-updated'));
        window.dispatchEvent(new CustomEvent('standard-forms-updated'));
      }

      toast.success(isEditingExisting ? '✓ Bedside vitals reading updated!' : '✓ Bedside vitals reading saved!');
    } catch (err: any) {
      toast.error(err.message || 'Error recording vitals');
    } finally {
      setSavingVitals(false);
    }
  };

  // Strip any auto-injected vitals observation blocks so notes stay clean
  const stripVitalsRecord = (text: any) => {
    if (!text || typeof text !== 'string') return '';
    return text.replace(/--- VITALS OBSERVATION RECORD ---[\s\S]*?(?:--- END VITALS RECORD ---|$)/g, '').trim();
  };

  // Active SOAP values for the selected round date
  const activeSOAP = useMemo(() => {
    if (selectedRoundDate === todayDateStr) {
      return {
        subjective: data.subjectiveComplaints || '',
        objective: stripVitalsRecord(data.objectiveFindings || ''),
        assessment: data.assessment || '',
        plan: data.treatmentPlan || data.orders || ''
      };
    }
    const past = dailyRounds[selectedRoundDate] || {};
    return {
      subjective: past.subjectiveComplaints || '',
      objective: stripVitalsRecord(past.objectiveFindings || ''),
      assessment: past.assessment || '',
      plan: past.treatmentPlan || past.orders || ''
    };
  }, [selectedRoundDate, todayDateStr, data.subjectiveComplaints, data.objectiveFindings, data.assessment, data.treatmentPlan, data.orders, dailyRounds]);

  // Active Round Time for selected round date (defaults to system time; editable via pencil icon)
  const activeRoundTime = useMemo(() => {
    const roundEntry = dailyRounds[selectedRoundDate];
    if (roundEntry?.isTimeEdited && roundEntry?.roundTime) {
      return to24Hour(roundEntry.roundTime);
    }
    if (!isViewingToday && roundEntry?.roundTime) {
      return to24Hour(roundEntry.roundTime);
    }
    return getSystemTime();
  }, [dailyRounds, selectedRoundDate, isViewingToday]);

  const handleUpdateRoundTime = (newTime: string) => {
    const existingDaily = { ...dailyRounds };
    const current = existingDaily[selectedRoundDate] || {
      dateStr: selectedRoundDate,
      dayNumber: computeDayNumber(selectedRoundDate),
      doctorName: completedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor')
    };
    existingDaily[selectedRoundDate] = {
      ...current,
      roundTime: newTime,
      isTimeEdited: true
    };
    updateField('dailyRounds', existingDaily);

    if (selectedRoundDate === todayDateStr) {
      updateField('roundTime', newTime);
    }

    // Sync edited round time to consultant_visits
    const roundDoc = current.doctorName;
    if (admission?.id && roundDoc && newTime) {
      const formatted12 = format12Hour(to24Hour(newTime));
      fetch('/api/ip/consultant-visits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          admissionId: admission.id,
          visitDate: toISODate(selectedRoundDate),
          visitTime: formatted12,
          doctorName: roundDoc,
          visitType: 'ROUTINE',
          upsertByDate: true,
        }),
      })
        .then(() => {
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('consultant-visits-updated'));
          }
        })
        .catch(() => {});
    }
  };

  const [isEditingDateTime, setIsEditingDateTime] = useState<boolean>(false);

  const handleUpdateRoundDate = (newIsoDate: string) => {
    const newDateStr = toDisplayDate(newIsoDate);
    if (!newDateStr) return;
    if (newDateStr !== selectedRoundDate) {
      const existingDaily = { ...dailyRounds };
      const currentData = existingDaily[selectedRoundDate] || {
        dateStr: newDateStr,
        dayNumber: computeDayNumber(newDateStr),
        doctorName: completedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor'),
        roundTime: activeRoundTime
      };
      existingDaily[newDateStr] = {
        ...currentData,
        dateStr: newDateStr,
        dayNumber: computeDayNumber(newDateStr),
        roundTime: activeRoundTime
      };
      updateField('dailyRounds', existingDaily);
      setSelectedRoundDate(newDateStr);
      if (newDateStr === todayDateStr) {
        updateField('roundDate', todayDateStr);
      }
    }
  };

  const handleUpdateSOAP = (field: 'subjectiveComplaints' | 'objectiveFindings' | 'assessment' | 'treatmentPlan', val: string) => {
    const existingDaily = { ...dailyRounds };
    const current = existingDaily[selectedRoundDate] || {
      dateStr: selectedRoundDate,
      dayNumber: computeDayNumber(selectedRoundDate),
      doctorName: completedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor')
    };
    const updated = {
      ...current,
      roundTime: current.roundTime || activeRoundTime,
      [field]: val,
      ...(field === 'treatmentPlan' ? { orders: val } : {})
    };
    existingDaily[selectedRoundDate] = updated;
    updateField('dailyRounds', existingDaily);

    // If currently viewing today, mirror to root form fields for live sync & immediate save
    if (selectedRoundDate === todayDateStr) {
      updateField(field, val);
      if (field === 'treatmentPlan') updateField('orders', val);
      updateField('roundDate', todayDateStr);
      if (!(data as any)?.roundTime) updateField('roundTime', activeRoundTime);
    }
  };

  const handleCopyFromDate = (sourceDate: string) => {
    const source = dailyRounds[sourceDate];
    if (!source) {
      toast.error(`No round notes found for ${sourceDate}`);
      return;
    }
    // Switch to today's round first if not already there
    if (selectedRoundDate !== todayDateStr) {
      setSelectedRoundDate(todayDateStr);
    }
    handleUpdateSOAP('subjectiveComplaints', source.subjectiveComplaints || '');
    handleUpdateSOAP('objectiveFindings', source.objectiveFindings || '');
    handleUpdateSOAP('assessment', source.assessment || '');
    handleUpdateSOAP('treatmentPlan', source.treatmentPlan || source.orders || '');
    toast.success(`Copied SOAP notes from ${sourceDate} into Today's Round (${todayDateStr})`);
  };

  // Prescriptions and investigations bound to the currently selected round date
  const todayPrescriptions: any[] = useMemo(() => {
    if (selectedRoundDate === todayDateStr) {
      const baseList = Array.isArray(data.prescriptions)
        ? data.prescriptions.filter((m: any) => {
            const pDate = m.dateStr || m.startDate;
            if (pDate && pDate !== todayDateStr) return false;
            return true;
          })
        : [];
      const seenKeys = new Set(
        baseList.map((m: any) => normalizeDrugKey(m.name || m.medicineName || '')).filter(Boolean)
      );
      const r9Prescriptions = savedFormsMap?.['RH/009']?.parsedData?.prescriptions;
      if (Array.isArray(r9Prescriptions)) {
        r9Prescriptions.forEach((m: any) => {
          const pDate = m.dateStr || m.startDate;
          if (pDate && pDate !== todayDateStr) return;
          const k = normalizeDrugKey(m.name || m.medicineName || '');
          if (k && !seenKeys.has(k)) {
            seenKeys.add(k);
            baseList.push(m);
          }
        });
      }
      return baseList;
    }
    // For previous day rounds, pull from saved dailyRounds or date-grouped history
    const pastDaily = dailyRounds[selectedRoundDate]?.prescriptions;
    if (Array.isArray(pastDaily) && pastDaily.length > 0) return pastDaily;
    return medsGroupedByDate[selectedRoundDate] || [];
  }, [selectedRoundDate, todayDateStr, data.prescriptions, savedFormsMap, dailyRounds, medsGroupedByDate]);

  const todayInvestigations: any[] = useMemo(() => {
    if (selectedRoundDate === todayDateStr) {
      if (!Array.isArray(data.investigations)) return [];
      return data.investigations.filter((t: any) => {
        const tDate = t.dateStr || t.date || (t.createdAt ? formatDate(t.createdAt) : null);
        if (tDate && tDate !== todayDateStr) return false;
        return true;
      });
    }
    const pastDiags = dailyRounds[selectedRoundDate]?.investigations;
    if (Array.isArray(pastDiags) && pastDiags.length > 0) return pastDiags;
    return diagsGroupedByDate[selectedRoundDate] || [];
  }, [selectedRoundDate, todayDateStr, data.investigations, dailyRounds, diagsGroupedByDate]);

  const LOCKED_DIAG_SET = new Set(['BILLED', 'PAID', 'COMPLETED', 'IN_PROGRESS', 'VERIFIED']);
  const normalizeInvKey = (val: string) => String(val || '').toLowerCase().replace(/[^a-z0-9]/g, '').trim();
  const findMatchedDbDiags = (name: string) => {
    const k = normalizeInvKey(name);
    if (!k) return [];
    return (Array.isArray(liveAdmissionDiags) ? liveAdmissionDiags : []).filter((it: any) => {
      if (it?.status === 'CANCELLED') return false;
      const rName = (it?.bodyPart && it.bodyPart !== 'N/A' ? it.bodyPart : it?.scanType) || it?.testName || it?.name || '';
      return normalizeInvKey(rName) === k;
    });
  };
  const isDbDiagLocked = (it: any) => {
    const s1 = String(it?.itemStatus || it?.status || '').toUpperCase();
    const s2 = String(it?.orderStatus || '').toUpperCase();
    return LOCKED_DIAG_SET.has(s1) || LOCKED_DIAG_SET.has(s2);
  };

  const handleClearTodayOrders = async () => {
    updateField('prescriptions', []);
    const lockedNames: string[] = [];
    const remainingInvs: any[] = [];
    for (const inv of todayInvestigations) {
      const n = typeof inv === 'string' ? inv : (inv?.testName || inv?.name || inv?.service?.name || '');
      const dbMatches = findMatchedDbDiags(n);
      if (dbMatches.some(isDbDiagLocked)) {
        lockedNames.push(n);
        remainingInvs.push(inv);
      } else if (onDeleteInvestigation && n) {
        const ids = dbMatches.map((d: any) => d?.id).filter(Boolean);
        await onDeleteInvestigation(n, ids.length > 0 ? [ids[0]] : undefined, { roundDate: todayDateStr, removeAllOccurrences: false });
      }
    }
    if (!onDeleteInvestigation) {
      updateField('investigations', remainingInvs);
    }
    if (lockedNames.length > 0) {
      toast.warning(`Kept ${lockedNames.length} already-billed test(s): ${lockedNames.join(', ')}`);
    } else {
      toast.success("Today's round active stack cleared. (0 medications ordered)");
    }
  };

  const handleReorderMedForToday = (med: any, customDuration?: string) => {
    if (selectedRoundDate !== todayDateStr) {
      setSelectedRoundDate(todayDateStr);
    }
    const medName = med.name || med.medicineName || '';
    const exists = todayPrescriptions.some((m: any) => (m.name || m.medicineName || '').toLowerCase() === medName.toLowerCase());
    if (exists) {
      toast.info(`${medName} is already in today's round orders.`);
      return;
    }
    const dur = customDuration || med.duration || '2d';
    const normKey = normalizeDrugKey(medName);
    const stoppedInfo = stoppedMedsMap.get(normKey);
    const isStopped = med.status === 'STOPPED' || !!med.stoppedReason || !!stoppedInfo;

    if (isStopped) {
      toast.warning(`⚠️ Warning: ${medName} was previously STOPPED (${stoppedInfo?.stoppedReason || med.stoppedReason || 'Discontinued'}). Added with STOPPED warning status.`);
    }

    const newMed = {
      id: Date.now().toString() + Math.random().toString(36).slice(2, 6),
      name: medName,
      dosage: med.dosage || med.dose || '1 Tab',
      dose: med.dosage || med.dose || '1 Tab',
      route: med.route || 'Oral',
      frequency: med.frequency || med.interval || '1-0-0',
      interval: med.frequency || med.interval || '1-0-0',
      duration: dur,
      instructions: med.instructions !== '—' ? (med.instructions || '') : '',
      prescribedBy: completedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor'),
      startDate: todayDateStr,
      dateStr: todayDateStr,
      isTodayOrder: true,
      status: isStopped ? 'STOPPED' : (med.status || 'ACTIVE'),
      stoppedReason: isStopped ? (med.stoppedReason || stoppedInfo?.stoppedReason || 'Adverse reaction / Discontinued') : undefined,
      stoppedDate: isStopped ? (med.stoppedDate || stoppedInfo?.stoppedDate || 'Recorded') : undefined,
      stoppedBy: isStopped ? (med.stoppedBy || stoppedInfo?.stoppedBy) : undefined,
      replacementDrug: isStopped ? (med.replacementDrug || stoppedInfo?.replacementDrug) : undefined
    };
    updateField('prescriptions', [...todayPrescriptions, newMed]);
    if (!isStopped) {
      toast.success(`Added ${medName} (${dur}) to Today's Round Orders`);
    }
  };

  const handleUpdatePrescriptionDuration = (index: number, newDur: string) => {
    const next = [...todayPrescriptions];
    next[index] = { ...next[index], duration: newDur };
    updateField('prescriptions', next);
    toast.success(`Set ${next[index].name} course to ${newDur}`);
  };

  const handleUpdatePrescriptionField = (index: number, field: string, val: string) => {
    const next = [...todayPrescriptions];
    next[index] = { ...next[index], [field]: val };
    if (field === 'dosage') next[index].dose = val;
    if (field === 'frequency') next[index].interval = val;
    updateField('prescriptions', next);
  };

  const handleCopyDateMedsToToday = (dateMeds: any[], dateLabel: string) => {
    if (selectedRoundDate !== todayDateStr) {
      setSelectedRoundDate(todayDateStr);
    }
    const existingNames = new Set(todayPrescriptions.map((m: any) => (m.name || m.medicineName || '').toLowerCase()));
    let stoppedWarnCount = 0;
    const toAdd = dateMeds
      .filter(m => !existingNames.has((m.name || m.medicineName || '').toLowerCase()))
      .map(med => {
        const medName = med.name || med.medicineName || '';
        const normKey = normalizeDrugKey(medName);
        const stoppedInfo = stoppedMedsMap.get(normKey);
        const isStopped = med.status === 'STOPPED' || !!med.stoppedReason || !!stoppedInfo;
        if (isStopped) stoppedWarnCount++;
        return {
          id: Date.now().toString() + Math.random().toString(36).slice(2, 6),
          name: medName,
          dosage: med.dosage || med.dose || '1 Tab',
          dose: med.dosage || med.dose || '1 Tab',
          route: med.route || 'Oral',
          frequency: med.frequency || med.interval || '1-0-0',
          interval: med.frequency || med.interval || '1-0-0',
          duration: med.duration || '1d',
          instructions: med.instructions !== '—' ? (med.instructions || '') : '',
          prescribedBy: completedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor'),
          startDate: todayDateStr,
          dateStr: todayDateStr,
          isTodayOrder: true,
          status: isStopped ? 'STOPPED' : (med.status || 'ACTIVE'),
          stoppedReason: isStopped ? (med.stoppedReason || stoppedInfo?.stoppedReason || 'Adverse reaction / Discontinued') : undefined,
          stoppedDate: isStopped ? (med.stoppedDate || stoppedInfo?.stoppedDate || 'Recorded') : undefined,
          stoppedBy: isStopped ? (med.stoppedBy || stoppedInfo?.stoppedBy) : undefined,
          replacementDrug: isStopped ? (med.replacementDrug || stoppedInfo?.replacementDrug) : undefined
        };
      });

    if (toAdd.length === 0) {
      toast.info(`All medications from ${dateLabel} are already in today's round.`);
      return;
    }
    updateField('prescriptions', [...todayPrescriptions, ...toAdd]);
    if (stoppedWarnCount > 0) {
      toast.warning(`Copied ${toAdd.length} medication(s) (${stoppedWarnCount} stopped/discontinued) to Today's Round`);
    } else {
      toast.success(`Copied ${toAdd.length} medication(s) from ${dateLabel} to Today's Round`);
    }
  };

  const handleReorderAllMedsForToday = () => {
    if (selectedRoundDate !== todayDateStr) {
      setSelectedRoundDate(todayDateStr);
    }
    const existingNames = new Set(todayPrescriptions.map((m: any) => (m.name || m.medicineName || '').toLowerCase()));
    let stoppedWarnCount = 0;
    const toAdd = allHistoricalMeds
      .filter(m => !existingNames.has((m.name || m.medicineName || '').toLowerCase()))
      .map(med => {
        const medName = med.name || med.medicineName || '';
        const normKey = normalizeDrugKey(medName);
        const stoppedInfo = stoppedMedsMap.get(normKey);
        const isStopped = med.status === 'STOPPED' || !!med.stoppedReason || !!stoppedInfo;
        if (isStopped) stoppedWarnCount++;
        return {
          id: Date.now().toString() + Math.random().toString(36).slice(2, 6),
          name: medName,
          dosage: med.dosage || med.dose || '1 Tab',
          dose: med.dosage || med.dose || '1 Tab',
          route: med.route || 'Oral',
          frequency: med.frequency || med.interval || '1-0-0',
          interval: med.frequency || med.interval || '1-0-0',
          duration: med.duration || '1d',
          instructions: med.instructions !== '—' ? (med.instructions || '') : '',
          prescribedBy: completedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor'),
          startDate: todayDateStr,
          dateStr: todayDateStr,
          isTodayOrder: true,
          status: isStopped ? 'STOPPED' : (med.status || 'ACTIVE'),
          stoppedReason: isStopped ? (med.stoppedReason || stoppedInfo?.stoppedReason || 'Adverse reaction / Discontinued') : undefined,
          stoppedDate: isStopped ? (med.stoppedDate || stoppedInfo?.stoppedDate || 'Recorded') : undefined,
          stoppedBy: isStopped ? (med.stoppedBy || stoppedInfo?.stoppedBy) : undefined,
          replacementDrug: isStopped ? (med.replacementDrug || stoppedInfo?.replacementDrug) : undefined
        };
      });

    if (toAdd.length === 0) {
      toast.info('All past medications are already included in today’s round.');
      return;
    }
    updateField('prescriptions', [...todayPrescriptions, ...toAdd]);
    if (stoppedWarnCount > 0) {
      toast.warning(`Copied ${toAdd.length} past medication(s) (${stoppedWarnCount} stopped/discontinued) to Today's Round`);
    } else {
      toast.success(`Copied ${toAdd.length} medication(s) to Today's Round Orders`);
    }
  };

  return (
    <div className="space-y-2">

      {/* ══════════════════════════════════════════════════════════════════
          DOCTOR DAILY ROUNDS CHRONOLOGICAL DATE STRIP (MULTI-DAY NAVIGATION)
      ══════════════════════════════════════════════════════════════════ */}
      <div className="bg-white border border-slate-200 rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-xs">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5 mr-1">
            <Stethoscope size={14} className="text-blue-600" />
            Doctor Rounds:
          </span>

          {allRoundDates.map((dStr) => {
            const isSelected = selectedRoundDate === dStr;
            const isToday = dStr === todayDateStr;
            const roundObj = dailyRounds[dStr];
            const isSaved = roundObj?.isSaved || !!(roundObj?.subjectiveComplaints || roundObj?.assessment);
            const dayNum = computeDayNumber(dStr);

            return (
              <button
                key={dStr}
                type="button"
                onClick={() => {
                  setSelectedRoundDate(dStr);
                  updateField('activeRoundDate', dStr);
                }}
                className={`px-3 py-1.5 rounded-md text-xs transition-colors cursor-pointer flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-blue-600 text-white font-bold border border-blue-600 shadow-xs'
                    : isToday
                    ? 'bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-300 font-bold'
                    : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-medium'
                }`}
              >
                <span>{dStr}</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                  isSelected ? 'bg-blue-700 text-blue-100' : 'bg-slate-100 text-slate-600 border border-slate-200'
                }`}>
                  Day {dayNum}
                </span>
                {isToday && (
                  <span className={`text-[9.5px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider ${
                    isSelected ? 'bg-white text-blue-700' : 'bg-emerald-600 text-white'
                  }`}>
                    Today
                  </span>
                )}
                {isSaved && !isToday && (
                  <CheckCircle2 size={12} className={isSelected ? 'text-blue-200' : 'text-emerald-600'} />
                )}
              </button>
            );
          })}
        </div>

        {/* Quick Return to Today & Per-Round Doctor Selector */}
        <div className="flex items-center gap-2 flex-wrap">
          {(() => {
            const primaryDocName = admission?.doctor
              ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim()
              : '';
            const latestConsultantVisit = visitsForSelectedDate.length > 0
              ? visitsForSelectedDate[visitsForSelectedDate.length - 1]
              : null;
            const currentRoundDoctor =
              dailyRounds[selectedRoundDate]?.doctorName ||
              latestConsultantVisit?.doctorName ||
              '';

            const doctorOptions: { id?: string; name: string; specialization?: string }[] = [];
            const seenNames = new Set<string>();
            const pushDoc = (docName: string, id?: string, spec?: string) => {
              const clean = (docName || '').trim();
              if (!clean) return;
              const key = clean.toLowerCase();
              if (!seenNames.has(key)) {
                seenNames.add(key);
                doctorOptions.push({ id, name: clean, specialization: spec });
              }
            };
            if (primaryDocName) pushDoc(primaryDocName, admission?.doctor?.id, admission?.doctor?.specialization);
            visitsForSelectedDate.forEach((v: any) => {
              pushDoc(v.doctorName, v.doctorId, v.specialization);
            });
            (doctors || []).forEach((d: any) => {
              const nm = d.firstName ? `Dr. ${d.firstName} ${d.lastName || ''}`.trim() : (d.name || '');
              pushDoc(nm, d.id, d.specialization);
            });
            if (currentRoundDoctor) pushDoc(currentRoundDoctor);

            const handleRoundDoctorChange = async (newDocName: string) => {
              const nowTime24 = getSystemTime();
              const nowTime12 = format12Hour(nowTime24);
              const existingRounds = { ...((data.dailyRounds as Record<string, any>) || {}) };
              const prevRound = existingRounds[selectedRoundDate] || dailyRounds[selectedRoundDate] || {};
              existingRounds[selectedRoundDate] = {
                ...prevRound,
                dateStr: selectedRoundDate,
                doctorName: newDocName,
                roundTime: nowTime24,
                isSaved: true,
              };
              updateField('dailyRounds', existingRounds);
              if (selectedRoundDate === todayDateStr) {
                updateField('roundTime', nowTime24);
              }

              if (admission?.id && newDocName) {
                const matched = doctorOptions.find(o => o.name.toLowerCase() === newDocName.toLowerCase());
                try {
                  await fetch('/api/ip/consultant-visits', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      admissionId: admission.id,
                      visitDate: toISODate(selectedRoundDate),
                      visitTime: nowTime12,
                      doctorId: matched?.id || null,
                      doctorName: newDocName,
                      specialization: matched?.specialization || null,
                      visitType: 'ROUTINE',
                      upsertByDate: true,
                    }),
                  });
                  if (typeof window !== 'undefined') {
                    window.dispatchEvent(new CustomEvent('consultant-visits-updated'));
                  }
                  toast.success(`Round Doctor saved: ${newDocName} (${selectedRoundDate} · ${nowTime12})`);
                } catch {
                  // Silent fallback; local dailyRounds still saved
                }
              }
            };

            return (
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-md px-2 py-1">
                <span className="text-[11px] font-bold text-slate-600 whitespace-nowrap">Round Doctor:</span>
                <select
                  value={currentRoundDoctor}
                  onChange={(e) => handleRoundDoctorChange(e.target.value)}
                  className="bg-white border border-slate-300 rounded px-2 py-1 text-xs font-bold text-slate-900 cursor-pointer max-w-[200px]"
                >
                  <option value="">Select Doctor...</option>
                  {doctorOptions.map((doc) => (
                    <option key={doc.name} value={doc.name}>
                      {doc.name}
                    </option>
                  ))}
                </select>
              </div>
            );
          })()}

          {!isEditingDateTime ? (
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold font-mono border ${
              isViewingToday ? 'bg-blue-50 text-blue-800 border-blue-200' : 'bg-slate-100 text-slate-700 border-slate-300'
            }`}>
              <Clock size={12} className="opacity-75" />
              <span>{selectedRoundDate} {format12Hour(activeRoundTime)}</span>
              <span className="text-[10px] font-semibold opacity-75">
                (Day {computeDayNumber(selectedRoundDate)}{isViewingToday ? ' · Today' : ''})
              </span>
              <button
                type="button"
                onClick={() => setIsEditingDateTime(true)}
                className="p-0.5 hover:bg-blue-100 text-blue-600 rounded transition cursor-pointer"
                title="Edit Date & Time"
              >
                <Pencil size={12} />
              </button>
            </span>
          ) : (
            <div className="inline-flex items-center gap-1.5 bg-white border border-blue-400 rounded-md px-2 py-1 shadow-2xs">
              <input
                type="date"
                value={toISODate(selectedRoundDate)}
                onChange={(e) => handleUpdateRoundDate(e.target.value)}
                className="text-xs font-mono font-bold text-slate-800 bg-transparent focus:outline-none cursor-pointer"
                title="Round Date"
              />
              <span className="text-slate-300 font-bold">|</span>
              <input
                type="time"
                value={activeRoundTime}
                onChange={(e) => handleUpdateRoundTime(e.target.value)}
                className="text-xs font-mono font-bold text-slate-800 bg-transparent focus:outline-none cursor-pointer"
                title="Round Time"
              />
              <button
                type="button"
                onClick={() => setIsEditingDateTime(false)}
                className="ml-1 px-2 py-0.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-[11px] font-bold cursor-pointer transition shadow-2xs flex items-center gap-1"
                title="Save Date & Time"
              >
                <Check size={11} />
                <span>Done</span>
              </button>
            </div>
          )}

          {!isViewingToday && (
            <button
              type="button"
              onClick={() => setSelectedRoundDate(todayDateStr)}
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-bold transition flex items-center gap-1 cursor-pointer shadow-xs"
            >
              <span>➜ Jump to Today's Round ({todayDateStr})</span>
            </button>
          )}
        </div>
      </div>

      {/* ── Consultant Visits Logged For Selected Date ── */}
      {visitsForSelectedDate.length > 0 && (
        <div className="bg-emerald-50/80 border border-emerald-200 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-950 shadow-2xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-emerald-800 uppercase text-[10.5px] tracking-wide flex items-center gap-1">
              <Stethoscope size={13} className="text-emerald-700" />
              Consultant Visiting ({selectedRoundDate}):
            </span>
            {visitsForSelectedDate.map((v: any, idx: number) => (
              <button
                key={v.id || idx}
                type="button"
                onClick={() => {
                  const existingRounds = { ...((data.dailyRounds as Record<string, any>) || {}) };
                  const prevRound = existingRounds[selectedRoundDate] || dailyRounds[selectedRoundDate] || {};
                  const visitTime24 = v.visitTime ? to24Hour(v.visitTime) : prevRound.roundTime;
                  existingRounds[selectedRoundDate] = {
                    ...prevRound,
                    dateStr: selectedRoundDate,
                    doctorName: v.doctorName,
                    roundTime: visitTime24,
                    isSaved: true,
                  };
                  updateField('dailyRounds', existingRounds);
                  if (selectedRoundDate === todayDateStr && visitTime24) {
                    updateField('roundTime', visitTime24);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-white hover:bg-emerald-100 border border-emerald-300 rounded text-[11px] font-bold text-emerald-900 cursor-pointer transition"
                title="Apply this consultant visit to the round note"
              >
                <span>{v.doctorName}</span>
                {v.specialization && <span className="text-[10px] font-normal text-emerald-700">({v.specialization})</span>}
                <span className="text-[10px] font-mono bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded">
                  {v.visitTime ? format12Hour(to24Hour(v.visitTime)) : ''}
                </span>
              </button>
            ))}
          </div>
          {visitsForSelectedDate.some((v: any) => v.remarks) && (
            <span className="text-[11px] text-emerald-800 italic">
              {visitsForSelectedDate.map((v: any) => v.remarks).filter(Boolean).join(' · ')}
            </span>
          )}
        </div>
      )}

      {/* ── Reviewing Past Round Alert Banner ── */}
      {!isViewingToday && (
        <div className="bg-blue-50/80 border border-blue-200 rounded-lg p-2.5 flex items-center justify-between text-xs text-blue-950 shadow-xs animate-in fade-in duration-150">
          <div className="flex items-center gap-2">
            <Calendar size={14} className="text-blue-700" />
            <span>
              <strong>Reviewing Previous Round:</strong> {selectedRoundDate} (Day {computeDayNumber(selectedRoundDate)})
              {dailyRounds[selectedRoundDate]?.doctorName ? ` — ${dailyRounds[selectedRoundDate].doctorName}` : ''}
            </span>
            <span className="px-2 py-0.5 bg-blue-100 text-blue-800 font-bold rounded text-[10px] uppercase border border-blue-200">
              Previous Form
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedRoundDate(todayDateStr)}
              className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-semibold transition cursor-pointer shadow-xs"
            >
              Return to Today
            </button>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          SECTION 1: SOAP Clinical Round Notes
      ══════════════════════════════════════════════════════════════════ */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2 bg-[#f8fafc] border-b border-slate-200 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-slate-800 uppercase tracking-wider text-xs">Daily Physician Progress Notes</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
          {/* Left: Subjective + Objective */}
          <div className="p-3.5 space-y-3">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-blue-100 text-blue-800 text-[10px] font-black">S</span>
                Subjective Complaints
              </label>
              <textarea
                rows={2}
                placeholder="Patient symptoms, pain score, oral intake, sleep..."
                className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-900 resize-none focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 placeholder:text-slate-400 transition"
                value={activeSOAP.subjective}
                onChange={e => handleUpdateSOAP('subjectiveComplaints', e.target.value)}
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wide">
                  <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-emerald-100 text-emerald-800 text-[10px] font-black">O</span>
                  Objective Findings
                </label>
              </div>

              {/* ── Chronological Vitals Strip (Cumulative Prior History + Active Round Reading) ── */}
              <div className="mb-2 bg-slate-50 border border-slate-200 rounded divide-y divide-slate-200 text-xs shadow-2xs">
                {priorObservations.length > 0 ? (
                  <div className="max-h-36 overflow-y-auto divide-y divide-slate-100 bg-white">
                    {priorObservations.map((pObs: any, pIdx: number) => (
                      <div key={pObs.id || pIdx} className="px-3 py-2 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-black uppercase tracking-wider text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                            PREVIOUS ({pObs.dateStr})
                          </span>
                          {pObs.timeStr && (
                            <span className="text-[10px] font-mono text-slate-400">{pObs.timeStr}</span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-[11px] text-slate-700 font-medium">
                          <span><strong className="text-slate-400 font-semibold text-[10px]">BP:</strong> <span className="font-bold text-slate-900">{pObs.bloodPressure || 'N/A'}</span></span>
                          <span><strong className="text-slate-400 font-semibold text-[10px]">Pulse:</strong> <span className="font-bold text-slate-900">{pObs.pulse ? `${pObs.pulse} Bpm` : 'N/A'}</span></span>
                          <span><strong className="text-slate-400 font-semibold text-[10px]">Temp:</strong> <span className="font-bold text-slate-900">{pObs.temperature ? `${pObs.temperature}°F` : 'N/A'}</span></span>
                          <span><strong className="text-slate-400 font-semibold text-[10px]">SpO2:</strong> <span className="font-bold text-slate-900">{pObs.spO2 ? `${pObs.spO2}%` : 'N/A'}</span></span>
                          <span><strong className="text-slate-400 font-semibold text-[10px]">RR:</strong> <span className="font-bold text-slate-900">{pObs.respiratoryRate ? `${pObs.respiratoryRate}/M` : 'N/A'}</span></span>
                          <span><strong className="text-slate-400 font-semibold text-[10px]">Pain:</strong> <span className="font-bold text-slate-900">{formatPainScore(pObs.painScore)}</span></span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : isViewingToday ? (
                  <div className="px-3 py-2 bg-white text-[10.5px] text-slate-400 italic">
                    No prior vitals found (OP Triage / Admission Baseline).
                  </div>
                ) : null}

                {/* 4. Active Date Vitals (Single Clean Bedside Reading — editable for both Today & Past Round Dates) */}
                <div className="px-3 py-2 bg-teal-50/40 space-y-2">
                  {currentObs && !showQuickVitals ? (
                    <div className="p-2.5 bg-emerald-50/70 border border-emerald-200 rounded-md space-y-1 shadow-2xs">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300 flex items-center gap-1">
                            <CheckCircle2 size={11} className="text-emerald-700" />
                            {currentObs.isFromHourlyVitals
                              ? `LATEST HOURLY VITALS (${currentObs.dateStr || todayDateStr})`
                              : (isViewingToday ? `TODAY (${todayDateStr})` : `ROUND VITALS (${selectedRoundDate})`)}
                          </span>
                          <span className="text-[11px] font-mono text-emerald-900 font-bold">
                            {currentObs.timeStr && currentObs.timeStr !== 'Recorded' ? currentObs.timeStr : (activeRoundTime ? format12Hour(activeRoundTime) : 'Recorded')}
                          </span>
                          <span className="text-[10px] text-emerald-700 font-semibold bg-white px-2 py-0.5 rounded border border-emerald-200">
                            {currentObs.isFromHourlyVitals ? '✓ From Nurse Hourly Vitals' : '✓ Recorded in Stay Vitals'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setTargetObsToEdit(currentObs);
                              setQuickForm({
                                bp: currentObs.bloodPressure || '',
                                pulse: currentObs.pulse ? String(currentObs.pulse) : '',
                                temp: currentObs.temperature ? String(currentObs.temperature) : '',
                                spO2: currentObs.spO2 ? String(currentObs.spO2) : '',
                                rr: currentObs.respiratoryRate ? String(currentObs.respiratoryRate) : '',
                                pain: currentObs.painScore && currentObs.painScore !== 'null' ? String(currentObs.painScore) : '0'
                              });
                              setShowQuickVitals(true);
                            }}
                            className="px-2.5 py-0.5 bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded text-xs font-bold cursor-pointer transition shadow-2xs flex items-center gap-1"
                          >
                            <span>✏️ Edit</span>
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 sm:gap-5 text-xs text-slate-800 font-medium pt-0.5">
                        <span><strong className="text-emerald-800 font-bold text-[10px] uppercase">BP:</strong> <span className="font-extrabold text-slate-900 ml-1">{currentObs.bloodPressure || 'N/A'}</span></span>
                        <span><strong className="text-emerald-800 font-bold text-[10px] uppercase">Pulse:</strong> <span className="font-extrabold text-slate-900 ml-1">{currentObs.pulse ? `${currentObs.pulse} Bpm` : 'N/A'}</span></span>
                        <span><strong className="text-emerald-800 font-bold text-[10px] uppercase">Temp:</strong> <span className="font-extrabold text-slate-900 ml-1">{currentObs.temperature ? `${currentObs.temperature}°F` : 'N/A'}</span></span>
                        <span><strong className="text-emerald-800 font-bold text-[10px] uppercase">SpO2:</strong> <span className="font-extrabold text-slate-900 ml-1">{currentObs.spO2 ? `${currentObs.spO2}%` : 'N/A'}</span></span>
                        <span><strong className="text-emerald-800 font-bold text-[10px] uppercase">RR:</strong> <span className="font-extrabold text-slate-900 ml-1">{currentObs.respiratoryRate ? `${currentObs.respiratoryRate}/M` : 'N/A'}</span></span>
                        {currentObs.gcs && (
                          <span><strong className="text-emerald-800 font-bold text-[10px] uppercase">GCS:</strong> <span className="font-extrabold text-slate-900 ml-1">{currentObs.gcs}/15</span></span>
                        )}
                        <span><strong className="text-emerald-800 font-bold text-[10px] uppercase">Pain:</strong> <span className="font-extrabold text-slate-900 ml-1">{formatPainScore(currentObs.painScore)}</span></span>
                      </div>
                    </div>
                  ) : !isViewingToday && !showQuickVitals ? (
                    <div className="flex items-center justify-between gap-2 px-1 py-0.5">
                      <span className="text-[11px] text-slate-400 italic">No vitals logged for this round date.</span>
                      <button
                        type="button"
                        onClick={() => {
                          setTargetObsToEdit(null);
                          setQuickForm({ bp: '', pulse: '', temp: '', spO2: '', rr: '', pain: '0' });
                          setShowQuickVitals(true);
                        }}
                        className="px-2.5 py-0.5 bg-white hover:bg-teal-50 text-teal-700 border border-teal-300 rounded text-xs font-bold cursor-pointer transition shadow-2xs flex items-center gap-1"
                      >
                        <span>+ Add Vitals</span>
                      </button>
                    </div>
                  ) : (
                    <div className="p-2.5 bg-teal-50/80 border border-teal-300 rounded-md space-y-2 animate-in fade-in duration-150 shadow-2xs">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-black uppercase tracking-wider text-teal-800 bg-teal-100 px-2 py-0.5 rounded border border-teal-300">
                            {currentObs ? `EDIT VITALS (${selectedRoundDate})` : isViewingToday ? `TODAY (${todayDateStr})` : `ADD VITALS (${selectedRoundDate})`}
                          </span>
                          <span className="text-xs font-bold text-teal-900">
                            {currentObs ? `Edit Bedside Vitals (${currentObs.timeStr || selectedRoundDate})` : isViewingToday ? `Enter Today's Bedside Vitals (NABH Round)` : `Add Bedside Vitals for ${selectedRoundDate}`}
                          </span>
                        </div>
                        {(currentObs || !isViewingToday) && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowQuickVitals(false);
                              setTargetObsToEdit(null);
                            }}
                            className="px-2.5 py-0.5 bg-white hover:bg-slate-100 text-slate-600 border border-slate-300 rounded text-xs font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                      </div>

                          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
                            <div>
                              <label className="text-[10px] text-teal-900 font-extrabold uppercase block mb-1 h-5 leading-5 whitespace-nowrap overflow-hidden text-ellipsis">BP (mmHg)</label>
                              <input
                                type="text"
                                placeholder="120/80"
                                className="w-full h-8 px-2.5 py-1 bg-white border border-teal-300 rounded text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-500 focus:border-teal-500"
                                value={quickForm.bp}
                                onChange={e => handleUpdateQuickFormField('bp', e.target.value)}
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-teal-900 font-extrabold uppercase block mb-1 h-5 leading-5 whitespace-nowrap overflow-hidden text-ellipsis">Pulse (/Min)</label>
                              <input
                                type="text"
                                placeholder="76"
                                className="w-full h-8 px-2.5 py-1 bg-white border border-teal-300 rounded text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-500 focus:border-teal-500"
                                value={quickForm.pulse}
                                onChange={e => handleUpdateQuickFormField('pulse', e.target.value)}
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-teal-900 font-extrabold uppercase block mb-1 h-5 leading-5 whitespace-nowrap overflow-hidden text-ellipsis">Temp (°F)</label>
                              <input
                                type="text"
                                placeholder="98.6"
                                className="w-full h-8 px-2.5 py-1 bg-white border border-teal-300 rounded text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-500 focus:border-teal-500"
                                value={quickForm.temp}
                                onChange={e => handleUpdateQuickFormField('temp', e.target.value)}
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-teal-900 font-extrabold uppercase block mb-1 h-5 leading-5 whitespace-nowrap overflow-hidden text-ellipsis">SpO2 (%)</label>
                              <input
                                type="text"
                                placeholder="99"
                                className="w-full h-8 px-2.5 py-1 bg-white border border-teal-300 rounded text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-500 focus:border-teal-500"
                                value={quickForm.spO2}
                                onChange={e => handleUpdateQuickFormField('spO2', e.target.value)}
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-teal-900 font-extrabold uppercase block mb-1 h-5 leading-5 whitespace-nowrap overflow-hidden text-ellipsis" title="Respiratory Rate (/min)">Resp Rate (/Min)</label>
                              <input
                                type="text"
                                placeholder="18"
                                className="w-full h-8 px-2.5 py-1 bg-white border border-teal-300 rounded text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-500 focus:border-teal-500"
                                value={quickForm.rr}
                                onChange={e => handleUpdateQuickFormField('rr', e.target.value)}
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-teal-900 font-extrabold uppercase block mb-1 h-5 leading-5 whitespace-nowrap overflow-hidden text-ellipsis" title="Pain Score (0 to 10)">Pain Score (0-10)</label>
                              <input
                                type="text"
                                placeholder="0"
                                className="w-full h-8 px-2.5 py-1 bg-white border border-teal-300 rounded text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-500 focus:border-teal-500"
                                value={quickForm.pain}
                                onChange={e => handleUpdateQuickFormField('pain', e.target.value)}
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-end pt-0.5">
                            <button
                              type="button"
                              disabled={savingVitals || (!quickForm.bp && !quickForm.pulse && !quickForm.temp && !quickForm.spO2)}
                              onClick={handleSaveQuickVitals}
                              className="px-4 py-1.5 bg-teal-700 hover:bg-teal-800 text-white font-bold rounded text-xs disabled:opacity-50 transition shadow-xs cursor-pointer flex items-center gap-1.5"
                            >
                              {savingVitals ? (
                                <>
                                  <Loader2 size={12} className="animate-spin" />
                                  <span>Saving...</span>
                                </>
                              ) : (
                                <>
                                  <CheckCircle size={12} />
                                  <span>{targetObsToEdit ? 'Update Reading' : 'Save Bedside Vitals'}</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
              </div>

              <textarea
                rows={2}
                placeholder="Vitals review, chest, abdomen, wound status, drain output..."
                className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-900 resize-none focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 placeholder:text-slate-400 transition"
                value={activeSOAP.objective}
                onChange={e => handleUpdateSOAP('objectiveFindings', e.target.value)}
              />
            </div>
          </div>

          {/* Right: Assessment + Management Plan + Care Directives */}
          <div className="p-3.5 space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wide">
                  <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-indigo-100 text-indigo-800 text-[10px] font-black">A</span>
                  Clinical Assessment / Diagnosis
                </label>
              </div>
              <textarea
                rows={2}
                placeholder="e.g. Day 2 Post-Op, Hemodynamically stable, resolving fever, wound clean, afebrile..."
                className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-md text-xs font-semibold text-slate-900 resize-none focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 placeholder:text-slate-400 transition"
                value={activeSOAP.assessment}
                onChange={e => handleUpdateSOAP('assessment', e.target.value)}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wide">
                  <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-violet-100 text-violet-800 text-[10px] font-black">P</span>
                  Orders / Treatment Plan Directives
                </label>
              </div>
              <textarea
                rows={3}
                placeholder="IV fluids, physiotherapy, soft diet, dressings, discharge plan, nursing instructions..."
                className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-900 resize-none focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 placeholder:text-slate-400 transition"
                value={activeSOAP.plan}
                onChange={e => handleUpdateSOAP('treatmentPlan', e.target.value)}
              />
            </div>

            {/* NABH Bedside Directives & Clinical Readiness Card */}
            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-md space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[10.5px] text-slate-700 uppercase tracking-wide flex items-center gap-1">
                  <ClipboardList size={12} className="text-indigo-600" />
                  <span>Clinical Round Directives &amp; Readiness</span>
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="p-2 bg-white rounded border border-slate-200">
                  <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Round Status</label>
                  <select
                    className="w-full p-1 bg-slate-50 border border-slate-300 rounded text-xs font-semibold text-slate-800"
                    value={String(data.roundStatus || 'COMPLETED')}
                    onChange={e => updateField('roundStatus', e.target.value)}
                  >
                    <option value="COMPLETED">✓ Round Completed</option>
                    <option value="IN_PROGRESS">⏳ In Progress / Reviewing</option>
                    <option value="PENDING_TESTS">🔬 Awaiting Diagnostic Lab/Scan</option>
                    <option value="SPECIALIST_REFERRAL">👨‍⚕️ Specialist Review Needed</option>
                  </select>
                </div>
                <div className="p-2 bg-white rounded border border-slate-200">
                  <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Target Discharge</label>
                  <input
                    type="text"
                    placeholder="e.g. 2 Days / 25-11-2026"
                    className="w-full p-1 bg-slate-50 border border-slate-300 rounded text-xs font-semibold text-slate-800"
                    value={String(data.targetDischarge || (admission?.expectedDischargeDate ? formatDate(admission.expectedDischargeDate) : ''))}
                    onChange={e => updateField('targetDischarge', e.target.value)}
                  />
                </div>
              </div>
              <div className="p-2 bg-white rounded border border-slate-200">
                <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Nursing &amp; Care Directives</label>
                <input
                  type="text"
                  placeholder="e.g. Strict I/O charting, limb elevation, encourage deep breathing, wound care..."
                  className="w-full p-1 bg-slate-50 border border-slate-300 rounded text-xs font-medium text-slate-800"
                  value={String(data.nursingDirectives || '')}
                  onChange={e => updateField('nursingDirectives', e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Discontinued / Stopped Medications Warning Alert Banner ── */}
      {allStoppedMeds.length > 0 && (
        <div className="bg-slate-50 border border-slate-300 rounded-lg p-3 text-xs shadow-2xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
            <span className="font-bold flex items-center gap-1.5 text-slate-800 text-xs">
              <AlertTriangle size={15} className="text-amber-600 shrink-0" />
              <span>{allStoppedMeds.length} Prescribed Medication(s) Discontinued for this Patient:</span>
            </span>
            <span className="text-[10px] font-black uppercase tracking-wider bg-rose-600 text-white px-2 py-0.5 rounded shadow-2xs">
              ⛔ DO NOT RE-ADMINISTER WITHOUT DOCTOR RE-ORDER
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {allStoppedMeds.map((sm, i) => {
              const isDocStop = sm.stopType === 'DOCTOR_STOP' || (sm.stoppedReason && !sm.stoppedReason.toLowerCase().includes('reaction') && !sm.stoppedReason.toLowerCase().includes('allergic') && !sm.stoppedReason.toLowerCase().includes('intolerance'));
              return (
                <div key={i} className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs shadow-2xs ${
                  isDocStop
                    ? 'bg-blue-50/90 border-blue-200 text-blue-950'
                    : 'bg-rose-50/90 border-rose-200 text-rose-950'
                }`}>
                  <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded uppercase ${
                    isDocStop ? 'bg-blue-600 text-white' : 'bg-rose-600 text-white'
                  }`}>
                    {isDocStop ? '🩺 Doctor Stopped' : '⛔ Adverse Reaction'}
                  </span>
                  <span className={`font-bold line-through ${isDocStop ? 'text-blue-900' : 'text-rose-900'}`}>{sm.name}</span>
                  <span className="text-[10.5px] text-slate-600 font-medium">
                    &bull; {sm.stoppedReason || (isDocStop ? 'Fever subsided / Course completed' : 'Adverse reaction')}
                    {sm.stoppedBy ? ` (${sm.stoppedBy})` : ''}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          SECTION 2: TODAY'S ACTIVE ORDERS (TOP STACK — EXCEL TABLE)
      ══════════════════════════════════════════════════════════════════ */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden">
        {/* Header Toolbar */}
        <div className="px-4 py-2.5 bg-[#f8fafc] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
              {isViewingToday ? "⚡ Today's Round Orders (Active Stack)" : `📋 Orders for Round (${selectedRoundDate})`}
            </span>
            <span className="font-mono font-bold text-[11px] bg-blue-50 text-blue-700 px-2 py-0.5 rounded border border-blue-200">
              {selectedRoundDate}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {isViewingToday && (todayPrescriptions.length > 0 || todayInvestigations.length > 0) && (
              <button
                type="button"
                onClick={handleClearTodayOrders}
                className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer transition shadow-2xs"
                title="Clear all active orders for today's round"
              >
                <Trash2 size={11} />
                <span>Clear Stack</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenInvestigation}
              className="px-3 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition shadow-2xs"
            >
              <Activity size={13} className="text-blue-600" />
              <span>+ Investigation</span>
              {todayInvestigations.length > 0 && (
                <span className="ml-1 px-1.5 py-0 bg-blue-600 text-white rounded-full text-[10px] font-bold">
                  {todayInvestigations.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onOpenPrescription}
              className="px-3 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition shadow-2xs"
            >
              <Pill size={13} className="text-emerald-600" />
              <span>+ Medication</span>
              {todayPrescriptions.length > 0 && (
                <span className="ml-1 px-1.5 py-0 bg-emerald-600 text-white rounded-full text-[10px] font-bold">
                  {todayPrescriptions.length}
                </span>
              )}
            </button>
            {isViewingToday && allHistoricalMeds.length > 0 && (
              <button
                type="button"
                onClick={handleReorderAllMedsForToday}
                className="px-3 py-1 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition shadow-2xs"
                title="Copy all previous medications into today's round"
              >
                <RefreshCw size={12} className="text-slate-600" />
                <span>Continue Past Meds</span>
              </button>
            )}
            {!isViewingToday && (
              <button
                type="button"
                onClick={() => setSelectedRoundDate(todayDateStr)}
                className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer transition shadow-xs"
              >
                <span>➜ Today</span>
              </button>
            )}
          </div>
        </div>

        {/* Excel Grid for Today's Prescriptions */}
        <div className="border-b border-slate-200">
          <div className="px-4 py-2 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-slate-700 uppercase text-[11px] flex items-center gap-1.5">
                <Pill size={13} className="text-blue-600" />
                Today's Prescriptions ({todayPrescriptions.length})
              </span>
            </div>
          </div>

          {todayPrescriptions.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#f1f5f9] border-b border-slate-200 text-slate-700 font-bold text-[11px] uppercase tracking-wider select-none sticky top-0 z-10 shadow-2xs">
                  <tr className="divide-x divide-slate-200">
                    <th className="py-2 px-3 text-center w-10 whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1">
                        <span>#</span>
                        <ArrowUpDown size={9} className="opacity-40" />
                      </div>
                    </th>
                    <th className="py-2 px-3 min-w-[150px] whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <span>Medicine Name</span>
                        <ArrowUpDown size={9} className="opacity-40" />
                      </div>
                    </th>
                    <th className="py-2 px-3 text-center w-24 whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1">
                        <span>Dosage</span>
                        <ArrowUpDown size={9} className="opacity-40" />
                      </div>
                    </th>
                    <th className="py-2 px-3 text-center w-20 whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1">
                        <span>Route</span>
                        <ArrowUpDown size={9} className="opacity-40" />
                      </div>
                    </th>
                    <th className="py-2 px-3 text-center w-28 whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1">
                        <span>Frequency</span>
                        <ArrowUpDown size={9} className="opacity-40" />
                      </div>
                    </th>
                    <th className="py-2 px-3 min-w-[140px] whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <span>Instructions</span>
                        <ArrowUpDown size={9} className="opacity-40" />
                      </div>
                    </th>
                    <th className="py-2 px-3 text-center w-28 whitespace-nowrap">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {todayPrescriptions.map((m: any, idx: number) => {
                    const name = m.name || m.medicineName || 'Medication';
                    const dose = m.dosage || m.dose || '1 Tab';
                    const freq = m.frequency || m.interval || '1-0-0';
                    const route = m.route || 'Oral';
                    const dur = m.duration ? (String(m.duration).includes('d') || String(m.duration).includes('x') ? m.duration : `${m.duration}d`) : '1d';
                    const instr = m.instructions || m.instruction || '—';
                    const normKey = normalizeDrugKey(name);
                    const stoppedInfo = stoppedMedsMap.get(normKey);
                    const isStopped = m.status === 'STOPPED' || !!m.stoppedReason || !!stoppedInfo;
                    const isDocStop = m.stopType === 'DOCTOR_STOP' || stoppedInfo?.stopType === 'DOCTOR_STOP' || (m.stoppedReason && !m.stoppedReason.toLowerCase().includes('reaction') && !m.stoppedReason.toLowerCase().includes('allergic') && !m.stoppedReason.toLowerCase().includes('intolerance')) || (stoppedInfo?.stoppedReason && !stoppedInfo.stoppedReason.toLowerCase().includes('reaction') && !stoppedInfo.stoppedReason.toLowerCase().includes('allergic') && !stoppedInfo.stoppedReason.toLowerCase().includes('intolerance'));
                    const stoppedReason = m.stoppedReason || stoppedInfo?.stoppedReason || (isDocStop ? 'Fever subsided / Course completed' : 'Adverse reaction / intolerance');
                    const stoppedDate = m.stoppedDate || stoppedInfo?.stoppedDate || 'Recorded';
                    const stoppedBy = m.stoppedBy || stoppedInfo?.stoppedBy;
                    const replacementDrug = m.replacementDrug || stoppedInfo?.replacementDrug;

                    return (
                      <tr
                        key={idx}
                        className={`divide-x divide-slate-200 transition-colors ${
                          isStopped
                            ? (isDocStop ? 'bg-blue-50/60 border-l-4 border-blue-500' : 'bg-rose-50/70 border-l-4 border-rose-500')
                            : idx % 2 === 1
                            ? 'bg-slate-50/70 hover:bg-blue-50/50'
                            : 'bg-white hover:bg-blue-50/50'
                        }`}
                      >
                        <td className="py-2 px-3 text-center font-bold text-slate-500">{idx + 1}</td>
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {isStopped && (
                              <span className={`text-[9px] text-white font-bold px-1.5 py-0.5 rounded shadow-2xs ${
                                isDocStop ? 'bg-blue-600' : 'bg-red-600'
                              }`}>
                                {isDocStop ? 'STOPPED BY DOCTOR' : 'ADVERSE REACTION'}
                              </span>
                            )}
                            <span className={`font-bold ${isStopped ? (isDocStop ? 'line-through text-blue-900' : 'line-through text-red-800') : 'text-slate-900'}`}>{name}</span>
                          </div>
                          {isStopped && (
                            <div className={`mt-1 text-[10px] px-2 py-1 rounded border ${
                              isDocStop
                                ? 'text-blue-900 bg-blue-100/70 border-blue-200'
                                : 'text-red-700 bg-red-100/90 border-red-200'
                            }`}>
                              <div className="font-semibold">{isDocStop ? '🩺 Stopped by Doctor:' : '⛔ Adverse Reaction:'} {stoppedDate}</div>
                              <div>{isDocStop ? 'Clinical Reason:' : 'Reaction Details:'} "{stoppedReason}" {stoppedBy ? `• By ${stoppedBy}` : ''}</div>
                              {replacementDrug && (
                                <div className="text-emerald-700 font-bold mt-0.5">
                                  🔄 Replaced by: <span className="underline">{replacementDrug}</span>
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-1.5 px-2 text-center">
                          {!isStopped ? (
                            <input
                              type="text"
                              value={dose}
                              onChange={e => handleUpdatePrescriptionField(idx, 'dosage', e.target.value)}
                              className="w-20 px-1.5 py-0.5 text-center font-semibold text-slate-800 bg-white border border-slate-200 rounded text-xs focus:ring-1 focus:ring-blue-500 shadow-2xs"
                              title="Edit dosage"
                            />
                          ) : (
                            <span className="font-semibold text-slate-500">{dose}</span>
                          )}
                        </td>
                        <td className="py-1.5 px-2 text-center">
                          {!isStopped ? (
                            <select
                              value={route}
                              onChange={e => handleUpdatePrescriptionField(idx, 'route', e.target.value)}
                              className="px-1.5 py-0.5 text-center text-xs font-semibold bg-white border border-slate-200 rounded text-slate-700 focus:ring-1 focus:ring-blue-500 shadow-2xs cursor-pointer"
                              title="Change route"
                            >
                              <option value="Oral">Oral</option>
                              <option value="IV">IV</option>
                              <option value="IM">IM</option>
                              <option value="SC">SC</option>
                              <option value="Inhalation">Inhalation</option>
                              <option value="Topical">Topical</option>
                              <option value="Sublingual">Sublingual</option>
                              <option value="Eye Drops">Eye Drops</option>
                              <option value="Ear Drops">Ear Drops</option>
                              {!['Oral', 'IV', 'IM', 'SC', 'Inhalation', 'Topical', 'Sublingual', 'Eye Drops', 'Ear Drops'].includes(route) && (
                                <option value={route}>{route}</option>
                              )}
                            </select>
                          ) : (
                            <span className="px-2 py-0.5 bg-slate-100 text-slate-500 rounded text-[10px] font-semibold border border-slate-200">
                              {route}
                            </span>
                          )}
                        </td>
                        <td className="py-1.5 px-2 text-center">
                          {!isStopped ? (
                            <select
                              value={freq}
                              onChange={e => handleUpdatePrescriptionField(idx, 'frequency', e.target.value)}
                              className="px-1.5 py-0.5 text-center font-mono font-bold text-xs text-blue-700 bg-white border border-slate-200 rounded focus:ring-1 focus:ring-blue-500 shadow-2xs cursor-pointer"
                              title="Change frequency"
                            >
                              <option value="1-0-0">1-0-0</option>
                              <option value="0-1-0">0-1-0</option>
                              <option value="0-0-1">0-0-1</option>
                              <option value="1-0-1">1-0-1</option>
                              <option value="1-1-1">1-1-1</option>
                              <option value="1-1-1-1">1-1-1-1</option>
                              <option value="SOS">SOS</option>
                              <option value="STAT">STAT</option>
                              <option value="Q4H">Q4H</option>
                              <option value="Q6H">Q6H</option>
                              <option value="Q8H">Q8H</option>
                              <option value="Q12H">Q12H</option>
                              <option value="OD">OD</option>
                              <option value="BD">BD</option>
                              <option value="TID">TID</option>
                              <option value="QID">QID</option>
                              {!['1-0-0', '0-1-0', '0-0-1', '1-0-1', '1-1-1', '1-1-1-1', 'SOS', 'STAT', 'Q4H', 'Q6H', 'Q8H', 'Q12H', 'OD', 'BD', 'TID', 'QID'].includes(freq) && (
                                <option value={freq}>{freq}</option>
                              )}
                            </select>
                          ) : (
                            <span className="font-mono font-bold text-slate-500">{freq}</span>
                          )}
                        </td>
                        <td className="py-1.5 px-2">
                          {!isStopped ? (
                            <input
                              type="text"
                              value={instr === '—' ? '' : instr}
                              onChange={e => handleUpdatePrescriptionField(idx, 'instructions', e.target.value)}
                              placeholder="e.g. After food"
                              className="w-full px-2 py-0.5 text-xs text-slate-700 bg-white border border-slate-200 rounded focus:ring-1 focus:ring-blue-500 shadow-2xs"
                              title="Edit instructions"
                            />
                          ) : (
                            <span className="text-slate-500 text-xs">{instr}</span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            {!isStopped ? (
                              <button
                                type="button"
                                onClick={() => {
                                  if (onOpenStopMedModal) {
                                    onOpenStopMedModal(idx, name, 'RH007');
                                  }
                                }}
                                className="px-1.5 py-0.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 rounded text-[10px] font-bold transition cursor-pointer"
                                title="Stop medication due to adverse reaction / intolerance / allergy"
                              >
                                ⛔ Stop / Reaction
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  if (onResumeMedication) {
                                    onResumeMedication(name);
                                  } else {
                                    const next = [...todayPrescriptions];
                                    next[idx] = {
                                      ...next[idx],
                                      status: 'ACTIVE',
                                      stoppedDate: undefined,
                                      stoppedReason: undefined,
                                      replacementDrug: undefined,
                                      stoppedBy: undefined
                                    };
                                    updateField('prescriptions', next);
                                    toast.info(`Restored ${name} to active.`);
                                  }
                                }}
                                className="px-1.5 py-0.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded text-[10px] font-bold transition cursor-pointer"
                                title="Restore to Active across all forms"
                              >
                                Resume
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => updateField('prescriptions', todayPrescriptions.filter((_: any, i: number) => i !== idx))}
                              className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition cursor-pointer"
                              title="Delete row"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-3 px-4 text-xs text-slate-500 bg-slate-50/50 flex items-center justify-between">
              <span>No medications added for {selectedRoundDate}.</span>
              <button
                type="button"
                onClick={onOpenPrescription}
                className="text-[11px] font-bold text-blue-700 hover:text-blue-900 hover:underline cursor-pointer"
              >
                + Add Medicine
              </button>
            </div>
          )}
        </div>

        {/* Excel Grid for Today's Investigations */}
        <div>
          <div className="px-4 py-2 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between text-xs">
            <span className="font-bold text-slate-700 uppercase text-[11px] flex items-center gap-1.5">
              <Activity size={13} className="text-blue-600" />
              Today's Investigations ({todayInvestigations.length})
            </span>
            <span className="text-[10px] text-slate-500 font-medium">Syncs to RH/030 Diagnostics Log</span>
          </div>

          {todayInvestigations.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#f1f5f9] border-b border-slate-200 text-slate-700 font-bold text-[11px] uppercase tracking-wider select-none sticky top-0 z-10 shadow-2xs">
                  <tr className="divide-x divide-slate-200">
                    <th className="py-2 px-3 text-center w-10 whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1">
                        <span>#</span>
                        <ArrowUpDown size={9} className="opacity-40" />
                      </div>
                    </th>
                    <th className="py-2 px-3 min-w-[200px] whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <span>Investigation / Test Name</span>
                        <ArrowUpDown size={9} className="opacity-40" />
                      </div>
                    </th>
                    <th className="py-2 px-3 text-center w-36 whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1">
                        <span>Department</span>
                        <ArrowUpDown size={9} className="opacity-40" />
                      </div>
                    </th>
                    <th className="py-2 px-3 text-center w-24 whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1">
                        <span>Urgency</span>
                        <ArrowUpDown size={9} className="opacity-40" />
                      </div>
                    </th>
                    <th className="py-2 px-3 text-center w-16 whitespace-nowrap">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {todayInvestigations.map((t: any, idx: number) => {
                    const name = typeof t === 'string' ? t : (t.testName || t.name || t.service?.name || 'Lab Test');
                    const dept = typeof t === 'object' ? (t.category || t.department || 'Laboratory') : 'Laboratory';
                    const matchedDb = findMatchedDbDiags(name);
                    const specificMatch = typeof t === 'object' && t?.id
                      ? matchedDb.find((d: any) => d.id === t.id)
                      : undefined;
                    const unbilledMatch = matchedDb.find((d: any) => !isDbDiagLocked(d));
                    const isInvLocked = specificMatch
                      ? isDbDiagLocked(specificMatch)
                      : (matchedDb.length > 0 && !unbilledMatch);
                    return (
                      <tr
                        key={idx}
                        className={`divide-x divide-slate-200 transition-colors ${
                          idx % 2 === 1 ? 'bg-slate-50/70 hover:bg-blue-50/50' : 'bg-white hover:bg-blue-50/50'
                        }`}
                      >
                        <td className="py-2 px-3 text-center font-bold text-slate-500">{idx + 1}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">{name}</td>
                        <td className="py-2 px-3 text-center">
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[10px] font-semibold border border-slate-200">
                            {dept}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-center font-semibold text-blue-700">Routine</td>
                        <td className="py-2 px-3 text-center">
                          <button
                            type="button"
                            onClick={async () => {
                              if (isInvLocked) {
                                toast.error(`Cannot delete "${name}": it is already billed or processed.`);
                                return;
                              }
                              if (onDeleteInvestigation) {
                                const targetId = specificMatch?.id || unbilledMatch?.id;
                                await onDeleteInvestigation(name, targetId ? [targetId] : undefined, {
                                  rowIdx: idx,
                                  roundDate: selectedRoundDate,
                                  removeAllOccurrences: false
                                });
                                return;
                              }
                              const nextInvs = todayInvestigations.filter((_: any, i: number) => i !== idx);
                              if (isViewingToday) {
                                updateField('investigations', nextInvs);
                              } else {
                                const updatedDaily = { ...dailyRounds };
                                updatedDaily[selectedRoundDate] = {
                                  ...(updatedDaily[selectedRoundDate] || { dateStr: selectedRoundDate }),
                                  investigations: nextInvs
                                };
                                updateField('dailyRounds', updatedDaily);
                              }
                            }}
                            className={`p-1 rounded transition ${
                              isInvLocked
                                ? 'text-amber-600 bg-amber-50/70 cursor-not-allowed'
                                : 'text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer'
                            }`}
                            title={isInvLocked ? 'Already billed — cannot delete' : 'Remove test'}
                          >
                            {isInvLocked ? <Lock size={13} /> : <Trash2 size={13} />}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-3 px-4 text-xs text-slate-500 bg-slate-50/50 flex items-center justify-between">
              <span>No investigations ordered for {selectedRoundDate}.</span>
              <button
                type="button"
                onClick={onOpenInvestigation}
                className="text-[11px] font-bold text-blue-700 hover:text-blue-900 hover:underline cursor-pointer"
              >
                + Add Test
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          SECTION 3: INPATIENT MEDICATIONS HISTORY (CLEAN TABLE THEME)
      ══════════════════════════════════════════════════════════════════ */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden">
        {/* Header Bar */}
        <div className="px-4 py-2.5 bg-[#f8fafc] border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Pill size={14} className="text-blue-600" />
            <span className="font-bold text-xs uppercase tracking-wider text-slate-800">
              Prescribed Inpatient Medication History
            </span>
            <span className="text-[11px] font-mono font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded border border-blue-200">
              {allHistoricalMeds.length} Items &bull; {sortedMedDates.length} Date Bundle(s)
            </span>
          </div>

          <div className="flex items-center gap-2">
            {sortedMedDates.length > 0 && (
              <button
                type="button"
                onClick={toggleAllMeds}
                className="text-[11px] font-semibold text-slate-700 hover:text-slate-900 bg-white border border-slate-200 hover:border-slate-300 px-2.5 py-1 rounded-md transition cursor-pointer shadow-2xs flex items-center gap-1"
                title="Expand or collapse all date bundles"
              >
                {areAllMedsExpanded ? (
                  <>
                    <ChevronDown size={12} className="text-slate-500" />
                    <span>Collapse All Dates</span>
                  </>
                ) : (
                  <>
                    <ChevronRight size={12} className="text-slate-500" />
                    <span>Expand All Dates</span>
                  </>
                )}
              </button>
            )}
            <span className="text-[11px] text-slate-500 hidden sm:inline">
              Bundled by Round Date
            </span>
          </div>
        </div>

        {sortedMedDates.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#f1f5f9] border-b border-slate-200 text-slate-700 font-bold text-[11px] uppercase tracking-wider select-none sticky top-0 z-10 shadow-2xs">
                <tr className="divide-x divide-slate-200">
                  <th className="py-2.5 px-3 w-10 text-center whitespace-nowrap">
                    <div className="flex items-center justify-center gap-1">
                      <span>#</span>
                      <ArrowUpDown size={9} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 w-32 whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      <span>Date</span>
                      <ArrowUpDown size={9} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 w-44 whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      <span>Particulars / Round</span>
                      <ArrowUpDown size={9} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 w-28 text-center whitespace-nowrap">
                    <div className="flex items-center justify-center gap-1">
                      <span>Count</span>
                      <ArrowUpDown size={9} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 min-w-[220px] whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      <span>Medicines Summary</span>
                      <ArrowUpDown size={9} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 w-56 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {sortedMedDates.map((dStr: string, rowIdx: number) => {
                  const items: any[] = medsGroupedByDate[dStr] || [];
                  const isExpanded = !!expandedMedDates[dStr];

                  return (
                    <React.Fragment key={dStr}>
                      <tr
                        onClick={() => toggleMedDate(dStr)}
                        className={`divide-x divide-slate-200 cursor-pointer select-none transition-colors ${
                          isExpanded
                            ? 'bg-blue-50/70 font-semibold text-slate-900'
                            : rowIdx % 2 === 1
                            ? 'bg-slate-50/70 hover:bg-blue-50/50'
                            : 'bg-white hover:bg-blue-50/50'
                        }`}
                      >
                        <td className="py-2 px-3 text-center text-slate-400">
                          {isExpanded ? (
                            <ChevronDown size={13} className="inline text-blue-600" />
                          ) : (
                            <ChevronRight size={13} className="inline text-slate-400" />
                          )}
                        </td>
                        <td className="py-2 px-3 font-mono font-bold text-slate-800 whitespace-nowrap">
                          <span className="flex items-center gap-1.5">
                            <Calendar size={12} className="text-blue-600" />
                            {dStr}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-medium text-slate-700 whitespace-nowrap">
                          Physician Daily Round
                        </td>
                        <td className="py-2 px-3 text-center whitespace-nowrap">
                          <span className="text-[10px] font-mono font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded border border-blue-200 shadow-2xs">
                            {items.length} {items.length === 1 ? 'Med' : 'Meds'}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-slate-600 font-normal">
                          <span className="truncate block max-w-lg" title={items.map(m => m.name).join(', ')}>
                            {items.map(m => m.name).join(', ')}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => toggleMedDate(dStr)}
                              className="text-[11px] font-medium text-slate-500 hover:text-blue-700 hover:underline cursor-pointer"
                            >
                              {isExpanded ? 'Hide' : 'Details ▾'}
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Expanded Sub-ledger Details for this Date */}
                      {isExpanded && (
                        <tr>
                          <td colSpan={6} className="p-0 bg-slate-50/70 border-b border-slate-200">
                            <div className="p-3 pl-8 bg-slate-50/80">
                              <div className="border border-slate-200 rounded-md overflow-hidden shadow-2xs bg-white">
                                <table className="w-full text-left text-[11px] border-collapse">
                                  <thead className="bg-[#f1f5f9] border-b border-slate-200 text-slate-700 font-bold text-[10.5px] uppercase select-none">
                                    <tr className="divide-x divide-slate-200">
                                      <th className="py-2 px-2.5 text-center w-8 whitespace-nowrap">
                                        <div className="flex items-center justify-center gap-0.5">
                                          <span>#</span>
                                          <ArrowUpDown size={8} className="opacity-40" />
                                        </div>
                                      </th>
                                      <th className="py-2 px-2.5 min-w-[150px] whitespace-nowrap">
                                        <div className="flex items-center gap-1">
                                          <span>Medicine Name</span>
                                          <ArrowUpDown size={8} className="opacity-40" />
                                        </div>
                                      </th>
                                      <th className="py-2 px-2.5 text-center w-20 whitespace-nowrap">
                                        <div className="flex items-center justify-center gap-1">
                                          <span>Dosage</span>
                                          <ArrowUpDown size={8} className="opacity-40" />
                                        </div>
                                      </th>
                                      <th className="py-2 px-2.5 text-center w-16 whitespace-nowrap">
                                        <div className="flex items-center justify-center gap-1">
                                          <span>Route</span>
                                          <ArrowUpDown size={8} className="opacity-40" />
                                        </div>
                                      </th>
                                      <th className="py-2 px-2.5 text-center w-24 whitespace-nowrap">
                                        <div className="flex items-center justify-center gap-1">
                                          <span>Frequency</span>
                                          <ArrowUpDown size={8} className="opacity-40" />
                                        </div>
                                      </th>
                                      <th className="py-2 px-2.5 text-center w-16 whitespace-nowrap">
                                        <div className="flex items-center justify-center gap-1">
                                          <span>Duration</span>
                                          <ArrowUpDown size={8} className="opacity-40" />
                                        </div>
                                      </th>
                                      <th className="py-2 px-2.5 min-w-[140px] whitespace-nowrap">
                                        <div className="flex items-center gap-1">
                                          <span>Instructions</span>
                                          <ArrowUpDown size={8} className="opacity-40" />
                                        </div>
                                      </th>
                                      <th className="py-2 px-2.5 text-center min-w-[120px] whitespace-nowrap">
                                        <div className="flex items-center justify-center gap-1">
                                          <span>Prescribed By</span>
                                          <ArrowUpDown size={8} className="opacity-40" />
                                        </div>
                                      </th>
                                      <th className="py-2 px-2.5 text-center w-24 whitespace-nowrap">Action</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-200 bg-white">
                                    {items.map((m: any, idx: number) => {
                                      const alreadyAddedToday = todayPrescriptions.some(
                                        (t: any) => (t.name || t.medicineName || '').toLowerCase() === m.name.toLowerCase()
                                      );

                                      return (
                                        <tr
                                          key={idx}
                                          className={`divide-x divide-slate-200 transition-colors ${
                                            idx % 2 === 1 ? 'bg-slate-50/70 hover:bg-blue-50/50' : 'bg-white hover:bg-blue-50/50'
                                          }`}
                                        >
                                          <td className="py-2 px-2.5 text-center font-bold text-slate-400">{idx + 1}</td>
                                          <td className="py-2 px-2.5 font-bold">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                              {(m.status === 'STOPPED' || !!m.stoppedReason || stoppedMedsMap.has(normalizeDrugKey(m.name))) && (
                                                <span className="text-[8.5px] bg-red-600 text-white font-black px-1.5 py-0.2 rounded shadow-2xs">
                                                  STOPPED
                                                </span>
                                              )}
                                              <span className={(m.status === 'STOPPED' || !!m.stoppedReason || stoppedMedsMap.has(normalizeDrugKey(m.name))) ? 'line-through text-red-800' : 'text-slate-900'}>
                                                {m.name}
                                              </span>
                                            </div>
                                          </td>
                                          <td className="py-2 px-2.5 text-center font-semibold text-slate-700">{m.dosage}</td>
                                          <td className="py-2 px-2.5 text-center">
                                            <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[9.5px] font-semibold border border-slate-200">
                                              {m.route}
                                            </span>
                                          </td>
                                          <td className="py-2 px-2.5 text-center font-mono font-bold text-blue-700 bg-blue-50/30">
                                            {m.frequency}
                                          </td>
                                          <td className="py-2 px-2.5 text-center font-medium text-slate-600">{m.duration}</td>
                                          <td className="py-2 px-2.5 text-slate-600">{m.instructions}</td>
                                          <td className="py-2 px-2.5 text-center font-medium text-slate-700">{m.prescribedBy}</td>
                                          <td className="py-2 px-2.5 text-center">
                                            {alreadyAddedToday ? (
                                              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded inline-block">
                                                ✓ In Today
                                              </span>
                                            ) : (
                                              <div className="flex items-center gap-1 justify-center">
                                                <button
                                                  type="button"
                                                  onClick={() => handleReorderMedForToday(m, '2d')}
                                                  className="text-[10px] font-bold text-blue-700 hover:text-white hover:bg-blue-600 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded transition cursor-pointer shadow-2xs whitespace-nowrap"
                                                  title="Prescribe for 2 Days starting today"
                                                >
                                                  + 2d
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => handleReorderMedForToday(m, m.duration || '1d')}
                                                  className="text-[10px] font-bold text-slate-700 hover:text-slate-900 bg-white border border-slate-200 px-2 py-0.5 rounded transition cursor-pointer shadow-2xs whitespace-nowrap"
                                                  title="Re-order with original duration"
                                                >
                                                  + 1d
                                                </button>
                                              </div>
                                            )}
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-4 px-4 text-center text-xs text-slate-500 italic bg-slate-50/50">
            No medication history recorded yet.
          </div>
        )}
      </div>

      {/* ─────────────────────────────────────────────────────────────
          SECTION 4: DIAGNOSTIC INVESTIGATIONS HISTORY (CLEAN TABLE THEME)
      ───────────────────────────────────────────────────────────── */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden">
        {/* Header Bar */}
        <div className="px-4 py-2.5 bg-[#f8fafc] border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Activity size={14} className="text-blue-600" />
            <span className="font-bold text-slate-800 text-xs uppercase tracking-wider">
              Diagnostic Investigations History
            </span>
            <span className="text-[11px] font-mono font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded border border-blue-200">
              {allHistoricalDiags.length} Items &bull; {sortedDiagDates.length} Date Bundle(s)
            </span>
          </div>

          <div className="flex items-center gap-2">
            {sortedDiagDates.length > 0 && (
              <button
                type="button"
                onClick={toggleAllDiags}
                className="text-[11px] font-semibold text-slate-700 hover:text-slate-900 bg-white border border-slate-200 hover:border-slate-300 px-2.5 py-1 rounded-md transition cursor-pointer shadow-2xs flex items-center gap-1"
                title="Expand or collapse all date bundles"
              >
                {areAllDiagsExpanded ? (
                  <>
                    <ChevronDown size={12} className="text-slate-500" />
                    <span>Collapse All Dates</span>
                  </>
                ) : (
                  <>
                    <ChevronRight size={12} className="text-slate-500" />
                    <span>Expand All Dates</span>
                  </>
                )}
              </button>
            )}
            <span className="text-[11px] text-slate-500 hidden sm:inline">
              Mapped to RH/030 Lab Log
            </span>
          </div>
        </div>

        {sortedDiagDates.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#f1f5f9] border-b border-slate-200 text-slate-700 font-bold text-[11px] uppercase tracking-wider select-none sticky top-0 z-10 shadow-2xs">
                <tr className="divide-x divide-slate-200">
                  <th className="py-2.5 px-3 w-10 text-center whitespace-nowrap">
                    <div className="flex items-center justify-center gap-1">
                      <span>#</span>
                      <ArrowUpDown size={9} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 w-32 whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      <span>Date</span>
                      <ArrowUpDown size={9} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 w-44 whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      <span>Particulars / Order</span>
                      <ArrowUpDown size={9} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 w-28 text-center whitespace-nowrap">
                    <div className="flex items-center justify-center gap-1">
                      <span>Count</span>
                      <ArrowUpDown size={9} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 min-w-[220px] whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      <span>Investigations Summary</span>
                      <ArrowUpDown size={9} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 w-28 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {sortedDiagDates.map((dStr: string, rowIdx: number) => {
                  const items: any[] = diagsGroupedByDate[dStr] || [];
                  const isExpanded = !!expandedDiagDates[dStr];

                  return (
                    <React.Fragment key={dStr}>
                      <tr
                        onClick={() => toggleDiagDate(dStr)}
                        className={`divide-x divide-slate-200 cursor-pointer select-none transition-colors ${
                          isExpanded
                            ? 'bg-blue-50/70 font-semibold text-slate-900'
                            : rowIdx % 2 === 1
                            ? 'bg-slate-50/70 hover:bg-blue-50/50'
                            : 'bg-white hover:bg-blue-50/50'
                        }`}
                      >
                        <td className="py-2 px-3 text-center text-slate-400">
                          {isExpanded ? (
                            <ChevronDown size={13} className="inline text-blue-600" />
                          ) : (
                            <ChevronRight size={13} className="inline text-slate-400" />
                          )}
                        </td>
                        <td className="py-2 px-3 font-mono font-bold text-slate-800 whitespace-nowrap">
                          <span className="flex items-center gap-1.5">
                            <Calendar size={12} className="text-blue-600" />
                            {dStr}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-medium text-slate-700 whitespace-nowrap">
                          Diagnostic Orders
                        </td>
                        <td className="py-2 px-3 text-center whitespace-nowrap">
                          <span className="text-[10px] font-mono font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded border border-blue-200 shadow-2xs">
                            {items.length} {items.length === 1 ? 'Test' : 'Tests'}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-slate-600 font-normal">
                          <span className="truncate block max-w-lg" title={items.map(t => t.name).join(', ')}>
                            {items.map(t => t.name).join(', ')}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => toggleDiagDate(dStr)}
                            className="text-[11px] font-medium text-slate-500 hover:text-blue-700 hover:underline cursor-pointer"
                          >
                            {isExpanded ? 'Hide' : 'Details ▾'}
                          </button>
                        </td>
                      </tr>

                      {/* Expanded Sub-ledger Details for this Date */}
                      {isExpanded && (
                        <tr>
                          <td colSpan={6} className="p-0 bg-slate-50/70 border-b border-slate-200">
                            <div className="p-3 pl-8 bg-slate-50/80">
                              <div className="border border-slate-200 rounded-md overflow-hidden shadow-2xs bg-white">
                                <table className="w-full text-left text-[11px] border-collapse">
                                  <thead className="bg-[#f1f5f9] border-b border-slate-200 text-slate-700 font-bold text-[10.5px] uppercase select-none">
                                    <tr className="divide-x divide-slate-200">
                                      <th className="py-2 px-2.5 text-center w-8 whitespace-nowrap">
                                        <div className="flex items-center justify-center gap-0.5">
                                          <span>#</span>
                                          <ArrowUpDown size={8} className="opacity-40" />
                                        </div>
                                      </th>
                                      <th className="py-2 px-2.5 min-w-[200px] whitespace-nowrap">
                                        <div className="flex items-center gap-1">
                                          <span>Investigation / Test Name</span>
                                          <ArrowUpDown size={8} className="opacity-40" />
                                        </div>
                                      </th>
                                      <th className="py-2 px-2.5 text-center w-36 whitespace-nowrap">
                                        <div className="flex items-center justify-center gap-1">
                                          <span>Department</span>
                                          <ArrowUpDown size={8} className="opacity-40" />
                                        </div>
                                      </th>
                                      <th className="py-2 px-2.5 text-center w-28 whitespace-nowrap">
                                        <div className="flex items-center justify-center gap-1">
                                          <span>Urgency</span>
                                          <ArrowUpDown size={8} className="opacity-40" />
                                        </div>
                                      </th>
                                      <th className="py-2 px-2.5 text-center w-28 whitespace-nowrap">Status</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-200 bg-white">
                                    {items.map((t: any, idx: number) => (
                                      <tr
                                        key={idx}
                                        className={`divide-x divide-slate-200 transition-colors ${
                                          idx % 2 === 1 ? 'bg-slate-50/70 hover:bg-blue-50/50' : 'bg-white hover:bg-blue-50/50'
                                        }`}
                                      >
                                        <td className="py-2 px-2.5 text-center font-bold text-slate-400">{idx + 1}</td>
                                        <td className="py-2 px-2.5 font-bold text-slate-900">{t.name}</td>
                                        <td className="py-2 px-2.5 text-center">
                                          <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[9.5px] font-semibold border border-slate-200">
                                            {t.category}
                                          </span>
                                        </td>
                                        <td className="py-2 px-2.5 text-center font-semibold text-blue-700">{t.urgency}</td>
                                        <td className="py-2 px-2.5 text-center">
                                          <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded text-[9.5px] font-bold border border-emerald-200">
                                            Logged
                                          </span>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-4 px-4 text-center text-xs text-slate-500 italic bg-slate-50/50">
            No diagnostic investigations recorded yet.
          </div>
        )}
      </div>

    </div>
  );
}

// ------------------------------------------------------------------------------------------------
// INTERACTIVE CLINICAL EDITORS
// ------------------------------------------------------------------------------------------------
