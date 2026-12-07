/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars, react/no-unused-prop-types */
'use client';

import React from 'react';
import {
  Clock,
  Calendar,
  AlertTriangle,
} from 'lucide-react';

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

export default function CertificatesLegalFormsView({
  code,
  data,
  setData,
  admission,
  doctors = [],
  employees = [],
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
    case 'RH/036': {
      return (
        <div className="space-y-2">
          <div className="px-3 py-1.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-950 leading-relaxed">
            <strong>Official Hospital Medical Leave Certificate:</strong> Issued by authorized physician certifying required medical leave/absence due to illness.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Diagnosis / Illness Name *</label>
              <input
                type="text"
                placeholder="e.g. Acute Gastroenteritis with Dehydration"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900"
                value={data.diagnosis || (admission?.diagnosis || '')}
                onChange={e => updateField('diagnosis', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Purpose / Employer / Institution</label>
              <input
                type="text"
                placeholder="e.g. Leave Sanction / Office Submission"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-semibold"
                value={data.purpose || ''}
                onChange={e => updateField('purpose', e.target.value)}
              />
            </div>
          </div>

          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
            <span className="text-xs font-bold text-slate-800 uppercase">Recommended Period of Medical Rest</span>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Rest From Date *</label>
                <input
                  type="date"
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold"
                  value={data.restFromDate || ''}
                  onChange={e => updateField('restFromDate', e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Rest To Date (Inclusive) *</label>
                <input
                  type="date"
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold"
                  value={data.restToDate || ''}
                  onChange={e => updateField('restToDate', e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Total Duration (Days)</label>
                <input
                  type="number"
                  placeholder="e.g. 7"
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-teal-800"
                  value={data.restDays || ''}
                  onChange={e => updateField('restDays', e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold text-slate-700">Attending Doctor Name</label>
                {admission?.doctor && (
                  <button
                    type="button"
                    onClick={() => {
                      const dFull = `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim();
                      updateField('doctorName', dFull);
                      if (admission.doctor.licenseNumber) updateField('doctorRegNo', admission.doctor.licenseNumber);
                    }}
                    className="text-[10px] text-teal-700 font-bold hover:underline cursor-pointer"
                  >
                    ★ Use Admitting Doctor
                  </button>
                )}
              </div>
              <input
                type="text"
                list="active-doctors-list"
                placeholder="Select or enter doctor name"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold"
                value={data.doctorName || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim() : '')}
                onChange={e => {
                  const val = e.target.value;
                  updateField('doctorName', val);
                  const matched = doctors.find(d => `Dr. ${d.firstName} ${d.lastName || ''}`.trim().toLowerCase() === val.trim().toLowerCase())
                    || (admission?.doctor && `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim().toLowerCase() === val.trim().toLowerCase() ? admission.doctor : null);
                  if (matched?.licenseNumber) {
                    updateField('doctorRegNo', matched.licenseNumber);
                  }
                }}
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold text-slate-700">Doctor Council Registration No. *</label>
                {(data.doctorRegNo || admission?.doctor?.licenseNumber) && (
                  <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                    ✓ Fetched from DB
                  </span>
                )}
              </div>
              <input
                type="text"
                placeholder="e.g. TNMC-88214"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-mono font-bold"
                value={data.doctorRegNo || (admission?.doctor?.licenseNumber || '')}
                onChange={e => updateField('doctorRegNo', e.target.value)}
              />
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/037: FITNESS CERTIFICATE
    // -------------------------------------------------------------------------
    case 'RH/037': {
      return (
        <div className="space-y-2">
          <div className="px-3 py-1.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-950 leading-relaxed">
            <strong>Official Hospital Fitness Certificate:</strong> Certifies that the patient has sufficiently recovered and is fit to resume normal employment/academic duties.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Ailment / Treated Condition *</label>
              <input
                type="text"
                placeholder="Condition treated"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900"
                value={data.diagnosis || (admission?.diagnosis || '')}
                onChange={e => updateField('diagnosis', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Fit to Resume Duty From Date *</label>
              <input
                type="date"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-bold text-teal-800"
                value={data.fitFromDate || ''}
                onChange={e => updateField('fitFromDate', e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Treatment Period From</label>
              <input
                type="date"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs"
                value={data.treatmentFromDate || ''}
                onChange={e => updateField('treatmentFromDate', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Treatment Period To</label>
              <input
                type="date"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs"
                value={data.treatmentToDate || ''}
                onChange={e => updateField('treatmentToDate', e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 uppercase mb-1">
              Physician Remarks / Physical Work Restrictions (if any)
            </label>
            <textarea
              className="w-full p-2.5 bg-white border border-slate-300 rounded text-xs min-h-[70px]"
              placeholder="Patient is certified medically fit to resume all duties. Advised to avoid heavy weight lifting for 2 weeks..."
              value={data.remarks || ''}
              onChange={e => updateField('remarks', e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold text-slate-700">Certifying Doctor Name</label>
                {admission?.doctor && (
                  <button
                    type="button"
                    onClick={() => {
                      const dFull = `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim();
                      updateField('doctorName', dFull);
                      if (admission.doctor.licenseNumber) updateField('doctorRegNo', admission.doctor.licenseNumber);
                    }}
                    className="text-[10px] text-teal-700 font-bold hover:underline cursor-pointer"
                  >
                    ★ Use Admitting Doctor
                  </button>
                )}
              </div>
              <input
                type="text"
                list="active-doctors-list"
                placeholder="Select or enter doctor name"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold"
                value={data.doctorName || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim() : '')}
                onChange={e => {
                  const val = e.target.value;
                  updateField('doctorName', val);
                  const matched = doctors.find(d => `Dr. ${d.firstName} ${d.lastName || ''}`.trim().toLowerCase() === val.trim().toLowerCase())
                    || (admission?.doctor && `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim().toLowerCase() === val.trim().toLowerCase() ? admission.doctor : null);
                  if (matched?.licenseNumber) {
                    updateField('doctorRegNo', matched.licenseNumber);
                  }
                }}
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold text-slate-700">Doctor Council Registration No. *</label>
                {(data.doctorRegNo || admission?.doctor?.licenseNumber) && (
                  <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                    ✓ Fetched from DB
                  </span>
                )}
              </div>
              <input
                type="text"
                placeholder="e.g. TNMC-88214"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-mono font-bold"
                value={data.doctorRegNo || (admission?.doctor?.licenseNumber || '')}
                onChange={e => updateField('doctorRegNo', e.target.value)}
              />
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/038: MRD DEFICIENCY CHECK LIST - IP RECORD
    // -------------------------------------------------------------------------
    case 'RH/038': {
      const checklistItems = [
        { key: 'mrd_ipFaceSheet', label: '1. Inpatient Admission Face Sheet (RH/001_CARD) complete' },
        { key: 'mrd_generalConsent', label: '2. General Medical Admission Consent (RH/002) signed' },
        { key: 'mrd_doctorInitialAssessment', label: '3. Doctor Initial Assessment Sheet (RH/006) complete' },
        { key: 'mrd_nursingInitialAssessment', label: '4. Nursing Initial Bedside Assessment (RH/008) complete' },
        { key: 'mrd_dailyProgressNotes', label: '5. Daily Doctor Rounds Progress Notes (RH/007) recorded' },
        { key: 'mrd_drugChartMar', label: '6. Medication Administration Record (RH/012 MAR) fully signed' },
        { key: 'mrd_vitalsChart', label: '7. Graphic TPR & Vitals Sheets (RH/010, RH/011) complete' },
        { key: 'mrd_specialConsents', label: '8. Surgical / High-Risk / Transfusion Consents in dossier' },
        { key: 'mrd_otNotes', label: '9. Operative Record & WHO Surgical Safety Checklist (RH/019, RH/023)' },
        { key: 'mrd_dischargeSummary', label: '10. Discharge Summary signed by Consultant & Acknowledged by Patient' },
        { key: 'mrd_billingClearance', label: '11. Itemized Final Bill & Hospital Accounts Clearance attached' }
      ];

      return (
        <div className="space-y-2">
          <div className="px-3 py-1.5 bg-teal-50 border border-teal-200 rounded-lg text-xs text-teal-950 leading-relaxed">
            <strong>Medical Record Department (MRD) Legal Dossier Checklist:</strong> Verifies complete audit compliance (NABH IMS standards) before permanent digital archiving and legal filing.
          </div>

          <div className="p-4 bg-white border border-slate-200 rounded-lg space-y-2">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <span className="text-xs font-bold text-slate-800 uppercase">Dossier Completeness Audit</span>
              <button
                type="button"
                onClick={() => selectAllInGroup(checklistItems.map(x => x.key), true)}
                className="text-[11px] font-bold text-teal-700 hover:text-teal-900 cursor-pointer"
              >
                ✓ Check All Completed
              </button>
            </div>
            <div className="space-y-2 pt-1">
              {checklistItems.map(item => (
                <label key={item.key} className="flex items-center gap-2.5 p-2 rounded hover:bg-slate-50 cursor-pointer text-xs">
                  <input
                    type="checkbox"
                    className="rounded text-teal-700 focus:ring-0"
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
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold text-slate-700">MRD Officer / Auditor Name</label>
                <span className="text-[10px] text-slate-500 font-medium">Select from staff or enter custom</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  list="active-auditors-list"
                  placeholder="Select or enter auditor name"
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold"
                  value={data.mrdOfficerName || ''}
                  onChange={e => updateField('mrdOfficerName', e.target.value)}
                />
                <select
                  className="px-2 py-1.5 bg-slate-50 border border-slate-300 rounded text-xs text-slate-700 max-w-[150px] cursor-pointer"
                  value=""
                  onChange={e => {
                    if (e.target.value) updateField('mrdOfficerName', e.target.value);
                  }}
                  title="Pick Auditor from DB"
                >
                  <option value="">Staff DB...</option>
                  {employees.map(e => (
                    <option key={e.id} value={`${e.firstName} ${e.lastName || ''} (${e.employeeType})`.trim()}>
                      {e.firstName} {e.lastName || ''} ({e.employeeType})
                    </option>
                  ))}
                  {doctors.map(d => (
                    <option key={`doc-${d.id}`} value={`Dr. ${d.firstName} ${d.lastName || ''}`.trim()}>
                      Dr. {d.firstName} {d.lastName || ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Archival File Shelf / Box No.</label>
              <input
                type="text"
                placeholder="e.g. ARCHIVE-2026/WARD-2/B-14"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-mono"
                value={data.mrdShelfNumber || ''}
                onChange={e => updateField('mrdShelfNumber', e.target.value)}
              />
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/010: HOURLY VITALS RECORD (ICU / CRITICAL BEDSIDE MONITORING)
    // -------------------------------------------------------------------------
    case 'RH/039': {
      return (
        <div className="space-y-2">
          <div className="px-3 py-1.5 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <AlertTriangle className="text-red-600 shrink-0" size={16} />
              <div>
                <span className="font-bold text-red-950 uppercase">Statutory Medico-Legal Accident Register:</span>
                <span className="ml-1 text-red-800">Mandatory legal record for all trauma, assault, RTA, poisoning, burns and industrial injuries.</span>
              </div>
            </div>
            <div className="text-[11px] font-mono font-bold text-red-700 bg-white px-2 py-0.5 rounded border border-red-300">
              AR No: {data.arNumber || `AR/${new Date().getFullYear()}/001`}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">AR Number *</label>
              <input
                type="text"
                placeholder="e.g. AR/2026/014"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600"
                value={data.arNumber || ''}
                onChange={e => updateField('arNumber', e.target.value)}
              />
            </div>
            {/* Arrival Date & Arrival Time (Calendar & Clock) */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold text-slate-700 flex items-center gap-1">
                    <Calendar size={11} className="text-teal-700" />
                    <span>Arrival Date *</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const now = new Date();
                      const pad = (n: number) => String(n).padStart(2, '0');
                      const todayIso = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
                      updateField('arrivalDate', todayIso);
                      const t = data.arrivalTime || `${pad(now.getHours())}:${pad(now.getMinutes())}`;
                      updateField('arrivalDateTime', `${todayIso} ${t}`);
                    }}
                    className="text-[9px] font-bold text-teal-700 hover:underline cursor-pointer"
                  >
                    Today
                  </button>
                </div>
                <input
                  type="date"
                  className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-900 cursor-pointer focus:outline-none focus:ring-1 focus:ring-teal-600"
                  value={data.arrivalDate || (data.arrivalDateTime ? data.arrivalDateTime.split(/[ T]/)[0] : '')}
                  onChange={e => {
                    const val = e.target.value;
                    updateField('arrivalDate', val);
                    const t = data.arrivalTime || (data.arrivalDateTime ? data.arrivalDateTime.split(/[ T]/)[1] : '00:00');
                    updateField('arrivalDateTime', val ? `${val} ${t}` : '');
                  }}
                  onClick={e => {
                    try { (e.target as any).showPicker?.(); } catch (_) {}
                  }}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold text-slate-700 flex items-center gap-1">
                    <Clock size={11} className="text-teal-700" />
                    <span>Arrival Time *</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const now = new Date();
                      const pad = (n: number) => String(n).padStart(2, '0');
                      const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
                      updateField('arrivalTime', timeStr);
                      const d = data.arrivalDate || (data.arrivalDateTime ? data.arrivalDateTime.split(/[ T]/)[0] : `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`);
                      updateField('arrivalDateTime', `${d} ${timeStr}`);
                    }}
                    className="text-[9px] font-bold text-teal-700 hover:underline cursor-pointer"
                  >
                    Now
                  </button>
                </div>
                <input
                  type="time"
                  className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-900 cursor-pointer focus:outline-none focus:ring-1 focus:ring-teal-600"
                  value={data.arrivalTime || (data.arrivalDateTime && data.arrivalDateTime.includes(':') ? (data.arrivalDateTime.split(/[ T]/)[1] || '').substring(0, 5) : '')}
                  onChange={e => {
                    const val = e.target.value;
                    updateField('arrivalTime', val);
                    const d = data.arrivalDate || (data.arrivalDateTime ? data.arrivalDateTime.split(/[ T]/)[0] : '');
                    if (d) updateField('arrivalDateTime', `${d} ${val}`);
                  }}
                  onClick={e => {
                    try { (e.target as any).showPicker?.(); } catch (_) {}
                  }}
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Mode of Arrival</label>
              <select
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600"
                value={data.modeOfArrival || ''}
                onChange={e => updateField('modeOfArrival', e.target.value)}
              >
                <option value="">Select Mode of Arrival...</option>
                <option value="108 Ambulance">108 Ambulance</option>
                <option value="Private Ambulance">Private Ambulance</option>
                <option value="Police Vehicle">Police Vehicle</option>
                <option value="Personal Car / Auto">Personal Car / Auto</option>
                <option value="Walk-in / Attender Accompanied">Walk-in / Attender Accompanied</option>
              </select>
            </div>
          </div>

          {/* Brought by & Police Intimation Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2.5">
              <span className="text-xs font-bold text-slate-800 uppercase">Brought By / Informant Details</span>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Brought By Name</label>
                  <input
                    type="text"
                    placeholder="Relative / Passerby / Officer"
                    className="w-full px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs"
                    value={data.broughtBy || ''}
                    onChange={e => updateField('broughtBy', e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Relationship</label>
                  <input
                    type="text"
                    placeholder="e.g. Brother / 108 EMT"
                    className="w-full px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs"
                    value={data.relationship || ''}
                    onChange={e => updateField('relationship', e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Father / Husband Name</label>
                <input
                  type="text"
                  placeholder="Guardian / Spouse Name"
                  className="w-full px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs"
                  value={data.guardianName || (admission?.patient?.guardianName || '')}
                  onChange={e => updateField('guardianName', e.target.value)}
                />
              </div>
            </div>

            <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 uppercase">Police Station Intimation</span>
                <label className="flex items-center gap-1.5 cursor-pointer text-xs font-bold text-red-700">
                  <input
                    type="checkbox"
                    className="rounded text-red-600 focus:ring-0"
                    checked={!!data.isPoliceInformed}
                    onChange={e => updateField('isPoliceInformed', e.target.checked)}
                  />
                  <span>Police Informed</span>
                </label>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Jurisdictional Police Station</label>
                <input
                  type="text"
                  placeholder="e.g. B-1 City Police Station / Law & Order"
                  className="w-full px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs font-semibold"
                  value={data.policeStation || ''}
                  onChange={e => updateField('policeStation', e.target.value)}
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5 flex items-center gap-1">
                    <Calendar size={10} className="text-teal-700" />
                    <span>Intimation Date</span>
                  </label>
                  <input
                    type="date"
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs cursor-pointer"
                    value={data.policeIntimationDateOnly || (data.policeIntimationDate ? data.policeIntimationDate.split(/[ T]/)[0] : '')}
                    onChange={e => {
                      const val = e.target.value;
                      updateField('policeIntimationDateOnly', val);
                      const t = data.policeIntimationTime || '00:00';
                      updateField('policeIntimationDate', val ? `${val} ${t}` : '');
                    }}
                    onClick={e => { try { (e.target as any).showPicker?.(); } catch (_) {} }}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5 flex items-center gap-1">
                    <Clock size={10} className="text-teal-700" />
                    <span>Intimation Time</span>
                  </label>
                  <input
                    type="time"
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs cursor-pointer"
                    value={data.policeIntimationTime || (data.policeIntimationDate && data.policeIntimationDate.includes(':') ? (data.policeIntimationDate.split(/[ T]/)[1] || '').substring(0, 5) : '')}
                    onChange={e => {
                      const val = e.target.value;
                      updateField('policeIntimationTime', val);
                      const d = data.policeIntimationDateOnly || '';
                      if (d) updateField('policeIntimationDate', `${d} ${val}`);
                    }}
                    onClick={e => { try { (e.target as any).showPicker?.(); } catch (_) {} }}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Intimated Foil No.</label>
                  <input
                    type="text"
                    placeholder="FOIL-9921"
                    className="w-full px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs font-mono"
                    value={data.foilNumber || ''}
                    onChange={e => updateField('foilNumber', e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Incident Type & Physical Identification Marks */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2">
              <span className="text-xs font-bold text-slate-800 uppercase">Type & Site of Accident</span>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Emergency / Incident Type</label>
                <select
                  className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900"
                  value={data.emergencyType || ''}
                  onChange={e => updateField('emergencyType', e.target.value)}
                >
                  <option value="">Select Emergency Type...</option>
                  <option value="Road Traffic Accident (RTA)">Road Traffic Accident (RTA)</option>
                  <option value="Physical Assault / Blunt Injury">Physical Assault / Blunt Injury</option>
                  <option value="Fall from Height">Fall from Height</option>
                  <option value="Poisoning / Substance Ingestion">Poisoning / Substance Ingestion</option>
                  <option value="Snake Bite / Envenomation">Snake Bite / Envenomation</option>
                  <option value="Burns / Thermal Injury">Burns / Thermal Injury</option>
                  <option value="Industrial / Workplace Injury">Industrial / Workplace Injury</option>
                  <option value="Other Accidental Trauma">Other Accidental Trauma</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Site of Accident</label>
                  <input
                    type="text"
                    placeholder="e.g. Main Highway / Junction"
                    className="w-full px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs"
                    value={data.siteOfAccident || ''}
                    onChange={e => updateField('siteOfAccident', e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Landmark</label>
                  <input
                    type="text"
                    placeholder="Near Bus Stand / Signal"
                    className="w-full px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs"
                    value={data.landmark || ''}
                    onChange={e => updateField('landmark', e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Mechanism of Injury (Brief Statement)</label>
                <input
                  type="text"
                  placeholder="e.g. Alleged hit by four-wheeler while riding two-wheeler"
                  className="w-full px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs font-semibold text-slate-800"
                  value={data.mechanismOfInjury || ''}
                  onChange={e => updateField('mechanismOfInjury', e.target.value)}
                />
              </div>
            </div>

            <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2">
              <span className="text-xs font-bold text-slate-800 uppercase">Identification Marks (2 Required for MLC)</span>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Mark 1 (Mole / Scar / Deformity)</label>
                <input
                  type="text"
                  placeholder="e.g. Dark mole 0.5cm over right collarbone"
                  className="w-full px-2 py-1.5 bg-slate-50 border border-slate-300 rounded text-xs text-slate-900"
                  value={data.mark1 || ''}
                  onChange={e => updateField('mark1', e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Mark 2 (Mole / Scar / Deformity)</label>
                <input
                  type="text"
                  placeholder="e.g. Linear surgical scar 4cm over left knee"
                  className="w-full px-2 py-1.5 bg-slate-50 border border-slate-300 rounded text-xs text-slate-900"
                  value={data.mark2 || ''}
                  onChange={e => updateField('mark2', e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Injury Opinion</label>
                  <select
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-bold text-red-800"
                    value={data.injuryNature || ''}
                    onChange={e => updateField('injuryNature', e.target.value)}
                  >
                    <option value="">Select Injury Opinion...</option>
                    <option value="GRIEVOUS">GRIEVOUS</option>
                    <option value="SIMPLE">SIMPLE</option>
                    <option value="RESERVED">OPINION RESERVED</option>
                  </select>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="block text-[10px] font-bold text-slate-600">Doctor Council Reg. No.</label>
                    {admission?.doctor?.licenseNumber && !data.doctorRegNo && (
                      <button
                        type="button"
                        onClick={() => updateField('doctorRegNo', admission.doctor.licenseNumber)}
                        className="text-[9px] text-teal-700 font-bold hover:underline"
                      >
                        Auto-fill DB
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    placeholder="e.g. TNMC-88214"
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-mono font-bold"
                    value={data.doctorRegNo || (admission?.doctor?.licenseNumber || '')}
                    onChange={e => updateField('doctorRegNo', e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Injuries Sustained Multi-line */}
          <div className="p-4 bg-white border border-slate-200 rounded-lg space-y-2">
            <label className="block text-xs font-bold text-slate-800 uppercase">
              Wound & Injuries Sustained (Location, Dimensions, Depth, Bleeding)
            </label>
            <textarea
              className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs min-h-[90px] focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600 font-mono"
              placeholder="1. Lacerated wound 4cm x 1cm over right forehead with active bleeding&#10;2. Multiple abrasions over right shoulder&#10;3. Tenderness and abnormal mobility over right lower limb"
              value={data.injuries || ''}
              onChange={e => updateField('injuries', e.target.value)}
            />
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // POLICE_INTIMATION: POLICE INTIMATION FOIL
    // -------------------------------------------------------------------------
    case 'POLICE_INTIMATION': {
      return (
        <div className="space-y-2">
          <div className="px-3 py-1.5 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-900 leading-relaxed">
            <strong>Statutory Police Station Intimation:</strong> Dispatched to jurisdictional police station for MLC registration, dying declaration intimation, and post-mortem requisitions.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">A.R. Number *</label>
              <input
                type="text"
                placeholder="AR/2026/014"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-mono font-bold"
                value={data.arNumber || `AR/${new Date().getFullYear()}/001`}
                onChange={e => updateField('arNumber', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Intimated Foil Number *</label>
              <input
                type="text"
                placeholder="FOIL-2026-001"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-mono font-bold"
                value={data.foilNumber || `FOIL-${new Date().getFullYear()}-01`}
                onChange={e => updateField('foilNumber', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Jurisdictional Police Station *</label>
              <input
                type="text"
                placeholder="Name of Police Station"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold"
                value={data.policeStation || ''}
                onChange={e => updateField('policeStation', e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2">
              <span className="text-xs font-bold text-slate-800 uppercase">Incident Parameters</span>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Occurred At (Site of Accident)</label>
                <input
                  type="text"
                  placeholder="Incident Location"
                  className="w-full px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs"
                  value={data.siteOfAccident || ''}
                  onChange={e => updateField('siteOfAccident', e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="block text-[10px] font-bold text-slate-600 flex items-center gap-1">
                      <Clock size={11} className="text-orange-600" />
                      <span>Incident Time *</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const now = new Date();
                        const pad = (n: number) => String(n).padStart(2, '0');
                        updateField('incidentTime', `${pad(now.getHours())}:${pad(now.getMinutes())}`);
                      }}
                      className="text-[9px] font-bold text-teal-700 hover:underline cursor-pointer"
                    >
                      Now
                    </button>
                  </div>
                  <input
                    type="time"
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-900 cursor-pointer focus:outline-none focus:ring-1 focus:ring-teal-600"
                    value={data.incidentTime || ''}
                    onChange={e => updateField('incidentTime', e.target.value)}
                    onClick={e => {
                      try { (e.target as any).showPicker?.(); } catch (_) {}
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Patient Occupation</label>
                  <input
                    type="text"
                    placeholder="e.g. Driver / Employee"
                    className="w-full px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs"
                    value={data.occupation || ''}
                    onChange={e => updateField('occupation', e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Alleged Cause / History</label>
                <input
                  type="text"
                  placeholder="Alleged history of RTA / assault / trauma"
                  className="w-full px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs font-semibold"
                  value={data.mechanismOfInjury || ''}
                  onChange={e => updateField('mechanismOfInjury', e.target.value)}
                />
              </div>
            </div>

            <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2">
              <span className="text-xs font-bold text-slate-800 uppercase">Statutory Classifications</span>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Nature of Injury</label>
                <select
                  className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-red-800"
                  value={data.injuryNature || ''}
                  onChange={e => updateField('injuryNature', e.target.value)}
                >
                  <option value="">Select Nature of Injury...</option>
                  <option value="GRIEVOUS">Grievous Injury</option>
                  <option value="SIMPLE">Simple Injury</option>
                  <option value="RESERVED">Opinion Reserved</option>
                </select>
              </div>
              <div className="pt-2">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-red-700">
                  <input
                    type="checkbox"
                    className="rounded text-red-600 focus:ring-0"
                    checked={data.isDyingDeclaration || false}
                    onChange={e => updateField('isDyingDeclaration', e.target.checked)}
                  />
                  <span>Dying Declaration Required (Patient Critical)</span>
                </label>
              </div>
              <div className="pt-2">
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Receiving Police Officer Name & Rank</label>
                <input
                  type="text"
                  placeholder="e.g. HC 1042 / Sub-Inspector"
                  className="w-full px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs font-semibold"
                  value={data.receivingOfficer || ''}
                  onChange={e => updateField('receivingOfficer', e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // WOUND_CERTIFICATE: MEDICO-LEGAL WOUND CERTIFICATE
    // -------------------------------------------------------------------------
    case 'WOUND_CERTIFICATE': {
      return (
        <div className="space-y-2">
          <div className="px-3 py-1.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-950 leading-relaxed">
            <strong>Official Medico-Legal Wound Certificate:</strong> Issued under official medical council seal for court proceedings, FIR investigations, and insurance verification.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Accompanied By *</label>
              <input
                type="text"
                placeholder="Relative / Police Constable"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold"
                value={data.broughtBy || (admission?.patient?.guardianName || '')}
                onChange={e => updateField('broughtBy', e.target.value)}
              />
            </div>
            {/* Separate Calendar & Clock for Incident Date & Time */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold text-slate-700 flex items-center gap-1">
                    <Calendar size={11} className="text-red-700" />
                    <span>Incident Date *</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const now = new Date();
                      const pad = (n: number) => String(n).padStart(2, '0');
                      updateField('incidentDate', `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`);
                    }}
                    className="text-[9px] font-bold text-teal-700 hover:underline cursor-pointer"
                  >
                    Today
                  </button>
                </div>
                <input
                  type="date"
                  className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-900 cursor-pointer focus:outline-none focus:ring-1 focus:ring-teal-600"
                  value={data.incidentDate ? data.incidentDate.split(/[ T]/)[0] : ''}
                  onChange={e => updateField('incidentDate', e.target.value)}
                  onClick={e => {
                    try { (e.target as any).showPicker?.(); } catch (_) {}
                  }}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold text-slate-700 flex items-center gap-1">
                    <Clock size={11} className="text-red-700" />
                    <span>Incident Time *</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const now = new Date();
                      const pad = (n: number) => String(n).padStart(2, '0');
                      updateField('incidentTime', `${pad(now.getHours())}:${pad(now.getMinutes())}`);
                    }}
                    className="text-[9px] font-bold text-teal-700 hover:underline cursor-pointer"
                  >
                    Now
                  </button>
                </div>
                <input
                  type="time"
                  className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-900 cursor-pointer focus:outline-none focus:ring-1 focus:ring-teal-600"
                  value={data.incidentTime || (data.incidentDate && data.incidentDate.includes('T') ? (data.incidentDate.split('T')[1] || '').substring(0, 5) : '')}
                  onChange={e => updateField('incidentTime', e.target.value)}
                  onClick={e => {
                    try { (e.target as any).showPicker?.(); } catch (_) {}
                  }}
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Medical Opinion *</label>
              <select
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-red-800"
                value={data.injuryNature || ''}
                onChange={e => updateField('injuryNature', e.target.value)}
              >
                <option value="">Select Medical Opinion...</option>
                <option value="GRIEVOUS">GRIEVOUS INJURY</option>
                <option value="SIMPLE">SIMPLE INJURY</option>
                <option value="RESERVED">OPINION RESERVED (Awaiting X-Ray / CT)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Identification Mark 1</label>
              <input
                type="text"
                placeholder="e.g. Mole 0.5cm over right collarbone"
                className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs"
                value={data.mark1 || ''}
                onChange={e => updateField('mark1', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Identification Mark 2</label>
              <input
                type="text"
                placeholder="e.g. Surgical scar over right knee"
                className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs"
                value={data.mark2 || ''}
                onChange={e => updateField('mark2', e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 uppercase mb-1">
              Detailed List of Wounds & Injuries (Length, Width, Depth, Bone Involvement, Weapon Impact)
            </label>
            <textarea
              className="w-full p-3 bg-white border border-slate-300 rounded-lg text-xs font-mono min-h-[120px] focus:outline-none focus:ring-1 focus:ring-teal-600"
              placeholder="1. Laceration 5cm x 1.5cm x bone deep over right frontal bone. Margins irregular.&#10;2. Compound fracture right tibia middle 1/3rd with abnormal mobility and crepitus."
              value={data.injuries || ''}
              onChange={e => updateField('injuries', e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold text-slate-700">Examining Medical Officer Name</label>
                {admission?.doctor?.licenseNumber && (
                  <button
                    type="button"
                    onClick={() => {
                      const dFull = `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim();
                      updateField('doctorName', dFull);
                      updateField('doctorRegNo', admission.doctor.licenseNumber);
                    }}
                    className="text-[10px] text-teal-700 font-bold hover:underline cursor-pointer"
                  >
                    ★ Use Admitting Doctor
                  </button>
                )}
              </div>
              <input
                type="text"
                list="active-doctors-list"
                placeholder="Dr. Consultant Surgeon"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold"
                value={data.doctorName || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim() : '')}
                onChange={e => {
                  const val = e.target.value;
                  updateField('doctorName', val);
                  const matched = doctors.find(d => `Dr. ${d.firstName} ${d.lastName || ''}`.trim().toLowerCase() === val.trim().toLowerCase())
                    || (admission?.doctor && `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim().toLowerCase() === val.trim().toLowerCase() ? admission.doctor : null);
                  if (matched?.licenseNumber) {
                    updateField('doctorRegNo', matched.licenseNumber);
                  }
                }}
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold text-slate-700">Doctor Council Registration No. *</label>
                {data.doctorRegNo && (
                  <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                    ✓ Fetched from DB
                  </span>
                )}
              </div>
              <input
                type="text"
                placeholder="e.g. TNMC Reg No: 88401"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-mono font-bold"
                value={data.doctorRegNo || (admission?.doctor?.licenseNumber || '')}
                onChange={e => updateField('doctorRegNo', e.target.value)}
              />
            </div>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // RH/000, RH/005A, RH/005B: EMERGENCY INITIAL ASSESSMENT FORMS
    // -------------------------------------------------------------------------
    case 'RH/040': {
      return (
        <div className="space-y-2">
          <div className="px-3 py-1.5 bg-purple-50 border border-purple-200 rounded-lg text-xs text-purple-950">
            <strong>DAMA / LAMA Exit Declaration:</strong> Statutory medical record safeguarding hospital and treating physicians when a patient elects to leave prematurely against clinical advice.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-white border border-slate-200 rounded-lg space-y-3">
              <h4 className="text-xs font-bold text-slate-800 uppercase">Reason for Premature Departure</h4>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Reason for DAMA / LAMA *</label>
                <textarea
                  className="w-full p-2.5 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900 min-h-[60px]"
                  value={data.damaReason || ''}
                  onChange={e => updateField('damaReason', e.target.value)}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Current Clinical Condition / Diagnosis</label>
                <input
                  type="text"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded text-xs text-slate-800"
                  value={data.diagnosis || ''}
                  onChange={e => updateField('diagnosis', e.target.value)}
                />
              </div>
            </div>

            <div className="p-4 bg-white border border-slate-200 rounded-lg space-y-3">
              <h4 className="text-xs font-bold text-slate-800 uppercase">Invasive Lines Removal Check</h4>
              <div className="space-y-2 text-xs font-semibold text-slate-800">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={data.venflonRemoved !== false}
                    onChange={() => toggleCheck('venflonRemoved')}
                    className="rounded text-teal-700"
                  />
                  <span>Peripheral IV Cannula (Venflon) Removed</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={data.catheterRemoved !== false}
                    onChange={() => toggleCheck('catheterRemoved')}
                    className="rounded text-teal-700"
                  />
                  <span>Urinary Catheter (Foleys) Removed</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={data.rylesTubeRemoved !== false}
                    onChange={() => toggleCheck('rylesTubeRemoved')}
                    className="rounded text-teal-700"
                  />
                  <span>Nasogastric (Ryle&apos;s) Tube Removed</span>
                </label>
              </div>

              <div className="pt-2">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Signatory / Patient Representative</label>
                <input
                  type="text"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs text-slate-800"
                  value={data.signatoryName || ''}
                  onChange={e => updateField('signatoryName', e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Clinical State at Departure (Reflects in Preview)</label>
              <textarea
                className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs min-h-[75px]"
                value={data.notes || ''}
                onChange={e => updateField('notes', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Emergency Counseling Directives</label>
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
    // RH/001_CARD: ADMISSION CARD - IP (FACE SHEET)
    // -------------------------------------------------------------------------

    default:
      return null;
  }
}
