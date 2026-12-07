/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Stethoscope, Clock, CheckCircle, Printer, RefreshCw,
  Plus, Trash2, Calendar, FileText, Search, Eye, ChevronDown, Check
} from 'lucide-react';
import { formatDate } from '@/lib/utils/format';
import { toast } from 'sonner';

interface VisitItem {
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
}

interface DayWiseGroup {
  dayNumber: number;
  date: string;
  visits: VisitItem[];
}

interface ConsultantVisitingCardTabProps {
  admissionId: string;
  admission: any;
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

export default function ConsultantVisitingCardTab({
  admissionId,
  admission,
}: ConsultantVisitingCardTabProps) {
  const [visits, setVisits] = useState<VisitItem[]>([]);
  const [dayWiseList, setDayWiseList] = useState<DayWiseGroup[]>([]);
  const [totalVisits, setTotalVisits] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);

  // Doctors list for dropdown
  const [availableDoctors, setAvailableDoctors] = useState<{ id: string; name: string; spec: string }[]>([]);

  // ── Entry Form States ──
  const [visitDate, setVisitDate] = useState<string>(extractDateOnly(new Date()));
  const [visitTime, setVisitTime] = useState<string>('11:00');
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [doctorName, setDoctorName] = useState<string>('');
  const [specialization, setSpecialization] = useState<string>('');
  const [isCustomDoctor, setIsCustomDoctor] = useState<boolean>(false);
  const [nurseStaffName, setNurseStaffName] = useState<string>('Staff Nurse');
  const [remarks, setRemarks] = useState<string>(
    admission ? `Room ${admission.roomNumber || '—'} (Bed ${admission.bedNumber || '—'})` : ''
  );

  // Filters for Table
  const [tableSearch, setTableSearch] = useState<string>('');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [showPaperSheet, setShowPaperSheet] = useState<boolean>(false);

  // Hospital Branding
  const [hospitalName, setHospitalName] = useState<string>('SARASHWADY HOSPITAL');

  // Dates for quick filter
  const todayStr = useMemo(() => extractDateOnly(new Date()), []);
  const yesterdayStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return extractDateOnly(d);
  }, []);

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

  // Fetch available doctors using canonical /api/employees endpoint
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

          // If admission has an attending doctor, pre-select
          if (admission?.doctor && !doctorName) {
            const matchDoc = formatted.find(d => d.id === admission.doctorId) || {
              id: admission.doctorId,
              name: `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim(),
              spec: admission.doctor.specialization || '',
            };
            setSelectedDoctorId(matchDoc.id);
            setDoctorName(matchDoc.name);
            setSpecialization(matchDoc.spec);
          }
        }
      }
    } catch (err) {
      console.warn('Doctors fetch warning:', err);
    }
  }, [admission, doctorName]);

  useEffect(() => {
    fetchDoctors();
  }, [fetchDoctors]);

  // Load visits for this admission
  const loadVisits = useCallback(async () => {
    if (!admissionId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/ip/consultant-visits?admissionId=${admissionId}`);
      const json = await res.json();
      if (json.success) {
        const raw = json.rawVisits || [];
        setVisits(raw);
        setDayWiseList(json.dayWiseList || []);
        setTotalVisits(json.totalVisits || raw.length);
      }
    } catch (err) {
      console.error('Failed to load visits:', err);
    } finally {
      setLoading(false);
    }
  }, [admissionId]);

  useEffect(() => {
    loadVisits();
    const handleVisitsUpdated = (e: any) => {
      if (!e?.detail?.admissionId || e.detail.admissionId === admissionId) {
        loadVisits();
      }
    };
    window.addEventListener('consultant-visits-updated', handleVisitsUpdated);
    return () => {
      window.removeEventListener('consultant-visits-updated', handleVisitsUpdated);
    };
  }, [loadVisits, admissionId]);

  // Quick preset counts
  const todayCount = useMemo(() => {
    return visits.filter(v => {
      const d = extractDateOnly(v.visitDate);
      return d === todayStr;
    }).length;
  }, [visits, todayStr]);

  const yesterdayCount = useMemo(() => {
    return visits.filter(v => {
      const d = extractDateOnly(v.visitDate);
      return d === yesterdayStr;
    }).length;
  }, [visits, yesterdayStr]);

  // Filtered visits for this patient's live table
  const filteredVisits = useMemo(() => {
    return visits.filter(v => {
      // Date filter
      if (dateFilter && v.visitDate) {
        const vDateStr = extractDateOnly(v.visitDate);
        if (vDateStr !== dateFilter) return false;
      }
      // Text search
      if (tableSearch.trim()) {
        const q = tableSearch.toLowerCase();
        const doc = (v.doctorName || '').toLowerCase();
        const staff = (v.nurseStaffName || '').toLowerCase();
        const rem = (v.remarks || '').toLowerCase();
        const spec = (v.specialization || '').toLowerCase();
        if (!doc.includes(q) && !staff.includes(q) && !rem.includes(q) && !spec.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [visits, dateFilter, tableSearch]);

  const handleDoctorSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setSelectedDoctorId(val);
    if (val === 'CUSTOM') {
      setIsCustomDoctor(true);
      setDoctorName('');
      setSpecialization('');
    } else {
      setIsCustomDoctor(false);
      const found = availableDoctors.find(d => d.id === val);
      if (found) {
        setDoctorName(found.name);
        setSpecialization(found.spec);
      }
    }
  };

  const handleSaveVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doctorName.trim()) {
      toast.error('Please choose or enter Doctor Name');
      return;
    }
    if (!visitDate) {
      toast.error('Please enter Visit Date');
      return;
    }

    const formattedTime = formatTime12Hour(visitTime);

    setSaving(true);
    try {
      const res = await fetch('/api/ip/consultant-visits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          admissionId,
          patientId: admission?.patientId || admission?.patient?.id,
          visitDate: extractDateOnly(visitDate),
          visitTime: formattedTime,
          doctorId: selectedDoctorId && selectedDoctorId !== 'CUSTOM' ? selectedDoctorId : null,
          doctorName: doctorName.trim(),
          specialization: specialization.trim(),
          nurseStaffName: nurseStaffName.trim(),
          signature: nurseStaffName.trim(),
          remarks: remarks.trim() || `Room ${admission?.roomNumber || '—'} (Bed ${admission?.bedNumber || '—'})`,
        }),
      });

      const json = await res.json();
      if (json.success) {
        toast.success('Doctor bedside round recorded and synced to patient summary!');
        loadVisits();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('consultant-visits-updated', { detail: { admissionId } }));
        }
      } else {
        toast.error(json.error || 'Failed to save visit');
      }
    } catch (err) {
      console.error('Save visit error:', err);
      toast.error('Failed to save visit');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteVisit = async (visitId: string) => {
    if (!confirm('Are you sure you want to delete this doctor bedside round entry?')) return;
    try {
      const res = await fetch(`/api/ip/consultant-visits?id=${visitId}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.success) {
        toast.success('Visit entry removed');
        loadVisits();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('consultant-visits-updated', { detail: { admissionId } }));
        }
      } else {
        toast.error(json.error || 'Failed to delete');
      }
    } catch (err) {
      console.error('Delete error:', err);
      toast.error('Failed to delete visit');
    }
  };

  const patient = admission?.patient;

  return (
    <div className="space-y-4">
      {/* ── Top Header Banner for this Patient ── */}
      <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-teal-700 text-white flex items-center justify-center font-bold shadow-2xs">
            <Stethoscope size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-black text-slate-900 text-sm">
                Consultant Visiting Card · Doctor Bedside Rounds
              </h3>
              <span className="bg-teal-700 text-white font-extrabold px-2 py-0.5 rounded-full text-[10px]">
                {visits.length} Rounds Logged
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Patient: <strong className="text-slate-900">{patient?.firstName} {patient?.lastName}</strong>
              <span className="font-mono text-teal-800 ml-1.5">({patient?.patientId || 'UHID'})</span>
              <span className="mx-2 text-slate-300">|</span>
              Ward: <strong className="text-amber-900 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200 text-[11px]">Room {admission?.roomNumber || '—'} (Bed {admission?.bedNumber || '—'})</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPaperSheet(!showPaperSheet)}
            className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-bold text-xs rounded-lg shadow-2xs flex items-center gap-1.5 transition cursor-pointer"
          >
            <FileText size={13} className="text-teal-700" />
            <span>{showPaperSheet ? 'Hide Paper Sheet' : 'A4 Paper Visiting Card'}</span>
          </button>

          <button
            type="button"
            onClick={loadVisits}
            disabled={loading}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg flex items-center gap-1.5 transition cursor-pointer"
            title="Refresh Visits"
          >
            <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* ── 1. PROPER ALIGNED ENTRY FORM FOR THIS PATIENT (Single Row Height h-10) ── */}
      <div className="bg-white border-2 border-teal-600 rounded-lg shadow-xs p-3.5">
        <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-200">
          <div className="flex items-center gap-2 text-xs font-black text-teal-900 uppercase tracking-wide">
            <div className="w-5 h-5 rounded-full bg-teal-100 text-teal-800 flex items-center justify-center font-bold">
              <Plus size={13} strokeWidth={3} />
            </div>
            <span className="text-slate-900">Add Bedside Round For {patient?.firstName || 'Patient'}</span>
            <span className="text-[11px] font-normal text-slate-500 normal-case hidden md:inline">
              (Auto-syncs into Patient Stay Summary &amp; Consultant Register)
            </span>
          </div>

          <div className="flex items-center gap-1 text-[10px]">
            <span className="font-extrabold text-teal-900 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">
              Backdate Supported: Pick Yesterday or Any Date
            </span>
          </div>
        </div>

        <form onSubmit={handleSaveVisit}>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-12 gap-2.5 items-end text-xs">
            {/* 1. Date of Visit */}
            <div className="lg:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">
                  1. Date *
                </label>
                <div className="flex items-center gap-1 text-[9px] font-bold">
                  <button
                    type="button"
                    onClick={() => setVisitDate(todayStr)}
                    className="text-teal-700 hover:underline cursor-pointer"
                  >
                    Today
                  </button>
                  <span className="text-slate-300">·</span>
                  <button
                    type="button"
                    onClick={() => setVisitDate(yesterdayStr)}
                    className="text-teal-700 hover:underline cursor-pointer"
                  >
                    Yesterday
                  </button>
                </div>
              </div>
              <input
                type="date"
                value={visitDate}
                onChange={(e) => setVisitDate(e.target.value)}
                required
                className="w-full h-10 px-2.5 bg-white border border-slate-300 rounded-lg font-bold text-slate-800 text-xs focus:ring-2 focus:ring-teal-500 focus:outline-none shadow-2xs"
              />
            </div>

            {/* 2. Doctor Name */}
            <div className="lg:col-span-3">
              <div className="flex items-center justify-between mb-1">
                <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">
                  2. Doctor Name *
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setIsCustomDoctor(!isCustomDoctor);
                    if (!isCustomDoctor) {
                      setSelectedDoctorId('CUSTOM');
                      setDoctorName('');
                    } else {
                      setSelectedDoctorId('');
                    }
                  }}
                  className="text-[9px] font-bold text-teal-700 hover:underline cursor-pointer"
                >
                  {isCustomDoctor ? 'Choose from List' : '+ Custom Doctor'}
                </button>
              </div>

              {isCustomDoctor ? (
                <input
                  type="text"
                  value={doctorName}
                  onChange={(e) => setDoctorName(e.target.value)}
                  placeholder="Type Doctor Name e.g. Dr. Sai P"
                  required
                  className="w-full h-10 px-2.5 bg-white border border-teal-500 rounded-lg font-bold text-slate-900 text-xs focus:ring-2 focus:ring-teal-500 focus:outline-none shadow-2xs"
                />
              ) : (
                <div className="relative">
                  <select
                    value={selectedDoctorId}
                    onChange={handleDoctorSelectChange}
                    required
                    className="w-full h-10 pl-2.5 pr-8 bg-white border border-slate-300 rounded-lg font-bold text-slate-900 text-xs focus:ring-2 focus:ring-teal-500 focus:outline-none shadow-2xs appearance-none truncate cursor-pointer"
                  >
                    <option value="">-- Choose Hospital Doctor ({availableDoctors.length}) --</option>
                    {availableDoctors.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.name} ({doc.spec})
                      </option>
                    ))}
                    <option value="CUSTOM">-- Type Doctor Name Manually --</option>
                  </select>
                  <ChevronDown
                    size={14}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                  />
                </div>
              )}
            </div>

            {/* 3. Time of Visit */}
            <div className="lg:col-span-2">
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

            {/* 4. Staff Nurse Name */}
            <div className="lg:col-span-2">
              <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                4. Staff Nurse *
              </label>
              <input
                type="text"
                value={nurseStaffName}
                onChange={(e) => setNurseStaffName(e.target.value)}
                placeholder="Staff Nurse Name"
                required
                className="w-full h-10 px-2.5 bg-white border border-slate-300 rounded-lg font-semibold text-slate-800 text-xs focus:ring-2 focus:ring-teal-500 focus:outline-none shadow-2xs"
              />
            </div>

            {/* 5. Remarks */}
            <div className="lg:col-span-2">
              <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                5. Remarks / Ward
              </label>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g. Regular bedside rounds"
                className="w-full h-10 px-2.5 bg-white border border-slate-300 rounded-lg text-slate-800 text-xs focus:ring-2 focus:ring-teal-500 focus:outline-none shadow-2xs"
              />
            </div>

            {/* 6. Submit Button */}
            <div className="lg:col-span-1">
              <button
                type="submit"
                disabled={saving}
                className="w-full h-10 bg-teal-700 hover:bg-teal-800 text-white font-black text-xs rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer shadow-sm disabled:opacity-50"
              >
                <Plus size={14} strokeWidth={3} />
                <span>{saving ? 'Adding...' : '+ Add'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* ── 2. LIVE TABLE FOR THIS PATIENT (Proper Aligned with Today/Yesterday/Date Filters) ── */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
        {/* Table Header with Preset Date Filters */}
        <div className="p-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
              <FileText size={14} className="text-teal-700" />
              <span>Patient Bedside Rounds Register ({filteredVisits.length})</span>
            </span>
            <span className="text-[11px] text-slate-500">
              · All entries sync to summary timeline &amp; main register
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
                All ({visits.length})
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

            {/* Date Filter Picker */}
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
                placeholder="Search Doctor, Staff, Remarks..."
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                className="pl-8 pr-2.5 py-1 bg-white border border-slate-300 rounded text-xs font-medium focus:outline-none focus:ring-1 focus:ring-teal-500 w-48 sm:w-56 shadow-2xs"
              />
            </div>
          </div>
        </div>

        {/* Table Data Columns */}
        <div className="overflow-x-auto p-3 bg-white">
          <table className="w-full text-left text-xs border-collapse border border-slate-300 shadow-2xs rounded-lg overflow-hidden">
            <thead>
              <tr className="bg-slate-100 text-slate-800 font-black uppercase text-[11px] border-b-2 border-slate-300 select-none tracking-wider">
                <th className="py-3 px-2 w-[5%] text-center border border-slate-300">S.No</th>
                <th className="py-3 px-3 w-[13%] text-center border border-slate-300">Date</th>
                <th className="py-3 px-3 w-[24%] border border-slate-300">Doctor Name</th>
                <th className="py-3 px-2 w-[13%] text-center border border-slate-300">Time of Visit</th>
                <th className="py-3 px-3 w-[16%] border border-slate-300">Staff (Nurse)</th>
                <th className="py-3 px-3 w-[23%] border border-slate-300">Remarks / Ward</th>
                <th className="py-3 px-2 w-[6%] text-center border border-slate-300">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-medium text-slate-800 bg-white">
              {filteredVisits.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 border border-slate-300">
                    <Stethoscope className="w-9 h-9 text-slate-300 mx-auto mb-2 opacity-60" />
                    <p className="font-bold text-slate-600">No bedside doctor visits recorded for this filter.</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Use the single row form above to log rounds for this patient.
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
                      <span className="font-mono text-[10px] text-teal-800 font-extrabold bg-teal-50 border border-teal-200 px-1.5 py-0.2 rounded">
                        Day {v.dayNumber}
                      </span>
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

                    {/* 4. Time of Visit */}
                    <td className="py-2.5 px-2 text-center whitespace-nowrap border border-slate-200">
                      <span className="font-bold text-teal-900 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded text-[11px] inline-flex items-center gap-1">
                        <Clock size={11} className="text-teal-700" />
                        <span>{v.visitTime}</span>
                      </span>
                    </td>

                    {/* 5. Staff Nurse */}
                    <td className="py-2.5 px-3 border border-slate-200">
                      <span className="font-semibold text-slate-800 block">
                        {v.nurseStaffName || v.signature || 'Staff Nurse'}
                      </span>
                      {v.signature && (
                        <span className="text-[9px] text-teal-700 font-extrabold bg-teal-50 px-1 rounded border border-teal-200">
                          Signed
                        </span>
                      )}
                    </td>

                    {/* 6. Remarks / Ward */}
                    <td className="py-2.5 px-3 text-slate-600 border border-slate-200">
                      {v.remarks || '—'}
                    </td>

                    {/* 7. Action */}
                    <td className="py-2.5 px-2 text-center whitespace-nowrap border border-slate-200">
                      <button
                        type="button"
                        onClick={() => handleDeleteVisit(v.id)}
                        className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition cursor-pointer"
                        title="Delete entry"
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer */}
        <div className="p-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span>Showing {filteredVisits.length} of {visits.length} doctor round records</span>
          <span className="text-[11px]">Synced to Inpatient Clinical Stay Summary</span>
        </div>
      </div>

      {/* ── 3. OPTIONAL PHYSICAL PAPER SHEET (SARASHWADY HOSPITAL Format) ── */}
      {showPaperSheet && (
        <div className="border-2 border-slate-400 p-4 rounded-none bg-white font-sans text-xs shadow-sm mt-4 animate-in fade-in-50 duration-200">
          <div className="flex justify-end pb-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1 bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs rounded flex items-center gap-1.5 cursor-pointer"
            >
              <Printer size={13} />
              <span>Print A4 Visiting Card Sheet</span>
            </button>
          </div>

          <div className="text-center pb-2.5 border-b-2 border-slate-900 mb-3">
            <h2 className="text-lg font-black text-slate-900 tracking-wider">
              {hospitalName}
            </h2>
            <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-widest mt-0.5">
              Consultant Visiting Card (Doctor Bedside Rounds)
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-y-1.5 gap-x-4 pb-3 border-b border-slate-300 text-xs">
            <div className="flex items-baseline">
              <span className="font-extrabold text-slate-800 w-28">Hospital No:</span>
              <span className="font-mono font-bold text-slate-900">{patient?.patientId || '—'}</span>
            </div>
            <div className="flex items-baseline">
              <span className="font-extrabold text-slate-800 w-28">D.O.A:</span>
              <span className="font-bold text-slate-900">{formatDate(admission?.admissionDate)}</span>
            </div>

            <div className="flex items-baseline">
              <span className="font-extrabold text-slate-800 w-28">Patient name:</span>
              <span className="font-black text-slate-900 text-sm">
                {patient?.firstName} {patient?.lastName}
              </span>
            </div>
            <div className="flex items-baseline">
              <span className="font-extrabold text-slate-800 w-28">IP No:</span>
              <span className="font-mono font-bold text-slate-900">{admission?.admissionNumber || `IP-${admission?.id?.slice(0, 8)?.toUpperCase()}`}</span>
            </div>

            <div className="flex items-baseline">
              <span className="font-extrabold text-slate-800 w-28">Age / Sex:</span>
              <span className="font-bold text-slate-900">
                {patient?.age ? `${patient.age} yrs` : '—'} / {patient?.gender || '—'}
              </span>
            </div>
            <div className="flex items-baseline">
              <span className="font-extrabold text-slate-800 w-28">Room No.:</span>
              <span className="font-black text-slate-900">
                {admission?.roomNumber || '—'} (Bed {admission?.bedNumber || '—'})
              </span>
            </div>
          </div>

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
                  const paperVisits = visits && visits.length > 0 ? visits : dayWiseList.flatMap(d => d.visits || []);

                  if (paperVisits.length === 0) {
                    return (
                      <tr>
                        <td colSpan={5} className="p-6 text-center text-slate-400 font-bold border border-slate-400">
                          No doctor bedside visits recorded yet for this patient.
                        </td>
                      </tr>
                    );
                  }

                  return paperVisits.map((visit, idx) => (
                    <tr key={visit.id} className="border-b border-slate-300 hover:bg-slate-50">
                      {/* Sequential S.no: 1, 2, 3... */}
                      <td className="border border-slate-400 p-2 text-center font-black text-slate-900 bg-slate-50/50">
                        {idx + 1}.
                      </td>

                      {/* Date & Day Number */}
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
            <span>Total Bedside Visits: <strong>{totalVisits}</strong></span>
            <span>Hospital Staff Attendant: <strong>Sister / Nurse On Duty</strong></span>
          </div>
        </div>
      )}
    </div>
  );
}
