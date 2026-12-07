'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  FileText,
  Users,
  Search,
  Plus,
  RefreshCw,
  BookOpen,
  Calendar,
  CheckCircle,
  Clock,
  ArrowRight,
  Shield,
  Layers,
  X,
  Check
} from 'lucide-react';
import { toast } from 'sonner';

const CHAPTERS = ['ALL', 'IPC', 'COP', 'PSQ', 'PRE', 'ROM', 'FMS', 'HRM', 'IMS'];

const COMMITTEES = [
  'Hospital Infection Control Committee (HICC)',
  'Hospital Quality & Safety Committee',
  'Pharmacovigilance & Drug Safety Committee',
  'Ethics & Research Committee',
  'Mortality & Morbidity (Death Audit) Committee',
  'Grievance Redressal Committee'
];

export default function GovernancePage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'POLICIES' | 'MINUTES'>('POLICIES');
  const [loading, setLoading] = useState(false);

  // ── Policies State ─────────────────────────────────────────────────────────
  const [policies, setPolicies] = useState<any[]>([]);
  const [filterChapter, setFilterChapter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPolicy, setSelectedPolicy] = useState<any | null>(null);
  const [showPolicyModal, setShowPolicyModal] = useState(false);

  const [polCode, setPolCode] = useState('');
  const [polTitle, setPolTitle] = useState('');
  const [polChapter, setPolChapter] = useState('IPC');
  const [polDept, setPolDept] = useState('Hospital-wide');
  const [polEffDate, setPolEffDate] = useState(new Date().toISOString().split('T')[0]);
  const [polReviewDate, setPolReviewDate] = useState(
    new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  );
  const [polApprovedBy, setPolApprovedBy] = useState('Dr. Murali M (MS)');
  const [polSummary, setPolSummary] = useState('');

  // ── Committee Minutes State ────────────────────────────────────────────────
  const [minutes, setMinutes] = useState<any[]>([]);
  const [filterCommittee, setFilterCommittee] = useState('ALL');
  const [showMinutesModal, setShowMinutesModal] = useState(false);

  const [minCommittee, setMinCommittee] = useState(COMMITTEES[0]);
  const [minDate, setMinDate] = useState(new Date().toISOString().split('T')[0]);
  const [minChair, setMinChair] = useState('Dr. Murali M (Medical Superintendent)');
  const [minAttendees, setMinAttendees] = useState('Dr. Murali M, Nursing Superintendent, Quality Manager, HODs');
  const [minAgenda, setMinAgenda] = useState('');
  const [minDiscussion, setMinDiscussion] = useState('');
  const [minActionItems, setMinActionItems] = useState([
    { action: '', responsiblePerson: '', deadline: '', status: 'IN_PROGRESS' }
  ]);

  // ESC Key handler: Closes active modal or returns to Dashboard
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showPolicyModal) {
          setShowPolicyModal(false);
          e.preventDefault();
        } else if (selectedPolicy) {
          setSelectedPolicy(null);
          e.preventDefault();
        } else if (showMinutesModal) {
          setShowMinutesModal(false);
          e.preventDefault();
        } else {
          router.push('/dashboard');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showPolicyModal, selectedPolicy, showMinutesModal, router]);

  useEffect(() => {
    if (activeTab === 'POLICIES') fetchPolicies();
    if (activeTab === 'MINUTES') fetchMinutes();
  }, [activeTab, filterChapter, filterCommittee]);

  const fetchPolicies = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/governance/policies?chapter=${filterChapter}&search=${searchQuery}`);
      const data = await res.json();
      if (data.success) {
        setPolicies(data.data || []);
      }
    } catch {
      toast.error('Failed to load policies');
    } finally {
      setLoading(false);
    }
  };

  const fetchMinutes = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/governance/committee-minutes?committee=${filterCommittee}`);
      const data = await res.json();
      if (data.success) {
        setMinutes(data.data || []);
      }
    } catch {
      toast.error('Failed to load committee minutes');
    } finally {
      setLoading(false);
    }
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/governance/policies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          policyCode: polCode,
          title: polTitle,
          chapter: polChapter,
          department: polDept,
          effectiveDate: polEffDate,
          reviewDueDate: polReviewDate,
          approvedBy: polApprovedBy,
          summaryContent: polSummary
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success('Policy / SOP registered successfully');
      setShowPolicyModal(false);
      fetchPolicies();
    } catch (err: any) {
      toast.error(err.message || 'Error saving policy');
    }
  };

  const handleSaveMinutes = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/governance/committee-minutes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          committeeName: minCommittee,
          meetingDate: minDate,
          chairperson: minChair,
          attendees: minAttendees,
          agenda: minAgenda,
          discussionNotes: minDiscussion,
          actionItems: minActionItems.filter((a) => a.action)
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success('Committee minutes & ATR saved');
      setShowMinutesModal(false);
      fetchMinutes();
    } catch (err: any) {
      toast.error(err.message || 'Error saving minutes');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* Top Banner */}
      <div className="bg-slate-900 border-b border-slate-800 text-white px-6 py-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Shield size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-white">
                  Hospital Governance, SOPs & Committee Center
                </h1>
                <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  NABH ROM.1 & ROM.3
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Standard Operating Procedures (SOP) repository, institutional review schedules & meeting action-taken reports
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/dashboard"
              className="px-3 py-1.5 border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white text-xs font-semibold transition"
            >
              Dashboard
            </Link>
            <Link
              href="/infection-control"
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition flex items-center gap-1.5"
            >
              Infection Control Hub <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 bg-white p-1 shadow-2xs">
          <button
            onClick={() => setActiveTab('POLICIES')}
            className={`flex-1 py-3 px-4 text-xs font-bold transition flex items-center justify-center gap-2 ${
              activeTab === 'POLICIES'
                ? 'bg-indigo-600 text-white border-b-2 border-indigo-700 shadow-xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <FileText size={15} />
            1. Hospital Policy & SOP Repository (ROM.1)
          </button>

          <button
            onClick={() => setActiveTab('MINUTES')}
            className={`flex-1 py-3 px-4 text-xs font-bold transition flex items-center justify-center gap-2 ${
              activeTab === 'MINUTES'
                ? 'bg-slate-900 text-white border-b-2 border-black shadow-xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Users size={15} />
            2. Committee Minutes & Action-Taken Reports (ROM.3)
          </button>
        </div>

        {/* ═════════════════════════════════════════════════════════════════════ */}
        {/* TAB 1: POLICY & SOP REPOSITORY                                        */}
        {/* ═════════════════════════════════════════════════════════════════════ */}
        {activeTab === 'POLICIES' && (
          <div className="space-y-6">
            {/* Filter Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 border border-slate-200">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search size={14} className="absolute left-2.5 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && fetchPolicies()}
                    placeholder="Search by title, code or keyword..."
                    className="text-xs pl-8 pr-3 py-1.5 border border-slate-300 w-64 bg-white"
                  />
                </div>

                <div className="flex items-center gap-1 overflow-x-auto">
                  {CHAPTERS.map((chap) => (
                    <button
                      key={chap}
                      onClick={() => setFilterChapter(chap)}
                      className={`px-2.5 py-1 text-[11px] font-bold border transition ${
                        filterChapter === chap
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {chap}
                    </button>
                  ))}
                </div>

                <button
                  onClick={fetchPolicies}
                  className="p-1.5 border border-slate-300 hover:bg-slate-100 text-slate-600"
                >
                  <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
                </button>
              </div>

              <button
                onClick={() => setShowPolicyModal(true)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Plus size={15} /> Register New SOP / Policy
              </button>
            </div>

            {/* Policies Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {policies.map((p) => (
                <div
                  key={p.id}
                  onClick={() => setSelectedPolicy(p)}
                  className="bg-white border border-slate-200 p-5 hover:border-indigo-400 hover:shadow-sm transition cursor-pointer space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold font-mono px-2 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-200">
                          {p.policy_code}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 bg-slate-100 text-slate-700">
                          Chapter {p.chapter}
                        </span>
                        <span className="text-[10px] text-slate-400 font-semibold">{p.version}</span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 mt-1.5">{p.title}</h3>
                    </div>

                    <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                      {p.status}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {p.summary_content}
                  </p>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 border-t border-slate-100 pt-3">
                    <div>
                      <span className="text-slate-400">Effective:</span>{' '}
                      <span className="font-semibold text-slate-700">
                        {new Date(p.effective_date).toLocaleDateString('en-GB')}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">Approved by:</span>{' '}
                      <span className="font-semibold text-slate-700">{p.approved_by}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════════════════ */}
        {/* TAB 2: COMMITTEE MINUTES & ACTION-TAKEN REPORTS                       */}
        {/* ═════════════════════════════════════════════════════════════════════ */}
        {activeTab === 'MINUTES' && (
          <div className="space-y-6">
            {/* Action Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 border border-slate-200">
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-600">Filter Committee:</label>
                <select
                  value={filterCommittee}
                  onChange={(e) => setFilterCommittee(e.target.value)}
                  className="text-xs border border-slate-300 p-1.5 bg-white font-medium"
                >
                  <option value="ALL">All Statutory NABH Committees</option>
                  {COMMITTEES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <button
                  onClick={fetchMinutes}
                  className="p-1.5 border border-slate-300 hover:bg-slate-100 text-slate-600"
                >
                  <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
                </button>
              </div>

              <button
                onClick={() => setShowMinutesModal(true)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Plus size={15} /> Record Committee Meeting Minutes
              </button>
            </div>

            {/* Minutes List */}
            <div className="space-y-4">
              {minutes.length === 0 ? (
                <div className="p-12 bg-white border border-slate-200 text-center text-slate-400 text-xs">
                  No committee minutes recorded. Click "Record Committee Meeting Minutes" above.
                </div>
              ) : (
                minutes.map((m) => {
                  let actions: any[] = [];
                  try {
                    actions = JSON.parse(m.action_items || '[]');
                  } catch {
                    actions = [];
                  }

                  return (
                    <div key={m.id} className="bg-white border border-slate-200 p-6 space-y-4 shadow-2xs">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 border border-indigo-200">
                              {m.meeting_code}
                            </span>
                            <span className="text-xs text-slate-500">
                              Held on {new Date(m.meeting_date).toLocaleDateString('en-GB')}
                            </span>
                          </div>
                          <h3 className="text-base font-bold text-slate-900 mt-1">{m.committee_name}</h3>
                        </div>

                        <div className="text-xs text-slate-600">
                          <span className="text-slate-400">Chairperson:</span>{' '}
                          <span className="font-bold text-slate-800">{m.chairperson}</span>
                        </div>
                      </div>

                      {/* Attendees */}
                      <div className="text-xs text-slate-600 bg-slate-50 p-2.5 border border-slate-100">
                        <span className="font-bold text-slate-700">Attendees:</span> {m.attendees}
                      </div>

                      {/* Agenda & Notes */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        <div className="space-y-1">
                          <span className="font-bold text-slate-700 uppercase text-[10px] tracking-wider block">Meeting Agenda</span>
                          <p className="text-slate-700 leading-relaxed bg-white border border-slate-100 p-3">{m.agenda}</p>
                        </div>
                        <div className="space-y-1">
                          <span className="font-bold text-slate-700 uppercase text-[10px] tracking-wider block">Key Discussions</span>
                          <p className="text-slate-700 leading-relaxed bg-white border border-slate-100 p-3">{m.discussion_notes}</p>
                        </div>
                      </div>

                      {/* Action-Taken Reports (ATR) */}
                      {actions.length > 0 && (
                        <div className="space-y-2 pt-2 border-t border-slate-100">
                          <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wider block">
                            Action-Taken Report (ATR) & Assignment Tasks
                          </span>
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs text-left">
                              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold">
                                <tr>
                                  <th className="p-2">Assigned Action Item</th>
                                  <th className="p-2">Responsible Clinician/Staff</th>
                                  <th className="p-2">Target Date</th>
                                  <th className="p-2">Status</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {actions.map((act, idx) => (
                                  <tr key={idx}>
                                    <td className="p-2 font-medium text-slate-800">{act.action}</td>
                                    <td className="p-2 text-slate-600">{act.responsiblePerson}</td>
                                    <td className="p-2 text-slate-600">{act.deadline}</td>
                                    <td className="p-2">
                                      <span className={`text-[10px] font-bold px-2 py-0.5 border ${
                                        act.status === 'COMPLETED'
                                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                          : 'bg-amber-50 text-amber-800 border-amber-200'
                                      }`}>
                                        {act.status}
                                      </span>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════════════════ */}
        {/* MODAL 1: REGISTER POLICY (Single-Screen 2-Column Responsive)         */}
        {/* ═════════════════════════════════════════════════════════════════════ */}
        {showPolicyModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-2xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
            <div className="bg-white max-w-3xl w-full border border-slate-300 shadow-2xl flex flex-col max-h-[88vh] my-auto overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 bg-slate-50 shrink-0">
                <div className="flex items-center gap-2">
                  <BookOpen className="text-indigo-600" size={17} />
                  <h3 className="text-sm font-bold text-slate-900">Register Hospital Policy / SOP Document</h3>
                </div>
                <button onClick={() => setShowPolicyModal(false)} className="text-slate-400 hover:text-slate-700">
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSavePolicy} className="flex flex-col flex-1 min-h-0 overflow-hidden">
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Policy Code *</label>
                      <input
                        type="text"
                        value={polCode}
                        onChange={(e) => setPolCode(e.target.value)}
                        placeholder="e.g. SOP-IPC-03"
                        className="w-full text-xs border border-slate-300 p-2 font-mono font-bold"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">NABH Chapter *</label>
                      <select
                        value={polChapter}
                        onChange={(e) => setPolChapter(e.target.value)}
                        className="w-full text-xs border border-slate-300 p-2 bg-white"
                      >
                        {CHAPTERS.filter((c) => c !== 'ALL').map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Department</label>
                      <input
                        type="text"
                        value={polDept}
                        onChange={(e) => setPolDept(e.target.value)}
                        placeholder="e.g. Infection Control / OT"
                        className="w-full text-xs border border-slate-300 p-2"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Document Title *</label>
                    <input
                      type="text"
                      value={polTitle}
                      onChange={(e) => setPolTitle(e.target.value)}
                      placeholder="e.g. High-Alert Medication Double-Check Protocol"
                      className="w-full text-xs border border-slate-300 p-2 font-bold"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Effective Date *</label>
                      <input
                        type="date"
                        value={polEffDate}
                        onChange={(e) => setPolEffDate(e.target.value)}
                        className="w-full text-xs border border-slate-300 p-2"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Review Due Date</label>
                      <input
                        type="date"
                        value={polReviewDate}
                        onChange={(e) => setPolReviewDate(e.target.value)}
                        className="w-full text-xs border border-slate-300 p-2"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Approved By</label>
                      <input
                        type="text"
                        value={polApprovedBy}
                        onChange={(e) => setPolApprovedBy(e.target.value)}
                        className="w-full text-xs border border-slate-300 p-2"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      Summary / Operational Procedure Content *
                    </label>
                    <textarea
                      value={polSummary}
                      onChange={(e) => setPolSummary(e.target.value)}
                      rows={4}
                      placeholder="Detail the mandatory hospital steps, staff roles, and audit compliance metrics..."
                      className="w-full text-xs border border-slate-300 p-3 leading-relaxed"
                      required
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 px-5 py-3 border-t border-slate-200 bg-slate-50 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowPolicyModal(false)}
                    className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition flex items-center gap-1.5"
                  >
                    <CheckCircle size={14} /> Register & Publish SOP
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════════════════ */}
        {/* MODAL 2: RECORD MINUTES (Single-Screen 2-Column Responsive)          */}
        {/* ═════════════════════════════════════════════════════════════════════ */}
        {showMinutesModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-2xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
            <div className="bg-white max-w-3xl w-full border border-slate-300 shadow-2xl flex flex-col max-h-[88vh] my-auto overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 bg-slate-50 shrink-0">
                <div className="flex items-center gap-2">
                  <Users className="text-slate-900" size={17} />
                  <h3 className="text-sm font-bold text-slate-900">Record Committee Minutes & Action Items</h3>
                </div>
                <button onClick={() => setShowMinutesModal(false)} className="text-slate-400 hover:text-slate-700">
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveMinutes} className="flex flex-col flex-1 min-h-0 overflow-hidden">
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Committee *</label>
                      <select
                        value={minCommittee}
                        onChange={(e) => setMinCommittee(e.target.value)}
                        className="w-full text-xs border border-slate-300 p-2 bg-white"
                      >
                        {COMMITTEES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Meeting Date *</label>
                      <input
                        type="date"
                        value={minDate}
                        onChange={(e) => setMinDate(e.target.value)}
                        className="w-full text-xs border border-slate-300 p-2"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Chairperson *</label>
                      <input
                        type="text"
                        value={minChair}
                        onChange={(e) => setMinChair(e.target.value)}
                        className="w-full text-xs border border-slate-300 p-2"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Attendees Roster</label>
                      <input
                        type="text"
                        value={minAttendees}
                        onChange={(e) => setMinAttendees(e.target.value)}
                        className="w-full text-xs border border-slate-300 p-2"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Meeting Agenda *</label>
                    <textarea
                      value={minAgenda}
                      onChange={(e) => setMinAgenda(e.target.value)}
                      rows={2}
                      placeholder="1. Review of monthly indicators, 2. Incident reports, 3. Audit findings..."
                      className="w-full text-xs border border-slate-300 p-2"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Discussion & Decisions *</label>
                    <textarea
                      value={minDiscussion}
                      onChange={(e) => setMinDiscussion(e.target.value)}
                      rows={3}
                      placeholder="Summary of discussions, clinical consensus, and policy decisions..."
                      className="w-full text-xs border border-slate-300 p-2"
                      required
                    />
                  </div>

                  {/* Dynamic Action Items */}
                  <div className="space-y-2 pt-2 border-t border-slate-200">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">
                        Action-Taken Plan (ATR) Items
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setMinActionItems([
                            ...minActionItems,
                            { action: '', responsiblePerson: '', deadline: '', status: 'IN_PROGRESS' }
                          ])
                        }
                        className="text-xs text-indigo-600 font-bold hover:underline flex items-center gap-1"
                      >
                        <Plus size={12} /> Add Action Item
                      </button>
                    </div>

                    {minActionItems.map((act, i) => (
                      <div key={i} className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-slate-50 p-2 border border-slate-200">
                        <input
                          type="text"
                          value={act.action}
                          onChange={(e) => {
                            const updated = [...minActionItems];
                            updated[i].action = e.target.value;
                            setMinActionItems(updated);
                          }}
                          placeholder="Action item..."
                          className="text-xs border border-slate-300 p-1.5 bg-white sm:col-span-1"
                        />
                        <input
                          type="text"
                          value={act.responsiblePerson}
                          onChange={(e) => {
                            const updated = [...minActionItems];
                            updated[i].responsiblePerson = e.target.value;
                            setMinActionItems(updated);
                          }}
                          placeholder="Assigned Person..."
                          className="text-xs border border-slate-300 p-1.5 bg-white"
                        />
                        <input
                          type="date"
                          value={act.deadline}
                          onChange={(e) => {
                            const updated = [...minActionItems];
                            updated[i].deadline = e.target.value;
                            setMinActionItems(updated);
                          }}
                          className="text-xs border border-slate-300 p-1.5 bg-white"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 px-5 py-3 border-t border-slate-200 bg-slate-50 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowMinutesModal(false)}
                    className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition flex items-center gap-1.5"
                  >
                    <CheckCircle size={14} /> Record Minutes & Action Plan
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
