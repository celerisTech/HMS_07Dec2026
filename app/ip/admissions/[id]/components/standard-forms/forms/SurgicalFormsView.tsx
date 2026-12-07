'use client';

import React from 'react';
import {
  FileText, Printer, Save, CheckCircle2, AlertCircle, Clock,
  Search, ShieldCheck, Activity, Stethoscope, Scissors, Droplets,
  Calendar, User, Check, RefreshCw, ChevronLeft, ChevronRight, ChevronDown, FileCheck, Filter,
  Sparkles, Layers, AlertTriangle, Baby, CheckSquare, Square,
  ClipboardCheck, UserCheck, Heart, ArrowRight, Eye, Edit3,
  Plus, Trash2, Pill, Zap, Star, BookmarkPlus, RotateCcw, X, Lock, PenTool
} from 'lucide-react';
import { toast } from 'sonner';
import { getHospitalCurrentTime } from '@/lib/utils/time';
import { formatDate } from '@/lib/utils/format';
import { printStandardHospitalForm } from '@/lib/reports/form-generator';
import { validateVital } from '../validateVital';
import QuickActionVitalInput from '../QuickActionVitalInput';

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

export default function SurgicalFormsView({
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
    case 'RH/015': {
      return (
        <div className="space-y-2">
          <div className="px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-950 leading-relaxed">
            <strong>High-Risk Clinical Escalation Consent:</strong> Documented when patient condition involves severe comorbidities, hemodynamic collapse, multiorgan involvement, or guarded prognosis.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-white border border-slate-200 rounded-lg space-y-3">
              <h4 className="text-xs font-bold text-slate-800 uppercase">Clinical Condition & High-Risk Factors</h4>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Primary Disease / Diagnosis</label>
                <input
                  type="text"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded text-xs font-bold text-slate-900"
                  value={data.primaryDisease || ''}
                  onChange={e => updateField('primaryDisease', e.target.value)}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">High-Risk Factors Explained</label>
                <textarea
                  className="w-full p-2.5 bg-white border border-slate-300 rounded text-xs text-slate-800 min-h-[50px]"
                  value={data.riskFactors || ''}
                  onChange={e => updateField('riskFactors', e.target.value)}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Anticipated Complications</label>
                <textarea
                  className="w-full p-2.5 bg-white border border-slate-300 rounded text-xs text-slate-800 min-h-[50px]"
                  value={data.complications || ''}
                  onChange={e => updateField('complications', e.target.value)}
                />
              </div>
            </div>

            <div className="p-4 bg-white border border-slate-200 rounded-lg space-y-3">
              <h4 className="text-xs font-bold text-slate-800 uppercase">Authorization & Surrogate Details</h4>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Attending Physician / Surgeon</label>
                <input
                  type="text"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800"
                  value={data.operatingSurgeon || ''}
                  onChange={e => updateField('operatingSurgeon', e.target.value)}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Signatory / Patient Representative</label>
                <input
                  type="text"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded text-xs text-slate-800"
                  value={data.signatoryName || ''}
                  onChange={e => updateField('signatoryName', e.target.value)}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Surrogate Reason (if unable to sign)</label>
                <input
                  type="text"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs text-slate-800"
                  value={data.surrogateReason || ''}
                  onChange={e => updateField('surrogateReason', e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">High-Risk Clinical Assessment Notes</label>
              <textarea
                className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs min-h-[80px]"
                value={data.notes || ''}
                onChange={e => updateField('notes', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Critical Care & Escalation Orders</label>
              <textarea
                className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs min-h-[80px]"
                value={data.orders || ''}
                onChange={e => updateField('orders', e.target.value)}
              />
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // -------------------------------------------------------------------------
    // RH/017: CONSENT FOR ANAESTHESIA (NABH EXACT 2-PAGE FORMAT • DOCKET REF: RH/020 PAGE 2/4)
    // -------------------------------------------------------------------------
    case 'RH/016': {
      return (
        <div className="space-y-2">
          <div className="px-3 py-1.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-950 leading-relaxed">
            <strong>Informed Surgical Consent Protocol:</strong> Validates voluntary patient/attender consent for operative procedure, anaesthesia administration, potential blood transfusion, and authorization of the operating surgical team.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-white border border-slate-200 rounded-lg space-y-3">
              <h4 className="text-xs font-bold text-slate-800 uppercase flex items-center gap-1.5">
                <Scissors size={13} className="text-rose-600" />
                <span>Operative Procedure Details</span>
              </h4>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Proposed Procedure / Operation *</label>
                <input
                  type="text"
                  placeholder="e.g. Laparoscopic Appendectomy / Open Cholecystectomy"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded text-xs font-bold text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
                  value={data.procedureName || ''}
                  onChange={e => updateField('procedureName', e.target.value)}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Operating Surgeon *</label>
                <input
                  type="text"
                  placeholder="Dr. Consultant Surgeon"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-600"
                  value={data.operatingSurgeon || ''}
                  onChange={e => updateField('operatingSurgeon', e.target.value)}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Major Surgical Risks Explained</label>
                <textarea
                  className="w-full p-2.5 bg-white border border-slate-300 rounded text-xs text-slate-800 min-h-[60px] focus:outline-none focus:ring-1 focus:ring-teal-600"
                  placeholder="Bleeding, infection, anesthesia reaction, organ injury, thrombosis..."
                  value={data.surgicalRisks || ''}
                  onChange={e => updateField('surgicalRisks', e.target.value)}
                />
              </div>
            </div>

            <div className="p-4 bg-white border border-slate-200 rounded-lg space-y-3">
              <h4 className="text-xs font-bold text-slate-800 uppercase flex items-center gap-1.5">
                <UserCheck size={13} className="text-teal-600" />
                <span>Signatory & Witness Authorization</span>
              </h4>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Signatory / Patient Name</label>
                <input
                  type="text"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded text-xs font-semibold text-slate-800"
                  value={data.signatoryName || ''}
                  onChange={e => updateField('signatoryName', e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Witness Name</label>
                  <input
                    type="text"
                    placeholder="Staff Nurse / Relative"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs text-slate-800"
                    value={data.witnessName || ''}
                    onChange={e => updateField('witnessName', e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Witness Relationship</label>
                  <input
                    type="text"
                    placeholder="Staff Nurse / Brother / Spouse"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs text-slate-800"
                    value={data.witnessRelation || ''}
                    onChange={e => updateField('witnessRelation', e.target.value)}
                  />
                </div>
              </div>

              <div className="pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-800">
                  <input
                    type="checkbox"
                    checked={data.bloodTransfusionConsent !== false}
                    onChange={() => toggleCheck('bloodTransfusionConsent')}
                    className="rounded text-teal-700 focus:ring-teal-600 cursor-pointer"
                  />
                  <span>Consent given for Blood Transfusion during surgery if required.</span>
                </label>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Pre-Operative Bedside Notes (Reflects in Live Preview)
              </label>
              <textarea
                className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs font-medium min-h-[90px] focus:outline-none focus:ring-1 focus:ring-teal-600"
                placeholder="Enter pre-op patient evaluation, consent counseling notes, or surgical indications..."
                value={data.notes || ''}
                onChange={e => updateField('notes', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Surgeon Instructions & Directives (Reflects in Live Preview)
              </label>
              <textarea
                className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs font-medium min-h-[90px] focus:outline-none focus:ring-1 focus:ring-teal-600"
                placeholder="Enter pre-medication orders, NPO protocol, blood on standby, OT timing..."
                value={data.orders || ''}
                onChange={e => updateField('orders', e.target.value)}
              />
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/015: HIGH RISK CONSENT FORM
    // -------------------------------------------------------------------------
    case 'RH/017': {
      const defaultPatientName = admission?.patient
        ? `${admission.patient.firstName || ''} ${admission.patient.lastName || ''}`.trim() || admission.patient.name || 'Patient'
        : 'Patient';
      const defaultDoctorName = admission?.doctor
        ? `Dr. ${admission.doctor.firstName || ''} ${admission.doctor.lastName || ''}`.trim()
        : 'Attending Doctor';
      const wardRoomStr = admission?.ward && admission?.bed
        ? `${admission.ward.name || 'Ward'} / Bed ${admission.bed.bedNumber || ''}`
        : (admission?.wardRoom || 'General Ward');
      const patientNameDisplay = data.patientSignName || data.acknowledgedByName || defaultPatientName;
      const doctorNameDisplay = data.authorizedDoctorName || data.anaesthetistName || completedBy || defaultDoctorName;
      // hospNameDisplay used only in print PDF (not in screen UI)

      return (
        <div className="space-y-2 max-w-4xl mx-auto">

          {/* ── Compact Form Header ── */}
          <div className="flex items-center justify-between bg-white border border-slate-200 rounded-lg px-4 py-2.5 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-800 text-sm">Consent for Anaesthesia</span>
              <span className="text-[10px] bg-slate-100 text-slate-600 font-semibold px-2 py-0.5 rounded border border-slate-200">RH/017 · RH/020 Pg 2/4</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>{patientNameDisplay}</span>
              <span>·</span>
              <span>{wardRoomStr}</span>
              <button
                type="button"
                onClick={() => {
                  const printData = {
                    ...data,
                    patientName: patientNameDisplay,
                    authorizedDoctorName: doctorNameDisplay,
                    wardRoom: wardRoomStr,
                    uhid: admission?.patient?.uhid || '',
                    age: admission?.patient?.age || '',
                    gender: admission?.patient?.gender || 'M / F'
                  };
                  printStandardHospitalForm({
                    formCode: 'RH/017',
                    context: {
                      patientName: patientNameDisplay,
                      age: admission?.patient?.age ? `${admission.patient.age} Y` : '',
                      gender: admission?.patient?.gender || 'M / F',
                      uhid: admission?.patient?.uhid || '',
                      ipNo: admission?.admissionNumber || '',
                      consultantName: doctorNameDisplay,
                      wardRoom: wardRoomStr,
                      date: data.consentDate || new Date().toLocaleDateString('en-GB')
                    },
                    customData: printData
                  });
                }}
                className="ml-3 px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition"
              >
                <Printer size={12} />
                <span>Print PDF</span>
              </button>
            </div>
          </div>

          {/* ── Section 1: Anaesthesia Technique Selection ── */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-xs">
            <div className="px-4 py-2.5 border-b border-slate-100 flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">Anaesthesia Technique</span>
              <span className="text-[11px] text-slate-400">— select one or more applicable</span>
            </div>
            <div className="divide-y divide-slate-100">
              {/* Row 1: GA */}
              <div className={`flex items-center gap-3 px-4 py-2.5 text-xs ${data.ga_checked ? 'bg-blue-50' : ''}`}>
                <input
                  type="checkbox"
                  id="cb_ga"
                  className="h-4 w-4 rounded border-slate-400 text-blue-600 cursor-pointer shrink-0"
                  checked={Boolean(data.ga_checked || data.anaesthesiaType === 'GA')}
                  onChange={e => {
                    updateField('ga_checked', e.target.checked);
                    if (e.target.checked) updateField('anaesthesiaType', 'GA');
                  }}
                />
                <label htmlFor="cb_ga" className="font-semibold text-slate-800 cursor-pointer w-52 shrink-0">General Anaesthesia</label>
                <span className="text-slate-500 text-[11px]">Total unconscious state · Drug via bloodstream / lungs · Risk: aspiration, awareness, throat injury</span>
              </div>
              {/* Row 2: Spinal / Epidural */}
              <div className={`flex items-start gap-3 px-4 py-2.5 text-xs ${data.spinal_checked ? 'bg-blue-50' : ''}`}>
                <input
                  type="checkbox"
                  id="cb_spinal"
                  className="h-4 w-4 mt-0.5 rounded border-slate-400 text-blue-600 cursor-pointer shrink-0"
                  checked={Boolean(data.spinal_checked || data.anaesthesiaType === 'SPINAL')}
                  onChange={e => {
                    updateField('spinal_checked', e.target.checked);
                    if (e.target.checked) updateField('anaesthesiaType', 'SPINAL');
                  }}
                />
                <div className="w-52 shrink-0">
                  <label htmlFor="cb_spinal" className="font-semibold text-slate-800 cursor-pointer block">Spinal / Epidural Analgesia</label>
                  <div className="flex items-center gap-3 mt-1 text-[11px] text-slate-600">
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input type="radio" name="spinal_sedation" checked={data.spinal_sedation === 'WITH'} onChange={() => { updateField('spinal_checked', true); updateField('spinal_sedation', 'WITH'); }} />
                      With Sedation
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input type="radio" name="spinal_sedation" checked={data.spinal_sedation === 'WITHOUT'} onChange={() => { updateField('spinal_checked', true); updateField('spinal_sedation', 'WITHOUT'); }} />
                      Without Sedation
                    </label>
                  </div>
                </div>
                <span className="text-slate-500 text-[11px]">Loss of sensation to lower body · Needle into spinal canal / epidural space · Risk: headache, backache, numbness</span>
              </div>
              {/* Row 3: Nerve Block */}
              <div className={`flex items-start gap-3 px-4 py-2.5 text-xs ${data.nerveBlock_checked ? 'bg-blue-50' : ''}`}>
                <input
                  type="checkbox"
                  id="cb_nerve"
                  className="h-4 w-4 mt-0.5 rounded border-slate-400 text-blue-600 cursor-pointer shrink-0"
                  checked={Boolean(data.nerveBlock_checked || data.anaesthesiaType === 'NERVE_BLOCK')}
                  onChange={e => {
                    updateField('nerveBlock_checked', e.target.checked);
                    if (e.target.checked) updateField('anaesthesiaType', 'NERVE_BLOCK');
                  }}
                />
                <div className="w-52 shrink-0">
                  <label htmlFor="cb_nerve" className="font-semibold text-slate-800 cursor-pointer block">Major / Minor Nerve Block</label>
                  <div className="flex items-center gap-3 mt-1 text-[11px] text-slate-600">
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input type="radio" name="nerve_sedation" checked={data.nerveBlock_sedation === 'WITH'} onChange={() => { updateField('nerveBlock_checked', true); updateField('nerveBlock_sedation', 'WITH'); }} />
                      With Sedation
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input type="radio" name="nerve_sedation" checked={data.nerveBlock_sedation === 'WITHOUT'} onChange={() => { updateField('nerveBlock_checked', true); updateField('nerveBlock_sedation', 'WITHOUT'); }} />
                      Without Sedation
                    </label>
                  </div>
                </div>
                <span className="text-slate-500 text-[11px]">Loss of sensation to limb / area · Drug near nerves · Risk: infection, persistent numbness</span>
              </div>
              {/* Row 4: IV Regional */}
              <div className={`flex items-start gap-3 px-4 py-2.5 text-xs ${data.ivRegional_checked ? 'bg-blue-50' : ''}`}>
                <input
                  type="checkbox"
                  id="cb_iv"
                  className="h-4 w-4 mt-0.5 rounded border-slate-400 text-blue-600 cursor-pointer shrink-0"
                  checked={Boolean(data.ivRegional_checked)}
                  onChange={e => updateField('ivRegional_checked', e.target.checked)}
                />
                <div className="w-52 shrink-0">
                  <label htmlFor="cb_iv" className="font-semibold text-slate-800 cursor-pointer block">IV Regional (Bier Block)</label>
                  <div className="flex items-center gap-3 mt-1 text-[11px] text-slate-600">
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input type="radio" name="iv_sedation" checked={data.ivRegional_sedation === 'WITH'} onChange={() => { updateField('ivRegional_checked', true); updateField('ivRegional_sedation', 'WITH'); }} />
                      With Sedation
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input type="radio" name="iv_sedation" checked={data.ivRegional_sedation === 'WITHOUT'} onChange={() => { updateField('ivRegional_checked', true); updateField('ivRegional_sedation', 'WITHOUT'); }} />
                      Without Sedation
                    </label>
                  </div>
                </div>
                <span className="text-slate-500 text-[11px]">Loss of limb sensation · IV drug with tourniquet · Risk: infection, convulsions, weakness</span>
              </div>
              {/* Row 5: MAC with Sedation */}
              <div className={`flex items-center gap-3 px-4 py-2.5 text-xs ${data.mac_sedation_checked ? 'bg-blue-50' : ''}`}>
                <input
                  type="checkbox"
                  id="cb_mac_sed"
                  className="h-4 w-4 rounded border-slate-400 text-blue-600 cursor-pointer shrink-0"
                  checked={Boolean(data.mac_sedation_checked || data.anaesthesiaType === 'MAC')}
                  onChange={e => {
                    updateField('mac_sedation_checked', e.target.checked);
                    if (e.target.checked) updateField('anaesthesiaType', 'MAC');
                  }}
                />
                <label htmlFor="cb_mac_sed" className="font-semibold text-slate-800 cursor-pointer w-52 shrink-0">Monitored Anaesthesia Care <span className="font-normal text-slate-500">(with Sedation)</span></label>
                <span className="text-slate-500 text-[11px]">Reduced anxiety, partial amnesia · Drug IV / inhaled to semi-conscious state · Risk: depressed breathing</span>
              </div>
              {/* Row 6: MAC without Sedation */}
              <div className={`flex items-center gap-3 px-4 py-2.5 text-xs ${data.mac_without_sedation_checked ? 'bg-blue-50' : ''}`}>
                <input
                  type="checkbox"
                  id="cb_mac_nosed"
                  className="h-4 w-4 rounded border-slate-400 text-blue-600 cursor-pointer shrink-0"
                  checked={Boolean(data.mac_without_sedation_checked)}
                  onChange={e => updateField('mac_without_sedation_checked', e.target.checked)}
                />
                <label htmlFor="cb_mac_nosed" className="font-semibold text-slate-800 cursor-pointer w-52 shrink-0">Monitored Anaesthesia Care <span className="font-normal text-slate-500">(without Sedation)</span></label>
                <span className="text-slate-500 text-[11px]">Vital signs monitoring · No technique · Risk: increased awareness, anxiety, discomfort</span>
              </div>
            </div>
          </div>

          {/* ── Section 2: Anaesthesiologist & Airway ── */}
          <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-3">Anaesthesiologist & Pre-Op Assessment</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Attending Anaesthesiologist</label>
                <select
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-xs text-slate-900 cursor-pointer"
                  value={data.authorizedDoctorName || data.anaesthetistName || ''}
                  onChange={e => {
                    updateField('authorizedDoctorName', e.target.value);
                    updateField('anaesthetistName', e.target.value);
                  }}
                >
                  <option value="">Select doctor...</option>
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
                  {data.authorizedDoctorName && !doctors.some(d => `Dr. ${d.firstName} ${d.lastName || ''}`.trim() === data.authorizedDoctorName) && (
                    <option value={data.authorizedDoctorName}>{data.authorizedDoctorName}</option>
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Airway Assessment / Mallampati / Notes</label>
                <input
                  type="text"
                  placeholder="e.g. Mallampati Class II, full neck extension, NPO >8h"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-xs text-slate-800"
                  value={data.airwayRisk || ''}
                  onChange={e => updateField('airwayRisk', e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* ── Section 3: Consent Date / Time / Address / Interpreter ── */}
          <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-3">Consent Details</div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Date</label>
                <input type="date" className="w-full px-2 py-1.5 border border-slate-200 rounded text-xs bg-slate-50"
                  value={data.consentDate || ''} onChange={e => updateField('consentDate', e.target.value)} />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Time</label>
                <input type="time" className="w-full px-2 py-1.5 border border-slate-200 rounded text-xs bg-slate-50"
                  value={data.consentTime || ''} onChange={e => updateField('consentTime', e.target.value)} />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Patient Address</label>
                <input type="text" placeholder="Permanent address"
                  className="w-full px-2 py-1.5 border border-slate-200 rounded text-xs bg-slate-50"
                  value={data.patientAddress || admission?.patient?.address || ''}
                  onChange={e => updateField('patientAddress', e.target.value)} />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Interpreter (if any)</label>
                <input type="text" placeholder="Name / language / None"
                  className="w-full px-2 py-1.5 border border-slate-200 rounded text-xs bg-slate-50"
                  value={data.interpreterName || ''} onChange={e => updateField('interpreterName', e.target.value)} />
              </div>
            </div>
          </div>

          {/* ── Section 4: Primary Signatures ── */}
          <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-3">Primary Consent Signatures</div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="space-y-1">
                <div className="font-semibold text-slate-700">Doctor (With Name)</div>
                <input type="text" className="w-full px-2 py-1.5 border border-slate-200 rounded bg-slate-50 font-medium"
                  value={data.doctorSignName || doctorNameDisplay}
                  onChange={e => updateField('doctorSignName', e.target.value)} />
              </div>
              <div className="space-y-1">
                <div className="font-semibold text-slate-700">Witness (Name & Relation)</div>
                <input type="text" placeholder="Witness name"
                  className="w-full px-2 py-1.5 border border-slate-200 rounded bg-slate-50"
                  value={data.witnessSignName || data.witnessName || ''}
                  onChange={e => { updateField('witnessSignName', e.target.value); updateField('witnessName', e.target.value); }} />
                <input type="text" placeholder="Relation (e.g. Ward Nurse)"
                  className="w-full px-2 py-1 border border-slate-200 rounded bg-slate-50 text-[11px]"
                  value={data.witnessRelation || ''}
                  onChange={e => updateField('witnessRelation', e.target.value)} />
              </div>
              <div className="space-y-1">
                <div className="font-semibold text-slate-700">Patient (With Name)</div>
                <input type="text" className="w-full px-2 py-1.5 border border-slate-200 rounded bg-slate-50 font-medium"
                  value={data.patientSignName || patientNameDisplay}
                  onChange={e => { updateField('patientSignName', e.target.value); updateField('signatoryName', e.target.value); }} />
              </div>
            </div>
          </div>

          {/* ── Section 5: Surrogate / Representative (collapsed by default) ── */}
          <div className="bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden">
            <label className="flex items-center justify-between gap-3 px-4 py-2.5 cursor-pointer select-none">
              <div className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-400 text-amber-600 cursor-pointer"
                  checked={Boolean(data.isSurrogate)}
                  onChange={e => updateField('isSurrogate', e.target.checked)}
                />
                <span className="font-semibold text-slate-700">Patient Representative / Surrogate Consent</span>
                <span className="text-[10px] text-slate-400">(Check if patient unable to sign directly)</span>
              </div>
              <span className="text-[10px] bg-amber-50 text-amber-700 font-semibold px-2 py-0.5 rounded border border-amber-200">
                Pediatric · ICU · Guardian
              </span>
            </label>

            {data.isSurrogate && (
              <div className="border-t border-slate-100 p-4 space-y-3 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Unable to consent because</label>
                    <input type="text" placeholder="e.g. Minor, Unconscious, Under Sedation"
                      className="w-full px-2 py-1.5 border border-slate-200 rounded bg-slate-50"
                      value={data.surrogateReason || ''} onChange={e => updateField('surrogateReason', e.target.value)} />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Representative Name</label>
                    <input type="text" placeholder="Name of representative"
                      className="w-full px-2 py-1.5 border border-slate-200 rounded bg-slate-50"
                      value={data.surrogateName || ''} onChange={e => updateField('surrogateName', e.target.value)} />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Relationship to Patient</label>
                    <input type="text" placeholder="e.g. Father / Mother / Spouse"
                      className="w-full px-2 py-1.5 border border-slate-200 rounded bg-slate-50"
                      value={data.surrogateRelation || ''} onChange={e => updateField('surrogateRelation', e.target.value)} />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <div className="font-semibold text-slate-700">Doctor Signature (Name)</div>
                    <input type="text" className="w-full px-2 py-1.5 border border-slate-200 rounded bg-slate-50 font-medium"
                      value={data.surrogateDoctorSignName || doctorNameDisplay}
                      onChange={e => updateField('surrogateDoctorSignName', e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <div className="font-semibold text-slate-700">Witness Signature (Name & Relation)</div>
                    <input type="text" placeholder="Witness name"
                      className="w-full px-2 py-1.5 border border-slate-200 rounded bg-slate-50"
                      value={data.surrogateWitnessSignName || ''} onChange={e => updateField('surrogateWitnessSignName', e.target.value)} />
                    <input type="text" placeholder="Relation"
                      className="w-full px-2 py-1 border border-slate-200 rounded bg-slate-50 text-[11px]"
                      value={data.surrogateWitnessRelation || ''} onChange={e => updateField('surrogateWitnessRelation', e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <div className="font-semibold text-slate-700">Representative Signature (Name)</div>
                    <input type="text" placeholder="Representative name"
                      className="w-full px-2 py-1.5 border border-slate-200 rounded bg-slate-50 font-medium"
                      value={data.surrogateSignName || data.surrogateName || ''}
                      onChange={e => updateField('surrogateSignName', e.target.value)} />
                  </div>
                </div>
              </div>
            )}
          </div>

        </div>
      );
    }


    // -------------------------------------------------------------------------
    // RH/028: BLOOD TRANSFUSION CONSENT
    // -------------------------------------------------------------------------
    case 'RH/018': {
      const preOpItems = [
        'Vital Signs recorded on transfer (BP, Temp, Pulse, RR, Sugar)',
        'Pre-Op Bath Given & Hospital Gown worn',
        'Voided Urine / Bladder Empty',
        'Continuous Bladder Drainage (Foleys Catheter in situ if ordered)',
        'Pre-Operative Medications administered as prescribed',
        'Surgical Skin Preparation / Shaving completed',
        'Nose & Oral Cavity preparation verified',
        'Dentures removed',
        'Contact Lenses / Eyeglasses removed',
        'Prosthesis checked and removed',
        'Nail Polish & Makeup removed',
        'Jewellery & Valuables handed over to family / attender',
        'Blood Grouping & Cross Matching report verified',
        'Informed Surgical & Anaesthetic Consents signed (RH/016 & RH/017)',
        'Viral Markers (HIV, HBsAg, HCV) screened and documented',
        'Reassurance and orientation given to patient & relatives'
      ];

      return (
        <div className="space-y-2">
          <div className="px-3 py-1.5 bg-teal-50 border border-teal-200 rounded-lg flex items-center justify-between text-xs">
            <span className="font-bold text-teal-900">Pre-Operative Ward-to-OT Verification Protocol</span>
            <button
              type="button"
              onClick={() => {
                const updates: Record<string, string> = {};
                preOpItems.forEach((_, idx) => { updates[`preOp_${idx + 1}`] = 'YES'; });
                setData(prev => ({ ...prev, ...updates }));
                toast.success('All items set to YES!');
              }}
              className="px-3 py-1 bg-teal-700 hover:bg-teal-800 text-white rounded font-bold text-[11px] shadow-2xs transition cursor-pointer"
            >
              ✓ Mark All YES
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {preOpItems.map((item, idx) => {
              const key = `preOp_${idx + 1}`;
              const val = data[key] || '';

              return (
                <div key={key} className="flex items-center justify-between p-2.5 bg-white border border-slate-200 rounded-lg shadow-2xs">
                  <span className="text-xs text-slate-800 font-medium pr-2">
                    {idx + 1}. {item}
                  </span>
                  <div className="flex gap-1 shrink-0">
                    {['YES', 'NO', 'N/A'].map(opt => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => updateField(key, opt)}
                        className={`text-[10px] px-2.5 py-1 font-bold rounded border transition cursor-pointer ${
                          val === opt
                            ? (opt === 'YES' ? 'bg-emerald-700 text-white border-emerald-800' : opt === 'NO' ? 'bg-rose-700 text-white border-rose-800' : 'bg-slate-700 text-white border-slate-800')
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4 bg-slate-50 border border-slate-200 rounded-lg">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Ward Handover Nurse</label>
              <input
                type="text"
                placeholder="Ward Nurse Name"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-600"
                value={data.wardNurse || ''}
                onChange={e => updateField('wardNurse', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">OT Receiving Nurse</label>
              <input
                type="text"
                placeholder="OT Staff Nurse Name"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-600"
                value={data.otNurse || ''}
                onChange={e => updateField('otNurse', e.target.value)}
              />
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/026: ALDRETE RECOVERY SCORE (PACU TO WARD READINESS)
    // -------------------------------------------------------------------------
    case 'RH/020': {
      const holdingChecks = [
        { key: 'reEval_idConfirmed', label: '1. Patient identity, UHID, and operative consent re-confirmed in holding bay' },
        { key: 'reEval_siteMarked', label: '2. Surgical site marked by surgeon and verified with patient' },
        { key: 'reEval_npoStatus', label: '3. NPO status confirmed (Adequate fasting: > 6 hours solids, > 2 hours clear fluids)' },
        { key: 'reEval_allergiesChecked', label: '4. Drug allergies re-assessed and allergy wristband placed' },
        { key: 'reEval_vitalsChecked', label: '5. Baseline pre-induction vitals recorded and within stable limits' },
        { key: 'reEval_denturesJewelry', label: '6. Loose dentures, contact lenses, jewelry, and metal items removed' },
        { key: 'reEval_bloodReserved', label: '7. Blood cross-match units verified ready in blood bank (if requested)' }
      ];

      return (
        <div className="space-y-2">
          {/* Quick Cross-Reference Banner for Physical Hospital Booklet (Where RH/020 Page 2/4 is Consent for Anaesthesia) */}
          <div className="px-3 py-1.5 bg-blue-50 border border-blue-200 rounded-lg text-xs flex flex-wrap items-center justify-between gap-2">
            <div>
              <strong className="text-blue-950 font-bold">Paper Docket Cross-Reference:</strong>{' '}
              <span className="text-blue-800">In physical hospital docket stationery, <strong>Consent for Anaesthesia</strong> is printed on <strong>RH/020 Page 2/4</strong>. In this system, it is registered under <strong>RH/017 (Consent for Anaesthesia)</strong>.</span>
            </div>
            {onNavigateToForm && (
              <button
                type="button"
                onClick={() => onNavigateToForm('RH/017')}
                className="px-2.5 py-1 bg-blue-700 hover:bg-blue-800 text-white rounded text-xs font-bold cursor-pointer shadow-xs flex items-center gap-1 shrink-0"
              >
                <span>➡️ Open Consent for Anaesthesia (RH/017)</span>
              </button>
            )}
          </div>

          <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-950 font-bold uppercase">
            Immediate Pre-Operative Re-Evaluation in OT Holding Area (NABH COP.14)
          </div>

          <div className="p-4 bg-white border border-slate-200 rounded-lg space-y-2">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <span className="text-xs font-bold text-slate-800 uppercase">Pre-Induction Holding Checklist</span>
              <button
                type="button"
                onClick={() => selectAllInGroup(holdingChecks.map(x => x.key), true)}
                className="text-[11px] font-bold text-rose-700 hover:text-rose-900 cursor-pointer"
              >
                ✓ Check All Verified
              </button>
            </div>
            <div className="space-y-2 pt-1">
              {holdingChecks.map(item => (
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
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Re-evaluating Surgeon / Anaesthetist</label>
              <input
                type="text"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold"
                value={data.evaluatorName || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : '')}
                onChange={e => updateField('evaluatorName', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Holding Bay Nurse Sign</label>
              <input
                type="text"
                list="active-nurses-list"
                placeholder="OT Staff Nurse"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold"
                value={data.holdingNurse || ''}
                onChange={e => updateField('holdingNurse', e.target.value)}
              />
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/021: PRE-ANAESTHETIC EVALUATION (PAC)
    // -------------------------------------------------------------------------
    case 'RH/021': {
      return (
        <div className="space-y-2">
          <div className="px-3 py-1.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-950 font-bold uppercase">
            Pre-Anaesthetic Evaluation Record (PAC - NABH COP.12)
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">ASA Physical Status *</label>
              <select
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900"
                value={data.pac_asa || ''}
                onChange={e => updateField('pac_asa', e.target.value)}
              >
                <option value="">Select ASA Status...</option>
                <option value="ASA I">ASA I - Normal healthy patient</option>
                <option value="ASA II">ASA II - Patient with mild systemic disease</option>
                <option value="ASA III">ASA III - Patient with severe systemic disease</option>
                <option value="ASA IV">ASA IV - Severe systemic disease that is a constant threat to life</option>
                <option value="ASA E">ASA E - Emergency operation</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Mallampati Airway Grade *</label>
              <select
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900"
                value={data.pac_mallampati || ''}
                onChange={e => updateField('pac_mallampati', e.target.value)}
              >
                <option value="">Select Mallampati Grade...</option>
                <option value="Grade I">Grade I - Full visibility of tonsils, uvula, and soft palate</option>
                <option value="Grade II">Grade II - Visibility of hard and soft palate, upper portion of tonsils and uvula</option>
                <option value="Grade III">Grade III - Soft and hard palate and base of the uvula visible</option>
                <option value="Grade IV">Grade IV - Only hard palate visible</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Proposed Anaesthesia Technique *</label>
              <select
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900"
                value={data.pac_anesthesiaType || ''}
                onChange={e => updateField('pac_anesthesiaType', e.target.value)}
              >
                <option value="">Select Anaesthesia Technique...</option>
                <option value="General Anaesthesia">General Anaesthesia (GA)</option>
                <option value="Spinal Anaesthesia">Subarachnoid Block (Spinal)</option>
                <option value="Epidural Anaesthesia">Epidural Anaesthesia</option>
                <option value="Brachial / Regional Block">Brachial / Regional Nerve Block</option>
                <option value="Monitored Anaesthesia Care (MAC)">Monitored Anaesthesia Care (MAC / Sedation)</option>
                <option value="Local Anaesthesia">Local Anaesthesia (LA)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2">
              <label className="block text-xs font-bold text-slate-800 uppercase">Airway, Spine & Dental Examination</label>
              <textarea
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs min-h-[80px]"
                value={data.pac_airway || ''}
                onChange={e => updateField('pac_airway', e.target.value)}
              />
            </div>
            <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2">
              <label className="block text-xs font-bold text-slate-800 uppercase">Pre-Anaesthetic Orders & NPO Instructions</label>
              <textarea
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs min-h-[80px]"
                value={data.pac_orders || ''}
                onChange={e => updateField('pac_orders', e.target.value)}
              />
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/023: OPERATION RECORD (SURGEON OPERATIVE NOTES)
    // -------------------------------------------------------------------------

    default:
      return null;
  }
}
