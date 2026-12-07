'use client';

import React, { useState } from 'react';
import { toast } from 'sonner';
import {
  X, Bed, Calendar, Clock, Stethoscope, AlertTriangle,
  FileText, Loader2, CheckCircle2, Sparkles, User, ShieldAlert
} from 'lucide-react';
import AIAssistButton from '@/app/components/ai/AIAssistButton';

interface DoctorIPConversionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (order: any) => void;
  patient: {
    id: string;
    patientId: string;
    firstName: string;
    lastName: string;
    age?: number | null;
    gender?: string | null;
  };
  opVisit: {
    id: string;
    tokenNumber?: number;
    visitDate?: string | Date;
    diagnosis?: string | null;
    chiefComplaint?: string | null;
    doctorId?: string;
  };
  currentDoctor: {
    id: string;
    firstName: string;
    lastName: string;
    specialization?: string | null;
  };
  availableDoctors?: Array<{
    id: string;
    firstName: string;
    lastName: string;
    specialization?: string | null;
  }>;
}

export default function DoctorIPConversionModal({
  isOpen,
  onClose,
  onSuccess,
  patient,
  opVisit,
  currentDoctor,
  availableDoctors = []
}: DoctorIPConversionModalProps) {
  if (!isOpen) return null;

  const todayStr = new Date().toISOString().split('T')[0];
  const nowTimeStr = new Date().toTimeString().slice(0, 5);

  // Default expected discharge = 3 days from now
  const defaultExpected = new Date();
  defaultExpected.setDate(defaultExpected.getDate() + 3);
  const defaultExpectedStr = defaultExpected.toISOString().split('T')[0];

  // Strip html from OP diagnosis if needed
  const cleanOpDiagnosis = (opVisit.diagnosis || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const [attendingDoctorId, setAttendingDoctorId] = useState(opVisit.doctorId || currentDoctor.id);
  const [admissionDate, setAdmissionDate] = useState(todayStr);
  const [admissionTime, setAdmissionTime] = useState(nowTimeStr);
  const [expectedDischargeDate, setExpectedDischargeDate] = useState(defaultExpectedStr);
  const [diagnosis, setDiagnosis] = useState(cleanOpDiagnosis || '');
  const [admissionType, setAdmissionType] = useState<'PLANNED' | 'EMERGENCY'>('PLANNED');
  const [priority, setPriority] = useState<'ROUTINE' | 'URGENT' | 'ICU'>('ROUTINE');
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const finalDiagnosis = diagnosis.trim() || 'Under Observation / IP Admission Advised';

    setIsSubmitting(true);
    try {
      const docName = `${currentDoctor.firstName} ${currentDoctor.lastName || ''}`.trim();
      const formattedDocName = docName.toLowerCase().startsWith('dr.') || docName.toLowerCase().startsWith('dr ')
        ? docName
        : `Dr. ${docName}`;

      const payload = {
        patientId: patient.id,
        opVisitId: opVisit.id,
        doctorId: currentDoctor.id,
        attendingDoctorId: attendingDoctorId || currentDoctor.id,
        orderPassedBy: formattedDocName,
        admissionDate: `${admissionDate}T${admissionTime}:00`,
        expectedDischargeDate: expectedDischargeDate || null,
        diagnosis: finalDiagnosis,
        admissionType,
        priority,
        clinicalNotes: clinicalNotes.trim() || null,
        createdBy: currentDoctor.id
      };

      const res = await fetch('/api/ip/admission-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to submit IP admission order');
      }

      toast.success('Allocated to Receptionist! IP Admission Advice sent to Front Desk.');
      onSuccess(data.data);
      onClose();
    } catch (err: any) {
      console.error('Error submitting IP conversion request:', err);
      setErrorMsg(err.message || 'Failed to submit request');
    } finally {
      setIsSubmitting(false);
    }
  };

  const doctorList = availableDoctors.length > 0 ? availableDoctors : [currentDoctor];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl border border-slate-200 overflow-hidden my-6">
        {/* Header */}
        <div className="bg-gradient-to-r from-teal-700 via-teal-800 to-cyan-900 text-white px-5 py-3.5 flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-white/10 rounded-lg backdrop-blur-xs">
              <Bed className="w-5 h-5 text-teal-200" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                Convert OP Patient to Inpatient (IP)
                <span className="text-[10px] bg-teal-500/30 text-teal-100 px-2 py-0.5 rounded-full font-mono border border-teal-300/30">
                  Doctor Order
                </span>
              </h2>
              <p className="text-xs text-teal-100/80">
                Submit IP admission advice to Front Desk for bed allocation & admission processing
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="text-white/80 hover:text-white hover:bg-white/10 rounded-lg p-1.5 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs px-3 py-2 rounded-lg flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Read-Only Patient Summary Banner */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div>
              <span className="text-[10px] font-semibold text-slate-400 uppercase block">Patient Name</span>
              <span className="font-bold text-slate-800">{patient.firstName} {patient.lastName}</span>
            </div>
            <div>
              <span className="text-[10px] font-semibold text-slate-400 uppercase block">UHID / Patient ID</span>
              <span className="font-mono font-bold text-teal-800 bg-teal-50 px-1.5 py-0.5 rounded border border-teal-200 inline-block text-[11px]">
                {patient.patientId}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-semibold text-slate-400 uppercase block">Age / Gender</span>
              <span className="font-medium text-slate-700">
                {patient.age ? `${patient.age} Y` : '—'} · {patient.gender || '—'}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-semibold text-slate-400 uppercase block">OP Visit Token</span>
              <span className="font-semibold text-slate-700">Token #{opVisit.tokenNumber || '—'}</span>
            </div>
          </div>

          {/* Doctors Section */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Referring Doctor (You)
              </label>
              <input
                type="text"
                readOnly
                disabled
                value={`Dr. ${currentDoctor.firstName} ${currentDoctor.lastName} (${currentDoctor.specialization || 'Consultant'})`}
                className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-600 font-medium cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Attending Doctor in IP Ward <span className="text-rose-500">*</span>
              </label>
              <select
                value={attendingDoctorId}
                onChange={(e) => setAttendingDoctorId(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                {doctorList.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    Dr. {doc.firstName} {doc.lastName} ({doc.specialization || 'Consultant'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Admission Type & Priority */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Admission Type
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAdmissionType('PLANNED')}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold border transition text-center cursor-pointer ${
                    admissionType === 'PLANNED'
                      ? 'bg-teal-50 border-teal-500 text-teal-800 ring-1 ring-teal-500'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Planned Transfer
                </button>
                <button
                  type="button"
                  onClick={() => setAdmissionType('EMERGENCY')}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold border transition text-center cursor-pointer ${
                    admissionType === 'EMERGENCY'
                      ? 'bg-rose-50 border-rose-500 text-rose-800 ring-1 ring-rose-500'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Emergency Fast-Track
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Admission Urgency / Priority
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['ROUTINE', 'URGENT', 'ICU'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`px-2 py-2 rounded-lg text-xs font-semibold border transition text-center cursor-pointer ${
                      priority === p
                        ? p === 'ICU'
                          ? 'bg-red-500 border-red-600 text-white shadow-xs'
                          : p === 'URGENT'
                          ? 'bg-amber-500 border-amber-600 text-white shadow-xs'
                          : 'bg-teal-600 border-teal-700 text-white shadow-xs'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Admission Date & Expected Discharge Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <Clock size={12} className="text-teal-600" />
                Admission Date & Time <span className="text-rose-500">*</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={admissionDate}
                  onChange={(e) => setAdmissionDate(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-500"
                />
                <input
                  type="time"
                  value={admissionTime}
                  onChange={(e) => setAdmissionTime(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                <span className="flex items-center gap-1">
                  <Calendar size={12} className="text-teal-600" />
                  Expected Discharge Date
                </span>
                <span className="text-[10px] text-teal-600 font-medium">Used for Stay Estimate</span>
              </label>
              <input
                type="date"
                min={admissionDate}
                value={expectedDischargeDate}
                onChange={(e) => setExpectedDischargeDate(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-500 font-medium"
              />
            </div>
          </div>

          {/* Provisional Diagnosis with AI Assist */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700">
                Provisional Admission Diagnosis <span className="text-[10px] text-slate-400 font-normal">(Optional)</span>
              </label>
              <AIAssistButton
                fieldName="Admission Diagnosis"
                fieldType="DIAGNOSIS"
                currentValue={diagnosis}
                patientContext={{ age: patient.age ?? undefined, gender: patient.gender ?? undefined }}
                onApply={(t) => setDiagnosis(t)}
              />
            </div>
            <input
              type="text"
              placeholder="e.g. Acute Appendicitis with perforation, Severe Dengue with thrombocytopenia..."
              value={diagnosis}
              onChange={(e) => setDiagnosis(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 font-medium shadow-2xs"
            />
          </div>

          {/* Clinical Notes / Doctor Orders for Admission Desk */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Doctor's Initial Clinical Notes & Orders
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Keep NPO post-midnight for appendectomy, start IV Ringers Lactate 100ml/hr, shift to ICU..."
              value={clinicalNotes}
              onChange={(e) => setClinicalNotes(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
            <p className="text-[11px] text-slate-500 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-teal-500"></span>
              Bed allocation and consent will be handled by Front Desk.
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !diagnosis.trim()}
                className="px-4 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-xs hover:shadow transition flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 size={13} className="animate-spin" />
                    <span>Submitting Order...</span>
                  </>
                ) : (
                  <>
                    <Bed size={13} />
                    <span>Submit IP Admission Request</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

