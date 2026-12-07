import React from 'react';
import { CheckCircle2, UserCheck } from 'lucide-react';
import { toast } from 'sonner';

export interface RH019WHOChecklistViewProps {
  data: Record<string, any>;
  updateField: (key: string, value: any) => void;
  setData: React.Dispatch<React.SetStateAction<Record<string, any>>>;
  toggleCheck: (key: string) => void;
  selectAllInGroup: (keys: string[], targetVal?: boolean) => void;
  admission?: any;
  doctors?: any[];
  nurses?: any[];
}

export default function RH019WHOChecklistView({
  data,
  updateField,
  setData,
  toggleCheck,
  selectAllInGroup,
  admission,
  doctors = [],
  nurses = []
}: RH019WHOChecklistViewProps) {
      const signInKeys = [
        'signIn_idConfirmed', 'signIn_siteMarked', 'signIn_safetyCheck',
        'signIn_pulseOx', 'signIn_allergyAssessed', 'signIn_airwayRisk', 'signIn_bloodLossRisk'
      ];
      const timeOutKeys = [
        'timeOut_teamIntro', 'timeOut_confirmIdentity', 'timeOut_abxGiven',
        'timeOut_surgeonReview', 'timeOut_anaesthesiaReview', 'timeOut_nursingReview', 'timeOut_imagingDisplayed'
      ];
      const signOutKeys = [
        'signOut_procedureRecorded', 'signOut_countsCorrect', 'signOut_specimenLabelled',
        'signOut_equipmentIssues', 'signOut_recoveryKeyConcerns', 'signOut_postOpVitalsOk'
      ];

      return (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                selectAllInGroup([...signInKeys, ...timeOutKeys, ...signOutKeys], true);
                toast.success('All 20 surgical checklist items verified & completed!');
              }}
              className="px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white rounded font-bold text-xs shadow-2xs transition cursor-pointer flex items-center gap-1.5"
            >
              <CheckCircle2 size={13} />
              <span>Fast-Track All Completed</span>
            </button>
          </div>

          {/* 3 Chronological Clinical Phases Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Phase 1: SIGN IN */}
            <div className="border border-blue-200 rounded-lg bg-blue-50/20 overflow-hidden shadow-2xs flex flex-col">
              <div className="bg-blue-700 text-white px-3.5 py-2.5 flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-xs">1. SIGN IN</h4>
                  <p className="text-[10px] text-blue-200">Before Induction of Anaesthesia</p>
                </div>
                <button
                  type="button"
                  onClick={() => selectAllInGroup(signInKeys, true)}
                  className="text-[10px] px-2 py-0.5 bg-blue-800 hover:bg-blue-900 rounded font-semibold text-white transition cursor-pointer"
                >
                  ✓ All
                </button>
              </div>

              <div className="p-3.5 space-y-2 text-xs flex-1">
                {[
                  { key: 'signIn_idConfirmed', title: 'Identity & Consent', desc: 'Patient identity, surgical site, procedure & informed consent verified' },
                  { key: 'signIn_siteMarked', title: 'Site Marked', desc: 'Surgical site marked with permanent marker or N/A' },
                  { key: 'signIn_safetyCheck', title: 'Safety Inspection', desc: 'Anaesthesia machine & medication safety check completed' },
                  { key: 'signIn_pulseOx', title: 'Pulse Oximeter', desc: 'Pulse oximeter on patient and functioning properly' },
                  { key: 'signIn_allergyAssessed', title: 'Allergy Check', desc: 'Known drug allergies verified with patient record' },
                  { key: 'signIn_airwayRisk', title: 'Airway / Aspiration', desc: 'Difficult airway & aspiration risk assessed & equipment ready' },
                  { key: 'signIn_bloodLossRisk', title: 'Blood Loss Risk', desc: 'Risk of >500ml blood loss assessed; IV access & fluids ready' }
                ].map(item => (
                  <label
                    key={item.key}
                    className={`flex items-start gap-2.5 p-2 rounded border cursor-pointer transition ${
                      data[item.key] ? 'bg-blue-50 border-blue-300 text-blue-950 font-medium' : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={!!data[item.key]}
                      onChange={() => toggleCheck(item.key)}
                      className="mt-0.5 rounded text-blue-700 focus:ring-blue-600 cursor-pointer"
                    />
                    <div className="leading-tight">
                      <div className="font-bold text-xs text-slate-900">{item.title}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">{item.desc}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Phase 2: TIME OUT */}
            <div className="border border-amber-200 rounded-lg bg-amber-50/20 overflow-hidden shadow-2xs flex flex-col">
              <div className="bg-amber-600 text-white px-3.5 py-2.5 flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-xs">2. TIME OUT</h4>
                  <p className="text-[10px] text-amber-100">Before Skin Incision</p>
                </div>
                <button
                  type="button"
                  onClick={() => selectAllInGroup(timeOutKeys, true)}
                  className="text-[10px] px-2 py-0.5 bg-amber-700 hover:bg-amber-800 rounded font-semibold text-white transition cursor-pointer"
                >
                  ✓ All
                </button>
              </div>

              <div className="p-3.5 space-y-2 text-xs flex-1">
                {[
                  { key: 'timeOut_teamIntro', title: 'Team Introduction', desc: 'All team members introduced by name & operative role' },
                  { key: 'timeOut_confirmIdentity', title: 'Patient & Site', desc: 'Surgeon, Anaesthetist & Nurse verbally confirm Patient, Site & Procedure' },
                  { key: 'timeOut_abxGiven', title: 'Antibiotic Prophylaxis', desc: 'Prophylactic antibiotics administered within last 60 minutes' },
                  { key: 'timeOut_surgeonReview', title: 'Surgeon Review', desc: 'Critical non-routine steps, duration & anticipated blood loss reviewed' },
                  { key: 'timeOut_anaesthesiaReview', title: 'Anaesthesia Review', desc: 'Patient-specific concerns & resuscitation plan reviewed' },
                  { key: 'timeOut_nursingReview', title: 'Nursing Review', desc: 'Sterility indicators confirmed, equipment & implant readiness verified' },
                  { key: 'timeOut_imagingDisplayed', title: 'Imaging Displayed', desc: 'Essential diagnostic CT/MRI/X-Ray imaging displayed on OT monitor' }
                ].map(item => (
                  <label
                    key={item.key}
                    className={`flex items-start gap-2.5 p-2 rounded border cursor-pointer transition ${
                      data[item.key] ? 'bg-amber-50 border-amber-300 text-amber-950 font-medium' : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={!!data[item.key]}
                      onChange={() => toggleCheck(item.key)}
                      className="mt-0.5 rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                    />
                    <div className="leading-tight">
                      <div className="font-bold text-xs text-slate-900">{item.title}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">{item.desc}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Phase 3: SIGN OUT */}
            <div className="border border-emerald-200 rounded-lg bg-emerald-50/20 overflow-hidden shadow-2xs flex flex-col">
              <div className="bg-emerald-700 text-white px-3.5 py-2.5 flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-xs">3. SIGN OUT</h4>
                  <p className="text-[10px] text-emerald-100">Before Patient Leaves OT</p>
                </div>
                <button
                  type="button"
                  onClick={() => selectAllInGroup(signOutKeys, true)}
                  className="text-[10px] px-2 py-0.5 bg-emerald-800 hover:bg-emerald-900 rounded font-semibold text-white transition cursor-pointer"
                >
                  ✓ All
                </button>
              </div>

              <div className="p-3.5 space-y-2 text-xs flex-1">
                {[
                  { key: 'signOut_procedureRecorded', title: 'Procedure Recorded', desc: 'Name of the executed surgical procedure verbally confirmed & logged' },
                  { key: 'signOut_countsCorrect', title: 'Sponge & Needle Count', desc: 'Sponge, needle, gauze and instrument counts verified as correct' },
                  { key: 'signOut_specimenLabelled', title: 'Specimen Labelling', desc: 'Pathology specimen labelled with patient name, UHID and site' },
                  { key: 'signOut_equipmentIssues', title: 'Equipment Inspection', desc: 'Any equipment malfunctions or issues addressed' },
                  { key: 'signOut_recoveryKeyConcerns', title: 'PACU Handover', desc: 'Surgeon, Anaesthetist & Nurse review recovery & airway concerns' },
                  { key: 'signOut_postOpVitalsOk', title: 'Vitals Stable', desc: 'Immediate post-operative vital signs stable before transfer to PACU' }
                ].map(item => (
                  <label
                    key={item.key}
                    className={`flex items-start gap-2.5 p-2 rounded border cursor-pointer transition ${
                      data[item.key] ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-medium' : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={!!data[item.key]}
                      onChange={() => toggleCheck(item.key)}
                      className="mt-0.5 rounded text-emerald-700 focus:ring-emerald-600 cursor-pointer"
                    />
                    <div className="leading-tight">
                      <div className="font-bold text-xs text-slate-900">{item.title}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">{item.desc}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Surgical Team Credentials Card */}
          <div className="p-4 bg-slate-50 border border-slate-300 rounded-lg space-y-3">
            <h4 className="text-xs font-bold text-slate-800 uppercase flex items-center gap-1.5">
              <UserCheck size={14} className="text-teal-700" />
              <span>Surgical Operating Team Sign-off</span>
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Operating Surgeon</label>
                <select
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-600 cursor-pointer"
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
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Anaesthesiologist</label>
                <select
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-600 cursor-pointer"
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

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Scrub / OT Staff Nurse</label>
                <select
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-600 cursor-pointer"
                  value={data.scrubNurseName || ''}
                  onChange={e => updateField('scrubNurseName', e.target.value)}
                >
                  <option value="">Select Scrub / OT Nurse...</option>
                  {nurses.map(n => {
                    const nName = `${n.firstName} ${n.lastName || ''}`.trim();
                    return (
                      <option key={n.id} value={`${nName} (Staff Nurse)`}>
                        {nName} (Staff Nurse)
                      </option>
                    );
                  })}
                  <option value="Scrub Staff Nurse / Duty OT Nurse">Scrub Staff Nurse / Duty OT Nurse</option>
                  <option value="OT In-Charge Nurse">OT In-Charge Nurse</option>
                  {data.scrubNurseName && !nurses.some(n => `${n.firstName} ${n.lastName || ''}`.trim() === data.scrubNurseName || `${n.firstName} ${n.lastName || ''} (Staff Nurse)`.trim() === data.scrubNurseName) && (
                    <option value={data.scrubNurseName}>{data.scrubNurseName}</option>
                  )}
                </select>
              </div>
            </div>
          </div>
        </div>
      );
}
