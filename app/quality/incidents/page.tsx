'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  AlertTriangle, ShieldAlert, Plus, CheckCircle, Clock,
  Filter, Search, RefreshCw, Eye, FileText, Check, X,
  ArrowRight, UserCheck, ShieldCheck, HelpCircle, AlertOctagon, Lock, User
} from 'lucide-react';
import { toast } from 'sonner';
import StandardHeader from '@/app/components/StandardHeader';
import { formatDate } from '@/lib/utils/format';
import { authService, AuthUser } from '@/lib/services/auth.service';

interface Incident {
  id: string;
  incidentNumber?: string;
  department?: string;
  incidentDate?: string;
  incidentType?: 'NEAR_MISS' | 'ADVERSE_EVENT' | 'SENTINEL_EVENT' | string;
  severity?: 'NEAR_MISS' | 'MINOR' | 'MODERATE' | 'MAJOR' | 'CRITICAL' | string;
  category?: string;
  title?: string;
  description?: string;
  cleanDescription?: string;
  immediateAction?: string | null;
  immediateActionTaken?: string | null;
  reportedBy?: string;
  reporterName?: string;
  reporterRole?: string;
  isAnonymous?: boolean | number;
  status?: 'REPORTED' | 'UNDER_INVESTIGATION' | 'CAPA_PROPOSED' | 'RESOLVED' | 'CLOSED' | string;
  rootCause?: string | null;
  why1?: string | null;
  why2?: string | null;
  why3?: string | null;
  why4?: string | null;
  why5?: string | null;
  fiveWhys?: any;
  correctiveAction?: string | null;
  preventiveAction?: string | null;
  capaAssignedTo?: string | null;
  investigatedBy?: string | null;
  capaTargetDate?: string | null;
  createdAt?: string;
}

const getIncidentDisplay = (inc: any) => {
  if (!inc) return { category: 'OTHER', title: 'Clinical Incident', description: '', reportedBy: 'Staff Nurse' };
  let category = inc.category || '';
  let title = inc.title || '';
  let description = inc.cleanDescription || inc.description || '';

  if ((!category || !title) && typeof inc.description === 'string' && inc.description.startsWith('[')) {
    const closeBracketIdx = inc.description.indexOf(']');
    if (closeBracketIdx > 1) {
      if (!category) {
        category = inc.description.substring(1, closeBracketIdx);
      }
      const rest = inc.description.substring(closeBracketIdx + 1).trim();
      const colonIdx = rest.indexOf(':');
      if (colonIdx > -1) {
        if (!title) {
          title = rest.substring(0, colonIdx).trim();
        }
        if (!inc.cleanDescription) {
          description = rest.substring(colonIdx + 1).trim();
        }
      } else {
        if (!title) {
          title = rest;
        }
      }
    }
  }

  if (!category) category = 'OTHER';
  if (!title) title = inc.incidentNumber ? `Incident ${inc.incidentNumber}` : 'Clinical Incident';
  const reportedBy = inc.reporterName || inc.reportedBy || 'Staff Nurse';

  return { category, title, description, reportedBy };
};

const DEFAULT_DEPARTMENTS = [
  'Emergency',
  'ICU / Critical Care',
  'Inpatient Wards',
  'Operation Theatre',
  'Pharmacy',
  'Laboratory',
  'Radiology',
  'Outpatient Dept (OPD)',
  'Nursing Administration',
  'Biomedical Engineering'
];

const CATEGORIES = [
  'MEDICATION_ERROR',
  'PATIENT_FALL',
  'SURGICAL_PROCEDURAL',
  'DIAGNOSTIC_ERROR',
  'INFECTION_CONTROL',
  'EQUIPMENT_FAILURE',
  'TRANSFUSION_REACTION',
  'DOCUMENTATION_ERROR',
  'COMMUNICATION_BREAKDOWN',
  'OTHER'
];

export default function IncidentsPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [departments, setDepartments] = useState<string[]>(DEFAULT_DEPARTMENTS);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterDept, setFilterDept] = useState('ALL');

  // Modals
  const [showReportModal, setShowReportModal] = useState(false);
  const [selectedIncidentForRCA, setSelectedIncidentForRCA] = useState<Incident | null>(null);

  // User Authentication & Permissions
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    try {
      const user = authService.getCurrentUser();
      if (user) {
        setCurrentUser(user);
        const name = user.fullName || user.username;
        if (name) {
          setNewReportedBy(name);
        }
      }
    } catch (e) {
      console.error('Failed to read auth user:', e);
    }
  }, []);

  const userRole = (currentUser?.role || '').toUpperCase();
  const userPriv = (currentUser?.privilege || '').toUpperCase();
  const username = (currentUser?.username || '').toLowerCase();
  // In the hospital setup, Administrators and Doctors hold investigation and RCA authority
  const canInvestigate = userRole === 'ADMIN' || userRole === 'DOCTOR' || userPriv === 'ADMIN' || userPriv === 'DOCTOR' || username === 'admin';

  // New Incident Form State
  const [newDepartment, setNewDepartment] = useState(DEFAULT_DEPARTMENTS[0]);
  const [newIncidentDate, setNewIncidentDate] = useState(new Date().toISOString().slice(0, 16));
  const [newType, setNewType] = useState<'NEAR_MISS' | 'ADVERSE_EVENT' | 'SENTINEL_EVENT'>('NEAR_MISS');
  const [newSeverity, setNewSeverity] = useState<'NEAR_MISS' | 'MINOR' | 'MODERATE' | 'MAJOR' | 'CRITICAL'>('NEAR_MISS');
  const [newCategory, setNewCategory] = useState(CATEGORIES[0]);
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newImmediateAction, setNewImmediateAction] = useState('');
  const [newReportedBy, setNewReportedBy] = useState('Staff Nurse');
  const [newIsAnonymous, setNewIsAnonymous] = useState(false);
  const [submittingIncident, setSubmittingIncident] = useState(false);

  // RCA Form State
  const [rcaWhy1, setRcaWhy1] = useState('');
  const [rcaWhy2, setRcaWhy2] = useState('');
  const [rcaWhy3, setRcaWhy3] = useState('');
  const [rcaWhy4, setRcaWhy4] = useState('');
  const [rcaWhy5, setRcaWhy5] = useState('');
  const [rcaRootCause, setRcaRootCause] = useState('');
  const [rcaCorrective, setRcaCorrective] = useState('');
  const [rcaPreventive, setRcaPreventive] = useState('');
  const [rcaAssignedTo, setRcaAssignedTo] = useState('');
  const [rcaTargetDate, setRcaTargetDate] = useState('');
  const [rcaStatus, setRcaStatus] = useState<Incident['status']>('CAPA_PROPOSED');
  const [savingRCA, setSavingRCA] = useState(false);

  useEffect(() => {
    const fetchDepartments = async () => {
      try {
        const res = await fetch('/api/admin/departments');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && data.length > 0) {
            const dbNames: string[] = data.map((d: any) => d.name).filter(Boolean);
            const merged = Array.from(new Set([...dbNames, ...DEFAULT_DEPARTMENTS]));
            setDepartments(merged);
            setNewDepartment(prev => (merged.includes(prev) ? prev : merged[0]));
          }
        }
      } catch (err) {
        console.error('Failed to load dynamic departments:', err);
      }
    };
    fetchDepartments();
  }, []);

  const fetchIncidents = async () => {
    setLoading(true);
    try {
      let url = '/api/quality/incidents?';
      if (filterType !== 'ALL') url += `incidentType=${filterType}&`;
      if (filterStatus !== 'ALL') url += `status=${filterStatus}&`;
      if (filterDept !== 'ALL') url += `department=${encodeURIComponent(filterDept)}&`;

      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setIncidents(Array.isArray(data) ? data : data.data || []);
      }
    } catch (err) {
      console.error('Failed to load incidents:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIncidents();
  }, [filterType, filterStatus, filterDept]);

  const handleCreateIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDescription.trim()) {
      toast.error('Title and description are required');
      return;
    }
    setSubmittingIncident(true);
    try {
      const res = await fetch('/api/quality/incidents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          department: newDepartment,
          location: newDepartment,
          incidentDate: newIncidentDate.split('T')[0],
          incidentTime: newIncidentDate.split('T')[1]?.slice(0, 5) || '12:00',
          incidentType: newType,
          severity: newSeverity,
          description: `[${newCategory}] ${newTitle}: ${newDescription}`,
          immediateActionTaken: newImmediateAction || 'Immediate stabilization and notification',
          reporterName: newIsAnonymous ? null : newReportedBy,
          reporterRole: 'Staff Nurse',
          isAnonymous: newIsAnonymous
        })
      });

      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.details || data.error || 'Failed to submit incident');

      toast.success(`Incident reported successfully: ${data.incidentNumber || 'Logged'}`);
      setShowReportModal(false);
      // Reset form
      setNewTitle('');
      setNewDescription('');
      setNewImmediateAction('');
      fetchIncidents();
    } catch (err: any) {
      toast.error(err.message || 'Error submitting incident');
    } finally {
      setSubmittingIncident(false);
    }
  };

  const openRCAModal = (inc: any) => {
    setSelectedIncidentForRCA(inc);
    let whys: any = {};
    try {
      if (typeof inc.fiveWhys === 'string') {
        whys = JSON.parse(inc.fiveWhys);
      } else if (inc.fiveWhys && typeof inc.fiveWhys === 'object') {
        whys = inc.fiveWhys;
      }
    } catch {}
    setRcaWhy1(whys.why1 || inc.why1 || '');
    setRcaWhy2(whys.why2 || inc.why2 || '');
    setRcaWhy3(whys.why3 || inc.why3 || '');
    setRcaWhy4(whys.why4 || inc.why4 || '');
    setRcaWhy5(whys.why5 || inc.why5 || '');
    setRcaRootCause(inc.rootCause || '');
    setRcaCorrective(inc.correctiveAction || '');
    setRcaPreventive(inc.preventiveAction || '');
    setRcaAssignedTo(inc.investigatedBy || inc.capaAssignedTo || (canInvestigate ? (currentUser?.fullName || currentUser?.username || '') : ''));
    setRcaTargetDate(inc.capaTargetDate ? inc.capaTargetDate.slice(0, 10) : '');
    setRcaStatus(inc.status === 'REPORTED' ? 'UNDER_INVESTIGATION' : inc.status);
  };

  const handleSaveRCA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIncidentForRCA) return;

    if (!canInvestigate) {
      toast.error('Permission Denied: Only Doctors and Administrators can modify RCA and Investigation Status');
      return;
    }

    setSavingRCA(true);
    try {
      const res = await fetch('/api/quality/incidents', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedIncidentForRCA.id,
          fiveWhys: {
            why1: rcaWhy1,
            why2: rcaWhy2,
            why3: rcaWhy3,
            why4: rcaWhy4,
            why5: rcaWhy5
          },
          rootCause: rcaRootCause,
          correctiveAction: rcaCorrective,
          preventiveAction: rcaPreventive,
          investigatedBy: rcaAssignedTo || currentUser?.fullName || currentUser?.username || 'Hospital Administrator',
          status: rcaStatus
        })
      });

      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Failed to update RCA');

      toast.success('5-Why RCA & CAPA updated successfully');
      setSelectedIncidentForRCA(null);
      fetchIncidents();
    } catch (err: any) {
      toast.error(err.message || 'Error saving RCA');
    } finally {
      setSavingRCA(false);
    }
  };

  // Stats
  const totalCount = incidents.length;
  const nearMissCount = incidents.filter(i => i.incidentType === 'NEAR_MISS').length;
  const sentinelCount = incidents.filter(i => i.incidentType === 'SENTINEL_EVENT').length;
  const openCapaCount = incidents.filter(i => i.status === 'CAPA_PROPOSED' || i.status === 'UNDER_INVESTIGATION').length;

  const filteredIncidents = incidents.filter(i => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    const info = getIncidentDisplay(i);
    return (
      ((i.incidentNumber || '').toLowerCase().includes(q)) ||
      (info.title.toLowerCase().includes(q)) ||
      ((i.department || '').toLowerCase().includes(q)) ||
      (info.category.toLowerCase().includes(q)) ||
      (info.reportedBy.toLowerCase().includes(q)) ||
      (info.description.toLowerCase().includes(q))
    );
  });

  const getSeverityBadge = (s?: string) => {
    switch (s) {
      case 'NEAR_MISS':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'MINOR':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'MODERATE':
        return 'bg-amber-50 text-amber-700 border-amber-300';
      case 'MAJOR':
      case 'CRITICAL':
        return 'bg-rose-50 text-rose-700 border-rose-300 font-bold';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const getStatusBadge = (st?: string) => {
    switch (st) {
      case 'REPORTED':
        return 'bg-amber-50 text-amber-800 border-amber-300';
      case 'UNDER_INVESTIGATION':
        return 'bg-blue-50 text-blue-800 border-blue-300';
      case 'CAPA_PROPOSED':
        return 'bg-purple-50 text-purple-800 border-purple-300';
      case 'RESOLVED':
      case 'CLOSED':
        return 'bg-emerald-50 text-emerald-800 border-emerald-300';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <StandardHeader onSync={fetchIncidents} isSyncing={loading} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-6 space-y-6">
        {/* Page Top Title Bar */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 bg-rose-600 text-white flex items-center justify-center font-bold">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h1 className="text-xl font-black text-slate-900 tracking-tight">
                  Clinical Incident & Near-Miss Management
                </h1>
                <p className="text-xs text-slate-500 font-medium">
                  NABH 6th Edition PSQ.1 & PSQ.2 Standards · 5-Why RCA & CAPA Root Cause Analysis
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {currentUser && (
              <div className={`text-xs px-3 py-2 border font-semibold flex items-center gap-2 ${
                canInvestigate
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                  : 'bg-slate-100 text-slate-700 border-slate-300'
              }`}>
                {canInvestigate ? (
                  <ShieldCheck size={15} className="text-emerald-600" />
                ) : (
                  <Lock size={14} className="text-slate-500" />
                )}
                <span>
                  {canInvestigate ? 'Authorized Investigator' : 'Staff Reporting Mode'}
                </span>
                <span className="text-[11px] text-slate-400 font-mono">
                  ({currentUser.role || 'Staff'})
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowReportModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition shadow-sm"
            >
              <Plus size={15} />
              + Report Incident / Near-Miss
            </button>
          </div>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 p-4 rounded-none shadow-2xs">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Total Recorded</span>
            <div className="text-2xl font-black text-slate-900 mt-1">{totalCount}</div>
            <span className="text-[11px] text-slate-500 font-medium">All logged clinical incidents</span>
          </div>

          <div className="bg-white border border-slate-200 p-4 rounded-none shadow-2xs">
            <span className="text-[10px] uppercase font-bold text-blue-600 tracking-wider">Near-Misses</span>
            <div className="text-2xl font-black text-blue-700 mt-1">{nearMissCount}</div>
            <span className="text-[11px] text-blue-600/80 font-medium">Non-punitive safety reporting</span>
          </div>

          <div className="bg-white border border-slate-200 p-4 rounded-none shadow-2xs">
            <span className="text-[10px] uppercase font-bold text-rose-600 tracking-wider">Sentinel Events</span>
            <div className="text-2xl font-black text-rose-700 mt-1">{sentinelCount}</div>
            <span className="text-[11px] text-rose-600/80 font-medium">Mandatory immediate RCA</span>
          </div>

          <div className="bg-white border border-slate-200 p-4 rounded-none shadow-2xs">
            <span className="text-[10px] uppercase font-bold text-amber-600 tracking-wider">Open CAPA Actions</span>
            <div className="text-2xl font-black text-amber-700 mt-1">{openCapaCount}</div>
            <span className="text-[11px] text-amber-600/80 font-medium">Corrective plans in progress</span>
          </div>
        </div>

        {/* Filters & Search Strip */}
        <div className="bg-white border border-slate-200 p-3 rounded-none shadow-2xs flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2 flex-1 min-w-[240px]">
            <Search size={15} className="text-slate-400 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by INC#, title, department, or category..."
              className="w-full text-xs bg-slate-50 border border-slate-200 px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-800 placeholder:text-slate-400"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={filterType}
              onChange={e => setFilterType(e.target.value)}
              className="text-xs font-semibold bg-white border border-slate-300 px-2.5 py-1.5"
            >
              <option value="ALL">All Types</option>
              <option value="NEAR_MISS">Near-Miss</option>
              <option value="ADVERSE_EVENT">Adverse Event</option>
              <option value="SENTINEL_EVENT">Sentinel Event</option>
            </select>

            <select
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value)}
              className="text-xs font-semibold bg-white border border-slate-300 px-2.5 py-1.5"
            >
              <option value="ALL">All Statuses</option>
              <option value="REPORTED">Reported</option>
              <option value="UNDER_INVESTIGATION">Under Investigation</option>
              <option value="CAPA_PROPOSED">CAPA Proposed</option>
              <option value="RESOLVED">Resolved / Closed</option>
            </select>

            <select
              value={filterDept}
              onChange={e => setFilterDept(e.target.value)}
              className="text-xs font-semibold bg-white border border-slate-300 px-2.5 py-1.5"
            >
              <option value="ALL">All Departments</option>
              {departments.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>

            <button
              type="button"
              onClick={fetchIncidents}
              className="p-1.5 border border-slate-300 text-slate-600 hover:bg-slate-50 transition"
              title="Refresh Incidents"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* Incident Table */}
        <div className="bg-white border border-slate-200 rounded-none shadow-2xs overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-400">
              <RefreshCw size={18} className="animate-spin mx-auto mb-2 text-rose-600" />
              Loading clinical incident records...
            </div>
          ) : filteredIncidents.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              <CheckCircle size={28} className="mx-auto mb-2 text-emerald-500" />
              No clinical incidents found. You can report one using the button above.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="px-4 py-3">Incident #</th>
                    <th className="px-4 py-3">Date & Dept</th>
                    <th className="px-4 py-3">Type & Severity</th>
                    <th className="px-4 py-3">Category & Summary</th>
                    <th className="px-4 py-3">RCA & CAPA Status</th>
                    <th className="px-4 py-3">Reporter</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredIncidents.map(inc => {
                    const info = getIncidentDisplay(inc);
                    return (
                      <tr key={inc.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                          {inc.incidentNumber || 'N/A'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-semibold text-slate-800">{inc.department || 'General'}</div>
                          <div className="text-[10px] text-slate-400">{formatDate(inc.incidentDate || '')}</div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex flex-col gap-1">
                            <span className={`px-2 py-0.5 font-bold border text-[10px] inline-block w-fit ${getSeverityBadge(inc.severity)}`}>
                              {(inc.incidentType || 'NEAR_MISS').replace(/_/g, ' ')}
                            </span>
                            <span className="text-[10px] text-slate-500 font-medium">
                              Severity: {(inc.severity || 'N/A').replace(/_/g, ' ')}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 max-w-sm">
                          <div className="font-bold text-slate-900">{info.title}</div>
                          <div className="text-[11px] text-slate-500 truncate mt-0.5" title={info.description}>
                            {info.description}
                          </div>
                          <span className="text-[10px] text-blue-600 font-semibold">
                            {(info.category || 'OTHER').replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={`px-2.5 py-1 font-bold border text-[11px] inline-block ${getStatusBadge(inc.status)}`}>
                            {(inc.status || 'REPORTED').replace(/_/g, ' ')}
                          </span>
                          {inc.rootCause && (
                            <div className="text-[10px] text-emerald-700 font-medium mt-1 flex items-center gap-1">
                              <Check size={11} /> RCA Completed
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                          {inc.isAnonymous ? (
                            <span className="italic text-slate-400">Anonymous</span>
                          ) : (
                            info.reportedBy
                          )}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openRCAModal(inc)}
                            className={`px-3 py-1.5 font-bold text-xs transition inline-flex items-center gap-1.5 ${
                              canInvestigate
                                ? 'bg-slate-900 hover:bg-slate-800 text-white'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300'
                            }`}
                          >
                            <FileText size={12} />
                            {canInvestigate
                              ? (inc.rootCause ? 'View / Edit RCA' : 'Conduct 5-Why RCA')
                              : (inc.rootCause ? 'View RCA Details' : 'View Incident & RCA')}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ── Modal 1: Report Incident ─────────────────────────────────── */}
        {showReportModal && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
            <div className="bg-white border border-slate-300 max-w-2xl w-full shadow-2xl max-h-[88vh] my-auto flex flex-col overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-rose-50">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="text-rose-600" size={18} />
                  <h3 className="font-bold text-slate-900 text-sm">
                    Report Clinical Incident or Near-Miss
                  </h3>
                </div>
                <button
                  onClick={() => setShowReportModal(false)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleCreateIncident} className="p-6 overflow-y-auto space-y-4 text-xs flex-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Department</label>
                    <select
                      value={newDepartment}
                      onChange={e => setNewDepartment(e.target.value)}
                      className="w-full border border-slate-300 px-2.5 py-1.5 font-medium bg-white"
                    >
                      {departments.map(d => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Date & Time of Incident</label>
                    <input
                      type="datetime-local"
                      value={newIncidentDate}
                      onChange={e => setNewIncidentDate(e.target.value)}
                      className="w-full border border-slate-300 px-2.5 py-1.5 font-medium bg-white"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Incident Type</label>
                    <select
                      value={newType}
                      onChange={e => {
                        const val = e.target.value as any;
                        setNewType(val);
                        if (val === 'NEAR_MISS') setNewSeverity('NEAR_MISS');
                      }}
                      className="w-full border border-slate-300 px-2.5 py-1.5 font-medium bg-white"
                    >
                      <option value="NEAR_MISS">Near-Miss (No harm reached patient)</option>
                      <option value="ADVERSE_EVENT">Adverse Event (Harm occurred)</option>
                      <option value="SENTINEL_EVENT">Sentinel Event (Severe harm / death)</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Severity Grading</label>
                    <select
                      value={newSeverity}
                      onChange={e => setNewSeverity(e.target.value as any)}
                      className="w-full border border-slate-300 px-2.5 py-1.5 font-medium bg-white"
                    >
                      <option value="NEAR_MISS">Near-Miss</option>
                      <option value="MINOR">Minor</option>
                      <option value="MODERATE">Moderate</option>
                      <option value="MAJOR">Major</option>
                      <option value="CRITICAL">Critical</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Clinical Category</label>
                    <select
                      value={newCategory}
                      onChange={e => setNewCategory(e.target.value)}
                      className="w-full border border-slate-300 px-2.5 py-1.5 font-medium bg-white"
                    >
                      {CATEGORIES.map(c => (
                        <option key={c} value={c}>{c.replace('_', ' ')}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Incident Title</label>
                  <input
                    type="text"
                    value={newTitle}
                    onChange={e => setNewTitle(e.target.value)}
                    placeholder="Brief summary of what happened..."
                    className="w-full border border-slate-300 px-3 py-2 font-medium"
                    required
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Detailed Description</label>
                  <textarea
                    value={newDescription}
                    onChange={e => setNewDescription(e.target.value)}
                    rows={4}
                    placeholder="Provide factual details: sequence of events, personnel involved, immediate observation..."
                    className="w-full border border-slate-300 p-3 font-medium resize-none"
                    required
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Immediate Action Taken</label>
                  <textarea
                    value={newImmediateAction}
                    onChange={e => setNewImmediateAction(e.target.value)}
                    rows={2}
                    placeholder="What immediate measures were implemented to safeguard the patient?"
                    className="w-full border border-slate-300 p-3 font-medium resize-none"
                  />
                </div>

                <div className="border-t border-slate-200 pt-3 flex items-center justify-between">
                  <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-800">
                    <input
                      type="checkbox"
                      checked={newIsAnonymous}
                      onChange={e => setNewIsAnonymous(e.target.checked)}
                    />
                    <span>Submit Anonymously (NABH Non-Punitive Safety Protocol)</span>
                  </label>

                  {!newIsAnonymous && (
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500 font-bold">Reporter:</span>
                      <input
                        type="text"
                        value={newReportedBy}
                        onChange={e => setNewReportedBy(e.target.value)}
                        className="border border-slate-300 px-2 py-1 w-40"
                      />
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-4 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setShowReportModal(false)}
                    className="px-4 py-2 border border-slate-300 text-slate-700 font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingIncident}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold transition flex items-center gap-2"
                  >
                    <Check size={14} />
                    {submittingIncident ? 'Submitting...' : 'Submit Incident Report'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ── Modal 2: 5-Why RCA & CAPA Builder ────────────────────────── */}
        {selectedIncidentForRCA && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
            <div className="bg-white border border-slate-300 max-w-3xl w-full shadow-2xl max-h-[88vh] my-auto flex flex-col overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-900 text-white">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="text-emerald-400" size={18} />
                  <h3 className="font-bold text-sm">
                    NABH 5-Why Root Cause Analysis (RCA) & CAPA Protocol
                  </h3>
                </div>
                <button
                  onClick={() => setSelectedIncidentForRCA(null)}
                  className="text-slate-400 hover:text-white"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Incident Snapshot Bar */}
              <div className="bg-slate-100 p-3.5 border-b border-slate-200 flex items-center justify-between text-xs">
                <div>
                  <span className="font-mono font-bold text-blue-700">{selectedIncidentForRCA.incidentNumber || 'N/A'}</span>
                  <span className="mx-2 text-slate-400">·</span>
                  <span className="font-bold text-slate-800">{getIncidentDisplay(selectedIncidentForRCA).title}</span>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {selectedIncidentForRCA.department || 'General'} · {(getIncidentDisplay(selectedIncidentForRCA).category || 'OTHER').replace(/_/g, ' ')}
                  </p>
                </div>
                <span className={`px-2 py-0.5 font-bold border ${getSeverityBadge(selectedIncidentForRCA.severity)}`}>
                  {(selectedIncidentForRCA.severity || 'N/A').replace(/_/g, ' ')}
                </span>
              </div>

              {/* Read-Only Notice for Staff Accounts */}
              {!canInvestigate && (
                <div className="bg-amber-50 border-b border-amber-200 p-3 px-4 flex items-center gap-2.5 text-xs text-amber-900">
                  <Lock size={15} className="text-amber-600 shrink-0" />
                  <div>
                    <span className="font-bold">Read-Only Investigation View:</span> Root Cause Analysis (RCA) and Status updates are restricted to Medical Administrators & Doctors. You are viewing the recorded findings.
                  </div>
                </div>
              )}

              <form onSubmit={handleSaveRCA} className="p-6 overflow-y-auto space-y-4 text-xs flex-1">
                {/* 5-Why Section */}
                <div className="border border-slate-200 p-4 bg-slate-50/50 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
                      <HelpCircle size={14} className="text-blue-600" />
                      Sequential 5-Why Root Cause Investigation
                    </h4>
                    <span className="text-[10px] text-slate-500">Drill down from direct symptom to system failure</span>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-0.5">Why 1: Why did this clinical incident occur?</label>
                    <input
                      type="text"
                      value={rcaWhy1}
                      onChange={e => setRcaWhy1(e.target.value)}
                      disabled={!canInvestigate}
                      placeholder="e.g. Patient was administered wrong medication dosage..."
                      className="w-full border border-slate-300 px-3 py-1.5 font-medium bg-white disabled:bg-slate-100 disabled:text-slate-700 disabled:cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-0.5">Why 2: Why did that occur?</label>
                    <input
                      type="text"
                      value={rcaWhy2}
                      onChange={e => setRcaWhy2(e.target.value)}
                      disabled={!canInvestigate}
                      placeholder="e.g. Two look-alike sound-alike ampoules were kept in adjacent bins..."
                      className="w-full border border-slate-300 px-3 py-1.5 font-medium bg-white disabled:bg-slate-100 disabled:text-slate-700 disabled:cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-0.5">Why 3: Why was that not detected prior to administration?</label>
                    <input
                      type="text"
                      value={rcaWhy3}
                      onChange={e => setRcaWhy3(e.target.value)}
                      disabled={!canInvestigate}
                      placeholder="e.g. Independent double-check bedside protocol was skipped due to rush hour..."
                      className="w-full border border-slate-300 px-3 py-1.5 font-medium bg-white disabled:bg-slate-100 disabled:text-slate-700 disabled:cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-0.5">Why 4: Why was bedside verification protocol bypassed?</label>
                    <input
                      type="text"
                      value={rcaWhy4}
                      onChange={e => setRcaWhy4(e.target.value)}
                      disabled={!canInvestigate}
                      placeholder="e.g. Shift handover was delayed and nurse-to-patient ratio was 1:8..."
                      className="w-full border border-slate-300 px-3 py-1.5 font-medium bg-white disabled:bg-slate-100 disabled:text-slate-700 disabled:cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-0.5">Why 5: What is the fundamental systemic root cause?</label>
                    <input
                      type="text"
                      value={rcaWhy5}
                      onChange={e => setRcaWhy5(e.target.value)}
                      disabled={!canInvestigate}
                      placeholder="e.g. Lack of automated barcode medication administration and LASA color-coded labeling..."
                      className="w-full border border-slate-300 px-3 py-1.5 font-medium bg-white disabled:bg-slate-100 disabled:text-slate-700 disabled:cursor-not-allowed"
                    />
                  </div>
                </div>

                {/* Final Root Cause Summary */}
                <div>
                  <label className="font-bold text-slate-800 block mb-1">Synthesized Root Cause Statement (NABH PSQ)</label>
                  <textarea
                    value={rcaRootCause}
                    onChange={e => setRcaRootCause(e.target.value)}
                    disabled={!canInvestigate}
                    rows={2}
                    placeholder="Concise final root cause determined by Quality / Clinical Safety Committee..."
                    className="w-full border border-slate-300 p-2.5 font-medium resize-none bg-white disabled:bg-slate-100 disabled:text-slate-700 disabled:cursor-not-allowed"
                    required={canInvestigate}
                  />
                </div>

                {/* Corrective & Preventive Action (CAPA) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="border border-blue-200 bg-blue-50/40 p-3">
                    <label className="font-bold text-blue-900 block mb-1">Corrective Action (Immediate Fix)</label>
                    <textarea
                      value={rcaCorrective}
                      onChange={e => setRcaCorrective(e.target.value)}
                      disabled={!canInvestigate}
                      rows={3}
                      placeholder="Immediate remedial action taken to resolve current issue..."
                      className="w-full border border-blue-300 p-2 text-xs font-medium resize-none bg-white disabled:bg-slate-100 disabled:text-slate-700 disabled:cursor-not-allowed"
                      required={canInvestigate}
                    />
                  </div>

                  <div className="border border-emerald-200 bg-emerald-50/40 p-3">
                    <label className="font-bold text-emerald-900 block mb-1">Preventive Action (Systemic Change)</label>
                    <textarea
                      value={rcaPreventive}
                      onChange={e => setRcaPreventive(e.target.value)}
                      disabled={!canInvestigate}
                      rows={3}
                      placeholder="Process redesign, engineering controls, or staff training to ensure zero recurrence..."
                      className="w-full border border-emerald-300 p-2 text-xs font-medium resize-none bg-white disabled:bg-slate-100 disabled:text-slate-700 disabled:cursor-not-allowed"
                      required={canInvestigate}
                    />
                  </div>
                </div>

                {/* Assignment & Status */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-200 pt-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">CAPA Assigned To</label>
                    <input
                      type="text"
                      value={rcaAssignedTo}
                      onChange={e => setRcaAssignedTo(e.target.value)}
                      disabled={!canInvestigate}
                      placeholder="e.g. Nursing Superintendent / Pharmacy HOD"
                      className="w-full border border-slate-300 px-2.5 py-1.5 font-medium bg-white disabled:bg-slate-100 disabled:text-slate-700 disabled:cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Target Completion Date</label>
                    <input
                      type="date"
                      value={rcaTargetDate}
                      onChange={e => setRcaTargetDate(e.target.value)}
                      disabled={!canInvestigate}
                      className="w-full border border-slate-300 px-2.5 py-1.5 font-medium bg-white disabled:bg-slate-100 disabled:text-slate-700 disabled:cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Investigation Status</label>
                    <select
                      value={rcaStatus}
                      onChange={e => setRcaStatus(e.target.value as any)}
                      disabled={!canInvestigate}
                      className="w-full border border-slate-300 px-2.5 py-1.5 font-medium bg-white disabled:bg-slate-100 disabled:text-slate-700 disabled:cursor-not-allowed"
                    >
                      <option value="UNDER_INVESTIGATION">Under Investigation</option>
                      <option value="CAPA_PROPOSED">CAPA Proposed</option>
                      <option value="RESOLVED">Resolved</option>
                      <option value="CLOSED">Closed (Quality Verified)</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-slate-200">
                  {!canInvestigate ? (
                    <span className="text-[11px] text-slate-500 font-medium flex items-center gap-1.5">
                      <Lock size={13} className="text-slate-400" />
                      Read-only mode · Contact Doctor or Admin to update investigation
                    </span>
                  ) : (
                    <span className="text-[11px] text-emerald-700 font-medium flex items-center gap-1">
                      <ShieldCheck size={14} />
                      Editing authorized as {currentUser?.role || 'Administrator'}
                    </span>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedIncidentForRCA(null)}
                      className="px-4 py-2 border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 transition"
                    >
                      Close
                    </button>
                    {canInvestigate && (
                      <button
                        type="submit"
                        disabled={savingRCA}
                        className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold transition flex items-center gap-2"
                      >
                        <Check size={14} />
                        {savingRCA ? 'Saving...' : 'Save 5-Why RCA & CAPA'}
                      </button>
                    )}
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
