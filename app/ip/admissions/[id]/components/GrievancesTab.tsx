'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  MessageSquare,
  AlertCircle,
  Clock,
  CheckCircle,
  Plus,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  X
} from 'lucide-react';
import { toast } from 'sonner';

interface GrievancesTabProps {
  admission: any;
}

const CATEGORIES = [
  'Nursing Care & Clinical Delays',
  'Doctor Consultation & Communication',
  'Billing & Tariff Disputes',
  'Canteen, Dietary & Food Quality',
  'Housekeeping & Washroom Sanitation',
  'Pharmacy Wait Time & Drug Availability',
  'Facility, Air Conditioning & Noise',
  'Staff Behavior & Administrative Courtesy'
];

export default function GrievancesTab({ admission }: GrievancesTabProps) {
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);

  const [category, setCategory] = useState(CATEGORIES[0]);
  const [severity, setSeverity] = useState('MEDIUM');
  const [details, setDetails] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [contactNumber, setContactNumber] = useState(admission?.patient?.phoneNumber || '');
  const [submitting, setSubmitting] = useState(false);

  const patientFullName = `${admission?.patient?.firstName || ''} ${admission?.patient?.lastName || ''}`.trim() || 'Admitted Patient';

  useEffect(() => {
    fetchPatientTickets();
  }, [admission?.patientId, admission?.id]);

  const fetchPatientTickets = async () => {
    setLoading(true);
    try {
      // Fetch all and filter for this patient
      const res = await fetch('/api/patient-relations/grievances');
      const data = await res.json();
      if (data.success) {
        const filtered = (data.data || []).filter(
          (t: any) =>
            t.patient_id === admission?.patientId ||
            t.patient_name?.toLowerCase().includes(admission?.patient?.firstName?.toLowerCase() || '___')
        );
        setTickets(filtered);
      }
    } catch {
      toast.error('Failed to load patient grievances');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const wardName = admission?.ward?.wardName || `Room ${admission?.roomNumber || 'IP'}`;
      const res = await fetch('/api/patient-relations/grievances', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientId: admission?.patientId,
          patientName: patientFullName,
          contactNumber,
          department: `${wardName} (Bed ${admission?.bedNumber || 'IP'})`,
          category,
          severity,
          isAnonymous,
          incidentDetails: details
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(`Grievance ticket created: ${data.ticketNumber}`);
      setShowModal(false);
      setDetails('');
      fetchPatientTickets();
    } catch (err: any) {
      toast.error(err.message || 'Error submitting grievance');
    } finally {
      setSubmitting(false);
    }
  };

  const getSlaBadge = (slaDate: string, status: string) => {
    if (status === 'RESOLVED' || status === 'CLOSED') {
      return <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 border border-emerald-300">Resolved</span>;
    }
    const diff = (new Date(slaDate).getTime() - Date.now()) / (1000 * 60 * 60);
    if (diff < 0) {
      return <span className="text-[10px] font-bold text-rose-800 bg-rose-50 px-2 py-0.5 border border-rose-300">SLA Overdue</span>;
    }
    return <span className="text-[10px] font-bold text-amber-800 bg-amber-50 px-2 py-0.5 border border-amber-300">{Math.round(diff)}h SLA Left</span>;
  };

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 border border-slate-200 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900">Patient Rights & Grievance Redressal</h2>
            <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-amber-100 text-amber-800 border border-amber-300">
              NABH PRE.4 Standard
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Mandatory 72-hour resolution tracking for inpatient complaints, clinical delays, or attendant concerns.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/patient-relations/grievances"
            className="px-3.5 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold transition flex items-center gap-1.5"
          >
            Central Desk <ExternalLink size={12} />
          </Link>
          <button
            onClick={() => setShowModal(true)}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Plus size={16} /> Log Grievance for Patient
          </button>
        </div>
      </div>

      {/* Grievances List */}
      {loading ? (
        <div className="p-8 text-center text-slate-400 text-xs">Loading patient grievance records...</div>
      ) : tickets.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 p-12 text-center space-y-3">
          <div className="w-12 h-12 bg-amber-50 border border-amber-200 rounded-full flex items-center justify-center text-amber-600 mx-auto">
            <CheckCircle size={24} />
          </div>
          <h3 className="text-sm font-bold text-slate-800">No Active Complaints or Grievances</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            No patient grievances logged for this admission. If the patient or attendant raises an issue regarding nursing care, doctor communication, room cleanliness, or food quality, click the button above to log it under the 72-hour SLA protocol.
          </p>
          <button
            onClick={() => setShowModal(true)}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer"
          >
            Log Attendant Feedback
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {tickets.map((t) => (
            <div key={t.id} className="bg-white border border-slate-200 p-5 space-y-3 shadow-2xs hover:border-amber-400 transition">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2 py-0.5 border border-slate-300">
                      {t.ticket_number}
                    </span>
                    <span className="text-xs font-bold text-slate-700">{t.category}</span>
                    <span className={`text-[10px] font-bold px-1.5 py-0.2 border ${
                      t.severity === 'CRITICAL' ? 'bg-rose-100 text-rose-800 border-rose-300' : 'bg-slate-100 text-slate-700'
                    }`}>
                      {t.severity}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 mt-2 leading-relaxed bg-slate-50 p-3 border border-slate-100">
                    {t.incident_details}
                  </p>
                </div>

                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <span className={`text-[11px] font-bold px-2 py-0.5 border ${
                    t.status === 'RESOLVED' || t.status === 'CLOSED'
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : t.status === 'IN_PROGRESS'
                      ? 'bg-amber-100 text-amber-800 border-amber-300'
                      : 'bg-rose-100 text-rose-800 border-rose-300'
                  }`}>
                    {t.status}
                  </span>
                  {getSlaBadge(t.sla_due_date, t.status)}
                </div>
              </div>

              {t.resolution_summary && (
                <div className="text-xs bg-emerald-50/60 border border-emerald-200 p-2.5 text-slate-700">
                  <strong className="text-emerald-900 block mb-0.5">Resolution / Action Taken:</strong>
                  {t.resolution_summary}
                  {t.patient_feedback && (
                    <span className="block text-[10px] text-slate-500 mt-1 font-semibold">
                      Patient Feedback: {t.patient_feedback}
                    </span>
                  )}
                </div>
              )}

              <div className="text-[10px] text-slate-400 flex items-center justify-between border-t border-slate-100 pt-2">
                <span>Assigned Officer: {t.assigned_officer || 'Patient Relations Officer'}</span>
                <span>Logged: {new Date(t.created_at).toLocaleString('en-GB')}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal: New Inpatient Grievance */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-2xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white max-w-2xl w-full border border-slate-300 shadow-2xl flex flex-col max-h-[88vh] my-auto overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 bg-slate-50 shrink-0">
              <div className="flex items-center gap-2">
                <MessageSquare className="text-amber-600" size={17} />
                <h3 className="text-sm font-bold text-slate-900">
                  Log Grievance for {patientFullName} (Bed {admission?.bedNumber || 'IP'})
                </h3>
              </div>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateTicket} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
                <div className="flex items-center gap-2 p-2.5 bg-amber-50 border border-amber-200 text-xs">
                  <input
                    type="checkbox"
                    id="anonIpCheck"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                    className="cursor-pointer"
                  />
                  <label htmlFor="anonIpCheck" className="font-bold text-amber-900 cursor-pointer">
                    Log Anonymously (Do not print complainant name in inquiry report)
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Category of Concern *</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full text-xs border border-slate-300 p-2 bg-white"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Severity Rating</label>
                    <select
                      value={severity}
                      onChange={(e) => setSeverity(e.target.value)}
                      className="w-full text-xs border border-slate-300 p-2 bg-white font-bold"
                    >
                      <option value="LOW">Low (Minor Delay / Request)</option>
                      <option value="MEDIUM">Medium (Service Disruption)</option>
                      <option value="HIGH">High (Clinical / Nursing Concern)</option>
                      <option value="CRITICAL">Critical (Immediate Escalation)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Details of the Grievance / Concern *
                  </label>
                  <textarea
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    rows={4}
                    placeholder="Describe the exact complaint raised by the patient or family member..."
                    className="w-full text-xs border border-slate-300 p-3 leading-relaxed"
                    required
                  />
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center justify-between">
                  <span>Room: <strong>{admission?.roomNumber} · Bed {admission?.bedNumber}</strong></span>
                  <span className="text-indigo-700 font-bold">NABH 72h SLA Auto-Assigned</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 px-5 py-3 border-t border-slate-200 bg-slate-50 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition flex items-center gap-1.5"
                >
                  <CheckCircle size={14} /> {submitting ? 'Submitting...' : 'Register Grievance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
