'use client';

import React, { useState } from 'react';
import {
  MessageSquare,
  ShieldCheck,
  Send,
  CheckCircle2,
  Clock,
  Building2,
  AlertTriangle,
  HeartHandshake,
  User,
  Phone,
  MapPin,
  Lock,
  Sparkles,
  HelpCircle,
  Copy,
  Check
} from 'lucide-react';
import { toast } from 'sonner';

const DEPARTMENTS = [
  'Inpatient General Wards',
  'Intensive Care Unit (ICU)',
  'Outpatient Department (OPD)',
  'Billing & Accounts',
  'Pharmacy',
  'Emergency / Casualty',
  'Diagnostics & Laboratory',
  'Housekeeping & Dietary',
  'Doctor Consultation',
  'Nursing Station'
];

const CATEGORIES = [
  'Billing & Tariff Disputes',
  'Nursing Care & Clinical Delays',
  'Doctor Consultation & Communication',
  'Canteen, Dietary & Food Quality',
  'Housekeeping & Washroom Sanitation',
  'Pharmacy Wait Time & Drug Availability',
  'Facility, Air Conditioning & Parking',
  'Staff Behavior & Administrative Courtesy',
  'Appreciation / Excellent Service'
];

export default function PatientFeedbackPage() {
  const [feedbackType, setFeedbackType] = useState<'GRIEVANCE' | 'APPRECIATION' | 'SUGGESTION'>('GRIEVANCE');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [patientName, setPatientName] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [locationDetails, setLocationDetails] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [severity, setSeverity] = useState('MEDIUM');
  const [incidentDetails, setIncidentDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Success state
  const [submittedTicket, setSubmittedTicket] = useState<{
    ticketNumber: string;
    slaDueDate: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!incidentDetails.trim()) {
      toast.error('Please describe your feedback or grievance');
      return;
    }

    setSubmitting(true);
    try {
      const fullDetails = locationDetails.trim()
        ? `[Location: ${locationDetails.trim()}] [Type: ${feedbackType}] ${incidentDetails.trim()}`
        : `[Type: ${feedbackType}] ${incidentDetails.trim()}`;

      const res = await fetch('/api/patient-relations/grievances', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientName: isAnonymous ? 'Anonymous Patient' : (patientName.trim() || 'Visitor / Patient'),
          contactNumber: isAnonymous ? '' : contactNumber.trim(),
          isAnonymous,
          department,
          category: feedbackType === 'APPRECIATION' ? 'Appreciation / Excellent Service' : category,
          severity: feedbackType === 'APPRECIATION' ? 'LOW' : severity,
          incidentDetails: fullDetails,
          assignedOfficer: 'Quality & Patient Relations Desk'
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to submit feedback');
      }

      setSubmittedTicket({
        ticketNumber: data.ticketNumber || 'GRV-CONFIRMED',
        slaDueDate: data.slaDueDate || ''
      });
      toast.success('Your feedback has been received!');
    } catch (err: any) {
      toast.error(err.message || 'Submission failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyTicket = () => {
    if (submittedTicket?.ticketNumber) {
      navigator.clipboard.writeText(submittedTicket.ticketNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast.success('Ticket ID copied to clipboard');
    }
  };

  const resetForm = () => {
    setSubmittedTicket(null);
    setIncidentDetails('');
    setLocationDetails('');
    if (!isAnonymous) {
      setPatientName('');
      setContactNumber('');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col justify-between selection:bg-blue-600 selection:text-white">
      {/* Top Header */}
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-20 shadow-md">
        <div className="max-w-2xl mx-auto px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-none bg-blue-600 flex items-center justify-center font-bold text-white shadow-inner">
              CH
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-white leading-tight">
                Celeris Hospital
              </h1>
              <p className="text-[11px] text-blue-300 font-medium">
                Patient Voice & Grievance Desk • NABH PRE.4
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] bg-slate-800 text-emerald-400 border border-slate-700 px-2.5 py-1">
            <ShieldCheck size={14} className="text-emerald-400" />
            <span>72h Redressal SLA</span>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-2xl w-full mx-auto p-4 sm:p-6 flex-1">
        {submittedTicket ? (
          /* Confirmation Screen */
          <div className="bg-white border border-slate-200 shadow-sm p-6 sm:p-8 animate-in fade-in zoom-in-95 duration-200">
            <div className="w-14 h-14 bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-4 border border-emerald-200">
              <CheckCircle2 size={32} />
            </div>

            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 text-center">
              Thank You for Your Feedback
            </h2>
            <p className="text-sm text-slate-600 text-center mt-1.5 max-w-md mx-auto">
              Your voice is essential to our hospital quality improvement. Your report has been logged directly with our Patient Relations & Quality Team.
            </p>

            {/* Ticket Card */}
            <div className="bg-slate-50 border border-slate-200 p-4 mt-6 text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Official Tracking Ticket Number
              </p>
              <div className="flex items-center justify-center gap-2 mt-1">
                <span className="text-2xl sm:text-3xl font-mono font-black text-blue-700 tracking-wider">
                  {submittedTicket.ticketNumber}
                </span>
                <button
                  type="button"
                  onClick={handleCopyTicket}
                  className="p-1.5 text-slate-500 hover:text-slate-900 bg-white border border-slate-200 hover:border-slate-300 transition-colors"
                  title="Copy Ticket ID"
                >
                  {copied ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />}
                </button>
              </div>

              <div className="flex items-center justify-center gap-2 text-xs text-slate-600 mt-3 pt-3 border-t border-slate-200">
                <Clock size={14} className="text-amber-600" />
                <span>
                  <strong>NABH Standard PRE.4 Commitment:</strong> Resolution targeted within 72 hours.
                </span>
              </div>
            </div>

            {/* Hospital Contact Info */}
            <div className="mt-6 p-3.5 bg-blue-50/60 border border-blue-100 text-xs text-blue-900 space-y-1">
              <p className="font-semibold text-blue-950 flex items-center gap-1.5">
                <Phone size={14} className="text-blue-600" />
                Immediate Assistance:
              </p>
              <p>
                If your patient requires urgent clinical attention, please contact the floor nursing station immediately or call our 24/7 Patient Care Helpline: <strong>+91 91597 99944</strong>.
              </p>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={resetForm}
                className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs tracking-wide uppercase transition-colors"
              >
                Submit Another Feedback
              </button>
            </div>
          </div>
        ) : (
          /* Grievance / Feedback Form */
          <form onSubmit={handleSubmit} className="bg-white border border-slate-200/90 shadow-sm p-5 sm:p-7 space-y-5">
            {/* Feedback Type Tabs */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                What would you like to share?
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setFeedbackType('GRIEVANCE')}
                  className={`p-3 border text-left transition-all ${
                    feedbackType === 'GRIEVANCE'
                      ? 'border-rose-500 bg-rose-50/80 text-rose-900 shadow-2xs'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700'
                  }`}
                >
                  <AlertTriangle size={18} className={feedbackType === 'GRIEVANCE' ? 'text-rose-600' : 'text-slate-400'} />
                  <p className="font-bold text-xs mt-1.5">Complaint / Issue</p>
                  <p className="text-[10px] text-slate-500 leading-tight">Delays, billing, food, care</p>
                </button>

                <button
                  type="button"
                  onClick={() => setFeedbackType('APPRECIATION')}
                  className={`p-3 border text-left transition-all ${
                    feedbackType === 'APPRECIATION'
                      ? 'border-emerald-500 bg-emerald-50/80 text-emerald-900 shadow-2xs'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700'
                  }`}
                >
                  <HeartHandshake size={18} className={feedbackType === 'APPRECIATION' ? 'text-emerald-600' : 'text-slate-400'} />
                  <p className="font-bold text-xs mt-1.5">Compliment</p>
                  <p className="text-[10px] text-slate-500 leading-tight">Nurse, doctor or staff praise</p>
                </button>

                <button
                  type="button"
                  onClick={() => setFeedbackType('SUGGESTION')}
                  className={`p-3 border text-left transition-all ${
                    feedbackType === 'SUGGESTION'
                      ? 'border-blue-500 bg-blue-50/80 text-blue-900 shadow-2xs'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700'
                  }`}
                >
                  <Sparkles size={18} className={feedbackType === 'SUGGESTION' ? 'text-blue-600' : 'text-slate-400'} />
                  <p className="font-bold text-xs mt-1.5">Suggestion</p>
                  <p className="text-[10px] text-slate-500 leading-tight">Facility improvement idea</p>
                </button>
              </div>
            </div>

            {/* Department / Area */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Hospital Area / Department *
                </label>
                <div className="relative">
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:border-blue-600 focus:bg-white transition-colors"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Room / Bed / Token No. (Optional)
                </label>
                <input
                  type="text"
                  value={locationDetails}
                  onChange={(e) => setLocationDetails(e.target.value)}
                  placeholder="e.g. Room 204, Bed B, OPD Token #14"
                  className="w-full bg-slate-50 border border-slate-300 px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:border-blue-600 focus:bg-white placeholder:text-slate-400 transition-colors"
                />
              </div>
            </div>

            {/* Category (if grievance) */}
            {feedbackType !== 'APPRECIATION' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                    Category of Issue *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:border-blue-600 focus:bg-white transition-colors"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                    Urgency Level
                  </label>
                  <select
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:border-blue-600 focus:bg-white transition-colors"
                  >
                    <option value="LOW">Low (Minor inconvenience)</option>
                    <option value="MEDIUM">Medium (Requires attention today)</option>
                    <option value="HIGH">High (Urgent patient matter)</option>
                    <option value="CRITICAL">Critical (Immediate safety / clinical risk)</option>
                  </select>
                </div>
              </div>
            )}

            {/* Details Textarea */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                {feedbackType === 'APPRECIATION'
                  ? 'Tell us who made your experience special *'
                  : 'Describe what happened in detail *'}
              </label>
              <textarea
                required
                rows={4}
                value={incidentDetails}
                onChange={(e) => setIncidentDetails(e.target.value)}
                placeholder={
                  feedbackType === 'APPRECIATION'
                    ? 'Mention doctor/nurse name, ward, and why their care stood out...'
                    : 'Please explain what went wrong, staff involved if known, and how we can resolve this for you...'
                }
                className="w-full bg-slate-50 border border-slate-300 p-3 text-xs text-slate-900 focus:outline-none focus:border-blue-600 focus:bg-white placeholder:text-slate-400 transition-colors"
              />
            </div>

            {/* Anonymous Toggle */}
            <div className="bg-slate-50 border border-slate-200 p-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Lock size={16} className="text-slate-500 shrink-0" />
                <div>
                  <p className="text-xs font-bold text-slate-800">Submit Anonymously</p>
                  <p className="text-[11px] text-slate-500">
                    Your name and phone number will not be recorded or visible to staff.
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                id="anon"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-0 cursor-pointer"
              />
            </div>

            {/* Contact details if NOT anonymous */}
            {!isAnonymous && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 animate-in fade-in duration-150">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                    Your Name (Patient or Bystander)
                  </label>
                  <div className="relative">
                    <User size={14} className="absolute left-3 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
                      placeholder="e.g. Ramesh Kumar"
                      className="w-full bg-slate-50 border border-slate-300 pl-8 pr-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:border-blue-600 focus:bg-white placeholder:text-slate-400 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                    Mobile Number (For updates)
                  </label>
                  <div className="relative">
                    <Phone size={14} className="absolute left-3 top-2.5 text-slate-400" />
                    <input
                      type="tel"
                      value={contactNumber}
                      onChange={(e) => setContactNumber(e.target.value)}
                      placeholder="e.g. 9876543210"
                      className="w-full bg-slate-50 border border-slate-300 pl-8 pr-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:border-blue-600 focus:bg-white placeholder:text-slate-400 transition-colors"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-bold text-xs tracking-wider uppercase flex items-center justify-center gap-2 shadow-sm transition-all"
              >
                {submitting ? (
                  <span>Logging your feedback...</span>
                ) : (
                  <>
                    <Send size={15} />
                    <span>
                      {feedbackType === 'APPRECIATION'
                        ? 'Submit Appreciation'
                        : 'Submit to Grievance Redressal Desk'}
                    </span>
                  </>
                )}
              </button>
              <p className="text-[11px] text-slate-400 text-center mt-2">
                Protected by NABH Patient Rights Standards • Direct routing to Hospital Quality Desk
              </p>
            </div>
          </form>
        )}
      </main>

      {/* Footer */}
      <footer className="text-center py-4 text-[11px] text-slate-400 border-t border-slate-200 bg-white">
        Celeris Hospital Healthcare System • Patient Rights & Safety Policy
      </footer>
    </div>
  );
}
