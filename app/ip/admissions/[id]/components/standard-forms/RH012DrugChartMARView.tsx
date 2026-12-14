import React, { useState, useMemo, useEffect } from 'react';
import {
  Calendar, Clock, Check, Plus, Trash2, Edit3, ShieldAlert,
  AlertCircle, AlertTriangle, FileText, Printer, CheckCircle2,
  RefreshCw, PenTool, Sparkles, ChevronLeft, ChevronRight,
  Info, ExternalLink, X, HeartPulse, User, Pill, ArrowRight,
  CheckCheck, Layers, ShieldCheck, Zap, Droplets, Lock, ArrowUpDown, Pencil
} from 'lucide-react';
import { toast } from 'sonner';
import { formatDate } from '@/lib/utils/format';
import { getHospitalCurrentTime } from '@/lib/utils/time';

export interface RH012DrugChartMARViewProps {
  data: Record<string, any>;
  updateField: (key: string, value: any) => void;
  admission: any;
  completedBy?: string;
  doctors?: any[];
  nurses?: any[];
  employees?: any[];
  liveAdmissionMeds?: any[];
  savedFormsMap?: Record<string, any>;
  onOpenSignatureModal?: (role: 'NURSE' | 'DOCTOR' | 'INCHARGE' | 'DUTY_NURSE', title: string, nurseName?: string) => void;
  onOpenStopMedModal?: (medIndex: number, medName: string, source: 'RH007' | 'RH012') => void;
  onOpenPrescription?: () => void;
  onResumeMedication?: (medName: string) => void;
  onDeleteMedication?: (medName: string) => void;
}

export default function RH012DrugChartMARView({
  data,
  updateField,
  admission,
  completedBy = '',
  doctors = [],
  nurses = [],
  employees = [],
  liveAdmissionMeds = [],
  savedFormsMap = {},
  onOpenSignatureModal,
  onOpenStopMedModal,
  onOpenPrescription,
  onResumeMedication,
  onDeleteMedication
}: RH012DrugChartMARViewProps) {
      const medications: any[] = Array.isArray(data.medications) ? data.medications : [];

      const getAdmissionBaseDate = (): Date => {
        if (admission?.admissionDate) {
          const d = new Date(admission.admissionDate);
          if (!isNaN(d.getTime())) return d;
        }
        if (admission?.createdAt) {
          const d = new Date(admission.createdAt);
          if (!isNaN(d.getTime())) return d;
        }
        return new Date();
      };

      const formatYMD = (d: Date): string => {
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
      };

      const addDays = (base: Date, days: number): Date => {
        const d = new Date(base);
        d.setDate(d.getDate() + days);
        return d;
      };

      const baseDate = getAdmissionBaseDate();
      const baseDateYmd = formatYMD(baseDate);
      const todayObj = new Date();
      const todayYmd = formatYMD(todayObj);

      // Hospital Stay Day Number (e.g. Day 1 on admission date, Day 7 today, etc.)
      const todayDayNum = Math.max(
        1,
        Math.floor((new Date(todayYmd).getTime() - new Date(baseDateYmd).getTime()) / (1000 * 60 * 60 * 24)) + 1
      );

      const marDates = data.marDates || {};

      const getDayDate = (dayNum: number): string => {
        const key = `day${dayNum}Date`;
        if (marDates[key]) return marDates[key];
        return formatYMD(addDays(baseDate, dayNum - 1));
      };

      const updateMarDate = (key: string, val: string) => {
        const next = { ...marDates, [key]: val };
        updateField('marDates', next);
      };

      // ── Clinical Date Helpers for Dynamic MAR Scheduling ──
      const admissionDateStr = formatDate(admission?.admissionDate || admission?.createdAt || '04/11/2026');

      const normalizeToDateOnly = (dateVal: any): string => {
        if (!dateVal) return '';
        if (dateVal instanceof Date && !isNaN(dateVal.getTime())) {
          const y = dateVal.getFullYear();
          const m = String(dateVal.getMonth() + 1).padStart(2, '0');
          const d = String(dateVal.getDate()).padStart(2, '0');
          return `${y}-${m}-${d}`;
        }
        const s = String(dateVal).trim();
        const ymd = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
        if (ymd) {
          const y = ymd[1];
          const m = String(parseInt(ymd[2], 10)).padStart(2, '0');
          const d = String(parseInt(ymd[3], 10)).padStart(2, '0');
          return `${y}-${m}-${d}`;
        }
        const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
        if (dmy) {
          const d = String(parseInt(dmy[1], 10)).padStart(2, '0');
          const m = String(parseInt(dmy[2], 10)).padStart(2, '0');
          const y = dmy[3];
          return `${y}-${m}-${d}`;
        }
        const parsed = new Date(s);
        if (!isNaN(parsed.getTime())) {
          const y = parsed.getFullYear();
          const m = String(parsed.getMonth() + 1).padStart(2, '0');
          const d = String(parsed.getDate()).padStart(2, '0');
          return `${y}-${m}-${d}`;
        }
        return '';
      };

      const parseDurationDays = (dur: any): number => {
        if (!dur) return 1;
        const s = String(dur).toLowerCase();
        const m = s.match(/(\d+)/);
        if (m) {
          const num = parseInt(m[1], 10);
          if (s.includes('week')) return num * 7;
          if (s.includes('month')) return num * 30;
          return Math.max(1, num);
        }
        return 1;
      };

      // Dynamically enrich medications with prescribed startDate, duration, and end date
      const enrichedMedications = medications.map((med: any, idx: number) => {
        const nameKey = (med.name || med.medicineName || '').toLowerCase().trim();
        const normKey = nameKey.replace(/[^a-z0-9]/g, '');

        const dbMatch = Array.isArray(liveAdmissionMeds)
          ? liveAdmissionMeds.find((m: any) => (m.medicineName || m.name || '').toLowerCase().trim() === nameKey)
          : undefined;

        // Extract today's prescriptions from RH/007 (both root prescriptions and dailyRounds for today)
        const todayDateStr = formatDate(todayObj);
        const r7Data = savedFormsMap['RH/007']?.parsedData;
        const r7Prescriptions = Array.isArray(r7Data?.prescriptions) ? r7Data.prescriptions : [];
        const r7DailyToday = Array.isArray(r7Data?.dailyRounds?.[todayDateStr]?.prescriptions)
          ? r7Data.dailyRounds[todayDateStr].prescriptions
          : [];
        const allR7Today = [...r7Prescriptions, ...r7DailyToday];

        const r7Match = allR7Today.find((m: any) => {
          const k = (m.name || m.medicineName || '').toLowerCase().trim();
          return k === nameKey || (normKey && k.replace(/[^a-z0-9]/g, '') === normKey);
        });

        const r6Match = savedFormsMap['RH/006']?.parsedData?.prescriptions
          ? savedFormsMap['RH/006'].parsedData.prescriptions.find((m: any) => (m.name || m.medicineName || '').toLowerCase().trim() === nameKey)
          : undefined;
        const matched = dbMatch || r7Match || r6Match || {};

        const rawStart = med.startDate || matched.startDate || matched.createdAt || admission?.admissionDate || admission?.createdAt;
        const startYmd = normalizeToDateOnly(rawStart) || formatYMD(baseDate);

        // Inpatient MAR duration logic:
        // By standard hospital inpatient care, daily rounding orders are 1 Day ('1d') unless explicitly given a multi-day course by physician in RH/007.
        // OP modal's default 5-day duration ('5 days') must NOT spill into inpatient orders.
        let resolvedDuration = med.duration;
        const durStr = String(resolvedDuration || '').toLowerCase().trim();
        if (!durStr || durStr === '5 days' || durStr === 'x 5 days' || durStr === '5' || durStr.includes('5 day') || durStr.includes('5d') || durStr.includes('5')) {
          if (r7Match?.duration && !String(r7Match.duration).toLowerCase().includes('5')) {
            resolvedDuration = r7Match.duration;
          } else {
            resolvedDuration = '1d';
          }
        }
        const durationDays = parseDurationDays(resolvedDuration);

        const startDateObj = new Date(startYmd);
        const initialEndDateObj = addDays(startDateObj, durationDays - 1);
        let endYmd = formatYMD(initialEndDateObj);

        // If the medication was prescribed or re-ordered by the doctor today in RH/007,
        // extend endYmd to cover today's prescribed course so it is active today!
        if (r7Match && r7Match.status !== 'STOPPED') {
          const r7DurationDays = parseDurationDays(r7Match.duration || resolvedDuration || '1d');
          const r7StartDateObj = new Date(todayYmd);
          const r7EndDateObj = addDays(r7StartDateObj, r7DurationDays - 1);
          const r7EndYmd = formatYMD(r7EndDateObj);
          if (r7EndYmd > endYmd) {
            endYmd = r7EndYmd;
          }
        }

        return {
          ...med,
          _originalIndex: idx,
          startYmd,
          endYmd,
          duration: resolvedDuration,
          durationDays,
          startDateDisplay: formatDate(startYmd),
          endDateDisplay: formatDate(endYmd),
          prescribedBy: med.prescribedBy || matched.prescribedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor')
        };
      });

      const getMedStatusOnDate = (med: any, targetYmd: string) => {
        if (med.status === 'STOPPED') {
          const stoppedYmd = normalizeToDateOnly(med.stoppedDate);
          if (!stoppedYmd || targetYmd >= stoppedYmd) {
            return {
              active: false,
              code: 'STOPPED',
              badgeText: '⛔ Discontinued',
              detail: med.stoppedReason ? `Stopped: ${med.stoppedReason}` : 'Discontinued'
            };
          }
        }

        // Check if explicitly ordered in Daily Doctor Progress (RH/007) for target date
        const isExplicitlyOrderedOnTarget = (() => {
          const r7 = savedFormsMap['RH/007']?.parsedData;
          if (!r7) return false;
          const cleanName = (med.name || med.medicineName || '').toLowerCase().trim();
          const cleanNorm = cleanName.replace(/[^a-z0-9]/g, '');

          // 1. If target is today, check today's active round prescriptions
          if (targetYmd === todayYmd) {
            const todayDateStr = formatDate(todayObj);
            const todayMeds = [
              ...(Array.isArray(r7.prescriptions) ? r7.prescriptions : []),
              ...(Array.isArray(r7.dailyRounds?.[todayDateStr]?.prescriptions) ? r7.dailyRounds[todayDateStr].prescriptions : [])
            ];
            return todayMeds.some((p: any) => {
              const pName = (p.name || p.medicineName || '').toLowerCase().trim();
              return (pName === cleanName || (cleanNorm && pName.replace(/[^a-z0-9]/g, '') === cleanNorm)) && p.status !== 'STOPPED';
            });
          }

          // 2. Check historical dailyRounds for target date
          const parts = targetYmd.split('-');
          const targetDmy = parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : '';
          const roundMeds = r7.dailyRounds?.[targetDmy]?.prescriptions;
          if (Array.isArray(roundMeds)) {
            return roundMeds.some((p: any) => {
              const pName = (p.name || p.medicineName || '').toLowerCase().trim();
              return (pName === cleanName || (cleanNorm && pName.replace(/[^a-z0-9]/g, '') === cleanNorm)) && p.status !== 'STOPPED';
            });
          }

          return false;
        })();

        if (isExplicitlyOrderedOnTarget && med.status !== 'STOPPED') {
          return {
            active: true,
            code: 'ACTIVE',
            badgeText: targetYmd === todayYmd ? 'Active Today' : 'Active (Ordered in Round)',
            detail: `Active: Ordered by Physician for ${targetYmd}`
          };
        }

        if (targetYmd < med.startYmd) {
          return {
            active: false,
            code: 'NOT_STARTED',
            badgeText: `Scheduled from ${med.startDateDisplay}`,
            detail: `Not active on this date (starts ${med.startDateDisplay})`
          };
        }

        if (targetYmd > med.endYmd) {
          return {
            active: false,
            code: 'COMPLETED',
            badgeText: `Ended ${med.endDateDisplay}`,
            detail: `Course completed on ${med.endDateDisplay}`
          };
        }

        return {
          active: true,
          code: 'ACTIVE',
          badgeText: 'Active Today',
          detail: `Active (${med.duration})`
        };
      };

      // Helper to parse dose timestamps from string/array (hoisted function)
      function parseDoses(val: any): string[] {
        if (!val) return [];
        if (Array.isArray(val)) return val.map(v => String(v).trim()).filter(Boolean);
        if (typeof val === 'string') {
          return val.split(',').map(s => s.trim()).filter(Boolean);
        }
        return [];
      }

      // Dynamic Timeline Calculation (Unlimited days, fully flexible to doctor orders & patient stay)
      let maxMedDayNum = todayDayNum;
      enrichedMedications.forEach((m: any) => {
        if (m.endYmd) {
          const diff = Math.floor((new Date(m.endYmd).getTime() - new Date(baseDateYmd).getTime()) / (1000 * 60 * 60 * 24)) + 1;
          if (diff > maxMedDayNum) maxMedDayNum = diff;
        }
      });
      // Base required days: show up to today + 1 (tomorrow's schedule), or max active medication day, min 7
      const baseDaysNeeded = Math.max(todayDayNum + 1, maxMedDayNum, 7);
      const customTotal = Number(data.customTotalDays || 0);
      const totalTimelineDays = customTotal > baseDaysNeeded ? customTotal : baseDaysNeeded;
      const timelineDays = Array.from({ length: totalTimelineDays }, (_, i) => i + 1);

      // Handle activeDay selection: if not set, or set to out-of-range future day (e.g. day13), default to TODAY
      let activeDay: string = data.activeMarDay || `day${todayDayNum}`;
      const parsedDayNum = activeDay !== 'all' ? parseInt((activeDay.match(/\d+/) || ['0'])[0], 10) : 0;
      if (activeDay !== 'all' && (parsedDayNum > totalTimelineDays || parsedDayNum <= 0)) {
        activeDay = `day${todayDayNum}`;
      }
      const setActiveDay = (d: string) => {
        const dNum = parseInt((d.match(/\d+/) || ['1'])[0], 10);
        const sNum = Math.ceil(dNum / 4) || 1;
        updateField('activeMarDay', d);
        updateField('activeMarSheet', sNum);
        if (typeof document !== 'undefined') {
          setTimeout(() => {
            const el = document.getElementById(`mar-tab-${d}`);
            if (el) el.scrollIntoView({ inline: 'center', behavior: 'smooth', block: 'nearest' });
          }, 60);
        }
      };

      const activeDayNum = parseInt((activeDay.match(/\d+/) || [String(todayDayNum)])[0], 10);
      const activeDateYmd = getDayDate(activeDayNum);
      const activeDateFormatted = formatDate(activeDateYmd);
      const isFutureDay = activeDateYmd > todayYmd;
      const isTodayDay = activeDateYmd === todayYmd;

      const dayTitleMap: Record<string, string> = {
        all: `All Days Overview (Days 1 - ${totalTimelineDays})`
      };
      timelineDays.forEach(dNum => {
        dayTitleMap[`day${dNum}`] = `Day ${dNum} (${formatDate(getDayDate(dNum))})${dNum === todayDayNum ? ' • TODAY' : ''}`;
      });

      const activeMedsForDay = enrichedMedications.filter((m: any) => {
        const st = getMedStatusOnDate(m, activeDateYmd);
        const given = parseDoses(m[activeDay]).length > 0;
        return st.active || given;
      });

      // ── 4-Day Sheet Calculation for Official NABH Matrix Layout ──
      const autoSheetFromDay = Math.ceil(todayDayNum / 4) || 1;
      const activeSheet = Number(data.activeMarSheet || autoSheetFromDay || 1);
      const setActiveSheet = (s: number) => {
        updateField('activeMarSheet', s);
        updateField('activeMarDay', `day${(s - 1) * 4 + 1}`);
      };

      const sheetStartDay = (activeSheet - 1) * 4 + 1;
      const d1Num = sheetStartDay;
      const d2Num = sheetStartDay + 1;
      const d3Num = sheetStartDay + 2;
      const d4Num = sheetStartDay + 3;

      const d1Key = `day${d1Num}`;
      const d2Key = `day${d2Num}`;
      const d3Key = `day${d3Num}`;
      const d4Key = `day${d4Num}`;

      const getDayDateReport = (dayNum: number): string => {
        const key = `day${dayNum}Date`;
        if (marDates[key]) {
          const parts = String(marDates[key]).split('-');
          if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
          return String(marDates[key]);
        }
        return formatDate(getDayDate(dayNum));
      };

      const d1Date = getDayDateReport(d1Num);
      const d2Date = getDayDateReport(d2Num);
      const d3Date = getDayDateReport(d3Num);
      const d4Date = getDayDateReport(d4Num);

      const totalSheets = Math.max(4, Math.ceil(totalTimelineDays / 4));

      // Patient Demographics for NABH Header Box
      const patientName = data.patientName || (admission?.patient ? `${admission.patient.firstName || ''} ${admission.patient.lastName || ''}`.trim() : '') || 'Patient';
      const age = data.age || admission?.patient?.age || (admission?.patient?.dateOfBirth ? `${new Date().getFullYear() - new Date(admission.patient.dateOfBirth).getFullYear()} Y` : '') || '';
      const gender = data.gender || admission?.patient?.gender || 'M / F';
      const uhid = data.uhid || admission?.patient?.uhid || admission?.patient?.patientId || '';
      const consultantName = data.consultantName || (admission?.doctor ? `Dr. ${admission.doctor.firstName || ''} ${admission.doctor.lastName || ''}`.trim() : '') || 'Dr. In-Charge';
      const wardRoom = data.wardRoom || (admission?.ward ? `${admission.ward.name || ''} / Room ${admission.room?.roomNumber || admission.roomNumber || ''} Bed ${admission.bed?.bedNumber || admission.bedNumber || ''}`.trim() : '') || '';
      const sheetDateDisplay = data.date || formatDate(admission?.admissionDate || admission?.createdAt || new Date());

      // Default Duty Nurse for bedside MAR (never pre-fill with Doctor name!)
      const defaultNurseName = (() => {
        if (data.dutyNurse && !data.dutyNurse.startsWith('Dr.')) return data.dutyNurse;
        if (completedBy && (completedBy.toLowerCase().includes('nurse') || completedBy.toLowerCase().includes('sister') || completedBy.toLowerCase().includes('rn'))) {
          return completedBy;
        }
        if (Array.isArray(nurses) && nurses.length > 0) {
          const first = nurses[0];
          return `Sr. ${first.firstName} ${first.lastName || ''}`.trim() + ' (RN)';
        }
        return 'Staff Nurse (RN)';
      })();

      // Keep nurse signature map in sync whenever a new nurse signature is drawn
      useEffect(() => {
        if (data.nurseSignImg) {
          const activeClean = (data.dutyNurse || defaultNurseName)
            .replace(/^Sr\.?\s*/i, '')
            .replace(/\(RN\)/i, '')
            .replace(/Staff Nurse/i, '')
            .trim() || 'Staff Nurse';
          if (!data.nurseSignatureMap || data.nurseSignatureMap[activeClean] !== data.nurseSignImg) {
            updateField('nurseSignatureMap', {
              ...(data.nurseSignatureMap || {}),
              [activeClean]: data.nurseSignImg
            });
            if (typeof window !== 'undefined') {
              try {
                const bank = JSON.parse(localStorage.getItem('hospital_nurse_signatures') || '{}');
                bank[activeClean] = data.nurseSignImg;
                localStorage.setItem('hospital_nurse_signatures', JSON.stringify(bank));
              } catch (_) {}
            }
          }
        }
      }, [data.nurseSignImg]);

      const handleAddMedication = () => {
        const newMed = {
          id: Date.now().toString(),
          name: '',
          dose: '',
          route: 'Oral',
          frequency: '1-0-1',
          startDate: new Date().toLocaleDateString('en-GB'),
          duration: '1d',
          status: 'ACTIVE',
          day1: '',
          day2: '',
          day3: '',
          nurseSign: data.dutyNurse || defaultNurseName,
          administrations: []
        };
        updateField('medications', [...medications, newMed]);
      };

      const handleUpdateMedication = (index: number, field: string, value: any) => {
        const next = [...medications];
        next[index] = { ...next[index], [field]: value };
        updateField('medications', next);
      };

      const handleRemoveMedication = (index: number) => {
        const targetMed = medications[index];
        const targetName = targetMed?.name || targetMed?.medicineName;
        const next = medications.filter((_, i) => i !== index);
        updateField('medications', next);
        if (targetName && onDeleteMedication) {
          onDeleteMedication(targetName);
        } else {
          toast.success(`Removed ${targetName || 'medication'} from Drug Chart`);
        }
      };

      const parseDoseDisplay = (entryStr: string, fallbackNurse: string = '') => {
        const s = String(entryStr || '').replace(/^\[slot\d\]\s*/i, '').trim();
        const m = s.match(/^(\d{1,2}:\d{2}(?:\s*[ap]m)?)\s*(?:\((.*?)\)|@(.*))?$/i);
        if (m) {
          const t = m[1];
          const rawN = m[2] || m[3] || fallbackNurse;
          const cleanN = rawN
            .replace(/^Sr\.?\s*/i, '')
            .replace(/\(RN\)/i, '')
            .replace(/Staff Nurse/i, '')
            .trim() || 'RN';
          return { time: t, nurse: cleanN };
        }
        return { time: s, nurse: fallbackNurse };
      };

      // Determine which of the 4 daily slots [Morning, Noon, Evening, Night] are prescribed by frequency
      const parseFrequencyTo4Slots = (freq: string = ''): [boolean, boolean, boolean, boolean] => {
        const raw = String(freq || '').toLowerCase().trim();
        const f = raw.replace(/\s+/g, '').replace(/,/g, '');

        // 4-part: e.g. 1-0-0-1, 1-1-1-1, 0-0-1-0
        const fourMatch = f.match(/^(\d+)-(\d+)-(\d+)-(\d+)$/);
        if (fourMatch) {
          return [Number(fourMatch[1]) > 0, Number(fourMatch[2]) > 0, Number(fourMatch[3]) > 0, Number(fourMatch[4]) > 0];
        }

        // 3-part: 1-0-1 (Morn & Night), 1-1-1 (Morn, Noon, Night), 1-0-0, 0-1-0, 0-0-1
        const threeMatch = f.match(/^(\d+)-(\d+)-(\d+)$/);
        if (threeMatch) {
          return [Number(threeMatch[1]) > 0, Number(threeMatch[2]) > 0, false, Number(threeMatch[3]) > 0];
        }

        // Standard medical abbreviations
        if (f === 'od' || f === 'q24h' || raw.includes('once') || f === 'morning') return [true, false, false, false];
        if (f === 'bd' || f === 'bid' || f === 'q12h' || raw.includes('twice')) return [true, false, false, true];
        if (f === 'tds' || f === 'tid' || f === 'q8h' || raw.includes('thrice') || raw.includes('3 times')) return [true, true, false, true];
        if (f === 'qds' || f === 'qid' || f === 'q6h' || raw.includes('4 times')) return [true, true, true, true];
        if (f === 'hs' || f === 'bedtime' || f === 'night' || raw.includes('night') || raw.includes('bed time')) return [false, false, false, true];
        if (f === 'noon' || f === 'afternoon') return [false, true, false, false];
        if (f === 'evening' || f === 'eve') return [false, false, true, false];

        return [true, false, false, true];
      };

      // Map recorded doses to 4 fixed columns [Morning, Noon, Evening, Night]
      const mapDosesTo4Slots = (rawDoses: string[], activeSlots: [boolean, boolean, boolean, boolean]): (string | null)[] => {
        const result: (string | null)[] = [null, null, null, null];
        if (!rawDoses || rawDoses.length === 0) return result;

        let hasTags = false;
        rawDoses.forEach(entry => {
          const match = entry.match(/^\[slot(\d)\]\s*(.*)$/i);
          if (match) {
            hasTags = true;
            const sIdx = Number(match[1]);
            if (sIdx >= 0 && sIdx < 4) result[sIdx] = match[2];
          }
        });

        if (hasTags) return result;

        const activeIndices: number[] = [];
        activeSlots.forEach((active, idx) => { if (active) activeIndices.push(idx); });

        rawDoses.forEach((doseStr, listIdx) => {
          if (listIdx < activeIndices.length) {
            result[activeIndices[listIdx]] = doseStr;
          }
        });

        return result;
      };

      const slotTimes = {
        morning: data.marSlotTimes?.morning || '08:00',
        noon: data.marSlotTimes?.noon || '14:00',
        evening: data.marSlotTimes?.evening || '18:00',
        night: data.marSlotTimes?.night || '20:00',
      };

      const DAILY_DOSE_SLOTS = [
        { slotIdx: 0, key: 'morning' as const, label: 'Morning', defaultTime: slotTimes.morning, icon: '🌅' },
        { slotIdx: 1, key: 'noon' as const, label: 'Noon', defaultTime: slotTimes.noon, icon: '☀️' },
        { slotIdx: 2, key: 'evening' as const, label: 'Evening', defaultTime: slotTimes.evening, icon: '🌆' },
        { slotIdx: 3, key: 'night' as const, label: 'Night', defaultTime: slotTimes.night, icon: '🌙' },
      ];

      const [editingDoseSlot, setEditingDoseSlot] = useState<{ medIdx: number; slotIdx: number; val: string } | null>(null);

      // Fast 1-click dose recording with Nurse E-Sign and Slot Tagging
      const handleAddDose = (medIndex: number, dayKey: string, timeStr?: string, slotIdx: number = 0) => {
        const time = timeStr || getHospitalCurrentTime();
        const activeNurseSign = (data.dutyNurse && !data.dutyNurse.startsWith('Dr.'))
          ? data.dutyNurse
          : (medications[medIndex]?.nurseSign && !medications[medIndex]?.nurseSign.startsWith('Dr.'))
            ? medications[medIndex].nurseSign
            : defaultNurseName;

        const cleanNurseShort = activeNurseSign
          .replace(/^Sr\.?\s*/i, '')
          .replace(/\(RN\)/i, '')
          .replace(/Staff Nurse/i, '')
          .trim() || 'RN';

        // Auto-stamp with slot tag, time & nurse initials: e.g. "[slot0] 08:00 (Leela S)"
        const doseRecord = `[slot${slotIdx}] ${time} (${cleanNurseShort})`;

        const current = parseDoses(medications[medIndex][dayKey] || (dayKey === 'day1' ? medications[medIndex].day1 : ''));
        // Replace existing dose for this slot if present, otherwise append
        const filtered = current.filter(entry => !entry.startsWith(`[slot${slotIdx}]`));
        const next = [...filtered, doseRecord];

        // Capture current drawn signature image for this specific nurse
        let currentSigImg = (data.nurseSignatureMap && data.nurseSignatureMap[cleanNurseShort]) || '';
        if (!currentSigImg && typeof window !== 'undefined') {
          try {
            const bank = JSON.parse(localStorage.getItem('hospital_nurse_signatures') || '{}');
            currentSigImg = bank[cleanNurseShort] || '';
          } catch (_) {}
        }
        // Strict identity: only use active nurseSignImg if dutyNurse explicitly matches this nurse AND signature belongs to her
        if (!currentSigImg && (data.dutyNurse || '').includes(cleanNurseShort) && data.nurseSignatureMap?.[cleanNurseShort] === data.nurseSignImg) {
          currentSigImg = data.nurseSignImg || '';
        }

        const currentSlotSigs = medications[medIndex].slotSignatures || {};
        const nextSlotSigs = {
          ...currentSlotSigs,
          [`${dayKey}_${slotIdx}`]: {
            nurse: cleanNurseShort,
            sigImg: currentSigImg || ''
          }
        };

        const nextMeds = [...medications];
        nextMeds[medIndex] = {
          ...nextMeds[medIndex],
          [dayKey]: next.join(', '),
          ...(dayKey === 'day1' ? { day1: next.join(', ') } : {}),
          slotSignatures: nextSlotSigs,
          nurseSign: activeNurseSign
        };
        updateField('medications', nextMeds);

        // Keep signature map synced with this nurse's signature
        if (currentSigImg) {
          updateField('nurseSignatureMap', {
            ...(data.nurseSignatureMap || {}),
            [cleanNurseShort]: currentSigImg
          });
        }

        toast.success(`✓ Logged dose at ${time} • Administered by ${cleanNurseShort}`);
      };

      const handleRemoveDose = (medIndex: number, dayKey: string, slotIdx: number) => {
        const current = parseDoses(medications[medIndex][dayKey] || (dayKey === 'day1' ? medications[medIndex].day1 : ''));
        let next = current.filter(entry => !entry.startsWith(`[slot${slotIdx}]`));
        // If legacy data with no [slotX] tags, filter by index
        if (next.length === current.length && current[slotIdx] !== undefined) {
          next = current.filter((_, i) => i !== slotIdx);
        }

        const currentSlotSigs = { ...(medications[medIndex].slotSignatures || {}) };
        delete currentSlotSigs[`${dayKey}_${slotIdx}`];

        const nextMeds = [...medications];
        nextMeds[medIndex] = {
          ...nextMeds[medIndex],
          [dayKey]: next.join(', '),
          ...(dayKey === 'day1' ? { day1: next.join(', ') } : {}),
          slotSignatures: currentSlotSigs
        };
        updateField('medications', nextMeds);
        toast.info('Removed dose log');
      };

      const handleChangeDoseNurse = (medIndex: number, dayKey: string, slotIdx: number, newNurseFull: string) => {
        const cleanShort = newNurseFull
          .replace(/^Sr\.?\s*/i, '')
          .replace(/\(RN\)/i, '')
          .replace(/Staff Nurse/i, '')
          .trim() || 'RN';

        let newNurseSigImg = (data.nurseSignatureMap && data.nurseSignatureMap[cleanShort]) || '';
        if (!newNurseSigImg && typeof window !== 'undefined') {
          try {
            const bank = JSON.parse(localStorage.getItem('hospital_nurse_signatures') || '{}');
            newNurseSigImg = bank[cleanShort] || '';
          } catch (_) {}
        }
        // Strict identity: only use active nurseSignImg if dutyNurse explicitly matches this nurse AND signature belongs to her
        if (!newNurseSigImg && (data.dutyNurse || '').includes(cleanShort) && data.nurseSignatureMap?.[cleanShort] === data.nurseSignImg) {
          newNurseSigImg = data.nurseSignImg || '';
        }

        const current = parseDoses(medications[medIndex][dayKey] || (dayKey === 'day1' ? medications[medIndex].day1 : ''));
        let found = false;
        const next = current.map((entry, idx) => {
          if (entry.startsWith(`[slot${slotIdx}]`)) {
            found = true;
            return entry.replace(/\([^\)]+\)/, `(${cleanShort})`);
          }
          return entry;
        });

        // If not found by [slotX] tag (e.g. legacy entry), match by index
        if (!found && current[slotIdx]) {
          next[slotIdx] = current[slotIdx].replace(/\([^\)]+\)/, `(${cleanShort})`);
        }

        const currentSlotSigs = medications[medIndex].slotSignatures || {};
        const nextSlotSigs = {
          ...currentSlotSigs,
          [`${dayKey}_${slotIdx}`]: {
            nurse: cleanShort,
            sigImg: newNurseSigImg
          }
        };

        const nextMeds = [...medications];
        nextMeds[medIndex] = {
          ...nextMeds[medIndex],
          [dayKey]: next.join(', '),
          ...(dayKey === 'day1' ? { day1: next.join(', ') } : {}),
          slotSignatures: nextSlotSigs
        };
        updateField('medications', nextMeds);
        toast.success(`Dose signed by: ${cleanShort}`);
      };

      const getFrequencySlots = (freq: string = '') => {
        const raw = (freq || '').toLowerCase().trim();
        const f = raw.replace(/\s+/g, '').replace(/,/g, '');

        // 1 DOSE PER DAY (OD)
        if (
          f === '1-0-0-0' || f === '1-0-0' || f === 'od' || f === 'morning' || f === 'q24h' ||
          raw.includes('once') || (f.startsWith('1-0-0') && !f.endsWith('1'))
        ) {
          return [{ period: 'morning' as const, label: 'Morning', defaultTime: '08:00', icon: '🌅', bg: 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100' }];
        }
        if (f === '0-1-0-0' || f === '0-1-0' || f === 'noon' || f === 'afternoon') {
          return [{ period: 'noon' as const, label: 'Noon', defaultTime: '14:00', icon: '☀️', bg: 'bg-orange-50 text-orange-900 border-orange-300 hover:bg-orange-100' }];
        }
        if (
          f === '0-0-0-1' || f === '0-0-1' || f === '0-0-1-0' || f === 'night' || f === 'hs' ||
          f === 'bedtime' || raw.includes('night') || raw.includes('bed time')
        ) {
          return [{ period: 'night' as const, label: 'Night', defaultTime: '20:00', icon: '🌙', bg: 'bg-indigo-50 text-indigo-900 border-indigo-300 hover:bg-indigo-100' }];
        }

        // 2 DOSES PER DAY (BD / Q12H)
        if (
          f === '1-0-0-1' || f === '1-0-1' || f === '1-0-1-0' || f === 'bd' || f === 'bid' ||
          f === 'q12h' || raw.includes('twice')
        ) {
          return [
            { period: 'morning' as const, label: 'Morning', defaultTime: '08:00', icon: '🌅', bg: 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100' },
            { period: 'night' as const, label: 'Night', defaultTime: '20:00', icon: '🌙', bg: 'bg-indigo-50 text-indigo-900 border-indigo-300 hover:bg-indigo-100' }
          ];
        }
        if (f === '1-1-0-0' || f === '1-1-0') {
          return [
            { period: 'morning' as const, label: 'Morning', defaultTime: '08:00', icon: '🌅', bg: 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100' },
            { period: 'noon' as const, label: 'Noon', defaultTime: '14:00', icon: '☀️', bg: 'bg-orange-50 text-orange-900 border-orange-300 hover:bg-orange-100' }
          ];
        }
        if (f === '0-1-0-1' || f === '0-1-1') {
          return [
            { period: 'noon' as const, label: 'Noon', defaultTime: '14:00', icon: '☀️', bg: 'bg-orange-50 text-orange-900 border-orange-300 hover:bg-orange-100' },
            { period: 'night' as const, label: 'Night', defaultTime: '20:00', icon: '🌙', bg: 'bg-indigo-50 text-indigo-900 border-indigo-300 hover:bg-indigo-100' }
          ];
        }

        // 3 DOSES PER DAY (TDS / Q8H)
        if (
          f === '1-1-1-0' || f === '1-1-1' || f === 'tds' || f === 'tid' || raw.includes('thrice') ||
          raw.includes('q8h')
        ) {
          return [
            { period: 'morning' as const, label: 'Morning', defaultTime: '08:00', icon: '🌅', bg: 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100' },
            { period: 'noon' as const, label: 'Noon', defaultTime: '14:00', icon: '☀️', bg: 'bg-orange-50 text-orange-900 border-orange-300 hover:bg-orange-100' },
            { period: 'night' as const, label: 'Night', defaultTime: '20:00', icon: '🌙', bg: 'bg-indigo-50 text-indigo-900 border-indigo-300 hover:bg-indigo-100' }
          ];
        }

        // 4 DOSES PER DAY (QDS / Q6H)
        if (f === '1-1-1-1' || f === 'qds' || f === 'qid' || raw.includes('q6h') || raw.includes('4 times')) {
          return [
            { period: 'morning' as const, label: '06:00', defaultTime: '06:00', icon: '⏰', bg: 'bg-teal-50 text-teal-900 border-teal-300 hover:bg-teal-100' },
            { period: 'noon' as const, label: '12:00', defaultTime: '12:00', icon: '☀️', bg: 'bg-orange-50 text-orange-900 border-orange-300 hover:bg-orange-100' },
            { period: 'night' as const, label: '18:00', defaultTime: '18:00', icon: '🌆', bg: 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100' },
            { period: 'night' as const, label: '24:00', defaultTime: '24:00', icon: '🌙', bg: 'bg-indigo-50 text-indigo-900 border-indigo-300 hover:bg-indigo-100' }
          ];
        }

        // Q4H (6 DOSES)
        if (raw.includes('q4h')) {
          return [
            { period: 'any' as const, label: '06:00', defaultTime: '06:00', icon: '⏰', bg: 'bg-teal-50 text-teal-800 border-teal-200' },
            { period: 'any' as const, label: '10:00', defaultTime: '10:00', icon: '⏰', bg: 'bg-teal-50 text-teal-800 border-teal-200' },
            { period: 'any' as const, label: '14:00', defaultTime: '14:00', icon: '⏰', bg: 'bg-teal-50 text-teal-800 border-teal-200' },
            { period: 'any' as const, label: '18:00', defaultTime: '18:00', icon: '⏰', bg: 'bg-teal-50 text-teal-800 border-teal-200' },
            { period: 'any' as const, label: '22:00', defaultTime: '22:00', icon: '⏰', bg: 'bg-teal-50 text-teal-800 border-teal-200' },
            { period: 'any' as const, label: '02:00', defaultTime: '02:00', icon: '⏰', bg: 'bg-teal-50 text-teal-800 border-teal-200' }
          ];
        }

        // Default 2 doses
        return [
          { period: 'morning' as const, label: 'Morning', defaultTime: '08:00', icon: '🌅', bg: 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100' },
          { period: 'night' as const, label: 'Night', defaultTime: '20:00', icon: '🌙', bg: 'bg-indigo-50 text-indigo-900 border-indigo-300 hover:bg-indigo-100' }
        ];
      };

      const handleSyncFromPrescriptions = async () => {
        try {
          toast.loading('Syncing active medications from IP chart & Doctor Progress Notes...', { id: 'sync-mar' });
          const admissionId = admission?.id || admission?.admissionNumber;
          let liveList: any[] = [];
          try {
            const res = await fetch(`/api/ip/admissions/${admissionId}/medications?fresh=true`);
            if (res.ok) {
              const list = await res.json();
              if (Array.isArray(list)) liveList = list;
            }
          } catch {}

          const todayDateStr = formatDate(todayObj);
          const r7Data = savedFormsMap['RH/007']?.parsedData;
          const r7Prescriptions = Array.isArray(r7Data?.prescriptions) ? r7Data.prescriptions : [];
          const r7DailyToday = Array.isArray(r7Data?.dailyRounds?.[todayDateStr]?.prescriptions)
            ? r7Data.dailyRounds[todayDateStr].prescriptions
            : [];
          const r6Prescriptions = Array.isArray(savedFormsMap['RH/006']?.parsedData?.prescriptions)
            ? savedFormsMap['RH/006'].parsedData.prescriptions
            : [];

          const allSources = [...liveList, ...r7Prescriptions, ...r7DailyToday, ...r6Prescriptions];
          const existingMap = new Map();
          medications.forEach((m: any) => {
            const k = (m.name || m.medicineName || '').toLowerCase().trim();
            if (k) existingMap.set(k, m);
          });

          const isSosOrStatFreq = (freq: string = '') => {
            const f = String(freq || '').trim().toUpperCase();
            return f === 'SOS' || f === 'STAT' || f === 'PRN' || /\b(SOS|STAT|PRN)\b/.test(f);
          };

          const isIvFluidOrder = (m: any) =>
            m?.duration === 'IV Fluid' ||
            String(m?.notes || '').includes('[IV_FLUID]') ||
            String(m?.frequency || '').startsWith('IV_FLUID');

          const seen = new Set<string>();
          const syncedMeds: any[] = [];
          const syncedSosMeds: any[] = [...sosMedications];
          const syncedIvFluids: any[] = [...ivFluids];
          const seenSos = new Set<string>(
            syncedSosMeds.map((s: any) => (s.name || s.medicineName || '').toLowerCase().trim()).filter(Boolean)
          );
          const seenIvIds = new Set<string>(
            syncedIvFluids.map((iv: any) => iv.sourceMedId || iv.id).filter(Boolean)
          );
          const seenIvNames = new Set<string>(
            syncedIvFluids.map((iv: any) => `${(iv.name || '').toLowerCase().trim()}|${(iv.totalVolume || '').toLowerCase().trim()}|${(iv.rateMlHr || '').toLowerCase().trim()}`)
          );

          allSources.forEach((m: any, idx: number) => {
            const rawName = (m.medicineName || m.name || '').trim();
            const cleanKey = rawName.toLowerCase();
            if (!cleanKey) return;

            const isStopped = m.status === 'STOPPED' || !!m.stoppedReason;

            if (isIvFluidOrder(m) && !isStopped) {
              const rawNote = String(m.notes || '');
              const volMatch = rawNote.match(/Volume:\s*([^|]+)/i);
              const rateMatch = rawNote.match(/Rate:\s*([^|]+)/i);
              const addMatch = rawNote.match(/Additives:\s*(.+)$/i);
              const totalVolume = volMatch ? volMatch[1].trim() : (m.dosage || '500 ml');
              const rateMlHr = rateMatch ? rateMatch[1].trim() : '75 ml/hr';
              const additives = addMatch ? addMatch[1].trim() : 'Nil';
              const dedupKey = `${cleanKey}|${totalVolume.toLowerCase()}|${rateMlHr.toLowerCase()}`;

              if ((!m.id || !seenIvIds.has(m.id)) && !seenIvNames.has(dedupKey)) {
                if (m.id) seenIvIds.add(m.id);
                seenIvNames.add(dedupKey);
                syncedIvFluids.push({
                  id: m.id || `iv-order-${idx + 1}-${Date.now()}`,
                  sourceMedId: m.id || undefined,
                  date: m.startDate ? formatDate(m.startDate) : (m.dateStr || new Date().toLocaleDateString('en-GB')),
                  time: m.createdAt ? new Date(m.createdAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : getHospitalCurrentTime(),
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

            const existing = existingMap.get(cleanKey);
            const freqStr = m.frequency || m.interval || existing?.frequency || '';

            if (isSosOrStatFreq(freqStr) && !isStopped) {
              if (!seenSos.has(cleanKey)) {
                seenSos.add(cleanKey);
                syncedSosMeds.push({
                  id: m.id || `sos-order-${idx + 1}-${Date.now()}`,
                  date: m.startDate ? formatDate(m.startDate) : (m.dateStr || new Date().toLocaleDateString('en-GB')),
                  name: rawName.toUpperCase(),
                  dose: m.dosage || m.dose || existing?.dose || '',
                  route: m.route || existing?.route || 'Oral',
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

            if (seen.has(cleanKey)) return;
            seen.add(cleanKey);

            syncedMeds.push({
              id: m.id || existing?.id || `mar-order-${idx + 1}-${Date.now()}`,
              name: rawName,
              dose: m.dosage || m.dose || existing?.dose || '',
              route: m.route || existing?.route || 'Oral',
              frequency: freqStr,
              startDate: m.startDate ? formatDate(m.startDate) : (m.createdAt ? formatDate(m.createdAt) : (existing?.startDate || admissionDateStr)),
              duration: (m.duration && m.duration !== '5 days' && m.duration !== '5 Days' && m.duration !== '5') ? m.duration : (existing?.duration || '1d'),
              day1: existing?.day1 || (m.administrations?.length ? `${m.administrations.length} dose(s)` : ''),
              day2: existing?.day2 || '',
              day3: existing?.day3 || '',
              day4: existing?.day4 || '',
              slotSignatures: existing?.slotSignatures || {},
              nurseSign: existing?.nurseSign || m.prescribedBy || completedBy || 'Staff RN',
              status: isStopped ? 'STOPPED' : (existing?.status || 'ACTIVE'),
              stoppedDate: m.stoppedDate || existing?.stoppedDate,
              stoppedReason: m.stoppedReason || existing?.stoppedReason,
              stoppedBy: m.stoppedBy || existing?.stoppedBy,
              replacementDrug: m.replacementDrug || existing?.replacementDrug
            });
          });

          // Also keep any existing medications that had doses administered (moving unadministered SOS to SOS chart)
          medications.forEach((m: any) => {
            const rawName = (m.name || m.medicineName || '').trim();
            const k = rawName.toLowerCase();
            if (!k) return;
            const freqStr = m.frequency || m.interval || '';
            const hasDoses = Boolean(m.day1 || m.day2 || m.day3 || m.day4 || (m.slotSignatures && Object.keys(m.slotSignatures).length > 0));
            if (isSosOrStatFreq(freqStr) && !hasDoses) {
              if (!seenSos.has(k)) {
                seenSos.add(k);
                syncedSosMeds.push({
                  id: m.id || `sos-${Date.now()}`,
                  date: m.startDate || new Date().toLocaleDateString('en-GB'),
                  name: rawName.toUpperCase(),
                  dose: m.dose || m.dosage || '',
                  route: m.route || 'Oral',
                  indication: m.indication || '',
                  timeToBeGiven: String(freqStr).toUpperCase().includes('STAT') ? 'STAT' : 'SOS',
                  prescriberName: m.prescribedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor'),
                  prescriberSign: 'Signed',
                  administeredBy: '',
                  givenTime: ''
                });
              }
              return;
            }
            if (!seen.has(k)) {
              seen.add(k);
              syncedMeds.push(m);
            }
          });

          if (syncedMeds.length > 0 || syncedSosMeds.length > sosMedications.length || syncedIvFluids.length > ivFluids.length) {
            updateField('medications', syncedMeds);
            if (syncedSosMeds.length !== sosMedications.length) {
              updateField('sosMedications', syncedSosMeds);
            }
            if (syncedIvFluids.length !== ivFluids.length) {
              updateField('ivFluids', syncedIvFluids);
            }
            toast.success(`Synced ${syncedMeds.length} scheduled, ${syncedSosMeds.length} SOS/STAT & ${syncedIvFluids.length} IV fluid(s) to Drug Chart!`, { id: 'sync-mar' });
          } else {
            toast.info('No active medications found in prescription chart.', { id: 'sync-mar' });
          }
        } catch (e: any) {
          toast.error('Sync error: ' + e.message, { id: 'sync-mar' });
        }
      };

      const activeMeds = medications.filter(m => m.status !== 'STOPPED');

      // ── Sub-tabs for RH/012: always open on Scheduled Meds first, then SOS & STAT, then IV Fluids ──
      const [rh012SubTab, setRh012SubTab] = useState<'scheduled' | 'sos' | 'ivfluids' | 'specimen'>('scheduled');

      // ── Page 3 Section 1: SOS & STAT Medications ──
      const sosMedications: any[] = Array.isArray(data.sosMedications) ? data.sosMedications : [];
      const handleAddSosMedication = (preset?: Partial<any>) => {
        const newSos = {
          id: Date.now().toString(),
          date: new Date().toLocaleDateString('en-GB'),
          name: preset?.name || '',
          dose: preset?.dose || '',
          route: preset?.route || 'IV',
          indication: preset?.indication || '',
          timeToBeGiven: preset?.timeToBeGiven || 'STAT',
          prescriberName: preset?.prescriberName || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor'),
          prescriberSign: preset?.prescriberSign || 'Signed',
          administeredBy: completedBy || 'Staff RN',
          givenTime: getHospitalCurrentTime()
        };
        updateField('sosMedications', [...sosMedications, newSos]);
      };

      const handleUpdateSosMedication = (index: number, field: string, value: any) => {
        const next = [...sosMedications];
        next[index] = { ...next[index], [field]: value };
        updateField('sosMedications', next);
      };

      const handleRemoveSosMedication = (index: number) => {
        const next = sosMedications.filter((_, i) => i !== index);
        updateField('sosMedications', next);
      };

      // ── Page 3 Section 2: IV Fluids & Blood Prescription ──
      const ivFluids: any[] = Array.isArray(data.ivFluids) ? data.ivFluids : [];
      const stoppedMeds = [
        ...medications
          .filter(m => m.status === 'STOPPED' || m.stoppedReason)
          .map(m => ({ ...m, _isIvFluid: false })),
        ...ivFluids
          .filter(iv => iv.status === 'STOPPED' || iv.stoppedReason)
          .map(iv => ({
            ...iv,
            dose: iv.totalVolume || '—',
            route: 'IV Infusion',
            frequency: iv.rateMlHr || '—',
            stoppedDate: iv.stoppedDate || iv.stopDateTime || '-',
            _isIvFluid: true
          }))
      ];

      // Auto-sync IV Fluid orders from admission.medications (Inpatient Medication Order) to RH/012 Page 3/3
      useEffect(() => {
        const admMeds = Array.isArray(admission?.medications) ? admission.medications : [];
        if (admMeds.length === 0) return;

        const isIvFluidOrder = (m: any) =>
          m?.duration === 'IV Fluid' ||
          String(m?.notes || '').includes('[IV_FLUID]') ||
          String(m?.frequency || '').startsWith('IV_FLUID');

        const ivOrders = admMeds.filter((m: any) => isIvFluidOrder(m) && m.status !== 'STOPPED' && !m.stoppedReason);
        if (ivOrders.length === 0) return;

        const currentIv = Array.isArray(data.ivFluids) ? data.ivFluids : [];
        const existingIds = new Set(currentIv.map((iv: any) => iv.sourceMedId || iv.id).filter(Boolean));
        const existingKeys = new Set(
          currentIv.map((iv: any) => `${(iv.name || '').toLowerCase().trim()}|${(iv.totalVolume || '').toLowerCase().trim()}|${(iv.rateMlHr || '').toLowerCase().trim()}`)
        );

        const toAdd: any[] = [];
        ivOrders.forEach((m: any, idx: number) => {
          const rawName = (m.medicineName || m.name || '').trim();
          if (!rawName) return;
          const rawNote = String(m.notes || '');
          const volMatch = rawNote.match(/Volume:\s*([^|]+)/i);
          const rateMatch = rawNote.match(/Rate:\s*([^|]+)/i);
          const addMatch = rawNote.match(/Additives:\s*(.+)$/i);
          const totalVolume = volMatch ? volMatch[1].trim() : (m.dosage || '500 ml');
          const rateMlHr = rateMatch ? rateMatch[1].trim() : '75 ml/hr';
          const additives = addMatch ? addMatch[1].trim() : 'Nil';
          const key = `${rawName.toLowerCase()}|${totalVolume.toLowerCase()}|${rateMlHr.toLowerCase()}`;

          if ((!m.id || !existingIds.has(m.id)) && !existingKeys.has(key)) {
            if (m.id) existingIds.add(m.id);
            existingKeys.add(key);
            toAdd.push({
              id: m.id || `iv-auto-${idx + 1}-${Date.now()}`,
              sourceMedId: m.id || undefined,
              date: m.startDate ? formatDate(m.startDate) : new Date().toLocaleDateString('en-GB'),
              time: m.createdAt ? new Date(m.createdAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : getHospitalCurrentTime(),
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
        });

        if (toAdd.length > 0) {
          updateField('ivFluids', [...currentIv, ...toAdd]);
        }
      }, [admission?.medications]);

      // Migrate any IV Fluid orders accidentally stored in data.medications into data.ivFluids
      useEffect(() => {
        const medsList = Array.isArray(data.medications) ? data.medications : [];
        const isIvMed = (m: any) =>
          m?.duration === 'IV Fluid' ||
          String(m?.frequency || '').startsWith('IV_FLUID') ||
          String(m?.notes || '').includes('[IV_FLUID]');
        const ivInMeds = medsList.filter(isIvMed);
        if (ivInMeds.length === 0) return;

        const remainingMeds = medsList.filter((m: any) => !isIvMed(m));
        const currentIv = Array.isArray(data.ivFluids) ? data.ivFluids : [];
        const existingKeys = new Set(
          currentIv.map((iv: any) => `${(iv.name || '').toLowerCase().trim()}|${(iv.totalVolume || '').toLowerCase().trim()}`)
        );
        const migrated: any[] = [];
        ivInMeds.forEach((m: any, idx: number) => {
          const rawName = (m.name || m.medicineName || '').trim();
          const totalVolume = m.dose || m.dosage || '500 ml';
          const key = `${rawName.toLowerCase()}|${totalVolume.toLowerCase()}`;
          if (rawName && !existingKeys.has(key)) {
            existingKeys.add(key);
            migrated.push({
              id: m.id || `iv-mig-${idx + 1}-${Date.now()}`,
              date: m.startDate || new Date().toLocaleDateString('en-GB'),
              time: getHospitalCurrentTime(),
              name: rawName,
              totalVolume,
              rateMlHr: '75 ml/hr',
              additives: 'Nil',
              prescriberName: m.prescribedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor'),
              prescriberSign: 'Signed',
              orderReceivedBy: completedBy || 'Staff RN',
              stopDateTime: ''
            });
          }
        });

        updateField('medications', remainingMeds);
        if (migrated.length > 0) {
          updateField('ivFluids', [...currentIv, ...migrated]);
        }
      }, [data.medications]);
      const handleAddIvFluid = (preset?: Partial<any>) => {
        const newIv = {
          id: Date.now().toString(),
          date: new Date().toLocaleDateString('en-GB'),
          time: getHospitalCurrentTime(),
          name: preset?.name || 'Normal Saline 0.9%',
          totalVolume: preset?.totalVolume || '500 ml',
          rateMlHr: preset?.rateMlHr || '75 ml/hr',
          additives: preset?.additives || 'Nil',
          prescriberName: preset?.prescriberName || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor'),
          prescriberSign: preset?.prescriberSign || 'Signed',
          orderReceivedBy: completedBy || 'Staff RN',
          stopDateTime: ''
        };
        updateField('ivFluids', [...ivFluids, newIv]);
      };

      const handleUpdateIvFluid = (index: number, field: string, value: any) => {
        const next = [...ivFluids];
        next[index] = { ...next[index], [field]: value };
        updateField('ivFluids', next);
      };

      const handleRemoveIvFluid = (index: number) => {
        const next = ivFluids.filter((_, i) => i !== index);
        updateField('ivFluids', next);
      };

      const handleToggleIvFluidGiven = (index: number) => {
        const next = [...ivFluids];
        const target = next[index] || {};
        const existingLog = target.givenLog || target.slotLogs?.morning || target.slotLogs?.noon || target.slotLogs?.evening || target.slotLogs?.night;

        if (existingLog) {
          const { givenLog: _g, slotLogs: _s, ...rest } = target;
          next[index] = rest;
          updateField('ivFluids', next);
          toast.info('Removed IV fluid given tick');
          return;
        }

        const time = getHospitalCurrentTime();
        const activeNurseRaw = (data.dutyNurse || defaultNurseName || 'Staff Nurse').trim();
        const cleanNurseShort = activeNurseRaw
          .replace(/^Sr\.?\s*/i, '')
          .replace(/\(RN\)/i, '')
          .replace(/Staff Nurse/i, '')
          .trim() || 'RN';

        let sigImg = (data.nurseSignatureMap && data.nurseSignatureMap[cleanNurseShort]) || '';
        if (!sigImg && typeof window !== 'undefined') {
          try {
            const bank = JSON.parse(localStorage.getItem('hospital_nurse_signatures') || '{}');
            sigImg = bank[cleanNurseShort] || '';
          } catch (_) {}
        }

        next[index] = {
          ...target,
          givenLog: { time, nurse: cleanNurseShort, sigImg },
          stopDateTime: '',
          stopLog: undefined,
          infusionSessions: [
            ...(Array.isArray(target.infusionSessions) ? target.infusionSessions : []),
            { startTime: time, startNurse: cleanNurseShort, stopTime: '', stopNurse: '' }
          ]
        };
        updateField('ivFluids', next);
        toast.success(`✓ Started IV Fluid at ${time} • ${cleanNurseShort}`);
      };

      const handleResumeIvFluidSession = (index: number) => {
        const next = [...ivFluids];
        const target = next[index] || {};
        const time = getHospitalCurrentTime();
        const activeNurseRaw = (data.dutyNurse || defaultNurseName || 'Staff Nurse').trim();
        const cleanNurseShort = activeNurseRaw
          .replace(/^Sr\.?\s*/i, '')
          .replace(/\(RN\)/i, '')
          .replace(/Staff Nurse/i, '')
          .trim() || 'RN';

        let sigImg = (data.nurseSignatureMap && data.nurseSignatureMap[cleanNurseShort]) || '';
        if (!sigImg && typeof window !== 'undefined') {
          try {
            const bank = JSON.parse(localStorage.getItem('hospital_nurse_signatures') || '{}');
            sigImg = bank[cleanNurseShort] || '';
          } catch (_) {}
        }

        const prevSessions = Array.isArray(target.infusionSessions) ? [...target.infusionSessions] : [];
        if (prevSessions.length === 0 && target.givenLog) {
          prevSessions.push({
            startTime: target.givenLog.time,
            startNurse: target.givenLog.nurse,
            stopTime: target.stopDateTime || '',
            stopNurse: target.stopLog?.nurse || ''
          });
        }

        next[index] = {
          ...target,
          givenLog: { time, nurse: cleanNurseShort, sigImg },
          stopDateTime: '',
          stopLog: undefined,
          infusionSessions: [
            ...prevSessions,
            { startTime: time, startNurse: cleanNurseShort, stopTime: '', stopNurse: '' }
          ]
        };
        updateField('ivFluids', next);
        toast.success(`▶ Resumed IV Fluid at ${time} • ${cleanNurseShort}`);
      };

      // Pause / End current infusion session (e.g. restroom break or switching to another fluid) WITHOUT permanently discontinuing the order
      const handleToggleIvFluidStop = (index: number) => {
        const next = [...ivFluids];
        const target = next[index] || {};
        const hasSessionStop = Boolean(target.stopDateTime);

        if (hasSessionStop) {
          const { stopLog: _sl, ...rest } = target;
          const sessions = Array.isArray(target.infusionSessions) ? [...target.infusionSessions] : [];
          if (sessions.length > 0) {
            sessions[sessions.length - 1] = { ...sessions[sessions.length - 1], stopTime: '', stopNurse: '' };
          }
          next[index] = {
            ...rest,
            stopDateTime: '',
            infusionSessions: sessions
          };
          updateField('ivFluids', next);
          toast.info(`Cleared hold/stop time on ${target.name || 'IV Fluid'}`);
          return;
        }

        const time = getHospitalCurrentTime();
        const nowStr = `${formatDate(new Date())} ${time}`;
        const activeNurseRaw = (data.dutyNurse || defaultNurseName || 'Staff Nurse').trim();
        const cleanNurseShort = activeNurseRaw
          .replace(/^Sr\.?\s*/i, '')
          .replace(/\(RN\)/i, '')
          .replace(/Staff Nurse/i, '')
          .trim() || 'RN';

        const sessions = Array.isArray(target.infusionSessions) ? [...target.infusionSessions] : [];
        if (sessions.length > 0) {
          sessions[sessions.length - 1] = { ...sessions[sessions.length - 1], stopTime: time, stopNurse: cleanNurseShort };
        } else if (target.givenLog) {
          sessions.push({
            startTime: target.givenLog.time,
            startNurse: target.givenLog.nurse,
            stopTime: time,
            stopNurse: cleanNurseShort
          });
        }

        const { givenLog: _gl, slotLogs: _sl, ...rest } = target;
        next[index] = {
          ...rest,
          stopDateTime: nowStr,
          stopLog: { time: nowStr, nurse: cleanNurseShort },
          infusionSessions: sessions
        };
        updateField('ivFluids', next);
        toast.info(`⏸ Paused / Stopped infusion at ${nowStr} (Click Resume to continue later)`);
      };

      const handleChangeIvFluidNurse = (index: number, logField: 'givenLog' | 'stopLog', newNurse: string) => {
        const next = [...ivFluids];
        const target = next[index] || {};
        const cleanNurse = newNurse.trim() || 'RN';

        let sigImg = (data.nurseSignatureMap && data.nurseSignatureMap[cleanNurse]) || '';
        if (!sigImg && typeof window !== 'undefined') {
          try {
            const bank = JSON.parse(localStorage.getItem('hospital_nurse_signatures') || '{}');
            sigImg = bank[cleanNurse] || '';
          } catch (_) {}
        }

        if (logField === 'givenLog' && target.givenLog) {
          next[index] = { ...target, givenLog: { ...target.givenLog, nurse: cleanNurse, sigImg } };
        } else if (logField === 'stopLog') {
          const prevStopLog = target.stopLog || { time: target.stopDateTime || '', nurse: cleanNurse };
          next[index] = { ...target, stopLog: { ...prevStopLog, nurse: cleanNurse, sigImg } };
        }
        updateField('ivFluids', next);
        toast.success(`Updated nurse to ${cleanNurse}`);
      };

      // ── Page 3 Section 3: Specimen Signatures ──
      const specimenSigns: any[] = Array.isArray(data.specimenSigns) ? data.specimenSigns : [];
      const handleAddSpecimenSign = () => {
        const newSign = {
          id: Date.now().toString(),
          empNo: `RN-${(specimenSigns.length + 1).toString().padStart(2, '0')}`,
          name: completedBy || 'Staff RN',
          sign: completedBy ? completedBy.slice(0, 4).toUpperCase() : 'RN'
        };
        updateField('specimenSigns', [...specimenSigns, newSign]);
      };

      const handleUpdateSpecimenSign = (index: number, field: string, value: any) => {
        const next = [...specimenSigns];
        next[index] = { ...next[index], [field]: value };
        updateField('specimenSigns', next);
      };

      const handleRemoveSpecimenSign = (index: number) => {
        const next = specimenSigns.filter((_, i) => i !== index);
        updateField('specimenSigns', next);
      };



      return (
        <div className="space-y-2">
          {/* Unified Slim Clinical Toolbar (Allergies + Duty Nurse E-Sign + Sync + Add Med) */}
          <div className="px-3 py-1.5 bg-gradient-to-r from-red-50/70 via-slate-50 to-teal-50/70 border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-3 flex-wrap">
              {/* Drug Allergies */}
              <div className="flex items-center gap-1.5">
                <AlertTriangle className="text-red-600 shrink-0" size={14} />
                <span className="font-bold text-red-900 uppercase text-[10px] shrink-0">Allergies:</span>
                <input
                  type="text"
                  placeholder="e.g. Penicillin / NKDA"
                  className="px-2 py-0.5 bg-white border border-red-300 rounded text-xs font-bold text-red-800 w-44 focus:outline-none focus:ring-1 focus:ring-red-600 shadow-2xs"
                  value={data.allergies ?? (admission?.patient?.allergies || '')}
                  onChange={e => updateField('allergies', e.target.value)}
                />
              </div>
              {/* Active Duty Nurse on Shift */}
              <div className="flex items-center gap-1.5 pl-3 border-l border-slate-300">
                <User size={13} className="text-teal-700 shrink-0" />
                <span className="font-bold text-slate-700 uppercase text-[10px] shrink-0">Duty Nurse:</span>
                {(() => {
                  const nurseOpts: string[] = [];
                  const seen = new Set<string>();
                  const addOpt = (label: string) => {
                    const clean = label.trim();
                    if (!clean || seen.has(clean.toLowerCase())) return;
                    seen.add(clean.toLowerCase());
                    nurseOpts.push(clean);
                  };
                  if (Array.isArray(nurses)) {
                    nurses.forEach((n: any) => {
                      const full = `Sr. ${n.firstName || ''} ${n.lastName || ''}`.trim() + ' (RN)';
                      addOpt(full);
                    });
                  }
                  if (Array.isArray(employees)) {
                    employees.forEach((e: any) => {
                      const roleStr = String(e.employeeType || e.designation || e.role || '').toUpperCase();
                      if (roleStr.includes('NURSE') || roleStr.includes('STAFF') || roleStr.includes('WARD')) {
                        const full = `Sr. ${e.firstName || ''} ${e.lastName || ''}`.trim() + ' (RN)';
                        addOpt(full);
                      }
                    });
                  }
                  addOpt('Staff Nurse (RN)');
                  const currentVal = data.dutyNurse || defaultNurseName;
                  if (currentVal && !currentVal.startsWith('Dr.')) {
                    addOpt(currentVal);
                  }
                  return (
                    <select
                      value={currentVal}
                      onChange={(e) => {
                        if (e.target.value === '__CUSTOM__') {
                          const custom = window.prompt('Enter Duty Nurse Name:', '');
                          if (custom && custom.trim()) {
                            updateField('dutyNurse', custom.trim());
                          }
                          return;
                        }
                        updateField('dutyNurse', e.target.value);
                      }}
                      className="px-2 py-0.5 bg-white border border-slate-300 rounded text-xs font-bold text-teal-900 focus:outline-none focus:ring-1 focus:ring-teal-600 shadow-2xs max-w-[165px] cursor-pointer"
                      title="Select the active duty nurse on shift"
                    >
                      {nurseOpts.map(opt => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                      <option value="__CUSTOM__">+ Enter Custom Nurse...</option>
                    </select>
                  );
                })()}

                {/* Duty Nurse Signature Button or Thumbnail */}
                {(() => {
                  const activeClean = (data.dutyNurse || defaultNurseName)
                    .replace(/^Sr\.?\s*/i, '')
                    .replace(/\(RN\)/i, '')
                    .replace(/Staff Nurse/i, '')
                    .trim() || 'Staff Nurse';
                  let nurseSig = (data.nurseSignatureMap && data.nurseSignatureMap[activeClean]) || '';
                  if (!nurseSig && typeof window !== 'undefined') {
                    try {
                      const bank = JSON.parse(localStorage.getItem('hospital_nurse_signatures') || '{}');
                      nurseSig = bank[activeClean] || '';
                    } catch (_) {}
                  }

                  return nurseSig ? (
                    <div className="flex items-center gap-1 px-1.5 py-0.5 bg-emerald-50 border border-emerald-300 rounded shadow-2xs">
                      <img src={nurseSig} alt={activeClean} className="h-5 max-w-[50px] object-contain" title={`Signed by ${activeClean}`} />
                      <button
                        type="button"
                        onClick={() => onOpenSignatureModal?.('DUTY_NURSE', `Edit Nurse E-Signature — ${activeClean}`, activeClean)}
                        className="text-slate-400 hover:text-teal-700 p-0.5 cursor-pointer"
                        title="Edit nurse signature"
                      >
                        <Pencil size={10} />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenSignatureModal?.('DUTY_NURSE', `Nurse Bedside E-Signature — ${activeClean}`, activeClean)}
                      className="px-2 py-0.5 bg-teal-700 hover:bg-teal-800 text-white rounded text-[11px] font-bold flex items-center gap-1 shadow-2xs cursor-pointer transition"
                      title="Draw / Register duty nurse signature"
                    >
                      <PenTool size={11} />
                      <span>E-Sign</span>
                    </button>
                  );
                })()}
              </div>
            </div>

            {/* Actions: Sync IP Chart */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleSyncFromPrescriptions}
                className="flex items-center gap-1 px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded text-xs font-bold transition shadow-2xs cursor-pointer"
                title="Fetch currently prescribed IP medications"
              >
                <RefreshCw size={11} />
                <span>Sync IP Chart</span>
              </button>
            </div>
          </div>

          {/* 🌟 OFFICIAL NABH RH/012 3-PAGE SUB-TAB NAVIGATION BAR (Compact) 🌟 */}
          <div className="flex items-center justify-between bg-white border border-slate-200 rounded-lg p-1 shadow-2xs flex-wrap gap-1.5">
            <div className="flex items-center gap-1 flex-wrap">
              <button
                type="button"
                onClick={() => setRh012SubTab('scheduled')}
                className={`px-2.5 py-1 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  rh012SubTab === 'scheduled'
                    ? 'bg-teal-700 text-white shadow-2xs'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Pill size={13} />
                <span>Scheduled Meds</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  rh012SubTab === 'scheduled' ? 'bg-teal-900 text-teal-200' : 'bg-slate-200 text-slate-700'
                }`}>
                  {activeMeds.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setRh012SubTab('sos')}
                className={`px-2.5 py-1 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  rh012SubTab === 'sos'
                    ? 'bg-amber-600 text-white shadow-2xs'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Zap size={13} />
                <span>SOS & STAT</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  rh012SubTab === 'sos' ? 'bg-amber-800 text-amber-200' : 'bg-slate-200 text-slate-700'
                }`}>
                  {sosMedications.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setRh012SubTab('ivfluids')}
                className={`px-2.5 py-1 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  rh012SubTab === 'ivfluids'
                    ? 'bg-sky-600 text-white shadow-2xs'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Droplets size={13} />
                <span>IV Fluids</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  rh012SubTab === 'ivfluids' ? 'bg-sky-800 text-sky-200' : 'bg-slate-200 text-slate-700'
                }`}>
                  {ivFluids.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setRh012SubTab('specimen')}
                className={`px-2.5 py-1 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  rh012SubTab === 'specimen'
                    ? 'bg-indigo-700 text-white shadow-2xs'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <ShieldCheck size={13} />
                <span>Signatures & Notes</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500 pr-1">
              <span>Clock: <strong className="text-slate-800 font-mono">{getHospitalCurrentTime()}</strong></span>
              <span>&bull;</span>
              <span className="text-teal-800 font-bold">Stay: Day {todayDayNum} Today</span>
            </div>
          </div>

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* TAB 1: SCHEDULED MEDICATIONS (PAGE 1 & PAGE 2)                   */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {rh012SubTab === 'scheduled' && (
            <div className="space-y-2">
              {/* Dynamic Hospital Stay & Medication Timeline Bar */}
                  <div className="bg-slate-50 border border-slate-200 p-1.5 px-2.5 rounded-lg shadow-2xs flex items-center justify-between gap-2">
                    {/* Jump to Today Button */}
                    <button
                      type="button"
                      onClick={() => setActiveDay(`day${todayDayNum}`)}
                      className={`shrink-0 px-2.5 py-1 rounded-md text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                        activeDay === `day${todayDayNum}`
                          ? 'bg-emerald-600 text-white shadow-2xs ring-1 ring-emerald-300'
                          : 'bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-300'
                      }`}
                      title={`Jump to Today (Day ${todayDayNum})`}
                    >
                      <Zap size={12} className={activeDay === `day${todayDayNum}` ? 'text-white' : 'text-emerald-700'} />
                      <span>Today (Day {todayDayNum})</span>
                    </button>

                    {/* Horizontal Scrollable Day Timeline Tabs */}
                    <div className="relative flex items-center gap-1 min-w-0 flex-1 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => {
                          const el = document.getElementById('mar-day-tabs-scroll');
                          if (el) el.scrollBy({ left: -220, behavior: 'smooth' });
                        }}
                        className="shrink-0 p-1 rounded bg-white hover:bg-slate-200 text-slate-600 border border-slate-200 transition cursor-pointer"
                        title="Scroll left"
                      >
                        <ChevronLeft size={14} />
                      </button>

                      <div
                        id="mar-day-tabs-scroll"
                        className="flex items-center gap-1 overflow-x-auto scroll-smooth py-0.5 px-0.5 min-w-0 flex-1 scrollbar-none"
                      >
                        {timelineDays.map(dayNum => {
                          const dayKey = `day${dayNum}`;
                          const dayYmd = getDayDate(dayNum);
                          const isSelected = activeDay === dayKey;
                          const isToday = dayNum === todayDayNum;
                          const isFuture = dayYmd > todayYmd;

                          return (
                            <button
                              key={dayNum}
                              id={`mar-tab-${dayKey}`}
                              type="button"
                              onClick={() => setActiveDay(dayKey)}
                              className={`shrink-0 px-2.5 py-1 rounded-md text-left transition cursor-pointer border text-xs font-semibold ${
                                isSelected
                                  ? 'bg-teal-700 text-white border-teal-800 shadow-2xs font-bold'
                                  : isToday
                                  ? 'bg-white text-emerald-800 border-2 border-emerald-500 hover:bg-emerald-50 font-bold'
                                  : isFuture
                                  ? 'bg-slate-100 text-slate-400 border-slate-200 hover:bg-slate-200/60'
                                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                              }`}
                            >
                              <div className="flex items-center gap-1">
                                <span>Day {dayNum}</span>
                                {isToday && (
                                  <span className={`px-1 py-0.2 font-black text-[8px] rounded uppercase ${isSelected ? 'bg-white text-teal-900' : 'bg-emerald-600 text-white'}`}>
                                    TODAY
                                  </span>
                                )}
                                {isFuture && <span className="text-[9px] text-slate-400">🔒</span>}
                              </div>
                            </button>
                          );
                        })}

                        {/* + Add Day Button */}
                        <button
                          type="button"
                          onClick={() => {
                            const nextTotal = totalTimelineDays + 2;
                            updateField('customTotalDays', nextTotal);
                            toast.success(`Extended Drug Chart timeline to Day ${nextTotal}`);
                          }}
                          className="shrink-0 px-2.5 py-1 bg-white hover:bg-teal-50 text-teal-800 border border-dashed border-teal-400 rounded-md text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                          title="Add more stay days"
                        >
                          <Plus size={11} />
                          <span>+ Day</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          const el = document.getElementById('mar-day-tabs-scroll');
                          if (el) el.scrollBy({ left: 220, behavior: 'smooth' });
                        }}
                        className="shrink-0 p-1 rounded bg-white hover:bg-slate-200 text-slate-600 border border-slate-200 transition cursor-pointer"
                        title="Scroll right"
                      >
                        <ChevronRight size={14} />
                      </button>
                    </div>

                    {/* All Days Overview Button */}
                    <button
                      type="button"
                      onClick={() => setActiveDay('all')}
                      className={`shrink-0 px-2.5 py-1 rounded-md text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                        activeDay === 'all'
                          ? 'bg-indigo-700 text-white shadow-2xs'
                          : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-300'
                      }`}
                      title="View all days side-by-side in grid"
                    >
                      <Layers size={12} />
                      <span>All Days</span>
                    </button>
                  </div>

              {/* Interactive MAR Table */}
              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-2xs">
                <div className="px-3 py-1.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 uppercase flex items-center gap-1.5">
                    <Pill size={13} className="text-teal-700" />
                    <span>MAR &bull; {dayTitleMap[activeDay]}</span>
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">
                    {activeDay !== 'all' ? (
                      <span className="text-teal-700 font-bold bg-teal-50 border border-teal-200 px-2 py-0.5 rounded text-[10px]">
                        {activeMedsForDay.length} Active Med(s)
                      </span>
                    ) : (
                      `${activeMeds.length} Active | ${stoppedMeds.length} Discontinued`
                    )}
                  </span>
                </div>

                {medications.length === 0 ? (
                  <div className="p-8 text-center bg-slate-50 space-y-3">
                    <Pill size={32} className="mx-auto text-slate-400" />
                    <div className="text-xs font-bold text-slate-700">No Medications Recorded in Drug Chart Yet</div>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      Click below to auto-import doctor prescriptions from RH/006 Initial Assessment, or add individual drug orders manually.
                    </p>
                    <div className="flex items-center justify-center gap-2 pt-2 flex-wrap">
                      <button
                        type="button"
                        onClick={handleSyncFromPrescriptions}
                        className="flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold rounded shadow-xs cursor-pointer"
                      >
                        <RefreshCw size={14} />
                        <span>🔄 Sync IP Chart</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleAddMedication}
                        className="flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded shadow-xs cursor-pointer"
                      >
                        <Plus size={14} />
                        <span>+ Add Manual Drug Order</span>
                      </button>
                    </div>
                  </div>
                ) : activeDay !== 'all' ? (
                  /* SINGLE DAY FOCUSED VIEW */
                  <div className="space-y-0">
                    {/* Future Day Lock Notice */}
                    {isFutureDay && activeMedsForDay.length > 0 && (
                      <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 text-amber-950 text-xs font-semibold flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <Lock size={15} className="text-amber-700 shrink-0" />
                          <span>
                            <strong>Future Date Schedule &bull; Day {activeDayNum} ({activeDateFormatted}):</strong> Prescriptions are allocated per Doctor's orders ({activeMedsForDay.length} active), but bedside dose administration is <strong>strictly locked until {activeDateFormatted}</strong> arrives.
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveDay(`day${todayDayNum}`)}
                          className="text-[11px] font-bold text-amber-900 bg-amber-200 hover:bg-amber-300 px-2.5 py-1 rounded cursor-pointer transition shrink-0 shadow-2xs"
                        >
                          ⚡ Jump to Today
                        </button>
                      </div>
                    )}

                    {activeMedsForDay.length === 0 ? (
                      <div className="p-8 text-center bg-slate-50/70 space-y-2 border-b border-slate-200">
                        <Clock size={28} className="mx-auto text-slate-400" />
                        <div className="text-xs font-bold text-slate-700">
                          No Inpatient Medications Scheduled for {dayTitleMap[activeDay]}
                        </div>
                        <p className="text-xs text-slate-500 max-w-md mx-auto">
                          Inpatient prescriptions for this patient are either scheduled for other dates or have completed their course.
                        </p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead className="bg-slate-100/90 border-b-2 border-slate-200 text-slate-700 font-bold text-xs select-none sticky top-0 z-10 shadow-2xs">
                            <tr className="divide-x divide-slate-200">
                              <th className="py-2.5 px-2 text-center w-8 whitespace-nowrap text-slate-500">#</th>
                              <th className="py-2.5 px-3 min-w-[200px] whitespace-nowrap text-slate-800">Medication & Doctor Order</th>
                              <th className="py-2.5 px-2 w-16 text-center whitespace-nowrap text-slate-700">Dose</th>
                              <th className="py-2.5 px-2 w-16 text-center whitespace-nowrap text-slate-700">Route</th>
                              <th className="py-2.5 px-2 w-20 text-center whitespace-nowrap text-slate-700">Freq</th>
                              <th className="py-2.5 px-2 w-28 text-center bg-teal-50/80 text-teal-900 whitespace-nowrap border-l-2 border-teal-200">
                                <div className="font-bold text-xs">Morning</div>
                                <div className="text-[10px] text-teal-700 font-mono font-normal">{slotTimes.morning}</div>
                              </th>
                              <th className="py-2.5 px-2 w-28 text-center bg-teal-50/80 text-teal-900 whitespace-nowrap">
                                <div className="font-bold text-xs">Noon</div>
                                <div className="text-[10px] text-teal-700 font-mono font-normal">{slotTimes.noon}</div>
                              </th>
                              <th className="py-2.5 px-2 w-28 text-center bg-teal-50/80 text-teal-900 whitespace-nowrap">
                                <div className="font-bold text-xs">Evening</div>
                                <div className="text-[10px] text-teal-700 font-mono font-normal">{slotTimes.evening}</div>
                              </th>
                              <th className="py-2.5 px-2 w-28 text-center bg-teal-50/80 text-teal-900 whitespace-nowrap">
                                <div className="font-bold text-xs">Night</div>
                                <div className="text-[10px] text-teal-700 font-mono font-normal">{slotTimes.night}</div>
                              </th>
                              <th className="py-2.5 px-2 text-center w-28 text-slate-700 whitespace-nowrap">
                                Action
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 bg-white">
                            {activeMedsForDay.map((med: any, displayIdx: number) => {
                              const origIdx = med._originalIndex;
                              const isStopped = med.status === 'STOPPED';
                              const isDocStop = med.stopType === 'DOCTOR_STOP' || (med.stoppedReason && !med.stoppedReason.toLowerCase().includes('reaction') && !med.stoppedReason.toLowerCase().includes('allergic') && !med.stoppedReason.toLowerCase().includes('intolerance'));
                              const currentDayKey = activeDay;
                              const activeSlots = parseFrequencyTo4Slots(med.frequency);
                              const mappedDoses = mapDosesTo4Slots(parseDoses(med[currentDayKey]), activeSlots);

                              return (
                                <tr
                                  key={med.id || origIdx}
                                  className={`divide-x divide-slate-200 transition-colors ${
                                    isStopped 
                                      ? (isDocStop ? 'bg-blue-50/60 border-l-4 border-blue-500' : 'bg-rose-50/70 border-l-4 border-rose-500') 
                                      : (displayIdx % 2 === 0 ? 'bg-[#eef8f1] hover:bg-[#e4f4e8]' : 'bg-white hover:bg-slate-50')
                                  }`}
                                >
                                  <td className="p-2.5 text-center font-bold text-slate-600">{displayIdx + 1}</td>
                                  <td className="p-2 space-y-1">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      {isStopped && (
                                        <span className={`px-1.5 py-0.2 text-white text-[9px] font-bold rounded ${
                                          isDocStop ? 'bg-blue-600' : 'bg-red-600'
                                        }`}>
                                          {isDocStop ? 'STOPPED BY DOCTOR' : 'ADVERSE REACTION'}
                                        </span>
                                      )}
                                      <span className={`font-bold text-xs ${isStopped ? (isDocStop ? 'line-through text-blue-900' : 'line-through text-red-800') : 'text-slate-900'}`}>
                                        {med.name}
                                      </span>
                                      <span className="px-1.5 py-0.2 bg-slate-100 text-slate-600 rounded text-[10px] font-mono border border-slate-200">
                                        📅 From {med.startDateDisplay} &bull; {med.duration || '1d'}
                                      </span>
                                    </div>
                                    {med.prescribedBy && (
                                      <div className="text-[10px] text-slate-500 font-semibold">
                                        Prescribed by: {med.prescribedBy}
                                      </div>
                                    )}
                                    {isStopped && (
                                      <div className={`text-[10px] font-semibold p-1 rounded border ${
                                        isDocStop ? 'text-blue-900 bg-blue-50 border-blue-200' : 'text-red-700 bg-red-100/60 border-red-200'
                                      }`}>
                                        <div>{isDocStop ? '🩺 Stopped by Doctor:' : '⛔ Stopped:'} {med.stoppedDate || 'Recorded'}</div>
                                        <div>{isDocStop ? 'Clinical Reason:' : 'Reason:'} "{med.stoppedReason || (isDocStop ? 'Fever subsided / Course completed' : 'Adverse reaction')}"</div>
                                        {med.replacementDrug && (
                                          <div className="font-bold text-emerald-800">
                                            🔄 Replacement: {med.replacementDrug}
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </td>
                                  <td className="p-2 font-semibold text-slate-800">
                                    {med.dose || '—'}
                                  </td>
                                  <td className="p-2">
                                    <span className="px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded border border-slate-200 font-semibold text-[11px]">
                                      {med.route || 'Oral'}
                                    </span>
                                  </td>
                                  <td className="p-2 font-mono font-bold text-teal-800">
                                    {med.frequency || 'Q8H'}
                                  </td>

                                  {/* 4 Dose Slots strictly mapped to Morning, Noon, Evening, Night */}
                                  {DAILY_DOSE_SLOTS.map((slotDef) => {
                                    const slotIdx = slotDef.slotIdx;
                                    const isPrescribed = activeSlots[slotIdx];
                                    const givenDose = mappedDoses[slotIdx];
                                    const isGiven = !!givenDose;

                                    const activeDutyNurse = (data.dutyNurse && !data.dutyNurse.startsWith('Dr.')) ? data.dutyNurse : defaultNurseName;
                                    const activeDutyNurseClean = activeDutyNurse
                                      .replace(/^Sr\.?\s*/i, '')
                                      .replace(/\(RN\)/i, '')
                                      .replace(/Staff Nurse/i, '')
                                      .trim() || 'Staff Nurse';
                                    // Strict: Only return signature if specifically recorded for activeDutyNurseClean
                                    let activeDutySigImg = (data.nurseSignatureMap && data.nurseSignatureMap[activeDutyNurseClean]) || '';
                                    if (!activeDutySigImg && typeof window !== 'undefined') {
                                      try {
                                        const bank = JSON.parse(localStorage.getItem('hospital_nurse_signatures') || '{}');
                                        activeDutySigImg = bank[activeDutyNurseClean] || '';
                                      } catch (_) {}
                                    }

                                    const parsed = isGiven ? parseDoseDisplay(givenDose || '', activeDutyNurseClean) : null;
                                    const doseNurse = parsed ? parsed.nurse : activeDutyNurseClean;
                                    const slotSig = med.slotSignatures?.[`${currentDayKey}_${slotIdx}`];
                                    
                                    let doseSigImg = slotSig?.sigImg;
                                    if (!doseSigImg && data.nurseSignatureMap && data.nurseSignatureMap[doseNurse]) {
                                      doseSigImg = data.nurseSignatureMap[doseNurse];
                                    }
                                    if (!doseSigImg && typeof window !== 'undefined') {
                                      try {
                                        const bank = JSON.parse(localStorage.getItem('hospital_nurse_signatures') || '{}');
                                        doseSigImg = bank[doseNurse] || '';
                                      } catch (_) {}
                                    }

                                    if (!isPrescribed) {
                                      return (
                                        <td key={slotIdx} className="p-2 text-center align-middle bg-slate-50/30 border-r border-slate-200">
                                          <span className="text-slate-300 font-bold select-none text-base">—</span>
                                        </td>
                                      );
                                    }

                                    return (
                                      <td key={slotIdx} className="p-2 text-center align-middle border-r border-slate-200 bg-teal-50/10">
                                        {!isStopped ? (
                                          isGiven && parsed ? (
                                            <div className="inline-flex flex-col items-center gap-1 p-1 bg-emerald-50/70 border border-emerald-300 rounded-md shadow-2xs min-w-[85px]">
                                              {/* Dose Time Button (click to undo) */}
                                              <button
                                                type="button"
                                                onClick={() => !isFutureDay && handleRemoveDose(origIdx, currentDayKey, slotIdx)}
                                                className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-100 hover:bg-rose-50 border border-emerald-400 hover:border-rose-300 rounded text-emerald-950 hover:text-rose-700 font-mono text-[11px] font-bold transition cursor-pointer group shadow-2xs"
                                                title="Dose given! Click to uncheck / undo"
                                              >
                                                <Check size={12} className="text-emerald-700 group-hover:text-rose-600 stroke-[3]" />
                                                <span>{parsed.time}</span>
                                              </button>

                                              {/* Nurse Name Selector & Switcher */}
                                              <div className="relative inline-flex items-center justify-center max-w-[90px] text-[10px] font-bold text-slate-700 hover:text-teal-800 transition cursor-pointer" title={`Administered by ${doseNurse} • Click to switch nurse`}>
                                                <span className="truncate underline decoration-dotted underline-offset-2">
                                                  ✍️ {doseNurse}
                                                </span>
                                                <select
                                                  value={parsed.nurse}
                                                  onChange={(e) => handleChangeDoseNurse(origIdx, currentDayKey, slotIdx, e.target.value)}
                                                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                                                  title="Click to switch nurse for this dose"
                                                >
                                                  <option value={parsed.nurse}>✍️ {parsed.nurse} (Current)</option>
                                                  {nurses.map((n: any) => {
                                                    const sName = `${n.firstName} ${n.lastName || ''}`.trim();
                                                    if (sName === parsed.nurse) return null;
                                                    return <option key={n.id} value={sName}>✍️ {sName}</option>;
                                                  })}
                                                  {parsed.nurse !== 'Staff Nurse' && <option value="Staff Nurse">✍️ Staff Nurse</option>}
                                                  {parsed.nurse !== 'RN' && <option value="RN">✍️ RN</option>}
                                                </select>
                                              </div>

                                              {/* Nurse Signature or Sign Button */}
                                              {doseSigImg ? (
                                                <div className="flex items-center justify-center gap-0.5 pt-0.5">
                                                  <img
                                                    src={doseSigImg}
                                                    alt={doseNurse}
                                                    className="h-4 max-h-4 max-w-[48px] object-contain inline-block bg-white/80 px-0.5 rounded border border-emerald-200"
                                                    title={`Signed by ${doseNurse}`}
                                                  />
                                                  <button
                                                    type="button"
                                                    onClick={() => onOpenSignatureModal?.('DUTY_NURSE', `Edit Nurse E-Signature — ${doseNurse}`, doseNurse)}
                                                    className="p-0.5 text-slate-400 hover:text-teal-700 rounded transition cursor-pointer"
                                                    title={`Click to edit / change signature for ${doseNurse}`}
                                                  >
                                                    <Pencil size={8} />
                                                  </button>
                                                </div>
                                              ) : (
                                                <button
                                                  type="button"
                                                  onClick={() => onOpenSignatureModal?.('DUTY_NURSE', `Nurse Bedside E-Signature — ${doseNurse}`, doseNurse)}
                                                  className="px-2 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[9px] font-bold transition cursor-pointer flex items-center gap-0.5 shadow-2xs"
                                                  title={`Signature not registered for ${doseNurse}. Click to sign now!`}
                                                >
                                                  <PenTool size={9} />
                                                  <span>Sign</span>
                                                </button>
                                              )}
                                            </div>
                                          ) : isFutureDay ? (
                                            <span className="text-slate-300 text-xs select-none" title="Future date locked">🔒</span>
                                          ) : (
                                            /* Simple, prominent, clean hospital Tick Box */
                                            <button
                                              type="button"
                                              onClick={() => handleAddDose(origIdx, currentDayKey, getHospitalCurrentTime(), slotIdx)}
                                              className="w-8 h-8 rounded-md border-2 border-slate-300 hover:border-emerald-600 bg-white hover:bg-emerald-50 flex items-center justify-center transition cursor-pointer shadow-2xs group mx-auto"
                                              title={`Click tick box to record dose at current system time (${getHospitalCurrentTime()})`}
                                            >
                                              <Check size={16} className="text-emerald-600 opacity-0 group-hover:opacity-100 transition stroke-[3]" />
                                            </button>
                                          )
                                        ) : (
                                          <span className="text-rose-500 font-bold text-[10px] bg-rose-50 border border-rose-200 px-1 py-0.5 rounded">Stopped</span>
                                        )}
                                      </td>
                                    );
                                  })}

                                  <td className="p-2 text-center">
                                    <div className="flex items-center justify-center gap-1">
                                      {!isStopped ? (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (onOpenStopMedModal) {
                                              onOpenStopMedModal(origIdx, med.name, 'RH012');
                                            }
                                          }}
                                          className="px-1.5 py-0.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded text-[10px] font-bold transition cursor-pointer"
                                          title="Mark as Stopped due to Adverse Reaction or Intolerance"
                                        >
                                          ⛔ Stop / Reaction
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const next = [...medications];
                                            next[origIdx] = {
                                              ...next[origIdx],
                                              status: 'ACTIVE',
                                              stoppedDate: undefined,
                                              stoppedReason: undefined,
                                              replacementDrug: undefined
                                            };
                                            updateField('medications', next);
                                            toast.info(`${med.name} restored to ACTIVE status.`);
                                          }}
                                          className="px-1.5 py-0.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded text-[10px] font-bold cursor-pointer"
                                          title="Restore to Active"
                                        >
                                          Resume
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveMedication(origIdx)}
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
                    )}
                  </div>
                ) : (
                  /* ALL DAYS OVERVIEW SIDE-BY-SIDE */
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse min-w-[900px]">
                      <thead className="bg-[#f8fafc] border-b border-slate-300 text-[#b45309] font-bold text-[11px] uppercase tracking-wider select-none sticky top-0 z-10 shadow-2xs">
                        <tr className="divide-x divide-slate-200">
                          <th className="py-2.5 px-2.5 text-center w-8 whitespace-nowrap">
                            <div className="flex items-center justify-center gap-0.5">
                              <span>#</span>
                              <ArrowUpDown size={8} className="opacity-40" />
                            </div>
                          </th>
                          <th className="py-2.5 px-2.5 min-w-[180px] whitespace-nowrap">
                            <div className="flex items-center gap-1">
                              <span>Medication</span>
                              <ArrowUpDown size={8} className="opacity-40" />
                            </div>
                          </th>
                          <th className="py-2.5 px-2.5 w-20 whitespace-nowrap">Dose</th>
                          <th className="py-2.5 px-2.5 w-20 whitespace-nowrap">Route</th>
                          <th className="py-2.5 px-2.5 w-24 whitespace-nowrap">Freq</th>
                          {timelineDays.map(dNum => {
                            const isColToday = dNum === todayDayNum;
                            return (
                              <th
                                key={dNum}
                                className={`py-2 px-2.5 min-w-[130px] border-r border-slate-200 ${
                                  isColToday ? 'bg-emerald-100 text-emerald-950 font-bold' : 'bg-[#f8fafc] text-[#b45309]'
                                }`}
                              >
                                <div className="flex items-center gap-1">
                                  <span>Day {dNum}</span>
                                  {isColToday && (
                                    <span className="text-[9px] bg-emerald-600 text-white px-1 py-0.1 rounded font-black">
                                      TODAY
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] font-mono font-normal opacity-80">
                                  {formatDate(getDayDate(dNum))}
                                </div>
                              </th>
                            );
                          })}
                          <th className="py-2.5 px-2.5 w-20 whitespace-nowrap">Nurse</th>
                          <th className="py-2.5 px-2.5 text-center w-20 whitespace-nowrap">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 bg-white">
                        {enrichedMedications.map((med: any, idx: number) => {
                          const origIdx = med._originalIndex;
                          const isStopped = med.status === 'STOPPED';

                          return (
                            <tr
                              key={med.id || origIdx}
                              className={`divide-x divide-slate-200 transition-colors ${
                                isStopped
                                  ? 'bg-rose-50/70 border-l-4 border-rose-500'
                                  : idx % 2 === 0
                                  ? 'bg-[#eef8f1] hover:bg-[#e4f4e8]'
                                  : 'bg-white hover:bg-slate-50'
                              }`}
                            >
                              <td className="p-2 text-center font-bold text-slate-600">{idx + 1}</td>
                              <td className="p-2">
                                <div className="font-bold text-slate-900 flex items-center gap-1 flex-wrap">
                                  {isStopped && <span className="text-[9px] bg-red-600 text-white px-1 py-0.2 rounded mr-1">STOPPED</span>}
                                  <span className={isStopped ? 'line-through text-red-800' : ''}>{med.name}</span>
                                </div>
                                <div className="text-[10px] text-slate-500 font-mono">
                                  📅 From {med.startDateDisplay} ({med.duration})
                                </div>
                              </td>
                              <td className="p-2">{med.dose || '—'}</td>
                              <td className="p-2">{med.route || 'Oral'}</td>
                              <td className="p-2 font-mono font-bold text-teal-800">{med.frequency || 'Q8H'}</td>

                              {timelineDays.map(dNum => {
                                const dayKey = `day${dNum}`;
                                const cellDateYmd = getDayDate(dNum);
                                const status = getMedStatusOnDate(med, cellDateYmd);
                                const doses = parseDoses(med[dayKey]);
                                const isCellToday = dNum === todayDayNum;
                                const isCellFuture = cellDateYmd > todayYmd;
                                const bgCol = isCellToday ? 'bg-emerald-50/50' : isCellFuture ? 'bg-slate-50/40' : 'bg-white';

                                return (
                                  <td key={dNum} className={`p-2 border-r border-slate-200 ${bgCol}`}>
                                    <div className="space-y-1">
                                      <div className="flex flex-wrap gap-1">
                                        {doses.map((d: string, dIdx: number) => (
                                          <span key={dIdx} className="px-1.5 py-0.2 bg-white text-slate-900 border border-slate-300 rounded font-mono text-[10px] font-bold shadow-2xs">
                                            ✓ {d}
                                          </span>
                                        ))}
                                      </div>
                                      {!isStopped && status.active ? (
                                        isCellFuture ? (
                                          <span className="text-[9.5px] font-bold text-slate-400 bg-slate-100 border border-slate-200 px-1 py-0.5 rounded block text-center select-none" title="Dose entry locked until this date">
                                            🔒 Scheduled
                                          </span>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() => handleAddDose(origIdx, dayKey)}
                                            className="text-[10px] font-bold px-1.5 py-0.5 bg-white border border-teal-300 hover:bg-teal-50 text-teal-800 rounded cursor-pointer shadow-2xs"
                                          >
                                            + Give Day {dNum}
                                          </button>
                                        )
                                      ) : !isStopped && doses.length === 0 ? (
                                        <div className="text-[10px] text-slate-400 italic py-0.5 text-center">
                                          {status.code === 'NOT_STARTED' && (
                                            <span>Starts {med.startDateDisplay}</span>
                                          )}
                                          {status.code === 'COMPLETED' && (
                                            <span>Ended {med.endDateDisplay}</span>
                                          )}
                                          {status.code === 'STOPPED' && (
                                            <span className="text-red-600 font-bold">Stopped</span>
                                          )}
                                        </div>
                                      ) : null}
                                    </div>
                                  </td>
                                );
                              })}

                              <td className="p-2 font-bold text-emerald-900 text-xs">
                                ✍️ {(data.dutyNurse && !data.dutyNurse.startsWith('Dr.')) ? data.dutyNurse : (med.nurseSign || defaultNurseName)}
                              </td>

                              <td className="p-2 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveMedication(origIdx)}
                                  className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* STOPPED MEDICATIONS & ADVERSE DRUG REACTION LOG */}
              {stoppedMeds.length > 0 && (
                <div id="discontinued-meds-log" className="bg-white border-2 border-red-300 rounded-lg overflow-hidden shadow-2xs scroll-mt-4">
                  <div className="px-4 py-2.5 bg-red-100/60 border-b border-red-200 flex items-center justify-between">
                    <span className="text-xs font-bold text-red-950 uppercase flex items-center gap-1.5">
                      <AlertTriangle size={14} className="text-red-700" />
                      <span>Discontinued Medications & Adverse Drug Reaction Log</span>
                    </span>
                    <span className="text-[10px] bg-red-600 text-white font-bold px-2 py-0.5 rounded">
                      NABH Safety Standard
                    </span>
                  </div>
                  <div className="p-0 overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-[#f8fafc] border-b border-slate-300 text-[#b45309] font-bold text-[11px] uppercase tracking-wider select-none sticky top-0 z-10 shadow-2xs">
                        <tr className="divide-x divide-slate-200">
                          <th className="py-2.5 px-3 w-10 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-0.5">
                              <span>#</span>
                              <ArrowUpDown size={8} className="opacity-40" />
                            </div>
                          </th>
                          <th className="py-2.5 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-1">
                              <span>Medication Stopped</span>
                              <ArrowUpDown size={8} className="opacity-40" />
                            </div>
                          </th>
                          <th className="py-2.5 px-3 w-40 whitespace-nowrap">
                            <div className="flex items-center gap-1">
                              <span>Stopped Date & Time</span>
                              <ArrowUpDown size={8} className="opacity-40" />
                            </div>
                          </th>
                          <th className="py-2.5 px-3 whitespace-nowrap">Reason for Stop / Adverse Reaction</th>
                          <th className="py-2.5 px-3 w-48 text-emerald-900 whitespace-nowrap">Replacement Medication</th>
                          <th className="py-2.5 px-3 w-48 whitespace-nowrap">Doctor Sign-off</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 bg-white">
                        {stoppedMeds.map((sm, i) => {
                          const admittingDoc = admission?.doctor 
                            ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim()
                            : '';
                          return (
                            <tr
                              key={i}
                              className={`divide-x divide-slate-200 transition-colors ${
                                i % 2 === 0 ? 'bg-[#eef8f1] hover:bg-[#e4f4e8]' : 'bg-white hover:bg-slate-50'
                              }`}
                            >
                              <td className="py-2 px-3 text-center font-bold text-slate-500">{i + 1}</td>
                              <td className="py-2 px-3 font-bold text-rose-900 line-through">
                                {sm.name} ({sm.dose})
                              </td>
                              <td className="p-2 font-mono text-[11px] font-bold text-slate-800">
                                {sm.stoppedDate || '-'}
                              </td>
                              <td className="p-2 font-semibold text-red-800">
                                {sm.stoppedReason || 'Not tolerated / Allergic reaction'}
                              </td>
                              <td className="p-2 font-bold text-emerald-800">
                                {sm.replacementDrug ? (
                                  <span className="px-2 py-0.5 bg-emerald-50 border border-emerald-300 rounded text-emerald-900">
                                    {sm.replacementDrug}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">None prescribed</span>
                                )}
                              </td>
                              <td className="p-2">
                                <div className="flex items-center gap-1.5">
                                  <select
                                    value={sm.stoppedBy || ''}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      const next = [...medications];
                                      const matchIdx = medications.findIndex(m => m === sm || (m.name === sm.name && m.stoppedDate === sm.stoppedDate));
                                      if (matchIdx !== -1) {
                                        next[matchIdx] = { ...next[matchIdx], stoppedBy: val };
                                        updateField('medications', next);
                                        toast.success(`Updated Doctor Sign-off to ${val}`);
                                      }
                                    }}
                                    className="w-full bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-800 border border-rose-300 rounded px-2 py-1 focus:ring-1 focus:ring-rose-500 cursor-pointer shadow-2xs"
                                    title="Change Discontinuing Doctor Sign-off"
                                  >
                                    {admittingDoc && (
                                      <option value={admittingDoc}>
                                        ★ {admittingDoc} (Admitting Doctor)
                                      </option>
                                    )}
                                    {doctors?.map(d => {
                                      const rawFirst = (d.firstName || '').trim();
                                      const rawLast = (d.lastName || '').trim();
                                      let dName = `${rawFirst} ${rawLast}`.trim();
                                      if (!dName.toLowerCase().startsWith('dr.') && !dName.toLowerCase().startsWith('dr ')) {
                                        dName = `Dr. ${dName}`;
                                      }
                                      if (dName === admittingDoc) return null;
                                      return (
                                        <option key={d.id || dName} value={dName}>
                                          {dName} {d.specialization ? `(${d.specialization})` : ''}
                                        </option>
                                      );
                                    })}
                                    {sm.stoppedBy && sm.stoppedBy !== admittingDoc && (
                                      <option value={sm.stoppedBy}>{sm.stoppedBy}</option>
                                    )}
                                  </select>
                                  {onResumeMedication && (
                                    <button
                                      type="button"
                                      onClick={() => onResumeMedication(sm.name)}
                                      className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded text-[10px] font-bold shrink-0 transition cursor-pointer"
                                      title="Restore medication to Active"
                                    >
                                      Resume
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Collapsible Bedside Signatures & Shift Notes */}
              <details className="group bg-white border border-slate-200 rounded-lg overflow-hidden shadow-2xs">
                <summary className="px-4 py-2.5 bg-slate-50 hover:bg-slate-100 cursor-pointer font-bold text-xs text-slate-700 flex items-center justify-between select-none">
                  <span className="flex items-center gap-2">
                    <PenTool size={14} className="text-teal-700" />
                    <span>Bedside Signatures & Shift Notes</span>
                    {(data.consultantSign || data.seniorNurseSign || data.pharmacistSign || data.notes || data.specialInstructions) && (
                      <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-[10px] font-bold">
                        ✓ Recorded
                      </span>
                    )}
                  </span>
                  <span className="text-slate-400 group-open:rotate-180 transition-transform text-xs">▼</span>
                </summary>
                <div className="p-3.5 space-y-3 border-t border-slate-200 bg-slate-50/20">
                  {/* Page 1/3 & 2/3 Bottom Signatures */}
              <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2">
                  <span className="text-xs font-bold text-slate-800 uppercase block">
                    NABH Official Bedside Signatures (Page 1 & Page 2 Footer):
                  </span>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {/* Consultant */}
                    <div className="space-y-1.5 p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                      <div className="flex items-center justify-between">
                        <label className="block text-[11px] font-bold text-slate-700">Signature of Consultant</label>
                        <button
                          type="button"
                          onClick={() => onOpenSignatureModal?.('DOCTOR', 'Consultant E-Signature (Draw using Mouse / Touchpad)')}
                          className="text-[10px] font-bold text-indigo-700 hover:text-indigo-900 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-2 py-0.5 rounded cursor-pointer transition flex items-center gap-1 shadow-2xs"
                          title="Sign using mouse or touchpad"
                        >
                          <PenTool size={11} />
                          <span>✍️ Draw E-Sign</span>
                        </button>
                      </div>
                      <input
                        type="text"
                        className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-semibold"
                        placeholder={admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Dr. In-Charge'}
                        value={data.consultantSign || ''}
                        onChange={e => updateField('consultantSign', e.target.value)}
                      />
                      {data.consultantSignImg && (
                        <div className="mt-1 p-1 bg-white border border-indigo-200 rounded flex items-center justify-between">
                          <img src={data.consultantSignImg} alt="Consultant Signature" className="h-7 max-w-[120px] object-contain" />
                          <button
                            type="button"
                            onClick={() => updateField('consultantSignImg', '')}
                            className="text-[10px] text-red-600 hover:underline font-semibold cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Senior Nurse / Incharge */}
                    <div className="space-y-1.5 p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                      <div className="flex items-center justify-between">
                        <label className="block text-[11px] font-bold text-slate-700">Signature of Senior Nurse / Incharge</label>
                        <button
                          type="button"
                          onClick={() => onOpenSignatureModal?.('INCHARGE', 'Senior Nurse / Ward Incharge Signature (Draw using Mouse / Touchpad)')}
                          className="text-[10px] font-bold text-emerald-700 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded cursor-pointer transition flex items-center gap-1 shadow-2xs"
                          title="Sign using mouse or touchpad for shift handover"
                        >
                          <PenTool size={11} />
                          <span>Draw E-Sign</span>
                        </button>
                      </div>
                      <input
                        type="text"
                        className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-semibold"
                        placeholder="Ward Incharge Sister"
                        value={data.seniorNurseSign || ''}
                        onChange={e => updateField('seniorNurseSign', e.target.value)}
                      />
                      {data.inchargeNurseSignImg && (
                        <div className="mt-1 p-1 bg-white border border-emerald-300 rounded flex items-center justify-between">
                          <img src={data.inchargeNurseSignImg} alt="Ward Incharge Signature" className="h-7 max-w-[120px] object-contain" />
                          <button
                            type="button"
                            onClick={() => updateField('inchargeNurseSignImg', '')}
                            className="text-[10px] text-red-600 hover:underline font-semibold cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Clinical Pharmacist */}
                    <div className="space-y-1.5 p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                      <label className="block text-[11px] font-bold text-slate-700">Signature of Clinical Pharmacist</label>
                      <input
                        type="text"
                        className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-semibold"
                        placeholder="Clinical Pharmacist"
                        value={data.pharmacistSign || ''}
                        onChange={e => updateField('pharmacistSign', e.target.value)}
                      />
                    </div>
                  </div>
                </div>

              {/* Special Directives & Shift Notes */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-white border border-slate-200 rounded-lg space-y-2">
                  <label className="block text-xs font-bold text-slate-800 uppercase">
                    Special Directives & High-Alert Precautions
                  </label>
                  <textarea
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-xs min-h-[90px] focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
                    placeholder="e.g. High-Alert Insulin/Potassium bedside 2-nurse double check, Infusion pump rate: 75 ml/hr, IV antibiotics after skin test..."
                    value={data.specialInstructions ?? data.orders ?? ''}
                    onChange={e => {
                      updateField('specialInstructions', e.target.value);
                      updateField('orders', e.target.value);
                    }}
                  />
                </div>

                <div className="p-4 bg-white border border-slate-200 rounded-lg space-y-2">
                  <label className="block text-xs font-bold text-slate-800 uppercase">
                    Bedside Nursing / Shift Observations Notes
                  </label>
                  <textarea
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-xs min-h-[90px] focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
                    placeholder="e.g. All doses administered per schedule without any adverse reaction. Patient tolerating oral tablets well..."
                    value={data.notes || ''}
                    onChange={e => updateField('notes', e.target.value)}
                  />
                </div>
              </div>
                </div>
              </details>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* TAB 2: SOS & STAT MEDICATION CHART (PAGE 3 TOP)                  */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {rh012SubTab === 'sos' && (
            <div className="space-y-2.5">

              {/* SOS Table */}
              <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto shadow-2xs">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[#f8fafc] border-b border-slate-300 text-[#b45309] font-bold text-[11px] uppercase tracking-wider select-none sticky top-0 z-10 shadow-2xs">
                    <tr className="divide-x divide-slate-200">
                      <th className="py-2.5 px-2 text-center w-8 whitespace-nowrap">
                        <div className="flex items-center justify-center gap-0.5">
                          <span>#</span>
                          <ArrowUpDown size={8} className="opacity-40" />
                        </div>
                      </th>
                      <th className="py-2.5 px-2 w-28 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <span>Date</span>
                          <ArrowUpDown size={8} className="opacity-40" />
                        </div>
                      </th>
                      <th className="py-2.5 px-2 min-w-[180px] whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <span>Drug Name in Capital</span>
                          <ArrowUpDown size={8} className="opacity-40" />
                        </div>
                      </th>
                      <th className="py-2.5 px-2 w-20 whitespace-nowrap">Dose</th>
                      <th className="py-2.5 px-2 w-20 whitespace-nowrap">Route</th>
                      <th className="py-2.5 px-2 min-w-[140px] whitespace-nowrap">Indication</th>
                      <th className="py-2.5 px-2 w-28 whitespace-nowrap">Time to be Given</th>
                      <th className="py-2.5 px-2 w-32 whitespace-nowrap">Prescriber Name</th>
                      <th className="py-2.5 px-2 w-24 whitespace-nowrap">Prescriber Sign</th>
                      <th className="py-2.5 px-2 w-32 whitespace-nowrap">Administered By</th>
                      <th className="py-2.5 px-2 w-24 whitespace-nowrap">Given Time</th>
                      <th className="py-2.5 px-2 text-center w-12 whitespace-nowrap">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {sosMedications.length === 0 ? (
                      <tr>
                        <td colSpan={12} className="p-6 text-center text-slate-400 italic">
                          No SOS or STAT medications documented. Click "+ Add SOS / STAT Order" or choose a quick preset above.
                        </td>
                      </tr>
                    ) : (
                      sosMedications.map((sos, idx) => (
                        <tr
                          key={sos.id || idx}
                          className={`divide-x divide-slate-200 transition-colors ${
                            idx % 2 === 0 ? 'bg-[#eef8f1] hover:bg-[#e4f4e8]' : 'bg-white hover:bg-slate-50'
                          }`}
                        >
                          <td className="p-2 text-center font-bold text-slate-500">{idx + 1}</td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              className="w-full px-2 py-1 border border-slate-300 rounded text-xs font-semibold"
                              value={sos.date || ''}
                              onChange={e => handleUpdateSosMedication(idx, 'date', e.target.value)}
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              className="w-full px-2 py-1 border border-slate-300 rounded text-xs font-bold text-slate-900 uppercase"
                              placeholder="DRUG NAME"
                              value={sos.name || ''}
                              onChange={e => handleUpdateSosMedication(idx, 'name', e.target.value.toUpperCase())}
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              className="w-full px-2 py-1 border border-slate-300 rounded text-xs"
                              placeholder="e.g. 1g"
                              value={sos.dose || ''}
                              onChange={e => handleUpdateSosMedication(idx, 'dose', e.target.value)}
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              className="w-full px-2 py-1 border border-slate-300 rounded text-xs"
                              placeholder="IV / Oral"
                              value={sos.route || ''}
                              onChange={e => handleUpdateSosMedication(idx, 'route', e.target.value)}
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              className="w-full px-2 py-1 border border-slate-300 rounded text-xs"
                              placeholder="e.g. Fever > 101F"
                              value={sos.indication || ''}
                              onChange={e => handleUpdateSosMedication(idx, 'indication', e.target.value)}
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              className="w-full px-2 py-1 border border-slate-300 rounded text-xs font-semibold text-amber-900"
                              placeholder="STAT / SOS"
                              value={sos.timeToBeGiven || ''}
                              onChange={e => handleUpdateSosMedication(idx, 'timeToBeGiven', e.target.value)}
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              className="w-full px-2 py-1 border border-slate-300 rounded text-xs"
                              value={sos.prescriberName || ''}
                              onChange={e => handleUpdateSosMedication(idx, 'prescriberName', e.target.value)}
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              className="w-full px-2 py-1 border border-slate-300 rounded text-xs"
                              placeholder="Signed"
                              value={sos.prescriberSign || ''}
                              onChange={e => handleUpdateSosMedication(idx, 'prescriberSign', e.target.value)}
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              className="w-full px-2 py-1 border border-slate-300 rounded text-xs font-semibold"
                              value={sos.administeredBy || ''}
                              onChange={e => handleUpdateSosMedication(idx, 'administeredBy', e.target.value)}
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              className="w-full px-2 py-1 border border-slate-300 rounded text-xs font-mono font-bold text-teal-800"
                              value={sos.givenTime || ''}
                              onChange={e => handleUpdateSosMedication(idx, 'givenTime', e.target.value)}
                            />
                          </td>
                          <td className="p-1.5 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveSosMedication(idx)}
                              className="p-1 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                              title="Delete row"
                            >
                              <Trash2 size={13} />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* TAB 3: IV FLUIDS & BLOOD PRESCRIPTION (PAGE 3 MID)               */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {rh012SubTab === 'ivfluids' && (
            <div className="space-y-2.5">

              {/* IV Fluids Table */}
              <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto shadow-2xs">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[#f8fafc] border-b border-slate-300 text-[#b45309] font-bold text-[11px] uppercase tracking-wider select-none sticky top-0 z-10 shadow-2xs">
                    <tr className="divide-x divide-slate-200">
                      <th className="py-2.5 px-2 text-center w-8 whitespace-nowrap">
                        <div className="flex items-center justify-center gap-0.5">
                          <span>#</span>
                          <ArrowUpDown size={8} className="opacity-40" />
                        </div>
                      </th>
                      <th className="py-2.5 px-2 min-w-[180px] whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <span>Name of the Components</span>
                          <ArrowUpDown size={8} className="opacity-40" />
                        </div>
                      </th>
                      <th className="py-2.5 px-2 w-24 whitespace-nowrap">Total Volume</th>
                      <th className="py-2.5 px-2 w-20 whitespace-nowrap">Ml/Hr</th>
                      <th className="py-2.5 px-2 min-w-[120px] whitespace-nowrap">Additives</th>
                      <th className="py-2.5 px-2 text-center bg-teal-50/40 text-teal-900 whitespace-nowrap">Given</th>
                      <th className="py-2.5 px-2 w-32 whitespace-nowrap">Prescriber Name</th>
                      <th className="py-2.5 px-2 w-24 whitespace-nowrap">Prescriber Sign</th>
                      <th className="py-2.5 px-2 w-32 whitespace-nowrap">Order Received By</th>
                      <th className="py-2.5 px-2 text-center bg-rose-50/40 text-rose-900 whitespace-nowrap">Stop Date &amp; Time</th>
                      <th className="py-2.5 px-2 text-center w-28 whitespace-nowrap">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {ivFluids.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="p-6 text-center text-slate-400 italic">
                          No IV Fluids or Blood prescriptions documented. Click "+ Add IV Fluid Order" or choose a quick preset above.
                        </td>
                      </tr>
                    ) : (
                      ivFluids.map((iv, idx) => {
                        const isStopped = iv.status === 'STOPPED' || Boolean(iv.stoppedReason);
                        const givenLog = iv.givenLog || iv.slotLogs?.morning || iv.slotLogs?.noon || iv.slotLogs?.evening || iv.slotLogs?.night;
                        return (
                        <tr
                          key={iv.id || idx}
                          className={`divide-x divide-slate-200 transition-colors ${
                            isStopped
                              ? 'bg-rose-50/70 border-l-4 border-rose-500'
                              : idx % 2 === 0
                              ? 'bg-[#eef8f1] hover:bg-[#e4f4e8]'
                              : 'bg-white hover:bg-slate-50'
                          }`}
                        >
                          <td className="p-2 text-center font-bold text-slate-500">{idx + 1}</td>
                          <td className="p-1.5">
                            <div className="space-y-1">
                              <div className="flex items-center gap-1">
                                {isStopped && (
                                  <span className="text-[9px] bg-red-600 text-white px-1 py-0.5 rounded font-black shrink-0">
                                    STOPPED
                                  </span>
                                )}
                                <input
                                  type="text"
                                  className={`w-full px-2 py-1 border border-slate-300 rounded text-xs font-bold ${
                                    isStopped ? 'line-through text-red-800 bg-rose-50/50' : 'text-slate-900'
                                  }`}
                                  placeholder="e.g. Normal Saline 0.9%"
                                  value={iv.name || ''}
                                  onChange={e => handleUpdateIvFluid(idx, 'name', e.target.value)}
                                />
                              </div>
                              {Array.isArray(iv.infusionSessions) && iv.infusionSessions.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {iv.infusionSessions.map((sess: any, sIdx: number) => (
                                    <span
                                      key={sIdx}
                                      className={`text-[9.5px] font-mono px-1.5 py-0.5 rounded border ${
                                        sess.stopTime
                                          ? 'bg-amber-50 text-amber-900 border-amber-200'
                                          : 'bg-emerald-50 text-emerald-900 border-emerald-200 font-bold'
                                      }`}
                                      title={`Session ${sIdx + 1}: Started by ${sess.startNurse || 'RN'}${sess.stopTime ? `, Paused/Stopped by ${sess.stopNurse || 'RN'}` : ' (Running)'}`}
                                    >
                                      {sess.stopTime
                                        ? `⏸ ${sess.startTime} → ${sess.stopTime}`
                                        : `▶ ${sess.startTime} (Running)`}
                                    </span>
                                  ))}
                                </div>
                              )}
                              {isStopped && (
                                <div className={`text-[10px] font-semibold p-1 rounded border ${
                                  iv.stopType === 'DOCTOR_STOP'
                                    ? 'text-blue-900 bg-blue-50 border-blue-200'
                                    : 'text-red-700 bg-red-100/60 border-red-200'
                                }`}>
                                  <div>{iv.stopType === 'DOCTOR_STOP' ? '🩺 Stopped by Doctor:' : '⛔ Stopped:'} {iv.stoppedDate || iv.stopDateTime || 'Recorded'}</div>
                                  <div>Reason: &quot;{iv.stoppedReason || 'Discontinued'}&quot;</div>
                                  {iv.replacementDrug && (
                                    <div className="font-bold text-emerald-800">
                                      🔄 Switch / Replacement: {iv.replacementDrug}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              className="w-full px-2 py-1 border border-slate-300 rounded text-xs"
                              placeholder="500 ml"
                              value={iv.totalVolume || ''}
                              onChange={e => handleUpdateIvFluid(idx, 'totalVolume', e.target.value)}
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              className="w-full px-2 py-1 border border-slate-300 rounded text-xs font-semibold text-sky-900"
                              placeholder="75 ml/hr"
                              value={iv.rateMlHr || ''}
                              onChange={e => handleUpdateIvFluid(idx, 'rateMlHr', e.target.value)}
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              className="w-full px-2 py-1 border border-slate-300 rounded text-xs"
                              placeholder="Nil / KCl"
                              value={iv.additives || ''}
                              onChange={e => handleUpdateIvFluid(idx, 'additives', e.target.value)}
                            />
                          </td>
                          <td className="p-1.5 text-center align-middle bg-teal-50/10">
                            {givenLog ? (() => {
                              const ivNurse = givenLog.nurse || 'Staff Nurse';
                              let ivSigImg = givenLog.sigImg || (data.nurseSignatureMap && data.nurseSignatureMap[ivNurse]) || '';
                              if (!ivSigImg && typeof window !== 'undefined') {
                                try {
                                  const bank = JSON.parse(localStorage.getItem('hospital_nurse_signatures') || '{}');
                                  ivSigImg = bank[ivNurse] || '';
                                } catch (_) {}
                              }
                              return (
                              <div className="inline-flex flex-col items-center gap-1 p-1 bg-emerald-50/80 border border-emerald-300 rounded-md min-w-[88px]">
                                <button
                                  type="button"
                                  disabled={isStopped}
                                  onClick={() => handleToggleIvFluidGiven(idx)}
                                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 bg-emerald-100 border border-emerald-400 rounded text-emerald-950 font-mono text-[10.5px] font-bold transition ${
                                    isStopped ? 'opacity-60 cursor-not-allowed' : 'hover:bg-rose-50 hover:border-rose-300 hover:text-rose-700 cursor-pointer group'
                                  }`}
                                  title={isStopped ? 'Infusion stopped' : 'Infusion logged! Click to uncheck / undo'}
                                >
                                  <Check size={11} className="text-emerald-700 group-hover:text-rose-600 stroke-[3]" />
                                  <span>{givenLog.time}</span>
                                </button>
                                <div className="relative inline-flex items-center justify-center max-w-[90px] text-[10px] font-bold text-slate-700 hover:text-teal-800 transition cursor-pointer" title={`Administered by ${ivNurse} • Click to switch nurse`}>
                                  <span className="truncate underline decoration-dotted underline-offset-2">
                                    ✍️ {ivNurse}
                                  </span>
                                  <select
                                    value={ivNurse}
                                    onChange={(e) => handleChangeIvFluidNurse(idx, 'givenLog', e.target.value)}
                                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                                    title="Click to switch nurse"
                                  >
                                    <option value={ivNurse}>✍️ {ivNurse} (Current)</option>
                                    {nurses.map((n: any) => {
                                      const sName = `${n.firstName} ${n.lastName || ''}`.trim();
                                      if (sName === ivNurse) return null;
                                      return <option key={n.id} value={sName}>✍️ {sName}</option>;
                                    })}
                                    {ivNurse !== 'Staff Nurse' && <option value="Staff Nurse">✍️ Staff Nurse</option>}
                                    {ivNurse !== 'RN' && <option value="RN">✍️ RN</option>}
                                  </select>
                                </div>
                                {ivSigImg ? (
                                  <div className="flex items-center justify-center gap-0.5 pt-0.5">
                                    <img
                                      src={ivSigImg}
                                      alt={ivNurse}
                                      className="h-4 max-h-4 max-w-[48px] object-contain inline-block bg-white/80 px-0.5 rounded border border-emerald-200"
                                      title={`Signed by ${ivNurse}`}
                                    />
                                    <button
                                      type="button"
                                      onClick={() => onOpenSignatureModal?.('DUTY_NURSE', `Edit Nurse E-Signature — ${ivNurse}`, ivNurse)}
                                      className="p-0.5 text-slate-400 hover:text-teal-700 rounded transition cursor-pointer"
                                      title={`Click to edit / change signature for ${ivNurse}`}
                                    >
                                      <Pencil size={8} />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => onOpenSignatureModal?.('DUTY_NURSE', `Nurse Bedside E-Signature — ${ivNurse}`, ivNurse)}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 bg-teal-600 hover:bg-teal-700 text-white rounded text-[10px] font-bold transition cursor-pointer shadow-2xs"
                                    title={`Capture bedside signature for ${ivNurse}`}
                                  >
                                    <PenTool size={9} />
                                    <span>Sign</span>
                                  </button>
                                )}
                              </div>
                              );
                            })() : isStopped ? (
                              <span className="text-[10px] font-bold text-rose-600">Stopped</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleToggleIvFluidGiven(idx)}
                                className="w-8 h-8 rounded-md border-2 border-slate-300 hover:border-emerald-600 bg-white hover:bg-emerald-50 flex items-center justify-center transition cursor-pointer shadow-2xs group mx-auto"
                                title={`Click tick box to record IV fluid given at ${getHospitalCurrentTime()}`}
                              >
                                <Check size={16} className="text-emerald-600 opacity-0 group-hover:opacity-100 transition stroke-[3]" />
                              </button>
                            )}
                          </td>
                          <td className="p-1.5">
                            {(() => {
                              const docOpts: string[] = [];
                              const seen = new Set<string>();
                              const addDoc = (val: string) => {
                                const c = val.trim();
                                if (!c || seen.has(c.toLowerCase())) return;
                                seen.add(c.toLowerCase());
                                docOpts.push(c);
                              };
                              if (Array.isArray(doctors)) {
                                doctors.forEach((d: any) => {
                                  const raw = `${d.firstName || ''} ${d.lastName || ''}`.trim();
                                  if (!raw) return;
                                  addDoc(raw.toLowerCase().startsWith('dr.') ? raw : `Dr. ${raw}`);
                                });
                              }
                              if (admission?.doctor) {
                                addDoc(`Dr. ${admission.doctor.firstName || ''} ${admission.doctor.lastName || ''}`.trim());
                              }
                              if (iv.prescriberName) addDoc(iv.prescriberName);
                              return (
                                <select
                                  value={iv.prescriberName || ''}
                                  onChange={(e) => {
                                    if (e.target.value === '__CUSTOM__') {
                                      const custom = window.prompt('Enter Prescriber Name:', iv.prescriberName || '');
                                      if (custom && custom.trim()) handleUpdateIvFluid(idx, 'prescriberName', custom.trim());
                                      return;
                                    }
                                    handleUpdateIvFluid(idx, 'prescriberName', e.target.value);
                                  }}
                                  className="w-full px-1.5 py-1 border border-slate-300 rounded text-xs bg-white font-medium text-slate-900 cursor-pointer focus:outline-none focus:ring-1 focus:ring-teal-600"
                                >
                                  <option value="">Select Prescriber</option>
                                  {docOpts.map(opt => (
                                    <option key={opt} value={opt}>{opt}</option>
                                  ))}
                                  <option value="__CUSTOM__">+ Enter Custom...</option>
                                </select>
                              );
                            })()}
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              className="w-full px-2 py-1 border border-slate-300 rounded text-xs"
                              placeholder="Signed"
                              value={iv.prescriberSign || ''}
                              onChange={e => handleUpdateIvFluid(idx, 'prescriberSign', e.target.value)}
                            />
                          </td>
                          <td className="p-1.5">
                            {(() => {
                              const recOpts: string[] = [];
                              const seen = new Set<string>();
                              const addRec = (val: string) => {
                                const c = val.trim();
                                if (!c || seen.has(c.toLowerCase())) return;
                                seen.add(c.toLowerCase());
                                recOpts.push(c);
                              };
                              if (Array.isArray(nurses)) {
                                nurses.forEach((n: any) => {
                                  const full = `Sr. ${n.firstName || ''} ${n.lastName || ''}`.trim() + ' (RN)';
                                  addRec(full);
                                });
                              }
                              if (Array.isArray(doctors)) {
                                doctors.forEach((d: any) => {
                                  const raw = `${d.firstName || ''} ${d.lastName || ''}`.trim();
                                  if (!raw) return;
                                  addRec(raw.toLowerCase().startsWith('dr.') ? raw : `Dr. ${raw}`);
                                });
                              }
                              addRec('Staff RN');
                              if (iv.orderReceivedBy) addRec(iv.orderReceivedBy);
                              return (
                                <select
                                  value={iv.orderReceivedBy || ''}
                                  onChange={(e) => {
                                    if (e.target.value === '__CUSTOM__') {
                                      const custom = window.prompt('Enter Order Received By:', iv.orderReceivedBy || '');
                                      if (custom && custom.trim()) handleUpdateIvFluid(idx, 'orderReceivedBy', custom.trim());
                                      return;
                                    }
                                    handleUpdateIvFluid(idx, 'orderReceivedBy', e.target.value);
                                  }}
                                  className="w-full px-1.5 py-1 border border-slate-300 rounded text-xs bg-white font-semibold text-slate-900 cursor-pointer focus:outline-none focus:ring-1 focus:ring-teal-600"
                                >
                                  <option value="">Select Staff</option>
                                  {recOpts.map(opt => (
                                    <option key={opt} value={opt}>{opt}</option>
                                  ))}
                                  <option value="__CUSTOM__">+ Enter Custom...</option>
                                </select>
                              );
                            })()}
                          </td>
                          <td className="p-1.5 text-center align-middle bg-rose-50/10">
                            {iv.stopDateTime ? (() => {
                              const stopNurse = iv.stopLog?.nurse || iv.stoppedBy || 'Staff Nurse';
                              let stopSigImg = iv.stopLog?.sigImg || (data.nurseSignatureMap && data.nurseSignatureMap[stopNurse]) || '';
                              if (!stopSigImg && typeof window !== 'undefined') {
                                try {
                                  const bank = JSON.parse(localStorage.getItem('hospital_nurse_signatures') || '{}');
                                  stopSigImg = bank[stopNurse] || '';
                                } catch (_) {}
                              }
                              return (
                              <div className="inline-flex flex-col items-center gap-1 p-1 bg-amber-50 border border-amber-300 rounded-md min-w-[115px]">
                                <button
                                  type="button"
                                  onClick={() => handleToggleIvFluidStop(idx)}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-amber-100 hover:bg-rose-50 border border-amber-400 hover:border-rose-300 rounded text-amber-950 hover:text-rose-700 font-mono text-[10px] font-bold transition cursor-pointer"
                                  title="Paused / Stopped! Click to clear stop time"
                                >
                                  <Check size={10} className="text-amber-700 stroke-[3]" />
                                  <span>{iv.stopDateTime}</span>
                                </button>
                                <div className="relative inline-flex items-center justify-center max-w-[110px] text-[10px] font-bold text-amber-800 hover:text-teal-800 transition cursor-pointer" title={`Stopped by ${stopNurse} • Click to switch nurse`}>
                                  <span className="truncate underline decoration-dotted underline-offset-2">
                                    ✍️ {stopNurse}
                                  </span>
                                  <select
                                    value={stopNurse}
                                    onChange={(e) => handleChangeIvFluidNurse(idx, 'stopLog', e.target.value)}
                                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                                    title="Click to switch nurse"
                                  >
                                    <option value={stopNurse}>✍️ {stopNurse} (Current)</option>
                                    {nurses.map((n: any) => {
                                      const sName = `${n.firstName} ${n.lastName || ''}`.trim();
                                      if (sName === stopNurse) return null;
                                      return <option key={n.id} value={sName}>✍️ {sName}</option>;
                                    })}
                                    {stopNurse !== 'Staff Nurse' && <option value="Staff Nurse">✍️ Staff Nurse</option>}
                                    {stopNurse !== 'RN' && <option value="RN">✍️ RN</option>}
                                  </select>
                                </div>
                                {stopSigImg ? (
                                  <div className="flex items-center justify-center gap-0.5">
                                    <img
                                      src={stopSigImg}
                                      alt={stopNurse}
                                      className="h-4 max-h-4 max-w-[48px] object-contain inline-block bg-white/80 px-0.5 rounded border border-amber-200"
                                      title={`Signed by ${stopNurse}`}
                                    />
                                    <button
                                      type="button"
                                      onClick={() => onOpenSignatureModal?.('DUTY_NURSE', `Edit Nurse E-Signature — ${stopNurse}`, stopNurse)}
                                      className="p-0.5 text-slate-400 hover:text-teal-700 rounded transition cursor-pointer"
                                      title={`Click to edit / change signature for ${stopNurse}`}
                                    >
                                      <Pencil size={8} />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => onOpenSignatureModal?.('DUTY_NURSE', `Nurse Bedside E-Signature — ${stopNurse}`, stopNurse)}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 bg-teal-600 hover:bg-teal-700 text-white rounded text-[10px] font-bold transition cursor-pointer shadow-2xs"
                                    title={`Capture bedside signature for ${stopNurse}`}
                                  >
                                    <PenTool size={9} />
                                    <span>Sign</span>
                                  </button>
                                )}
                                {!isStopped && (
                                  <button
                                    type="button"
                                    onClick={() => handleResumeIvFluidSession(idx)}
                                    className="w-full px-1.5 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[10px] font-bold transition cursor-pointer shadow-2xs"
                                    title="Resume / Restart this IV Fluid after restroom break or another fluid"
                                  >
                                    ▶ Resume Infusion
                                  </button>
                                )}
                              </div>
                              );
                            })() : (
                              <button
                                type="button"
                                disabled={isStopped}
                                onClick={() => handleToggleIvFluidStop(idx)}
                                className={`w-8 h-8 rounded-md border-2 border-slate-300 bg-white flex items-center justify-center transition shadow-2xs group mx-auto ${
                                  isStopped ? 'opacity-40 cursor-not-allowed' : 'hover:border-amber-600 hover:bg-amber-50 cursor-pointer'
                                }`}
                                title={`Click tick box to pause/stop infusion at ${formatDate(new Date())} ${getHospitalCurrentTime()}`}
                              >
                                <Check size={16} className="text-amber-600 opacity-0 group-hover:opacity-100 transition stroke-[3]" />
                              </button>
                            )}
                          </td>
                          <td className="p-1.5 text-center">
                            <div className="flex items-center justify-center gap-1">
                              {!isStopped ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (onOpenStopMedModal) {
                                      onOpenStopMedModal(idx, iv.name || 'IV Fluid', 'RH012');
                                    }
                                  }}
                                  className="px-1.5 py-0.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded text-[10px] font-bold transition cursor-pointer whitespace-nowrap"
                                  title="Doctor Discontinue / Adverse Reaction"
                                >
                                  ⛔ Stop / Reaction
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = [...ivFluids];
                                    next[idx] = {
                                      ...next[idx],
                                      status: 'ACTIVE',
                                      stoppedDate: undefined,
                                      stoppedReason: undefined,
                                      stoppedBy: undefined,
                                      replacementDrug: undefined
                                    };
                                    updateField('ivFluids', next);
                                    toast.info(`${iv.name || 'IV Fluid'} restored to ACTIVE status.`);
                                  }}
                                  className="px-1.5 py-0.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded text-[10px] font-bold transition cursor-pointer whitespace-nowrap"
                                  title="Restore discontinued IV Fluid to ACTIVE"
                                >
                                  ↺ Resume
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleRemoveIvFluid(idx)}
                                className="p-1 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                                title="Delete row"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* TAB 4: SPECIMEN SIGN & INSTRUCTIONS (PAGE 3 BOTTOM)              */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {rh012SubTab === 'specimen' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Left: Specimen Signatures */}
                <div className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 uppercase flex items-center gap-1.5">
                      <ShieldCheck size={15} className="text-indigo-700" />
                      <span>SPECIMEN SIGNATURE REGISTER</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleAddSpecimenSign}
                      className="px-2.5 py-1 bg-indigo-700 hover:bg-indigo-800 text-white rounded text-[11px] font-bold transition flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={13} />
                      <span>+ Register Sign</span>
                    </button>
                  </div>
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-[#f8fafc] border-b border-slate-300 text-[#b45309] font-bold text-[11px] uppercase tracking-wider select-none sticky top-0 z-10 shadow-2xs">
                      <tr className="divide-x divide-slate-200">
                        <th className="py-2 px-2 text-center w-8 whitespace-nowrap">
                          <div className="flex items-center justify-center gap-0.5">
                            <span>#</span>
                            <ArrowUpDown size={8} className="opacity-40" />
                          </div>
                        </th>
                        <th className="py-2 px-2 w-24 whitespace-nowrap">Emp. No.</th>
                        <th className="py-2 px-2 whitespace-nowrap">Nurse / Staff Name</th>
                        <th className="py-2 px-2 w-28 whitespace-nowrap">Specimen Sign</th>
                        <th className="py-2 px-2 text-center w-10 whitespace-nowrap">✕</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {specimenSigns.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="p-4 text-center text-slate-400 italic">
                            No specimen signatures recorded yet. Click "+ Register Sign" above.
                          </td>
                        </tr>
                      ) : (
                        specimenSigns.map((sig, idx) => (
                          <tr
                            key={sig.id || idx}
                            className={`divide-x divide-slate-200 transition-colors ${
                              idx % 2 === 0 ? 'bg-[#eef8f1] hover:bg-[#e4f4e8]' : 'bg-white hover:bg-slate-50'
                            }`}
                          >
                            <td className="p-2 text-center font-bold text-slate-500">{idx + 1}</td>
                            <td className="p-1.5">
                              <input
                                type="text"
                                className="w-full px-2 py-1 border border-slate-300 rounded text-xs font-mono font-semibold"
                                value={sig.empNo || ''}
                                onChange={e => handleUpdateSpecimenSign(idx, 'empNo', e.target.value)}
                              />
                            </td>
                            <td className="p-1.5">
                              <input
                                type="text"
                                className="w-full px-2 py-1 border border-slate-300 rounded text-xs font-semibold"
                                value={sig.name || ''}
                                onChange={e => handleUpdateSpecimenSign(idx, 'name', e.target.value)}
                              />
                            </td>
                            <td className="p-1.5">
                              <input
                                type="text"
                                className="w-full px-2 py-1 border border-slate-300 rounded text-xs font-mono font-bold text-indigo-900"
                                value={sig.sign || ''}
                                onChange={e => handleUpdateSpecimenSign(idx, 'sign', e.target.value)}
                              />
                            </td>
                            <td className="p-1.5 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveSpecimenSign(idx)}
                                className="p-1 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                              >
                                <Trash2 size={13} />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Right: NABH Instructions & Timetable */}
                <div className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-3">
                  <span className="text-xs font-bold text-slate-800 uppercase block">
                    NABH INSTRUCTIONS & TIMETABLE REFERENCE:
                  </span>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-2.5 bg-slate-50 rounded border border-slate-200 space-y-1 font-mono text-[11px]">
                      <div><strong>OD</strong>: Once a day</div>
                      <div><strong>BD</strong>: 9am, 9pm</div>
                      <div><strong>TDS (IV)</strong>: 6am, 2pm, 9pm</div>
                      <div><strong>TDS (ORAL)</strong>: 9am, 2pm, 9pm</div>
                      <div><strong>q4h</strong>: 6am, 10am, 2pm, 6pm, 10pm, 2am</div>
                      <div><strong>Before Meal</strong>: A/c</div>
                      <div><strong>After Meals</strong>: P/c</div>
                      <div><strong>HS</strong>: At bed Time</div>
                    </div>

                    <div className="p-2.5 bg-slate-50 rounded border border-slate-200 space-y-2 text-xs">
                      <div className="font-bold text-[11px] text-slate-700 uppercase">Drug Safety Colour Coding:</div>
                      <div className="flex items-center justify-between p-1.5 bg-green-50 border border-green-200 rounded text-green-900 font-bold text-[11px]">
                        <span>Look Alike</span>
                        <span className="px-2 py-0.2 bg-green-200 rounded text-green-950 font-bold">Green Colour</span>
                      </div>
                      <div className="flex items-center justify-between p-1.5 bg-pink-50 border border-pink-200 rounded text-pink-900 font-bold text-[11px]">
                        <span>Sound Alike</span>
                        <span className="px-2 py-0.2 bg-pink-200 rounded text-pink-950 font-bold">Pink Colour</span>
                      </div>
                      <div className="flex items-center justify-between p-1.5 bg-red-50 border border-red-200 rounded text-red-900 font-bold text-[11px]">
                        <span>High Alert</span>
                        <span className="px-2 py-0.2 bg-red-200 rounded text-red-950 font-bold">Red Colour</span>
                      </div>
                      <div className="text-[10px] text-slate-500 italic text-center">
                        Kindly highlight as per the colour coding by Doctor
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 4: NOTE Box (NABH 10 Rights of Medication Administration) */}
              <div className="p-4 bg-amber-50/70 border-2 border-amber-300 rounded-lg text-xs space-y-2">
                <div className="flex items-center gap-2 font-black text-amber-950 uppercase text-xs tracking-wider">
                  <ShieldCheck size={16} className="text-amber-800" />
                  <span>NABH NOTE: 10 RIGHTS OF MEDICATION ADMINISTRATION & DRUG SAFETY</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-amber-900 text-[11.5px] leading-relaxed pt-1">
                  <div className="space-y-1">
                    <div>&bull; Follow <strong>10 Rights of Medication Administration</strong> (Right Patient, Drug, Dose, Route, Time, Documentation, Reason, Response, Right to Refuse, Education)</div>
                    <div>&bull; Avoid <strong>Over writing</strong> in any column</div>
                    <div>&bull; Use <strong>Red Pen</strong> to write Allergy Column</div>
                    <div>&bull; Day of <strong>Antibiotic / LMWX</strong> to be marked clearly</div>
                  </div>
                  <div className="space-y-1 md:border-l md:border-amber-200 md:pl-4">
                    <div>&bull; <strong>High Risk / High Alert Narcotic</strong>: Double check and sign is mandatory</div>
                    <div>&bull; <strong>Medication reconciliation</strong> to be done at every transfer & discharge</div>
                    <div>&bull; <strong>Home Medication form</strong> to be filled by Clinical Pharmacist</div>
                    <div>&bull; Consider <strong>Drug-to-Drug</strong> and <strong>Food-to-Drug Interaction</strong></div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      );
}
