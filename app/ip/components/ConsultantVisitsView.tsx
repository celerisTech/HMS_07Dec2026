/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Stethoscope, Clock, CheckCircle, Printer, RefreshCw,
  Search, ArrowLeft, Bed, User, Plus, Trash2, Calendar,
  ChevronRight, AlertCircle, Phone, FileText, Eye, Filter,
  ChevronDown, X
} from 'lucide-react';
import StandardHeader from '@/app/components/StandardHeader';
import { formatDate } from '@/lib/utils/format';
import { toast } from 'sonner';

interface InpatientOption {
  admissionId: string;
  admissionNumber: string;
  admissionDate: string;
  roomNumber: string;
  bedNumber: string;
  diagnosis: string;
  patientId: string;
  uhid: string;
  firstName: string;
  lastName: string;
  age: number;
  gender: string;
  phone: string;
  totalVisits: number;
  todayVisits: number;
  doctorName?: string;
}

interface VisitRow {
  id: string;
  admissionId: string;
  patientId: string;
  dayNumber: number;
  visitDate: string;
  visitTime: string;
  doctorId?: string | null;
  doctorName: string;
  specialization?: string | null;
  nurseStaffName?: string | null;
  signature?: string | null;
  visitType?: string;
  remarks?: string | null;
  createdAt?: string;
  // Patient details
  patientFirstName?: string;
  patientLastName?: string;
  uhid?: string;
  patientGender?: string;
  patientAge?: number;
  patientPhone?: string;
  // Room details
  roomNumber?: string;
  bedNumber?: string;
  admissionNumber?: string;
  admissionDate?: string;
}

interface DayWiseGroup {
  dayNumber: number;
  date: string;
  visits: VisitRow[];
}

function formatTime12Hour(timeStr: string): string {
  if (!timeStr) return '';
  if (timeStr.includes('AM') || timeStr.includes('PM') || timeStr.includes('am') || timeStr.includes('pm')) {
    return timeStr;
  }
  const parts = timeStr.split(':');
  if (parts.length >= 2) {
    let hours = parseInt(parts[0], 10);
    const minutes = parts[1];
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    return `${hours}:${minutes} ${ampm}`;
  }
  return timeStr;
}

function extractDateOnly(val: string | Date | undefined | null): string {
  if (!val) return '';
  if (typeof val === 'string') {
    return val.split('T')[0].trim();
  }
  const y = val.getFullYear();
  const m = String(val.getMonth() + 1).padStart(2, '0');
  const d = String(val.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function ConsultantVisitsView({ embedded = false }: { embedded?: boolean } = {}) {
  const searchParams = useSearchParams();
  const initialAdmissionId = searchParams.get('admissionId') || '';

  // Data States
  const [inpatients, setInpatients] = useState<InpatientOption[]>([]);
  const [allVisits, setAllVisits] = useState<VisitRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Doctors list for dropdown
  const [availableDoctors, setAvailableDoctors] = useState<{ id: string; name: string; spec: string }[]>([]);

  // ── Entry Form States (Neat Single-Row Alignment) ──
  // 1. Date
  const [visitDate, setVisitDate] = useState<string>(extractDateOnly(new Date()));
  // 2. Doctor Name
  const [doctorName, setDoctorName] = useState<string>('');
  const [isCustomDoctor, setIsCustomDoctor] = useState<boolean>(false);
  // 3. Visiting Time (Native HTML time picker with clock)
  const [visitTime, setVisitTime] = useState<string>('11:00');
  // 4. Patient Name (Searchable IP Combobox)
  const [selectedAdmissionId, setSelectedAdmissionId] = useState<string>(initialAdmissionId);
  const [patientSearchInput, setPatientSearchInput] = useState<string>('');
  const [isPatientDropdownOpen, setIsPatientDropdownOpen] = useState<boolean>(false);
  const patientDropdownRef = useRef<HTMLDivElement>(null);
  // 5. Ward / Room
  const [wardRoomNo, setWardRoomNo] = useState<string>('');
  // 6. Staff Nurse
  const [nurseStaffName, setNurseStaffName] = useState<string>('Staff Nurse');

  // Search & Filter for Table
  const [tableSearch, setTableSearch] = useState<string>('');
  const [dateFilter, setDateFilter] = useState<string>('');

  // Patient Card Modal View (SARASHWADY HOSPITAL format)
  const [cardModalAdmissionId, setCardModalAdmissionId] = useState<string | null>(null);
  const [cardModalData, setCardModalData] = useState<{
    admission: any;
    dayWiseList: DayWiseGroup[];
    rawVisits?: VisitRow[];
    totalVisits: number;
  } | null>(null);
  const [cardModalLoading, setCardModalLoading] = useState(false);

  // Hospital Branding
  const [hospitalName, setHospitalName] = useState<string>('SARASHWADY HOSPITAL');

  // Fetch hospital branding
  useEffect(() => {
    fetch('/api/hospital/branding')
      .then(r => r.json())
      .then(res => {
        if (res.success && res.data?.hospitalName) {
          setHospitalName(res.data.hospitalName.toUpperCase());
        }
      })
      .catch(() => {});
  }, []);

  // Fetch available doctors using official /api/employees endpoint
  const fetchDoctors = useCallback(async () => {
    try {
      const res = await fetch('/api/employees?type=DOCTOR&limit=100');
      if (res.ok) {
        const json = await res.json();
        const list = Array.isArray(json) ? json : (json.data || []);
        if (Array.isArray(list) && list.length > 0) {
          const formatted = list.map((d: any) => ({
            id: d.id,
            name: `Dr. ${d.firstName} ${d.lastName || ''}`.trim(),
            spec: d.specialization || d.qualification || 'Consultant',
          }));
          setAvailableDoctors(formatted);
          return;
        }
      }
    } catch (err) {
      console.warn('Employees doctor fetch error:', err);
    }
  }, []);

  // Fetch all active inpatients using official /api/ip/dashboard/active-admissions with fallback
  const fetchInpatients = useCallback(async () => {
    try {
      let list: InpatientOption[] = [];

      // 1. Primary: /api/ip/dashboard/active-admissions
      const res1 = await fetch('/api/ip/dashboard/active-admissions').catch(() => null);
      if (res1 && res1.ok) {
        const raw = await res1.json();
        const arr = Array.isArray(raw) ? raw : (raw.data || []);
        if (Array.isArray(arr) && arr.length > 0) {
          list = arr.map((a: any) => ({
            admissionId: a.id,
            admissionNumber: a.admissionNumber || a.id.slice(0, 8),
            admissionDate: a.admissionDate || '',
            roomNumber: a.roomNumber || a.room?.roomNumber || '',
            bedNumber: a.bedNumber || a.bed?.bedNumber || '',
            diagnosis: a.diagnosis || '',
            patientId: a.patient?.id || a.patientId,
            uhid: a.patient?.patientId || '',
            firstName: a.patient?.firstName || '',
            lastName: a.patient?.lastName || '',
            age: a.patient?.age || 0,
            gender: a.patient?.gender || '',
            phone: a.patient?.phone || '',
            totalVisits: 0,
            todayVisits: 0,
            doctorName: a.doctor ? `Dr. ${a.doctor.firstName} ${a.doctor.lastName || ''}`.trim() : '',
          }));
        }
      }

      // 2. Secondary fallback: /api/ip/consultant-visits?activeInpatients=true
      if (list.length === 0) {
        const res2 = await fetch('/api/ip/consultant-visits?activeInpatients=true').catch(() => null);
        if (res2 && res2.ok) {
          const json = await res2.json();
          if (json.success && Array.isArray(json.data) && json.data.length > 0) {
            list = json.data;
          }
        }
      }

      setInpatients(list);

      // Pre-select patient if initialAdmissionId was given
      if (initialAdmissionId && list.length > 0) {
        const match = list.find((p) => p.admissionId === initialAdmissionId);
        if (match) {
          setSelectedAdmissionId(match.admissionId);
          setPatientSearchInput(`${match.firstName} ${match.lastName} (${match.uhid})`);
          setWardRoomNo(`Room ${match.roomNumber || '—'} (Bed ${match.bedNumber || '—'})`);
          if (match.doctorName) setDoctorName(match.doctorName);
        }
      }
    } catch (err) {
      console.error('Failed to load inpatients:', err);
    }
  }, [initialAdmissionId]);

  // Fetch master visits table
  const fetchAllVisits = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/ip/consultant-visits');
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setAllVisits(json.data);
      }
    } catch (err) {
      console.error('Failed to fetch visits:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDoctors();
    fetchInpatients();
    fetchAllVisits();
  }, [fetchDoctors, fetchInpatients, fetchAllVisits]);

  // Close patient dropdown when clicked outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (patientDropdownRef.current && !patientDropdownRef.current.contains(e.target as Node)) {
        setIsPatientDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Select patient from searchable dropdown
  const handleSelectPatient = (p: InpatientOption) => {
    setSelectedAdmissionId(p.admissionId);
    setPatientSearchInput(`${p.firstName} ${p.lastName} · Room ${p.roomNumber || '—'} (${p.uhid})`);
    setWardRoomNo(`Room ${p.roomNumber || '—'} (Bed ${p.bedNumber || '—'})`);
    if (!doctorName && p.doctorName) {
      setDoctorName(p.doctorName);
      setIsCustomDoctor(false);
    }
    setIsPatientDropdownOpen(false);
  };

  // Filtered IP patients for the dropdown search
  const filteredDropdownPatients = useMemo(() => {
    if (!patientSearchInput.trim()) return inpatients;
    const q = patientSearchInput.toLowerCase();
    const matches = inpatients.filter(p =>
      `${p.firstName} ${p.lastName}`.toLowerCase().includes(q) ||
      (p.uhid || '').toLowerCase().includes(q) ||
      (p.roomNumber || '').toLowerCase().includes(q) ||
      (p.bedNumber || '').toLowerCase().includes(q) ||
      (p.phone || '').toLowerCase().includes(q)
    );
    return matches.length > 0 ? matches : inpatients;
  }, [inpatients, patientSearchInput]);

  // Handle Save New Visit Entry
  const handleSaveVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAdmissionId) {
      toast.error('Please choose an IP Patient from the dropdown');
      setIsPatientDropdownOpen(true);
      return;
    }
    if (!doctorName.trim()) {
      toast.error('Please choose or enter Doctor Name');
      return;
    }
    if (!visitDate) {
      toast.error('Please choose Date of Visit');
      return;
    }
    if (!visitTime) {
      toast.error('Please choose Visiting Time');
      return;
    }

    const formattedTime = formatTime12Hour(visitTime);

    setSaving(true);
    try {
      const matchedDoctor = availableDoctors.find(
        (d) => d.name.toLowerCase().trim() === doctorName.trim().toLowerCase()
      );
      const res = await fetch('/api/ip/consultant-visits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          admissionId: selectedAdmissionId,
          visitDate,
          visitTime: formattedTime,
          doctorId: matchedDoctor?.id || null,
          doctorName: doctorName.trim(),
          specialization: matchedDoctor?.spec || '',
          nurseStaffName: nurseStaffName.trim(),
          signature: nurseStaffName.trim(),
          remarks: `Ward: ${wardRoomNo}`,
        }),
      });

      const json = await res.json();
      if (json.success) {
        toast.success('Consultant visit recorded & synced to patient summary timeline!');
        fetchAllVisits();
        fetchInpatients();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('consultant-visits-updated', { detail: { admissionId: selectedAdmissionId } }));
        }
      } else {
        toast.error(json.error || 'Failed to record visit');
      }
    } catch (err) {
      console.error('Error saving visit:', err);
      toast.error('Failed to save visit');
    } finally {
      setSaving(false);
    }
  };

  // Handle Delete Visit Entry
  const handleDeleteVisit = async (visitId: string) => {
    if (!confirm('Are you sure you want to remove this visit entry?')) return;
    try {
      const res = await fetch(`/api/ip/consultant-visits?id=${visitId}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.success) {
        toast.success('Visit entry removed');
        fetchAllVisits();
        fetchInpatients();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('consultant-visits-updated'));
        }
        if (cardModalAdmissionId) {
          loadPatientCard(cardModalAdmissionId);
        }
      } else {
        toast.error(json.error || 'Failed to delete');
      }
    } catch (err) {
      console.error('Delete error:', err);
      toast.error('Failed to delete visit');
    }
  };

  // Load specific patient's Day-Wise Card (for modal view)
  const loadPatientCard = async (admId: string) => {
    setCardModalAdmissionId(admId);
    setCardModalLoading(true);
    try {
      const res = await fetch(`/api/ip/consultant-visits?admissionId=${admId}`);
      const json = await res.json();
      if (json.success) {
        setCardModalData({
          admission: json.admission,
          dayWiseList: json.dayWiseList || [],
          rawVisits: json.rawVisits || [],
          totalVisits: json.totalVisits || 0,
        });
      } else {
        toast.error(json.error || 'Failed to load visiting card');
      }
    } catch (err) {
      console.error('Card load error:', err);
      toast.error('Error loading patient card');
    } finally {
      setCardModalLoading(false);
    }
  };

  const todayStr = useMemo(() => extractDateOnly(new Date()), []);
  const yesterdayStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return extractDateOnly(d);
  }, []);

  const todayCount = useMemo(() => {
    return allVisits.filter(v => {
      const d = extractDateOnly(v.visitDate);
      return d === todayStr;
    }).length;
  }, [allVisits, todayStr]);

  const yesterdayCount = useMemo(() => {
    return allVisits.filter(v => {
      const d = extractDateOnly(v.visitDate);
      return d === yesterdayStr;
    }).length;
  }, [allVisits, yesterdayStr]);

  // Filtered visits for the live table below
  const filteredVisits = useMemo(() => {
    return allVisits.filter(v => {
      // Date filter
      if (dateFilter && v.visitDate) {
        const vDateStr = extractDateOnly(v.visitDate);
        if (vDateStr !== dateFilter) return false;
      }
      // Text search
      if (tableSearch.trim()) {
        const q = tableSearch.toLowerCase();
        const pName = `${v.patientFirstName || ''} ${v.patientLastName || ''}`.toLowerCase();
        const doc = (v.doctorName || '').toLowerCase();
        const uhid = (v.uhid || '').toLowerCase();
        const room = (v.roomNumber || '').toLowerCase();
        const bed = (v.bedNumber || '').toLowerCase();
        const staff = (v.nurseStaffName || '').toLowerCase();
        if (
          !pName.includes(q) &&
          !doc.includes(q) &&
          !uhid.includes(q) &&
          !room.includes(q) &&
          !bed.includes(q) &&
          !staff.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [allVisits, dateFilter, tableSearch]);

  return (
    <div className={embedded ? "w-full space-y-3.5 font-sans" : "min-h-screen bg-slate-100 flex flex-col font-sans"}>
      {!embedded && <StandardHeader />}

      {/* Top Breadcrumb & Action Bar */}
      {!embedded && (
        <div className="bg-white border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard"
              className="px-2.5 py-1 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded flex items-center gap-1.5 transition cursor-pointer"
            >
              <ArrowLeft size={13} />
              <span>Dashboard</span>
            </Link>
            <span className="text-slate-300">/</span>
            <Link
              href="/ip/dashboard"
              className="text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              Inpatient Wards
            </Link>
            <span className="text-slate-300">/</span>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black text-teal-900 uppercase tracking-wider flex items-center gap-1.5">
                <Stethoscope size={14} className="text-teal-700" />
                <span>Consultant Bedside Rounds Register</span>
              </span>
              <span className="bg-teal-700 text-white font-extrabold px-2 py-0.5 rounded-full text-[10px] shadow-2xs">
                {allVisits.length} Rounds Logged
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                fetchDoctors();
                fetchInpatients();
                fetchAllVisits();
              }}
              disabled={loading}
              className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded flex items-center gap-1.5 transition cursor-pointer"
              title="Refresh Table & Doctors"
            >
              <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Container */}
      <div className={embedded ? "w-full space-y-3.5" : "flex-1 max-w-[1750px] w-full mx-auto p-3 sm:p-4 space-y-3.5"}>

        {/* ── 1. EXACT ONE ROW PROPER ALIGNED ENTRY BAR (Flat Height h-10, Working Search & Doctors) ── */}
        <div className="bg-white border-2 border-teal-600 rounded-lg shadow-sm p-3.5">
          <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-200">
            <div className="flex items-center gap-2 text-xs font-black text-teal-900 uppercase tracking-wide">
              <div className="w-5 h-5 rounded-full bg-teal-100 text-teal-800 flex items-center justify-center font-bold">
                <Plus size={13} strokeWidth={3} />
              </div>
              <span className="text-xs font-black text-slate-900">Doctor Rounds Entry</span>
              <span className="text-[11px] font-normal text-slate-500 normal-case hidden sm:inline">
                (Pick date, doctor, clock time, search IP patient, ward, nurse &amp; click Add Visit)
              </span>
            </div>

            <div className="flex items-center gap-2 text-[10px]">
              <span className="font-extrabold text-teal-900 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">
                {inpatients.length} Inpatients Admitted
              </span>
              <span className="font-extrabold text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">
                {availableDoctors.length} Doctors Available
              </span>
            </div>
          </div>

          <form onSubmit={handleSaveVisit}>
            {/* Exactly One Neat Row: Date | Doctor | Time | Patient Name (Search IP) | Ward | Staff Nurse | Button */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-12 gap-2.5 items-end text-xs">
              
              {/* 1. Date */}
              <div className="lg:col-span-2">
                <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  1. Date *
                </label>
                <input
                  type="date"
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                  required
                  className="w-full h-10 px-2.5 bg-white border border-slate-300 rounded-lg font-bold text-slate-800 text-xs focus:ring-2 focus:ring-teal-500 focus:outline-none shadow-2xs"
                />
              </div>

              {/* 2. Doctor Name (Working dropdown + custom manual type) */}
              <div className="lg:col-span-2">
                <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  2. Doctor Name *
                </label>
                {isCustomDoctor ? (
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      autoFocus
                      value={doctorName}
                      onChange={(e) => setDoctorName(e.target.value)}
                      placeholder="Type Doctor Name e.g. Dr. V.G.R M.D"
                      required
                      className="w-full h-10 px-2.5 bg-white border border-teal-500 rounded-lg font-bold text-slate-900 text-xs focus:outline-none shadow-2xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomDoctor(false);
                        setDoctorName('');
                      }}
                      className="h-10 px-2 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded-lg text-[10px] font-bold shrink-0 transition"
                      title="Switch back to Doctor List"
                    >
                      List
                    </button>
                  </div>
                ) : (
                  <select
                    value={doctorName}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === 'CUSTOM') {
                        setIsCustomDoctor(true);
                        setDoctorName('');
                      } else {
                        setDoctorName(val);
                      }
                    }}
                    required
                    className="w-full h-10 px-2.5 bg-white border border-slate-300 rounded-lg font-bold text-slate-900 text-xs focus:ring-2 focus:ring-teal-500 focus:outline-none shadow-2xs cursor-pointer"
                  >
                    <option value="">-- Choose Doctor --</option>
                    {availableDoctors.map(doc => (
                      <option key={doc.id} value={doc.name}>
                        {doc.name} {doc.spec ? `(${doc.spec})` : ''}
                      </option>
                    ))}
                    <option value="CUSTOM">+ Type Other Doctor Name...</option>
                  </select>
                )}
              </div>

              {/* 3. Visiting Time (Clock Time Picker - No quick pick pills underneath!) */}
              <div className="lg:col-span-1">
                <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  3. Time *
                </label>
                <input
                  type="time"
                  value={visitTime}
                  onChange={(e) => setVisitTime(e.target.value)}
                  required
                  className="w-full h-10 px-2.5 bg-white border border-slate-300 rounded-lg font-bold text-slate-800 text-xs focus:ring-2 focus:ring-teal-500 focus:outline-none shadow-2xs cursor-pointer"
                />
              </div>

              {/* 4. Patient Name (Search IP Combobox with Live Admitted Inpatients) */}
              <div className="lg:col-span-3 relative" ref={patientDropdownRef}>
                <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  4. Patient Name (Search IP) *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={patientSearchInput}
                    onChange={(e) => {
                      setPatientSearchInput(e.target.value);
                      setIsPatientDropdownOpen(true);
                      if (!e.target.value) {
                        setSelectedAdmissionId('');
                        setWardRoomNo('');
                      }
                    }}
                    onFocus={() => setIsPatientDropdownOpen(true)}
                    placeholder="Click to select or search IP Patient..."
                    required
                    className="w-full h-10 pl-2.5 pr-7 bg-white border border-slate-300 rounded-lg font-bold text-slate-900 text-xs focus:ring-2 focus:ring-teal-500 focus:outline-none shadow-2xs truncate"
                  />
                  {selectedAdmissionId ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAdmissionId('');
                        setPatientSearchInput('');
                        setWardRoomNo('');
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700"
                    >
                      <X size={14} />
                    </button>
                  ) : (
                    <ChevronDown
                      size={14}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                    />
                  )}
                </div>

                {/* Dropdown Panel with admitted patients */}
                {isPatientDropdownOpen && (
                  <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-300 rounded-lg shadow-2xl z-50 overflow-hidden animate-in fade-in-50 duration-150">
                    <div className="p-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-[11px] font-bold text-slate-600">
                      <span>Currently Admitted Inpatients ({filteredDropdownPatients.length})</span>
                      <span className="text-[10px] text-teal-700 font-semibold">Click to select</span>
                    </div>

                    <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                      {filteredDropdownPatients.length === 0 ? (
                        <div className="p-4 text-center text-xs text-slate-500">
                          <Bed size={20} className="text-slate-300 mx-auto mb-1" />
                          <p className="font-bold">No admitted inpatients found.</p>
                          <p className="text-[10px] text-slate-400 mt-0.5">Please check Inpatient Wards</p>
                        </div>
                      ) : (
                        filteredDropdownPatients.map(p => (
                          <div
                            key={p.admissionId}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              handleSelectPatient(p);
                            }}
                            className="p-2.5 hover:bg-teal-50 transition cursor-pointer flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 truncate flex items-center gap-1.5">
                                <span>{p.firstName} {p.lastName}</span>
                                {p.age ? <span className="text-[10px] text-slate-400 font-normal">({p.age}Y/{p.gender || ''})</span> : null}
                              </div>
                              <div className="text-[10px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                                <span className="font-mono text-teal-700 font-bold">{p.uhid}</span>
                                {p.doctorName && (
                                  <>
                                    <span>·</span>
                                    <span className="text-slate-600 truncate">{p.doctorName}</span>
                                  </>
                                )}
                              </div>
                            </div>

                            <span className="text-[10px] font-extrabold text-amber-900 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded shrink-0">
                              Room {p.roomNumber || '—'} {p.bedNumber ? `(Bed ${p.bedNumber})` : ''}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* 5. Ward / Room */}
              <div className="lg:col-span-2">
                <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  5. Ward / Room *
                </label>
                <input
                  type="text"
                  value={wardRoomNo}
                  onChange={(e) => setWardRoomNo(e.target.value)}
                  placeholder="e.g. Room 102 (Bed 102-1)"
                  required
                  className="w-full h-10 px-2.5 bg-amber-50/70 border border-amber-300 rounded-lg font-extrabold text-amber-900 text-xs focus:ring-2 focus:ring-teal-500 focus:outline-none shadow-2xs"
                />
              </div>

              {/* 6. Staff Nurse */}
              <div className="lg:col-span-1">
                <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  6. Staff *
                </label>
                <input
                  type="text"
                  value={nurseStaffName}
                  onChange={(e) => setNurseStaffName(e.target.value)}
                  placeholder="Nurse"
                  required
                  className="w-full h-10 px-2 bg-white border border-slate-300 rounded-lg font-semibold text-slate-800 text-xs focus:ring-2 focus:ring-teal-500 focus:outline-none shadow-2xs"
                />
              </div>

              {/* 7. Action Button */}
              <div className="lg:col-span-1">
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full h-10 bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-xs rounded-lg shadow-xs flex items-center justify-center gap-1 transition cursor-pointer disabled:opacity-50"
                  title="Add Doctor Bedside Visit Entry"
                >
                  <Plus size={15} strokeWidth={3} />
                  <span>{saving ? '...' : '+ Add'}</span>
                </button>
              </div>

            </div>
          </form>
        </div>

        {/* ── 2. LIVE TABLE DIRECTLY BELOW (Stores all entries cleanly) ── */}
        <div className="bg-white border border-slate-300 rounded-lg shadow-2xs overflow-hidden">
          
          {/* Table Header & Search Filter Bar */}
          <div className="p-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <FileText size={14} className="text-teal-700" />
                <span>Bedside Doctor Visits Master Register ({filteredVisits.length})</span>
              </span>
              <span className="text-[11px] text-slate-500">
                · New entries appear here &amp; sync to patient stay clinical summary
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Quick Filter Buttons: All | Today | Yesterday */}
              <div className="flex items-center gap-1 bg-slate-200/80 p-0.5 rounded-lg text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setDateFilter('')}
                  className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                    !dateFilter ? 'bg-white text-teal-900 shadow-2xs font-black' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All ({allVisits.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDateFilter(todayStr)}
                  className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                    dateFilter === todayStr ? 'bg-white text-teal-900 shadow-2xs font-black' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Today ({todayCount})
                </button>
                <button
                  type="button"
                  onClick={() => setDateFilter(yesterdayStr)}
                  className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                    dateFilter === yesterdayStr ? 'bg-white text-teal-900 shadow-2xs font-black' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Yesterday ({yesterdayCount})
                </button>
              </div>

              {/* Date Filter */}
              <div className="flex items-center gap-1 bg-white border border-slate-300 rounded px-2 py-1 shadow-2xs">
                <Calendar size={12} className="text-slate-400" />
                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="text-xs font-semibold text-slate-700 bg-transparent focus:outline-none cursor-pointer"
                />
                {dateFilter && (
                  <button
                    type="button"
                    onClick={() => setDateFilter('')}
                    className="text-[10px] text-red-600 font-bold hover:underline ml-1 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              {/* Text Search */}
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search Doctor, Patient, Ward, Staff..."
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                  className="pl-8 pr-2.5 py-1 bg-white border border-slate-300 rounded text-xs font-medium focus:outline-none focus:ring-1 focus:ring-teal-500 w-56 sm:w-72 shadow-2xs"
                />
              </div>
            </div>
          </div>

          {/* Table Data Columns: S.No | Date | Doctor Name | Patient Ward No | Patient Name | Time of Visit | Staff (Nurse) | Action */}
          <div className="overflow-x-auto p-3 bg-white">
            <table className="w-full text-left text-xs border-collapse border border-slate-300 shadow-2xs rounded-lg overflow-hidden">
              <thead>
                <tr className="bg-slate-100 text-slate-800 font-black uppercase text-[11px] border-b-2 border-slate-300 select-none tracking-wider">
                  <th className="py-3 px-2 w-[5%] text-center border border-slate-300">S.No</th>
                  <th className="py-3 px-3 w-[11%] text-center border border-slate-300">Date</th>
                  <th className="py-3 px-3 w-[20%] border border-slate-300">Doctor Name</th>
                  <th className="py-3 px-3 w-[16%] border border-slate-300">Patient Ward No</th>
                  <th className="py-3 px-3 w-[20%] border border-slate-300">Patient Name</th>
                  <th className="py-3 px-2 w-[11%] text-center border border-slate-300">Time of Visit</th>
                  <th className="py-3 px-3 w-[11%] border border-slate-300">Staff (Nurse)</th>
                  <th className="py-3 px-2 w-[6%] text-center border border-slate-300">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-medium text-slate-800 bg-white">
                {filteredVisits.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400 border border-slate-300">
                      <Stethoscope className="w-9 h-9 text-slate-300 mx-auto mb-2 opacity-60" />
                      <p className="font-bold text-slate-600">No doctor bedside visit entries found.</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Fill the single row above (Date, Doctor, Time, IP Patient, Ward, Staff) and click &quot;+ Add&quot;.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredVisits.map((v, idx) => (
                    <tr key={v.id} className="hover:bg-teal-50/50 transition">
                      {/* 1. S.No */}
                      <td className="py-2.5 px-2 text-center font-black text-slate-700 font-mono border border-slate-200 bg-slate-50/40">
                        {idx + 1}
                      </td>

                      {/* 2. Date */}
                      <td className="py-2.5 px-3 text-center font-bold text-slate-800 font-mono whitespace-nowrap border border-slate-200">
                        <div>{formatDate(v.visitDate)}</div>
                        {v.dayNumber ? (
                          <span className="text-[10px] text-teal-800 font-extrabold uppercase">
                            Day {v.dayNumber}
                          </span>
                        ) : null}
                      </td>

                      {/* 3. Doctor Name */}
                      <td className="py-2.5 px-3 font-black text-slate-900 border border-slate-200">
                        <div className="flex items-center gap-1.5">
                          <Stethoscope size={13} className="text-teal-700 shrink-0" />
                          <span>{v.doctorName}</span>
                        </div>
                        {v.specialization && (
                          <span className="text-[10px] font-normal text-slate-500 block">
                            {v.specialization}
                          </span>
                        )}
                      </td>

                      {/* 4. Patient Ward No */}
                      <td className="py-2.5 px-3 border border-slate-200">
                        <span className="font-extrabold text-amber-900 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded text-[11px] whitespace-nowrap inline-block">
                          Room {v.roomNumber || '—'} {v.bedNumber ? `(Bed ${v.bedNumber})` : ''}
                        </span>
                      </td>

                      {/* 5. Patient Name */}
                      <td className="py-2.5 px-3 border border-slate-200">
                        <div className="font-bold text-slate-900">
                          {v.patientFirstName} {v.patientLastName}
                        </div>
                        <div className="text-[10px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                          <span className="font-mono text-teal-700 font-bold">{v.uhid}</span>
                          {v.patientAge && <span>· {v.patientAge}Y/{v.patientGender || ''}</span>}
                        </div>
                      </td>

                      {/* 6. Time of Visit */}
                      <td className="py-2.5 px-2 text-center whitespace-nowrap border border-slate-200">
                        <span className="font-bold text-teal-900 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded text-[11px] inline-flex items-center gap-1">
                          <Clock size={11} className="text-teal-700" />
                          <span>{v.visitTime}</span>
                        </span>
                      </td>

                      {/* 7. Staff (Nurse) */}
                      <td className="py-2.5 px-3 border border-slate-200">
                        <span className="font-semibold text-slate-700">
                          {v.nurseStaffName || v.signature || 'Staff Nurse'}
                        </span>
                      </td>

                      {/* 8. Action */}
                      <td className="py-2.5 px-2 text-center whitespace-nowrap border border-slate-200">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => loadPatientCard(v.admissionId)}
                            className="px-2 py-1 bg-white hover:bg-teal-50 text-teal-800 border border-teal-300 font-bold rounded text-[10px] flex items-center gap-1 shadow-2xs transition cursor-pointer"
                            title="View Full Day-wise Paper Visiting Card"
                          >
                            <FileText size={11} />
                            <span>Card</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteVisit(v.id)}
                            className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition cursor-pointer"
                            title="Delete entry"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Table Footer */}
          <div className="p-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
            <span>Showing {filteredVisits.length} of {allVisits.length} consultant visit records</span>
            <span className="text-[11px]">All entries sync automatically into each patient&apos;s chronological stay summary</span>
          </div>
        </div>

      </div>

      {/* ── 3. SARASHWADY HOSPITAL - Visiting Card Modal (Physical Paper Sheet View) ── */}
      {cardModalAdmissionId && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-2xl max-w-4xl w-full border border-slate-300 my-auto overflow-hidden animate-in fade-in-50 duration-200">
            
            {/* Modal Header Bar */}
            <div className="bg-teal-800 text-white px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Stethoscope size={16} />
                <span className="font-bold text-sm tracking-wide">
                  SARASHWADY HOSPITAL · Consultant Visiting Card
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded flex items-center gap-1 transition cursor-pointer"
                >
                  <Printer size={13} />
                  <span>Print (A4)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCardModalAdmissionId(null)}
                  className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>

            {/* Modal Body: Physical Card Reproduction */}
            <div className="p-4 sm:p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {cardModalLoading ? (
                <div className="py-12 text-center text-slate-500 font-bold">
                  <RefreshCw size={24} className="animate-spin mx-auto mb-2 text-teal-700" />
                  Loading patient visiting card...
                </div>
              ) : cardModalData ? (
                <div className="border-2 border-slate-400 p-4 rounded-none bg-white font-sans text-xs">
                  
                  {/* Paper Sheet Header */}
                  <div className="text-center pb-3 border-b-2 border-slate-900 mb-3">
                    <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-wider">
                      {hospitalName}
                    </h2>
                    <h3 className="text-sm font-extrabold text-slate-800 uppercase tracking-widest mt-0.5">
                      Consultant Visiting Card
                    </h3>
                  </div>

                  {/* Header Meta Fields */}
                  <div className="grid grid-cols-2 gap-y-2 gap-x-4 pb-3 border-b border-slate-300 text-xs">
                    <div className="flex items-baseline">
                      <span className="font-extrabold text-slate-800 w-28">Hospital No:</span>
                      <span className="font-mono font-bold text-slate-900">
                        {cardModalData.admission?.patient?.patientId || '—'}
                      </span>
                    </div>
                    <div className="flex items-baseline">
                      <span className="font-extrabold text-slate-800 w-28">D.O.A:</span>
                      <span className="font-bold text-slate-900">
                        {formatDate(cardModalData.admission?.admissionDate)}
                      </span>
                    </div>

                    <div className="flex items-baseline">
                      <span className="font-extrabold text-slate-800 w-28">Patient name:</span>
                      <span className="font-black text-slate-900 text-sm">
                        {cardModalData.admission?.patient?.firstName} {cardModalData.admission?.patient?.lastName}
                      </span>
                    </div>
                    <div className="flex items-baseline">
                      <span className="font-extrabold text-slate-800 w-28">IP No:</span>
                      <span className="font-mono font-bold text-slate-900">
                        {cardModalData.admission?.admissionNumber || '—'}
                      </span>
                    </div>

                    <div className="flex items-baseline">
                      <span className="font-extrabold text-slate-800 w-28">Age / Sex:</span>
                      <span className="font-bold text-slate-900">
                        {cardModalData.admission?.patient?.age ? `${cardModalData.admission.patient.age} yrs` : '—'} / {cardModalData.admission?.patient?.gender || '—'}
                      </span>
                    </div>
                    <div className="flex items-baseline">
                      <span className="font-extrabold text-slate-800 w-28">Room No.:</span>
                      <span className="font-black text-slate-900">
                        {cardModalData.admission?.roomNumber || '—'} (Bed {cardModalData.admission?.bedNumber || '—'})
                      </span>
                    </div>
                  </div>

                  {/* Day-wise Grouped Table Matching Physical Paper Sheet */}
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full border-collapse border border-slate-400 text-xs text-left">
                      <thead>
                        <tr className="bg-slate-100 text-slate-900 font-black border-b border-slate-400 text-[11px]">
                          <th className="border border-slate-400 p-2 w-12 text-center">S.no</th>
                          <th className="border border-slate-400 p-2 w-28">Date</th>
                          <th className="border border-slate-400 p-2">Name of the Consultant</th>
                          <th className="border border-slate-400 p-2 w-28">Time of Visit</th>
                          <th className="border border-slate-400 p-2 w-32">Signature</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(() => {
                          const modalVisits = (cardModalData.rawVisits && cardModalData.rawVisits.length > 0)
                            ? cardModalData.rawVisits
                            : cardModalData.dayWiseList.flatMap(d => d.visits || []);

                          if (modalVisits.length === 0) {
                            return (
                              <tr>
                                <td colSpan={5} className="p-6 text-center text-slate-400 font-bold border border-slate-400">
                                  No doctor bedside visits recorded yet for this patient.
                                </td>
                              </tr>
                            );
                          }

                          return modalVisits.map((visit, idx) => (
                            <tr key={visit.id} className="border-b border-slate-300 hover:bg-slate-50">
                              {/* Sequential S.no: 1, 2, 3... */}
                              <td className="border border-slate-400 p-2 text-center font-black text-slate-900 bg-slate-50/50">
                                {idx + 1}.
                              </td>

                              {/* Date & Day */}
                              <td className="border border-slate-400 p-2 font-bold text-slate-900 whitespace-nowrap">
                                <div>{formatDate(visit.visitDate)}</div>
                                <span className="text-[10px] text-teal-800 font-extrabold uppercase">
                                  Day {visit.dayNumber}
                                </span>
                              </td>

                              {/* Name of Consultant & Remarks */}
                              <td className="border border-slate-400 p-2 font-bold text-slate-900">
                                <div className="flex items-center justify-between">
                                  <span>{visit.doctorName}</span>
                                  {visit.specialization && (
                                    <span className="text-[10px] font-normal text-slate-500">
                                      ({visit.specialization})
                                    </span>
                                  )}
                                </div>
                                {visit.remarks && (
                                  <p className="text-[10px] text-slate-500 font-normal mt-0.5">
                                    {visit.remarks}
                                  </p>
                                )}
                              </td>

                              {/* Time of Visit */}
                              <td className="border border-slate-400 p-2 font-black text-teal-900 whitespace-nowrap">
                                {visit.visitTime}
                              </td>

                              {/* Signature */}
                              <td className="border border-slate-400 p-2 font-semibold text-slate-700">
                                {visit.signature || visit.nurseStaffName || 'Staff Nurse'}
                              </td>
                            </tr>
                          ));
                        })()}
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-4 pt-2 border-t border-slate-300 flex items-center justify-between text-[11px] text-slate-500">
                    <span>Total Bedside Visits: <strong>{cardModalData.totalVisits}</strong></span>
                    <span>Hospital Staff Attendant: <strong>Sister / Nurse On Duty</strong></span>
                  </div>

                </div>
              ) : null}
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
