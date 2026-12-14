'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  FileText, Printer, Save, CheckCircle2, AlertCircle, Clock,
  Search, ShieldCheck, Activity, Stethoscope, Scissors, Droplets,
  Calendar, User, Check, RefreshCw, ChevronLeft, ChevronRight, ChevronDown, FileCheck, Filter,
  Sparkles, Layers, AlertTriangle, Baby, CheckSquare, Square,
  ClipboardCheck, UserCheck, Heart, ArrowRight, Eye, Edit3,
  Plus, Trash2, Pill, Zap, Star, BookmarkPlus, RotateCcw, X, Lock, PenTool, ArrowUpDown, Receipt
} from 'lucide-react';
import { toast } from 'sonner';
import { getHospitalCurrentTime } from '@/lib/utils/time';
import { formatDate } from '@/lib/utils/format';
import { validateVital } from '../validateVital';
import QuickActionVitalInput from '../QuickActionVitalInput';
import IPMedicineAutocomplete, { MedicineOption } from '../../IPMedicineAutocomplete';

export interface FormProps {
  code: string;
  data: Record<string, any>;
  setData: React.Dispatch<React.SetStateAction<Record<string, any>>>;
  admission: any;
  doctors?: any[];
  nurses?: any[];
  employees?: any[];
  onOpenInvestigation?: () => void;
  onOpenPrescription?: () => void;
  savedFormsMap?: Record<string, any>;
  onNavigateToForm?: (code: string) => void;
  liveAdmissionMeds?: any[];
  liveAdmissionDiags?: any[];
  completedBy?: string;
  onOpenSignatureModal?: (role: 'NURSE' | 'DOCTOR' | 'INCHARGE' | 'DUTY_NURSE', title: string) => void;
  onOpenStopMedModal?: (medIndex: number, medName: string, source: 'RH007' | 'RH012') => void;
}

export default function MonitoringFormsView({
  code,
  data,
  setData,
  admission,
  doctors = [],
  nurses = [],
  employees = [],
  onOpenInvestigation,
  onOpenPrescription,
  savedFormsMap = {},
  onNavigateToForm,
  liveAdmissionMeds = [],
  liveAdmissionDiags = [],
  completedBy = '',
  onOpenSignatureModal,
  onOpenStopMedModal,
}: FormProps) {
  // Row-level billing state for RH/014 Blood Sugar Medication Administration
  const [rh014BillingId, setRh014BillingId] = useState<string | null>(null);

  const defaultStaffName = completedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim() : 'Attending Staff');

  const updateField = (key: string, value: any) => {
    setData(prev => ({ ...prev, [key]: value }));
  };

  const toggleCheck = (key: string) => {
    setData(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const selectAllInGroup = (keys: string[], targetVal: boolean = true) => {
    setData(prev => {
      const next = { ...prev };
      keys.forEach(k => { next[k] = targetVal; });
      return next;
    });
  };

  const autoAddedTodayRef = React.useRef<string>('');
  useEffect(() => {
    if (code === 'RH/010') {
      const nowStr = getHospitalCurrentTime();
      const todayStr = formatDate(new Date());
      const defaultSign = data.nurseSign || defaultStaffName || 'Staff RN';
      const isRowEmpty = (r: any) =>
        !String(r?.temp || '').trim() &&
        !String(r?.pulse || '').trim() &&
        !String(r?.bp || '').trim() &&
        !String(r?.spo2 || '').trim() &&
        !String(r?.rr || '').trim() &&
        !String(r?.gcs || '').trim();

      if (!data.observations || !Array.isArray(data.observations) || data.observations.length === 0) {
        const initialRow = {
          date: todayStr,
          time: nowStr,
          temp: '',
          temperature: '',
          pulse: '',
          bp: '',
          bloodPressure: '',
          spo2: '',
          spO2: '',
          rr: '',
          respiratoryRate: '',
          urine: '',
          urineOutput: '',
          gcs: '',
          nurseSign: defaultSign,
          staffSignature: defaultSign,
        };
        setData(prev => {
          if (!prev.observations || !Array.isArray(prev.observations) || prev.observations.length === 0) {
            return { ...prev, observations: [initialRow] };
          }
          return prev;
        });
      } else if (data.observations.length === 1 && isRowEmpty(data.observations[0])) {
        const onlyRow = data.observations[0];
        if (onlyRow.date !== todayStr || !onlyRow.time) {
          setData(prev => {
            const obs = Array.isArray(prev.observations) ? prev.observations : [];
            if (obs.length === 1 && isRowEmpty(obs[0]) && (obs[0].date !== todayStr || !obs[0].time)) {
              return {
                ...prev,
                observations: [{ ...obs[0], date: todayStr, time: nowStr }]
              };
            }
            return prev;
          });
        }
      } else {
        const hasTodayRow = data.observations.some((r: any) => String(r?.date || '').trim() === todayStr);
        if (!hasTodayRow && autoAddedTodayRef.current !== todayStr) {
          autoAddedTodayRef.current = todayStr;
          const todayBlankRow = {
            date: todayStr,
            time: nowStr,
            temp: '',
            temperature: '',
            pulse: '',
            bp: '',
            bloodPressure: '',
            spo2: '',
            spO2: '',
            rr: '',
            respiratoryRate: '',
            urine: '',
            urineOutput: '',
            gcs: '',
            nurseSign: defaultSign,
            staffSignature: defaultSign,
          };
          setData(prev => {
            const obs = Array.isArray(prev.observations) ? prev.observations : [];
            if (obs.some((r: any) => String(r?.date || '').trim() === todayStr)) return prev;
            return { ...prev, observations: [...obs, todayBlankRow] };
          });
        }
      }
    }
  }, [code, data.observations, data.nurseSign, defaultStaffName, setData]);

  switch (code) {
    case 'RH/010': {
      const observations: any[] = (Array.isArray(data.observations) && data.observations.length > 0)
        ? data.observations
        : [{
            date: formatDate(new Date()),
            time: getHospitalCurrentTime(),
            temp: '',
            temperature: '',
            pulse: '',
            bp: '',
            bloodPressure: '',
            spo2: '',
            spO2: '',
            rr: '',
            respiratoryRate: '',
            urine: '',
            urineOutput: '',
            gcs: '',
            nurseSign: data.nurseSign || defaultStaffName || 'Staff RN',
            staffSignature: data.nurseSign || defaultStaffName || 'Staff RN',
          }];

      // Check if any medication was stopped or flagged for adverse reaction in RH/012 Drug Chart
      const drugChartMeds: any[] = savedFormsMap['RH/012']?.parsedData?.medications || [];
      const stoppedMeds = drugChartMeds.filter((m: any) => m.status === 'STOPPED' || m.stoppedReason);

      const formatBpAutoSlash = (raw: string, prevRaw: string) => {
        const cleaned = raw.replace(/[^\d/]/g, '');
        // Allow user to backspace over '/' cleanly
        if (prevRaw.endsWith('/') && cleaned === prevRaw.slice(0, -1)) {
          return cleaned;
        }
        if (cleaned.includes('/')) {
          const [sys, ...rest] = cleaned.split('/');
          return `${sys.slice(0, 3)}/${rest.join('').slice(0, 3)}`;
        }
        const digits = cleaned.slice(0, 6);
        if (digits.length <= 3) {
          // If 3 digits starting with 4-9 (e.g. 906 -> 90/6), split after 2 digits
          if (digits.length === 3 && Number(digits[0]) >= 4) {
            return `${digits.slice(0, 2)}/${digits.slice(2)}`;
          }
          return digits;
        }
        // 4+ digits: split at 2 if starts with 4-9 (e.g. 9060 -> 90/60), else at 3 (e.g. 12080 -> 120/80)
        const splitIdx = Number(digits[0]) >= 4 ? 2 : 3;
        return `${digits.slice(0, splitIdx)}/${digits.slice(splitIdx, splitIdx + 3)}`;
      };

      const handleUpdateObs = (idx: number, field: string, val: any) => {
        const next = [...observations];
        const currentRow = next[idx] || {};
        const finalVal = field === 'bp' ? formatBpAutoSlash(String(val ?? ''), String(currentRow.bp ?? '')) : val;
        const updatedRow = {
          ...currentRow,
          date: currentRow.date !== undefined ? currentRow.date : formatDate(new Date()),
          [field]: finalVal
        };
        // Sync canonical aliases so both data-entry and PDF generator read consistent values
        if (field === 'temp') updatedRow.temperature = finalVal;
        if (field === 'bp') updatedRow.bloodPressure = finalVal;
        if (field === 'spo2') updatedRow.spO2 = finalVal;
        if (field === 'rr') updatedRow.respiratoryRate = finalVal;
        if (field === 'urine') updatedRow.urineOutput = finalVal;
        if (field === 'nurseSign') updatedRow.staffSignature = finalVal;
        next[idx] = updatedRow;
        updateField('observations', next);
      };

      const handleAddObs = () => {
        const nowStr = getHospitalCurrentTime();
        const todayStr = formatDate(new Date());
        const defaultSign = data.nurseSign || defaultStaffName || 'Staff RN';
        const newRow = {
          date: todayStr,
          time: nowStr,
          temp: '',
          temperature: '',
          pulse: '',
          bp: '',
          bloodPressure: '',
          spo2: '',
          spO2: '',
          rr: '',
          respiratoryRate: '',
          urine: '',
          urineOutput: '',
          gcs: '',
          nurseSign: defaultSign,
          staffSignature: defaultSign,
        };
        updateField('observations', [...observations, newRow]);
      };

      const handleRemoveObs = (idx: number) => {
        const next = observations.filter((_, i) => i !== idx);
        if (next.length === 0) {
          const nowStr = getHospitalCurrentTime();
          const todayStr = formatDate(new Date());
          const defaultSign = data.nurseSign || defaultStaffName || 'Staff RN';
          const freshRow = {
            date: todayStr,
            time: nowStr,
            temp: '',
            temperature: '',
            pulse: '',
            bp: '',
            bloodPressure: '',
            spo2: '',
            spO2: '',
            rr: '',
            respiratoryRate: '',
            urine: '',
            urineOutput: '',
            gcs: '',
            nurseSign: defaultSign,
            staffSignature: defaultSign,
          };
          updateField('observations', [freshRow]);
        } else {
          updateField('observations', next);
        }
      };

      return (
        <div className="space-y-2">
          {/* Active Adverse Drug Reaction Alert Banner (Compact 1-Liner) */}
          {stoppedMeds.length > 0 && (
            <div className="px-2.5 py-1 bg-red-50 border border-red-300 rounded text-xs flex items-center justify-between gap-2 shadow-2xs">
              <div className="flex items-center gap-1.5 text-red-950 text-[11px] font-semibold truncate">
                <AlertTriangle size={13} className="text-red-700 shrink-0" />
                <span>
                  <strong>⚠️ {stoppedMeds.length} Med(s) Stopped in Drug Chart:</strong> {stoppedMeds.map((sm: any) => `${sm.name} (${sm.stoppedReason || 'Stopped'})`).join(' • ')}
                </span>
              </div>
              <span className="text-[10px] text-red-800 font-bold shrink-0">
                Monitor vitals closely
              </span>
            </div>
          )}

          <div className="px-3 py-1.5 bg-teal-50 border border-teal-200 rounded-lg flex items-center justify-between gap-3 text-xs">
            <span className="font-bold text-teal-950 uppercase text-[11px]">Hourly Bedside Vitals & Monitoring</span>
            <button
              type="button"
              onClick={handleAddObs}
              className="flex items-center gap-1 px-2.5 py-0.5 bg-teal-700 hover:bg-teal-800 text-white rounded text-xs font-bold transition cursor-pointer shadow-2xs"
            >
              <Plus size={12} />
              <span>+ Add Hourly Reading</span>
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto shadow-2xs">
            <table className="w-full text-left text-xs border-collapse min-w-[1000px]">
              <thead className="bg-[#f8fafc] border-b border-slate-300 text-[#b45309] text-[11px] uppercase font-bold select-none sticky top-0 z-10 shadow-2xs">
                <tr className="divide-x divide-slate-200">
                  <th className="py-2.5 px-3 w-28 whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      <span>Date</span>
                      <Calendar size={10} className="opacity-50" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 w-24 whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      <span>Time</span>
                      <Clock size={10} className="opacity-50" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 w-24 text-center whitespace-nowrap">Temp (°F)</th>
                  <th className="py-2.5 px-3 w-24 text-center whitespace-nowrap">Pulse (bpm)</th>
                  <th className="py-2.5 px-3 w-32 text-center whitespace-nowrap">BP (mmHg)</th>
                  <th className="py-2.5 px-3 w-20 text-center whitespace-nowrap">SpO2 (%)</th>
                  <th className="py-2.5 px-3 w-24 text-center whitespace-nowrap">RR (/min)</th>
                  <th className="py-2.5 px-3 w-20 text-center whitespace-nowrap">GCS (/15)</th>
                  <th className="py-2.5 px-3 min-w-[140px] whitespace-nowrap">Nurse Sign</th>
                  <th className="py-2.5 px-3 text-center w-10 whitespace-nowrap">Del</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {observations.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="p-8 text-center text-slate-400 text-xs italic">
                      No hourly readings recorded yet. Click "+ Add Hourly Reading" above or choose a Quick Template.
                    </td>
                  </tr>
                ) : (
                  observations.map((row, idx) => {
                    const bpVal = validateVital('bp', row.bp);
                    const pulseVal = validateVital('pulse', row.pulse);
                    const tempVal = validateVital('temp', row.temp);
                    const spo2Val = validateVital('spo2', row.spo2);
                    const rrVal = validateVital('rr', row.rr);
                    const gcsVal = validateVital('gcs', row.gcs);

                    const hasRowError = !bpVal.isValid || !pulseVal.isValid || !tempVal.isValid || !spo2Val.isValid || !rrVal.isValid || !gcsVal.isValid;
                    const isMint = idx % 2 === 0;

                    return (
                      <tr
                        key={idx}
                        className={`divide-x divide-slate-200 transition-colors ${
                          hasRowError
                            ? 'bg-rose-50/70 border-l-4 border-rose-500'
                            : isMint
                            ? 'bg-[#eef8f1] hover:bg-[#e4f4e8]'
                            : 'bg-white hover:bg-slate-50'
                        }`}
                      >
                        <td className="p-2 align-top">
                          <input
                            type="text"
                            placeholder="DD/MM/YYYY"
                            className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 text-center focus:outline-none focus:ring-1 focus:ring-teal-600"
                            value={row.date !== undefined ? row.date : formatDate(new Date())}
                            onChange={e => handleUpdateObs(idx, 'date', e.target.value)}
                          />
                        </td>
                        <td className="p-2 align-top">
                          <input
                            type="text"
                            placeholder="HH:MM"
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900 text-center focus:outline-none focus:ring-1 focus:ring-teal-600"
                            value={row.time || ''}
                            onChange={e => handleUpdateObs(idx, 'time', e.target.value)}
                          />
                        </td>
                        <td className="p-2 align-top">
                          <div>
                            <input
                              type="text"
                              placeholder="e.g. 98.4"
                              className={`w-full px-2 py-1.5 bg-white border rounded text-xs text-center font-medium placeholder:text-slate-300 placeholder:font-normal transition ${
                                !tempVal.isValid
                                  ? 'border-red-500 bg-red-50 text-red-900 ring-1 ring-red-400'
                                  : 'border-slate-300 text-slate-900 focus:border-teal-600'
                              }`}
                              value={row.temp || ''}
                              onChange={e => handleUpdateObs(idx, 'temp', e.target.value)}
                            />
                            {!tempVal.isValid && (
                              <div
                                className="flex items-center justify-center gap-1 mt-1 text-[10px] font-bold text-red-700 bg-red-50 py-0.5 px-1.5 rounded border border-red-200 whitespace-nowrap leading-none"
                                title={tempVal.warning}
                              >
                                <AlertCircle size={10} className="shrink-0 text-red-600" />
                                <span>{tempVal.shortWarning || tempVal.warning}</span>
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="p-2 align-top">
                          <div>
                            <input
                              type="text"
                              placeholder="e.g. 76"
                              className={`w-full px-2 py-1.5 bg-white border rounded text-xs text-center font-bold placeholder:text-slate-300 placeholder:font-normal transition ${
                                !pulseVal.isValid
                                  ? 'border-red-500 bg-red-50 text-red-900 ring-1 ring-red-400'
                                  : 'border-slate-300 text-teal-800 focus:border-teal-600'
                              }`}
                              value={row.pulse || ''}
                              onChange={e => handleUpdateObs(idx, 'pulse', e.target.value)}
                            />
                            {!pulseVal.isValid && (
                              <div
                                className="flex items-center justify-center gap-1 mt-1 text-[10px] font-bold text-red-700 bg-red-50 py-0.5 px-1.5 rounded border border-red-200 whitespace-nowrap leading-none"
                                title={pulseVal.warning}
                              >
                                <AlertCircle size={10} className="shrink-0 text-red-600" />
                                <span>{pulseVal.shortWarning || pulseVal.warning}</span>
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="p-2 align-top">
                          <div>
                            <input
                              type="text"
                              placeholder="e.g. 120/80"
                              className={`w-full px-2.5 py-1.5 bg-white border rounded text-xs text-center font-bold placeholder:text-slate-300 placeholder:font-normal transition ${
                                !bpVal.isValid
                                  ? 'border-red-500 bg-red-50 text-red-900 ring-1 ring-red-400'
                                  : 'border-slate-300 text-slate-900 focus:border-teal-600'
                              }`}
                              value={row.bp || ''}
                              onChange={e => handleUpdateObs(idx, 'bp', e.target.value)}
                            />
                            {!bpVal.isValid && (
                              <div
                                className="flex items-center justify-center gap-1 mt-1 text-[10px] font-bold text-red-700 bg-red-50 py-0.5 px-1.5 rounded border border-red-200 whitespace-nowrap leading-none"
                                title={bpVal.warning}
                              >
                                <AlertCircle size={10} className="shrink-0 text-red-600" />
                                <span>{bpVal.shortWarning || bpVal.warning}</span>
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="p-2 align-top">
                          <div>
                            <input
                              type="text"
                              placeholder="e.g. 99"
                              className={`w-full px-2 py-1.5 bg-white border rounded text-xs text-center font-bold placeholder:text-slate-300 placeholder:font-normal transition ${
                                !spo2Val.isValid
                                  ? 'border-red-500 bg-red-50 text-red-900 ring-1 ring-red-400'
                                  : 'border-slate-300 text-blue-800 focus:border-teal-600'
                              }`}
                              value={row.spo2 || ''}
                              onChange={e => handleUpdateObs(idx, 'spo2', e.target.value)}
                            />
                            {!spo2Val.isValid && (
                              <div
                                className="flex items-center justify-center gap-1 mt-1 text-[10px] font-bold text-red-700 bg-red-50 py-0.5 px-1.5 rounded border border-red-200 whitespace-nowrap leading-none"
                                title={spo2Val.warning}
                              >
                                <AlertCircle size={10} className="shrink-0 text-red-600" />
                                <span>{spo2Val.shortWarning || spo2Val.warning}</span>
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="p-2 align-top">
                          <div>
                            <input
                              type="text"
                              placeholder="e.g. 18"
                              className={`w-full px-2 py-1.5 bg-white border rounded text-xs text-center font-medium placeholder:text-slate-300 placeholder:font-normal transition ${
                                !rrVal.isValid
                                  ? 'border-red-500 bg-red-50 text-red-900 ring-1 ring-red-400'
                                  : 'border-slate-300 text-slate-800 focus:border-teal-600'
                              }`}
                              value={row.rr || ''}
                              onChange={e => handleUpdateObs(idx, 'rr', e.target.value)}
                            />
                            {!rrVal.isValid && (
                              <div
                                className="flex items-center justify-center gap-1 mt-1 text-[10px] font-bold text-red-700 bg-red-50 py-0.5 px-1.5 rounded border border-red-200 whitespace-nowrap leading-none"
                                title={rrVal.warning}
                              >
                                <AlertCircle size={10} className="shrink-0 text-red-600" />
                                <span>{rrVal.shortWarning || rrVal.warning}</span>
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="p-2 align-top">
                          <div>
                            <input
                              type="text"
                              placeholder="e.g. 15"
                              className={`w-full px-2 py-1.5 bg-white border rounded text-xs text-center font-bold placeholder:text-slate-300 placeholder:font-normal transition ${
                                !gcsVal.isValid
                                  ? 'border-red-500 bg-red-50 text-red-900 ring-1 ring-red-400'
                                  : 'border-slate-300 text-emerald-800 focus:border-teal-600'
                              }`}
                              value={row.gcs || ''}
                              onChange={e => handleUpdateObs(idx, 'gcs', e.target.value)}
                            />
                            {!gcsVal.isValid && (
                              <div
                                className="flex items-center justify-center gap-1 mt-1 text-[10px] font-bold text-red-700 bg-red-50 py-0.5 px-1.5 rounded border border-red-200 whitespace-nowrap leading-none"
                                title={gcsVal.warning}
                              >
                                <AlertCircle size={10} className="shrink-0 text-red-600" />
                                <span>{gcsVal.shortWarning || gcsVal.warning}</span>
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="p-2 align-top">
                          <input
                            type="text"
                            list="active-nurses-list"
                            placeholder="Staff RN"
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-600"
                            value={row.nurseSign || ''}
                            onChange={e => handleUpdateObs(idx, 'nurseSign', e.target.value)}
                          />
                        </td>
                        <td className="p-2 align-top text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveObs(idx)}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded transition cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/011: VITALS CHART (TPR GRAPHIC SHEET)
    // -------------------------------------------------------------------------
    case 'RH/011': {
      return (
        <div className="space-y-2">
          <div className="px-3 py-1.5 bg-teal-50 border border-teal-200 rounded-lg text-xs text-teal-950 font-bold uppercase flex items-center justify-between">
            <span>Temperature - Pulse - Respiration (TPR) Daily Graphical Vitals Record</span>
            <span className="text-[11px] font-normal text-teal-700">Click quick action pill or type custom value (auto-remembered)</span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            <QuickActionVitalInput
              label="Day of Inpatient Stay"
              placeholder="Day 1"
              storageKey="admissionDay"
              value={data.admissionDay || ''}
              defaultPresets={['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5']}
              onChange={val => updateField('admissionDay', val)}
            />
            <QuickActionVitalInput
              label="Target Blood Pressure"
              placeholder="120/80 mmHg"
              storageKey="targetBp"
              value={data.targetBp || ''}
              validatorType="bp"
              defaultPresets={['110/70', '120/80', '130/85', '140/90', '120/80 mmHg']}
              onChange={val => updateField('targetBp', val)}
            />
            <QuickActionVitalInput
              label="Target SpO2"
              placeholder="> 95% on Room Air"
              storageKey="targetSpo2"
              value={data.targetSpo2 || ''}
              defaultPresets={['98', '> 95% on Room Air', '99%', '100%']}
              onChange={val => updateField('targetSpo2', val)}
            />
            <QuickActionVitalInput
              label="Diet Protocol"
              placeholder="Normal Soft Oral / Diabetic Diet"
              storageKey="diet"
              value={data.diet || ''}
              defaultPresets={['Normal Soft Oral', 'Diabetic Diet', 'Low Salt Diet', 'NPO / Liquid Diet']}
              onChange={val => updateField('diet', val)}
            />
          </div>

          <div className="p-2.5 bg-white border border-slate-200 rounded-lg space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 uppercase">Current Shift TPR Vitals</span>
              <span className="text-[11px] text-slate-500 font-medium">Quick 1-click presets matching bedside nurse monitoring</span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              <QuickActionVitalInput
                label="Morning Temp (°F)"
                placeholder="98.4"
                textCenter={true}
                validatorType="temp"
                storageKey="temp"
                value={data.morningTemp || ''}
                defaultPresets={['98.4', '98.6', '99.0', '100.4']}
                onChange={val => updateField('morningTemp', val)}
              />
              <QuickActionVitalInput
                label="Evening Temp (°F)"
                placeholder="98.6"
                textCenter={true}
                validatorType="temp"
                storageKey="temp"
                value={data.eveningTemp || ''}
                defaultPresets={['98.4', '98.6', '99.0', '100.4']}
                onChange={val => updateField('eveningTemp', val)}
              />
              <QuickActionVitalInput
                label="Morning Pulse (bpm)"
                placeholder="76"
                textCenter={true}
                validatorType="pulse"
                storageKey="pulse"
                value={data.morningPulse || ''}
                defaultPresets={['68', '72', '76', '84']}
                onChange={val => updateField('morningPulse', val)}
              />
              <QuickActionVitalInput
                label="Evening Pulse (bpm)"
                placeholder="78"
                textCenter={true}
                validatorType="pulse"
                storageKey="pulse"
                value={data.eveningPulse || ''}
                defaultPresets={['68', '72', '76', '84']}
                onChange={val => updateField('eveningPulse', val)}
              />
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/030: INVESTIGATIONS CHART
    // -------------------------------------------------------------------------
    case 'RH/013': {
      const entries: any[] = Array.isArray(data.entries) ? data.entries : [];

      const handleUpdateEntry = (index: number, field: string, value: any) => {
        const next = [...entries];
        next[index] = { ...next[index], [field]: value };
        updateField('entries', next);
      };

      const handleAddEntry = () => {
        const newEntry = {
          id: Date.now().toString(),
          time: getHospitalCurrentTime(),
          oral: '',
          iv: '',
          urine: '',
          drain: '',
          nurseSign: ''
        };

        updateField('entries', [...entries, newEntry]);
      };



      const handleRemoveEntry = (index: number) => {
        const next = entries.filter((_, i) => i !== index);
        updateField('entries', next);
      };



      let totalOral = 0, totalIv = 0, totalUrine = 0, totalDrain = 0;
      entries.forEach(e => {
        totalOral += parseFloat(e.oral) || 0;
        totalIv += parseFloat(e.iv) || 0;
        totalUrine += parseFloat(e.urine) || 0;
        totalDrain += parseFloat(e.drain) || 0;
      });
      const grandIn = totalOral + totalIv;
      const grandOut = totalUrine + totalDrain;
      const netBalance = grandIn - grandOut;

      return (
        <div className="space-y-2">
          {/* Summary Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="p-2 px-3 bg-blue-50 border border-blue-200 rounded-lg">
              <span className="text-[10.5px] font-bold text-blue-700 uppercase">Total Fluid Intake</span>
              <div className="text-lg font-bold text-blue-900 mt-0.5">{grandIn} <span className="text-xs font-normal text-blue-700">ml</span></div>
              <span className="text-[10px] text-blue-600">Oral: {totalOral}ml | IV: {totalIv}ml</span>
            </div>
            <div className="p-2 px-3 bg-amber-50 border border-amber-200 rounded-lg">
              <span className="text-[10.5px] font-bold text-amber-700 uppercase">Total Fluid Output</span>
              <div className="text-lg font-bold text-amber-900 mt-0.5">{grandOut} <span className="text-xs font-normal text-amber-700">ml</span></div>
              <span className="text-[10px] text-amber-600">Urine: {totalUrine}ml | Drain: {totalDrain}ml</span>
            </div>
            <div className={`p-2 px-3 border rounded-lg ${netBalance >= 0 ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-200 text-red-900'}`}>
              <span className="text-[10.5px] font-bold uppercase">24-Hour Net Balance</span>
              <div className="text-lg font-bold mt-0.5">
                {netBalance > 0 ? `+${netBalance}` : netBalance} <span className="text-xs font-normal">ml</span>
              </div>
              <span className="text-[10px] font-semibold">{netBalance >= 0 ? 'Positive fluid balance' : 'Negative fluid deficit'}</span>
            </div>
          </div>

          {/* Interactive Fluid Table */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-2xs">
            <div className="px-3 py-1.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 uppercase flex items-center gap-1.5">
                <Droplets size={13} className="text-blue-600" />
                <span>24-Hour Intake & Output Intervals</span>
              </span>
              <button
                type="button"
                onClick={handleAddEntry}
                className="flex items-center gap-1 px-2 py-0.5 bg-teal-700 hover:bg-teal-800 text-white rounded text-xs font-bold transition cursor-pointer"
              >
                <Plus size={11} />
                <span>+ Add Time Slot</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#f8fafc] border-b border-slate-300 text-[#b45309] text-[11px] uppercase font-bold select-none sticky top-0 z-10 shadow-2xs">
                  <tr className="divide-x divide-slate-200">
                    <th className="py-2 px-2.5 w-28 whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <span>Time Slot</span>
                        <ArrowUpDown size={8} className="opacity-40" />
                      </div>
                    </th>
                    <th className="py-2 px-2.5 w-24 whitespace-nowrap">Oral / RT (ml)</th>
                    <th className="py-2 px-2.5 w-24 whitespace-nowrap">IV Fluids (ml)</th>
                    <th className="py-2 px-2.5 w-24 bg-blue-50/50 whitespace-nowrap">Total In</th>
                    <th className="py-2 px-2.5 w-24 whitespace-nowrap">Urine (ml)</th>
                    <th className="py-2 px-2.5 w-24 whitespace-nowrap">Drain/Vom (ml)</th>
                    <th className="py-2 px-2.5 w-24 bg-amber-50/50 whitespace-nowrap">Total Out</th>
                    <th className="py-2 px-2.5 w-24 whitespace-nowrap">Balance</th>
                    <th className="py-2 px-2.5 w-24 whitespace-nowrap">Nurse Sign</th>
                    <th className="py-2 px-2.5 text-center w-8 whitespace-nowrap">Del</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {entries.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="p-8 text-center text-slate-400 text-xs italic">
                        No fluid balance readings recorded yet. Click "+ Add Time Slot Entry" above to record intake or output.
                      </td>
                    </tr>
                  ) : (
                    entries.map((item, idx) => {
                      const isMint = idx % 2 === 0;
                      const rowIn = (parseFloat(item.oral) || 0) + (parseFloat(item.iv) || 0);
                    const rowOut = (parseFloat(item.urine) || 0) + (parseFloat(item.drain) || 0);
                    const rowBal = rowIn - rowOut;
                    const hasRowData = Boolean(item.oral || item.iv || item.urine || item.drain);

                    return (
                      <tr key={item.id || idx} className="hover:bg-slate-50 transition">
                        <td className="p-1.5">
                          <input
                            type="text"
                            placeholder="10:00 AM"
                            className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600"
                            value={item.time || ''}
                            onChange={e => handleUpdateEntry(idx, 'time', e.target.value)}
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            type="number"
                            placeholder="0"
                            className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-600"
                            value={item.oral || ''}
                            onChange={e => handleUpdateEntry(idx, 'oral', e.target.value)}
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            type="number"
                            placeholder="0"
                            className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-600"
                            value={item.iv || ''}
                            onChange={e => handleUpdateEntry(idx, 'iv', e.target.value)}
                          />
                        </td>
                        <td className="p-1.5 font-bold text-blue-900 bg-blue-50/30 text-center">
                          {hasRowData ? `${rowIn} ml` : '-'}
                        </td>
                        <td className="p-1.5">
                          <input
                            type="number"
                            placeholder="0"
                            className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-600"
                            value={item.urine || ''}
                            onChange={e => handleUpdateEntry(idx, 'urine', e.target.value)}
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            type="number"
                            placeholder="0"
                            className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-600"
                            value={item.drain || ''}
                            onChange={e => handleUpdateEntry(idx, 'drain', e.target.value)}
                          />
                        </td>
                        <td className="p-1.5 font-bold text-amber-900 bg-amber-50/30 text-center">
                          {hasRowData ? `${rowOut} ml` : '-'}
                        </td>
                        <td className={`p-1.5 font-bold text-center ${rowBal >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                          {hasRowData ? (rowBal > 0 ? `+${rowBal}` : `${rowBal}`) : '-'}
                        </td>
                        <td className="p-1.5">
                          <input
                            type="text"
                            placeholder="Staff RN"
                            className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-600"
                            value={item.nurseSign || ''}
                            onChange={e => handleUpdateEntry(idx, 'nurseSign', e.target.value)}
                          />
                        </td>
                        <td className="p-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveEntry(idx)}
                            className="p-1 text-slate-400 hover:text-red-600 rounded transition cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    );
                  }))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Fluid Directives & Doctor Orders */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Fluid Restriction / Target Directive</label>
              <input
                type="text"
                placeholder="e.g. Restrict oral intake to 1500 ml/24h or Target positive balance +300ml"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600"
                value={data.fluidRestriction || ''}
                onChange={e => updateField('fluidRestriction', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Catheter & Output Notes</label>
              <input
                type="text"
                placeholder="e.g. Foley catheter clear yellow urine, drain output non-hemorrhagic"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600"
                value={data.notes || ''}
                onChange={e => updateField('notes', e.target.value)}
              />
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/014: DIABETIC BLOOD SUGAR & INSULIN TRACKING
    // -------------------------------------------------------------------------
    case 'RH/014': {
      const readings: any[] = Array.isArray(data.readings) ? data.readings : [];

      const staffList = [
        ...(admission?.doctor ? [{
          label: `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''} (Admitting Doctor)`.trim(),
          value: `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim(),
          type: 'DOCTOR' as const
        }] : []),
        ...doctors.map(d => ({
          label: `Dr. ${d.firstName} ${d.lastName || ''}`.trim(),
          value: `Dr. ${d.firstName} ${d.lastName || ''}`.trim(),
          type: 'DOCTOR' as const
        })),
        ...nurses.map(n => ({
          label: `Staff ${n.firstName} ${n.lastName || ''}`.trim(),
          value: `Staff ${n.firstName} ${n.lastName || ''}`.trim(),
          type: 'NURSE' as const
        }))
      ];

      const handleUpdateReading = (index: number, field: string, value: any) => {
        const next = [...readings];
        next[index] = { ...next[index], [field]: value };
        updateField('readings', next);
      };

      const handleAddReading = () => {
        const newReading = {
          id: Date.now().toString(),
          timing: 'Random / Bedside',
          time: getHospitalCurrentTime(),
          sugar: '',
          insulinType: '',
          itemId: null,
          dose: '',
          site: 'Abdomen',
          givenBy: defaultStaffName,
          nurseSign: defaultStaffName,
          isBilled: false,
          cost: null
        };

        updateField('readings', [...readings, newReading]);
      };

      const handleRemoveReading = (index: number) => {
        const next = readings.filter((_, i) => i !== index);
        updateField('readings', next);
      };

      const handleBillMedication = async (r: any, idx: number) => {
        if (!r.insulinType || !r.insulinType.trim()) {
          toast.error('Please enter or select a medicine/insulin name first');
          return;
        }
        const admissionId = admission?.id || admission?.admissionNumber;
        if (!admissionId) {
          toast.error('Admission ID not found');
          return;
        }

        const rowId = r.id || String(idx);
        setRh014BillingId(rowId);
        const loadingToast = toast.loading(`Billing ${r.insulinType} & deducting pharmacy stock...`);

        try {
          const givenStaff = r.givenBy || r.nurseSign || defaultStaffName;
          const doseText = r.dose ? `${r.dose}` : '1 Dose';
          const siteText = r.site || 'Abdomen';
          const sugarText = r.sugar ? `${r.sugar} mg/dL` : 'Not recorded';

          const payload = {
            medicineName: r.insulinType.trim(),
            dosage: doseText,
            route: siteText === 'IV / Infusion' ? 'IV' : (siteText === 'Oral' ? 'ORAL' : 'SUBCUTANEOUS'),
            frequency: 'STAT / Sliding Scale',
            duration: '1 dose',
            quantity: 1,
            prescribedBy: givenStaff,
            itemId: r.itemId || null,
            cost: r.cost ? parseFloat(r.cost) : null,
            notes: `Administered via RH/014 Blood Sugar Monitoring Chart (Sugar: ${sugarText}, Site: ${siteText}, Given By: ${givenStaff})`
          };

          const res = await fetch(`/api/ip/admissions/${admissionId}/medications`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });

          if (!res.ok) {
            const err = await res.json();
            throw new Error(err.error || 'Failed to bill medication');
          }

          const createdMed = await res.json();

          // Also record MAR administration log
          if (createdMed?.id) {
            await fetch(`/api/ip/admissions/${admissionId}/medications/${createdMed.id}/administer`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                administeredBy: givenStaff,
                status: 'GIVEN',
                notes: `RH/014 Blood Sugar Chart: ${sugarText} at ${r.time || 'bedside'}`
              })
            }).catch(e => console.warn('Could not record MAR administration:', e));
          }

          const nextReadings = [...readings];
          nextReadings[idx] = {
            ...nextReadings[idx],
            givenBy: givenStaff,
            nurseSign: givenStaff,
            isBilled: true,
            billedMedId: createdMed.id,
            billedAt: new Date().toISOString(),
            cost: createdMed.cost || r.cost || null
          };
          updateField('readings', nextReadings);

          toast.success(`✓ ${r.insulinType} billed to Patient IP Bill! (1 unit deducted from Pharmacy stock)`, { id: loadingToast });
        } catch (err: any) {
          console.error('Error billing medication:', err);
          toast.error('Failed to bill medication: ' + err.message, { id: loadingToast });
        } finally {
          setRh014BillingId(null);
        }
      };

      const mealTimingOptions = [
        'Random / Bedside',
        'Fasting (F)',
        'Post Breakfast (PP)',
        'Pre Lunch',
        'Post Lunch',
        'Pre Dinner',
        'Post Dinner',
        'Bedtime',
        'Emergency STAT'
      ];

      return (
        <div className="space-y-2.5">
          {/* Target Sugar Bar & Protocol Header */}
          <div className="px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-md flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-white border border-slate-200 text-[11px] font-medium text-slate-700">
                <Activity className="text-slate-500" size={13} />
                <span>Target Glycemic Range</span>
              </span>
              <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                100 – 160 <span className="text-[11px] font-normal text-slate-500">mg/dL</span>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleAddReading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-md text-xs font-medium transition-colors cursor-pointer shadow-xs"
              >
                <Plus size={13} />
                <span>Add Reading</span>
              </button>
              {onOpenPrescription && (
                <button
                  type="button"
                  onClick={onOpenPrescription}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-md text-xs font-medium transition-colors cursor-pointer shadow-2xs"
                  title="Open Universal Medical Prescription Screen"
                >
                  <Pill size={13} className="text-slate-500" />
                  <span>Prescribe Medication</span>
                </button>
              )}
            </div>
          </div>

          {/* Active Prescribed Inpatient Medications (One-Click Quick Population) */}
          {liveAdmissionMeds && liveAdmissionMeds.length > 0 && (
            <div className="px-3.5 py-2 bg-white border border-slate-200 rounded-md flex flex-wrap items-center gap-1.5 text-xs">
              <span className="font-medium text-slate-500 text-[11px] flex items-center gap-1 mr-1">
                <Pill size={12} className="text-slate-400" />
                <span>Active Prescriptions:</span>
              </span>
              {liveAdmissionMeds
                .filter((m: any) => m.status !== 'STOPPED')
                .map((m: any, mIdx: number) => {
                  const mName = m.medicineName || m.name || '';
                  const mDose = m.dosage || m.dose || '';
                  const mRoute = m.route || '';
                  return (
                    <button
                      key={m.id || mIdx}
                      type="button"
                      onClick={() => {
                        const newReading = {
                          id: Date.now().toString(),
                          timing: 'Random / Bedside',
                          time: getHospitalCurrentTime(),
                          sugar: '',
                          insulinType: mName,
                          itemId: m.itemId || null,
                          dose: mDose,
                          site: mRoute.toUpperCase().includes('IV') ? 'IV / Infusion' : (mRoute.toUpperCase().includes('ORAL') ? 'Oral' : 'Abdomen'),
                          givenBy: defaultStaffName,
                          nurseSign: defaultStaffName,
                          isBilled: false,
                          cost: m.cost || null
                        };
                        updateField('readings', [...readings, newReading]);
                        toast.success(`Added row for ${mName}`);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded text-xs transition-colors cursor-pointer"
                      title={`Click to add a monitoring row pre-filled with ${mName}`}
                    >
                      <Plus size={10} className="text-slate-400" />
                      <span className="font-medium">{mName}</span>
                      {mDose && <span className="text-[10px] text-slate-500 font-mono tabular-nums">({mDose})</span>}
                    </button>
                  );
                })}
            </div>
          )}

          {/* Interactive Readings Table */}
          <div className="bg-white border border-slate-200 rounded-md overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-600 text-[11px] font-semibold select-none sticky top-0 z-10">
                  <tr className="divide-x divide-slate-200">
                    <th className="py-2 px-2.5 w-36 whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <span>Meal Timing</span>
                        <ArrowUpDown size={10} className="opacity-40" />
                      </div>
                    </th>
                    <th className="py-2 px-2.5 w-20 whitespace-nowrap">Time</th>
                    <th className="py-2 px-2.5 w-32 whitespace-nowrap">Blood Sugar (mg/dL)</th>
                    <th className="py-2 px-2.5 min-w-[220px] whitespace-nowrap">Medication / Insulin</th>
                    <th className="py-2 px-2.5 w-20 whitespace-nowrap">Dose</th>
                    <th className="py-2 px-2.5 w-28 whitespace-nowrap">Site</th>
                    <th className="py-2 px-2.5 min-w-[180px] whitespace-nowrap">Given By</th>
                    <th className="py-2 px-2.5 text-center w-32 whitespace-nowrap">Bill Log & Stock</th>
                    <th className="py-2 px-2 text-center w-8 whitespace-nowrap"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {readings.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-10 px-4 text-center">
                        <div className="flex flex-col items-center justify-center gap-1 text-slate-400">
                          <Activity size={22} className="stroke-[1.5] text-slate-300" />
                          <p className="text-xs font-medium text-slate-600 mt-1">No blood sugar readings recorded yet</p>
                          <p className="text-[11px] text-slate-400">Click &ldquo;Add Reading&rdquo; or select an active prescription above to record bedside vitals.</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    readings.map((r, idx) => {
                      const sugarVal = parseFloat(r.sugar);
                      let sugarPillClass = 'border-slate-200 text-slate-900 bg-white';
                      if (!isNaN(sugarVal)) {
                        if (sugarVal < 70) sugarPillClass = 'border-red-300 bg-red-50 text-red-900 font-semibold';
                        else if (sugarVal > 250) sugarPillClass = 'border-rose-300 bg-rose-50 text-rose-900 font-semibold';
                        else if (sugarVal > 180) sugarPillClass = 'border-amber-300 bg-amber-50 text-amber-900 font-medium';
                        else sugarPillClass = 'border-emerald-300 bg-emerald-50 text-emerald-900 font-medium';
                      }

                      return (
                        <tr key={r.id || idx} className="hover:bg-slate-50/70 transition-colors">
                          {/* Meal Timing */}
                          <td className="p-1.5">
                            <input
                              type="text"
                              list={`timing-options-${idx}`}
                              className="w-full h-8 px-2 bg-white border border-slate-200 rounded text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-400 focus:border-slate-400"
                              value={r.timing || ''}
                              onChange={e => handleUpdateReading(idx, 'timing', e.target.value)}
                            />
                            <datalist id={`timing-options-${idx}`}>
                              {mealTimingOptions.map(t => (
                                <option key={t} value={t} />
                              ))}
                            </datalist>
                          </td>

                          {/* Time */}
                          <td className="p-1.5">
                            <input
                              type="text"
                              placeholder="12:44"
                              className="w-full h-8 px-2 bg-white border border-slate-200 rounded text-xs text-slate-800 text-center font-mono tabular-nums focus:outline-none focus:ring-1 focus:ring-slate-400 focus:border-slate-400"
                              value={r.time || ''}
                              onChange={e => handleUpdateReading(idx, 'time', e.target.value)}
                            />
                          </td>

                          {/* Blood Sugar */}
                          <td className="p-1.5">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                placeholder="120"
                                className={`w-full h-8 px-2 border rounded text-xs font-mono tabular-nums ${sugarPillClass} focus:outline-none focus:ring-1 focus:ring-slate-400 focus:border-slate-400`}
                                value={r.sugar || ''}
                                onChange={e => handleUpdateReading(idx, 'sugar', e.target.value)}
                              />
                              <span className="text-[10px] text-slate-400 font-mono shrink-0">mg/dL</span>
                            </div>
                          </td>

                          {/* Medication / Insulin */}
                          <td className="p-1.5">
                            {r.isBilled ? (
                              <div className="flex items-center gap-1.5 h-8 px-2 bg-slate-50 border border-slate-200 rounded text-xs font-medium text-slate-700">
                                <Lock size={11} className="text-slate-400 shrink-0" />
                                <span className="truncate">{r.insulinType}</span>
                              </div>
                            ) : (
                              <div className="space-y-0.5">
                                <IPMedicineAutocomplete
                                  value={r.insulinType || ''}
                                  placeholder="Search Insulin / Medicine..."
                                  className="w-full text-xs"
                                  hideInlineStockBadge={true}
                                  onChange={val => handleUpdateReading(idx, 'insulinType', val)}
                                  onSelect={med => {
                                    const next = [...readings];
                                    next[idx] = {
                                      ...next[idx],
                                      insulinType: med.itemName,
                                      itemId: med.id,
                                      cost: med.saleRate || med.mrp,
                                      stock: med.currentStock
                                    };
                                    updateField('readings', next);
                                  }}
                                />
                                {r.stock !== undefined && r.stock !== null && (
                                  <div className="text-[9.5px] text-slate-500 font-mono tabular-nums px-0.5">
                                    Stock: {r.stock} available
                                  </div>
                                )}
                              </div>
                            )}
                          </td>

                          {/* Dose */}
                          <td className="p-1.5">
                            <input
                              type="text"
                              placeholder="4 U"
                              className="w-full h-8 px-2 bg-white border border-slate-200 rounded text-xs font-mono tabular-nums font-semibold text-slate-800 text-center focus:outline-none focus:ring-1 focus:ring-slate-400 focus:border-slate-400"
                              value={r.dose || ''}
                              onChange={e => handleUpdateReading(idx, 'dose', e.target.value)}
                            />
                          </td>

                          {/* Site */}
                          <td className="p-1.5">
                            <select
                              className="w-full h-8 px-2 bg-white border border-slate-200 rounded text-xs text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-slate-400 focus:border-slate-400"
                              value={r.site || 'Abdomen'}
                              onChange={e => handleUpdateReading(idx, 'site', e.target.value)}
                            >
                              <option value="Abdomen">Abdomen</option>
                              <option value="Thigh">Thigh</option>
                              <option value="Deltoid / Arm">Deltoid / Arm</option>
                              <option value="Gluteus">Gluteus</option>
                              <option value="IV / Infusion">IV / Infusion</option>
                              <option value="Oral">Oral</option>
                            </select>
                          </td>

                          {/* Given By (Doctor / Nurse) */}
                          <td className="p-1.5">
                            <select
                              className="w-full h-8 px-2 bg-white border border-slate-200 rounded text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-400 focus:border-slate-400"
                              value={r.givenBy || r.nurseSign || defaultStaffName}
                              onChange={e => {
                                handleUpdateReading(idx, 'givenBy', e.target.value);
                                handleUpdateReading(idx, 'nurseSign', e.target.value);
                              }}
                            >
                              <option value="">-- Select Staff --</option>
                              <optgroup label="Doctors">
                                {admission?.doctor && (
                                  <option value={`Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim()}>
                                    Dr. {admission.doctor.firstName} {admission.doctor.lastName || ''} (Admitting Doctor)
                                  </option>
                                )}
                                {doctors.map(d => {
                                  const dName = `Dr. ${d.firstName} ${d.lastName || ''}`.trim();
                                  if (admission?.doctor && dName === `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim()) return null;
                                  return <option key={d.id} value={dName}>{dName}</option>;
                                })}
                              </optgroup>
                              <optgroup label="Nurses / Duty Staff">
                                {nurses.map(n => {
                                  const nName = `Staff ${n.firstName} ${n.lastName || ''}`.trim();
                                  return <option key={n.id} value={nName}>{nName}</option>;
                                })}
                                {completedBy && !doctors.some(d => `Dr. ${d.firstName} ${d.lastName || ''}`.trim() === completedBy) && !nurses.some(n => `Staff ${n.firstName} ${n.lastName || ''}`.trim() === completedBy) && (
                                  <option value={completedBy}>{completedBy} (Active User)</option>
                                )}
                              </optgroup>
                            </select>
                          </td>

                          {/* Billing & Stock Action */}
                          <td className="p-1.5 text-center">
                            {r.isBilled ? (
                              <div className="flex flex-col items-center">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-50 text-slate-700 border border-slate-200 rounded text-[10px] font-medium whitespace-nowrap">
                                  <CheckCircle2 size={11} className="text-emerald-600" />
                                  <span>Billed (Stock -1)</span>
                                </span>
                                {r.cost ? (
                                  <span className="text-[9px] text-slate-500 font-mono tabular-nums mt-0.5">₹{Number(r.cost).toFixed(2)}</span>
                                ) : null}
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={rh014BillingId === (r.id || String(idx)) || !r.insulinType}
                                onClick={() => handleBillMedication(r, idx)}
                                className={`h-8 px-2 rounded text-xs font-medium transition-colors flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer w-full ${
                                  !r.insulinType
                                    ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed opacity-50'
                                    : 'bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 shadow-2xs'
                                }`}
                                title={r.insulinType ? "Deduct 1 unit from Pharmacy Stock & add charge to Patient's IP Bill Log" : "Enter or select medicine first to bill"}
                              >
                                {rh014BillingId === (r.id || String(idx)) ? (
                                  <RefreshCw size={11} className="animate-spin text-slate-500" />
                                ) : (
                                  <Receipt size={12} className="text-slate-500" />
                                )}
                                <span>Bill to IP</span>
                              </button>
                            )}
                          </td>

                          {/* Del */}
                          <td className="p-1.5 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveReading(idx)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors cursor-pointer"
                              title="Delete row"
                            >
                              <Trash2 size={13} />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Sliding Scale & Hypoglycemia Protocol */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3 bg-white border border-slate-200 rounded-md space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-800">Sliding Scale Insulin Protocol</label>
                <span className="text-[10px] text-slate-400">Ward Guideline</span>
              </div>
              <textarea
                className="w-full p-2 bg-slate-50/50 border border-slate-200 rounded text-xs text-slate-800 min-h-[72px] focus:bg-white focus:outline-none focus:ring-1 focus:ring-slate-400 focus:border-slate-400 font-mono text-[11px]"
                placeholder="e.g. BG > 200: 4U Regular SC. BG > 250: 6U Regular SC. BG > 300: 8U Regular SC & Inform Doctor."
                value={data.slidingScale || ''}
                onChange={e => updateField('slidingScale', e.target.value)}
              />
            </div>
            <div className="p-3 bg-slate-50/50 border border-slate-200 rounded-md space-y-1.5">
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                  Critical Protocol
                </span>
                <span className="text-xs font-semibold text-slate-800">Hypoglycemia Emergency (BG &lt; 70 mg/dL)</span>
              </div>
              <div className="p-2 bg-white border border-slate-200/80 rounded text-[11px] text-slate-600 leading-relaxed">
                Immediately stop insulin. If conscious, administer 15–20g rapid oral carbohydrates (glucose powder/syrup). If unconscious, administer 100 mL of 25% Dextrose IV stat &amp; alert attending doctor.
              </div>
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/039: ACCIDENT REGISTER (MEDICO-LEGAL CASE - MLC)
    // -------------------------------------------------------------------------

    default:
      return null;
  }
}
