'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  MessageSquare,
  AlertCircle,
  Clock,
  CheckCircle,
  Plus,
  RefreshCw,
  Search,
  Filter,
  UserX,
  UserCheck,
  ShieldAlert,
  ArrowRight,
  X,
  Check,
  FileText,
  QrCode,
  Printer,
  ExternalLink,
  Copy
} from 'lucide-react';
import QRCode from 'qrcode';
import { toast } from 'sonner';

const CATEGORIES = [
  'Billing & Tariff Disputes',
  'Nursing Care & Clinical Delays',
  'Doctor Consultation & Communication',
  'Canteen, Dietary & Food Quality',
  'Housekeeping & Washroom Sanitation',
  'Pharmacy Wait Time & Drug Availability',
  'Facility, Air Conditioning & Parking',
  'Staff Behavior & Administrative Courtesy'
];

const DEPARTMENTS = [
  'Billing & Accounts',
  'Inpatient General Wards',
  'Intensive Care Unit (ICU)',
  'Outpatient Department (OPD)',
  'Pharmacy',
  'Emergency / Casualty',
  'Diagnostics & Laboratory',
  'Housekeeping & Dietary'
];

export default function GrievanceDeskPage() {
  const router = useRouter();
  const [tickets, setTickets] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({});
  const [loading, setLoading] = useState(false);
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterCategory, setFilterCategory] = useState('ALL');

  // New Grievance Modal
  const [showNewModal, setShowNewModal] = useState(false);
  const [patientName, setPatientName] = useState('');
  const [contactNo, setContactNo] = useState('');
  const [isAnon, setIsAnon] = useState(false);
  const [dept, setDept] = useState(DEPARTMENTS[0]);
  const [cat, setCat] = useState(CATEGORIES[0]);
  const [severity, setSeverity] = useState('MEDIUM');
  const [details, setDetails] = useState('');

  // Resolution Modal
  const [selectedTicket, setSelectedTicket] = useState<any | null>(null);
  const [resolveStatus, setResolveStatus] = useState('RESOLVED');
  const [resolutionSummary, setResolutionSummary] = useState('');
  const [feedback, setFeedback] = useState('SATISFIED');

  // Patient QR Standee Modal
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [feedbackUrl, setFeedbackUrl] = useState('');
  const [detectedLanIp, setDetectedLanIp] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);

  const generateQrFromUrl = async (targetUrl: string) => {
    try {
      const url = await QRCode.toDataURL(targetUrl, {
        width: 320,
        margin: 2,
        color: {
          dark: '#0f172a',
          light: '#ffffff'
        }
      });
      setQrDataUrl(url);
    } catch {
      toast.error('Failed to generate QR Code');
    }
  };

  const openQrModal = async () => {
    setShowQrModal(true);
    let target = 'http://localhost:3000/feedback';
    try {
      const res = await fetch('/api/system/network-ip');
      const data = await res.json();
      if (data.primaryIp && data.primaryIp !== 'localhost') {
        setDetectedLanIp(data.primaryIp);
        target = `http://${data.primaryIp}:3000/feedback`;
      }
    } catch {
      // fallback to localhost
    }
    setFeedbackUrl(target);
    await generateQrFromUrl(target);
  };

  const handleUrlChange = (newUrl: string) => {
    setFeedbackUrl(newUrl);
    if (newUrl.trim()) {
      generateQrFromUrl(newUrl.trim());
    }
  };

  const handleCopyUrl = () => {
    if (feedbackUrl) {
      navigator.clipboard.writeText(feedbackUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
      toast.success('Feedback portal URL copied');
    }
  };

  const handlePrintPoster = () => {
    const printWin = window.open('', '_blank');
    if (!printWin) {
      toast.error('Please allow popups to print the bedside poster');
      return;
    }

    printWin.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Patient Feedback QR Poster - Celeris Hospital</title>
          <style>
            @page {
              size: A4 portrait;
              margin: 15mm;
            }
            body {
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
              color: #0f172a;
              margin: 0;
              padding: 20px;
              text-align: center;
              background: #ffffff;
            }
            .poster-box {
              border: 3px solid #0f172a;
              padding: 30px 20px;
              max-width: 650px;
              margin: 0 auto;
            }
            .hospital-logo {
              font-size: 26px;
              font-weight: 900;
              letter-spacing: 1px;
              text-transform: uppercase;
              color: #0f172a;
              margin-bottom: 4px;
            }
            .hospital-sub {
              font-size: 13px;
              color: #475569;
              font-weight: 600;
              text-transform: uppercase;
              letter-spacing: 0.5px;
              border-bottom: 2px solid #e2e8f0;
              padding-bottom: 12px;
              margin-bottom: 20px;
            }
            .headline {
              font-size: 24px;
              font-weight: 800;
              color: #1e3a8a;
              margin: 10px 0 6px;
            }
            .sub-headline {
              font-size: 14px;
              color: #334155;
              margin-bottom: 24px;
            }
            .qr-wrapper {
              background: #f8fafc;
              border: 2px dashed #cbd5e1;
              padding: 16px;
              display: inline-block;
              margin-bottom: 20px;
            }
            .qr-wrapper img {
              width: 260px;
              height: 260px;
              display: block;
            }
            .instructions {
              font-size: 13px;
              font-weight: 600;
              color: #0f172a;
              background: #f1f5f9;
              padding: 12px;
              margin: 0 auto 20px;
              max-width: 460px;
            }
            .features-grid {
              display: flex;
              justify-content: center;
              gap: 20px;
              margin-bottom: 24px;
              text-align: left;
              font-size: 12px;
              color: #475569;
              max-width: 480px;
              margin: 0 auto 24px;
            }
            .features-grid div {
              background: #ffffff;
              border: 1px solid #e2e8f0;
              padding: 10px 14px;
              flex: 1;
            }
            .features-grid strong {
              display: block;
              color: #0f172a;
              margin-bottom: 3px;
            }
            .sla-badge {
              display: inline-block;
              background: #0f172a;
              color: #ffffff;
              font-size: 12px;
              font-weight: 700;
              padding: 8px 18px;
              letter-spacing: 0.5px;
              text-transform: uppercase;
              margin-bottom: 12px;
            }
            .footer-notes {
              font-size: 11px;
              color: #64748b;
              border-top: 1px solid #e2e8f0;
              padding-top: 12px;
              margin-top: 10px;
            }
          </style>
        </head>
        <body>
          <div class="poster-box">
            <div class="hospital-logo">CELERIS HOSPITAL</div>
            <div class="hospital-sub">Department of Patient Relations & Quality • NABH PRE.4</div>

            <div class="headline">WE VALUE YOUR FEEDBACK</div>
            <div class="sub-headline">Your comfort, care and dignity are our highest priority</div>

            <div class="qr-wrapper">
              <img src="${qrDataUrl}" alt="Scan QR Code" />
            </div>

            <div class="instructions">
              📱 Open your phone camera & scan to share feedback directly with Hospital Leadership
            </div>

            <div class="features-grid">
              <div>
                <strong>🚨 Report an Issue</strong>
                Billing, nursing delays, food or cleanliness concerns.
              </div>
              <div>
                <strong>⭐ Compliment Staff</strong>
                Praise doctors or nurses who made your stay special.
              </div>
            </div>

            <div class="sla-badge">
              ⏱️ Guaranteed 72-Hour Resolution Commitment
            </div>

            <div class="footer-notes">
              Anonymous reporting supported • 24/7 Patient Care Helpline: <strong>+91 91597 99944</strong>
            </div>
          </div>
          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `);
    printWin.document.close();
  };

  // ESC Key handler: Closes active modal or returns to Dashboard
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showNewModal) {
          setShowNewModal(false);
          e.preventDefault();
        } else if (selectedTicket) {
          setSelectedTicket(null);
          e.preventDefault();
        } else if (showQrModal) {
          setShowQrModal(false);
          e.preventDefault();
        } else {
          router.push('/dashboard');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showNewModal, selectedTicket, showQrModal, router]);

  useEffect(() => {
    fetchTickets();
  }, [filterStatus, filterCategory]);

  const fetchTickets = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/patient-relations/grievances?status=${filterStatus}&category=${filterCategory}`);
      const data = await res.json();
      if (data.success) {
        setTickets(data.data || []);
        setStats(data.stats || {});
      }
    } catch {
      toast.error('Failed to load grievance tickets');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/patient-relations/grievances', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientName,
          contactNumber: contactNo,
          isAnonymous: isAnon,
          department: dept,
          category: cat,
          severity,
          incidentDetails: details
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(`Grievance registered: ${data.ticketNumber}`);
      setShowNewModal(false);
      setPatientName('');
      setContactNo('');
      setDetails('');
      fetchTickets();
    } catch (err: any) {
      toast.error(err.message || 'Error registering grievance');
    }
  };

  const handleResolveTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket) return;
    try {
      const res = await fetch('/api/patient-relations/grievances', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedTicket.id,
          status: resolveStatus,
          resolutionSummary,
          patientFeedback: feedback
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success('Grievance ticket updated successfully');
      setSelectedTicket(null);
      fetchTickets();
    } catch (err: any) {
      toast.error(err.message || 'Error updating grievance');
    }
  };

  const getSlaStatus = (slaDueDate: string, status: string) => {
    if (status === 'RESOLVED' || status === 'CLOSED') {
      return { text: 'Resolved', color: 'bg-emerald-100 text-emerald-800 border-emerald-300' };
    }
    const diffHours = (new Date(slaDueDate).getTime() - Date.now()) / (1000 * 60 * 60);
    if (diffHours < 0) {
      return { text: 'SLA Overdue', color: 'bg-rose-100 text-rose-800 border-rose-300' };
    }
    if (diffHours < 24) {
      return { text: `${Math.round(diffHours)}h left (Urgent)`, color: 'bg-amber-100 text-amber-800 border-amber-300' };
    }
    return { text: `${Math.round(diffHours / 24)}d left`, color: 'bg-blue-100 text-blue-800 border-blue-200' };
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* Top Banner */}
      <div className="bg-slate-900 border-b border-slate-800 text-white px-6 py-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <MessageSquare size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-white">
                  Patient Grievance Redressal & Feedback Desk
                </h1>
                <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  NABH PRE.4 Standard
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                72-Hour Resolution Protocol, Multi-department complaints tracking & Patient satisfaction closure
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
              href="/quality/incidents"
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition flex items-center gap-1.5"
            >
              Incidents & Near-Misses <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="bg-white border border-slate-200 p-4 space-y-1 shadow-2xs">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Total Logged</span>
            <div className="text-2xl font-black text-slate-900">{stats.totalTickets || 0}</div>
            <div className="text-[10px] text-slate-400">Patient & Family Feedback</div>
          </div>

          <div className="bg-rose-50 border border-rose-300 p-4 space-y-1">
            <span className="text-[10px] font-bold text-rose-800 uppercase tracking-wider block">Open Tickets</span>
            <div className="text-2xl font-black text-rose-950">{stats.openTickets || 0}</div>
            <div className="text-[10px] text-rose-700">Awaiting Investigation</div>
          </div>

          <div className="bg-amber-50 border border-amber-300 p-4 space-y-1">
            <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider block">In Progress</span>
            <div className="text-2xl font-black text-amber-950">{stats.inProgressTickets || 0}</div>
            <div className="text-[10px] text-amber-700">Active Inquiry & Action</div>
          </div>

          <div className="bg-emerald-50 border border-emerald-300 p-4 space-y-1">
            <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">Resolved & Closed</span>
            <div className="text-2xl font-black text-emerald-950">
              {(stats.resolvedTickets || 0) + (stats.closedTickets || 0)}
            </div>
            <div className="text-[10px] text-emerald-700">Satisfactorily Addressed</div>
          </div>

          <div className="bg-slate-900 text-white p-4 space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">72h SLA Target</span>
            <div className="text-2xl font-black text-emerald-400">100%</div>
            <div className="text-[10px] text-slate-400">NABH Redressal Benchmark</div>
          </div>
        </div>

        {/* Action & Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 border border-slate-200">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="text-xs border border-slate-300 p-1.5 bg-white font-medium"
            >
              <option value="ALL">All Ticket Statuses</option>
              <option value="OPEN">Open Only</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="RESOLVED">Resolved</option>
              <option value="CLOSED">Closed</option>
            </select>

            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="text-xs border border-slate-300 p-1.5 bg-white font-medium"
            >
              <option value="ALL">All Issue Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <button
              onClick={fetchTickets}
              className="p-1.5 border border-slate-300 hover:bg-slate-100 text-slate-600"
              title="Refresh"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openQrModal}
              className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
              title="Generate Bedside QR Code Poster for Patient Smartphones"
            >
              <QrCode size={15} /> Patient QR Standee
            </button>

            <button
              onClick={() => setShowNewModal(true)}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus size={15} /> Log Patient Grievance Ticket
            </button>
          </div>
        </div>

        {/* Tickets Table */}
        <div className="bg-white border border-slate-200 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
                <tr>
                  <th className="p-3">Ticket #</th>
                  <th className="p-3">Patient / Complainant</th>
                  <th className="p-3">Department & Category</th>
                  <th className="p-3">Details Summary</th>
                  <th className="p-3">Severity</th>
                  <th className="p-3">72-Hour SLA Status</th>
                  <th className="p-3">Current Status</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tickets.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-400">
                      No grievance tickets found for the selected filter.
                    </td>
                  </tr>
                ) : (
                  tickets.map((t) => {
                    const sla = getSlaStatus(t.sla_due_date, t.status);
                    return (
                      <tr key={t.id} className="hover:bg-slate-50/80 transition">
                        <td className="p-3 font-mono font-bold text-slate-900">{t.ticket_number}</td>
                        <td className="p-3">
                          <span className="font-semibold text-slate-800 block">{t.patient_name}</span>
                          <span className="text-[10px] text-slate-400">
                            {t.is_anonymous ? 'Anonymous' : (t.contact_number || 'In-Person Desk')}
                          </span>
                        </td>
                        <td className="p-3">
                          <span className="font-bold text-slate-800 block">{t.department}</span>
                          <span className="text-[10px] text-slate-500">{t.category}</span>
                        </td>
                        <td className="p-3 max-w-xs truncate text-slate-600" title={t.incident_details}>
                          {t.incident_details}
                        </td>
                        <td className="p-3">
                          <span className={`text-[10px] font-bold px-2 py-0.5 border ${
                            t.severity === 'CRITICAL'
                              ? 'bg-rose-100 text-rose-900 border-rose-300'
                              : t.severity === 'HIGH'
                              ? 'bg-orange-100 text-orange-900 border-orange-300'
                              : 'bg-slate-100 text-slate-700 border-slate-300'
                          }`}>
                            {t.severity}
                          </span>
                        </td>
                        <td className="p-3">
                          <span className={`text-[10px] font-bold px-2 py-0.5 border ${sla.color}`}>
                            {sla.text}
                          </span>
                        </td>
                        <td className="p-3">
                          <span className={`text-[10px] font-bold px-2 py-0.5 border ${
                            t.status === 'RESOLVED' || t.status === 'CLOSED'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : t.status === 'IN_PROGRESS'
                              ? 'bg-amber-50 text-amber-800 border-amber-300'
                              : 'bg-rose-50 text-rose-800 border-rose-300'
                          }`}>
                            {t.status}
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          <button
                            onClick={() => {
                              setSelectedTicket(t);
                              setResolveStatus(t.status === 'OPEN' ? 'IN_PROGRESS' : 'RESOLVED');
                              setResolutionSummary(t.resolution_summary || '');
                            }}
                            className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold transition cursor-pointer"
                          >
                            Update / Redress
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ═════════════════════════════════════════════════════════════════════ */}
        {/* MODAL 1: REGISTER GRIEVANCE (Single-Screen 2-Column Responsive)       */}
        {/* ═════════════════════════════════════════════════════════════════════ */}
        {showNewModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-2xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
            <div className="bg-white max-w-3xl w-full border border-slate-300 shadow-2xl flex flex-col max-h-[88vh] my-auto overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 bg-slate-50 shrink-0">
                <div className="flex items-center gap-2">
                  <MessageSquare className="text-amber-600" size={17} />
                  <h3 className="text-sm font-bold text-slate-900">Register Patient / Attendant Grievance</h3>
                </div>
                <button onClick={() => setShowNewModal(false)} className="text-slate-400 hover:text-slate-700">
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleCreateTicket} className="flex flex-col flex-1 min-h-0 overflow-hidden">
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-200">
                    <input
                      type="checkbox"
                      id="anonCheck"
                      checked={isAnon}
                      onChange={(e) => setIsAnon(e.target.checked)}
                      className="cursor-pointer"
                    />
                    <label htmlFor="anonCheck" className="text-xs font-bold text-amber-900 cursor-pointer">
                      File Anonymously (Patient / Staff protection without disclosing identity)
                    </label>
                  </div>

                  {!isAnon && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-bold text-slate-700 block mb-1">Complainant / Patient Name</label>
                        <input
                          type="text"
                          value={patientName}
                          onChange={(e) => setPatientName(e.target.value)}
                          placeholder="e.g. Ramesh K"
                          className="w-full text-xs border border-slate-300 p-2 font-medium"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-700 block mb-1">Contact Phone Number</label>
                        <input
                          type="text"
                          value={contactNo}
                          onChange={(e) => setContactNo(e.target.value)}
                          placeholder="e.g. +91 98765 43210"
                          className="w-full text-xs border border-slate-300 p-2 font-medium"
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Department Involved *</label>
                      <select
                        value={dept}
                        onChange={(e) => setDept(e.target.value)}
                        className="w-full text-xs border border-slate-300 p-2 bg-white"
                      >
                        {DEPARTMENTS.map((d) => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Grievance Category *</label>
                      <select
                        value={cat}
                        onChange={(e) => setCat(e.target.value)}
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
                        <option value="LOW">Low (Minor Delay)</option>
                        <option value="MEDIUM">Medium (Service Gap)</option>
                        <option value="HIGH">High (Clinical Concern)</option>
                        <option value="CRITICAL">Critical (Legal / Immediate Escalation)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      Detailed Nature of Grievance *
                    </label>
                    <textarea
                      value={details}
                      onChange={(e) => setDetails(e.target.value)}
                      rows={4}
                      placeholder="Specify date, staff involved, exact sequence of events, and specific concern raised..."
                      className="w-full text-xs border border-slate-300 p-3 leading-relaxed"
                      required
                    />
                  </div>

                  <div className="p-3 bg-slate-100 border border-slate-200 text-xs text-slate-600 flex items-center justify-between">
                    <span>
                      <strong className="text-slate-800">NABH PRE.4 Mandate:</strong> Acknowledgment within 24h & Resolution within 72h.
                    </span>
                    <span className="font-mono font-bold text-indigo-700">Target SLA: 72 Hours</span>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 px-5 py-3 border-t border-slate-200 bg-slate-50 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowNewModal(false)}
                    className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition flex items-center gap-1.5"
                  >
                    <CheckCircle size={14} /> Open Grievance Ticket
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════════════════ */}
        {/* MODAL 2: RESOLVE / UPDATE TICKET                                      */}
        {/* ═════════════════════════════════════════════════════════════════════ */}
        {selectedTicket && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-2xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
            <div className="bg-white max-w-3xl w-full border border-slate-300 shadow-2xl flex flex-col max-h-[88vh] my-auto overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 bg-slate-900 text-white shrink-0">
                <div className="flex items-center gap-2">
                  <CheckCircle className="text-emerald-400" size={17} />
                  <h3 className="text-sm font-bold">
                    Redressal Protocol — Ticket {selectedTicket.ticket_number}
                  </h3>
                </div>
                <button onClick={() => setSelectedTicket(null)} className="text-slate-400 hover:text-white">
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleResolveTicket} className="flex flex-col flex-1 min-h-0 overflow-hidden">
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  {/* Complaint Snapshot */}
                  <div className="bg-slate-50 border border-slate-200 p-3 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="font-bold text-slate-800">{selectedTicket.patient_name}</span>
                      <span className="text-slate-500 font-mono">
                        Logged on: {new Date(selectedTicket.created_at).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-slate-700 bg-white p-2 border border-slate-100">
                      <strong>Concern:</strong> {selectedTicket.incident_details}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Updated Status *</label>
                      <select
                        value={resolveStatus}
                        onChange={(e) => setResolveStatus(e.target.value)}
                        className="w-full text-xs border border-slate-300 p-2 bg-white font-bold"
                      >
                        <option value="IN_PROGRESS">In Progress (Investigation ongoing)</option>
                        <option value="RESOLVED">Resolved (Action taken & communicated)</option>
                        <option value="CLOSED">Closed (Patient satisfaction confirmed)</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Patient Feedback on Closure</label>
                      <select
                        value={feedback}
                        onChange={(e) => setFeedback(e.target.value)}
                        className="w-full text-xs border border-slate-300 p-2 bg-white font-medium"
                      >
                        <option value="SATISFIED">Satisfied with Resolution</option>
                        <option value="DISSATISFIED">Dissatisfied / Escalated</option>
                        <option value="NO_RESPONSE">No Response after Contact</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      Resolution Summary / Corrective Action Taken *
                    </label>
                    <textarea
                      value={resolutionSummary}
                      onChange={(e) => setResolutionSummary(e.target.value)}
                      rows={4}
                      placeholder="Detail the clinical/administrative inquiry, counselled staff, billing adjustment, or apology communicated to the patient..."
                      className="w-full text-xs border border-slate-300 p-3 leading-relaxed"
                      required
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 px-5 py-3 border-t border-slate-200 bg-slate-50 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedTicket(null)}
                    className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition flex items-center gap-1.5"
                  >
                    <CheckCircle size={14} /> Update & Save Redressal
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Patient QR Standee Modal */}
        {showQrModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white border border-slate-300 w-full max-w-lg shadow-2xl animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-900 text-white">
                <div className="flex items-center gap-2">
                  <QrCode size={18} className="text-amber-400" />
                  <h3 className="text-sm font-bold">Patient Feedback QR Standee & Bedside Poster</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowQrModal(false)}
                  className="text-slate-400 hover:text-white p-1"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <p className="text-xs text-slate-600">
                  Print and place this QR poster at <strong>Ward Bedsides</strong>, <strong>OPD Waiting Lounges</strong>, <strong>Billing Desks</strong>, or the <strong>Cafeteria</strong>. Patients scan with any smartphone camera to lodge complaints or share compliments.
                </p>

                {/* Live QR Preview Card */}
                <div className="bg-slate-50 border-2 border-dashed border-slate-300 p-5 text-center">
                  <div className="inline-block bg-white p-3 border border-slate-200 shadow-sm">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt="Patient QR Code"
                        className="w-48 h-48 mx-auto block"
                      />
                    ) : (
                      <div className="w-48 h-48 flex items-center justify-center text-xs text-slate-400">
                        Generating QR Code...
                      </div>
                    )}
                  </div>

                  <p className="text-xs font-bold text-slate-900 mt-3">
                    Scan with Smartphone Camera
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Direct access to Patient Voice & 72-Hour Grievance Desk
                  </p>
                </div>

                {/* Target Portal URL */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-slate-700">
                      QR Target Web Address (URL)
                    </label>
                    <span className="text-[10px] text-slate-400 font-medium">Editable for Hospital Wi-Fi or Domain</span>
                  </div>

                  {/* Preset quick buttons */}
                  <div className="flex flex-wrap items-center gap-1.5 mb-2">
                    {detectedLanIp && (
                      <button
                        type="button"
                        onClick={() => handleUrlChange(`http://${detectedLanIp}:3000/feedback`)}
                        className={`text-[11px] font-semibold px-2.5 py-1 border transition-all ${
                          feedbackUrl.includes(detectedLanIp)
                            ? 'bg-blue-50 border-blue-500 text-blue-700 font-bold shadow-2xs'
                            : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-600'
                        }`}
                      >
                        📶 Hospital Wi-Fi IP ({detectedLanIp})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleUrlChange('http://localhost:3000/feedback')}
                      className={`text-[11px] font-semibold px-2.5 py-1 border transition-all ${
                        feedbackUrl.includes('localhost')
                          ? 'bg-blue-50 border-blue-500 text-blue-700 font-bold shadow-2xs'
                          : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-600'
                      }`}
                    >
                      💻 Localhost (This PC)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUrlChange('https://feedback.celerishospital.com')}
                      className={`text-[11px] font-semibold px-2.5 py-1 border transition-all ${
                        feedbackUrl.includes('celerishospital.com')
                          ? 'bg-blue-50 border-blue-500 text-blue-700 font-bold shadow-2xs'
                          : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-600'
                      }`}
                    >
                      🌐 Public Domain Example
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={feedbackUrl}
                      onChange={(e) => handleUrlChange(e.target.value)}
                      placeholder="e.g. http://192.168.1.26:3000/feedback or https://feedback.yourhospital.com"
                      className="w-full text-xs border border-slate-300 px-3 py-2 bg-white text-slate-900 font-mono focus:outline-none focus:border-blue-600"
                    />
                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      className="px-3 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold flex items-center gap-1.5 shrink-0"
                      title="Copy URL"
                    >
                      {copiedUrl ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                      {copiedUrl ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1">
                    💡 Changing this URL immediately updates the QR Code and the printable A4 poster above.
                  </p>
                </div>

                <div className="p-3 bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                  <p className="font-semibold text-amber-950 flex items-center gap-1.5">
                    <ShieldAlert size={14} className="text-amber-700" />
                    NABH Compliance Feature (PRE.4)
                  </p>
                  <p className="text-[11px] text-amber-800 leading-relaxed">
                    Submissions through this QR code immediately register in this dashboard with an automatic 72-hour resolution deadline.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between px-5 py-3.5 border-t border-slate-200 bg-slate-50">
                <a
                  href="/feedback"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1"
                >
                  Preview Mobile Page <ExternalLink size={13} />
                </a>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowQrModal(false)}
                    className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-100"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintPoster}
                    className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
                  >
                    <Printer size={14} /> Print Bedside Poster (A4)
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
