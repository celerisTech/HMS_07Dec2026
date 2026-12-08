'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import {
  Search, UserPlus, Bed, Activity, Users, Building,
  Clock, RefreshCw, Eye, FileText, ChevronRight, ChevronLeft,
  Heart, Thermometer, Zap, Phone, Calendar, AlertTriangle,
  TrendingUp, CheckCircle, XCircle, ArrowLeft, MoreVertical,
  Printer, Baby, Sparkles, Pill, Receipt, Stethoscope, User,
  ArrowUpDown, Edit, X, Maximize2, Lock
} from 'lucide-react';
import StandardHeader from '@/app/components/StandardHeader';
import { authService } from '@/lib/services/auth.service';
import { hasModulePermission } from '@/lib/permissions';
import { hmsStore } from '@/lib/services/store.service';
import StandardFormPrintModal from '@/app/components/reports/StandardFormPrintModal';
import AccidentRegisterModal from '@/app/components/emergency/AccidentRegisterModal';
import NewBornCaseSheetModal from '@/app/components/pediatrics/NewBornCaseSheetModal';
import WardBedOccupancyView from '@/app/ip/components/WardBedOccupancyView';
import ConsultantVisitsView from '@/app/ip/components/ConsultantVisitsView';

interface DashboardStats {
  summary: {
    totalAdmitted: number;
    icuPatients: number;
    dischargesDueToday: number;
    totalBeds: number;
    occupiedBeds: number;
    availableBeds: number;
    cleaningBeds: number;
    occupancyRate: number;
    recentAdmissions: number;
    dischargesThisWeek: number;
    avgLengthOfStay: number;
  };
  wardStats: WardStat[];
  activeAdmissions: Admission[];
}

interface WardStat {
  id: string;
  name: string;
  type: string;
  dailyCharge: number;
  totalBeds: number;
  occupiedBeds: number;
  availableBeds: number;
  cleaningBeds: number;
  admissions: number;
  occupancyRate: number;
}

interface Admission {
  id: string;
  admissionNumber?: string;
  admissionDate: string;
  expectedDischargeDate: string | null;
  roomNumber: string;
  bedNumber: string;
  status: string;
  diagnosis: string | null;
  admissionType: string;
  notes?: string | null;
  dischargeDate?: string | null;
  patient: {
    id: string;
    patientId: string;
    firstName: string;
    lastName: string;
    gender: string;
    age: number;
    phone: string;
  };
  doctor: {
    id: string;
    firstName: string;
    lastName: string;
    specialization: string;
  } | null;
  ward: {
    id: string;
    wardName: string;
    wardType: string;
  } | null;
}

const WARD_TYPE_CONFIG: Record<string, { color: string; bg: string; badge: string; dot: string }> = {
  ICU: { color: 'text-red-700', bg: 'bg-red-50', badge: 'bg-red-100 text-red-700 border-red-300', dot: 'bg-red-500' },
  PRIVATE: { color: 'text-amber-700', bg: 'bg-amber-50', badge: 'bg-amber-100 text-amber-700 border-amber-300', dot: 'bg-amber-500' },
  DELUXE: { color: 'text-purple-700', bg: 'bg-purple-50', badge: 'bg-purple-100 text-purple-700 border-purple-300', dot: 'bg-purple-500' },
  GENERAL: { color: 'text-blue-700', bg: 'bg-blue-50', badge: 'bg-blue-100 text-blue-700 border-blue-300', dot: 'bg-blue-500' },
};

function getWardConfig(type: string) {
  return WARD_TYPE_CONFIG[type] || WARD_TYPE_CONFIG.GENERAL;
}

function getDaysAdmitted(admissionDate: string) {
  return Math.max(1, Math.ceil((Date.now() - new Date(admissionDate).getTime()) / (1000 * 60 * 60 * 24)));
}

function getAdmissionPathway(a: Admission): 'OP_TRANSFER' | 'EMERGENCY' | 'ACCIDENT_MLC' | 'MATERNITY' {
  if (
    a.admissionType === 'TRAUMA_MLC' ||
    a.admissionType === 'ACCIDENT_MLC' ||
    a.notes?.includes('[MLC_AR:') ||
    a.diagnosis?.toLowerCase().includes('accident') ||
    a.diagnosis?.toLowerCase().includes('mlc') ||
    a.diagnosis?.toLowerCase().includes('trauma') ||
    a.diagnosis?.toLowerCase().includes('rta')
  ) {
    return 'ACCIDENT_MLC';
  }

  if (
    a.admissionType === 'MATERNITY' ||
    a.ward?.wardName?.toLowerCase().includes('matern') ||
    a.ward?.wardName?.toLowerCase().includes('labor') ||
    a.diagnosis?.toLowerCase().includes('delivery') ||
    a.diagnosis?.toLowerCase().includes('maternity') ||
    a.diagnosis?.toLowerCase().includes('cesarean') ||
    a.diagnosis?.toLowerCase().includes('antenatal')
  ) {
    return 'MATERNITY';
  }

  if (
    a.admissionType === 'EMERGENCY' ||
    a.ward?.wardType === 'ICU' ||
    a.ward?.wardName?.toLowerCase().includes('emergency') ||
    a.ward?.wardName?.toLowerCase().includes('casualty') ||
    a.ward?.wardName?.toLowerCase().includes('icu') ||
    a.notes?.includes('[EMERGENCY:')
  ) {
    return 'EMERGENCY';
  }

  return 'OP_TRANSFER';
}

type QuickFilterType = 'ALL' | 'OP_TRANSFER' | 'EMERGENCY' | 'MLC' | 'ACCIDENT_MLC' | 'MATERNITY' | 'ICU' | 'GENERAL' | 'DUE';

export default function IpDashboard() {
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats | null>(() => hmsStore.get('ip_dashboard_stats'));
  const [loading, setLoading] = useState<boolean>(() => !hmsStore.get('ip_dashboard_stats'));
  const [searchQuery, setSearchQuery] = useState('');
  const [filterWard, setFilterWard] = useState('');
  const [filterDoctor, setFilterDoctor] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickFilterType>('ALL');
  const [pageSize, setPageSize] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [activeActionMenuId, setActiveActionMenuId] = useState<string | null>(null);

  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [viewMode, setViewMode] = useState<'active' | 'history' | 'wards' | 'consultant-visits'>('active');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab');
      if (tab === 'wards' || tab === 'occupancy') {
        setViewMode('wards');
      } else if (tab === 'history') {
        setViewMode('history');
      } else if (tab === 'consultant-visits' || tab === 'consultant') {
        setViewMode('consultant-visits');
      }
    }
  }, []);

  const handleTabChange = (mode: 'active' | 'history' | 'wards' | 'consultant-visits') => {
    setViewMode(mode);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (mode === 'active') {
        url.searchParams.delete('tab');
      } else {
        url.searchParams.set('tab', mode);
      }
      window.history.replaceState(null, '', url.toString());
    }
  };
  const [manageTab, setManageTab] = useState<'MANAGE_IP' | 'SURGERY' | 'EMERGENCY' | 'WARD' | 'BLOOD' | 'LABOUR'>('MANAGE_IP');
  const [dischargedAdmissions, setDischargedAdmissions] = useState<Admission[]>(() => hmsStore.get('ip_discharged_admissions') || []);
  const [historyLoading, setHistoryLoading] = useState<boolean>(() => !hmsStore.get('ip_discharged_admissions'));

  // Clinical Standard Forms & Modals
  const [showStandardForms, setShowStandardForms] = useState(false);
  const [showAccidentModal, setShowAccidentModal] = useState(false);
  const [showNewBornModal, setShowNewBornModal] = useState(false);

  // Edit Admission Modal State
  const [currentUser, setCurrentUser] = useState<any>(null);
  useEffect(() => {
    setCurrentUser(authService.getCurrentUser());
  }, []);
  const userRole = currentUser?.role?.toUpperCase();
  const userPriv = currentUser?.privilege?.toUpperCase();
  const userName = currentUser?.username?.toLowerCase();
  const isAdm = userRole === 'ADMIN' || userPriv === 'ADMIN' || userName === 'admin';
  const isDoc = !isAdm && (userRole === 'DOCTOR' || userPriv === 'DOCTOR' || userPriv === 'CONSULTANT' || !!currentUser?.doctorInfo);
  const isNurse = userRole === 'NURSE' || userPriv === 'NURSE';

  useEffect(() => {
    if (isDoc && (viewMode === 'wards' || viewMode === 'consultant-visits')) {
      setViewMode('active');
    }
  }, [isDoc, viewMode]);
  const isReceptionist = !isAdm && !isDoc && !isNurse && (userRole === 'FRONT_DESK' || userPriv === 'FRONT_DESK' || userRole === 'RECEPTIONIST' || userPriv === 'RECEPTIONIST');
  const canCreateAdmission = !isNurse && (isAdm || userPriv === 'FRONT_DESK' || userPriv === 'RECEPTIONIST' || hasModulePermission(currentUser, 'ip_management', 'create'));

  const [editingAdmission, setEditingAdmission] = useState<Admission | null>(null);
  const [allDoctors, setAllDoctors] = useState<any[]>([]);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editFormData, setEditFormData] = useState({
    doctorId: '',
    admissionType: 'REGULAR',
    diagnosis: '',
    expectedDischargeDate: '',
    notes: '',
  });

  const loadDoctorsIfNeeded = useCallback(() => {
    const cached = hmsStore.get<any[]>('ip_active_doctors', true);
    if (cached) {
      setAllDoctors(cached);
      return;
    }
    if (allDoctors.length > 0) return;
    fetch('/api/employees?type=DOCTOR&status=ACTIVE&limit=100')
      .then(r => r.json())
      .then(res => {
        if (res.success && Array.isArray(res.data)) {
          setAllDoctors(res.data);
          hmsStore.set('ip_active_doctors', res.data, 300000);
        }
      })
      .catch(() => {});
  }, [allDoctors.length]);

  const handleOpenEditModal = (admission: Admission) => {
    loadDoctorsIfNeeded();
    setActiveActionMenuId(null);
    setEditingAdmission(admission);
    setEditFormData({
      doctorId: admission.doctor?.id || '',
      admissionType: admission.admissionType || 'REGULAR',
      diagnosis: admission.diagnosis || '',
      expectedDischargeDate: admission.expectedDischargeDate ? admission.expectedDischargeDate.slice(0, 10) : '',
      notes: admission.notes || '',
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAdmission) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/ip/admissions/${editingAdmission.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          doctorId: editFormData.doctorId || null,
          admissionType: editFormData.admissionType,
          diagnosis: editFormData.diagnosis,
          expectedDischargeDate: editFormData.expectedDischargeDate || null,
          notes: editFormData.notes,
        })
      });
      if (!res.ok) throw new Error('Failed to update admission');
      setEditingAdmission(null);
      fetchDashboardData();
    } catch (err: any) {
      alert(err.message || 'Could not update admission');
    } finally {
      setSavingEdit(false);
    }
  };

  // Close action menus when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.action-menu-dropdown') && !target.closest('.action-menu-trigger')) {
        setActiveActionMenuId(null);
      }
    };
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, []);

  const fetchDashboardData = useCallback(async () => {
    try {
      const res = await fetch('/api/ip/dashboard/stats');
      if (!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      setStats(data);
      hmsStore.set('ip_dashboard_stats', data, 30000);

      if (Array.isArray(data.activeAdmissions)) {
        data.activeAdmissions.forEach((adm: any) => {
          hmsStore.set(`ip_admission_${adm.id}`, adm, 60000);
        });
      }

      setLastUpdated(new Date());
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchHistory = async () => {
    if (!hmsStore.get('ip_discharged_admissions')) {
      setHistoryLoading(true);
    }
    try {
      const res = await fetch('/api/ip/dashboard/discharged-admissions');
      if (res.ok) {
        const data = await res.json();
        setDischargedAdmissions(data);
        hmsStore.set('ip_discharged_admissions', data, 30000);

        if (Array.isArray(data)) {
          data.forEach((adm: any) => {
            hmsStore.set(`ip_admission_${adm.id}`, adm, 60000);
          });
        }
      }
    } catch (error) {
      console.error(error);
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => { fetchDashboardData(); }, [fetchDashboardData]);
  useEffect(() => { if (viewMode === 'history') fetchHistory(); }, [viewMode]);
  useEffect(() => {
    if (viewMode === 'history' || viewMode === 'wards' || viewMode === 'consultant-visits') return;
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      fetchDashboardData();
    }, 30000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') fetchDashboardData();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [fetchDashboardData, viewMode]);

  const admissions = viewMode === 'history' ? dischargedAdmissions : (stats?.activeAdmissions || []);

  // Extract unique doctors for filtering
  const doctorsList = useMemo(() => {
    const map = new Map<string, string>();
    admissions.forEach(a => {
      if (a.doctor?.id) {
        map.set(a.doctor.id, `Dr. ${a.doctor.firstName} ${a.doctor.lastName}`);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [admissions]);

  // Quick filter counts
  const filterCounts = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    let opTransfer = 0;
    let emergency = 0;
    let mlc = 0;
    let maternity = 0;

    admissions.forEach(a => {
      const pw = getAdmissionPathway(a);
      if (pw === 'OP_TRANSFER') opTransfer++;
      else if (pw === 'EMERGENCY') emergency++;
      else if (pw === 'ACCIDENT_MLC') mlc++;
      else if (pw === 'MATERNITY') maternity++;
    });

    return {
      all: admissions.length,
      opTransfer,
      emergency,
      mlc,
      maternity,
      icu: admissions.filter(a => a.ward?.wardType === 'ICU').length,
      general: admissions.filter(a => a.ward?.wardType !== 'ICU').length,
      due: admissions.filter(a => a.expectedDischargeDate && new Date(a.expectedDischargeDate).toISOString().slice(0, 10) <= today).length,
    };
  }, [admissions]);

  // Filter admissions
  const filteredAdmissions = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return admissions.filter(a => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch = !q ||
        a.patient.firstName.toLowerCase().includes(q) ||
        a.patient.lastName.toLowerCase().includes(q) ||
        a.patient.patientId.toLowerCase().includes(q) ||
        a.patient.phone.includes(q) ||
        (a.admissionNumber && a.admissionNumber.toLowerCase().includes(q)) ||
        (a.id && a.id.toLowerCase().includes(q)) ||
        (a.roomNumber && a.roomNumber.toLowerCase().includes(q)) ||
        (a.bedNumber && a.bedNumber.toLowerCase().includes(q)) ||
        (a.diagnosis && a.diagnosis.toLowerCase().includes(q)) ||
        (a.doctor && `${a.doctor.firstName} ${a.doctor.lastName}`.toLowerCase().includes(q));

      const matchesWard = !filterWard || a.ward?.id === filterWard;
      const matchesDoctor = !filterDoctor || a.doctor?.id === filterDoctor;

      let matchesQuick = true;
      const pw = getAdmissionPathway(a);

      if (quickFilter === 'OP_TRANSFER') {
        matchesQuick = pw === 'OP_TRANSFER';
      } else if (quickFilter === 'EMERGENCY') {
        matchesQuick = pw === 'EMERGENCY';
      } else if (quickFilter === 'MLC' || quickFilter === 'ACCIDENT_MLC') {
        matchesQuick = pw === 'ACCIDENT_MLC';
      } else if (quickFilter === 'MATERNITY') {
        matchesQuick = pw === 'MATERNITY';
      } else if (quickFilter === 'ICU') {
        matchesQuick = a.ward?.wardType === 'ICU';
      } else if (quickFilter === 'GENERAL') {
        matchesQuick = a.ward?.wardType !== 'ICU';
      } else if (quickFilter === 'DUE') {
        matchesQuick = !!(a.expectedDischargeDate && new Date(a.expectedDischargeDate).toISOString().slice(0, 10) <= today);
      }

      return matchesSearch && matchesWard && matchesDoctor && matchesQuick;
    });
  }, [admissions, searchQuery, filterWard, filterDoctor, quickFilter]);

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(filteredAdmissions.length / pageSize));
  const paginatedAdmissions = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredAdmissions.slice(start, start + pageSize);
  }, [filteredAdmissions, currentPage, pageSize]);

  const s = stats?.summary;

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col font-sans text-slate-800">
      <StandardHeader />

      {/* ── Sub Navigation Strip (Only Real Functional Tabs) ─────────────────────────── */}
      <div className="bg-[#f1f5f9] border-b border-slate-300 px-4 pt-1 flex items-center justify-between text-xs shrink-0 overflow-x-auto">
        <div className="flex items-center gap-1">
          {/* 1. All Active Inpatients */}
          <button
            type="button"
            onClick={() => {
              handleTabChange('active');
              setQuickFilter('ALL');
              setCurrentPage(1);
            }}
            className={`px-3.5 py-2 transition-all text-xs cursor-pointer font-bold whitespace-nowrap flex items-center gap-1.5 ${
              viewMode === 'active' && quickFilter === 'ALL'
                ? 'border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 -mb-[1px] z-10 shadow-2xs'
                : 'text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50'
            }`}
          >
            <Users size={13} />
            <span>Active Inpatients ({stats?.activeAdmissions?.length || 0})</span>
          </button>

          {/* 2. OP Transfer Pathway */}
          <button
            type="button"
            onClick={() => {
              handleTabChange('active');
              setQuickFilter('OP_TRANSFER');
              setCurrentPage(1);
            }}
            className={`px-3.5 py-2 transition-all text-xs cursor-pointer font-bold whitespace-nowrap flex items-center gap-1.5 ${
              viewMode === 'active' && quickFilter === 'OP_TRANSFER'
                ? 'border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 -mb-[1px] z-10 shadow-2xs'
                : 'text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50'
            }`}
          >
            <Stethoscope size={13} className="text-blue-600" />
            <span>OP Transfer ({filterCounts.opTransfer})</span>
          </button>

          {/* 3. Emergency (ER) Pathway */}
          <button
            type="button"
            onClick={() => {
              handleTabChange('active');
              setQuickFilter('EMERGENCY');
              setCurrentPage(1);
            }}
            className={`px-3.5 py-2 transition-all text-xs cursor-pointer font-bold whitespace-nowrap flex items-center gap-1.5 ${
              viewMode === 'active' && quickFilter === 'EMERGENCY'
                ? 'border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 -mb-[1px] z-10 shadow-2xs'
                : 'text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50'
            }`}
          >
            <Zap size={13} className="text-red-600" />
            <span>Emergency (ER) ({filterCounts.emergency})</span>
          </button>

          {/* 4. Accident / MLC Pathway */}
          <button
            type="button"
            onClick={() => {
              handleTabChange('active');
              setQuickFilter('MLC');
              setCurrentPage(1);
            }}
            className={`px-3.5 py-2 transition-all text-xs cursor-pointer font-bold whitespace-nowrap flex items-center gap-1.5 ${
              viewMode === 'active' && (quickFilter === 'MLC' || quickFilter === 'ACCIDENT_MLC')
                ? 'border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 -mb-[1px] z-10 shadow-2xs'
                : 'text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50'
            }`}
          >
            <AlertTriangle size={13} className="text-rose-600" />
            <span>Accident / MLC ({filterCounts.mlc})</span>
          </button>

          {/* 5. Maternity Pathway */}
          <button
            type="button"
            onClick={() => {
              handleTabChange('active');
              setQuickFilter('MATERNITY');
              setCurrentPage(1);
            }}
            className={`px-3.5 py-2 transition-all text-xs cursor-pointer font-bold whitespace-nowrap flex items-center gap-1.5 ${
              viewMode === 'active' && quickFilter === 'MATERNITY'
                ? 'border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 -mb-[1px] z-10 shadow-2xs'
                : 'text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50'
            }`}
          >
            <Baby size={13} className="text-pink-600" />
            <span>Maternity ({filterCounts.maternity})</span>
          </button>

          <span className="h-4 w-[1px] bg-slate-300 mx-1 self-center" />

          {/* 6. Discharge History */}
          <button
            type="button"
            onClick={() => handleTabChange('history')}
            className={`px-3.5 py-2 transition-all text-xs cursor-pointer font-bold whitespace-nowrap flex items-center gap-1.5 ${
              viewMode === 'history'
                ? 'border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 -mb-[1px] z-10 shadow-2xs'
                : 'text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50'
            }`}
          >
            <Clock size={13} />
            <span>Discharge History</span>
          </button>

          {/* 7. Ward & Beds Occupancy */}
          {!isDoc && (
            <button
              type="button"
              onClick={() => handleTabChange('wards')}
              className={`px-3.5 py-2 transition-all text-xs cursor-pointer font-bold whitespace-nowrap flex items-center gap-1.5 ${
                viewMode === 'wards'
                  ? 'border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 -mb-[1px] z-10 shadow-2xs'
                  : 'text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50'
              }`}
            >
              <Building size={13} />
              <span>Ward & Beds Occupancy</span>
            </button>
          )}

          {/* 8. Consultant Bedside Visits Master Register */}
          {!isDoc && (
            <button
              type="button"
              onClick={() => handleTabChange('consultant-visits')}
              className={`px-3.5 py-2 transition-all text-xs cursor-pointer font-bold whitespace-nowrap flex items-center gap-1.5 ${
                viewMode === 'consultant-visits'
                  ? 'border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 -mb-[1px] z-10 shadow-2xs'
                  : 'text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50'
              }`}
            >
              <Stethoscope size={13} className={viewMode === 'consultant-visits' ? 'text-[#ea580c]' : 'text-teal-700'} />
              <span>Consultant Visits</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 pb-1 shrink-0">
          <span className="text-[11px] text-slate-500 font-mono" suppressHydrationWarning>
            Updated: {lastUpdated.toLocaleTimeString()}
          </span>
          <button
            onClick={() => {
              if (viewMode === 'history') fetchHistory();
              else if (viewMode === 'active') fetchDashboardData();
            }}
            className="p-1 hover:bg-slate-200 text-slate-600 rounded transition cursor-pointer"
            title="Refresh Table"
          >
            <RefreshCw size={13} className={loading || historyLoading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      <main className="flex-1 w-full mx-auto px-4 py-2 flex flex-col space-y-2.5">
        {viewMode === 'wards' ? (
          <WardBedOccupancyView onRefreshStats={fetchDashboardData} />
        ) : viewMode === 'consultant-visits' ? (
          <ConsultantVisitsView embedded={true} />
        ) : (
          <>
            {/* ── Toolbar Strip (Only Real Functional Controls) ── */}
        <div className="bg-white border border-slate-300 rounded p-2 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
          <div className="flex flex-wrap items-center gap-2">
            {/* Status / Quick Filter */}
            <select
              className="px-3 py-1.5 bg-white border border-slate-300 text-xs text-slate-800 rounded font-semibold focus:outline-none focus:border-teal-500 cursor-pointer min-w-[150px]"
              value={quickFilter}
              onChange={(e) => { setQuickFilter(e.target.value as any); setCurrentPage(1); }}
            >
              <option value="ALL">All Categories ({filterCounts.all})</option>
              <option value="OP_TRANSFER">OP Transfer ({filterCounts.opTransfer})</option>
              <option value="EMERGENCY">Emergency (ER) ({filterCounts.emergency})</option>
              <option value="MLC">Accident / MLC ({filterCounts.mlc})</option>
              <option value="MATERNITY">Maternity ({filterCounts.maternity})</option>
              <option value="ICU">ICU / Critical ({filterCounts.icu})</option>
              <option value="GENERAL">General Wards ({filterCounts.general})</option>
              <option value="DUE">Due Discharge ({filterCounts.due})</option>
            </select>

            {/* Real Ward Filter */}
            {stats?.wardStats && stats.wardStats.length > 0 && (
              <select
                className="px-3 py-1.5 bg-white border border-slate-300 text-xs text-slate-800 rounded font-medium focus:outline-none focus:border-teal-500 cursor-pointer"
                value={filterWard}
                onChange={(e) => { setFilterWard(e.target.value); setCurrentPage(1); }}
              >
                <option value="">All Wards ({stats.wardStats.length})</option>
                {stats.wardStats.map(w => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
            )}

            {/* Real Doctor Filter */}
            {doctorsList.length > 0 && (
              <select
                className="px-3 py-1.5 bg-white border border-slate-300 text-xs text-slate-800 rounded font-medium focus:outline-none focus:border-teal-500 cursor-pointer"
                value={filterDoctor}
                onChange={(e) => { setFilterDoctor(e.target.value); setCurrentPage(1); }}
              >
                <option value="">All Doctors ({doctorsList.length})</option>
                {doctorsList.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            )}
          </div>

          {/* Right Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded text-xs font-bold shadow-2xs transition cursor-pointer flex items-center gap-1.5"
            >
              <Printer size={13} />
              <span>Print</span>
            </button>

            {canCreateAdmission && (
              <Link
                href={`/ip/admissions/new?returnUrl=/ip/dashboard${
                  quickFilter === 'EMERGENCY' ? '&pathway=EMERGENCY' :
                  quickFilter === 'MLC' || quickFilter === 'ACCIDENT_MLC' ? '&pathway=ACCIDENT_MLC' :
                  quickFilter === 'MATERNITY' ? '&pathway=MATERNITY' :
                  quickFilter === 'OP_TRANSFER' ? '&pathway=OP_TRANSFER' : ''
                }`}
                className="px-3.5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded text-xs font-bold shadow-xs transition cursor-pointer flex items-center gap-1.5"
              >
                <UserPlus size={14} />
                <span>+ New Admission</span>
              </Link>
            )}
          </div>
        </div>

        {/* ── Nurse-Initiated Discharge Approval Queue (Doctor / Admin) ── */}
        {!isNurse && !isReceptionist && (stats?.activeAdmissions || []).some((a) => a.notes?.includes('[DISCHARGE_PENDING:')) && (
          <div className="bg-amber-50 border border-amber-300 rounded px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs shadow-2xs shrink-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Clock size={15} className="text-amber-700 shrink-0" />
              <span className="font-bold text-amber-950">
                Discharge Approval Pending ({(stats?.activeAdmissions || []).filter((a) => a.notes?.includes('[DISCHARGE_PENDING:')).length}):
              </span>
              {(stats?.activeAdmissions || [])
                .filter((a) => a.notes?.includes('[DISCHARGE_PENDING:'))
                .map((a) => (
                  <Link
                    key={a.id}
                    href={`/ip/admissions/${a.id}?tab=discharge&returnUrl=${encodeURIComponent('/ip/dashboard')}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white hover:bg-emerald-50 border border-amber-300 hover:border-emerald-400 rounded font-bold text-slate-900 hover:text-emerald-800 transition shadow-2xs"
                  >
                    <span>{a.patient.firstName} {a.patient.lastName}</span>
                    <span className="text-[10px] font-mono text-slate-500">({a.roomNumber} · {a.bedNumber})</span>
                    <span className="text-[10px] font-extrabold text-emerald-700 uppercase">Approve &rarr;</span>
                  </Link>
                ))}
            </div>
          </div>
        )}

        {/* ── Entries and Search Controls (Image 2 Match) ─────────────────── */}
        <div className="flex items-center justify-between text-xs text-slate-700 px-1 shrink-0">
          <div className="flex items-center gap-1.5">
            <span>Show</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="border border-slate-300 rounded px-2 py-0.5 bg-white text-xs text-slate-800 cursor-pointer font-medium"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <span>Entries</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-700">Search :</span>
            <div className="relative">
              <input
                type="text"
                placeholder=""
                value={searchQuery}
                onChange={e => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                className="px-2.5 py-0.5 border border-slate-300 rounded text-xs w-64 focus:outline-none focus:border-teal-600 bg-white shadow-2xs font-medium"
              />
            </div>
          </div>
        </div>

        {/* ── Table Container (Exact MocDoc Excel-Grid Style Matching Image 2) ── */}
        <div className="bg-white border border-slate-300 rounded shadow-2xs overflow-hidden flex-1 flex flex-col">
          {historyLoading && viewMode === 'history' ? (
            <div className="py-20 text-center">
              <RefreshCw className="animate-spin text-teal-600 mx-auto mb-3" size={28} />
              <p className="text-slate-500 text-xs font-semibold">Loading discharge records...</p>
            </div>
          ) : filteredAdmissions.length === 0 ? (
            <div className="py-16 text-center">
              <Bed className="text-slate-300 mx-auto mb-3" size={42} />
              <p className="text-slate-700 font-bold text-xs uppercase tracking-wide">
                {viewMode === 'active' ? 'No active inpatients found' : 'No discharge history found'}
              </p>
              <p className="text-slate-500 text-xs mt-1">
                {searchQuery || filterWard || filterDoctor || quickFilter !== 'ALL'
                  ? 'Try clearing your search query or filter chips'
                  : 'All ward beds are currently unoccupied'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                {/* MocDoc Amber Header with Dividers */}
                <thead className="bg-[#f8fafc] border-b border-slate-300 text-[#b45309] font-bold text-[11px] uppercase tracking-wider select-none sticky top-0 z-10 shadow-xs">
                  <tr className="divide-x divide-slate-200">
                    <th className="px-2 py-2 text-center w-10">
                      <div className="flex items-center justify-center gap-0.5">
                        <span>S.No</span>
                        <ArrowUpDown size={10} className="opacity-40" />
                      </div>
                    </th>
                    <th className="px-2.5 py-2 min-w-[95px]">
                      <div className="flex items-center gap-1">
                        <span>ID</span>
                        <ArrowUpDown size={10} className="opacity-40" />
                      </div>
                    </th>
                    <th className="px-3 py-2 min-w-[170px]">
                      <div className="flex items-center gap-1">
                        <span>Name</span>
                        <ArrowUpDown size={10} className="opacity-40" />
                      </div>
                    </th>
                    <th className="px-2 py-2 text-center min-w-[70px]">
                      <div className="flex items-center justify-center gap-1">
                        <span>Age</span>
                        <ArrowUpDown size={10} className="opacity-40" />
                      </div>
                    </th>
                    <th className="px-1.5 py-2 text-center min-w-[55px]">
                      <div className="flex items-center justify-center gap-0.5">
                        <span>Gender</span>
                        <ArrowUpDown size={10} className="opacity-40" />
                      </div>
                    </th>
                    <th className="px-3 py-2 min-w-[160px]">
                      <div className="flex items-center gap-1">
                        <span>Requested By</span>
                        <ArrowUpDown size={10} className="opacity-40" />
                      </div>
                    </th>
                    <th className="px-2 py-2 text-center min-w-[65px]">
                      <div className="flex items-center justify-center gap-1">
                        <span>Type</span>
                        <ArrowUpDown size={10} className="opacity-40" />
                      </div>
                    </th>
                    <th className="px-2.5 py-2 min-w-[110px]">
                      <div className="flex items-center gap-1">
                        <span>IP Type</span>
                        <ArrowUpDown size={10} className="opacity-40" />
                      </div>
                    </th>
                    <th className="px-2.5 py-2 min-w-[130px]">
                      <div className="flex items-center gap-1">
                        <span>Admitted On</span>
                        <ArrowUpDown size={10} className="opacity-40" />
                      </div>
                    </th>
                    <th className="px-2 py-2 text-center min-w-[70px]">
                      <div className="flex items-center justify-center gap-1">
                        <span>Ward</span>
                        <ArrowUpDown size={10} className="opacity-40" />
                      </div>
                    </th>
                    <th className="px-3 py-2 min-w-[130px]">
                      <div className="flex items-center gap-1">
                        <span>Room</span>
                        <ArrowUpDown size={10} className="opacity-40" />
                      </div>
                    </th>
                    <th className="px-2 py-2 text-center min-w-[50px]">
                      <div className="flex items-center justify-center gap-0.5">
                        <span>Days</span>
                        <ArrowUpDown size={10} className="opacity-40" />
                      </div>
                    </th>
                    <th className="px-3 py-2 min-w-[130px] text-right">
                      <span>Bills</span>
                    </th>
                    <th className="px-2 py-2 text-center w-12">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {paginatedAdmissions.map((admission, idx) => {
                    const sNo = (currentPage - 1) * pageSize + idx + 1;
                    const days = getDaysAdmitted(admission.admissionDate);
                    const wardCfg = getWardConfig(admission.ward?.wardType || 'GENERAL');
                    const isICU = admission.ward?.wardType === 'ICU';
                    const isDischarged = admission.status === 'discharged';
                    const isMLC = admission.admissionType === 'TRAUMA_MLC' || !!admission.notes?.includes('[MLC_AR:');
                    const isMaternity = admission.admissionType === 'MATERNITY';
                    const isEven = idx % 2 === 1;

                    // Formatted Admission Date (e.g. 05/05/2025 05:00 PM)
                    const admDateObj = admission.admissionDate ? new Date(admission.admissionDate) : new Date();
                    const formattedDate = format(admDateObj, 'dd/MM/yyyy');
                    const formattedTime = format(admDateObj, 'hh:mm a');

                    // Accurate Real Financial Calculations from Database
                    const billing = (admission as any)?.billingSummary;
                    const dailyRate = billing?.dailyRate ||
                      parseFloat((admission.ward as any)?.dailyRoomCharge?.toString() ||
                                 (admission.ward as any)?.dailyCharge?.toString() ||
                                 (admission.ward?.wardType === 'ICU' ? '2500' : '1000'));
                    const totalAmt = billing ? billing.totalAmount : Math.round(days * dailyRate);
                    const discountAmt = billing ? billing.discountAmount : 0;
                    const advanceAmt = billing ? billing.advancePaid : 0;
                    const coPaymentAmt = billing ? billing.coPayment : 0;
                    const amtPayable = billing ? billing.amtPayable : Math.max(0, totalAmt - discountAmt - advanceAmt - coPaymentAmt);

                    return (
                      <tr
                        key={admission.id}
                        className={`divide-x divide-slate-200 transition-colors ${
                          isEven ? 'bg-[#fcfdfd]' : 'bg-white'
                        } hover:bg-amber-50/40`}
                      >
                        {/* 1. S.No */}
                        <td className="px-2 py-2 text-center font-mono text-[11px] font-bold text-slate-500">
                          {sNo}
                        </td>

                        {/* 2. ID (UHID with Checkmark) */}
                        <td className="px-2.5 py-2 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-semibold text-slate-700 text-[11px]">
                              {admission.patient.patientId}
                            </span>
                            <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded bg-emerald-600 text-white text-[9px] font-bold">
                              ✓
                            </span>
                          </div>
                        </td>

                        {/* 4. Name */}
                        <td className="px-3 py-2">
                          {isReceptionist ? (
                            <span className="font-bold text-slate-900 text-xs block">
                              {admission.patient.firstName} {admission.patient.lastName}
                            </span>
                          ) : (
                            <Link
                              href={`/ip/admissions/${admission.id}?returnUrl=${encodeURIComponent('/ip/dashboard')}`}
                              className="font-bold text-slate-900 hover:text-teal-700 hover:underline cursor-pointer text-xs block"
                            >
                              {admission.patient.firstName} {admission.patient.lastName}
                            </Link>
                          )}
                          {admission.diagnosis && (
                            <div className="text-[10px] text-slate-500 truncate max-w-[170px]" title={admission.diagnosis}>
                              {admission.diagnosis}
                            </div>
                          )}
                          {admission.notes?.includes('[DISCHARGE_PENDING:') && (
                            isNurse || isReceptionist ? (
                              <span className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 bg-amber-100 text-amber-800 border border-amber-300 rounded text-[9.5px] font-bold">
                                <Clock size={10} /> Pending Dr. Approval
                              </span>
                            ) : (
                              <Link
                                href={`/ip/admissions/${admission.id}?tab=discharge&returnUrl=${encodeURIComponent('/ip/dashboard')}`}
                                className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-300 rounded text-[9.5px] font-bold transition"
                              >
                                <Clock size={10} /> Discharge Approval Pending &rarr;
                              </Link>
                            )
                          )}
                        </td>

                        {/* 5. Age */}
                        <td className="px-2 py-2 text-center whitespace-nowrap text-slate-700 text-xs font-medium">
                          {admission.patient.age ? `${admission.patient.age} Years` : '—'}
                        </td>

                        {/* 6. Gender */}
                        <td className="px-1.5 py-2 text-center whitespace-nowrap text-slate-700 font-bold text-xs">
                          {admission.patient.gender ? admission.patient.gender.charAt(0).toUpperCase() : '—'}
                        </td>

                        {/* 7. Requested By (Attending Doctor with clickable ✏️) */}
                        <td className="px-3 py-2 text-xs">
                          <div className="flex items-center gap-1.5 text-slate-800 font-semibold">
                            <span>Dr. {admission.doctor ? `${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Unassigned'}</span>
                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(admission)}
                              className="text-amber-600 hover:text-amber-700 hover:scale-110 p-0.5 rounded transition cursor-pointer"
                              title="Edit Doctor & Admission Details"
                            >
                              ✏️
                            </button>
                          </div>
                          {admission.doctor?.specialization && (
                            <div className="text-[10px] text-slate-500 font-normal">
                              {admission.doctor.specialization}
                            </div>
                          )}
                        </td>

                        {/* 8. Type */}
                        <td className="px-2 py-2 text-center whitespace-nowrap text-xs font-semibold text-slate-700">
                          <span>IP</span>
                        </td>

                        {/* 9. IP Type (with clickable ✏️) */}
                        <td className="px-2.5 py-2 whitespace-nowrap text-xs">
                          <div className="inline-flex items-center gap-1.5 text-slate-800 font-medium">
                            {(() => {
                              const pw = getAdmissionPathway(admission);
                              if (pw === 'EMERGENCY') {
                                return (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-red-50 text-red-700 border border-red-200">
                                    <Zap size={10} className="text-red-600" />
                                    <span>Emergency</span>
                                  </span>
                                );
                              }
                              if (pw === 'ACCIDENT_MLC') {
                                return (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
                                    <AlertTriangle size={10} className="text-rose-600" />
                                    <span>Accident / MLC</span>
                                  </span>
                                );
                              }
                              if (pw === 'MATERNITY') {
                                return (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-pink-50 text-pink-700 border border-pink-200">
                                    <Baby size={10} className="text-pink-600" />
                                    <span>Maternity</span>
                                  </span>
                                );
                              }
                              return (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                  <Stethoscope size={10} className="text-blue-600" />
                                  <span>{isICU ? 'Critical ICU' : 'OP Transfer'}</span>
                                </span>
                              );
                            })()}
                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(admission)}
                              className="text-amber-600 hover:text-amber-700 hover:scale-110 p-0.5 rounded transition cursor-pointer"
                              title="Edit Admission Type"
                            >
                              ✏️
                            </button>
                          </div>
                        </td>

                        {/* 10. Admitted On */}
                        <td className="px-2.5 py-2 whitespace-nowrap text-xs text-slate-700 font-mono">
                          <div>{formattedDate}</div>
                          <div className="text-[10px] text-slate-500">{formattedTime}</div>
                        </td>

                        {/* 11. Ward */}
                        <td className="px-2 py-2 text-center whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-slate-100 text-slate-800 border border-slate-300">
                            {admission.ward?.wardName || 'A20'}
                          </span>
                        </td>

                        {/* 12. Room */}
                        <td className="px-3 py-2 whitespace-nowrap text-xs text-slate-800 font-medium">
                          <div>R.{admission.roomNumber || '101'}</div>
                          <div className="text-[10px] text-slate-500">(B.{admission.bedNumber || '1'})</div>
                        </td>

                        {/* 13. Days */}
                        <td className="px-2 py-2 text-center whitespace-nowrap font-mono font-bold text-slate-800 text-xs">
                          {days}
                        </td>

                        {/* 14. Bills (Exact financial breakdown with real database values) */}
                        <td className="px-3 py-2 whitespace-nowrap font-mono text-[10px] leading-tight text-slate-700">
                          <div className="space-y-0.5 min-w-[125px]">
                            <div className="flex items-center justify-between">
                              <span className="font-sans text-slate-500">Total:</span>
                              <span className="font-bold text-slate-900">{totalAmt.toLocaleString('en-IN')}</span>
                            </div>
                            <div className="flex items-center justify-between text-slate-400">
                              <span className="font-sans">Discount:</span>
                              <span>{discountAmt > 0 ? discountAmt.toLocaleString('en-IN') : '0.00'}</span>
                            </div>
                            <div className="flex items-center justify-between text-emerald-700 font-semibold">
                              <span className="font-sans">Advance:</span>
                              <span>{advanceAmt > 0 ? advanceAmt.toLocaleString('en-IN') : '0.00'}</span>
                            </div>
                            <div className="flex items-center justify-between text-slate-400">
                              <span className="font-sans">Co-Payment:</span>
                              <span>{coPaymentAmt > 0 ? coPaymentAmt.toLocaleString('en-IN') : '0.00'}</span>
                            </div>
                            <div className="flex items-center justify-between text-teal-900 font-bold border-t border-slate-200 pt-0.5">
                              <span className="font-sans">Amt-Payable:</span>
                              <span>{amtPayable.toLocaleString('en-IN')}</span>
                            </div>
                          </div>
                        </td>

                        {/* 15. Action (Orange 3 Dots ••• matching Image 2) */}
                        <td className="px-2 py-2 whitespace-nowrap text-center">
                          <div className="relative inline-block text-left">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveActionMenuId(activeActionMenuId === admission.id ? null : admission.id);
                              }}
                              className="action-menu-trigger px-1.5 py-0.5 text-[#f97316] hover:bg-orange-50 rounded transition cursor-pointer font-extrabold text-sm tracking-widest select-none"
                              title="Actions"
                            >
                              ●●●
                            </button>

                            {activeActionMenuId === admission.id && (
                              <div className="action-menu-dropdown absolute right-0 top-full mt-1 w-52 bg-white border border-slate-300 rounded shadow-2xl z-50 py-1 text-left text-xs divide-y divide-slate-100 animate-in fade-in zoom-in-95 duration-100">
                                <div className="py-1">
                                  {!isReceptionist && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => handleOpenEditModal(admission)}
                                        className="w-full flex items-center gap-2 px-3 py-1.5 text-amber-900 hover:bg-amber-50 font-bold transition text-left cursor-pointer border-b border-slate-100"
                                      >
                                        <Edit size={13} className="text-amber-600" />
                                        <span>Edit Admission Details</span>
                                      </button>
                                      <Link
                                        href={`/ip/admissions/${admission.id}?returnUrl=${encodeURIComponent('/ip/dashboard')}`}
                                        className="flex items-center gap-2 px-3 py-1.5 text-slate-900 hover:bg-teal-50 hover:text-teal-900 font-bold"
                                      >
                                        <FileText size={13} className="text-teal-600" />
                                        <span>Open Case Sheet</span>
                                      </Link>
                                      <Link
                                        href={`/ip/admissions/${admission.id}?tab=vitals&returnUrl=${encodeURIComponent('/ip/dashboard')}`}
                                        className="flex items-center gap-2 px-3 py-1.5 text-slate-700 hover:bg-slate-50 font-medium"
                                      >
                                        <Activity size={13} className="text-rose-600" />
                                        <span>Vitals & Charting</span>
                                      </Link>
                                      <Link
                                        href={`/ip/admissions/${admission.id}?tab=form-RH012&returnUrl=${encodeURIComponent('/ip/dashboard')}`}
                                        className="flex items-center gap-2 px-3 py-1.5 text-slate-700 hover:bg-slate-50 font-medium"
                                      >
                                        <Pill size={13} className="text-amber-600" />
                                        <span>Treatment & Medication</span>
                                      </Link>
                                    </>
                                  )}
                                  {!isNurse && !isDoc && (
                                    <Link
                                      href={`/billing/investigation?type=IP&admissionId=${admission.id}`}
                                      className="flex items-center gap-2 px-3 py-1.5 text-slate-700 hover:bg-slate-50 font-medium"
                                    >
                                      <Receipt size={13} className="text-blue-600" />
                                      <span>Inpatient Billing</span>
                                    </Link>
                                  )}
                                  {!isDoc && (
                                    <Link
                                      href={`/ip/admissions/${admission.id}?tab=consultant-visiting-card&returnUrl=${encodeURIComponent('/ip/dashboard')}`}
                                      className="flex items-center gap-2 px-3 py-1.5 text-slate-700 hover:bg-slate-50 font-medium"
                                    >
                                      <Stethoscope size={13} className="text-emerald-600" />
                                      <span>Consultant Visiting</span>
                                    </Link>
                                  )}
                                  {!isNurse && !isReceptionist && (
                                    <Link
                                      href={`/ip/admissions/${admission.id}?tab=doctor-notes&returnUrl=${encodeURIComponent('/ip/dashboard')}`}
                                      className="flex items-center gap-2 px-3 py-1.5 text-slate-700 hover:bg-slate-50 font-medium"
                                    >
                                      <Stethoscope size={13} className="text-indigo-600" />
                                      <span>Doctor Progress Notes</span>
                                    </Link>
                                  )}
                                </div>
                                <div className="py-1">
                                  {!isReceptionist && (
                                    <>
                                      <Link
                                        href={`/patients/${admission.patient.id}?tab=admissions`}
                                        className="flex items-center gap-2 px-3 py-1.5 text-slate-700 hover:bg-slate-50 font-medium"
                                      >
                                        <User size={13} className="text-slate-600" />
                                        <span>Patient 360 Workspace</span>
                                      </Link>
                                      <Link
                                        href={`/ip/admissions/${admission.id}?tab=standard-forms&returnUrl=${encodeURIComponent('/ip/dashboard')}`}
                                        className="flex items-center gap-2 px-3 py-1.5 text-slate-700 hover:bg-slate-50 font-medium"
                                      >
                                        <Printer size={13} className="text-indigo-600" />
                                        <span>Hospital Standard Forms</span>
                                      </Link>
                                    </>
                                  )}
                                  <Link
                                    href={`/ip/admissions/${admission.id}?tab=discharge&returnUrl=${encodeURIComponent('/ip/dashboard')}`}
                                    className={`flex items-center gap-2 px-3 py-1.5 font-semibold ${
                                      admission.notes?.includes('[DISCHARGE_PENDING:')
                                        ? isNurse
                                          ? 'text-amber-700 hover:bg-amber-50'
                                          : 'text-emerald-700 hover:bg-emerald-50'
                                        : 'text-rose-700 hover:bg-rose-50'
                                    }`}
                                  >
                                    <CheckCircle
                                      size={13}
                                      className={
                                        admission.notes?.includes('[DISCHARGE_PENDING:')
                                          ? isNurse
                                            ? 'text-amber-600'
                                            : 'text-emerald-600'
                                          : 'text-rose-600'
                                      }
                                    />
                                    <span>
                                      {admission.notes?.includes('[DISCHARGE_PENDING:')
                                        ? isNurse
                                          ? 'Pending Dr. Approval'
                                          : 'Approve Discharge'
                                        : 'Initiate Discharge'}
                                    </span>
                                  </Link>
                                </div>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* ── Table Footer & Pagination (MocDoc OP Style) ────────────────── */}
          {filteredAdmissions.length > 0 && (
            <div className="bg-[#f8fafc] border-t border-slate-300 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 shrink-0">
              <div>
                Showing{' '}
                <strong className="text-slate-900 font-bold">
                  {(currentPage - 1) * pageSize + 1}
                </strong>{' '}
                to{' '}
                <strong className="text-slate-900 font-bold">
                  {Math.min(currentPage * pageSize, filteredAdmissions.length)}
                </strong>{' '}
                of{' '}
                <strong className="text-slate-900 font-bold">
                  {filteredAdmissions.length}
                </strong>{' '}
                admissions
              </div>

              {/* Pagination Controls */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="px-2.5 py-1 bg-white border border-slate-300 rounded font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition shadow-2xs"
                >
                  Previous
                </button>

                {Array.from({ length: totalPages }).map((_, i) => {
                  const pageNum = i + 1;
                  // Show current page, edges, and nearby
                  if (pageNum === 1 || pageNum === totalPages || (pageNum >= currentPage - 1 && pageNum <= currentPage + 1)) {
                    return (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => setCurrentPage(pageNum)}
                        className={`min-w-[28px] py-1 px-2 rounded font-bold transition shadow-2xs ${
                          currentPage === pageNum
                            ? 'bg-teal-700 text-white'
                            : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  }
                  if (pageNum === currentPage - 2 || pageNum === currentPage + 2) {
                    return <span key={pageNum} className="px-1 text-slate-400">...</span>;
                  }
                  return null;
                })}

                <button
                  type="button"
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="px-2.5 py-1 bg-white border border-slate-300 rounded font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition shadow-2xs"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
        </>
        )}
      </main>

      {/* Hospital Standard Forms Directory Modal */}
      {showStandardForms && (
        <StandardFormPrintModal
          isOpen={showStandardForms}
          onClose={() => setShowStandardForms(false)}
        />
      )}

      {/* Accident Register MLC Modal */}
      {showAccidentModal && (
        <AccidentRegisterModal
          isOpen={showAccidentModal}
          onClose={() => setShowAccidentModal(false)}
        />
      )}

      {/* New Born Baby Modal */}
      {showNewBornModal && (
        <NewBornCaseSheetModal
          isOpen={showNewBornModal}
          onClose={() => setShowNewBornModal(false)}
        />
      )}

      {/* Edit Admission Modal */}
      {editingAdmission && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150">
          <div className="bg-white rounded-lg shadow-2xl border border-slate-300 w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="bg-gradient-to-r from-teal-800 to-teal-700 text-white px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center font-bold text-sm">
                  ✏️
                </div>
                <div>
                  <h3 className="font-bold text-sm">Edit Admission Details</h3>
                  <p className="text-[11px] text-teal-100 font-mono">
                    IP #{editingAdmission.admissionNumber || editingAdmission.id.slice(0, 8)} • {editingAdmission.patient.patientId}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingAdmission(null)}
                className="p-1 rounded-md text-teal-200 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Patient Mini Banner */}
            <div className="bg-slate-50 border-b border-slate-200 px-5 py-2.5 flex items-center justify-between text-xs">
              <div>
                <span className="font-bold text-slate-800">
                  {editingAdmission.patient.firstName} {editingAdmission.patient.lastName}
                </span>
                <span className="text-slate-500 ml-2">
                  ({editingAdmission.patient.age || '—'} Y / {editingAdmission.patient.gender?.charAt(0).toUpperCase() || '—'})
                </span>
              </div>
              <div className="font-mono text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-200 text-[11px]">
                {editingAdmission.ward?.wardName || 'Ward'} • R.{editingAdmission.roomNumber} (B.{editingAdmission.bedNumber})
              </div>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveEdit} className="p-5 space-y-4">
              {isReceptionist && (
                <div className="p-2.5 bg-amber-50 border border-amber-300 rounded text-xs font-semibold text-amber-900 flex items-center gap-1.5">
                  <Lock size={13} className="text-amber-700 shrink-0" />
                  <span>Clinical Admission Details (Doctor, Pathway, Diagnosis) are locked and cannot be modified by Reception Desk.</span>
                </div>
              )}

              {/* Doctor Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                  {isReceptionist && <Lock size={11} className="text-amber-600" />}
                  <span>Attending Doctor</span>
                  <span className="text-rose-500">*</span>
                  {isReceptionist && <span className="text-[10px] text-amber-700 font-semibold ml-1">(Assigned by Doctor)</span>}
                </label>
                <select
                  disabled={isReceptionist}
                  value={editFormData.doctorId}
                  onChange={(e) => setEditFormData({ ...editFormData, doctorId: e.target.value })}
                  className={`w-full px-3 py-2 text-xs border border-slate-300 rounded font-medium text-slate-800 ${
                    isReceptionist ? 'bg-slate-100 text-slate-600 cursor-not-allowed' : 'bg-white cursor-pointer focus:outline-none focus:ring-1 focus:ring-teal-600 focus:border-teal-600'
                  }`}
                  required
                >
                  <option value="">Select Attending Doctor</option>
                  {allDoctors.length > 0 ? (
                    allDoctors.map((doc: any) => (
                      <option key={doc.id} value={doc.id}>
                        Dr. {doc.firstName} {doc.lastName} {doc.department?.name ? `(${doc.department.name})` : ''}
                      </option>
                    ))
                  ) : (
                    doctorsList.map((doc) => (
                      <option key={doc.id} value={doc.id}>{doc.name}</option>
                    ))
                  )}
                </select>
              </div>

              {/* Admission Type */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                  {isReceptionist && <Lock size={11} className="text-amber-600" />}
                  <span>Admission Type / Pathway</span>
                  {isReceptionist && <span className="text-[10px] text-amber-700 font-semibold ml-1">(Locked by Doctor Order)</span>}
                </label>
                <select
                  disabled={isReceptionist}
                  value={editFormData.admissionType}
                  onChange={(e) => setEditFormData({ ...editFormData, admissionType: e.target.value })}
                  className={`w-full px-3 py-2 text-xs border border-slate-300 rounded font-medium text-slate-800 ${
                    isReceptionist ? 'bg-slate-100 text-slate-600 cursor-not-allowed' : 'bg-white cursor-pointer focus:outline-none focus:ring-1 focus:ring-teal-600 focus:border-teal-600'
                  }`}
                >
                  <option value="REGULAR">Regular General Admission</option>
                  <option value="EMERGENCY">Emergency / Acute Care</option>
                  <option value="TRAUMA_MLC">Accident / MLC (RH/039)</option>
                  <option value="MATERNITY">Maternity & Obstetric Intake</option>
                  <option value="DAYCARE">Daycare Procedure</option>
                </select>
              </div>

              {/* Diagnosis */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                  {isReceptionist && <Lock size={11} className="text-amber-600" />}
                  <span>Provisional / Admitting Diagnosis</span>
                  {isReceptionist && <span className="text-[10px] text-amber-700 font-semibold ml-1">(Doctor Clinical Order)</span>}
                </label>
                <input
                  type="text"
                  disabled={isReceptionist}
                  value={editFormData.diagnosis}
                  onChange={(e) => setEditFormData({ ...editFormData, diagnosis: e.target.value })}
                  placeholder="e.g. Acute Appendicitis, Type 2 DM Stabilization"
                  className={`w-full px-3 py-2 text-xs border border-slate-300 rounded font-medium text-slate-800 ${
                    isReceptionist ? 'bg-slate-100 text-slate-600 cursor-not-allowed' : 'bg-white focus:outline-none focus:ring-1 focus:ring-teal-600 focus:border-teal-600'
                  }`}
                />
              </div>

              {/* Expected Discharge Date */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                  {isReceptionist && <Lock size={11} className="text-amber-600" />}
                  <span>Expected Discharge Date</span>
                </label>
                <input
                  type="date"
                  disabled={isReceptionist}
                  value={editFormData.expectedDischargeDate}
                  onChange={(e) => setEditFormData({ ...editFormData, expectedDischargeDate: e.target.value })}
                  className={`w-full px-3 py-2 text-xs border border-slate-300 rounded font-medium text-slate-800 ${
                    isReceptionist ? 'bg-slate-100 text-slate-600 cursor-not-allowed' : 'bg-white focus:outline-none focus:ring-1 focus:ring-teal-600 focus:border-teal-600'
                  }`}
                />
              </div>

              {/* Clinical Remarks / Notes */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Admission Notes & Clinical Remarks
                </label>
                <textarea
                  rows={3}
                  value={editFormData.notes}
                  onChange={(e) => setEditFormData({ ...editFormData, notes: e.target.value })}
                  placeholder="Special clinical instructions, diet orders, attender remarks..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-600 focus:border-teal-600 resize-none"
                />
              </div>

              {/* Footer Buttons */}
              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingAdmission(null)}
                  disabled={savingEdit}
                  className="px-4 py-2 border border-slate-300 rounded text-xs font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded text-xs font-bold shadow-xs transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                >
                  {savingEdit ? (
                    <>
                      <RefreshCw size={13} className="animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle size={13} />
                      <span>Save Changes</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
