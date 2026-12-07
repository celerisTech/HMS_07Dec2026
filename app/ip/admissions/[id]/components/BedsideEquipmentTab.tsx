'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Activity, Clock, Plus, Trash2, Printer, RefreshCw,
  Edit2, Check, X, IndianRupee, Loader2, Search, ChevronDown, Eye
} from 'lucide-react';
import { toast } from 'sonner';
import { formatCurrency } from '@/lib/utils/format';
import { authService } from '@/lib/services/auth.service';
import { hmsStore } from '@/lib/services/store.service';

interface EquipmentRateItem {
  id: string;
  itemName: string;
  hourlyRate: number;
  unit?: string;
  isActive: boolean;
}

interface EquipmentUsageEntry {
  id: string;
  admissionId: string;
  patientId: string;
  itemName: string;
  usageDate: string;
  endDate?: string | null;
  startTime: string;
  endTime?: string | null;
  totalHours: number;
  hourlyRate: number;
  totalAmount: number;
  staffSign?: string | null;
  remarks?: string | null;
}

interface BedsideEquipmentTabProps {
  admissionId: string;
  admission: any;
}

function formatTime12Hour(timeStr?: string | null): string {
  if (!timeStr) return 'Running...';
  if (timeStr.includes('AM') || timeStr.includes('PM')) return timeStr;
  const parts = timeStr.split(':');
  if (parts.length >= 2) {
    let h = parseInt(parts[0], 10);
    const m = parts[1];
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${h}:${m} ${ampm}`;
  }
  return timeStr;
}

function computeHours(startDate: string, startTime: string, endDate: string, endTime: string): number {
  if (!startDate || !startTime || !endTime) return 0;
  try {
    const startDt = new Date(`${startDate}T${startTime}`);
    let endDt = new Date(`${endDate || startDate}T${endTime}`);
    if (isNaN(startDt.getTime()) || isNaN(endDt.getTime())) return 0;
    if (endDt.getTime() < startDt.getTime() && (!endDate || endDate === startDate)) {
      endDt = new Date(endDt.getTime() + 24 * 60 * 60 * 1000);
    }
    const hrs = (endDt.getTime() - startDt.getTime()) / (1000 * 60 * 60);
    return Math.max(0, Math.round(hrs * 100) / 100);
  } catch {
    return 0;
  }
}

export default function BedsideEquipmentTab({ admissionId, admission }: BedsideEquipmentTabProps) {
  const todayStr = new Date().toISOString().split('T')[0];
  const currentUser = authService.getCurrentUser();

  const [entries, setEntries] = useState<EquipmentUsageEntry[]>([]);
  const [rates, setRates] = useState<EquipmentRateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [hospitalName, setHospitalName] = useState('SARASHWADHY HOSPITAL');

  // Entry Form State
  const [itemName, setItemName] = useState('MONITOR');
  const [equipSearch, setEquipSearch] = useState('MONITOR');
  const [showEquipDropdown, setShowEquipDropdown] = useState(false);
  const equipBoxRef = useRef<HTMLDivElement | null>(null);
  const [usageDate, setUsageDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(todayStr);
  const [startTime, setStartTime] = useState('07:15');
  const [endTime, setEndTime] = useState('');
  const [manualHours, setManualHours] = useState('');
  const [staffSign, setStaffSign] = useState(currentUser?.username || 'Staff Nurse');
  const [remarks, setRemarks] = useState('');

  // Inline Edit State (for completing endTime on a running entry)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editEndDate, setEditEndDate] = useState(todayStr);
  const [editEndTime, setEditEndTime] = useState('');
  const [editHours, setEditHours] = useState('');
  const [editRemarks, setEditRemarks] = useState('');

  const fetchUsageData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/ip/bedside-equipment?admissionId=${admissionId}`);
      const json = await res.json();
      if (json.success) {
        setEntries(Array.isArray(json.data) ? json.data : []);
        const activeRates = (Array.isArray(json.rates) ? json.rates : []).filter((r: EquipmentRateItem) => r.isActive);
        setRates(activeRates);
        if (activeRates.length > 0 && !activeRates.some((r: EquipmentRateItem) => r.itemName === itemName)) {
          setItemName(activeRates[0].itemName);
          setEquipSearch(activeRates[0].itemName);
        }
      }
    } catch (err) {
      console.error('Failed to load bedside equipment usage:', err);
      toast.error('Failed to load bedside equipment sheet');
    } finally {
      setLoading(false);
    }
  }, [admissionId]);

  useEffect(() => {
    fetchUsageData();
    fetch('/api/hospital/branding')
      .then((r) => r.json())
      .then((d) => {
        if (d?.success && d?.data?.hospitalName) {
          setHospitalName(String(d.data.hospitalName).toUpperCase());
        }
      })
      .catch(() => {});
  }, [fetchUsageData]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (equipBoxRef.current && !equipBoxRef.current.contains(e.target as Node)) {
        setShowEquipDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const filteredRates = useMemo(() => {
    const q = equipSearch.trim().toLowerCase();
    if (!q || (itemName && q === itemName.toLowerCase())) return rates;
    return rates.filter((r) => r.itemName.toLowerCase().includes(q));
  }, [rates, equipSearch, itemName]);

  const selectedRate = useMemo(() => {
    const found = rates.find((r) => r.itemName.toLowerCase() === itemName.toLowerCase());
    return found ? Number(found.hourlyRate || 0) : 0;
  }, [rates, itemName]);

  const previewHours = useMemo(() => {
    if (manualHours !== '' && Number(manualHours) >= 0) {
      return Number(manualHours);
    }
    return computeHours(usageDate, startTime, endDate, endTime);
  }, [manualHours, usageDate, startTime, endDate, endTime]);

  const previewAmount = useMemo(() => {
    return Math.round(previewHours * selectedRate * 100) / 100;
  }, [previewHours, selectedRate]);

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName || !usageDate || !startTime) {
      toast.error('Please select equipment, date, and starting time');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/ip/bedside-equipment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          admissionId,
          patientId: admission.patientId,
          itemName,
          usageDate,
          endDate: endTime ? endDate : null,
          startTime,
          endTime: endTime || null,
          totalHours: manualHours !== '' ? Number(manualHours) : undefined,
          hourlyRate: selectedRate,
          staffSign,
          remarks,
        }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success(`${itemName} entry logged & synced to IP Billing`);
        hmsStore.delete(`ip_calc_${admissionId}`);
        setEndTime('');
        setManualHours('');
        setRemarks('');
        fetchUsageData();
      } else {
        toast.error(json.error || 'Failed to save entry');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Network error saving entry');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateEntry = async (entry: EquipmentUsageEntry) => {
    setSaving(true);
    try {
      const res = await fetch('/api/ip/bedside-equipment', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: entry.id,
          admissionId,
          endDate: editEndDate || entry.usageDate,
          endTime: editEndTime || null,
          totalHours: editHours !== '' ? Number(editHours) : undefined,
          staffSign: entry.staffSign,
          remarks: editRemarks,
        }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success('Updated hours & synced to IP Billing');
        hmsStore.delete(`ip_calc_${admissionId}`);
        setEditingId(null);
        fetchUsageData();
      } else {
        toast.error(json.error || 'Failed to update entry');
      }
    } catch {
      toast.error('Network error updating entry');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEntry = async (id: string) => {
    try {
      const res = await fetch(`/api/ip/bedside-equipment?id=${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.success) {
        toast.success('Entry removed & IP Billing updated');
        hmsStore.delete(`ip_calc_${admissionId}`);
        fetchUsageData();
      } else {
        toast.error(json.error || 'Failed to delete entry');
      }
    } catch {
      toast.error('Network error deleting entry');
    }
  };

  // Group entries by Item Name (matching the physical sheet layout)
  const groupedEntries = useMemo(() => {
    const groups = new Map<string, EquipmentUsageEntry[]>();
    rates.forEach((r) => groups.set(r.itemName, []));
    entries.forEach((entry) => {
      const key = entry.itemName;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(entry);
    });
    return Array.from(groups.entries()).filter(([name, list]) => list.length > 0 || rates.some(r => r.itemName === name));
  }, [entries, rates]);

  const totalHoursAll = useMemo(() => entries.reduce((s, e) => s + Number(e.totalHours || 0), 0), [entries]);
  const totalAmountAll = useMemo(() => entries.reduce((s, e) => s + Number(e.totalAmount || 0), 0), [entries]);

  const patient = admission?.patient;
  const ageStr = patient?.dateOfBirth
    ? `${Math.floor((Date.now() - new Date(patient.dateOfBirth).getTime()) / (365.25 * 24 * 60 * 60 * 1000))} Yrs`
    : (patient?.age ? `${patient.age} Yrs` : '--');

  return (
    <div className="space-y-3 text-slate-800 font-sans">
      {/* ── Sheet Header Banner (Matches Hospital Paper Sheet) ── */}
      <div className="bg-white border border-slate-300 rounded shadow-2xs overflow-hidden">
        <div className="px-4 py-2.5 bg-teal-800 text-white flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity size={16} />
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider">
                Bedside Equipment &amp; Nurse Usage Sheet (Hourly IP Billing)
              </h3>
              <p className="text-[10.5px] text-teal-100">
                Log Monitor, Infusion Pump, Oxygen &amp; bedside equipment hours — automatically pushed to IP Billing
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="bg-white/15 border border-white/25 rounded px-2.5 py-1 text-right">
              <span className="text-[9.5px] uppercase text-teal-100 block">Total IP Equipment Charge</span>
              <span className="text-xs font-mono font-black text-white">
                {totalHoursAll.toFixed(2)} hrs · {formatCurrency(totalAmountAll)}
              </span>
            </div>
            <button
              type="button"
              onClick={fetchUsageData}
              className="p-1.5 bg-white/15 hover:bg-white/25 rounded text-white cursor-pointer"
              title="Refresh sheet"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            </button>
            <button
              type="button"
              onClick={() => setShowPreview(true)}
              className="px-2.5 py-1 bg-amber-400 hover:bg-amber-300 text-slate-900 rounded text-xs font-bold flex items-center gap-1 cursor-pointer shadow-2xs"
            >
              <Eye size={13} />
              <span>Preview Sheet</span>
            </button>
            <button
              type="button"
              onClick={() => setShowPreview(true)}
              className="px-2.5 py-1 bg-white text-teal-900 rounded text-xs font-bold flex items-center gap-1 hover:bg-teal-50 cursor-pointer"
            >
              <Printer size={13} />
              <span>Print Sheet</span>
            </button>
          </div>
        </div>

        {/* Patient & Admission Strip (Hospital No, Patient Name, Age/Sex, D.O.A, IP No, Room No) */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 px-4 py-2 bg-slate-50 border-b border-slate-200 text-xs">
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase block">Hospital No.</span>
            <span className="font-mono font-bold text-slate-900">{patient?.patientId || '—'}</span>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <span className="text-[10px] font-bold text-slate-500 uppercase block">Patient Name</span>
            <span className="font-bold text-slate-900">{patient ? `${patient.firstName} ${patient.lastName || ''}`.trim() : '—'}</span>
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase block">Age / Sex</span>
            <span className="font-semibold text-slate-800">{ageStr} / {patient?.gender || '—'}</span>
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase block">D.O.A</span>
            <span className="font-mono font-semibold text-slate-800">
              {admission?.admissionDate ? new Date(admission.admissionDate).toLocaleDateString('en-IN') : '—'}
            </span>
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase block">IP No.</span>
            <span className="font-mono font-bold text-teal-800">
              {admission?.admissionNumber || `IP-${admissionId.slice(-6).toUpperCase()}`}
            </span>
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase block">Room / Bed No.</span>
            <span className="font-bold text-slate-900">
              {admission?.roomNumber || '—'} / {admission?.bedNumber || '—'}
            </span>
          </div>
        </div>

        {/* ── Add New Equipment Usage Entry Form ── */}
        <form onSubmit={handleAddEntry} className="p-3 bg-white border-b border-slate-200 space-y-2.5">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 text-xs items-end">
            <div className="col-span-2 relative" ref={equipBoxRef}>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Item (Equipment)</label>
              <div className="relative flex items-center">
                <Search size={13} className="absolute left-2.5 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={equipSearch}
                  onFocus={() => setShowEquipDropdown(true)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEquipSearch(val);
                    setShowEquipDropdown(true);
                    const exact = rates.find((r) => r.itemName.toLowerCase() === val.trim().toLowerCase());
                    if (exact) {
                      setItemName(exact.itemName);
                    } else if (!val.trim()) {
                      setItemName('');
                    }
                  }}
                  placeholder="Search equipment..."
                  className="w-full pl-7 pr-12 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900 focus:outline-none focus:border-teal-600"
                />
                {(equipSearch || itemName) && (
                  <button
                    type="button"
                    onClick={() => {
                      setEquipSearch('');
                      setItemName('');
                      setShowEquipDropdown(true);
                    }}
                    className="absolute right-6 p-0.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                    title="Clear / Cancel selected equipment"
                  >
                    <X size={13} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowEquipDropdown((prev) => !prev)}
                  className="absolute right-1.5 p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                  title="Toggle equipment list"
                >
                  <ChevronDown size={13} />
                </button>
              </div>

              {showEquipDropdown && (
                <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-300 rounded shadow-lg max-h-52 overflow-y-auto divide-y divide-slate-100">
                  {filteredRates.length === 0 ? (
                    <div className="px-3 py-2 text-xs text-slate-400 italic">No matching equipment found</div>
                  ) : (
                    filteredRates.map((r) => {
                      const isActiveSelection = r.itemName === itemName;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            setItemName(r.itemName);
                            setEquipSearch(r.itemName);
                            setShowEquipDropdown(false);
                          }}
                          className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                            isActiveSelection ? 'bg-teal-50 text-teal-900 font-bold' : 'hover:bg-slate-50 text-slate-800'
                          }`}
                        >
                          <span className="truncate">{r.itemName}</span>
                          <span className="font-mono text-[11px] font-bold text-teal-700 shrink-0">
                            ₹{r.hourlyRate}/hr
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Start Date</label>
              <input
                type="date"
                value={usageDate}
                onChange={(e) => {
                  setUsageDate(e.target.value);
                  if (!endDate || endDate < e.target.value) setEndDate(e.target.value);
                }}
                className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Starting Time</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Ending Time</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Total Hours</label>
              <input
                type="number"
                step="0.25"
                min="0"
                value={manualHours !== '' ? manualHours : (previewHours > 0 ? String(previewHours) : '')}
                placeholder="Auto"
                onChange={(e) => setManualHours(e.target.value)}
                className="w-full px-2 py-1.5 border border-teal-300 bg-teal-50/40 rounded text-xs font-mono font-bold text-teal-900"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Sign (Nurse)</label>
              <input
                type="text"
                value={staffSign}
                onChange={(e) => setStaffSign(e.target.value)}
                placeholder="Staff Name"
                className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex-1 min-w-[200px]">
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Remarks (optional, e.g. Continuous SpO2 monitoring / 2L O2)..."
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs"
              />
            </div>

            <div className="flex items-center gap-3">
              <div className="text-xs bg-slate-100 px-3 py-1.5 rounded border border-slate-200 font-mono">
                <span className="text-slate-500">Rate: </span>
                <strong className="text-slate-900">₹{selectedRate}/hr</strong>
                <span className="text-slate-400 mx-1.5">•</span>
                <span className="text-slate-500">Est. Bill: </span>
                <strong className="text-teal-800">{formatCurrency(previewAmount)}</strong>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="px-4 py-1.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
              >
                {saving ? <Loader2 size={13} className="animate-spin" /> : <Plus size={14} />}
                <span>Log Usage &amp; Push to IP Billing</span>
              </button>
            </div>
          </div>
        </form>

        {/* ── Sheet Table (Grouped by Equipment Item like Paper Sheet) ── */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-100 text-[11px] uppercase font-bold text-slate-700 border-b border-slate-300">
              <tr>
                <th className="py-2 px-3 border-r border-slate-200 w-48">Items</th>
                <th className="py-2 px-3 border-r border-slate-200 w-28">Date</th>
                <th className="py-2 px-3 border-r border-slate-200 w-28">Starting Time</th>
                <th className="py-2 px-3 border-r border-slate-200 w-36">Ending Time</th>
                <th className="py-2 px-3 border-r border-slate-200 w-24 text-right">Total Hours</th>
                <th className="py-2 px-3 border-r border-slate-200 w-24 text-right">Rate/Hr</th>
                <th className="py-2 px-3 border-r border-slate-200 w-28 text-right">Amount (₹)</th>
                <th className="py-2 px-3 border-r border-slate-200 w-32">Sign</th>
                <th className="py-2 px-3 border-r border-slate-200">Remarks</th>
                <th className="py-2 px-2 w-20 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-slate-400">Loading bedside equipment sheet...</td>
                </tr>
              ) : groupedEntries.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-slate-400 italic">No equipment usage logged yet.</td>
                </tr>
              ) : (
                groupedEntries.map(([equipName, list]) => {
                  const groupHours = list.reduce((s, x) => s + Number(x.totalHours || 0), 0);
                  const groupAmount = list.reduce((s, x) => s + Number(x.totalAmount || 0), 0);

                  if (list.length === 0) {
                    return (
                      <tr key={equipName} className="bg-slate-50/40">
                        <td className="py-2.5 px-3 font-black text-slate-800 border-r border-slate-200">{equipName}</td>
                        <td colSpan={9} className="py-2.5 px-3 text-slate-400 italic text-[11px]">No usage logged yet</td>
                      </tr>
                    );
                  }

                  return (
                    <React.Fragment key={equipName}>
                      {list.map((entry, idx) => {
                        const isEditing = editingId === entry.id;
                        return (
                          <tr key={entry.id} className="hover:bg-slate-50">
                            {idx === 0 && (
                              <td
                                rowSpan={list.length + 1}
                                className="py-2.5 px-3 font-black text-slate-900 border-r border-slate-200 align-top bg-slate-50/50"
                              >
                                <div>{equipName}</div>
                                <div className="text-[10px] font-semibold text-teal-700 mt-1">
                                  {list.length} {list.length === 1 ? 'session' : 'sessions'}
                                </div>
                              </td>
                            )}
                            <td className="py-2 px-3 font-mono text-slate-800 border-r border-slate-200">
                              {entry.usageDate}
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-800 border-r border-slate-200">
                              {formatTime12Hour(entry.startTime)}
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-800 border-r border-slate-200">
                              {isEditing ? (
                                <div className="space-y-1">
                                  <input
                                    type="date"
                                    value={editEndDate}
                                    onChange={(e) => setEditEndDate(e.target.value)}
                                    className="w-full px-1.5 py-0.5 border border-teal-400 rounded text-[11px]"
                                  />
                                  <input
                                    type="time"
                                    value={editEndTime}
                                    onChange={(e) => setEditEndTime(e.target.value)}
                                    className="w-full px-1.5 py-0.5 border border-teal-400 rounded text-[11px]"
                                  />
                                </div>
                              ) : entry.endTime ? (
                                <span>
                                  {entry.endDate && entry.endDate !== entry.usageDate ? `${entry.endDate} ` : ''}
                                  {formatTime12Hour(entry.endTime)}
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                                  Running
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 border-r border-slate-200">
                              {isEditing ? (
                                <input
                                  type="number"
                                  step="0.25"
                                  value={editHours}
                                  placeholder="Auto"
                                  onChange={(e) => setEditHours(e.target.value)}
                                  className="w-16 px-1.5 py-0.5 border border-teal-400 rounded text-right text-xs"
                                />
                              ) : (
                                `${Number(entry.totalHours).toFixed(2)} hrs`
                              )}
                            </td>
                            <td className="py-2 px-3 text-right font-mono text-slate-600 border-r border-slate-200">
                              ₹{Number(entry.hourlyRate).toFixed(0)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-teal-900 border-r border-slate-200">
                              {formatCurrency(entry.totalAmount)}
                            </td>
                            <td className="py-2 px-3 text-slate-700 border-r border-slate-200">
                              {entry.staffSign || '—'}
                            </td>
                            <td className="py-2 px-3 text-slate-600 border-r border-slate-200">
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={editRemarks}
                                  onChange={(e) => setEditRemarks(e.target.value)}
                                  className="w-full px-1.5 py-0.5 border border-teal-400 rounded text-xs"
                                />
                              ) : (
                                entry.remarks || '—'
                              )}
                            </td>
                            <td className="py-2 px-2 text-center">
                              {isEditing ? (
                                <div className="flex items-center justify-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateEntry(entry)}
                                    className="p-1 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer"
                                    title="Save"
                                  >
                                    <Check size={14} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingId(null)}
                                    className="p-1 text-slate-500 hover:bg-slate-100 rounded cursor-pointer"
                                    title="Cancel"
                                  >
                                    <X size={14} />
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-center justify-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingId(entry.id);
                                      setEditEndDate(entry.endDate || entry.usageDate);
                                      setEditEndTime(entry.endTime || '');
                                      setEditHours('');
                                      setEditRemarks(entry.remarks || '');
                                    }}
                                    className="p-1 text-teal-700 hover:bg-teal-50 rounded cursor-pointer"
                                    title="Edit / Set End Time"
                                  >
                                    <Edit2 size={13} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteEntry(entry.id)}
                                    className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                                    title="Delete entry"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                      {/* Item Subtotal Row */}
                      <tr className="bg-teal-50/40 font-bold text-[11px]">
                        <td colSpan={3} className="py-1.5 px-3 text-right text-slate-700 border-r border-slate-200">
                          {equipName} Subtotal:
                        </td>
                        <td className="py-1.5 px-3 text-right font-mono text-slate-900 border-r border-slate-200">
                          {groupHours.toFixed(2)} hrs
                        </td>
                        <td className="py-1.5 px-3 border-r border-slate-200" />
                        <td className="py-1.5 px-3 text-right font-mono text-teal-900 border-r border-slate-200">
                          {formatCurrency(groupAmount)}
                        </td>
                        <td colSpan={3} />
                      </tr>
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
            <tfoot className="bg-slate-100 border-t-2 border-slate-300 font-black text-xs">
              <tr>
                <td colSpan={4} className="py-2.5 px-3 text-right uppercase tracking-wider text-slate-800">
                  Grand Total (Pushed to IP Billing):
                </td>
                <td className="py-2.5 px-3 text-right font-mono text-slate-900">
                  {totalHoursAll.toFixed(2)} hrs
                </td>
                <td />
                <td className="py-2.5 px-3 text-right font-mono text-teal-900 text-sm">
                  {formatCurrency(totalAmountAll)}
                </td>
                <td colSpan={3} />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* ── Paper Sheet Preview Modal (Matches Image 2 Layout) ── */}
      {showPreview && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto print:bg-white print:p-0 print:static">
          <div className="bg-white w-full max-w-5xl rounded-lg shadow-2xl border border-slate-300 overflow-hidden my-auto print:shadow-none print:border-0 print:max-w-none">
            {/* Modal Action Bar (hidden on print) */}
            <div className="px-4 py-2.5 bg-slate-800 text-white flex items-center justify-between print:hidden">
              <div className="flex items-center gap-2 text-xs font-bold">
                <Eye size={15} className="text-amber-300" />
                <span>Paper Sheet Preview — {hospitalName}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1 bg-teal-600 hover:bg-teal-500 text-white rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer size={13} />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPreview(false)}
                  className="px-2.5 py-1 bg-slate-700 hover:bg-slate-600 text-white rounded text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <X size={13} />
                  <span>Close</span>
                </button>
              </div>
            </div>

            {/* Physical Hospital Sheet Layout (Exact Image 2 Grid) */}
            <div className="p-6 bg-white text-black font-sans">
              <div className="border-2 border-black">
                {/* Hospital Title Row */}
                <div className="border-b-2 border-black py-2 text-center">
                  <h1 className="text-xl font-black tracking-wide uppercase">{hospitalName}</h1>
                </div>

                {/* Patient Metadata Grid (Matches Image 2 Header) */}
                <table className="w-full border-collapse text-xs border-b-2 border-black">
                  <tbody>
                    <tr className="border-b border-black">
                      <td className="py-1.5 px-2.5 font-bold border-r border-black w-32">Hospital No.</td>
                      <td className="py-1.5 px-2.5 font-mono font-semibold border-r border-black w-1/3">{patient?.patientId || '—'}</td>
                      <td className="py-1.5 px-2.5 font-bold border-r border-black w-28">D.O.A</td>
                      <td className="py-1.5 px-2.5 font-mono font-semibold">
                        {admission?.admissionDate ? new Date(admission.admissionDate).toLocaleDateString('en-GB') : '—'}
                      </td>
                    </tr>
                    <tr className="border-b border-black">
                      <td className="py-1.5 px-2.5 font-bold border-r border-black">Patient name</td>
                      <td className="py-1.5 px-2.5 font-bold uppercase border-r border-black">
                        {patient ? `${patient.firstName} ${patient.lastName || ''}`.trim() : '—'}
                      </td>
                      <td className="py-1.5 px-2.5 font-bold border-r border-black">IP No</td>
                      <td className="py-1.5 px-2.5 font-mono font-semibold">
                        {admission?.admissionNumber || `IP-${admissionId.slice(-6).toUpperCase()}`}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1.5 px-2.5 font-bold border-r border-black">Age / Sex</td>
                      <td className="py-1.5 px-2.5 font-semibold border-r border-black">{ageStr} / {patient?.gender || '—'}</td>
                      <td className="py-1.5 px-2.5 font-bold border-r border-black">Room No.</td>
                      <td className="py-1.5 px-2.5 font-semibold">
                        {admission?.roomNumber || '—'}{admission?.bedNumber ? ` (Bed ${admission.bedNumber})` : ''}
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* Main Ruled Equipment Table (ITEMS | DATE | STARTING TIME | ENDING TIME | TOTAL HOURS | SIGN | REMARKS) */}
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b-2 border-black bg-slate-100/60 text-center font-black uppercase text-[11px]">
                      <th className="py-2 px-2 border-r border-black w-40">ITEMS</th>
                      <th className="py-2 px-2 border-r border-black w-24">DATE</th>
                      <th className="py-2 px-2 border-r border-black w-28">STARTING TIME</th>
                      <th className="py-2 px-2 border-r border-black w-28">ENDING TIME</th>
                      <th className="py-2 px-2 border-r border-black w-24">TOTAL HOURS</th>
                      <th className="py-2 px-2 border-r border-black w-28">SIGN</th>
                      <th className="py-2 px-2">REMARKS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groupedEntries.map(([equipName, list]) => {
                      const MIN_ROWS = 6;
                      const rowCount = Math.max(MIN_ROWS, list.length);
                      const rows = Array.from({ length: rowCount }, (_, i) => list[i] || null);
                      return (
                        <React.Fragment key={equipName}>
                          {rows.map((entry, idx) => (
                            <tr key={`${equipName}-${idx}`} className="border-b border-black h-7">
                              {idx === 0 && (
                                <td
                                  rowSpan={rowCount}
                                  className="px-2 py-2 border-r border-black text-center font-bold uppercase align-middle text-[11px] leading-tight"
                                >
                                  {equipName}
                                </td>
                              )}
                              <td className="px-2 py-1 border-r border-black text-center font-mono text-[11px]">
                                {entry ? entry.usageDate.split('-').reverse().join('/') : ''}
                              </td>
                              <td className="px-2 py-1 border-r border-black text-center font-mono text-[11px]">
                                {entry ? formatTime12Hour(entry.startTime) : ''}
                              </td>
                              <td className="px-2 py-1 border-r border-black text-center font-mono text-[11px]">
                                {entry && entry.endTime
                                  ? `${entry.endDate && entry.endDate !== entry.usageDate ? `${entry.endDate.split('-').reverse().join('/')} ` : ''}${formatTime12Hour(entry.endTime)}`
                                  : ''}
                              </td>
                              <td className="px-2 py-1 border-r border-black text-center font-mono font-semibold text-[11px]">
                                {entry && entry.totalHours > 0 ? `${Number(entry.totalHours)} hours` : ''}
                              </td>
                              <td className="px-2 py-1 border-r border-black text-center text-[11px]">
                                {entry ? (entry.staffSign || '') : ''}
                              </td>
                              <td className="px-2 py-1 text-[11px]">
                                {entry ? (entry.remarks || '') : ''}
                              </td>
                            </tr>
                          ))}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
