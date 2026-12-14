'use client';

import React from 'react';
import {
  FileText,Clock,
  ShieldCheck, Activity, Droplets,
  Calendar,RefreshCw,
  Sparkles, AlertTriangle, Baby, CheckSquare, Square,
  ClipboardCheck, UserCheck, Heart, ArrowRight, Eye, Edit3,
  Plus, Trash2, Pill, Zap, Star, BookmarkPlus, RotateCcw, X, Lock, PenTool, ArrowUpDown, CheckCircle2,
  Printer, ExternalLink, Image as ImageIcon, Download
} from 'lucide-react';
import { toast } from 'sonner';
import { getHospitalCurrentTime } from '@/lib/utils/time';
import { formatDate } from '@/lib/utils/format';
import { validateVital } from '../validateVital';
import QuickActionVitalInput from '../QuickActionVitalInput';
import { resolvePatientClinicalContext } from '@/lib/clinical/patient-clinical-context';
import { cleanChiefComplaints, extractLastOpClinicalData } from '../getInitialFormDefaults';
import { OnExaminationAndVitalsSection } from '../OPExamAndSystemicSection';
import DiagnosticResultsSummary from '@/app/components/op/treatment/DiagnosticResultsSummary';

// Helper functions for Laboratory & Diagnostic Investigations Dossier (RH/030)
function normalizeTestKey(n: string): string {
  return (n || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

export function parseDiagnosticResult(raw: any): any {
  if (!raw) return null;
  if (typeof raw === 'object') return raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        return JSON.parse(trimmed);
      } catch {
        return { text: raw };
      }
    }
    return { text: raw };
  }
  return null;
}

export function formatResultSummary(raw: any): string {
  if (!raw) return '';
  const parsed = parseDiagnosticResult(raw);
  if (!parsed) return typeof raw === 'string' ? raw : '';
  
  if (Array.isArray(parsed.parameters) && parsed.parameters.length > 0) {
    return parsed.parameters
      .slice(0, 3)
      .map((p: any) => `${p.name}: ${p.value}${p.unit ? ' ' + p.unit : ''}`)
      .join(', ') + (parsed.parameters.length > 3 ? ` (+${parsed.parameters.length - 3} more)` : '');
  }
  if (parsed.impression) return parsed.impression;
  if (parsed.findings) return parsed.findings;
  if (parsed.summary) return parsed.summary;
  if (parsed.text) return parsed.text;
  if (typeof raw === 'object') {
    const entries = Object.entries(raw).filter(([k, v]) => typeof v !== 'object');
    if (entries.length > 0) {
      return entries.slice(0, 3).map(([k, v]) => `${k}: ${v}`).join(', ');
    }
  }
  return typeof raw === 'string' ? raw : '';
}

function getStandardReferenceRange(testName: string): string {
  const clean = (testName || '').toLowerCase().trim();
  if (clean.includes('cbc') || clean.includes('complete blood count') || clean.includes('hemogram')) {
    return 'Hb: 12-16 g/dL, WBC: 4-11k, Plt: 1.5-4.5L';
  }
  if (clean.includes('creatinine')) return '0.6 - 1.2 mg/dL';
  if (clean.includes('fasting') && (clean.includes('sugar') || clean.includes('glucose') || clean.includes('fbs'))) {
    return '70 - 100 mg/dL';
  }
  if (clean.includes('post prandial') || clean.includes('ppbs')) return '< 140 mg/dL';
  if (clean.includes('random blood sugar') || clean.includes('rbs')) return '70 - 140 mg/dL';
  if (clean.includes('lipid')) return 'Total Chol < 200, HDL > 40, LDL < 100, TG < 150 mg/dL';
  if (clean.includes('liver') || clean.includes('lft')) return 'Total Bil: 0.2-1.2 mg/dL, SGOT/AST: 10-40, SGPT/ALT: 7-56 U/L';
  if (clean.includes('urea') || clean.includes('bun')) return '15 - 40 mg/dL';
  if (clean.includes('electrolyte')) return 'Na: 135-145, K: 3.5-5.0, Cl: 96-106 mEq/L';
  if (clean.includes('urine')) return 'Albumin: Nil, Sugar: Nil, Pus Cells: 0-2 /hpf';
  if (clean.includes('thyroid') || clean.includes('tft') || clean.includes('tsh')) return 'TSH: 0.4 - 4.2 µIU/mL';
  if (clean.includes('hba1c')) return '< 5.7% (Non-Diabetic)';
  if (clean.includes('uric acid')) return '3.5 - 7.2 mg/dL';
  if (clean.includes('calcium')) return '8.5 - 10.5 mg/dL';
  if (clean.includes('crp')) return '< 5.0 mg/L';
  if (clean.includes('esr')) return '0 - 20 mm/hr';
  if (clean.includes('x-ray') || clean.includes('xray')) return 'Normal Study';
  if (clean.includes('ecg') || clean.includes('ekg')) return 'Normal Sinus Rhythm';
  if (clean.includes('usg') || clean.includes('ultrasound')) return 'Normal Study';
  if (clean.includes('mri') || clean.includes('ct scan')) return 'Normal Study';
  return 'Normal';
}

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
  onDeleteInvestigation?: (
    testName: string,
    itemIds?: string[],
    options?: { rowIdx?: number; roundDate?: string; removeAllOccurrences?: boolean }
  ) => Promise<boolean> | void;
}

export default function GeneralClinicalFormsView({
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
  onDeleteInvestigation,
}: FormProps) {
  const [savingBaseline, setSavingBaseline] = React.useState(false);
  const [isBaselineSaved, setIsBaselineSaved] = React.useState(false);
  const [selectedLabModal, setSelectedLabModal] = React.useState<any>(null);
  const [reportZoomImage, setReportZoomImage] = React.useState<string | null>(null);
  const [expandedInvOrderIdx, setExpandedInvOrderIdx] = React.useState<number | null>(null);
  const [expandedMedOrderIdx, setExpandedMedOrderIdx] = React.useState<number | null>(null);

  const handleSaveBaselineVitals = async () => {
    if (!admission?.id) {
      toast.error('No admission record found');
      return;
    }
    const bp = data.bloodPressure !== undefined ? data.bloodPressure : (data.bp || admission?.vitals?.bloodPressure || admission?.patient?.opVisits?.[0]?.bloodPressure || '');
    const pulse = data.pulse !== undefined ? data.pulse : (data.pulseRate || admission?.vitals?.pulse || admission?.vitals?.pulseRate || admission?.patient?.opVisits?.[0]?.pulseRate || '');
    const temp = data.temperature !== undefined ? data.temperature : (data.temp || admission?.vitals?.temperature || admission?.vitals?.temp || admission?.patient?.opVisits?.[0]?.temperature || '');
    const spO2 = data.spO2 !== undefined ? data.spO2 : (data.saturation || admission?.vitals?.spO2 || admission?.patient?.opVisits?.[0]?.saturation || '');
    const rr = data.respiratoryRate !== undefined ? data.respiratoryRate : (data.rr || admission?.vitals?.respiratoryRate || admission?.patient?.opVisits?.[0]?.respiratoryRate || '');
    const pain = data.painScore !== undefined ? data.painScore : (admission?.vitals?.painScore || '0');

    if (!bp && !pulse && !temp && !spO2 && !rr) {
      toast.error('Please enter at least one baseline vital sign before saving.');
      return;
    }

    setSavingBaseline(true);
    try {
      const nowIso = admission?.admissionDate || admission?.createdAt || new Date().toISOString();
      const res = await fetch(`/api/ip/admissions/${admission.id}/observations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          observationDate: nowIso,
          bloodPressure: bp || null,
          pulse: pulse || null,
          temperature: temp || null,
          spO2: spO2 || null,
          respiratoryRate: rr || null,
          painScore: pain ? parseInt(String(pain), 10) : 0,
          notes: 'Initial Admission Baseline Vitals (NABH Triage Standard)'
        })
      });

      if (!res.ok) {
        throw new Error('Failed to record baseline observation in database');
      }

      // Update local form state
      updateField('bloodPressure', bp);
      updateField('bp', bp);
      updateField('pulse', pulse);
      updateField('pulseRate', pulse);
      updateField('temperature', temp);
      updateField('temp', temp);
      updateField('spO2', spO2);
      updateField('saturation', spO2);
      updateField('respiratoryRate', rr);
      updateField('rr', rr);
      updateField('painScore', pain);

      if (admission) {
        if (!admission.vitals) admission.vitals = {};
        admission.vitals.bloodPressure = bp;
        admission.vitals.pulse = pulse;
        admission.vitals.temperature = temp;
        admission.vitals.spO2 = spO2;
        admission.vitals.respiratoryRate = rr;
        admission.vitals.painScore = pain;
      }

      // Also save RH/006 standard-forms entry so it immediately persists across tab switching
      const formPayload = {
        formCode: 'RH/006',
        formTitle: 'Inpatient Initial Medical Assessment',
        admissionId: admission.id,
        patientId: admission?.patientId || admission?.patient?.id,
        uhid: admission?.patient?.patientId || 'UHID',
        formData: {
          ...data,
          bloodPressure: bp,
          bp,
          pulse,
          pulseRate: pulse,
          temperature: temp,
          temp,
          spO2,
          saturation: spO2,
          respiratoryRate: rr,
          rr,
          painScore: pain,
          vitals: { bp, pulse, temp, spO2, rr, pain }
        },
        status: 'COMPLETED',
        completedBy: completedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim() : 'Attending Doctor')
      };
      await fetch('/api/clinical/standard-forms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formPayload)
      }).catch(e => console.error('Error auto-saving RH/006 form data:', e));

      setIsBaselineSaved(true);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('ip-observations-updated'));
        window.dispatchEvent(new CustomEvent('standard-forms-updated'));
      }
      toast.success('Baseline vitals saved and synced to RH/007 Progress Notes!');
    } catch (err: any) {
      console.error('Error saving baseline vitals:', err);
      toast.error(err.message || 'Error saving baseline vitals');
    } finally {
      setSavingBaseline(false);
    }
  };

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

  switch (code) {
    case 'RH/026': {
      const hasAnyEntry = data.aldrete_activity !== undefined || data.aldrete_resp !== undefined || data.aldrete_circ !== undefined || data.aldrete_conscious !== undefined || data.aldrete_o2 !== undefined;
      const scoreActivity = parseInt(data.aldrete_activity || '0', 10);
      const scoreResp = parseInt(data.aldrete_resp || '0', 10);
      const scoreCirc = parseInt(data.aldrete_circ || '0', 10);
      const scoreConscious = parseInt(data.aldrete_conscious || '0', 10);
      const scoreO2 = parseInt(data.aldrete_o2 || '0', 10);
      const totalAldrete = hasAnyEntry ? (scoreActivity + scoreResp + scoreCirc + scoreConscious + scoreO2) : 0;
      const isFitForTransfer = totalAldrete >= 9;

      return (
        <div className="space-y-2">
          <div className="flex justify-between items-center p-4 bg-white border border-slate-200 rounded-lg shadow-xs">
            <div>
              <h4 className="text-xs font-bold text-slate-900 uppercase">PACU Recovery Readiness Assessment (Aldrete 0-10)</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">Minimum score of 9 is clinically required for post-anesthesia ward transfer</p>
            </div>
            <div className={`px-4 py-2 rounded-lg border text-center ${
              isFitForTransfer ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-rose-50 border-rose-300 text-rose-800'
            }`}>
              <div className="text-2xl font-black">{totalAldrete} / 10</div>
              <div className="text-[10px] font-bold uppercase">{isFitForTransfer ? '✓ Fit For Ward Transfer' : '⚠ Retain in PACU'}</div>
            </div>
          </div>

          <div className="space-y-3">
            {[
              {
                id: 'aldrete_activity',
                title: '1. Activity (Voluntary Movement)',
                options: [
                  { val: '2', label: 'Moves all 4 extremities voluntarily or on command (2)' },
                  { val: '1', label: 'Moves only 2 extremities (1)' },
                  { val: '0', label: 'Unable to move extremities / Zero movement (0)' }
                ]
              },
              {
                id: 'aldrete_resp',
                title: '2. Respiration',
                options: [
                  { val: '2', label: 'Breathes deeply and coughs freely (2)' },
                  { val: '1', label: 'Dyspnea, shallow or limited breathing (1)' },
                  { val: '0', label: 'Apneic / requires mechanical ventilation (0)' }
                ]
              },
              {
                id: 'aldrete_circ',
                title: '3. Circulation (Blood Pressure Stability)',
                options: [
                  { val: '2', label: 'BP within ± 20 mmHg of pre-anesthesia baseline (2)' },
                  { val: '1', label: 'BP within ± 20–50 mmHg of baseline (1)' },
                  { val: '0', label: 'BP differs by > 50 mmHg from baseline (0)' }
                ]
              },
              {
                id: 'aldrete_conscious',
                title: '4. Consciousness',
                options: [
                  { val: '2', label: 'Fully awake, alert, oriented to time and place (2)' },
                  { val: '1', label: 'Arousable on verbal calling / Somnolent (1)' },
                  { val: '0', label: 'Unresponsive to verbal stimuli (0)' }
                ]
              },
              {
                id: 'aldrete_o2',
                title: '5. Oxygen Saturation (SpO2)',
                options: [
                  { val: '2', label: 'Maintains SpO2 > 95% on Room Air (2)' },
                  { val: '1', label: 'Requires supplemental Oxygen to maintain SpO2 > 90% (1)' },
                  { val: '0', label: 'SpO2 < 90% even with supplemental Oxygen (0)' }
                ]
              }
            ].map(group => (
              <div key={group.id} className="p-3 bg-white border border-slate-200 rounded-lg space-y-2">
                <span className="text-xs font-bold text-slate-800">{group.title}</span>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  {group.options.map(opt => (
                    <label
                      key={opt.val}
                      className={`p-2.5 rounded border cursor-pointer text-xs flex items-start gap-2 transition ${
                        data[group.id] === opt.val
                          ? 'bg-teal-50 border-teal-500 font-bold text-teal-950 shadow-2xs'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="radio"
                        name={group.id}
                        value={opt.val}
                        checked={data[group.id] === opt.val}
                        onChange={() => updateField(group.id, opt.val)}
                        className="mt-0.5 text-teal-700 focus:ring-teal-600"
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/002: MEDICAL CONSENT FORM - IP (GENERAL ADMISSION CONSENT)
    // -------------------------------------------------------------------------
    case 'RH/002': {
      return (
        <div className="space-y-2">
          <div className="p-3.5 bg-teal-50 border border-teal-200 rounded-lg text-xs text-teal-900 leading-relaxed">
            <strong>Mandatory General Medical Consent:</strong> Authorizes medical personnel to conduct necessary investigations, routine medications, nursing monitoring, and emergency life-support procedures during hospital stay.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-white border border-slate-200 rounded-lg space-y-3">
              <h4 className="text-xs font-bold text-slate-800 uppercase">Signatory / Patient Representative</h4>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Signatory Name</label>
                <input
                  type="text"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded text-xs font-semibold text-slate-800"
                  value={data.signatoryName || `${admission?.patient?.firstName || ''} ${admission?.patient?.lastName || ''}`.trim()}
                  onChange={e => updateField('signatoryName', e.target.value)}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Relationship to Patient</label>
                <select
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 cursor-pointer"
                  value={data.relationship || ''}
                  onChange={e => updateField('relationship', e.target.value)}
                >
                  <option value="">Select Relationship...</option>
                  <option value="Self (Patient)">Self (Patient)</option>
                  <option value="Father">Father</option>
                  <option value="Mother">Mother</option>
                  <option value="Spouse">Spouse</option>
                  <option value="Son / Daughter">Son / Daughter</option>
                  <option value="Legal Guardian">Legal Guardian</option>
                  <option value="Attender">Attender / Relative</option>
                </select>
              </div>
            </div>

            <div className="p-4 bg-white border border-slate-200 rounded-lg space-y-3">
              <h4 className="text-xs font-bold text-slate-800 uppercase">Hospital Witness & Verification</h4>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Hospital Witness Name</label>
                <input
                  type="text"
                  list="active-clinical-staff-list"
                  placeholder="Staff Nurse / Duty Officer"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800"
                  value={data.witnessName || ''}
                  onChange={e => updateField('witnessName', e.target.value)}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Language Explained In</label>
                <select
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 cursor-pointer"
                  value={data.consentLanguage || ''}
                  onChange={e => updateField('consentLanguage', e.target.value)}
                >
                  <option value="">Select Language...</option>
                  <option value="Tamil & English">Tamil & English (இருமொழி)</option>
                  <option value="Tamil">Tamil (தமிழ்)</option>
                  <option value="English">English</option>
                </select>
              </div>
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
            <label className="flex items-center gap-2.5 cursor-pointer text-xs font-bold text-slate-800">
              <input
                type="checkbox"
                checked={data.consentVerified !== false}
                onChange={() => toggleCheck('consentVerified')}
                className="rounded text-teal-700 focus:ring-teal-600 cursor-pointer"
              />
              <span>Full risks, financial undertakings, hospital rules & rights explained to patient/attender.</span>
            </label>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/016: CONSENT FOR SURGERY PROCEDURE (SPECIALIZED SURGICAL CONSENT)
    // -------------------------------------------------------------------------
    case 'RH/028': {
      return (
        <div className="space-y-2">
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-950">
            <strong>Blood & Blood Component Transfusion Authorization:</strong> Validates donor compatibility, cross-matching check, patient consent, and mandatory bedside vital monitoring.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-white border border-slate-200 rounded-lg space-y-3">
              <h4 className="text-xs font-bold text-slate-800 uppercase flex items-center gap-1.5">
                <Droplets size={13} className="text-red-600" />
                <span>Transfusion Parameters</span>
              </h4>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Blood Component Ordered</label>
                <select
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded text-xs font-bold text-slate-900 cursor-pointer"
                  value={data.bt_component || ''}
                  onChange={e => updateField('bt_component', e.target.value)}
                >
                  <option value="">Select Blood Component...</option>
                  <option value="Packed Red Blood Cells (PRBC)">Packed Red Blood Cells (PRBC)</option>
                  <option value="Whole Blood">Whole Blood (WB)</option>
                  <option value="Fresh Frozen Plasma (FFP)">Fresh Frozen Plasma (FFP)</option>
                  <option value="Platelet Concentrate (RDP / SDP)">Platelet Concentrate (RDP / SDP)</option>
                  <option value="Cryoprecipitate">Cryoprecipitate</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Blood Bag / Unit No.</label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-mono font-bold text-slate-900"
                    value={data.bt_bagNo || ''}
                    onChange={e => updateField('bt_bagNo', e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Patient Blood Group</label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900"
                    value={data.bt_bloodGroup || ''}
                    onChange={e => updateField('bt_bloodGroup', e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Clinical Indication for Transfusion</label>
                <input
                  type="text"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs text-slate-800"
                  value={data.bt_indication || ''}
                  onChange={e => updateField('bt_indication', e.target.value)}
                />
              </div>
            </div>

            <div className="p-4 bg-white border border-slate-200 rounded-lg space-y-3">
              <h4 className="text-xs font-bold text-slate-800 uppercase">Monitoring & Reaction Check</h4>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">15-Minute Vital Signs</label>
                <input
                  type="text"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs text-slate-800"
                  value={data.bt_vitals_15min || ''}
                  onChange={e => updateField('bt_vitals_15min', e.target.value)}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Post-Transfusion Vital Signs</label>
                <input
                  type="text"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs text-slate-800"
                  value={data.bt_vitals_post || ''}
                  onChange={e => updateField('bt_vitals_post', e.target.value)}
                />
              </div>

              <div className="pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-emerald-800">
                  <input
                    type="checkbox"
                    checked={data.bt_noReaction !== false}
                    onChange={() => toggleCheck('bt_noReaction')}
                    className="rounded text-emerald-700 focus:ring-emerald-600 cursor-pointer"
                  />
                  <span>Nil adverse reactions / fever / chills during transfusion.</span>
                </label>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Transfusion Bedside Notes</label>
              <textarea
                className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs min-h-[75px]"
                value={data.notes || ''}
                onChange={e => updateField('notes', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Transfusion Orders & Follow-up</label>
              <textarea
                className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs min-h-[75px]"
                value={data.orders || ''}
                onChange={e => updateField('orders', e.target.value)}
              />
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/040: DISCHARGE AGAINST MEDICAL ADVICE (DAMA / LAMA)
    // -------------------------------------------------------------------------
    case 'RH/001_CARD': {
      return (
        <div className="space-y-2">
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-950">
            <strong>Inpatient Face Sheet & Admission Card:</strong> Front-page legal dossier containing patient demographics, provisional diagnosis, admitted department, and scheme/cash classification.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-white border border-slate-200 rounded-lg space-y-3">
              <h4 className="text-xs font-bold text-slate-800 uppercase">Admission Particulars</h4>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Admitted From</label>
                <select
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded text-xs font-bold text-slate-900 cursor-pointer"
                  value={data.admittedFrom || ''}
                  onChange={e => updateField('admittedFrom', e.target.value)}
                >
                  <option value="">Select Admitted From...</option>
                  <option value="Emergency Room">Emergency Room (Casualty)</option>
                  <option value="Outpatient Department (OPD)">Outpatient Department (OPD)</option>
                  <option value="Direct Transfer">External Hospital Transfer</option>
                  <option value="Labour Room">Labour Room / Maternity</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Provisional Diagnosis *</label>
                <input
                  type="text"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900"
                  value={data.provisionalDiagnosis || ''}
                  onChange={e => updateField('provisionalDiagnosis', e.target.value)}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Final Diagnosis (On Discharge)</label>
                <input
                  type="text"
                  placeholder="Enter final diagnosis upon discharge"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs text-slate-800"
                  value={data.finalDiagnosis || ''}
                  onChange={e => updateField('finalDiagnosis', e.target.value)}
                />
              </div>
            </div>

            <div className="p-4 bg-white border border-slate-200 rounded-lg space-y-3">
              <h4 className="text-xs font-bold text-slate-800 uppercase">Attender & Administrative Details</h4>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Primary Attender Name</label>
                <input
                  type="text"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs text-slate-800"
                  value={data.attenderName || ''}
                  onChange={e => updateField('attenderName', e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Billing Scheme</label>
                  <select
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 cursor-pointer"
                    value={data.billingMode || ''}
                    onChange={e => updateField('billingMode', e.target.value)}
                  >
                    <option value="">Select Billing Scheme...</option>
                    <option value="CASH">Cash / Self-Pay</option>
                    <option value="INSURANCE / TPA">Insurance / TPA</option>
                    <option value="GOVT SCHEME">Govt Health Scheme</option>
                    <option value="CORPORATE">Corporate Tie-up</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">MLC Status</label>
                  <select
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 cursor-pointer"
                    value={data.mlcCase === true ? 'YES' : data.mlcCase === false ? 'NO' : ''}
                    onChange={e => updateField('mlcCase', e.target.value === 'YES')}
                  >
                    <option value="">Select MLC Status...</option>
                    <option value="NO">Non-MLC (Regular)</option>
                    <option value="YES">Medico-Legal (MLC)</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Admission Notes (Reflects in Preview)</label>
              <textarea
                className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs min-h-[75px]"
                value={data.notes || ''}
                onChange={e => updateField('notes', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Initial Physician Admission Orders</label>
              <textarea
                className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs min-h-[75px]"
                value={data.orders || ''}
                onChange={e => updateField('orders', e.target.value)}
              />
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/006: INITIAL ASSESSMENT SHEET - IP (DOCTOR ADMISSION EXAM)
    // -------------------------------------------------------------------------
    case 'RH/006': {
      const gcsTotal = (data.gcsE || data.gcsV || data.gcsM)
        ? String((parseInt(data.gcsE, 10) || 0) + (parseInt(data.gcsV, 10) || 0) + (parseInt(data.gcsM, 10) || 0))
        : '';

      const clinicalContext = resolvePatientClinicalContext(admission);

      const handleSyncClinicalHistoryToRH006 = () => {
        const pastMed = clinicalContext.pastMedicalHistoryDisplay || 
          (admission?.patient?.medicalHistory?.[0]?.chronicConditions || admission?.patient?.medicalHistory?.[0]?.preExistingDiseases || '');
        const lastOp = extractLastOpClinicalData(admission);
        const onExamKeys = [
          'conscious', 'drowsy', 'oriented', 'disoriented',
          'febrile', 'afebrile', 'pallor', 'icterus',
          'cyanosis', 'clubbing', 'lymphadenopathy', 'edema'
        ];
        setData(prev => {
          const hasAnyPrevExam = onExamKeys.some((k) => prev[k] === true);
          const examPatch: Record<string, any> = {};
          if (!hasAnyPrevExam) {
            onExamKeys.forEach((k) => {
              if (lastOp[k] === true) examPatch[k] = true;
            });
          }
          return {
            ...prev,
            ...examPatch,
            hydration: prev.hydration || lastOp.hydration || '',
            pastMedicalHistory: pastMed || prev.pastMedicalHistory || 'None / Nil',
            pastSurgicalHistory: prev.pastSurgicalHistory || clinicalContext.pastSurgeriesDisplay,
            chiefComplaints: prev.chiefComplaints || '',
            provisionalDiagnosis: prev.provisionalDiagnosis || admission?.diagnosis || ''
          };
        });
        toast.success('Synchronized OP Examination, medical history, and past surgeries from patient record');
      };

      return (
        <div className="space-y-3">
          {/* Header Banner */}
          <div className="px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 flex items-center justify-between gap-2 shadow-2xs">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-blue-600"></span>
              <span className="font-bold text-slate-800 uppercase tracking-wide text-xs">
                Inpatient Initial Medical Assessment
              </span>
              
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSyncClinicalHistoryToRH006}
                className="px-2.5 py-1 bg-white hover:bg-blue-50 text-blue-700 border border-slate-200 hover:border-blue-300 rounded font-bold text-[10px] shadow-2xs flex items-center gap-1.5 cursor-pointer transition-colors"
                title="Sync comorbidity and past surgeries from patient profile"
              >
                <RefreshCw size={11} className="text-blue-600" />
                <span>Sync History</span>
              </button>
              <span className="text-[10.5px] text-slate-400 font-medium hidden sm:inline">
                HPI &bull; Comorbidities &bull; Systemic Exam &bull; Diagnosis &bull; Care Plan
              </span>
            </div>
          </div>

          {/* ── ROW 1: 1. CHIEF COMPLAINTS & 2. PAST MEDICAL HISTORY (EQUAL HEIGHT ALIGNMENT) ── */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-stretch">
            {/* Section 1 */}
            <div className="p-3 bg-white border border-slate-200 rounded-lg shadow-2xs flex flex-col justify-between h-full">
              <div className="flex flex-col flex-1">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-[11px] font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                    <span className="w-1.5 h-3.5 bg-blue-600 rounded-xs"></span>
                    <span>1. Chief Complaints & HPI</span>
                  </h4>
                  <span className="text-[9.5px] bg-slate-100 text-slate-600 border border-slate-200 px-2 py-0.5 rounded font-medium">
                    Admission Onset
                  </span>
                </div>
                <textarea
                  className="w-full p-2.5 bg-slate-50/70 border border-slate-300 rounded-md text-xs font-medium text-slate-900 min-h-[145px] flex-1 resize-none focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition leading-relaxed"
                  placeholder="Presenting complaints, onset, duration, clinical summary..."
                  value={data.chiefComplaints ?? ''}
                  onChange={e => updateField('chiefComplaints', e.target.value)}
                />
              </div>
              <div className="text-[10px] text-slate-400 mt-2 italic flex items-center justify-between pt-1">
                <span>Auto-synchronized from admission notes</span>
                <span className="font-mono text-[9px] uppercase tracking-wider text-slate-400">NABH Initial 2H</span>
              </div>
            </div>

            {/* Section 2 */}
            <div className="p-3 bg-white border border-slate-200 rounded-lg shadow-2xs flex flex-col justify-between h-full">
              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <h4 className="text-[11px] font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                      <span className="w-1.5 h-3.5 bg-teal-600 rounded-xs"></span>
                      <span>2. Past Medical History</span>
                    </h4>
                    {(data.pastMedicalHistory || clinicalContext.pastMedicalHistoryDisplay) && 
                     !['none', 'nil', 'no'].some(w => (data.pastMedicalHistory || clinicalContext.pastMedicalHistoryDisplay || '').toLowerCase().startsWith(w)) ? (
                      <span className="text-[9.5px] bg-teal-50 text-teal-800 border border-teal-200 font-bold px-2 py-0.5 rounded flex items-center gap-1">
                        <CheckCircle2 size={10} className="text-teal-600" />
                        History Logged from OP Triage
                      </span>
                    ) : (
                      <span className="text-[9.5px] bg-slate-100 text-slate-600 border border-slate-200 px-2 py-0.5 rounded">
                        No Prior Medical History
                      </span>
                    )}
                  </div>

                  {/* Pre-recorded Comorbidity Badges */}
                  <div className="flex items-center gap-1.5 flex-wrap mb-2">
                    {clinicalContext.comorbidities.hasDM && (
                      <span className="px-2 py-0.5 bg-teal-50 text-teal-800 border border-teal-200 rounded font-bold text-[10.5px] flex items-center gap-1 shadow-2xs">
                        <CheckCircle2 size={10} className="text-teal-600" />
                        Diabetes Mellitus (DM)
                      </span>
                    )}
                    {clinicalContext.comorbidities.hasHTN && (
                      <span className="px-2 py-0.5 bg-teal-50 text-teal-800 border border-teal-200 rounded font-bold text-[10.5px] flex items-center gap-1 shadow-2xs">
                        <CheckCircle2 size={10} className="text-teal-600" />
                        Hypertension (HTN)
                      </span>
                    )}
                    {clinicalContext.comorbidities.hasCAD && (
                      <span className="px-2 py-0.5 bg-teal-50 text-teal-800 border border-teal-200 rounded font-bold text-[10.5px] flex items-center gap-1 shadow-2xs">
                        <CheckCircle2 size={10} className="text-teal-600" />
                        CAD / Cardiac
                      </span>
                    )}
                    {clinicalContext.comorbidities.hasAsthma && (
                      <span className="px-2 py-0.5 bg-teal-50 text-teal-800 border border-teal-200 rounded font-bold text-[10.5px] flex items-center gap-1 shadow-2xs">
                        <CheckCircle2 size={10} className="text-teal-600" />
                        Bronchial Asthma
                      </span>
                    )}
                    {!clinicalContext.comorbidities.hasDM && 
                     !clinicalContext.comorbidities.hasHTN && 
                     !clinicalContext.comorbidities.hasCAD && 
                     !clinicalContext.comorbidities.hasAsthma && (
                      <span className="px-2 py-0.5 bg-slate-50 text-slate-600 border border-slate-200 rounded text-[10.5px]">
                        No chronic comorbidities logged in OP
                      </span>
                    )}
                  </div>

                  <input
                    type="text"
                    placeholder="e.g. Bronchial Asthma, Diabetes Mellitus, Hypertension, None"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition"
                    value={data.pastMedicalHistory !== undefined ? data.pastMedicalHistory : (clinicalContext.pastMedicalHistoryDisplay || '')}
                    onChange={e => updateField('pastMedicalHistory', e.target.value)}
                  />
                </div>

                {/* Past Surgical History */}
                <div className="pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-[10.5px] font-bold text-slate-700 uppercase tracking-wide">
                      Past Surgical History
                    </label>
                    {clinicalContext.comorbidities.hasPastSurgeries ? (
                      <span className="text-[9.5px] bg-teal-50 text-teal-800 border border-teal-200 font-bold px-1.5 py-0.5 rounded flex items-center gap-1">
                        <CheckCircle2 size={10} className="text-teal-600" />
                        Surgeries Logged in OP
                      </span>
                    ) : (
                      <span className="text-[9.5px] bg-slate-100 text-slate-600 border border-slate-200 px-1.5 py-0.5 rounded">
                        Nil Past Surgeries
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    placeholder="e.g. Appendectomy (2020), LSCS (2018), None"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition"
                    value={data.pastSurgicalHistory !== undefined ? data.pastSurgicalHistory : (clinicalContext.pastSurgeriesDisplay || '')}
                    onChange={e => updateField('pastSurgicalHistory', e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* ── ON EXAMINATION & VITALS (OP Case Sheet Parity) ── */}
          {(() => {
            const onExamKeys = [
              'conscious', 'drowsy', 'oriented', 'disoriented',
              'febrile', 'afebrile', 'pallor', 'icterus',
              'cyanosis', 'clubbing', 'lymphadenopathy', 'edema'
            ];
            const hasAnyInData = onExamKeys.some((k) => data[k] === true) || Boolean(data.hydration);
            if (hasAnyInData) {
              return <OnExaminationAndVitalsSection data={data} updateField={updateField} />;
            }
            const lastOp = extractLastOpClinicalData(admission);
            const hasAnyInOp = onExamKeys.some((k) => lastOp[k] === true) || Boolean(lastOp.hydration);
            const resolvedData = hasAnyInOp
              ? {
                  ...data,
                  ...Object.fromEntries(onExamKeys.map((k) => [k, Boolean(lastOp[k])])),
                  hydration: data.hydration || lastOp.hydration || '',
                }
              : data;
            return <OnExaminationAndVitalsSection data={resolvedData} updateField={updateField} />;
          })()}

          {/* ── INPATIENT INITIAL BASELINE VITALS (NABH ADMISSION TRIAGE STANDARD) ── */}
          <div className="p-3 bg-white border border-slate-200 rounded-lg shadow-2xs space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-2 pb-1.5 border-b border-slate-100">
              <h4 className="text-[11px] font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                <span className="w-1.5 h-3.5 bg-teal-600 rounded-xs"></span>
                <Activity size={13} className="text-teal-600" />
                <span>Initial Admission Baseline Vitals (NABH Triage Standard)</span>
              </h4>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-1 text-xs">
              <div className="p-2 bg-slate-50/70 border border-slate-200 rounded-md">
                <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                  BP (mmHg)
                </label>
                <input
                  type="text"
                  placeholder="e.g. 120/80"
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900 focus:outline-none focus:border-teal-500"
                  value={data.bloodPressure !== undefined ? data.bloodPressure : (admission?.vitals?.bloodPressure || admission?.patient?.opVisits?.[0]?.bloodPressure || '')}
                  onChange={e => {
                    updateField('bloodPressure', e.target.value);
                    updateField('bp', e.target.value);
                  }}
                />
              </div>

              <div className="p-2 bg-slate-50/70 border border-slate-200 rounded-md">
                <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                  Pulse (/min)
                </label>
                <input
                  type="text"
                  placeholder="e.g. 76"
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900 focus:outline-none focus:border-teal-500"
                  value={data.pulse !== undefined ? data.pulse : (admission?.vitals?.pulse || admission?.vitals?.pulseRate || admission?.patient?.opVisits?.[0]?.pulseRate || '')}
                  onChange={e => {
                    updateField('pulse', e.target.value);
                    updateField('pulseRate', e.target.value);
                  }}
                />
              </div>

              <div className="p-2 bg-slate-50/70 border border-slate-200 rounded-md">
                <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                  Temp (°F)
                </label>
                <input
                  type="text"
                  placeholder="e.g. 98.6"
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900 focus:outline-none focus:border-teal-500"
                  value={data.temperature !== undefined ? data.temperature : (admission?.vitals?.temperature || admission?.vitals?.temp || admission?.patient?.opVisits?.[0]?.temperature || '')}
                  onChange={e => {
                    updateField('temperature', e.target.value);
                    updateField('temp', e.target.value);
                  }}
                />
              </div>

              <div className="p-2 bg-slate-50/70 border border-slate-200 rounded-md">
                <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                  SpO2 (%)
                </label>
                <input
                  type="text"
                  placeholder="e.g. 98"
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900 focus:outline-none focus:border-teal-500"
                  value={data.spO2 !== undefined ? data.spO2 : (admission?.vitals?.spO2 || admission?.vitals?.saturation || admission?.patient?.opVisits?.[0]?.saturation || '')}
                  onChange={e => {
                    updateField('spO2', e.target.value);
                    updateField('saturation', e.target.value);
                  }}
                />
              </div>

              <div className="p-2 bg-slate-50/70 border border-slate-200 rounded-md">
                <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                  Resp Rate (/min)
                </label>
                <input
                  type="text"
                  placeholder="e.g. 18"
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900 focus:outline-none focus:border-teal-500"
                  value={
                    data.respiratoryRate ||
                    data.rr ||
                    admission?.vitals?.respiratoryRate ||
                    admission?.vitals?.rr ||
                    extractLastOpClinicalData(admission).respiratoryRate ||
                    (clinicalContext.sortedObservationDates.length > 0
                      ? clinicalContext.getObservationForDate(clinicalContext.sortedObservationDates[0])?.respiratoryRate
                      : '') ||
                    ''
                  }
                  onChange={e => {
                    updateField('respiratoryRate', e.target.value);
                    updateField('rr', e.target.value);
                  }}
                />
              </div>

              <div className="p-2 bg-slate-50/70 border border-slate-200 rounded-md">
                <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                  Pain Score (0-10)
                </label>
                <input
                  type="text"
                  placeholder="e.g. 0"
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900 focus:outline-none focus:border-teal-500"
                  value={(() => {
                    const rh008Pain = savedFormsMap?.['RH/008']?.parsedData?.painScore ?? savedFormsMap?.['RH/008']?.parsedData?.overallPainScore;
                    const hasRh008 = rh008Pain !== undefined && rh008Pain !== null && String(rh008Pain).trim() !== '' && String(rh008Pain).toLowerCase() !== 'null';
                    const rawDataPain = data.painScore;
                    const hasDataPain = rawDataPain !== undefined && rawDataPain !== null && String(rawDataPain).trim() !== '' && String(rawDataPain).toLowerCase() !== 'null';
                    if (hasDataPain && !(String(rawDataPain) === '0' && hasRh008 && String(rh008Pain) !== '0')) {
                      return rawDataPain;
                    }
                    if (hasRh008) return String(rh008Pain);
                    const admPain = admission?.vitals?.painScore;
                    return admPain !== undefined && admPain !== null && String(admPain).toLowerCase() !== 'null' ? admPain : '0';
                  })()}
                  onChange={e => updateField('painScore', e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* ── ROW 2: 3. SYSTEMIC EXAMINATION & 4. PROVISIONAL DIAGNOSIS (EQUAL HEIGHT ALIGNMENT) ── */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
            {/* Left: 3. Systemic Examination */}
            <div className="lg:col-span-7 p-3 bg-white border border-slate-200 rounded-lg shadow-2xs flex flex-col justify-between h-full">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-[11px] font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                    <span className="w-1.5 h-3.5 bg-emerald-600 rounded-xs"></span>
                    <span>3. Systemic Examination</span>
                  </h4>
                  <span className="text-[9.5px] bg-slate-100 text-slate-700 border border-slate-200 px-2 py-0.5 rounded font-semibold">
                    NABH Clinical Exam
                  </span>
                </div>

                <div className="space-y-2">
                  {/* Cardiovascular System */}
                  <div className="flex items-center gap-2">
                    <span className="w-44 font-bold text-slate-700 shrink-0 text-xs">Cardiovascular System :</span>
                    <input
                      type="text"
                      placeholder="S1, S2 heard, no murmurs"
                      className="flex-1 px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 focus:outline-none transition"
                      value={data.cvs || ''}
                      onChange={e => updateField('cvs', e.target.value)}
                    />
                  </div>

                  {/* Respiratory System */}
                  <div className="flex items-center gap-2">
                    <span className="w-44 font-bold text-slate-700 shrink-0 text-xs">Respiratory System :</span>
                    <input
                      type="text"
                      placeholder="Bilateral vesicular breath sounds"
                      className="flex-1 px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 focus:outline-none transition"
                      value={data.rs || ''}
                      onChange={e => updateField('rs', e.target.value)}
                    />
                  </div>

                  {/* Per Abdomen */}
                  <div className="flex items-center gap-2">
                    <span className="w-44 font-bold text-slate-700 shrink-0 text-xs">Per Abdomen :</span>
                    <input
                      type="text"
                      placeholder="Soft, non-tender, no organomegaly"
                      className="flex-1 px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 focus:outline-none transition"
                      value={data.pa ?? data.abdomen ?? ''}
                      onChange={e => {
                        updateField('pa', e.target.value);
                        updateField('abdomen', e.target.value);
                      }}
                    />
                  </div>

                  {/* Central Nervous System */}
                  <div className="border-t border-slate-100 pt-2 space-y-2">
                    <div className="flex items-center gap-2 flex-wrap text-xs">
                      <span className="font-bold text-slate-800">Central Nervous System :</span>
                      <span className="font-semibold text-slate-600 ml-1">GCS :</span>
                      <span className="font-bold text-slate-500">E</span>
                      <input
                        type="text"
                        placeholder="4"
                        className="w-9 px-1 py-1 text-center font-bold bg-white border border-slate-300 rounded-md text-xs focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 focus:outline-none transition"
                        value={data.gcsE || ''}
                        onChange={e => updateField('gcsE', e.target.value)}
                      />
                      <span className="font-bold text-slate-500">V</span>
                      <input
                        type="text"
                        placeholder="5"
                        className="w-9 px-1 py-1 text-center font-bold bg-white border border-slate-300 rounded-md text-xs focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 focus:outline-none transition"
                        value={data.gcsV || ''}
                        onChange={e => updateField('gcsV', e.target.value)}
                      />
                      <span className="font-bold text-slate-500">M</span>
                      <input
                        type="text"
                        placeholder="6"
                        className="w-9 px-1 py-1 text-center font-bold bg-white border border-slate-300 rounded-md text-xs focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 focus:outline-none transition"
                        value={data.gcsM || ''}
                        onChange={e => updateField('gcsM', e.target.value)}
                      />
                      <span className="font-bold text-slate-400">=</span>
                      <span className="font-black text-teal-800 px-2 py-0.5 bg-teal-50 border border-teal-200 rounded-md text-xs">
                        {gcsTotal || '—'}
                      </span>
                      <span className="text-slate-500 font-medium">/ 15</span>
                    </div>

                    <div className="flex items-center justify-between flex-wrap gap-2 text-xs pt-1">
                      <label className="inline-flex items-center gap-2 cursor-pointer bg-slate-50 px-2 py-1 rounded border border-slate-200 hover:bg-slate-100 transition">
                        <input
                          type="checkbox"
                          checked={!!data.movingAll4Limbs}
                          onChange={e => updateField('movingAll4Limbs', e.target.checked)}
                          className="accent-teal-700 w-3.5 h-3.5 rounded"
                        />
                        <span className="font-bold text-slate-800 text-xs">Moving All 4 Limbs</span>
                      </label>

                      <div className="flex items-center gap-2 flex-wrap text-xs">
                        <span className="font-bold text-slate-700">Pupils :</span>

                        {/* Right Pupil */}
                        <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-md">
                          <span className="font-black px-1.5 py-0.2 bg-white border border-slate-300 rounded text-[10px] text-slate-700">R</span>
                          <input
                            type="text"
                            placeholder="3"
                            className="w-8 px-1 py-0.5 text-center bg-white border border-slate-300 rounded text-xs focus:ring-1 focus:ring-teal-600 focus:outline-none"
                            value={data.pupilsR || ''}
                            onChange={e => updateField('pupilsR', e.target.value)}
                          />
                          <span className="text-[11px] text-slate-600 font-medium">mm</span>
                          <label className="inline-flex items-center gap-1 ml-0.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={!!data.pupilsRRtl}
                              onChange={e => updateField('pupilsRRtl', e.target.checked)}
                              className="accent-teal-700"
                            />
                            <span className="text-[11px] font-bold text-slate-700">RTL</span>
                          </label>
                        </div>

                        {/* Left Pupil */}
                        <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-md">
                          <span className="font-black px-1.5 py-0.2 bg-white border border-slate-300 rounded text-[10px] text-slate-700">L</span>
                          <input
                            type="text"
                            placeholder="3"
                            className="w-8 px-1 py-0.5 text-center bg-white border border-slate-300 rounded text-xs focus:ring-1 focus:ring-teal-600 focus:outline-none"
                            value={data.pupilsL || ''}
                            onChange={e => updateField('pupilsL', e.target.value)}
                          />
                          <span className="text-[11px] text-slate-600 font-medium">mm</span>
                          <label className="inline-flex items-center gap-1 ml-0.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={!!data.pupilsLRtl}
                              onChange={e => updateField('pupilsLRtl', e.target.checked)}
                              className="accent-teal-700"
                            />
                            <span className="text-[11px] font-bold text-slate-700">RTL</span>
                          </label>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 mt-2 pt-2 border-t border-slate-200/80">
                      <span className="font-bold text-slate-900 shrink-0 pt-1 text-xs">Notes :</span>
                      <textarea
                        rows={2}
                        placeholder="Additional systemic examination notes..."
                        value={data.systemicNotes || ''}
                        onChange={e => updateField('systemicNotes', e.target.value)}
                        className="flex-1 px-2 py-1 bg-white border border-slate-300 rounded text-xs focus:ring-1 focus:ring-teal-600 focus:border-teal-600 resize-y"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: 4. Provisional Diagnosis */}
            <div className="lg:col-span-5 p-3 bg-white border border-slate-200 rounded-lg shadow-2xs flex flex-col justify-between h-full">
              <div className="flex flex-col flex-1 space-y-2.5">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <h4 className="text-[11px] font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                      <span className="w-1.5 h-3.5 bg-indigo-600 rounded-xs"></span>
                      <span>4. Provisional Diagnosis</span>
                    </h4>
                    <span className="text-[9.5px] bg-indigo-50 text-indigo-800 border border-indigo-200 px-2 py-0.5 rounded font-bold">
                      Doctor Diagnosis
                    </span>
                  </div>
                  <input
                    type="text"
                    placeholder="e.g. Acute Enteric Fever / Acute Appendicitis"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition shadow-2xs"
                    value={data.provisionalDiagnosis !== undefined && data.provisionalDiagnosis !== '' ? data.provisionalDiagnosis : (admission?.diagnosis || '')}
                    onChange={e => updateField('provisionalDiagnosis', e.target.value)}
                  />
                </div>

                <div className="flex flex-col flex-1 pt-1">
                  <label className="block text-[10.5px] font-bold text-slate-700 uppercase tracking-wide mb-1">
                    Initial Care Plan & Clinical Notes
                  </label>
                  <textarea
                    placeholder="Enter immediate treatment plan, precautions, specialty consultation requests..."
                    className="w-full p-2.5 bg-slate-50/70 border border-slate-300 rounded-md text-xs font-medium text-slate-900 min-h-[90px] flex-1 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition resize-none leading-relaxed"
                    value={data.plan || ''}
                    onChange={e => updateField('plan', e.target.value)}
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 mt-2 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-[10.5px] font-bold text-slate-700 uppercase tracking-wide">
                    Diet / Nutrition Plan
                  </label>
                  {Array.isArray(data.dietHistory) && data.dietHistory.length > 0 && (
                    <span className="text-[9.5px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded font-bold">
                      History ({data.dietHistory.length})
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    placeholder="e.g. Soft Diabetic Diet, NPO, Normal Diet..."
                    className="flex-1 px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition"
                    value={data.diet || ''}
                    onChange={e => updateField('diet', e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = (data.diet || '').trim();
                      if (!trimmed) {
                        toast.error('Please enter a diet instruction first');
                        return;
                      }
                      const existingHistory = Array.isArray(data.dietHistory) ? data.dietHistory : [];
                      const newEntry = {
                        id: `diet-${Date.now()}`,
                        diet: trimmed,
                        recordedAt: new Date().toISOString(),
                        recordedBy: admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim() : 'Attending Doctor'
                      };
                      updateField('dietHistory', [newEntry, ...existingHistory]);
                      toast.success('Diet added to history');
                    }}
                    className="px-2.5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-md text-[11px] font-bold transition cursor-pointer shrink-0 flex items-center gap-1"
                  >
                    <Plus size={12} />
                    <span>Add</span>
                  </button>
                </div>

                {Array.isArray(data.dietHistory) && data.dietHistory.length > 0 && (
                  <div className="max-h-28 overflow-y-auto space-y-1 pr-0.5">
                    {data.dietHistory.map((entry: any, dIdx: number) => {
                      const dtStr = entry.recordedAt
                        ? new Date(entry.recordedAt).toLocaleString('en-GB', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: true
                          })
                        : (entry.dateStr || '');
                      return (
                        <div
                          key={entry.id || dIdx}
                          className="flex items-center justify-between gap-2 px-2 py-1 bg-slate-50 border border-slate-200 rounded text-[10.5px]"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="font-bold text-slate-800 break-words">{entry.diet}</span>
                            <div className="text-[9.5px] text-slate-500 flex items-center gap-1.5">
                              <span>{dtStr}</span>
                              {entry.recordedBy && <span>&bull; {entry.recordedBy}</span>}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const next = data.dietHistory.filter((_: any, i: number) => i !== dIdx);
                              updateField('dietHistory', next);
                            }}
                            className="p-0.5 text-slate-400 hover:text-red-600 rounded transition cursor-pointer shrink-0"
                            title="Remove diet entry"
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ── ROW 3: 5. CLINICAL ORDERS & CARE PLAN ── */}
          <div className="p-3 bg-white border border-slate-200 rounded-lg space-y-3 shadow-2xs">
            <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-slate-100">
              <h4 className="text-[11px] font-bold text-slate-900 uppercase flex items-center gap-1.5">
                <span className="p-1 bg-teal-50 text-teal-700 rounded border border-teal-200">
                  <Sparkles size={12} />
                </span>
                5. Care Plan: Diagnostic Investigations & Inpatient Prescriptions
              </h4>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenInvestigation}
                  className="px-3 py-1 bg-white hover:bg-teal-50 text-teal-800 border border-teal-300 rounded text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <Activity size={13} className="text-teal-700" />
                  <span>Investigation</span>
                  {Array.isArray(data.investigations) && data.investigations.length > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.2 bg-teal-50 text-teal-800 border border-teal-200 rounded-full text-[9.5px] font-black">
                      {data.investigations.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onOpenPrescription}
                  className="px-3 py-1 bg-teal-700 hover:bg-teal-800 text-white rounded text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <Pill size={13} />
                  <span>Prescription</span>
                  {Array.isArray(data.prescriptions) && data.prescriptions.length > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.2 bg-white text-teal-800 rounded-full text-[9.5px] font-black">
                      {data.prescriptions.length}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Dynamic Tabular Columns with Equal Height & Matching Containers */}
            {(() => {
              const dbOrderItemsMap = new Map<string, any[]>();
              if (Array.isArray(liveAdmissionDiags) && liveAdmissionDiags.length > 0) {
                liveAdmissionDiags.forEach((it: any) => {
                  if (it?.status === 'CANCELLED') return;
                  const rawName = (it?.bodyPart && it.bodyPart !== 'N/A' ? it.bodyPart : it?.scanType) || it?.testName || it?.name || '';
                  const key = normalizeTestKey(rawName);
                  if (key) {
                    const arr = dbOrderItemsMap.get(key) || [];
                    arr.push(it);
                    dbOrderItemsMap.set(key, arr);
                  }
                });
              } else if (Array.isArray(admission?.diagnosticOrders)) {
                admission.diagnosticOrders.forEach((o: any) => {
                  if (o?.status === 'CANCELLED') return;
                  (Array.isArray(o?.items) ? o.items : []).forEach((it: any) => {
                    if (it?.status === 'CANCELLED') return;
                    const rawName = (it?.bodyPart && it.bodyPart !== 'N/A' ? it.bodyPart : it?.scanType) || it?.testName || it?.name || '';
                    const key = normalizeTestKey(rawName);
                    if (key) {
                      const arr = dbOrderItemsMap.get(key) || [];
                      arr.push({ ...it, orderStatus: o.status, doctor: o.doctor });
                      dbOrderItemsMap.set(key, arr);
                    }
                  });
                });
              }
              const localInvList = Array.isArray(data.investigations) ? data.investigations : [];
              const totalOrderedCount = localInvList.reduce((sum: number, t: any) => {
                const n = typeof t === 'string' ? t : (t?.testName || t?.name || t?.service?.name || t?.testMaster?.name || '');
                const localQty = typeof t === 'object' ? Number(t.quantity || 1) : 1;
                const dbQty = n ? (dbOrderItemsMap.get(normalizeTestKey(n))?.length || 0) : 0;
                return sum + Math.max(localQty, dbQty);
              }, 0);

              return (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-stretch">
              {/* Ordered Investigations Box */}
              <div className="border border-slate-200 rounded-lg bg-white overflow-hidden shadow-2xs flex flex-col justify-between h-full min-h-[160px]">
                <div>
                  <div className="p-2 px-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5 uppercase tracking-wide">
                      <Activity size={13} className="text-teal-700" />
                      Ordered Investigations ({totalOrderedCount})
                    </span>
                  </div>

                  {localInvList.length > 0 ? (
                    <div className={`overflow-x-auto ${expandedInvOrderIdx !== null ? 'max-h-80' : 'max-h-56'} overflow-y-auto`}>
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-[#f8fafc] border-b border-slate-300 text-slate-700 text-[10.5px] uppercase font-bold sticky top-0 z-10 shadow-2xs divide-x divide-slate-200 select-none">
                          <tr>
                            <th className="p-1.5 text-center w-8">#</th>
                            <th className="p-1.5 min-w-[140px]">Investigation / Test Name</th>
                            <th className="p-1.5 text-center w-24">Department</th>
                            <th className="p-1.5 text-center w-9">Del</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 bg-white">
                          {localInvList.map((t, idx) => {
                            const name = typeof t === 'string' ? t : (t.testName || t.name || t.service?.name || t.testMaster?.name || 'Laboratory');
                            const category = typeof t === 'object' ? (t.category || t.department || t.type || 'Laboratory') : 'Laboratory';
                            const localQty = typeof t === 'object' ? Number(t.quantity || 1) : 1;
                            const dbItems = dbOrderItemsMap.get(normalizeTestKey(name)) || [];
                            const isBilledOrLocked = dbItems.some((it: any) => {
                              const s1 = String(it?.itemStatus || it?.status || '').toUpperCase();
                              const s2 = String(it?.orderStatus || '').toUpperCase();
                              return ['BILLED', 'PAID', 'COMPLETED', 'IN_PROGRESS', 'VERIFIED'].includes(s1) ||
                                ['BILLED', 'PAID', 'COMPLETED', 'IN_PROGRESS', 'VERIFIED'].includes(s2);
                            });
                            const qty = Math.max(localQty, dbItems.length);
                            const isExpanded = expandedInvOrderIdx === idx;
                            const orderTimesList = dbItems.length > 0
                              ? dbItems.map((it: any, i: number) => ({
                                  num: i + 1,
                                  time: it.createdAt
                                    ? new Date(it.createdAt).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })
                                    : (it.dateStr || 'Ordered'),
                                  doctor: typeof it.doctor === 'string' ? it.doctor : (it.doctor ? `Dr. ${it.doctor.firstName || ''} ${it.doctor.lastName || ''}`.trim() : ''),
                                  status: it.status || 'PENDING'
                                }))
                              : Array.from({ length: qty }, (_, i) => ({
                                  num: i + 1,
                                  time: (typeof t === 'object' && Array.isArray(t.orderTimes) && t.orderTimes[i]) || (typeof t === 'object' ? t.dateStr : '') || 'Ordered',
                                  doctor: '',
                                  status: 'PENDING'
                                }));
                            return (
                              <tr
                                key={idx}
                                className={`divide-x divide-slate-200 transition-colors ${
                                  idx % 2 === 0 ? 'bg-[#f0f9ff]/40 hover:bg-blue-50/60' : 'bg-white hover:bg-slate-50'
                                }`}
                              >
                                <td className="p-1.5 text-center font-bold text-slate-500">{idx + 1}</td>
                                <td className="p-1.5 font-bold text-slate-900">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span>{name}</span>
                                    {qty > 1 && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          const nextIdx = isExpanded ? null : idx;
                                          setExpandedInvOrderIdx(nextIdx);
                                          if (nextIdx !== null) {
                                            const row = e.currentTarget.closest('tr');
                                            setTimeout(() => row?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
                                          }
                                        }}
                                        className="px-1.5 py-0.5 rounded bg-indigo-100 hover:bg-indigo-200 text-indigo-800 border border-indigo-300 text-[10px] font-extrabold cursor-pointer transition"
                                        title="Click to view order timestamps"
                                      >
                                        {qty}x
                                      </button>
                                    )}
                                  </div>
                                  {isExpanded && (
                                    <div className="mt-1.5 p-1.5 bg-indigo-50/90 border border-indigo-200 rounded text-[10px] font-normal text-slate-700 space-y-1">
                                      <div className="font-bold text-indigo-950 flex items-center justify-between">
                                        <span>Order History ({orderTimesList.length})</span>
                                        <button
                                          type="button"
                                          onClick={() => setExpandedInvOrderIdx(null)}
                                          className="text-slate-400 hover:text-slate-700 cursor-pointer font-bold"
                                        >
                                          ✕
                                        </button>
                                      </div>
                                      {orderTimesList.map((entry) => (
                                        <div key={entry.num} className="flex items-center justify-between gap-2 bg-white px-1.5 py-0.5 rounded border border-indigo-100">
                                          <span className="font-semibold text-indigo-800">#{entry.num}</span>
                                          <span className="font-mono text-slate-800">{entry.time}</span>
                                          <span className="text-[9px] uppercase font-bold px-1 rounded bg-slate-100 text-slate-600">{entry.status}</span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </td>
                                <td className="p-1.5 text-center">
                                  <span className="px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded border border-slate-200 text-[10px] font-semibold">
                                    {category}
                                  </span>
                                </td>
                                <td className="p-1.5 text-center">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      if (isBilledOrLocked) {
                                        toast.error(`Cannot delete "${name}": it is already billed or processed.`);
                                        return;
                                      }
                                      if (onDeleteInvestigation) {
                                        const ids = dbItems.map((it: any) => it?.id).filter(Boolean);
                                        await onDeleteInvestigation(name, ids, { rowIdx: idx, removeAllOccurrences: true });
                                      } else {
                                        const next = data.investigations.filter((_: any, i: number) => i !== idx);
                                        updateField('investigations', next);
                                      }
                                    }}
                                    className={`p-1 rounded transition ${
                                      isBilledOrLocked
                                        ? 'text-amber-600 bg-amber-50/70 cursor-not-allowed'
                                        : 'text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer'
                                    }`}
                                    title={isBilledOrLocked ? 'Already billed — cannot delete' : 'Remove test'}
                                  >
                                    {isBilledOrLocked ? <Lock size={12} /> : <Trash2 size={12} />}
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="p-6 text-center flex-1 flex flex-col items-center justify-center bg-slate-50/30">
                      <Activity size={22} className="text-slate-300 mb-1" />
                      <p className="text-xs text-slate-500 font-medium">No investigations ordered yet.</p>
                      <button
                        type="button"
                        onClick={onOpenInvestigation}
                        className="mt-2 text-[10.5px] text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-2 py-0.5 rounded font-bold transition cursor-pointer"
                      >
                        + Add First Investigation
                      </button>
                    </div>
                  )}
                </div>

                <div className="text-[10px] text-slate-600 bg-slate-50 px-2.5 py-1.5 rounded-b-lg border-t border-slate-200 flex items-center gap-1.5">
                  <Zap size={11} className="text-teal-600 shrink-0" />
                  <span>Mapped to <strong>RH/030 Laboratory & Diagnostics Log</strong></span>
                </div>
              </div>

              {/* Prescribed Inpatient Medications Tabular Box */}
              {(() => {
                const dbMedItemsMap = new Map<string, any[]>();
                if (Array.isArray(liveAdmissionMeds)) {
                  liveAdmissionMeds.forEach((it: any) => {
                    if ((it?.status || '').toUpperCase() === 'STOPPED') return;
                    const rawName = it?.medicineName || it?.name || '';
                    const key = normalizeTestKey(rawName);
                    if (key) {
                      const arr = dbMedItemsMap.get(key) || [];
                      arr.push(it);
                      dbMedItemsMap.set(key, arr);
                    }
                  });
                }
                const localMedList = Array.isArray(data.prescriptions) ? data.prescriptions : [];
                const totalMedCount = localMedList.reduce((sum: number, m: any) => {
                  const n = m?.name || m?.medicineName || '';
                  const localQty = Number(m?.quantity || 1);
                  const dbQty = n ? (dbMedItemsMap.get(normalizeTestKey(n))?.length || 0) : 0;
                  return sum + Math.max(localQty, dbQty);
                }, 0);

                return (
              <div className="border border-slate-200 rounded-lg bg-white overflow-hidden shadow-2xs flex flex-col justify-between h-full min-h-[160px]">
                <div>
                  <div className="p-2 px-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5 uppercase tracking-wide">
                      <Pill size={13} className="text-teal-700" />
                      Prescribed Inpatient Medications ({totalMedCount})
                    </span>
                  </div>

                  {Array.isArray(data.prescriptions) && data.prescriptions.length > 0 ? (
                    <div className={`overflow-x-auto ${expandedMedOrderIdx !== null ? 'max-h-80' : 'max-h-56'} overflow-y-auto`}>
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-[#f8fafc] border-b border-slate-300 text-slate-700 text-[10.5px] uppercase font-bold sticky top-0 z-10 shadow-2xs divide-x divide-slate-200 select-none">
                          <tr>
                            <th className="p-1.5 text-center w-8">#</th>
                            <th className="p-1.5 min-w-[140px]">Medicine Name</th>
                            <th className="p-1.5 text-center w-16">Dose</th>
                            <th className="p-1.5 text-center w-14">Route</th>
                            <th className="p-1.5 text-center w-16">Freq</th>
                            <th className="p-1.5 text-center w-9">Del</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 bg-white">
                          {localMedList.map((m, idx) => {
                            const name = m.name || m.medicineName || 'Medication';
                            const dose = m.dosage || m.dose || '—';
                            const interval = m.frequency || m.interval || 'Q8H';
                            const route = m.route || 'Oral';
                            const dbMedItems = [...(dbMedItemsMap.get(normalizeTestKey(name)) || [])].sort(
                              (a: any, b: any) => new Date(a?.createdAt || 0).getTime() - new Date(b?.createdAt || 0).getTime()
                            );
                            const qty = Math.max(Number(m.quantity || 1), dbMedItems.length);
                            const isExpanded = expandedMedOrderIdx === idx;
                            const medOrderTimes = Array.from({ length: qty }, (_, i) => {
                              const dbIt = dbMedItems[i];
                              const histIt = Array.isArray(m.orderHistory) ? m.orderHistory[i] : null;
                              const formatDt = (raw: any) =>
                                raw
                                  ? new Date(raw).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })
                                  : null;
                              return {
                                num: i + 1,
                                time: formatDt(dbIt?.createdAt) || histIt?.time || (Array.isArray(m.orderTimes) && m.orderTimes[i]) || m.dateStr || 'Prescribed',
                                freq: dbIt?.frequency || histIt?.freq || interval,
                                status: dbIt?.status || histIt?.status || m.status || 'ACTIVE'
                              };
                            });
                            return (
                              <tr
                                key={idx}
                                className={`divide-x divide-slate-200 transition-colors ${
                                  idx % 2 === 0 ? 'bg-[#f0fdf4]/50 hover:bg-emerald-50/60' : 'bg-white hover:bg-slate-50'
                                }`}
                              >
                                <td className="p-1.5 text-center font-bold text-slate-500">{idx + 1}</td>
                                <td className="p-1.5 font-bold text-slate-900">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span>{name}</span>
                                    {qty > 1 && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          const nextIdx = isExpanded ? null : idx;
                                          setExpandedMedOrderIdx(nextIdx);
                                          if (nextIdx !== null) {
                                            const row = e.currentTarget.closest('tr');
                                            setTimeout(() => row?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
                                          }
                                        }}
                                        className="px-1.5 py-0.5 rounded bg-teal-100 hover:bg-teal-200 text-teal-800 border border-teal-300 text-[10px] font-extrabold cursor-pointer transition"
                                        title="Click to view prescription timestamps"
                                      >
                                        {qty}x
                                      </button>
                                    )}
                                  </div>
                                  {(m.instructions || m.instruction) && (
                                    <div className="text-[9.5px] text-slate-500 font-normal">{m.instructions || m.instruction}</div>
                                  )}
                                  {isExpanded && (
                                    <div className="mt-1.5 p-1.5 bg-teal-50/90 border border-teal-200 rounded text-[10px] font-normal text-slate-700 space-y-1">
                                      <div className="font-bold text-teal-950 flex items-center justify-between">
                                        <span>Prescription History ({medOrderTimes.length})</span>
                                        <button
                                          type="button"
                                          onClick={() => setExpandedMedOrderIdx(null)}
                                          className="text-slate-400 hover:text-slate-700 cursor-pointer font-bold"
                                        >
                                          ✕
                                        </button>
                                      </div>
                                      {medOrderTimes.map((entry: any) => (
                                        <div key={entry.num} className="flex items-center justify-between gap-2 bg-white px-1.5 py-0.5 rounded border border-teal-100">
                                          <span className="font-semibold text-teal-800">#{entry.num}</span>
                                          <span className="font-mono text-slate-800">{entry.time}</span>
                                          <span className="text-[9px] font-mono font-bold text-teal-700">{entry.freq}</span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </td>
                                <td className="p-1.5 text-center font-semibold text-slate-700">{dose}</td>
                                <td className="p-1.5 text-center text-[10px] text-slate-600">{route}</td>
                                <td className="p-1.5 text-center font-mono font-bold text-teal-800 bg-teal-50/50 text-[10px]">
                                  {interval}
                                </td>
                                <td className="p-1.5 text-center">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = data.prescriptions.filter((_: any, i: number) => i !== idx);
                                      updateField('prescriptions', next);
                                    }}
                                    className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition cursor-pointer"
                                    title="Remove medicine"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="p-6 text-center flex-1 flex flex-col items-center justify-center bg-slate-50/30">
                      <Pill size={22} className="text-slate-300 mb-1" />
                      <p className="text-xs text-slate-500 font-medium">No medications prescribed yet.</p>
                      <button
                        type="button"
                        onClick={onOpenPrescription}
                        className="mt-2 text-[10.5px] text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-2 py-0.5 rounded font-bold transition cursor-pointer"
                      >
                        + Add First Medication
                      </button>
                    </div>
                  )}
                </div>

                <div className="text-[10px] text-slate-600 bg-slate-50 px-2.5 py-1.5 rounded-b-lg border-t border-slate-200 flex items-center gap-1.5">
                  <Zap size={11} className="text-teal-600 shrink-0" />
                  <span>Mapped to <strong>RH/012 Inpatient Drug Chart (MAR)</strong></span>
                </div>
              </div>
                );
              })()}
            </div>
              );
            })()}
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/007: DOCTOR PROGRESS NOTES (DAILY ROUNDS)
    // -------------------------------------------------------------------------
    case 'RH/009': {
      const todayDateStr = formatDate(new Date());
      const rh007Data = savedFormsMap?.['RH/007']?.parsedData || {};
      const rh007Rounds = rh007Data?.dailyRounds || {};
      const rh007TodayMeds = Array.isArray(rh007Rounds?.[todayDateStr]?.prescriptions) && rh007Rounds[todayDateStr].prescriptions.length > 0
        ? rh007Rounds[todayDateStr].prescriptions
        : (Array.isArray(rh007Data?.prescriptions) ? rh007Data.prescriptions : []);
      const docFormMeds = rh007TodayMeds.length > 0
        ? rh007TodayMeds
        : (savedFormsMap?.['RH/006']?.parsedData?.prescriptions || []);

      // Collect all stopped/discontinued medications across RH/012, RH/007, RH/006, liveAdmissionMeds, and RH/009
      const stoppedMedsMap = new Map<string, any>();
      const checkAndAddStopped = (m: any) => {
        if (!m) return;
        const name = (m.name || m.medicineName || '').trim();
        if (!name) return;
        const isStopped = m.status === 'STOPPED' || !!m.stoppedReason || m.isDiscontinued === true;
        if (isStopped) {
          const key = normalizeTestKey(name);
          if (!stoppedMedsMap.has(key)) {
            stoppedMedsMap.set(key, {
              name,
              stopType: m.stopType || (m.stoppedReason && !m.stoppedReason.toLowerCase().includes('reaction') && !m.stoppedReason.toLowerCase().includes('allergic') && !m.stoppedReason.toLowerCase().includes('intolerance') ? 'DOCTOR_STOP' : 'ADVERSE_REACTION'),
              stoppedReason: m.stoppedReason || 'Discontinued',
              stoppedDate: m.stoppedDate || 'Recorded',
              stoppedBy: m.stoppedBy || '',
              replacementDrug: m.replacementDrug || '',
            });
          }
        }
      };

      const r12Meds = savedFormsMap?.['RH/012']?.parsedData?.medications;
      const r12Stopped = savedFormsMap?.['RH/012']?.parsedData?.stoppedMeds;
      if (Array.isArray(r12Meds)) r12Meds.forEach(checkAndAddStopped);
      if (Array.isArray(r12Stopped)) r12Stopped.forEach(checkAndAddStopped);
      if (Array.isArray(rh007Data?.prescriptions)) rh007Data.prescriptions.forEach(checkAndAddStopped);
      Object.values(rh007Rounds).forEach((r: any) => {
        if (Array.isArray(r?.prescriptions)) r.prescriptions.forEach(checkAndAddStopped);
      });
      if (Array.isArray(savedFormsMap?.['RH/006']?.parsedData?.prescriptions)) {
        savedFormsMap['RH/006'].parsedData.prescriptions.forEach(checkAndAddStopped);
      }
      if (Array.isArray(liveAdmissionMeds)) liveAdmissionMeds.forEach(checkAndAddStopped);
      if (Array.isArray(data?.prescriptions)) data.prescriptions.forEach(checkAndAddStopped);

      const allStoppedMeds = Array.from(stoppedMedsMap.values());

      const combinedMedMap = new Map();
      [...docFormMeds, ...(Array.isArray(r12Meds) ? r12Meds : []), ...(liveAdmissionMeds || []), ...(Array.isArray(data?.prescriptions) ? data.prescriptions : [])].forEach((m: any) => {
        const name = (m.name || m.medicineName || '').trim();
        const key = normalizeTestKey(name);
        if (key && !combinedMedMap.has(key)) {
          combinedMedMap.set(key, { ...m, name: name || m.medicineName });
        }
      });
      const docPrescriptions = Array.from(combinedMedMap.values());
      const docDiagnosis = savedFormsMap['RH/006']?.parsedData?.provisionalDiagnosis || admission?.diagnosis || '';

      return (
        <div className="space-y-2">
          {/* Compact Top Nursing Bar & Handover Toolbar */}
          <div className="px-2.5 py-1 bg-teal-50/80 border border-teal-200 rounded text-xs text-teal-950 flex flex-wrap items-center justify-between gap-1.5 shadow-2xs">
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <span className="font-bold uppercase text-[11px] text-teal-900 flex items-center gap-1 shrink-0">
                <FileText size={13} className="text-teal-700" />
                <span>24/7 Ward Nursing Notes & Handover</span>
              </span>
              {docPrescriptions.length > 0 && (
                <div className="flex items-center gap-1.5 text-[11px] text-slate-700 truncate max-w-xl">
                  <span className="font-bold text-teal-950 shrink-0">· Orders ({docPrescriptions.length}):</span>
                  <span className="truncate text-slate-600">
                    {docPrescriptions.map((m: any) => `${m.name || m.medicineName} (${m.dose || m.dosage || ''})`).join(', ')}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const summary = `Doctor Orders Noted: Diagnosis: ${docDiagnosis || 'Acute evaluation'}. Active Meds: ${docPrescriptions.map((m: any) => `${m.name || m.medicineName} ${m.dose || m.dosage || ''} (${m.interval || m.frequency || 'Q8H'})`).join(', ')}. Patient under continuous ward observation; scheduled doses administered per RH/012 MAR chart.`;
                      const currentNotes = data.nursingCareNotes || data.notes || '';
                      const nextNotes = currentNotes ? `${currentNotes}\n\n${summary}` : summary;
                      updateField('nursingCareNotes', nextNotes);
                      updateField('notes', nextNotes);
                      toast.success('Copied active Doctor Orders into shift note!');
                    }}
                    className="px-1.5 py-0.5 bg-white hover:bg-teal-100 text-teal-800 border border-teal-300 rounded font-bold text-[10px] shadow-2xs cursor-pointer shrink-0"
                    title="Click to copy active orders into notes"
                  >
                    + Copy into Note
                  </button>
                </div>
              )}
            </div>
            {onNavigateToForm && (
              <button
                type="button"
                onClick={() => onNavigateToForm('RH/012')}
                className="px-2 py-0.5 bg-teal-700 hover:bg-teal-800 text-white rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer shadow-2xs shrink-0"
              >
                <Pill size={11} />
                <span>Open RH/012 MAR</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <div className="p-1.5 px-2.5 bg-slate-50 border border-slate-200 rounded space-y-0.5">
              <label className="text-[10px] font-bold text-slate-500 uppercase">Duty Shift</label>
              <select
                className="w-full p-1 border border-slate-300 rounded text-xs font-bold bg-white text-slate-800"
                value={data.shift || ''}
                onChange={e => updateField('shift', e.target.value)}
              >
                <option value="">Select Shift...</option>
                <option value="MORNING SHIFT">Morning Shift (7:00 AM - 2:00 PM)</option>
                <option value="EVENING SHIFT">Evening Shift (2:00 PM - 9:00 PM)</option>
                <option value="NIGHT SHIFT">Night Shift (9:00 PM - 7:00 AM)</option>
              </select>
            </div>
            <div className="p-1.5 px-2.5 bg-slate-50 border border-slate-200 rounded space-y-0.5">
              <label className="text-[10px] font-bold text-slate-500 uppercase">Arrival Mode / Mobility</label>
              <input
                type="text"
                placeholder="e.g. Walking / Wheelchair / Bedridden"
                className="w-full p-1 border border-slate-300 rounded text-xs font-semibold bg-white text-slate-800"
                value={data.arrivalMode || ''}
                onChange={e => updateField('arrivalMode', e.target.value)}
              />
            </div>
            <div className="p-1.5 px-2.5 bg-slate-50 border border-slate-200 rounded space-y-0.5">
              <label className="text-[10px] font-bold text-slate-500 uppercase">Pain Score (0 - 10)</label>
              <input
                type="text"
                placeholder="0 = No pain, 10 = Severe"
                className="w-full p-1 border border-slate-300 rounded text-xs font-bold text-slate-900 bg-white"
                value={data.painScore || ''}
                onChange={e => updateField('painScore', e.target.value)}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-0.5">
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wide">
                1. Focus / Clinical Observation & Patient Condition
              </label>
              <span className="text-[10px] text-slate-400">Shift progress & clinical status</span>
            </div>
            <textarea
              rows={2}
              className="w-full border border-slate-300 rounded p-2 text-xs font-medium text-slate-900 focus:ring-1 focus:ring-teal-600 focus:border-teal-600 outline-none transition-all placeholder:text-slate-400 min-h-[52px] bg-slate-50/40"
              placeholder="Describe patient status, vitals review, complaints, wound condition, or behavior..."
              value={data.nursingCareNotes || data.notes || ''}
              onChange={e => {
                updateField('nursingCareNotes', e.target.value);
                updateField('notes', e.target.value);
              }}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <div>
              <label className="block text-[10.5px] font-bold text-slate-700 uppercase tracking-wider mb-0.5">
                2. Nursing Interventions & Treatment Administered
              </label>
              <input
                type="text"
                placeholder="e.g., IV fluid started, dressing changed, analgesics given per MAR"
                className="w-full px-2.5 py-1 bg-white border border-slate-300 rounded text-xs font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600"
                value={data.interventions || ''}
                onChange={e => updateField('interventions', e.target.value)}
              />
            </div>

            <div>
              <label className="block text-[10.5px] font-bold text-slate-700 uppercase tracking-wider mb-0.5">
                3. Patient Response / Handover Status
              </label>
              <input
                type="text"
                placeholder="e.g., Pain subsided, sleeping comfortably, handover given to evening nurse"
                className="w-full px-2.5 py-1 bg-white border border-slate-300 rounded text-xs font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600"
                value={data.patientResponse || ''}
                onChange={e => updateField('patientResponse', e.target.value)}
              />
            </div>
          </div>

          {/* Quick Clinical Templates - Compact Chips */}
          <div className="pt-0.5 space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Quick Clinical Templates:</span>
            <div className="flex flex-wrap gap-1">
              {[
                'Patient is stable, alert, and oriented to time, place, and person.',
                'Slept well throughout the shift. No complaints of pain or nausea.',
                'Mild pain reported at surgical site; analgesic administered as ordered.',
                'Vital signs monitored and found within target limits. Chest clear.',
                'Tolerating prescribed oral intake well. No abdominal distension.',
                'Wound surgical dressing inspected; clean, dry, and intact.',
                'Ambulated in the room with minimal nurse assistance.',
                'IV line patent and functional; no local erythema or extravasation.'
              ].map(t => (
                <button
                  key={t}
                  type="button"
                  title={t}
                  onClick={() => {
                    const cur = data.nursingCareNotes || data.notes || '';
                    const updated = cur ? `${cur}\n${t}` : t;
                    updateField('nursingCareNotes', updated);
                    updateField('notes', updated);
                  }}
                  className="text-[10.5px] px-2 py-0.5 bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-900 rounded border border-slate-200 hover:border-teal-300 transition-colors font-medium cursor-pointer truncate max-w-[280px]"
                >
                  {t}
                </button>
              ))}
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

          {/* ── Active Doctor Round Orders (Ward Medication Stack) ── */}
          {docPrescriptions.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
              <div className="px-3 py-2 bg-[#f8fafc] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[11px] uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                    ⚡ Active Doctor Round Orders ({docPrescriptions.length})
                  </span>
                  <span className="font-mono font-bold text-[10.5px] bg-blue-50 text-blue-700 px-2 py-0.5 rounded border border-blue-200">
                    {todayDateStr}
                  </span>
                </div>
                <span className="text-[10px] text-slate-500 font-medium">Synced from RH/007 Doctor Progress &amp; RH/012 Drug Chart (MAR)</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[#f1f5f9] border-b border-slate-200 text-slate-700 font-bold text-[10.5px] uppercase tracking-wider select-none divide-x divide-slate-200">
                    <tr>
                      <th className="py-1.5 px-2.5 text-center w-9">#</th>
                      <th className="py-1.5 px-3 min-w-[160px]">Medicine Name</th>
                      <th className="py-1.5 px-2.5 text-center w-20">Dosage</th>
                      <th className="py-1.5 px-2.5 text-center w-20">Route</th>
                      <th className="py-1.5 px-2.5 text-center w-24">Frequency</th>
                      <th className="py-1.5 px-2.5 text-center w-20">Duration</th>
                      <th className="py-1.5 px-3 min-w-[120px]">Instructions</th>
                      <th className="py-1.5 px-2.5 text-center w-28">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {docPrescriptions.map((m: any, idx: number) => {
                      const name = m.name || m.medicineName || 'Medication';
                      const dose = m.dosage || m.dose || '1 Tab';
                      const freq = m.frequency || m.interval || '1-0-0';
                      const route = m.route || 'Oral';
                      const dur = m.duration ? (String(m.duration).includes('d') || String(m.duration).includes('x') ? m.duration : `${m.duration}d`) : '1d';
                      const instr = (m.instructions || m.instruction || m.notes || '').replace(/\[PHARMA_DEDUCT:[^\]]+\]/g, '').trim() || '—';
                      const normKey = normalizeTestKey(name);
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
                          <td className="py-1.5 px-2.5 text-center font-bold text-slate-500">{idx + 1}</td>
                          <td className="py-1.5 px-3">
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
                                <div>{isDocStop ? 'Clinical Reason:' : 'Reaction Details:'} &quot;{stoppedReason}&quot; {stoppedBy ? `• By ${stoppedBy}` : ''}</div>
                                {replacementDrug && (
                                  <div className="text-emerald-700 font-bold mt-0.5">
                                    🔄 Replaced by: <span className="underline">{replacementDrug}</span>
                                  </div>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-1.5 px-2.5 text-center font-semibold text-slate-700">{dose}</td>
                          <td className="py-1.5 px-2.5 text-center">
                            <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[10px] font-semibold border border-slate-200">
                              {route}
                            </span>
                          </td>
                          <td className="py-1.5 px-2.5 text-center font-mono font-bold text-blue-700">{freq}</td>
                          <td className="py-1.5 px-2.5 text-center">
                            {isStopped ? (
                              <span className="text-[10px] text-rose-600 font-bold">Stopped</span>
                            ) : (
                              <span className="text-xs font-semibold text-slate-700">{dur}</span>
                            )}
                          </td>
                          <td className="py-1.5 px-3 text-slate-600">{instr}</td>
                          <td className="py-1.5 px-2.5 text-center">
                            {!isStopped ? (
                              <button
                                type="button"
                                onClick={() => {
                                  if (onOpenStopMedModal) {
                                    onOpenStopMedModal(idx, name, 'RH012');
                                  }
                                }}
                                className="px-2 py-0.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 rounded text-[10px] font-bold transition cursor-pointer"
                                title="Flag adverse reaction / stop medication"
                              >
                                ⛔ Stop / Reaction
                              </button>
                            ) : (
                              <span className="text-[10px] font-bold text-slate-400">Discontinued</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ── Nurse Orders: Investigations & Medications (Syncs to RH/030 Lab Log & RH/012 Drug Chart MAR) ── */}
          <div className="p-3 bg-white border border-slate-200 rounded-lg space-y-2.5 shadow-2xs">
            <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="p-1 bg-teal-50 text-teal-700 rounded border border-teal-200">
                  <Sparkles size={12} />
                </span>
                <h4 className="text-[11px] font-bold text-slate-900 uppercase">
                  Nurse Orders: Diagnostic Investigations &amp; Medications
                </h4>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {/* Mandatory Nurse Selector for Investigations & Medication Orders */}
                <div className="flex items-center gap-1.5">
                  <label className="text-[10.5px] font-bold text-slate-700 uppercase whitespace-nowrap">
                    Nurse <span className="text-red-600">*</span>
                  </label>
                  <select
                    value={data.nurseName || ''}
                    onChange={(e) => updateField('nurseName', e.target.value)}
                    className={`px-2 py-1 rounded text-xs font-bold border focus:outline-none focus:ring-2 transition ${
                      !data.nurseName
                        ? 'border-amber-400 bg-amber-50/70 text-amber-900 focus:ring-amber-500/20'
                        : 'border-teal-300 bg-teal-50/50 text-teal-950 focus:ring-teal-500/20'
                    }`}
                  >
                    <option value="">Select Nurse (Mandatory)...</option>
                    {(Array.isArray(nurses) ? nurses : []).map((n: any, idx: number) => {
                      const nName = n.fullName || `Nurse ${n.firstName || ''} ${n.lastName || ''}`.trim() || n.name || `Staff ${idx + 1}`;
                      return (
                        <option key={n.id || idx} value={nName}>
                          {nName}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {onOpenInvestigation && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!String(data.nurseName || '').trim()) {
                        toast.error('Please select which Nurse is adding the investigation (mandatory)');
                        return;
                      }
                      onOpenInvestigation();
                    }}
                    className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-[11px] font-bold flex items-center gap-1 shadow-2xs cursor-pointer transition"
                  >
                    <Activity size={12} />
                    <span>+ Investigation</span>
                  </button>
                )}

                {onOpenPrescription && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!String(data.nurseName || '').trim()) {
                        toast.error('Please select which Nurse is adding the medication (mandatory)');
                        return;
                      }
                      onOpenPrescription();
                    }}
                    className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-bold flex items-center gap-1 shadow-2xs cursor-pointer transition"
                  >
                    <Pill size={12} />
                    <span>+ Medication</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {/* Nurse Ordered Investigations */}
              <div className="border border-indigo-200 rounded-lg bg-white overflow-hidden flex flex-col justify-between min-h-[130px]">
                <div>
                  <div className="p-2 px-3 bg-gradient-to-r from-indigo-50/90 to-slate-50 border-b border-indigo-200 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-indigo-950 flex items-center gap-1.5 uppercase tracking-wide">
                      <Activity size={13} className="text-indigo-600" />
                      Ordered Investigations ({Array.isArray(data.investigations) ? data.investigations.length : 0})
                    </span>
                    {onOpenInvestigation && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!String(data.nurseName || '').trim()) {
                            toast.error('Please select which Nurse is adding the investigation (mandatory)');
                            return;
                          }
                          onOpenInvestigation();
                        }}
                        className="text-[10px] text-indigo-700 hover:text-indigo-900 bg-indigo-100 hover:bg-indigo-200 font-bold px-2 py-0.5 rounded border border-indigo-300 transition cursor-pointer flex items-center gap-1"
                      >
                        <Plus size={10} />
                        <span>Order</span>
                      </button>
                    )}
                  </div>

                  {Array.isArray(data.investigations) && data.investigations.length > 0 ? (
                    <div className="overflow-x-auto max-h-48 overflow-y-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-[#f8fafc] border-b border-slate-300 text-slate-700 text-[10.5px] uppercase font-bold sticky top-0 z-10 divide-x divide-slate-200">
                          <tr>
                            <th className="p-1.5 text-center w-8">#</th>
                            <th className="p-1.5">Investigation / Test Name</th>
                            <th className="p-1.5 text-center w-24">Department</th>
                            <th className="p-1.5 text-center w-9">Del</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 bg-white">
                          {data.investigations.map((t: any, idx: number) => {
                            const tName = typeof t === 'string' ? t : (t.testName || t.name || t.service?.name || 'Laboratory');
                            const dept = typeof t === 'object' ? (t.category || t.department || t.type || 'Laboratory') : 'Laboratory';
                            const tKey = normalizeTestKey(tName);
                            const matchedDbItems = (Array.isArray(liveAdmissionDiags) ? liveAdmissionDiags : []).filter((it: any) => {
                              if (it?.status === 'CANCELLED') return false;
                              const rName = (it?.bodyPart && it.bodyPart !== 'N/A' ? it.bodyPart : it?.scanType) || it?.testName || it?.name || '';
                              return normalizeTestKey(rName) === tKey;
                            });
                            const isNurseInvLocked = matchedDbItems.some((it: any) => {
                              const s1 = String(it?.itemStatus || it?.status || '').toUpperCase();
                              const s2 = String(it?.orderStatus || '').toUpperCase();
                              return ['BILLED', 'PAID', 'COMPLETED', 'IN_PROGRESS', 'VERIFIED'].includes(s1) ||
                                ['BILLED', 'PAID', 'COMPLETED', 'IN_PROGRESS', 'VERIFIED'].includes(s2);
                            });
                            const addedBy = typeof t === 'object' ? (t.nurseName || t.orderedBy || '') : '';
                            return (
                              <tr key={idx} className="divide-x divide-slate-200 hover:bg-slate-50">
                                <td className="p-1.5 text-center font-bold text-slate-500">{idx + 1}</td>
                                <td className="p-1.5 font-bold text-slate-900">
                                  <div>{tName}</div>
                                  {addedBy && (
                                    <div className="text-[9.5px] text-indigo-700 font-semibold">By: {addedBy}</div>
                                  )}
                                </td>
                                <td className="p-1.5 text-center">
                                  <span className="px-1.5 py-0.5 bg-indigo-50 text-indigo-700 rounded text-[10px] font-semibold border border-indigo-200">
                                    {dept}
                                  </span>
                                </td>
                                <td className="p-1.5 text-center">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      if (isNurseInvLocked) {
                                        toast.error(`Cannot delete "${tName}": it is already billed or processed.`);
                                        return;
                                      }
                                      if (onDeleteInvestigation) {
                                        const ids = matchedDbItems.map((it: any) => it?.id).filter(Boolean);
                                        await onDeleteInvestigation(tName, ids, { rowIdx: idx, removeAllOccurrences: true });
                                      } else {
                                        updateField('investigations', data.investigations.filter((_: any, i: number) => i !== idx));
                                      }
                                    }}
                                    className={`p-1 rounded transition ${
                                      isNurseInvLocked
                                        ? 'text-amber-600 bg-amber-50/70 cursor-not-allowed'
                                        : 'text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer'
                                    }`}
                                    title={isNurseInvLocked ? 'Already billed — cannot delete' : 'Remove test'}
                                  >
                                    {isNurseInvLocked ? <Lock size={12} /> : <Trash2 size={12} />}
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="p-4 text-center flex flex-col items-center justify-center bg-slate-50/30">
                      <p className="text-xs text-slate-500 font-medium">No investigations ordered by nurse yet.</p>
                    </div>
                  )}
                </div>
                <div className="text-[10px] text-indigo-700 bg-indigo-50/80 px-2.5 py-1 border-t border-indigo-200 flex items-center gap-1.5">
                  <Zap size={11} className="text-indigo-600 shrink-0" />
                  <span>Mapped to <strong>RH/030 Laboratory &amp; Diagnostics Log</strong></span>
                </div>
              </div>

              {/* Nurse Prescribed Medications (Syncs to RH/012 Drug Chart MAR) */}
              <div className="border border-teal-200 rounded-lg bg-white overflow-hidden flex flex-col justify-between min-h-[130px]">
                <div>
                  <div className="p-2 px-3 bg-gradient-to-r from-teal-50/90 to-slate-50 border-b border-teal-200 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-teal-950 flex items-center gap-1.5 uppercase tracking-wide">
                      <Pill size={13} className="text-teal-600" />
                      Nurse Medications ({Array.isArray(data.prescriptions) ? data.prescriptions.length : 0})
                    </span>
                    {onOpenPrescription && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!String(data.nurseName || '').trim()) {
                            toast.error('Please select which Nurse is adding the medication (mandatory)');
                            return;
                          }
                          onOpenPrescription();
                        }}
                        className="text-[10px] text-teal-700 hover:text-teal-900 bg-teal-100 hover:bg-teal-200 font-bold px-2 py-0.5 rounded border border-teal-300 transition cursor-pointer flex items-center gap-1"
                      >
                        <Plus size={10} />
                        <span>Prescribe</span>
                      </button>
                    )}
                  </div>

                  {Array.isArray(data.prescriptions) && data.prescriptions.length > 0 ? (
                    <div className="overflow-x-auto max-h-48 overflow-y-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-[#f8fafc] border-b border-slate-300 text-slate-700 text-[10.5px] uppercase font-bold sticky top-0 z-10 divide-x divide-slate-200">
                          <tr>
                            <th className="p-1.5 text-center w-8">#</th>
                            <th className="p-1.5">Medicine Name</th>
                            <th className="p-1.5 text-center w-16">Dose</th>
                            <th className="p-1.5 text-center w-14">Route</th>
                            <th className="p-1.5 text-center w-16">Freq</th>
                            <th className="p-1.5 text-center w-9">Del</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 bg-white">
                          {data.prescriptions.map((m: any, idx: number) => {
                            const mName = m.name || m.medicineName || 'Medication';
                            const dose = m.dose || m.dosage || '—';
                            const route = m.route || 'Oral';
                            const freq = m.interval || m.frequency || 'Q8H';
                            const addedBy = m.nurseName || m.prescribedBy || data.nurseName || '';
                            return (
                              <tr key={idx} className="divide-x divide-slate-200 hover:bg-slate-50">
                                <td className="p-1.5 text-center font-bold text-slate-500">{idx + 1}</td>
                                <td className="p-1.5 font-bold text-slate-900">
                                  <div>{mName}</div>
                                  {addedBy && (
                                    <div className="text-[9.5px] text-teal-700 font-semibold">By: {addedBy}</div>
                                  )}
                                </td>
                                <td className="p-1.5 text-center font-semibold text-slate-700">{dose}</td>
                                <td className="p-1.5 text-center text-slate-600">{route}</td>
                                <td className="p-1.5 text-center font-bold text-teal-700">{freq}</td>
                                <td className="p-1.5 text-center">
                                  <button
                                    type="button"
                                    onClick={() => updateField('prescriptions', data.prescriptions.filter((_: any, i: number) => i !== idx))}
                                    className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition cursor-pointer"
                                    title="Remove medication"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="p-4 text-center flex flex-col items-center justify-center bg-slate-50/30">
                      <p className="text-xs text-slate-500 font-medium">No medications added by nurse yet.</p>
                    </div>
                  )}
                </div>
                <div className="text-[10px] text-teal-700 bg-teal-50/80 px-2.5 py-1 border-t border-teal-200 flex items-center gap-1.5">
                  <Zap size={11} className="text-teal-600 shrink-0" />
                  <span>Synced to <strong>RH/012 Inpatient Drug Chart (MAR)</strong></span>
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/012: DRUG CHART (MAR) - Extracted to standard-forms/RH012DrugChartMARView.tsx
    // -------------------------------------------------------------------------
    case 'RH/000':
    case 'RH/005A':
    case 'RH/005B': {
      const isPediatric = code === 'RH/005A';
      return (
        <div className="space-y-2">
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-3 text-xs">
            <span className="font-bold text-red-950 uppercase">
              {isPediatric ? 'Emergency Pediatric Initial Assessment & Triage' : 'Emergency Adult Initial Assessment & Triage (NABH COP.3)'}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase text-slate-600">Triage Level:</span>
              <select
                className="px-2 py-0.5 rounded text-xs font-bold border border-red-300 bg-white text-red-800"
                value={data.triageCategory || ''}
                onChange={e => updateField('triageCategory', e.target.value)}
              >
                <option value="">Select Triage Level...</option>
                <option value="RED">RED - Resuscitation (Immediate P1)</option>
                <option value="YELLOW">YELLOW - Emergent (Within 15m P2)</option>
                <option value="GREEN">GREEN - Non-Urgent (P3)</option>
              </select>
            </div>
          </div>

          {/* Emergency Bedside Vitals Strip */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
            <span className="text-xs font-bold text-slate-800 uppercase">Emergency Bedside Baseline Vitals</span>
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-slate-600">BP (mmHg)</label>
                <input
                  type="text"
                  placeholder="120/80"
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-semibold"
                  value={data.bp || ''}
                  onChange={e => updateField('bp', e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600">Pulse (bpm)</label>
                <input
                  type="text"
                  placeholder="76"
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-semibold"
                  value={data.pulse || ''}
                  onChange={e => updateField('pulse', e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600">Temp (°F)</label>
                <input
                  type="text"
                  placeholder="98.4"
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-semibold"
                  value={data.temp || ''}
                  onChange={e => updateField('temp', e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600">SpO2 (%)</label>
                <input
                  type="text"
                  placeholder="99"
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-semibold"
                  value={data.spo2 || ''}
                  onChange={e => updateField('spo2', e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600">Resp Rate (/min)</label>
                <input
                  type="text"
                  placeholder="18"
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-semibold"
                  value={data.rr || ''}
                  onChange={e => updateField('rr', e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600">GCS (/15)</label>
                <input
                  type="text"
                  placeholder="15/15"
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-semibold"
                  value={data.gcs || ''}
                  onChange={e => updateField('gcs', e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2">
              <label className="block text-xs font-bold text-slate-800 uppercase">Chief Complaints & Onset History</label>
              <textarea
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs min-h-[85px] focus:bg-white"
                placeholder="Patient presented to emergency room with complaints of..."
                value={cleanChiefComplaints(data.chiefComplaints || data.notes || '')}
                onChange={e => updateField('chiefComplaints', e.target.value)}
              />
            </div>
            <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2">
              <label className="block text-xs font-bold text-slate-800 uppercase">Emergency Resuscitation & Treatment Given</label>
              <textarea
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs min-h-[85px] focus:bg-white"
                placeholder="IV Cannula secured, IV Normal Saline started, Inj. TT given, emergency immobilization..."
                value={data.treatmentGiven || data.orders || ''}
                onChange={e => updateField('treatmentGiven', e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Provisional ER Diagnosis</label>
              <input
                type="text"
                placeholder="Provisional Diagnosis"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900"
                value={data.provisionalDiagnosis || (admission?.diagnosis || '')}
                onChange={e => updateField('provisionalDiagnosis', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Disposition / Clinical Outcome</label>
              <select
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-900"
                value={data.disposition || ''}
                onChange={e => updateField('disposition', e.target.value)}
              >
                <option value="">Select Disposition...</option>
                <option value="Admitted to Inpatient Ward">Admitted to Inpatient Ward</option>
                <option value="Shifted to Intensive Care Unit (ICU)">Shifted to Intensive Care Unit (ICU)</option>
                <option value="Direct Shift to Emergency OT">Direct Shift to Emergency OT</option>
                <option value="Stabilized & Discharged with Advice">Stabilized & Discharged with Advice</option>
                <option value="Referred to Tertiary Care Center">Referred to Tertiary Care Center</option>
              </select>
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/030: SERIAL DIAGNOSTIC & LAB RESULTS LOG (NABH IMS.5)
    // -------------------------------------------------------------------------
    case 'RH/030': {
      // 1. Gather all ordered investigations from Doctor Initial Exam (RH/006), Daily Progress (RH/007), and Live DB Orders
      const r6Ordered = Array.isArray(savedFormsMap['RH/006']?.parsedData?.investigations)
        ? savedFormsMap['RH/006'].parsedData.investigations
        : [];
      const r7Ordered = Array.isArray(savedFormsMap['RH/007']?.parsedData?.investigations)
        ? savedFormsMap['RH/007'].parsedData.investigations
        : [];
      const r7DailyOrdered = Object.values(savedFormsMap['RH/007']?.parsedData?.dailyRounds || {})
        .flatMap((r: any) => Array.isArray(r.investigations) ? r.investigations : []);
      const generalOrdered = [
        ...(Array.isArray(savedFormsMap['RH/000']?.parsedData?.investigations) ? savedFormsMap['RH/000'].parsedData.investigations : []),
        ...(Array.isArray(savedFormsMap['RH/005A']?.parsedData?.investigations) ? savedFormsMap['RH/005A'].parsedData.investigations : []),
        ...(Array.isArray(savedFormsMap['RH/005B']?.parsedData?.investigations) ? savedFormsMap['RH/005B'].parsedData.investigations : []),
      ];
      const admissionDbOrders = Array.isArray(admission?.diagnosticOrders)
        ? admission.diagnosticOrders.flatMap((o: any) => (o?.status === 'CANCELLED' ? [] : (Array.isArray(o.items) ? o.items.map((it: any) => ({ ...it, category: o.category || it.category, doctor: o.doctor })) : [])))
        : [];

      const getRawName = (raw: any) => (typeof raw === 'string'
        ? raw
        : (raw?.testName || raw?.name || (raw?.bodyPart && raw.bodyPart !== 'N/A' ? raw.bodyPart : raw?.scanType) || raw?.service?.name || raw?.testMaster?.name || '')
      ).trim();

      const buildNormalizedOrder = (raw: any, fallbackRaw?: any) => {
        const src = raw || fallbackRaw;
        const name = getRawName(src);
        const dept = typeof src === 'object' ? (src.category || src.department || src.type || 'Laboratory') : 'Laboratory';
        const date = src?.createdAt
          ? formatDate(src.createdAt)
          : (src?.date || src?.dateStr || fallbackRaw?.date || fallbackRaw?.dateStr || new Date().toLocaleDateString('en-GB'));
        const hasResult = !!(raw?.result || (raw?.status && raw.status !== 'PENDING') || raw?.attachmentUrl);
        const status = hasResult && raw?.status ? raw.status : (raw?.status || fallbackRaw?.status || 'PENDING');
        const result = raw?.result || fallbackRaw?.result || '';
        const attachmentUrl = raw?.attachmentUrl || fallbackRaw?.attachmentUrl || null;
        const doctorName = src?.doctor
          ? (typeof src.doctor === 'string' ? src.doctor : `Dr. ${src.doctor.firstName || ''} ${src.doctor.lastName || ''}`.trim())
          : (src?.orderedBy || src?.prescribedBy || fallbackRaw?.orderedBy || fallbackRaw?.prescribedBy || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim() : 'Attending Doctor'));

        return {
          id: raw?.id || fallbackRaw?.id,
          testName: name,
          department: dept,
          date,
          normalRange: getStandardReferenceRange(name),
          status,
          result,
          attachmentUrl,
          rawItem: src,
          orderedBy: doctorName
        };
      };

      // Group DB orders (deduplicated by item.id) and form orders (expanded by quantity) per test key
      const dbOrdersByKey = new Map<string, any[]>();
      const seenDbOrderIds = new Set<string>();
      [...(liveAdmissionDiags || []), ...admissionDbOrders].forEach((raw: any) => {
        if (!raw || raw?.status === 'CANCELLED') return;
        if (raw.id) {
          const idStr = String(raw.id);
          if (seenDbOrderIds.has(idStr)) return;
          seenDbOrderIds.add(idStr);
        }
        const name = getRawName(raw);
        if (!name) return;
        const key = normalizeTestKey(name);
        const arr = dbOrdersByKey.get(key) || [];
        arr.push(raw);
        dbOrdersByKey.set(key, arr);
      });

      const formSlotsByKey = new Map<string, any[]>();
      [...r6Ordered, ...r7Ordered, ...r7DailyOrdered, ...generalOrdered].forEach((raw: any) => {
        if (!raw) return;
        const name = getRawName(raw);
        if (!name) return;
        const key = normalizeTestKey(name);
        const qty = typeof raw === 'object' ? Math.max(1, Number(raw.quantity || 1)) : 1;
        const arr = formSlotsByKey.get(key) || [];
        for (let q = 0; q < qty; q++) {
          arr.push(raw);
        }
        formSlotsByKey.set(key, arr);
      });

      // Build occurrence list per test key so 2x / multiple orders produce separate trackable rows
      const masterOccurrencesByKey = new Map<string, any[]>();
      const allOrderedKeys = new Set<string>([...Array.from(formSlotsByKey.keys()), ...Array.from(dbOrdersByKey.keys())]);
      let totalOrderedTestsCount = 0;

      allOrderedKeys.forEach((key) => {
        const dbList = dbOrdersByKey.get(key) || [];
        const formList = formSlotsByKey.get(key) || [];
        const count = Math.max(dbList.length, formList.length);
        const occs: any[] = [];
        for (let i = 0; i < count; i++) {
          occs.push(buildNormalizedOrder(dbList[i], formList[i] || formList[0]));
        }
        if (occs.length > 0) {
          masterOccurrencesByKey.set(key, occs);
          totalOrderedTestsCount += occs.length;
        }
      });

      const currentTests: any[] = Array.isArray(data.tests) ? data.tests : [];

      // Synchronize live Lab Service findings into current local tests by occurrence index
      let hasLiveUpdates = false;
      const seenCurrOccByKey = new Map<string, number>();
      const enrichedCurrentTests = currentTests.map(t => {
        const key = normalizeTestKey(t.testName || t.name || '');
        const occIdx = seenCurrOccByKey.get(key) || 0;
        seenCurrOccByKey.set(key, occIdx + 1);
        const occList = masterOccurrencesByKey.get(key) || [];
        const liveDoc = occList[occIdx] || occList[0];
        if (liveDoc) {
          const needsResult = !t.result && liveDoc.result;
          const needsStatus = (t.status === 'PENDING' || !t.status) && liveDoc.status && liveDoc.status !== 'PENDING';
          const needsAttach = !t.attachmentUrl && liveDoc.attachmentUrl;
          if (needsResult || needsStatus || needsAttach) {
            hasLiveUpdates = true;
            return {
              ...t,
              result: needsResult ? liveDoc.result : t.result,
              status: needsStatus ? liveDoc.status : t.status,
              attachmentUrl: needsAttach ? liveDoc.attachmentUrl : t.attachmentUrl,
              rawItem: liveDoc.rawItem || t.rawItem
            };
          }
        }
        return t;
      });

      // Gather missing doctor order occurrences that are not yet in current tests
      const existingCountByKey = new Map<string, number>();
      enrichedCurrentTests.forEach(t => {
        const key = normalizeTestKey(t.testName || t.name || '');
        if (key) existingCountByKey.set(key, (existingCountByKey.get(key) || 0) + 1);
      });
      const missingFromDoctorOrders: any[] = [];

      masterOccurrencesByKey.forEach((occList, key) => {
        const existingCount = existingCountByKey.get(key) || 0;
        for (let i = existingCount; i < occList.length; i++) {
          const docItem = occList[i];
          missingFromDoctorOrders.push({
            id: docItem.id || `inv-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
            date: docItem.date,
            testName: docItem.testName,
            department: docItem.department,
            result: docItem.result || '',
            normalRange: docItem.normalRange,
            status: docItem.status || 'PENDING',
            attachmentUrl: docItem.attachmentUrl || null,
            rawItem: docItem.rawItem,
            orderedBy: docItem.orderedBy,
            isAutoSynced: true
          });
        }
      });

      // Active display tests list
      const tests = missingFromDoctorOrders.length > 0 ? [...enrichedCurrentTests, ...missingFromDoctorOrders] : enrichedCurrentTests;

      // Effect to keep data.tests synced in state if missing items were merged or live lab results arrived
      React.useEffect(() => {
        if (missingFromDoctorOrders.length > 0 || hasLiveUpdates) {
          updateField('tests', tests);
        }
      }, [missingFromDoctorOrders.length, hasLiveUpdates]);

      const handleUpdateTest = (idx: number, field: string, val: any) => {
        const next = [...tests];
        next[idx] = { ...next[idx], [field]: val };
        updateField('tests', next);
      };

      const handleAddTest = () => {
        const newRow = {
          id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          date: new Date().toLocaleDateString('en-GB'),
          testName: '',
          department: 'Laboratory',
          result: '',
          normalRange: '',
          status: 'PENDING'
        };
        updateField('tests', [...tests, newRow]);
      };

      const handleRemoveTest = (idx: number) => {
        const next = tests.filter((_, i) => i !== idx);
        updateField('tests', next);
      };

      const handleSyncFromDoctorOrders = () => {
        const reMerged = [...tests];
        const rowIndicesByKey = new Map<string, number[]>();
        reMerged.forEach((t, idx) => {
          const k = normalizeTestKey(t.testName || t.name || '');
          if (k) {
            const arr = rowIndicesByKey.get(k) || [];
            arr.push(idx);
            rowIndicesByKey.set(k, arr);
          }
        });
        let addedCount = 0;
        let updatedCount = 0;

        masterOccurrencesByKey.forEach((occList, key) => {
          const existingIndices = rowIndicesByKey.get(key) || [];
          occList.forEach((docItem, occIdx) => {
            if (occIdx >= existingIndices.length) {
              addedCount++;
              reMerged.push({
                id: docItem.id || `inv-sync-${Date.now()}-${occIdx}-${Math.random().toString(36).slice(2, 6)}`,
                date: docItem.date,
                testName: docItem.testName,
                department: docItem.department,
                result: docItem.result || '',
                normalRange: docItem.normalRange,
                status: docItem.status || 'PENDING',
                attachmentUrl: docItem.attachmentUrl || null,
                rawItem: docItem.rawItem,
                orderedBy: docItem.orderedBy,
                isAutoSynced: true
              });
            } else {
              const existingIdx = existingIndices[occIdx];
              const current = reMerged[existingIdx];
              if ((!current.result && docItem.result) || (current.status === 'PENDING' && docItem.status !== 'PENDING') || (!current.attachmentUrl && docItem.attachmentUrl)) {
                reMerged[existingIdx] = {
                  ...current,
                  result: docItem.result || current.result,
                  status: docItem.status !== 'PENDING' ? docItem.status : current.status,
                  attachmentUrl: docItem.attachmentUrl || current.attachmentUrl,
                  rawItem: docItem.rawItem || current.rawItem
                };
                updatedCount++;
              }
            }
          });
        });

        updateField('tests', reMerged);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('standard-forms-updated'));
        }

        if (addedCount > 0 || updatedCount > 0) {
          toast.success(`✓ Synced: ${addedCount} new tests, ${updatedCount} lab results updated from Laboratory Service!`);
        } else {
          toast.info(`All ${totalOrderedTestsCount} investigations are up to date with Laboratory Service.`);
        }
      };

      const handlePrintDiagnosticReport = (item: any) => {
        const parsed = parseDiagnosticResult(item.result);
        const printWin = window.open('', '_blank', 'width=850,height=900');
        if (!printWin) {
          toast.error('Please allow popups to print report');
          return;
        }
        const testName = item.testName || item.name || (item.bodyPart !== 'N/A' ? item.bodyPart : item.scanType);
        const patientName = admission?.patient ? `${admission.patient.firstName || ''} ${admission.patient.lastName || ''}`.trim() : 'Inpatient';
        const age = admission?.patient?.age || '';
        const gender = admission?.patient?.gender || '';
        const uhid = admission?.patient?.patientId || '';
        const ipNo = admission?.admissionNumber || admission?.id?.slice(0, 8) || '';
        const roomBed = admission?.room ? `${admission.room.roomNumber} (Bed ${admission.bedNumber || '1'})` : 'Inpatient Ward';
        const dateStr = item.date || (item.updatedAt ? new Date(item.updatedAt).toLocaleDateString('en-GB') : new Date().toLocaleDateString('en-GB'));

        let paramsHtml = '';
        const paramsList = parsed?.parameters || (parsed ? Object.entries(parsed)
          .filter(([k, v]) => !['findings', 'impression', 'summary', 'attachmentUrl', 'completedDate', 'scanType', 'testName', 'patientName', 'bodyPart', 'text'].includes(k) && typeof v !== 'object')
          .map(([k, v]) => ({ name: k, value: String(v), unit: '', range: 'Normal Limits', status: 'NORMAL' })) : []);

        if (paramsList.length > 0) {
          paramsHtml = `
          <table style="width:100%; border-collapse:collapse; margin-top:15px; font-size:12px;">
            <thead>
              <tr style="background:#f1f5f9; border-bottom:2px solid #cbd5e1; text-align:left;">
                <th style="padding:8px;">Investigation Parameter</th>
                <th style="padding:8px;">Observed Value</th>
                <th style="padding:8px;">Reference Range</th>
                <th style="padding:8px;">Unit</th>
                <th style="padding:8px; text-align:center;">Status</th>
              </tr>
            </thead>
            <tbody>
              ${paramsList.map((p: any) => `
                <tr style="border-bottom:1px solid #e2e8f0;">
                  <td style="padding:8px; font-weight:600;">${p.name || ''}</td>
                  <td style="padding:8px; font-weight:bold; color:${p.status === 'HIGH' || p.status === 'LOW' ? '#b91c1c' : '#0f172a'}">${p.value || ''}</td>
                  <td style="padding:8px; color:#64748b;">${p.range || p.normalRange || '—'}</td>
                  <td style="padding:8px; color:#64748b;">${p.unit || '—'}</td>
                  <td style="padding:8px; text-align:center;">
                    <span style="display:inline-block; padding:2px 8px; border-radius:12px; font-size:10px; font-weight:bold; background:${p.status === 'HIGH' ? '#fee2e2; color:#991b1b;' : p.status === 'LOW' ? '#dbeafe; color:#1e40af;' : '#dcfce7; color:#166534;'}">
                      ${p.status || 'NORMAL'}
                    </span>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>`;
        }

        printWin.document.write(`
          <!DOCTYPE html>
          <html>
          <head>
            <title>Diagnostic Report - ${testName}</title>
            <style>
              body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 25px; color: #1e293b; }
              .header { border-bottom: 2px solid #0f766e; padding-bottom: 12px; margin-bottom: 20px; }
              .header h1 { margin: 0; color: #0f766e; font-size: 20px; }
              .patient-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 12px; background: #f8fafc; padding: 12px; border-radius: 6px; margin-bottom: 15px; border: 1px solid #e2e8f0; }
              .sec-title { font-size: 13px; font-weight: bold; color: #0f766e; margin-top: 15px; margin-bottom: 5px; text-transform: uppercase; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
              .content-box { font-size: 12px; line-height: 1.6; white-space: pre-wrap; background: #fff; padding: 10px; border: 1px solid #e2e8f0; border-radius: 6px; }
            </style>
          </head>
          <body>
            <div class="header">
              <h1>Inpatient Laboratory & Diagnostic Investigation Report</h1>
              <div style="font-size:12px; color:#64748b; margin-top:4px;">Official Hospital Electronic Medical Record (NABH IMS.5)</div>
            </div>
            <div class="patient-grid">
              <div><strong>Patient:</strong> ${patientName}</div>
              <div><strong>UHID:</strong> ${uhid || '—'}</div>
              <div><strong>IP Admission No:</strong> ${ipNo || '—'}</div>
              <div><strong>Room / Bed:</strong> ${roomBed}</div>
              <div><strong>Age / Gender:</strong> ${age ? `${age} Y` : ''} ${gender || '—'}</div>
              <div><strong>Report Date:</strong> ${dateStr}</div>
              <div><strong>Investigation:</strong> ${testName}</div>
              <div><strong>Department:</strong> ${item.department || item.category || 'Diagnostic'}</div>
            </div>
            ${paramsHtml}
            ${(parsed?.impression || parsed?.summary) ? `
              <div class="sec-title">Clinical Impression & Summary</div>
              <div class="content-box" style="background:#f0fdf4; border-color:#bbf7d0; color:#14532d;">${parsed.impression || parsed.summary}</div>
            ` : ''}
            ${(parsed?.findings || parsed?.notes || parsed?.text || (typeof item.result === 'string' && !parsed?.parameters && item.result)) ? `
              <div class="sec-title">Technician Findings / Remarks</div>
              <div class="content-box">${parsed?.findings || parsed?.notes || parsed?.text || item.result}</div>
            ` : ''}
            <div style="margin-top: 40px; text-align: right; font-size: 11px; color: #64748b;">
              Report Verified by Authorized Clinical Lab Technologist / Radiologist
            </div>
            <script>
              window.onload = function() { window.print(); };
            </script>
          </body>
          </html>
        `);
        printWin.document.close();
      };

      const verifiedCount = tests.filter(t => t.status === 'VERIFIED' || t.status === 'COMPLETED').length;
      const pendingCount = tests.length - verifiedCount;

      return (
        <div className="bg-white border border-slate-300 rounded-lg p-3 shadow-xs relative">
          <div className="flex items-center justify-end absolute top-2.5 right-3 z-10">
            <button
              type="button"
              onClick={handleSyncFromDoctorOrders}
              className="flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-teal-50 text-teal-800 border border-teal-300 rounded text-xs font-bold transition cursor-pointer shadow-2xs"
              title="Re-sync tests and latest lab results from Laboratory Service"
            >
              <RefreshCw size={11} className="text-teal-600" />
              <span>Sync Lab Results</span>
            </button>
          </div>
          {(() => {
            const dbOrders = Array.isArray(admission?.diagnosticOrders) ? admission.diagnosticOrders : [];
            const dbItemNames = new Set(
              dbOrders.flatMap((o: any) =>
                (o.items || []).map((it: any) =>
                  String((it.bodyPart && it.bodyPart !== 'N/A' ? it.bodyPart : it.scanType) || '').toLowerCase().trim()
                )
              ).filter(Boolean)
            );
            const extraFormTests = tests.filter((t: any) => {
              const k = String(t.testName || t.name || '').toLowerCase().trim();
              return k && !dbItemNames.has(k);
            });
            const combinedOrders = [
              ...dbOrders,
              ...(extraFormTests.length > 0
                ? [
                    {
                      id: 'ip_form_orders',
                      orderDate: new Date().toISOString(),
                      items: extraFormTests.map((t: any, idx: number) => ({
                        id: t.id || `item_${idx}`,
                        bodyPart: t.testName || t.name || 'Lab Test',
                        scanType: t.department || t.category || 'Laboratory',
                        status: t.status === 'VERIFIED' ? 'COMPLETED' : (t.status || 'PENDING'),
                        result: t.result || null,
                        attachmentUrl: t.attachmentUrl || null,
                        updatedAt: t.updatedAt || new Date().toISOString()
                      }))
                    }
                  ]
                : [])
            ];

            return (
              <DiagnosticResultsSummary
                diagnosticOrders={combinedOrders}
                patient={admission?.patient}
              />
            );
          })()}
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/020: IMMEDIATE PRE-OPERATIVE RE-EVALUATION
    // -------------------------------------------------------------------------
    case 'RH/023': {
      return (
        <div className="space-y-2">
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-950 font-bold uppercase">
            Official Surgeon Operative Record & Procedure Note (NABH COP.15)
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Operation / Procedure Performed *</label>
              <input
                type="text"
                placeholder="e.g. Laparoscopic Appendectomy"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900"
                value={data.operationName || (admission?.diagnosis ? `SURGERY FOR ${admission.diagnosis.toUpperCase()}` : '')}
                onChange={e => updateField('operationName', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Operating Surgeon *</label>
              <select
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold cursor-pointer"
                value={data.surgeonName || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim() : '')}
                onChange={e => updateField('surgeonName', e.target.value)}
              >
                <option value="">Select Operating Surgeon...</option>
                {admission?.doctor && (
                  <option value={`Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim()}>
                    ★ Dr. {admission.doctor.firstName} {admission.doctor.lastName || ''} (Admitting Doctor)
                  </option>
                )}
                {doctors.map(d => {
                  const dName = `Dr. ${d.firstName} ${d.lastName || ''}`.trim();
                  return (
                    <option key={d.id} value={dName}>
                      {dName} {d.specialization ? `(${d.specialization})` : ''}
                    </option>
                  );
                })}
                <option value="Dr. Duty Surgeon">Dr. Duty Surgeon</option>
                {data.surgeonName && !doctors.some(d => `Dr. ${d.firstName} ${d.lastName || ''}`.trim() === data.surgeonName) && data.surgeonName !== `Dr. ${admission?.doctor?.firstName} ${admission?.doctor?.lastName || ''}`.trim() && (
                  <option value={data.surgeonName}>{data.surgeonName}</option>
                )}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Anaesthesiologist Name</label>
              <select
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold cursor-pointer"
                value={data.anaesthetistName || ''}
                onChange={e => updateField('anaesthetistName', e.target.value)}
              >
                <option value="">Select Anaesthesiologist...</option>
                {doctors.map(d => {
                  const dName = `Dr. ${d.firstName} ${d.lastName || ''}`.trim();
                  return (
                    <option key={d.id} value={dName}>
                      {dName} {d.specialization ? `(${d.specialization})` : ''}
                    </option>
                  );
                })}
                <option value="Dr. Duty Anaesthesiologist">Dr. Duty Anaesthesiologist</option>
                <option value="Dr. On-Call Anaesthetist">Dr. On-Call Anaesthetist</option>
                {data.anaesthetistName && !doctors.some(d => `Dr. ${d.firstName} ${d.lastName || ''}`.trim() === data.anaesthetistName) && (
                  <option value={data.anaesthetistName}>{data.anaesthetistName}</option>
                )}
              </select>
            </div>
          </div>

            <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2">
            <label className="block text-xs font-bold text-slate-800 uppercase">Operative Findings & Pathology</label>
            <textarea
              className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs min-h-[70px] focus:bg-white"
              placeholder="e.g. Inflamed, turgid appendix measuring 7cm with fibrinous exudate. No perforation. Minimal pelvic serous fluid..."
              value={data.operativeFindings || ''}
              onChange={e => updateField('operativeFindings', e.target.value)}
            />
          </div>

          <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2">
            <label className="block text-xs font-bold text-slate-800 uppercase">Surgical Procedure Steps & Technique</label>
            <textarea
              className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs min-h-[90px] focus:bg-white"
              placeholder="Under GA/Spinal, painting and draping done. Incision placed. Hemostasis achieved. Mesoappendix cauterized. Base ligated. Specimen retrieved. Sponge/mop counts correct. Skin closed with subcuticular sutures."
              value={data.procedureSteps || ''}
              onChange={e => updateField('procedureSteps', e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <div className="flex items-center justify-between mb-0.5">
                <label className="block text-[10px] font-bold text-slate-600">Estimated Blood Loss (ml)</label>
                {data.bloodLoss && isNaN(Number(String(data.bloodLoss).replace(/ml/gi, '').trim())) && (
                  <span className="text-[9px] text-red-600 font-bold">Numeric required</span>
                )}
              </div>
              <input
                type="text"
                placeholder="e.g. 50"
                className={`w-full px-2 py-1 bg-white border rounded text-xs font-semibold ${
                  data.bloodLoss && isNaN(Number(String(data.bloodLoss).replace(/ml/gi, '').trim()))
                    ? 'border-red-500 bg-red-50 text-red-900 ring-1 ring-red-400'
                    : 'border-slate-300 focus:border-teal-600'
                }`}
                value={data.bloodLoss || ''}
                onChange={e => updateField('bloodLoss', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Specimen Sent for Biopsy</label>
              <select
                className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-semibold"
                value={data.specimenSent || ''}
                onChange={e => updateField('specimenSent', e.target.value)}
              >
                <option value="">Select Biopsy Status...</option>
                <option value="YES - Histopathology">YES - Histopathology</option>
                <option value="NO - Not Applicable">NO - Not Applicable</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Sponge & Needle Count</label>
              <select
                className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-bold text-emerald-800"
                value={data.countsCorrect || ''}
                onChange={e => updateField('countsCorrect', e.target.value)}
              >
                <option value="">Select Count Verification...</option>
                <option value="CORRECT (100% Verified)">CORRECT (100% Verified)</option>
                <option value="INCORRECT - X-Ray Done">INCORRECT - X-Ray Done</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Drain In Situ</label>
              <input
                type="text"
                placeholder="No drain / Corrugated"
                className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs"
                value={data.drainInSitu || ''}
                onChange={e => updateField('drainInSitu', e.target.value)}
              />
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/024: RECOVERY ROOM RECORD (PACU)
    // -------------------------------------------------------------------------
    case 'RH/024': {
      return (
        <div className="space-y-2">
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-950 font-bold uppercase">
            Post-Anaesthesia Care Unit (PACU) Recovery Room Record (NABH COP.16)
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">PACU Arrival Time</label>
              <input
                type="text"
                placeholder="HH:MM AM/PM"
                className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold"
                value={data.pacuArrivalTime || ''}
                onChange={e => updateField('pacuArrivalTime', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Oxygen Therapy</label>
              <input
                type="text"
                placeholder="e.g. O2 via Mask 4 L/min"
                className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs"
                value={data.pacuO2 || ''}
                onChange={e => updateField('pacuO2', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Pain Score (0 - 10)</label>
              <input
                type="text"
                placeholder="2 / 10 (Mild)"
                className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-teal-800"
                value={data.pacuPainScore || ''}
                onChange={e => updateField('pacuPainScore', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Discharge Aldrete Score (/10)</label>
              <input
                type="text"
                placeholder="10 / 10"
                className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-emerald-800"
                value={data.pacuAldrete || ''}
                onChange={e => updateField('pacuAldrete', e.target.value)}
              />
            </div>
          </div>

          <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2">
            <label className="block text-xs font-bold text-slate-800 uppercase">Immediate Post-Op Orders & Analgesia</label>
            <textarea
              className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs min-h-[75px]"
              value={data.pacuOrders || ''}
              onChange={e => updateField('pacuOrders', e.target.value)}
            />
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // HEMODIALYSIS_FLOW: HEMODIALYSIS RECORD & FLOW SHEET
    // -------------------------------------------------------------------------
    case 'HEMODIALYSIS_FLOW': {
      return (
        <div className="space-y-2">
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-950 font-bold uppercase">
            Inpatient Hemodialysis Flow Sheet & Ultrafiltration Tracking
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Vascular Access</label>
              <select
                className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold"
                value={data.hd_access || ''}
                onChange={e => updateField('hd_access', e.target.value)}
              >
                <option value="">Select Vascular Access...</option>
                <option value="AV Fistula">AV Fistula</option>
                <option value="Permcath (Jugular)">Permcath (Internal Jugular)</option>
                <option value="Femoral Catheter">Femoral Catheter</option>
                <option value="AV Graft">AV Graft</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Pre-HD Weight (kg)</label>
              <input
                type="text"
                placeholder="62.5 kg"
                className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold"
                value={data.hd_preWeight || ''}
                onChange={e => updateField('hd_preWeight', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Post-HD Weight (kg)</label>
              <input
                type="text"
                placeholder="60.5 kg"
                className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold"
                value={data.hd_postWeight || ''}
                onChange={e => updateField('hd_postWeight', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">UF Target (L)</label>
              <input
                type="text"
                placeholder="2.0 L"
                className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-teal-800"
                value={data.hd_ufTarget || ''}
                onChange={e => updateField('hd_ufTarget', e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Blood Flow Rate (Qb ml/min)</label>
              <input
                type="text"
                placeholder="250 ml/min"
                className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs"
                value={data.hd_qb || ''}
                onChange={e => updateField('hd_qb', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Dialysate Flow (Qd ml/min)</label>
              <input
                type="text"
                placeholder="500 ml/min"
                className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs"
                value={data.hd_qd || ''}
                onChange={e => updateField('hd_qd', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Heparin Loading / Maintenance</label>
              <input
                type="text"
                placeholder="2500 U bolus, 1000 U/hr"
                className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs"
                value={data.hd_heparin || ''}
                onChange={e => updateField('hd_heparin', e.target.value)}
              />
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/001: NEW BORN CASE SHEET
    // -------------------------------------------------------------------------
    case 'RH/001': {
      return (
        <div className="space-y-2">
          <div className="p-3 bg-pink-50 border border-pink-200 rounded-lg text-xs text-pink-950 font-bold uppercase">
            Newborn Inpatient Case Sheet & Delivery Details (NABH COP.17)
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {/* Date of Birth & Time of Birth (Calendar & Clock) */}
            <div className="col-span-2 grid grid-cols-2 gap-2">
              <div>
                <div className="flex items-center justify-between mb-0.5">
                  <label className="block text-[10px] font-bold text-slate-700 flex items-center gap-1">
                    <Calendar size={11} className="text-pink-600" />
                    <span>Date of Birth *</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const now = new Date();
                      const pad = (n: number) => String(n).padStart(2, '0');
                      const todayIso = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
                      updateField('birthDate', todayIso);
                      const t = data.birthTime || `${pad(now.getHours())}:${pad(now.getMinutes())}`;
                      updateField('birthDateTime', `${todayIso}T${t}`);
                    }}
                    className="text-[9px] font-bold text-teal-700 hover:underline cursor-pointer"
                  >
                    Today
                  </button>
                </div>
                <input
                  type="date"
                  className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 cursor-pointer focus:outline-none focus:ring-1 focus:ring-teal-600"
                  value={data.birthDate || (data.birthDateTime ? data.birthDateTime.split('T')[0] : '')}
                  onChange={e => {
                    const val = e.target.value;
                    updateField('birthDate', val);
                    const t = data.birthTime || (data.birthDateTime ? data.birthDateTime.split('T')[1] : '00:00');
                    updateField('birthDateTime', val ? `${val}T${t}` : '');
                  }}
                  onClick={e => {
                    try { (e.target as any).showPicker?.(); } catch (_) {}
                  }}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-0.5">
                  <label className="block text-[10px] font-bold text-slate-700 flex items-center gap-1">
                    <Clock size={11} className="text-pink-600" />
                    <span>Time of Birth *</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const now = new Date();
                      const pad = (n: number) => String(n).padStart(2, '0');
                      const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
                      updateField('birthTime', timeStr);
                      const d = data.birthDate || (data.birthDateTime ? data.birthDateTime.split('T')[0] : `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`);
                      updateField('birthDateTime', `${d}T${timeStr}`);
                    }}
                    className="text-[9px] font-bold text-teal-700 hover:underline cursor-pointer"
                  >
                    Now
                  </button>
                </div>
                <input
                  type="time"
                  className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 cursor-pointer focus:outline-none focus:ring-1 focus:ring-teal-600"
                  value={data.birthTime || (data.birthDateTime && data.birthDateTime.includes('T') ? (data.birthDateTime.split('T')[1] || '').substring(0, 5) : '')}
                  onChange={e => {
                    const val = e.target.value;
                    updateField('birthTime', val);
                    const d = data.birthDate || (data.birthDateTime ? data.birthDateTime.split('T')[0] : '');
                    if (d) updateField('birthDateTime', `${d}T${val}`);
                  }}
                  onClick={e => {
                    try { (e.target as any).showPicker?.(); } catch (_) {}
                  }}
                />
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Baby Gender *</label>
              <select
                className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold"
                value={data.babyGender || ''}
                onChange={e => updateField('babyGender', e.target.value)}
              >
                <option value="">-- Select Gender --</option>
                <option value="Female">Female</option>
                <option value="Male">Male</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Birth Weight (kg) *</label>
              <input
                type="text"
                placeholder="e.g. 2.95 kg"
                className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-pink-800"
                value={data.birthWeight || ''}
                onChange={e => updateField('birthWeight', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Delivery Mode</label>
              <select
                className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold"
                value={data.deliveryType || ''}
                onChange={e => updateField('deliveryType', e.target.value)}
              >
                <option value="">-- Select Delivery Mode --</option>
                <option value="Normal Vaginal Delivery (NVD)">Normal Vaginal Delivery (NVD)</option>
                <option value="Lower Segment Cesarean Section (LSCS)">Lower Segment Cesarean Section (LSCS)</option>
                <option value="Instrumental / Vacuum Delivery">Instrumental / Vacuum Delivery</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Apgar 1 Minute (/10)</label>
              <input
                type="text"
                placeholder="8 / 10"
                className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-bold text-emerald-800 text-center"
                value={data.apgar1m || ''}
                onChange={e => updateField('apgar1m', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Apgar 5 Minutes (/10)</label>
              <input
                type="text"
                placeholder="9 / 10"
                className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-bold text-emerald-800 text-center"
                value={data.apgar5m || ''}
                onChange={e => updateField('apgar5m', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Cry</label>
              <select
                className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-semibold"
                value={data.babyCry || ''}
                onChange={e => updateField('babyCry', e.target.value)}
              >
                <option value="">-- Select Cry Status --</option>
                <option value="Immediate & Vigorous">Immediate & Vigorous</option>
                <option value="Delayed / Weak">Delayed / Weak</option>
                <option value="No Cry / Resuscitated">No Cry / Resuscitated</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Vitamin K 1mg IM</label>
              <select
                className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-semibold text-emerald-800"
                value={data.vitK || ''}
                onChange={e => updateField('vitK', e.target.value)}
              >
                <option value="">-- Select Vitamin K Status --</option>
                <option value="Given Stat">Given Stat</option>
                <option value="Pending">Pending</option>
              </select>
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/033: ANTENATAL RECORD
    // -------------------------------------------------------------------------
    case 'RH/033': {
      return (
        <div className="space-y-2">
          <div className="p-3 bg-pink-50 border border-pink-200 rounded-lg text-xs text-pink-950 font-bold uppercase">
            Maternity & Antenatal Clinical Dossier
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Obstetric Score (G_ P_ L_ A_)</label>
              <input
                type="text"
                placeholder="G1 P0 L0 A0"
                className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-pink-900"
                value={data.obstetricScore || ''}
                onChange={e => updateField('obstetricScore', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Last Menstrual Period (LMP)</label>
              <input
                type="date"
                className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs"
                value={data.lmp || ''}
                onChange={e => updateField('lmp', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Expected Date of Delivery (EDD)</label>
              <input
                type="date"
                className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-teal-800"
                value={data.edd || ''}
                onChange={e => updateField('edd', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Gestational Age</label>
              <input
                type="text"
                placeholder="e.g. 38 Weeks + 4 Days"
                className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold"
                value={data.gestationalAge || ''}
                onChange={e => updateField('gestationalAge', e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Fundal Height (Weeks)</label>
              <input
                type="text"
                placeholder="38 Weeks / Term"
                className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-semibold"
                value={data.fundalHeight || ''}
                onChange={e => updateField('fundalHeight', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Fetal Heart Rate (FHR bpm)</label>
              <input
                type="text"
                placeholder="140 bpm Regular"
                className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-bold text-pink-800"
                value={data.fhr || ''}
                onChange={e => updateField('fhr', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Fetal Presentation</label>
              <select
                className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-semibold"
                value={data.presentation || ''}
                onChange={e => updateField('presentation', e.target.value)}
              >
                <option value="">-- Select Presentation --</option>
                <option value="Cephalic (Vertex)">Cephalic (Vertex)</option>
                <option value="Breech">Breech</option>
                <option value="Transverse Lie">Transverse Lie</option>
              </select>
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/035: IMMUNIZATION RECORD & SCHEDULE (IAP CHILDHOOD VACCINATION)
    // -------------------------------------------------------------------------
    case 'RH/035': {
      const defaultSchedule = [
        { age: 'Birth', vaccine: 'BCG, OPV 0 Dose, Hep-B 1', due: 'At Birth', given: '', batch: '' },
        { age: '6 Weeks', vaccine: 'DTwP 1, Hib 1, IPV 1, PCV 1, Rota 1, Hep-B 2', due: '+6 Wks', given: '', batch: '' },
        { age: '10 Weeks', vaccine: 'DTwP 2, Hib 2, IPV 2, PCV 2, Rota 2', due: '+10 Wks', given: '', batch: '' },
        { age: '14 Weeks', vaccine: 'DTwP 3, Hib 3, IPV 3, PCV 3, Rota 3', due: '+14 Wks', given: '', batch: '' },
        { age: '6 Months', vaccine: 'OPV 1, Hep-B 3', due: '+6 Mos', given: '', batch: '' },
        { age: '9 Months', vaccine: 'OPV 2, MMR 1', due: '+9 Mos', given: '', batch: '' },
        { age: '12 Months', vaccine: 'Hepatitis A 1, Typhoid Conjugate', due: '+12 Mos', given: '', batch: '' },
        { age: '15 Months', vaccine: 'MMR 2, Varicella 1, PCV Booster', due: '+15 Mos', given: '', batch: '' },
        { age: '18 Months', vaccine: 'DTwP B1 / DTaP B1, Hib B1, IPV B1', due: '+18 Mos', given: '', batch: '' },
        { age: '4 - 6 Years', vaccine: 'DTwP B2 / DTaP B2, OPV 3, MMR 3, Varicella 2', due: '5 Yrs', given: '', batch: '' },
        { age: '10 - 12 Yrs', vaccine: 'Tdap / Td, HPV 1, HPV 2', due: '10 Yrs', given: '', batch: '' }
      ];
      const vaccines: any[] = Array.isArray(data.vaccines) && data.vaccines.length > 0 ? data.vaccines : defaultSchedule;

      const handleUpdateVaccine = (idx: number, field: string, val: any) => {
        const next = [...vaccines];
        next[idx] = { ...next[idx], [field]: val };
        updateField('vaccines', next);
      };



      const handleMarkToday = (idx: number) => {
        const now = new Date();
        const pad = (n: number) => String(n).padStart(2, '0');
        const todayIso = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
        const next = [...vaccines];
        next[idx] = { ...next[idx], given: todayIso };
        updateField('vaccines', next);
      };



      return (
        <div className="space-y-2">
          <div className="p-3 bg-pink-50 border border-pink-200 rounded-lg flex items-center justify-between gap-3 text-xs">
            <span className="font-bold text-pink-950 uppercase">
              Indian Academy of Pediatrics (IAP) Childhood Immunization Schedule
            </span>
            <span className="text-[11px] text-pink-800 font-semibold">
              Birth through 12 Years Life-Course Vaccines
            </span>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto shadow-2xs">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#f8fafc] border-b border-slate-300 text-[#b45309] text-[11px] uppercase font-bold sticky top-0 z-10 shadow-2xs divide-x divide-slate-200 select-none">
                <tr>
                  <th className="p-2 w-28">Age</th>
                  <th className="p-2 min-w-[260px]">Vaccine Name</th>
                  <th className="p-2 w-24">Due Schedule</th>
                  <th className="p-2 w-36">Given On (Date)</th>
                  <th className="p-2 min-w-[160px]">Batch & Expiry</th>
                  <th className="p-2 text-center w-20">Quick Fill</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {vaccines.map((v, idx) => (
                  <tr
                    key={idx}
                    className={`divide-x divide-slate-200 transition-colors ${
                      idx % 2 === 0 ? 'bg-[#eef8f1] hover:bg-[#e4f4e8]' : 'bg-white hover:bg-slate-50'
                    }`}
                  >
                    <td className="p-2 font-bold text-slate-900">{v.age}</td>
                    <td className="p-2 font-semibold text-teal-900">{v.vaccine}</td>
                    <td className="p-2 text-slate-500 font-mono text-[11px]">{v.due}</td>
                    <td className="p-1.5">
                      <div className="relative flex items-center">
                        <input
                          type="date"
                          className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600 cursor-pointer"
                          value={v.given || ''}
                          onChange={e => handleUpdateVaccine(idx, 'given', e.target.value)}
                          onClick={e => {
                            try { (e.target as any).showPicker?.(); } catch (_) {}
                          }}
                        />
                      </div>
                    </td>
                    <td className="p-1.5">
                      <input
                        type="text"
                        placeholder="Batch No. & Exp"
                        className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-teal-600"
                        value={v.batch || ''}
                        onChange={e => handleUpdateVaccine(idx, 'batch', e.target.value)}
                      />
                    </td>
                    <td className="p-1.5 text-center">
                      <button
                        type="button"
                        onClick={() => handleMarkToday(idx)}
                        className="px-2 py-0.5 bg-slate-100 hover:bg-teal-50 hover:text-teal-700 border border-slate-300 rounded text-[10px] font-bold text-slate-700 transition cursor-pointer"
                        title="Mark administered today"
                      >
                        ✓ Today
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2">
              <label className="block text-xs font-bold text-slate-800 uppercase">Adverse Events Following Immunization (AEFI) Notes</label>
              <textarea
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs min-h-[70px] focus:bg-white"
                placeholder="No adverse reactions or post-vaccine fever reported. Cold chain maintained for all vials..."
                value={data.aefiNotes || ''}
                onChange={e => updateField('aefiNotes', e.target.value)}
              />
            </div>
            <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2">
              <label className="block text-xs font-bold text-slate-800 uppercase">Pediatrician / Medical Officer Instructions</label>
              <textarea
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs min-h-[70px] focus:bg-white"
                placeholder="Next immunization due at 6 weeks for DTwP, IPV, PCV and Rotavirus..."
                value={data.orders || ''}
                onChange={e => updateField('orders', e.target.value)}
              />
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/022: ANAESTHETIC RECORD SHEET
    // -------------------------------------------------------------------------
    case 'RH/022': {
      return (
        <div className="space-y-2">
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-950 font-bold uppercase">
            Intraoperative Anaesthesia Timeline & Drug Record (NABH COP.13)
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Anaesthesia Start Time</label>
              <input
                type="text"
                placeholder="HH:MM AM/PM"
                className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold"
                value={data.anesthStartTime || ''}
                onChange={e => updateField('anesthStartTime', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Surgery Start Time</label>
              <input
                type="text"
                placeholder="HH:MM AM/PM"
                className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold"
                value={data.surgStartTime || ''}
                onChange={e => updateField('surgStartTime', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Surgery End Time</label>
              <input
                type="text"
                placeholder="HH:MM AM/PM"
                className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold"
                value={data.surgEndTime || ''}
                onChange={e => updateField('surgEndTime', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Anaesthesia End Time</label>
              <input
                type="text"
                placeholder="HH:MM AM/PM"
                className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold"
                value={data.anesthEndTime || ''}
                onChange={e => updateField('anesthEndTime', e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2">
              <label className="block text-xs font-bold text-slate-800 uppercase">Induction, Airway & Maintenance</label>
              <textarea
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs min-h-[80px]"
                placeholder="Induction: Inj. Propofol 120mg, Fentanyl 100mcg, Atracurium 30mg. Intubation: 7.5mm cuffed ETT secured at 21cm mark. Bilateral air entry equal. Maintenance: O2 + Air + Sevoflurane."
                value={data.inductionNotes || ''}
                onChange={e => updateField('inductionNotes', e.target.value)}
              />
            </div>
            <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2">
              <label className="block text-xs font-bold text-slate-800 uppercase">Reversal, Extubation & Recovery</label>
              <textarea
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs min-h-[80px]"
                placeholder="Reversed with Inj. Neostigmine 2.5mg + Glycopyrrolate 0.5mg IV. Spontaneous respiration restored. Extubated smoothly on table awake. Shifted to PACU on O2 mask."
                value={data.reversalNotes || ''}
                onChange={e => updateField('reversalNotes', e.target.value)}
              />
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/025: POST OPERATIVE CHECKLIST
    // -------------------------------------------------------------------------
    case 'RH/025': {
      const postOpChecks = [
        { key: 'postOp_conscious', label: '1. Patient conscious, oriented, and responsive on arrival in ward' },
        { key: 'postOp_airwayO2', label: '2. Airway patent, respiration regular, SpO2 > 95% on room air / O2' },
        { key: 'postOp_ivLine', label: '3. IV cannula patent, site clean without phlebitis, fluids running as charted' },
        { key: 'postOp_dressingClean', label: '4. Surgical dressing intact, dry, and clean without active soakage' },
        { key: 'postOp_drainChecked', label: '5. Surgical drain (if present) patent, clamped/negative suction, non-hemorrhagic' },
        { key: 'postOp_catheterChecked', label: '6. Foley catheter patent, draining clear urine into drainage bag' },
        { key: 'postOp_analgesiaGiven', label: '7. Post-operative analgesia administered per surgeon / anaesthetist chart' },
        { key: 'postOp_attendersExplained', label: '8. Post-op position, NPO duration, and emergency red flags explained to attenders' }
      ];

      return (
        <div className="space-y-2">
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-950 font-bold uppercase">
            Ward Receiving Post-Operative Safety Checklist (PACU to Ward Handover)
          </div>

          <div className="p-4 bg-white border border-slate-200 rounded-lg space-y-2">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <span className="text-xs font-bold text-slate-800 uppercase">Post-Op Ward Handover Protocol</span>
              <button
                type="button"
                onClick={() => selectAllInGroup(postOpChecks.map(x => x.key), true)}
                className="text-[11px] font-bold text-rose-700 hover:text-rose-900 cursor-pointer"
              >
                ✓ Check All Verified
              </button>
            </div>
            <div className="space-y-2 pt-1">
              {postOpChecks.map(item => (
                <label key={item.key} className="flex items-center gap-2.5 p-2 rounded hover:bg-slate-50 cursor-pointer text-xs">
                  <input
                    type="checkbox"
                    className="rounded text-rose-700 focus:ring-0"
                    checked={!!data[item.key]}
                    onChange={() => toggleCheck(item.key)}
                  />
                  <span className={`font-semibold ${data[item.key] ? 'text-slate-800' : 'text-slate-500'}`}>
                    {item.label}
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">PACU Handover Staff</label>
              <input
                type="text"
                list="active-nurses-list"
                placeholder="PACU Nurse"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold"
                value={data.pacuHandoverStaff || ''}
                onChange={e => updateField('pacuHandoverStaff', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Ward Receiving Staff Nurse</label>
              <input
                type="text"
                list="active-nurses-list"
                placeholder="Ward Nurse"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold"
                value={data.wardReceivingStaff || ''}
                onChange={e => updateField('wardReceivingStaff', e.target.value)}
              />
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/032: INTRA OPERATIVE NURSES RECORD
    // -------------------------------------------------------------------------
    case 'RH/032': {
      return (
        <div className="space-y-2">
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-950 font-bold uppercase">
            Intra-Operative Nursing Record, Counts & Implants (NABH COP.15)
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Cautery Plate Site</label>
              <select
                className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold"
                value={data.cauterySite || ''}
                onChange={e => updateField('cauterySite', e.target.value)}
              >
                <option value="">Select Cautery Plate Site...</option>
                <option value="Right Thigh">Right Thigh</option>
                <option value="Left Thigh">Left Thigh</option>
                <option value="Right Buttock">Right Buttock</option>
                <option value="Left Buttock">Left Buttock</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Sponges & Mops Count</label>
              <input
                type="text"
                className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-emerald-800"
                value={data.spongeCount || ''}
                onChange={e => updateField('spongeCount', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Needles & Sharps Count</label>
              <input
                type="text"
                className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-emerald-800"
                value={data.needleCount || ''}
                onChange={e => updateField('needleCount', e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2">
              <label className="block text-xs font-bold text-slate-800 uppercase">Implants / Prosthesis Used & Lot Numbers</label>
              <textarea
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs min-h-[70px]"
                placeholder="e.g. Mesh 15x15cm Polypropylene (Lot #49281), Titanium Clips..."
                value={data.implants || ''}
                onChange={e => updateField('implants', e.target.value)}
              />
            </div>
            <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2">
              <label className="block text-xs font-bold text-slate-800 uppercase">Specimens Sent for Pathology</label>
              <textarea
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs min-h-[70px]"
                placeholder="Specimen labeled with UHID, patient name, and anatomic site. Sent in 10% formalin."
                value={data.specimens || ''}
                onChange={e => updateField('specimens', e.target.value)}
              />
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/027: DAY CARE RECORD
    // -------------------------------------------------------------------------
    case 'RH/027': {
      return (
        <div className="space-y-2">
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-950 font-bold uppercase">
            Day Care Surgical & Short Stay Record (NABH COP.7)
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Day Care Procedure *</label>
              <input
                type="text"
                placeholder="e.g. Endoscopy / Cystoscopy / Cataract"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900"
                value={data.procedureName || ''}
                onChange={e => updateField('procedureName', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Post-Procedure Recovery</label>
              <select
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-emerald-800"
                value={data.recoveryStatus || ''}
                onChange={e => updateField('recoveryStatus', e.target.value)}
              >
                <option value="">Select Recovery Status...</option>
                <option value="Uneventful Recovery (Stable)">Uneventful Recovery (Stable)</option>
                <option value="Observation Extended">Observation Extended</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Discharge Readiness Score (PADSS)</label>
              <input
                type="text"
                placeholder="10 / 10 (Fit to Discharge)"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-emerald-800"
                value={data.padssScore || ''}
                onChange={e => updateField('padssScore', e.target.value)}
              />
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/034: INFERTILITY RECORD
    // -------------------------------------------------------------------------
    case 'RH/034': {
      return (
        <div className="space-y-2">
          <div className="p-3 bg-pink-50 border border-pink-200 rounded-lg text-xs text-pink-950 font-bold uppercase">
            Reproductive Medicine & Infertility Workup Dossier
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Type of Infertility</label>
              <select
                className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900"
                value={data.infertilityType || ''}
                onChange={e => updateField('infertilityType', e.target.value)}
              >
                <option value="">Select Type of Infertility...</option>
                <option value="Primary Infertility">Primary Infertility</option>
                <option value="Secondary Infertility">Secondary Infertility</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Duration of Marriage</label>
              <input
                type="text"
                placeholder="e.g. 4 Years"
                className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold"
                value={data.marriedDuration || ''}
                onChange={e => updateField('marriedDuration', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Serum AMH (ng/ml)</label>
              <input
                type="text"
                placeholder="e.g. 2.8 ng/ml"
                className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold"
                value={data.amhValue || ''}
                onChange={e => updateField('amhValue', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Semen Analysis Count</label>
              <input
                type="text"
                placeholder="e.g. 45 Million/ml"
                className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold"
                value={data.semenCount || ''}
                onChange={e => updateField('semenCount', e.target.value)}
              />
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/003: GENERAL CONSENT FOR OPD TREATMENT
    // -------------------------------------------------------------------------
    case 'RH/003': {
      return (
        <div className="space-y-2">
          <div className="p-3.5 bg-indigo-50 border border-indigo-200 rounded-lg text-xs text-indigo-950 leading-relaxed">
            <strong>Outpatient Medical Evaluation & Treatment Consent:</strong> Authorizes medical personnel to conduct OPD examinations, routine clinical investigations, diagnostic imaging, and minor office procedures.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Patient / Signatory Name</label>
              <input
                type="text"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900"
                value={data.signatoryName || `${admission?.patient?.firstName || ''} ${admission?.patient?.lastName || ''}`.trim()}
                onChange={e => updateField('signatoryName', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Relationship</label>
              <select
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800"
                value={data.relationship || ''}
                onChange={e => updateField('relationship', e.target.value)}
              >
                <option value="">Select Relationship...</option>
                <option value="Self (Patient)">Self (Patient)</option>
                <option value="Spouse">Spouse</option>
                <option value="Parent / Guardian">Parent / Guardian</option>
                <option value="Attender">Attender</option>
              </select>
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/004: OP PRESCRIPTION SLIP
    // -------------------------------------------------------------------------
    case 'RH/004': {
      return (
        <div className="space-y-2">
          <div className="p-3 bg-teal-50 border border-teal-200 rounded-lg text-xs text-teal-950 font-bold uppercase">
            Outpatient Clinical Consultation & Prescription Note
          </div>

          <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2">
            <label className="block text-xs font-bold text-slate-800 uppercase">Doctor Clinical Consultation Findings & Rx</label>
            <textarea
              className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs min-h-[100px] focus:bg-white"
              placeholder="Clinical evaluation, diagnosis, prescribed medications, dosage, lifestyle modifications, and review timeline..."
              value={data.notes || ''}
              onChange={e => updateField('notes', e.target.value)}
            />
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // DEFAULT STREAMLINED CLINICAL DOCUMENTATION FORM
    // -------------------------------------------------------------------------

    default:
      return null;
  }
}
