'use client';

import React, { useState, useEffect } from 'react';
import { FileText, Clock, Plus, Save, Printer, UserCheck, ShieldAlert, CheckCircle2, PenTool } from 'lucide-react';
import { toast } from 'sonner';
import { hmsStore } from '@/lib/services/store.service';
import AIAssistButton from '@/app/components/ai/AIAssistButton';
import { printStandardHospitalForm, FormPatientContext } from '@/lib/reports/form-generator';
import { HospitalHeaderConfig } from '@/lib/reports/hospital-forms-registry';

export default function NotesTab({ admissionId, admission }: { admissionId: string; admission?: any }) {
  const [activeSubTab, setActiveSubTab] = useState<'INITIAL_ASSESSMENT' | 'SHIFT_NOTES'>('INITIAL_ASSESSMENT');
  const [notes, setNotes] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [hospitalBranding, setHospitalBranding] = useState<HospitalHeaderConfig | undefined>(undefined);

  // New Note Form State
  const [newNote, setNewNote] = useState('');
  const [recordedBy, setRecordedBy] = useState('');
  const [shift, setShift] = useState<'MORNING' | 'EVENING' | 'NIGHT'>('MORNING');
  const [interventions, setInterventions] = useState('');
  const [patientResponse, setPatientResponse] = useState('');

  // Active Staff Nurses for dropdowns
  const [nurses, setNurses] = useState<any[]>([]);

  useEffect(() => {
    // Fetch active nurses only (filtered by NURSE role)
    fetch('/api/employees?type=NURSE&status=ACTIVE&limit=100')
      .then(r => r.json())
      .then(res => {
        if (res.success && Array.isArray(res.data)) {
          const onlyNurses = res.data.filter((e: any) => e.employeeType === 'NURSE');
          setNurses(onlyNurses.length > 0 ? onlyNurses : res.data);
        }
      })
      .catch(() => {});
  }, []);

  const initialCleanAssessment = {
    arrivalMode: '',
    accompaniedBy: '',
    gcs: '',
    painScore: '',
    temp: '',
    pulse: '',
    bp: '',
    rr: '',
    spo2: '',
    fallScore: '',
    fallRisk: '',
    bradenScore: '',
    bradenRisk: '',
    allergies: '',
    prosthesis: '',
    carePlan: ''
  };

  // Nursing Initial Assessment (RH/008) State - all fields clear on initial entry
  const [assessment, setAssessment] = useState(initialCleanAssessment);

  const handleClearAssessment = () => {
    setAssessment(initialCleanAssessment);
    toast.info('All assessment fields cleared');
  };
  const [savingAssessment, setSavingAssessment] = useState(false);

  useEffect(() => {
    fetch('/api/hospital/branding')
      .then(r => r.json())
      .then(res => {
        if (res.success && res.data) {
          setHospitalBranding({
            hospitalName: res.data.hospitalName,
            hospitalTamilName: res.data.hospitalName === 'SARASWATHI HOSPITAL' ? 'சரஸ்வதி மருத்துவமனை' : '',
            addressLine1: res.data.address || '',
            addressLine2: '',
            phone1: res.data.phone || '',
            phone2: res.data.emergencyPhone || '',
            email: res.data.email || '',
            nabhText: res.data.nabhStatus || 'NABH PRE-ACCREDITED',
            tagline: res.data.subTitle || '',
            logoUrl: res.data.logoUrl || ''
          });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const cacheKey = `admission_notes_${admissionId}`;
    const cached = hmsStore.get<any[]>(cacheKey);
    if (cached) {
      setNotes(cached);
    }
    fetchNotes();
    fetchAssessment();
  }, [admissionId]);

  const templates = [
    "Patient is stable, alert, and oriented to time, place, and person.",
    "Slept well throughout the shift. No complaints of pain or nausea.",
    "Mild pain reported at surgical site; analgesic administered as ordered.",
    "Vital signs monitored and found within target limits. Chest clear.",
    "Tolerating prescribed oral intake well. No abdominal distension.",
    "Wound surgical dressing inspected; clean, dry, and intact.",
    "Ambulated in the room with minimal nurse assistance.",
    "IV line patent and functional; no local erythema or extravasation."
  ];

  const applyTemplate = (t: string) => {
    setNewNote(prev => prev ? prev + " " + t : t);
  };

  const fetchNotes = async () => {
    try {
      const res = await fetch(`/api/ip/admissions/${admissionId}/notes`);
      if (!res.ok) throw new Error('Failed to fetch notes');
      const data = await res.json();
      const notesArr = Array.isArray(data) ? data : [];
      setNotes(notesArr);
      hmsStore.set(`admission_notes_${admissionId}`, notesArr, 60000);
    } catch (error) {
      console.error(error);
      setNotes([]);
    }
  };

  const fetchAssessment = async () => {
    try {
      const res = await fetch(`/api/clinical/standard-forms?admissionId=${admissionId}&formCode=RH/008`);
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data && json.data.length > 0) {
          const raw = json.data[0].formData;
          const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
          setAssessment(prev => ({ ...prev, ...parsed }));
        }
      }
    } catch (e) {
      console.warn('No existing assessment form found', e);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/ip/admissions/${admissionId}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          noteDate: new Date().toISOString(),
          noteTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          note: newNote,
          shift,
          interventions,
          patientResponse: patientResponse || 'Patient comfortable.',
          recordedBy: recordedBy || 'Staff Nurse'
        })
      });

      if (!res.ok) {
        throw new Error('Failed to add note');
      }

      setNewNote('');
      setInterventions('');
      setPatientResponse('');
      fetchNotes();
      toast.success('Shift note recorded successfully');
    } catch (error) {
      console.error(error);
      toast.error('Failed to add note');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAssessment = async () => {
    setSavingAssessment(true);
    try {
      const res = await fetch('/api/clinical/standard-forms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          formCode: 'RH/008',
          formTitle: 'NURSING INITIAL ASSESSMENT',
          admissionId,
          patientId: admission?.patientId || admission?.patient?.id,
          uhid: admission?.patient?.patientId || 'UHID',
          formData: assessment,
          status: 'COMPLETED',
          completedBy: recordedBy || 'Staff Nurse'
        })
      });

      if (res.ok) {
        toast.success('Nursing initial assessment saved successfully');
      } else {
        toast.error('Failed to save nursing assessment');
      }
    } catch (err) {
      console.error(err);
      toast.error('Error saving assessment');
    } finally {
      setSavingAssessment(false);
    }
  };

  const buildPatientContext = (): FormPatientContext => {
    return {
      patientName: `${admission?.patient?.firstName || ''} ${admission?.patient?.lastName || ''}`.trim() || 'Patient',
      age: admission?.patient?.age,
      gender: admission?.patient?.gender,
      uhid: admission?.patient?.patientId,
      ipNo: admission?.admissionNumber || admission?.id,
      wardRoom: `${admission?.ward?.wardName || 'Ward'} / Room ${admission?.roomNumber || ''} Bed ${admission?.bedNumber || ''}`,
      consultantName: admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Dr. In-Charge',
      date: new Date().toLocaleDateString('en-GB'),
      diagnosis: admission?.diagnosis || ''
    };
  };

  const handlePrintNursesNotes = () => {
    try {
      printStandardHospitalForm({
        formCode: 'RH/009',
        context: buildPatientContext(),
        hospitalConfig: hospitalBranding,
        customData: {
          notes
        }
      });
      toast.success('Printing RH/009: Nurses Notes');
    } catch (err: any) {
      toast.error('Print failed: ' + err.message);
    }
  };

  const handlePrintNursingAssessment = () => {
    try {
      printStandardHospitalForm({
        formCode: 'RH/008',
        context: buildPatientContext(),
        hospitalConfig: hospitalBranding,
        customData: {
          assessment
        }
      });
      toast.success('Printing RH/008: Nursing Initial Assessment');
    } catch (err: any) {
      toast.error('Print failed: ' + err.message);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Bar with Sub-tabs and Print Replica Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 border border-slate-300 shadow-2xs">
        <div className="flex items-center gap-1 bg-slate-100 p-1 border border-slate-300">
          <button
            onClick={() => setActiveSubTab('INITIAL_ASSESSMENT')}
            className={`px-3 py-1.5 text-xs font-bold transition rounded-none cursor-pointer ${activeSubTab === 'INITIAL_ASSESSMENT' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-700 hover:bg-slate-200'}`}
          >
            Nursing Initial Assessment (RH/008)
          </button>
          <button
            onClick={() => setActiveSubTab('SHIFT_NOTES')}
            className={`px-3 py-1.5 text-xs font-bold transition rounded-none cursor-pointer ${activeSubTab === 'SHIFT_NOTES' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-700 hover:bg-slate-200'}`}
          >
            Nurses Shift Notes (RH/009)
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {activeSubTab === 'INITIAL_ASSESSMENT' ? (
            <button
              onClick={handlePrintNursingAssessment}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-none text-xs font-bold transition cursor-pointer shadow-2xs"
              title="Print exact replica of RH/008 Nursing Initial Assessment"
            >
              <Printer size={14} className="text-slate-600" /> Print Assessment Sheet (RH/008)
            </button>
          ) : (
            <button
              onClick={handlePrintNursesNotes}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-none text-xs font-bold transition cursor-pointer shadow-2xs"
              title="Print exact replica of RH/009 Nurses Notes Sheet"
            >
              <Printer size={14} className="text-slate-600" /> Print Nurses Notes (RH/009)
            </button>
          )}
        </div>
      </div>

      {/* VIEW 2: NURSING INITIAL ASSESSMENT (RH/008) */}
      {activeSubTab === 'INITIAL_ASSESSMENT' && (
        <div className="bg-white rounded-none border border-slate-300 shadow-2xs p-5 space-y-5">
          <div className="border-b border-slate-300 pb-3 flex justify-between items-center flex-wrap gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                NABH Nursing Initial Assessment Form (RH/008)
              </h3>
              <p className="text-xs text-slate-500">
                Completed within 30 minutes of admission. Maps directly to the official printable case record.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1 bg-slate-100 border border-slate-300 px-2 py-1">
                <label className="text-[10px] font-bold text-slate-700 uppercase">Assessing Nurse:</label>
                <select
                  className="text-xs font-bold text-slate-900 bg-white border border-slate-300 px-1.5 py-0.5 outline-none cursor-pointer"
                  value={recordedBy}
                  onChange={e => setRecordedBy(e.target.value)}
                >
                  <option value="">Select Staff Nurse...</option>
                  {nurses.map(n => {
                    const nurseFull = `${n.firstName} ${n.lastName || ''}`.trim();
                    return (
                      <option key={n.id} value={nurseFull}>
                        {nurseFull} (Staff Nurse)
                      </option>
                    );
                  })}
                  <option value="Staff Nurse / Duty Nurse">Staff Nurse / Duty Nurse</option>
                </select>
              </div>
              <button
                type="button"
                onClick={handleClearAssessment}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 text-xs font-bold transition cursor-pointer"
                title="Clear all fields to start fresh"
              >
                Clear All Fields
              </button>
              <button
                onClick={handleSaveAssessment}
                disabled={savingAssessment}
                className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-none text-xs font-bold hover:bg-blue-700 transition cursor-pointer shadow-2xs disabled:opacity-50"
              >
                <Save size={14} /> {savingAssessment ? 'Saving...' : 'Save Assessment Form'}
              </button>
            </div>
          </div>

          {/* Section 1: Arrival & Orientation */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider bg-slate-100 p-2 border border-slate-300">
              1. Admission Status & Mode of Arrival
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Mode of Arrival</label>
                <select
                  className="w-full p-2 border border-slate-300 rounded-none text-xs font-bold bg-white"
                  value={assessment.arrivalMode}
                  onChange={e => setAssessment({ ...assessment, arrivalMode: e.target.value })}
                >
                  <option value="">Select Mode of Arrival...</option>
                  <option value="Wheelchair">Wheelchair</option>
                  <option value="Stretcher">Stretcher</option>
                  <option value="Walking / Ambulatory">Walking / Ambulatory</option>
                  <option value="Ambulance Trolley">Ambulance Trolley</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Accompanied By</label>
                <input
                  type="text"
                  placeholder="e.g. Family / Relative / Self"
                  className="w-full p-2 border border-slate-300 rounded-none text-xs font-medium bg-white"
                  value={assessment.accompaniedBy}
                  onChange={e => setAssessment({ ...assessment, accompaniedBy: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Consciousness (GCS)</label>
                <input
                  type="text"
                  placeholder="e.g. E4 V5 M6 (15/15) or Alert"
                  className="w-full p-2 border border-slate-300 rounded-none text-xs font-medium bg-white"
                  value={assessment.gcs}
                  onChange={e => setAssessment({ ...assessment, gcs: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Pain Score (0 - 10)</label>
                <select
                  className="w-full p-2 border border-slate-300 rounded-none text-xs font-bold bg-white"
                  value={assessment.painScore}
                  onChange={e => setAssessment({ ...assessment, painScore: e.target.value })}
                >
                  <option value="">Select Pain Score...</option>
                  <option value="0">0 - No Pain</option>
                  <option value="2">2 - Mild Pain</option>
                  <option value="4">4 - Moderate Pain</option>
                  <option value="6">6 - Severe Pain</option>
                  <option value="8">8 - Very Severe</option>
                  <option value="10">10 - Worst Possible</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 2: Baseline Vitals on Arrival */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider bg-slate-100 p-2 border border-slate-300">
              2. Baseline Vitals on Arrival
            </h4>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Temp (°F)</label>
                <input
                  type="text"
                  placeholder="e.g. 98.4"
                  className="w-full p-2 border border-slate-300 rounded-none text-xs font-medium bg-white"
                  value={assessment.temp}
                  onChange={e => setAssessment({ ...assessment, temp: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Pulse (bpm)</label>
                <input
                  type="text"
                  placeholder="e.g. 76"
                  className="w-full p-2 border border-slate-300 rounded-none text-xs font-medium bg-white"
                  value={assessment.pulse}
                  onChange={e => setAssessment({ ...assessment, pulse: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">BP (mmHg)</label>
                <input
                  type="text"
                  placeholder="e.g. 120/80"
                  className="w-full p-2 border border-slate-300 rounded-none text-xs font-medium bg-white"
                  value={assessment.bp}
                  onChange={e => setAssessment({ ...assessment, bp: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Resp. Rate (/min)</label>
                <input
                  type="text"
                  placeholder="e.g. 18"
                  className="w-full p-2 border border-slate-300 rounded-none text-xs font-medium bg-white"
                  value={assessment.rr}
                  onChange={e => setAssessment({ ...assessment, rr: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">SpO2 (%)</label>
                <input
                  type="text"
                  placeholder="e.g. 98%"
                  className="w-full p-2 border border-slate-300 rounded-none text-xs font-medium bg-white"
                  value={assessment.spo2}
                  onChange={e => setAssessment({ ...assessment, spo2: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Section 3: Safety & Risk Scoring */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider bg-slate-100 p-2 border border-slate-300">
              3. Patient Safety & Clinical Risk Scales
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-3 bg-slate-50 border border-slate-300 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-slate-800">Morse Fall Risk Scale</span>
                  <span className="text-xs font-black px-2 py-0.5 bg-blue-100 text-blue-800 border border-blue-300">
                    {assessment.fallRisk}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Score (e.g. 15)"
                    className="p-1.5 border border-slate-300 text-xs font-bold bg-white"
                    value={assessment.fallScore}
                    onChange={e => setAssessment({ ...assessment, fallScore: e.target.value })}
                  />
                  <select
                    className="p-1.5 border border-slate-300 text-xs font-bold bg-white"
                    value={assessment.fallRisk}
                    onChange={e => setAssessment({ ...assessment, fallRisk: e.target.value })}
                  >
                    <option value="LOW RISK">LOW RISK (&lt; 25)</option>
                    <option value="MODERATE RISK">MODERATE RISK (25-45)</option>
                    <option value="HIGH RISK">HIGH RISK (&gt; 45)</option>
                  </select>
                </div>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-300 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-slate-800">Braden Pressure Sore Risk</span>
                  <span className="text-xs font-black px-2 py-0.5 bg-emerald-100 text-emerald-800 border border-emerald-300">
                    {assessment.bradenRisk}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Score (e.g. 21)"
                    className="p-1.5 border border-slate-300 text-xs font-bold bg-white"
                    value={assessment.bradenScore}
                    onChange={e => setAssessment({ ...assessment, bradenScore: e.target.value })}
                  />
                  <select
                    className="p-1.5 border border-slate-300 text-xs font-bold bg-white"
                    value={assessment.bradenRisk}
                    onChange={e => setAssessment({ ...assessment, bradenRisk: e.target.value })}
                  >
                    <option value="NO RISK">NO RISK (&gt; 18)</option>
                    <option value="MILD RISK">MILD RISK (15-18)</option>
                    <option value="MODERATE RISK">MODERATE RISK (13-14)</option>
                    <option value="HIGH RISK">HIGH RISK (&lt; 12)</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Allergies & Dietary Restrictions</label>
                <input
                  type="text"
                  placeholder="e.g. NKDA / Penicillin / Diabetic diet"
                  className="w-full p-2 border border-slate-300 rounded-none text-xs font-medium bg-white"
                  value={assessment.allergies}
                  onChange={e => setAssessment({ ...assessment, allergies: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Prosthesis & Belongings</label>
                <input
                  type="text"
                  placeholder="e.g. Dentures, spectacles, valuables handed to attender"
                  className="w-full p-2 border border-slate-300 rounded-none text-xs font-medium bg-white"
                  value={assessment.prosthesis}
                  onChange={e => setAssessment({ ...assessment, prosthesis: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Section 4: Nursing Care Plan */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider bg-slate-100 p-2 border border-slate-300">
              4. Inpatient Nursing Care Plan & Target Goals
            </h4>
            <textarea
              placeholder="Enter initial nursing care plan, frequency of vitals, patient goals, orientation..."
              className="w-full p-3 border border-slate-300 rounded-none text-xs font-medium min-h-[90px]"
              value={assessment.carePlan}
              onChange={e => setAssessment({ ...assessment, carePlan: e.target.value })}
            />
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-200">
            <button
              onClick={handleSaveAssessment}
              disabled={savingAssessment}
              className="flex items-center gap-1.5 px-5 py-2.5 bg-blue-600 text-white rounded-none text-xs font-bold hover:bg-blue-700 transition cursor-pointer shadow-2xs disabled:opacity-50"
            >
              <Save size={14} /> {savingAssessment ? 'Saving...' : 'Save & Link to IP Case Sheet'}
            </button>
          </div>
        </div>
      )}

      {/* VIEW 1: SHIFT NURSES NOTES (RH/009) */}
      {activeSubTab === 'SHIFT_NOTES' && (
        <div className="space-y-5">
          {/* Add Note Form */}
          <div className="bg-white rounded-none border border-slate-300 shadow-2xs overflow-hidden">
            <div className="bg-slate-200/90 px-4 py-2.5 border-b border-slate-300 flex items-center justify-between flex-wrap gap-2">
              <h4 className="font-bold text-[13px] text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <FileText size={16} className="text-blue-700" /> New Shift Nursing Observation
              </h4>
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center gap-1 bg-white border border-slate-300 px-2 py-0.5">
                  <label className="text-[10px] font-bold text-slate-600 uppercase">Shift:</label>
                  <select
                    className="text-xs font-bold text-slate-900 bg-transparent outline-none cursor-pointer"
                    value={shift}
                    onChange={e => setShift(e.target.value as any)}
                  >
                    <option value="MORNING">Morning (08:00 - 14:00)</option>
                    <option value="EVENING">Evening (14:00 - 20:00)</option>
                    <option value="NIGHT">Night (20:00 - 08:00)</option>
                  </select>
                </div>

                <div className="flex items-center gap-1 bg-white border border-slate-300 px-2 py-0.5">
                  <label className="text-[10px] font-bold text-slate-600 uppercase">Staff Nurse:</label>
                  <select
                    className="text-xs font-bold text-slate-900 bg-transparent outline-none cursor-pointer max-w-[190px]"
                    value={recordedBy}
                    onChange={e => setRecordedBy(e.target.value)}
                  >
                    <option value="">Select Staff Nurse...</option>
                    {nurses.map(n => {
                      const nurseFull = `${n.firstName} ${n.lastName || ''}`.trim();
                      return (
                        <option key={n.id} value={nurseFull}>
                          {nurseFull} (Staff Nurse)
                        </option>
                      );
                    })}
                    <option value="Staff Nurse / Duty Nurse">Staff Nurse / Duty Nurse</option>
                  </select>
                </div>
              </div>
            </div>

            <form onSubmit={handleAddNote} className="p-4 space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    1. Focus / Clinical Observation & Patient Condition
                  </label>
                  <AIAssistButton
                    fieldName="Nurse Note"
                    fieldType="GENERAL"
                    currentValue={newNote}
                    patientContext={{
                      age: admission?.patient?.age,
                      gender: admission?.patient?.gender,
                    }}
                    onApply={(text) => setNewNote(text)}
                  />
                </div>
                <textarea
                  className="w-full border border-slate-300 rounded-none p-3 text-xs font-medium text-slate-900 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder:text-slate-400 min-h-[90px] bg-slate-50/40"
                  placeholder="Describe patient status, vitals review, complaints, wound condition, or behavior..."
                  value={newNote}
                  onChange={e => setNewNote(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    2. Nursing Interventions & Treatment Administered
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., IV fluid started, dressing changed, analgesics given per MAR"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-none text-xs font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    value={interventions}
                    onChange={e => setInterventions(e.target.value)}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    3. Patient Response / Handover Status
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Pain subsided, sleeping comfortably, handover given to evening nurse"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-none text-xs font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    value={patientResponse}
                    onChange={e => setPatientResponse(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Quick Clinical Templates</p>
                <div className="flex flex-wrap gap-1.5">
                  {templates.map(t => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => applyTemplate(t)}
                      className="text-[11px] px-2.5 py-1 bg-slate-50 text-slate-700 rounded-none border border-slate-300 hover:bg-slate-200 transition-colors font-medium cursor-pointer"
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end pt-2 border-t border-slate-200">
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 bg-slate-900 text-white rounded-none text-xs font-bold hover:bg-slate-800 flex items-center gap-2 disabled:opacity-50 shadow-2xs border border-slate-900 transition-all cursor-pointer"
                >
                  <Save size={14} /> {loading ? 'Posting...' : 'Save Shift Note'}
                </button>
              </div>
            </form>
          </div>

          {/* Notes List */}
          <div className="space-y-3">
            {notes.length === 0 ? (
              <div className="text-center py-12 text-slate-500 bg-white rounded-none border border-dashed border-slate-300 shadow-2xs">
                <FileText className="mx-auto mb-2 text-slate-300" size={36} />
                <p className="text-xs font-bold text-slate-600">No shift notes recorded yet.</p>
              </div>
            ) : (
              notes.map((note: any) => (
                <div key={note.id} className="bg-white rounded-none border border-slate-300 shadow-2xs p-4 hover:border-slate-400 transition-colors">
                  <div className="flex justify-between items-start mb-2.5 pb-2 border-b border-slate-100 flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold text-slate-800 bg-slate-100 px-2.5 py-0.5 rounded-none border border-slate-300 uppercase">
                        {note.shift || 'Shift'}
                      </span>
                      <span className="text-xs font-bold text-slate-700">
                        {note.recordedBy || 'Staff Nurse'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                      <Clock size={13} className="text-slate-400" />
                      {new Date(note.noteDate).toLocaleDateString('en-GB')} at {note.noteTime || new Date(note.noteDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>

                  <p className="text-slate-900 text-xs font-medium leading-relaxed whitespace-pre-wrap mb-2">
                    {note.note}
                  </p>

                  {(note.interventions || note.patientResponse) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs bg-slate-50 p-2.5 border border-slate-200">
                      {note.interventions && (
                        <div>
                          <span className="font-bold text-slate-700">Interventions:</span> {note.interventions}
                        </div>
                      )}
                      {note.patientResponse && (
                        <div>
                          <span className="font-bold text-slate-700">Response:</span> {note.patientResponse}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}