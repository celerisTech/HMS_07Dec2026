import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Pill, X, Stethoscope, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';

export interface StopModalState {
  isOpen?: boolean;
  medIndex: number;
  medName: string;
  source: 'RH007' | 'RH012';
}

export type DiscontinuationType = 'DOCTOR_STOP' | 'ADVERSE_REACTION';

interface StopMedicationModalProps {
  modalState: StopModalState | null;
  stopType?: DiscontinuationType;
  setStopType?: (val: DiscontinuationType) => void;
  stopReason: string;
  setStopReason: (val: string) => void;
  replacementDrug: string;
  setReplacementDrug: (val: string) => void;
  stoppedByDoctor?: string;
  setStoppedByDoctor?: (val: string) => void;
  doctors?: any[];
  admittingDoctorName?: string;
  onClose: () => void;
  onConfirm: () => void;
}

export default function StopMedicationModal({
  modalState,
  stopType,
  setStopType,
  stopReason,
  setStopReason,
  replacementDrug,
  setReplacementDrug,
  stoppedByDoctor = '',
  setStoppedByDoctor,
  doctors = [],
  admittingDoctorName = '',
  onClose,
  onConfirm
}: StopMedicationModalProps) {
  const [internalStopType, setInternalStopType] = useState<DiscontinuationType>('DOCTOR_STOP');
  const activeStopType: DiscontinuationType = stopType || internalStopType;

  const handleSelectType = (t: DiscontinuationType) => {
    if (setStopType) setStopType(t);
    setInternalStopType(t);

    if (t === 'DOCTOR_STOP') {
      if (!stopReason || stopReason.toLowerCase().includes('allergic') || stopReason.toLowerCase().includes('adverse reaction')) {
        setStopReason('Fever subsided / Clinical improvement (Doctor Stopped)');
      }
    } else {
      if (!stopReason || stopReason.toLowerCase().includes('fever subsided') || stopReason.toLowerCase().includes('doctor stopped')) {
        setStopReason('Adverse Reaction: Patient developed allergic rash / side effect');
      }
    }
  };

  // Prepare deduplicated list of active doctors ONLY
  const doctorOptions = useMemo(() => {
    const list: { label: string; value: string; isAdmitting?: boolean }[] = [];
    const seen = new Set<string>();

    if (admittingDoctorName && admittingDoctorName.trim()) {
      const trimmed = admittingDoctorName.trim();
      list.push({
        label: `★ ${trimmed} (Admitting Doctor)`,
        value: trimmed,
        isAdmitting: true
      });
      seen.add(trimmed.toLowerCase());
    }

    if (Array.isArray(doctors)) {
      doctors.forEach(d => {
        const rawFirst = (d.firstName || '').trim();
        const rawLast = (d.lastName || '').trim();
        let full = `${rawFirst} ${rawLast}`.trim();
        if (!full) return;
        if (!full.toLowerCase().startsWith('dr.') && !full.toLowerCase().startsWith('dr ')) {
          full = `Dr. ${full}`;
        }
        if (!seen.has(full.toLowerCase())) {
          seen.add(full.toLowerCase());
          list.push({
            label: d.specialization ? `${full} (${d.specialization})` : full,
            value: full
          });
        }
      });
    }

    return list;
  }, [doctors, admittingDoctorName]);

  if (!modalState) return null;

  const isDocStop = activeStopType === 'DOCTOR_STOP';

  const doctorStopChips = [
    'Fever subsided / Temp normal',
    'Dosage tapering / Step-down',
    'Patient improved / Symptoms resolved',
    'Course completed (Goal reached)',
    'Switched to oral / alternative medicine',
    'Routine doctor discontinuation'
  ];

  const adverseReactionChips = [
    'Allergic rash / itching',
    'Severe vomiting / nausea',
    'Acute gastritis / burning sensation',
    'Drug fever / intolerance',
    'Suspected drug allergy',
    'Ineffective / adverse reaction'
  ];

  const modalContent = (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl sm:max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden my-auto">
        {/* Modal Header */}
        <div className="shrink-0 flex items-start sm:items-center justify-between gap-3 px-6 py-4 border-b border-slate-200 bg-white">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className={`p-2.5 rounded-xl transition-colors shrink-0 ${isDocStop ? 'bg-blue-100 text-blue-700' : 'bg-rose-100 text-rose-700'}`}>
              {isDocStop ? <Stethoscope size={22} /> : <AlertTriangle size={22} />}
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 flex flex-wrap items-center gap-2">
                <span>{isDocStop ? 'Stop Medication — Doctor Clinical Order' : 'Stop Medication — Adverse Drug Reaction'}</span>
                <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                  isDocStop ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}>
                  {isDocStop ? 'Case 1: Routine / Clinical Stop' : 'Case 2: Adverse Reaction'}
                </span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {isDocStop
                  ? 'Therapeutic discontinuation (fever reduced, dosage tapering, course completed, symptoms resolved)'
                  : 'Document adverse reaction, allergy, or intolerance with clinical authorization'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 bg-slate-100 hover:bg-slate-200 p-2 rounded-xl transition cursor-pointer shrink-0"
            title="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Modal Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
        {/* Medication Info Card */}
        <div className={`px-4 py-2.5 rounded-xl text-xs flex flex-wrap items-center justify-between gap-2 border transition-colors ${
          isDocStop ? 'bg-blue-50/70 border-blue-200' : 'bg-rose-50/80 border-rose-200'
        }`}>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0">
            <span className="text-slate-500 font-medium shrink-0">Medication to Discontinue:</span>
            <div className={`flex items-center gap-2 font-bold text-sm min-w-0 ${isDocStop ? 'text-blue-950' : 'text-rose-950'}`}>
              <Pill size={16} className={`shrink-0 ${isDocStop ? 'text-blue-600' : 'text-rose-600'}`} />
              <span className="break-words">{modalState.medName}</span>
            </div>
          </div>
          <span className="text-[10.5px] font-mono px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600 shadow-2xs font-semibold shrink-0">
            Inpatient Active Order
          </span>
        </div>

        {/* ── 2 Distinct Options: 1- Stopped By Doctor vs 2- Adverse Reaction ── */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-700 block">
            Select Discontinuation Case <span className="text-red-500">*</span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Option 1: Stopped By Doctor */}
            <button
              type="button"
              onClick={() => handleSelectType('DOCTOR_STOP')}
              className={`p-3.5 rounded-xl border text-left transition cursor-pointer flex flex-col justify-between ${
                isDocStop
                  ? 'bg-blue-50/90 border-blue-500 ring-2 ring-blue-500/20 shadow-xs'
                  : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 font-bold text-xs text-blue-950">
                    <Stethoscope size={16} className="text-blue-600" />
                    1. Stopped by Doctor (Clinical / Routine)
                  </span>
                  {isDocStop && <CheckCircle2 size={16} className="text-blue-600" />}
                </div>
                <p className="text-[11px] mt-1.5 text-slate-600 leading-relaxed">
                  Fever reduced, dosage tapering/step-down, completed course, symptoms resolved.
                </p>
              </div>
              <div className="mt-3">
                <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full inline-block ${
                  isDocStop ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                }`}>
                  {isDocStop ? '✓ Active Selection' : 'Select Doctor Stop'}
                </span>
              </div>
            </button>

            {/* Option 2: Adverse Reaction / Allergy */}
            <button
              type="button"
              onClick={() => handleSelectType('ADVERSE_REACTION')}
              className={`p-3.5 rounded-xl border text-left transition cursor-pointer flex flex-col justify-between ${
                !isDocStop
                  ? 'bg-rose-50/90 border-rose-500 ring-2 ring-rose-500/20 shadow-xs'
                  : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 font-bold text-xs text-rose-950">
                    <AlertTriangle size={16} className="text-rose-600" />
                    2. Reason For Stopping / Adverse Reaction
                  </span>
                  {!isDocStop && <CheckCircle2 size={16} className="text-rose-600" />}
                </div>
                <p className="text-[11px] mt-1.5 text-slate-600 leading-relaxed">
                  Allergic rash, severe vomiting, acute gastritis, drug intolerance, toxicity.
                </p>
              </div>
              <div className="mt-3">
                <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full inline-block ${
                  !isDocStop ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-600'
                }`}>
                  {!isDocStop ? '✓ Active Selection' : 'Select Adverse Reaction'}
                </span>
              </div>
            </button>
          </div>
        </div>

        {/* ── 2 Columns: Doctor Sign-Off & Replacement Medication ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* Doctor Selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Stethoscope size={14} className={isDocStop ? 'text-blue-600' : 'text-rose-600'} />
              <span>Doctor Authorizing Discontinuation</span>
              <span className="text-red-500">*</span>
            </label>

            <select
              value={stoppedByDoctor}
              onChange={(e) => {
                if (setStoppedByDoctor) setStoppedByDoctor(e.target.value);
              }}
              className={`w-full px-3 py-2 text-xs border rounded-lg outline-hidden font-semibold bg-white text-slate-900 cursor-pointer shadow-2xs ${
                isDocStop
                  ? 'border-slate-300 focus:ring-2 focus:ring-blue-500'
                  : 'border-slate-300 focus:ring-2 focus:ring-rose-500'
              }`}
            >
              <option value="">-- Choose Authorizing Doctor --</option>
              {doctorOptions.map(doc => (
                <option key={doc.value} value={doc.value}>
                  {doc.label}
                </option>
              ))}
            </select>
          </div>

          {/* Replacement Medication */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">
              Replacement Medication Prescribed <span className="text-slate-400 font-normal">(Optional)</span>
            </label>
            <input
              type="text"
              value={replacementDrug}
              onChange={e => setReplacementDrug(e.target.value)}
              placeholder="e.g. Inj. Pantop 40mg IV / Calpol 500mg"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-hidden font-medium"
            />
            <span className="text-[10px] text-slate-400 italic block">
              Recorded under &quot;Change/Stop Orders&quot; in the Drug Chart (MAR).
            </span>
          </div>
        </div>

        {/* Reason for Stopping (Contextual to Option 1 vs Option 2) */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-700">
            {isDocStop
              ? 'Doctor\'s Clinical Reason for Stopping (e.g. Fever reduced / Course done) *'
              : 'Reason for Stopping / Adverse Reaction Details *'}
          </label>

          {/* Quick Reason Chips */}
          <div className="flex flex-wrap gap-1.5">
            {(isDocStop ? doctorStopChips : adverseReactionChips).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setStopReason(preset)}
                className={`text-[10.5px] font-semibold px-2.5 py-1 rounded-full transition cursor-pointer border shadow-2xs ${
                  isDocStop
                    ? 'bg-blue-50/80 hover:bg-blue-100 text-blue-800 border-blue-200'
                    : 'bg-rose-50/80 hover:bg-rose-100 text-rose-800 border-rose-200'
                }`}
              >
                + {preset}
              </button>
            ))}
          </div>

          <textarea
            rows={2}
            value={stopReason}
            onChange={e => setStopReason(e.target.value)}
            placeholder={
              isDocStop
                ? 'e.g. Fever reduced (patient afebrile for 24h), doctor stopped antipyretic / dosage reduced.'
                : 'e.g. Patient developed allergic skin rash / nausea / vomiting / severe gastritis...'
            }
            className={`w-full px-3.5 py-2 text-xs border rounded-lg outline-hidden font-medium leading-relaxed ${
              isDocStop
                ? 'border-slate-300 focus:ring-2 focus:ring-blue-500'
                : 'border-slate-300 focus:ring-2 focus:ring-rose-500'
            }`}
          />
        </div>
        </div>

        {/* Footer Actions */}
        <div className="shrink-0 flex items-center justify-end gap-2.5 px-6 py-3.5 border-t border-slate-200 bg-slate-50/70">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              if (setStoppedByDoctor && (!stoppedByDoctor || !stoppedByDoctor.trim())) {
                toast.error('Please select the doctor who authorized discontinuation.');
                return;
              }
              if (!stopReason.trim()) {
                toast.error('Please enter clinical reason for stopping medication.');
                return;
              }
              onConfirm();
            }}
            className={`px-5 py-2 text-white rounded-xl text-xs font-bold transition cursor-pointer shadow-xs flex items-center gap-2 ${
              isDocStop
                ? 'bg-blue-600 hover:bg-blue-700'
                : 'bg-rose-600 hover:bg-rose-700'
            }`}
          >
            {isDocStop ? (
              <>
                <Stethoscope size={15} />
                <span>Confirm Doctor Discontinuation</span>
              </>
            ) : (
              <>
                <AlertTriangle size={15} />
                <span>⛔ Record Adverse Reaction &amp; Stop</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
