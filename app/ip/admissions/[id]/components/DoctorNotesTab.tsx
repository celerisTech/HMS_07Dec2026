'use client';

import React, { useState, useEffect } from 'react';
import {
  Stethoscope, Clock, Calendar, Plus, Save, Trash2,
  CheckCircle, ChevronRight, User, AlertCircle, FileText,
  Activity, ArrowRight, Sparkles, RefreshCw, Printer
} from 'lucide-react';
import { toast } from 'sonner';
import { formatDate } from '@/lib/utils/format';
import AIAssistButton from '@/app/components/ai/AIAssistButton';
import { printStandardHospitalForm, FormPatientContext } from '@/lib/reports/form-generator';
import { HospitalHeaderConfig } from '@/lib/reports/hospital-forms-registry';

interface DoctorNoteItem {
  id: string;
  admissionId: string;
  doctorId: string | null;
  doctorName: string | null;
  dayNumber: number;
  roundDate: string;
  roundTime: string | null;
  roundType: string;
  notes: string;
  assessment: string | null;
  plan: string | null;
  createdAt: string;
  doctor?: {
    id: string;
    firstName: string;
    lastName: string;
    specialization: string | null;
  } | null;
}

export default function DoctorNotesTab({
  admissionId,
  admission
}: {
  admissionId: string;
  admission?: any;
}) {
  const [notes, setNotes] = useState<DoctorNoteItem[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [hospitalBranding, setHospitalBranding] = useState<HospitalHeaderConfig | undefined>(undefined);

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

  const handlePrintProgressNotes = () => {
    try {
      printStandardHospitalForm({
        formCode: 'RH/007',
        context: buildPatientContext(),
        hospitalConfig: hospitalBranding,
        customData: {
          doctorNotes: notes
        }
      });
      toast.success('Printing RH/007: Progress Notes - Doctor');
    } catch (err: any) {
      toast.error('Print failed: ' + err.message);
    }
  };

  const handlePrintInitialAssessment = () => {
    try {
      printStandardHospitalForm({
        formCode: 'RH/006',
        context: buildPatientContext(),
        hospitalConfig: hospitalBranding,
        customData: {
          assessment: {
            chiefComplaints: admission?.diagnosis || 'Admitted for Inpatient Care and Treatment.',
            hasDM: false,
            hasHTN: false,
            provisionalDiagnosis: admission?.diagnosis || 'Under Evaluation'
          }
        }
      });
      toast.success('Printing RH/006: Initial Assessment Sheet - IP');
    } catch (err: any) {
      toast.error('Print failed: ' + err.message);
    }
  };

  // Form State
  const admissionDate = admission?.admissionDate ? new Date(admission.admissionDate) : new Date();
  const currentDayCount = Math.max(
    1,
    Math.ceil((Date.now() - admissionDate.getTime()) / (1000 * 60 * 60 * 24))
  );

  const [formDayNumber, setFormDayNumber] = useState<number>(currentDayCount);
  const [formDate, setFormDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [formTime, setFormTime] = useState<string>(
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })
  );
  const [formDoctorId, setFormDoctorId] = useState<string>(admission?.doctorId || '');
  const [formDoctorName, setFormDoctorName] = useState<string>(
    admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : ''
  );
  const [formRoundType, setFormRoundType] = useState<string>('MORNING_ROUND');
  const [formNotes, setFormNotes] = useState<string>('');
  const [formAssessment, setFormAssessment] = useState<string>('');
  const [formPlan, setFormPlan] = useState<string>('');

  const quickTemplates = [
    "Patient stable, alert and oriented. Vitals within normal limits. Continuing current management.",
    "Examined on morning rounds. Chest clear bilaterally. Tolerating oral intake well. No complaints.",
    "Clinical improvement observed. Fever settled, breathing comfortable on room air. Mobilising well.",
    "Wound site inspected; dressing intact, dry, no signs of local infection. Pain adequately controlled.",
    "Reviewed investigation reports. Inflammatory markers trending downwards. Switching to oral medication.",
    "Patient evaluated. Good recovery noted. Discontinuation of IV lines recommended. Fit for discharge."
  ];

  // Fetch Doctors and Notes
  useEffect(() => {
    fetchNotes();
    fetchDoctors();
  }, [admissionId]);

  const fetchNotes = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/ip/admissions/${admissionId}/doctor-notes`);
      if (res.ok) {
        const data = await res.json();
        setNotes(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error('Error fetching doctor notes:', e);
      toast.error('Failed to load doctor notes');
    } finally {
      setLoading(false);
    }
  };

  const fetchDoctors = async () => {
    try {
      const res = await fetch('/api/employees?type=DOCTOR&status=ACTIVE&limit=100');
      if (res.ok) {
        const data = await res.json();
        const docs = Array.isArray(data) ? data : data.employees || data.data || [];
        setDoctors(docs);
        if (!formDoctorId && docs.length > 0) {
          if (admission?.doctorId) {
            setFormDoctorId(admission.doctorId);
            const found = docs.find((d: any) => d.id === admission.doctorId);
            if (found) setFormDoctorName(`Dr. ${found.firstName} ${found.lastName}`);
          }
        }
      }
    } catch (e) {
      console.error('Error fetching doctors:', e);
    }
  };

  const handleDoctorChange = (doctorId: string) => {
    setFormDoctorId(doctorId);
    const doc = doctors.find((d: any) => d.id === doctorId);
    if (doc) {
      setFormDoctorName(`Dr. ${doc.firstName} ${doc.lastName}`);
    } else {
      setFormDoctorName('');
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formNotes.trim()) {
      toast.error('Please enter clinical observations / notes');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/ip/admissions/${admissionId}/doctor-notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dayNumber: formDayNumber,
          roundDate: formDate,
          roundTime: formTime,
          roundType: formRoundType,
          notes: formNotes,
          assessment: formAssessment,
          plan: formPlan,
          doctorId: formDoctorId || null,
          doctorName: formDoctorName || null
        })
      });

      if (!res.ok) throw new Error('Failed to save doctor note');

      toast.success(`Day ${formDayNumber} Doctor Round saved successfully!`);
      setFormNotes('');
      setFormAssessment('');
      setFormPlan('');
      setShowAddForm(false);
      fetchNotes();
    } catch (e) {
      console.error(e);
      toast.error('Failed to save doctor note');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (noteId: string) => {
    if (!confirm('Are you sure you want to delete this doctor note?')) return;
    try {
      const res = await fetch(`/api/ip/admissions/${admissionId}/doctor-notes?noteId=${noteId}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        toast.success('Doctor note removed');
        fetchNotes();
      } else {
        toast.error('Failed to delete note');
      }
    } catch {
      toast.error('Error deleting note');
    }
  };

  // Sync to Discharge Summary Hospital Course
  const handleSyncToDischargeCourse = async () => {
    if (notes.length === 0) {
      toast.info('No doctor notes available to sync');
      return;
    }

    const compiledCourse = notes
      .map(n => {
        const dateStr = formatDate(n.roundDate);
        const header = `Day ${n.dayNumber} (${dateStr}):`;
        const body = n.notes;
        const planStr = n.plan ? ` Plan: ${n.plan}` : '';
        return `${header} ${body}${planStr}`;
      })
      .join('\n\n');

    try {
      // Fetch existing summary to not overwrite other fields
      const summaryRes = await fetch(`/api/ip/admissions/${admissionId}/discharge`);
      const existingSummary = summaryRes.ok ? await summaryRes.json() : {};

      const saveRes = await fetch(`/api/ip/admissions/${admissionId}/discharge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...existingSummary,
          hospitalCourse: compiledCourse
        })
      });

      if (saveRes.ok) {
        toast.success('Successfully synced Doctor Notes to Discharge Summary (Hospital Course)!');
      } else {
        toast.error('Failed to sync to discharge summary');
      }
    } catch (e) {
      console.error(e);
      toast.error('Error syncing to discharge summary');
    }
  };

  const getRoundTypeBadge = (type: string) => {
    switch (type) {
      case 'MORNING_ROUND':
        return <span className="px-2 py-0.5 rounded-none text-[11px] font-bold bg-blue-100 text-blue-700 border border-blue-300">Morning Round</span>;
      case 'EVENING_ROUND':
        return <span className="px-2 py-0.5 rounded-none text-[11px] font-bold bg-indigo-100 text-indigo-700 border border-indigo-300">Evening Round</span>;
      case 'SPECIAL_CONSULTATION':
        return <span className="px-2 py-0.5 rounded-none text-[11px] font-bold bg-purple-100 text-purple-700 border border-purple-300">Special Review</span>;
      case 'EMERGENCY_ROUND':
        return <span className="px-2 py-0.5 rounded-none text-[11px] font-bold bg-rose-100 text-rose-700 border border-rose-300">Emergency</span>;
      default:
        return <span className="px-2 py-0.5 rounded-none text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-300">Daily Round</span>;
    }
  };

  return (
    <div className="space-y-6">

      {/* ── Top Header / Quick Stats ─────────────────────────────── */}
      <div className="bg-white rounded-none border border-slate-300 shadow-2xs p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-2 bg-blue-50 text-blue-600 rounded-none">
                <Stethoscope size={22} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">Doctor's Daily Notes & Hospital Progress</h3>
                <p className="text-xs text-slate-500">
                  Track physician daily rounds and clinical summaries from Day 1 to Discharge
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handlePrintProgressNotes}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-none text-xs font-bold transition flex items-center gap-1.5 border border-slate-300 shadow-2xs cursor-pointer"
              title="Print exact replica of RH/007 Progress Notes - Doctor"
            >
              <Printer size={14} className="text-slate-600" />
              Print Progress Notes (RH/007)
            </button>
            <button
              onClick={handlePrintInitialAssessment}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-none text-xs font-bold transition flex items-center gap-1.5 border border-slate-300 shadow-2xs cursor-pointer"
              title="Print exact replica of RH/006 Initial Assessment Sheet - IP"
            >
              <Printer size={14} className="text-slate-600" />
              Print Assessment Sheet (RH/006)
            </button>
            <button
              onClick={handleSyncToDischargeCourse}
              className="px-3.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 rounded-none text-[13px] font-bold transition flex items-center gap-1.5 border border-slate-300 shadow-2xs cursor-pointer"
              title="Sync Day 1 onwards notes to Discharge Summary Hospital Course"
            >
              <Sparkles size={14} className="text-amber-500" />
              Sync to Discharge Summary
            </button>
            <button
              onClick={() => {
                setShowAddForm(!showAddForm);
                if (!showAddForm) {
                  // Default next day number
                  const maxDay = notes.reduce((max, n) => Math.max(max, n.dayNumber), 0);
                  setFormDayNumber(maxDay > 0 ? maxDay + 1 : currentDayCount);
                }
              }}
              className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-none text-[13px] font-bold transition flex items-center gap-1.5 border border-blue-700 shadow-2xs cursor-pointer"
            >
              <Plus size={15} />
              {showAddForm ? 'Close Form' : 'New Doctor Round'}
            </button>
          </div>
        </div>

        {/* Quick summary stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-5 pt-5 border-t border-slate-100">
          <div className="bg-slate-50 rounded-none border border-slate-300 p-3">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Admission Date</span>
            <span className="text-[15px] font-bold text-slate-900">{formatDate(admission?.admissionDate)}</span>
          </div>
          <div className="bg-slate-50 rounded-none border border-slate-300 p-3">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Current Stay</span>
            <span className="text-[15px] font-bold text-blue-700">Day {currentDayCount} ({currentDayCount} Days)</span>
          </div>
          <div className="bg-slate-50 rounded-none border border-slate-300 p-3">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Rounds Recorded</span>
            <span className="text-[15px] font-bold text-slate-900">{notes.length} Rounds</span>
          </div>
          <div className="bg-slate-50 rounded-none border border-slate-300 p-3">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Attending Doctor</span>
            <span className="text-[15px] font-bold text-slate-900 truncate block">
              {admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Unassigned'}
            </span>
          </div>
        </div>
      </div>

      {/* ── Add Doctor Round Form ──────────────────────────────────── */}
      {showAddForm && (
        <form onSubmit={handleAddNote} className="bg-white rounded-none border border-slate-300 shadow-2xs p-5 space-y-4 animate-in fade-in duration-200">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h4 className="font-bold text-slate-900 flex items-center gap-2">
              <Stethoscope size={18} className="text-blue-600" />
              Record Doctor Round / Daily Progress Note
            </h4>
            <span className="text-xs bg-blue-50 text-blue-700 px-3 py-1 rounded-none font-bold">
              Day {formDayNumber}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-600 uppercase tracking-wide block mb-1">
                Day Number
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="1"
                  className="w-full border border-slate-300 rounded-none px-3 py-2 text-sm font-bold focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                  value={formDayNumber}
                  onChange={e => setFormDayNumber(parseInt(e.target.value) || 1)}
                  required
                />
                <span className="absolute right-3 top-2 text-xs text-slate-400 font-medium">Day</span>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 uppercase tracking-wide block mb-1">
                Round Date
              </label>
              <input
                type="date"
                className="w-full border border-slate-300 rounded-none px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                value={formDate}
                onChange={e => setFormDate(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 uppercase tracking-wide block mb-1">
                Round Time
              </label>
              <input
                type="text"
                placeholder="e.g. 10:30 AM"
                className="w-full border border-slate-300 rounded-none px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                value={formTime}
                onChange={e => setFormTime(e.target.value)}
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 uppercase tracking-wide block mb-1">
                Round Type
              </label>
              <select
                className="w-full border border-slate-300 rounded-none px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                value={formRoundType}
                onChange={e => setFormRoundType(e.target.value)}
              >
                <option value="MORNING_ROUND">Morning Round</option>
                <option value="EVENING_ROUND">Evening Round</option>
                <option value="SPECIAL_CONSULTATION">Specialist Review</option>
                <option value="EMERGENCY_ROUND">Emergency Visit</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-600 uppercase tracking-wide block mb-1">
                Consultant / Attending Doctor
              </label>
              <select
                className="w-full border border-slate-300 rounded-none px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                value={formDoctorId}
                onChange={e => handleDoctorChange(e.target.value)}
              >
                <option value="">Select Doctor</option>
                {doctors.map((d: any) => (
                  <option key={d.id} value={d.id}>
                    Dr. {d.firstName} {d.lastName} ({d.specialization || 'Consultant'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 uppercase tracking-wide block mb-1">
                Doctor Name (Custom / External)
              </label>
              <input
                type="text"
                placeholder="Dr. Name"
                className="w-full border border-slate-300 rounded-none px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                value={formDoctorName}
                onChange={e => setFormDoctorName(e.target.value)}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-600 uppercase tracking-wide">
                Clinical Observations / Daily Summary <span className="text-red-500">*</span>
              </label>
              <AIAssistButton
                fieldName="Clinical Observations"
                fieldType="SUMMARY"
                currentValue={formNotes}
                patientContext={{
                  age: admission?.patient?.age,
                  gender: admission?.patient?.gender,
                }}
                onApply={(text) => setFormNotes(text)}
              />
            </div>
            <textarea
              className="w-full border border-slate-300 rounded-none p-3 text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none min-h-[90px]"
              placeholder="e.g. Day 1: Patient admitted with high-grade fever, cough and respiratory distress. Started on IV antibiotics and supplemental O2..."
              value={formNotes}
              onChange={e => setFormNotes(e.target.value)}
              required
            />
          </div>

          {/* Quick Clinical Templates */}
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Quick Clinical Templates</p>
            <div className="flex flex-wrap gap-1.5">
              {quickTemplates.map((t, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setFormNotes(prev => prev ? prev + ' ' + t : t)}
                  className="text-[10px] px-2.5 py-1 bg-slate-50 hover:bg-blue-50 hover:text-blue-700 text-slate-600 rounded-none border border-slate-300 transition"
                >
                  + {t.slice(0, 48)}...
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wide">
                  Assessment / Clinical Impression (Optional)
                </label>
                <AIAssistButton
                  fieldName="Clinical Assessment"
                  fieldType="DIAGNOSIS"
                  currentValue={formAssessment}
                  patientContext={{
                    age: admission?.patient?.age,
                    gender: admission?.patient?.gender,
                  }}
                  onApply={(text) => setFormAssessment(text)}
                />
              </div>
              <textarea
                className="w-full border border-slate-300 rounded-none p-3 text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none min-h-[70px]"
                placeholder="e.g. Community-Acquired Pneumonia with parapneumonic effusion, resolving"
                value={formAssessment}
                onChange={e => setFormAssessment(e.target.value)}
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wide">
                  Treatment Plan / Orders for the Day (Optional)
                </label>
                <AIAssistButton
                  fieldName="Treatment Plan"
                  fieldType="GENERAL"
                  currentValue={formPlan}
                  patientContext={{
                    age: admission?.patient?.age,
                    gender: admission?.patient?.gender,
                  }}
                  onApply={(text) => setFormPlan(text)}
                />
              </div>
              <textarea
                className="w-full border border-slate-300 rounded-none p-3 text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none min-h-[70px]"
                placeholder="e.g. Continue IV Ceftriaxone. Repeat Chest X-Ray in 48 hours. Wean O2 as tolerated."
                value={formPlan}
                onChange={e => setFormPlan(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 border border-slate-300 rounded-none text-xs font-bold text-slate-600 hover:bg-slate-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 bg-blue-600 text-white rounded-none text-xs font-bold hover:bg-blue-700 flex items-center gap-2 shadow-sm transition disabled:opacity-50"
            >
              <Save size={15} />
              {saving ? 'Saving...' : 'Save Doctor Note'}
            </button>
          </div>
        </form>
      )}

      {/* ── Chronological Doctor Notes Timeline ───────────────────── */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <Calendar size={16} className="text-blue-600" />
            Hospital Progress Timeline (Day 1 onwards)
          </h4>
          <span className="text-xs text-slate-400 font-medium">
            {notes.length} record{notes.length !== 1 ? 's' : ''} from database
          </span>
        </div>

        {loading ? (
          <div className="bg-white rounded-none border border-slate-300 p-12 text-center">
            <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-none animate-spin mx-auto mb-2" />
            <p className="text-xs text-slate-400">Loading doctor notes from database...</p>
          </div>
        ) : notes.length === 0 ? (
          <div className="bg-white rounded-none border-2 border-dashed border-slate-200 p-12 text-center">
            <Stethoscope className="mx-auto mb-3 text-slate-300" size={40} />
            <h5 className="font-bold text-slate-700 text-sm mb-1">No Doctor Notes Recorded Yet</h5>
            <p className="text-xs text-slate-400 max-w-sm mx-auto mb-4">
              Record daily doctor rounds starting from Day 1. These notes will feed directly into the official Discharge Summary.
            </p>
            <button
              onClick={() => {
                setFormDayNumber(1);
                setShowAddForm(true);
              }}
              className="px-4 py-2 bg-blue-600 text-white rounded-none text-xs font-bold hover:bg-blue-700 transition inline-flex items-center gap-1.5"
            >
              <Plus size={14} /> Record Day 1 Doctor Note
            </button>
          </div>
        ) : (
          <div className="relative pl-6 space-y-4 before:content-[''] before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-blue-100">
            {notes.map((note) => {
              const docName =
                note.doctorName ||
                (note.doctor ? `Dr. ${note.doctor.firstName} ${note.doctor.lastName}` : 'Attending Doctor');

              return (
                <div
                  key={note.id}
                  className="relative bg-white rounded-none border border-slate-300 shadow-2xs p-4 hover:border-blue-200 transition group"
                >
                  {/* Timeline Dot */}
                  <div className="absolute -left-[27px] top-5 w-4 h-4 rounded-none bg-blue-600 border-4 border-white shadow-sm" />

                  {/* Header Row */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3 mb-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-1 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-black text-xs rounded-none shadow-sm">
                        Day {note.dayNumber}
                      </span>
                      {getRoundTypeBadge(note.roundType)}
                      <span className="text-xs font-bold text-slate-800 flex items-center gap-1">
                        <User size={12} className="text-slate-400" />
                        {docName}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-xs text-slate-400 flex items-center gap-1">
                        <Calendar size={12} />
                        {formatDate(note.roundDate)}
                        {note.roundTime && (
                          <>
                            <span className="mx-0.5">·</span>
                            <Clock size={12} />
                            {note.roundTime}
                          </>
                        )}
                      </div>
                      <button
                        onClick={() => handleDelete(note.id)}
                        className="text-slate-300 hover:text-red-500 p-1 rounded-none transition"
                        title="Delete note"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Main Clinical Note */}
                  <div className="space-y-3">
                    <div>
                      <p className="text-[14px] font-medium text-slate-800 whitespace-pre-wrap leading-relaxed">
                        {note.notes}
                      </p>
                    </div>

                    {/* Assessment & Plan Boxes */}
                    {(note.assessment || note.plan) && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                        {note.assessment && (
                          <div className="bg-slate-50 border border-slate-300 rounded-none p-3 text-[13px]">
                            <span className="font-bold text-slate-500 uppercase tracking-wider text-[10px] block mb-0.5">
                              Assessment / Impression:
                            </span>
                            <p className="text-slate-700">{note.assessment}</p>
                          </div>
                        )}
                        {note.plan && (
                          <div className="bg-blue-50/50 border border-blue-100 rounded-none p-3 text-xs">
                            <span className="font-bold text-blue-600 uppercase tracking-wider text-[10px] block mb-0.5">
                              Plan / Orders:
                            </span>
                            <p className="text-slate-700">{note.plan}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

    </div>
  );
}
