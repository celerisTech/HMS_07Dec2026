'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Stethoscope, Clock, Plus, Trash2, Printer, RefreshCw,
  Edit2, Check, X, Loader2, Search, ChevronDown, Eye, Hash
} from 'lucide-react';
import { toast } from 'sonner';
import { formatCurrency } from '@/lib/utils/format';
import { authService } from '@/lib/services/auth.service';

interface ProcedureRateItem {
  id: string;
  procedureName: string;
  billingType: 'QTY' | 'HOURLY';
  rate: number;
  isActive: boolean;
}

interface ProcedureLogEntry {
  id: string;
  admissionId: string;
  patientId: string;
  procedureName: string;
  billingType: 'QTY' | 'HOURLY';
  usageDate: string;
  endDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  quantity: number;
  totalHours: number;
  unitRate: number;
  totalAmount: number;
  staffSign?: string | null;
  remarks?: string | null;
}

interface ProcedureSheetTabProps {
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

export default function ProcedureSheetTab({ admissionId, admission }: ProcedureSheetTabProps) {
  const todayStr = new Date().toISOString().split('T')[0];
  const currentUser = authService.getCurrentUser();

  const [entries, setEntries] = useState<ProcedureLogEntry[]>([]);
  const [rates, setRates] = useState<ProcedureRateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [hospitalName, setHospitalName] = useState('SARASHWADHY HOSPITAL');

  // Entry Form State
  const [procedureName, setProcedureName] = useState('NEBULIZATION');
  const [procSearch, setProcSearch] = useState('NEBULIZATION');
  const [showProcDropdown, setShowProcDropdown] = useState(false);
  const procBoxRef = useRef<HTMLDivElement | null>(null);

  const [billingType, setBillingType] = useState<'QTY' | 'HOURLY'>('QTY');
  const [usageDate, setUsageDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(todayStr);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [manualHours, setManualHours] = useState('');
  const [customRate, setCustomRate] = useState('');
  const [staffSign, setStaffSign] = useState(currentUser?.username || 'Staff Nurse');
  const [remarks, setRemarks] = useState('');

  // Inline Edit State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editQty, setEditQty] = useState('1');
  const [editEndDate, setEditEndDate] = useState(todayStr);
  const [editEndTime, setEditEndTime] = useState('');
  const [editHours, setEditHours] = useState('');
  const [editRemarks, setEditRemarks] = useState('');

  const fetchProcedureData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/ip/procedures?admissionId=${admissionId}`);
      const json = await res.json();
      if (json.success) {
        setEntries(Array.isArray(json.data) ? json.data : []);
        const activeRates = (Array.isArray(json.rates) ? json.rates : []).filter((r: ProcedureRateItem) => r.isActive);
        setRates(activeRates);
        if (activeRates.length > 0 && !activeRates.some((r: ProcedureRateItem) => r.procedureName === procedureName)) {
          setProcedureName(activeRates[0].procedureName);
          setProcSearch(activeRates[0].procedureName);
          setBillingType(activeRates[0].billingType === 'HOURLY' ? 'HOURLY' : 'QTY');
        }
      }
    } catch (err) {
      console.error('Failed to load IP procedures:', err);
      toast.error('Failed to load procedure sheet');
    } finally {
      setLoading(false);
    }
  }, [admissionId, procedureName]);

  useEffect(() => {
    fetchProcedureData();
    fetch('/api/hospital/branding')
      .then((r) => r.json())
      .then((d) => {
        if (d?.success && d?.data?.hospitalName) {
          setHospitalName(String(d.data.hospitalName).toUpperCase());
        }
      })
      .catch(() => {});
  }, [fetchProcedureData]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (procBoxRef.current && !procBoxRef.current.contains(e.target as Node)) {
        setShowProcDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredRates = useMemo(() => {
    const q = procSearch.trim().toLowerCase();
    if (!q || q === procedureName.toLowerCase()) return rates;
    return rates.filter((r) => r.procedureName.toLowerCase().includes(q));
  }, [rates, procSearch, procedureName]);

  const matchedRateObj = useMemo(() => {
    return rates.find((r) => r.procedureName.trim().toLowerCase() === procedureName.trim().toLowerCase());
  }, [rates, procedureName]);

  const effectiveRate = useMemo(() => {
    if (customRate !== '' && !isNaN(Number(customRate))) return Number(customRate);
    return matchedRateObj ? Number(matchedRateObj.rate) : 0;
  }, [customRate, matchedRateObj]);

  const autoComputedHours = useMemo(() => {
    if (billingType !== 'HOURLY') return 0;
    if (manualHours && Number(manualHours) > 0) return Math.round(Number(manualHours) * 100) / 100;
    return computeHours(usageDate, startTime, endDate, endTime);
  }, [billingType, usageDate, startTime, endDate, endTime, manualHours]);

  const estimatedAmount = useMemo(() => {
    if (billingType === 'HOURLY') {
      return Math.round(autoComputedHours * effectiveRate * 100) / 100;
    }
    const q = Math.max(0, Number(quantity) || 0);
    return Math.round(q * effectiveRate * 100) / 100;
  }, [billingType, autoComputedHours, quantity, effectiveRate]);

  const totals = useMemo(() => {
    const totalAmount = Math.round(entries.reduce((s, e) => s + Number(e.totalAmount || 0), 0) * 100) / 100;
    const totalHours = Math.round(entries.reduce((s, e) => s + (e.billingType === 'HOURLY' ? Number(e.totalHours || 0) : 0), 0) * 100) / 100;
    const totalQty = Math.round(entries.reduce((s, e) => s + (e.billingType === 'QTY' ? Number(e.quantity || 0) : 0), 0) * 100) / 100;
    return { totalAmount, totalHours, totalQty };
  }, [entries]);

  const handleSelectProcedure = (r: ProcedureRateItem) => {
    setProcedureName(r.procedureName);
    setProcSearch(r.procedureName);
    setBillingType(r.billingType === 'HOURLY' ? 'HOURLY' : 'QTY');
    setCustomRate('');
    setShowProcDropdown(false);
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetName = (procSearch || procedureName).trim();
    if (!targetName) {
      toast.error('Please enter or select a procedure name');
      return;
    }
    if (billingType === 'HOURLY' && !startTime) {
      toast.error('Starting time is required for Hourly mode');
      return;
    }
    if (billingType === 'QTY' && (!quantity || Number(quantity) <= 0)) {
      toast.error('Quantity must be greater than 0');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/ip/procedures', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          admissionId,
          patientId: admission?.patientId || admission?.patient?.id || '',
          procedureName: targetName,
          billingType,
          usageDate,
          endDate: billingType === 'HOURLY' && endTime ? (endDate || usageDate) : null,
          startTime: billingType === 'HOURLY' ? startTime : null,
          endTime: billingType === 'HOURLY' ? (endTime || null) : null,
          quantity: billingType === 'QTY' ? Number(quantity) : 0,
          totalHours: billingType === 'HOURLY' && manualHours ? Number(manualHours) : undefined,
          unitRate: effectiveRate,
          staffSign: staffSign.trim(),
          remarks: remarks.trim(),
        }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success(`${targetName} logged & pushed to IP Billing!`);
        setEndTime('');
        setManualHours('');
        setQuantity('1');
        setRemarks('');
        fetchProcedureData();
      } else {
        toast.error(json.error || 'Failed to save procedure');
      }
    } catch (err) {
      console.error(err);
      toast.error('Error saving procedure log');
    } finally {
      setSaving(false);
    }
  };

  const handleStartEdit = (entry: ProcedureLogEntry) => {
    setEditingId(entry.id);
    setEditQty(entry.quantity ? String(entry.quantity) : '1');
    setEditEndDate(entry.endDate || entry.usageDate || todayStr);
    setEditEndTime(entry.endTime || '');
    setEditHours(entry.totalHours > 0 ? String(entry.totalHours) : '');
    setEditRemarks(entry.remarks || '');
  };

  const handleSaveEdit = async (entry: ProcedureLogEntry) => {
    try {
      const res = await fetch('/api/ip/procedures', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: entry.id,
          billingType: entry.billingType,
          quantity: entry.billingType === 'QTY' ? Number(editQty || 1) : 0,
          endDate: entry.billingType === 'HOURLY' ? (editEndDate || entry.usageDate) : null,
          endTime: entry.billingType === 'HOURLY' ? (editEndTime || null) : null,
          totalHours: entry.billingType === 'HOURLY' && editHours ? Number(editHours) : undefined,
          remarks: editRemarks,
        }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success('Procedure updated & IP Billing synced');
        setEditingId(null);
        fetchProcedureData();
      } else {
        toast.error(json.error || 'Failed to update procedure');
      }
    } catch (err) {
      console.error(err);
      toast.error('Error updating procedure');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this procedure log? It will also be removed from IP Billing.')) return;
    try {
      const res = await fetch(`/api/ip/procedures?id=${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.success) {
        toast.success('Procedure log removed');
        fetchProcedureData();
      } else {
        toast.error(json.error || 'Failed to delete entry');
      }
    } catch (err) {
      console.error(err);
      toast.error('Error deleting entry');
    }
  };

  const handlePrintSheet = () => {
    const patient = admission?.patient || {};
    const printWin = window.open('', '_blank', 'width=900,height=750');
    if (!printWin) {
      toast.error('Please allow pop-ups to print the sheet');
      return;
    }

    const rowsHtml = entries.map((e, i) => `
      <tr>
        <td style="text-align:center;">${i + 1}</td>
        <td style="font-weight:700;">${e.procedureName}</td>
        <td style="text-align:center;">${e.billingType}</td>
        <td>${e.usageDate}</td>
        <td>${e.billingType === 'HOURLY' ? `${formatTime12Hour(e.startTime)} – ${e.endTime ? formatTime12Hour(e.endTime) : 'Running'} (${e.totalHours.toFixed(2)} hrs)` : `Qty: ${e.quantity}`}</td>
        <td style="text-align:right;">₹${e.unitRate.toFixed(2)}</td>
        <td style="text-align:right;font-weight:700;">₹${e.totalAmount.toFixed(2)}</td>
        <td>${e.staffSign || '—'}</td>
        <td>${e.remarks || '—'}</td>
      </tr>
    `).join('');

    printWin.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>IP Procedure Usage Sheet</title>
          <style>
            @page { size: A4 portrait; margin: 10mm; }
            body { font-family: Arial, sans-serif; font-size: 11px; color: #111; }
            h2 { margin: 0 0 4px 0; font-size: 15px; text-transform: uppercase; }
            .meta { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; border: 1px solid #cbd5e1; padding: 8px; margin-bottom: 10px; background: #f8fafc; }
            table { width: 100%; border-collapse: collapse; }
            th, td { border: 1px solid #cbd5e1; padding: 5px 6px; text-align: left; }
            th { background: #0f4c4c; color: #fff; font-size: 10px; text-transform: uppercase; }
            .tot { background: #f1f5f9; font-weight: 700; }
          </style>
        </head>
        <body>
          <h2>${hospitalName} — IP PROCEDURE &amp; NURSING USAGE SHEET</h2>
          <div class="meta">
            <div><strong>Hospital No:</strong> ${patient.uhid || '—'}</div>
            <div><strong>Patient Name:</strong> ${patient.firstName || ''} ${patient.lastName || ''}</div>
            <div><strong>IP No:</strong> ${admission?.admissionNumber || admissionId}</div>
          </div>
          <table>
            <thead>
              <tr>
                <th>#</th><th>Procedure</th><th>Mode</th><th>Date</th><th>Qty / Time</th>
                <th style="text-align:right;">Rate (₹)</th><th style="text-align:right;">Amount (₹)</th>
                <th>Sign</th><th>Remarks</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml || '<tr><td colspan="9" style="text-align:center;">No procedures logged</td></tr>'}
              <tr class="tot">
                <td colspan="6" style="text-align:right;">GRAND TOTAL (PUSHED TO IP BILLING):</td>
                <td style="text-align:right;">₹${totals.totalAmount.toFixed(2)}</td>
                <td colspan="2"></td>
              </tr>
            </tbody>
          </table>
          <script>window.onload = () => { window.print(); };</script>
        </body>
      </html>
    `);
    printWin.document.close();
  };

  const patient = admission?.patient || {};

  return (
    <div className="space-y-4">
      {/* Top Banner */}
      <div className="bg-[#0d4f4f] text-white rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-white/10 rounded-lg">
            <Stethoscope size={18} />
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-wide uppercase">
              PROCEDURE &amp; NURSING USAGE SHEET (QTY / HOURLY IP BILLING)
            </h3>
            <p className="text-[11px] text-teal-100/80">
              Log procedures by Fixed Qty (1 × Rate) or Hourly (Start Time – End Time) — automatically pushed to IP Billing
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="bg-[#093838] border border-teal-500/30 rounded px-3 py-1.5 text-right">
            <div className="text-[9px] uppercase tracking-wider text-teal-200 font-bold">Total IP Procedure Charge</div>
            <div className="text-xs font-mono font-bold text-white">
              {entries.length} Logs · {formatCurrency(totals.totalAmount)}
            </div>
          </div>
          <button
            type="button"
            onClick={fetchProcedureData}
            className="p-2 bg-white/10 hover:bg-white/20 rounded text-white cursor-pointer"
            title="Refresh"
          >
            <RefreshCw size={14} />
          </button>
          <button
            type="button"
            onClick={() => setShowPreview(true)}
            className="px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-900 text-xs font-bold rounded flex items-center gap-1.5 cursor-pointer"
          >
            <Eye size={14} />
            <span>Preview Sheet</span>
          </button>
          <button
            type="button"
            onClick={handlePrintSheet}
            className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-900 text-xs font-bold rounded flex items-center gap-1.5 cursor-pointer"
          >
            <Printer size={14} />
            <span>Print Sheet</span>
          </button>
        </div>
      </div>

      {/* Patient Meta Strip */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 grid grid-cols-2 sm:grid-cols-6 gap-3 text-xs">
        <div>
          <span className="block text-[10px] text-slate-500 font-semibold">Hospital No.</span>
          <span className="font-mono font-bold text-slate-900">{patient.uhid || '—'}</span>
        </div>
        <div>
          <span className="block text-[10px] text-slate-500 font-semibold">Patient Name</span>
          <span className="font-bold text-slate-900">{patient.firstName || ''} {patient.lastName || ''}</span>
        </div>
        <div>
          <span className="block text-[10px] text-slate-500 font-semibold">Age / Sex</span>
          <span className="font-semibold text-slate-800">{patient.age || '—'} Yrs / {patient.gender || '—'}</span>
        </div>
        <div>
          <span className="block text-[10px] text-slate-500 font-semibold">D.O.A</span>
          <span className="font-mono font-semibold text-slate-800">
            {admission?.admissionDate ? new Date(admission.admissionDate).toLocaleDateString('en-GB') : '—'}
          </span>
        </div>
        <div>
          <span className="block text-[10px] text-slate-500 font-semibold">IP No.</span>
          <span className="font-mono font-bold text-teal-800">{admission?.admissionNumber || admissionId}</span>
        </div>
        <div>
          <span className="block text-[10px] text-slate-500 font-semibold">Room / Bed No.</span>
          <span className="font-semibold text-slate-800">{admission?.bed?.room?.roomNumber || '—'} / {admission?.bed?.bedNumber || '—'}</span>
        </div>
      </div>

      {/* Entry Form */}
      <form onSubmit={handleAddEntry} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3 shadow-2xs">
        {/* Top Row: Procedure Search + Billing Mode Toggle (Qty vs Hourly) */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          {/* Procedure Dropdown / Search */}
          <div className="md:col-span-5 relative" ref={procBoxRef}>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Procedure Name</label>
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={procSearch}
                onFocus={() => setShowProcDropdown(true)}
                onChange={(e) => {
                  setProcSearch(e.target.value);
                  setProcedureName(e.target.value);
                  setShowProcDropdown(true);
                }}
                placeholder="Search or type procedure..."
                className="w-full pl-8 pr-12 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900 focus:outline-none focus:border-teal-600"
              />
              {procSearch && (
                <button
                  type="button"
                  onClick={() => { setProcSearch(''); setProcedureName(''); setShowProcDropdown(true); }}
                  className="absolute right-7 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={12} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowProcDropdown(!showProcDropdown)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <ChevronDown size={13} />
              </button>
            </div>

            {showProcDropdown && (
              <div className="absolute z-30 mt-1 w-full max-h-56 overflow-y-auto bg-white border border-slate-300 rounded-md shadow-lg divide-y divide-slate-100">
                {filteredRates.length === 0 ? (
                  <div className="px-3 py-2 text-xs text-slate-500">
                    Custom procedure: <strong>{procSearch}</strong>
                  </div>
                ) : (
                  filteredRates.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => handleSelectProcedure(r)}
                      className="w-full px-3 py-2 text-left text-xs hover:bg-teal-50 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="font-bold text-slate-900">{r.procedureName}</span>
                      <span className="text-[11px] font-mono text-teal-700 font-bold shrink-0">
                        ₹{r.rate} / {r.billingType === 'HOURLY' ? 'hr' : 'qty'}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Two-Option Billing Mode Toggle: Qty (Fixed) vs Hourly (Start-End) */}
          <div className="md:col-span-4">
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Calculation Mode (Two Options)</label>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded border border-slate-200">
              <button
                type="button"
                onClick={() => setBillingType('QTY')}
                className={`py-1 px-2.5 rounded text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  billingType === 'QTY'
                    ? 'bg-teal-700 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                <Hash size={12} />
                <span>Qty (Fixed)</span>
              </button>
              <button
                type="button"
                onClick={() => setBillingType('HOURLY')}
                className={`py-1 px-2.5 rounded text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  billingType === 'HOURLY'
                    ? 'bg-teal-700 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                <Clock size={12} />
                <span>Hourly (Start-End)</span>
              </button>
            </div>
          </div>

          {/* Unit Rate Override */}
          <div className="md:col-span-3">
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              {billingType === 'HOURLY' ? 'Rate / Hour (₹)' : 'Rate / Qty (₹)'}
            </label>
            <input
              type="number"
              min="0"
              step="1"
              value={customRate !== '' ? customRate : String(effectiveRate)}
              onChange={(e) => setCustomRate(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-mono font-bold text-teal-900 focus:outline-none focus:border-teal-600"
            />
          </div>
        </div>

        {/* Mode-Specific Inputs */}
        {billingType === 'QTY' ? (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Procedure Date</label>
              <input
                type="date"
                value={usageDate}
                onChange={(e) => setUsageDate(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-mono text-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Quantity (Qty)</label>
              <input
                type="number"
                min="1"
                step="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-teal-50/50 border border-teal-300 rounded text-xs font-mono font-bold text-teal-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Calculation Preview</label>
              <div className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded text-xs font-mono font-bold text-slate-800">
                {Number(quantity || 0)} × ₹{effectiveRate} = <span className="text-teal-700">₹{estimatedAmount.toFixed(2)}</span>
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Sign (Nurse / Doctor)</label>
              <input
                type="text"
                value={staffSign}
                onChange={(e) => setStaffSign(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Start Date</label>
              <input
                type="date"
                value={usageDate}
                onChange={(e) => setUsageDate(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-mono text-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Starting Time</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-mono text-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-mono text-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Ending Time</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-mono text-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Total Hours</label>
              <input
                type="number"
                step="0.25"
                min="0"
                placeholder={autoComputedHours > 0 ? autoComputedHours.toFixed(2) : 'Auto'}
                value={manualHours}
                onChange={(e) => setManualHours(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-teal-50/50 border border-teal-300 rounded text-xs font-mono font-bold text-teal-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Sign (Nurse)</label>
              <input
                type="text"
                value={staffSign}
                onChange={(e) => setStaffSign(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
              />
            </div>
          </div>
        )}

        {/* Remarks & Submit */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <input
            type="text"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Remarks (optional, e.g. Budecort Nebulization / Dressing done sterilely...)"
            className="flex-1 min-w-[240px] px-3 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
          />
          <div className="px-3 py-1.5 bg-slate-100 border border-slate-200 rounded text-xs font-mono text-slate-700">
            Rate: <strong>₹{effectiveRate}/{billingType === 'HOURLY' ? 'hr' : 'qty'}</strong> · Est. Bill:{' '}
            <strong className="text-teal-800">₹{estimatedAmount.toFixed(2)}</strong>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-1.5 bg-[#0d4f4f] hover:bg-[#093b3b] text-white text-xs font-bold rounded flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {saving ? <Loader2 size={13} className="animate-spin" /> : <Plus size={14} />}
            <span>Log Procedure &amp; Push To IP Billing</span>
          </button>
        </div>
      </form>

      {/* Logged Procedures Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-100 text-[11px] font-bold text-slate-700 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3">Procedure</th>
                <th className="py-2.5 px-3 text-center">Mode</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Qty / Time Duration</th>
                <th className="py-2.5 px-3 text-right">Rate</th>
                <th className="py-2.5 px-3 text-right">Amount (₹)</th>
                <th className="py-2.5 px-3">Sign</th>
                <th className="py-2.5 px-3">Remarks</th>
                <th className="py-2.5 px-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">Loading procedure sheet...</td>
                </tr>
              ) : entries.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400 italic">
                    No procedures logged yet for this admission.
                  </td>
                </tr>
              ) : (
                entries.map((entry) => {
                  const isEditing = editingId === entry.id;
                  return (
                    <tr key={entry.id} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-bold text-slate-900">{entry.procedureName}</td>
                      <td className="py-2 px-3 text-center">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                          entry.billingType === 'HOURLY'
                            ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                            : 'bg-teal-50 text-teal-700 border-teal-200'
                        }`}>
                          {entry.billingType}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-700">{entry.usageDate}</td>
                      <td className="py-2 px-3">
                        {isEditing ? (
                          entry.billingType === 'QTY' ? (
                            <input
                              type="number"
                              min="1"
                              value={editQty}
                              onChange={(e) => setEditQty(e.target.value)}
                              className="w-20 px-2 py-0.5 border border-teal-400 rounded text-xs font-mono font-bold"
                            />
                          ) : (
                            <div className="flex items-center gap-1 flex-wrap">
                              <input
                                type="date"
                                value={editEndDate}
                                onChange={(e) => setEditEndDate(e.target.value)}
                                className="px-1.5 py-0.5 border border-slate-300 rounded text-[11px] font-mono"
                              />
                              <input
                                type="time"
                                value={editEndTime}
                                onChange={(e) => setEditEndTime(e.target.value)}
                                className="px-1.5 py-0.5 border border-slate-300 rounded text-[11px] font-mono"
                              />
                              <input
                                type="number"
                                step="0.25"
                                placeholder="Hrs"
                                value={editHours}
                                onChange={(e) => setEditHours(e.target.value)}
                                className="w-16 px-1.5 py-0.5 border border-teal-400 rounded text-[11px] font-mono"
                              />
                            </div>
                          )
                        ) : entry.billingType === 'HOURLY' ? (
                          <div className="font-mono text-slate-800">
                            {formatTime12Hour(entry.startTime)} →{' '}
                            {entry.endTime ? (
                              <span>{formatTime12Hour(entry.endTime)} (<strong>{entry.totalHours.toFixed(2)} hrs</strong>)</span>
                            ) : (
                              <span className="px-1.5 py-0.5 bg-amber-100 text-amber-800 rounded text-[10px] font-sans font-bold">
                                Running
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="font-mono font-bold text-slate-800">Qty: {entry.quantity}</span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-slate-700">
                        ₹{entry.unitRate}/{entry.billingType === 'HOURLY' ? 'hr' : 'qty'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-teal-800">
                        ₹{entry.totalAmount.toFixed(2)}
                      </td>
                      <td className="py-2 px-3 text-slate-700">{entry.staffSign || '—'}</td>
                      <td className="py-2 px-3 text-slate-600">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editRemarks}
                            onChange={(e) => setEditRemarks(e.target.value)}
                            className="w-full px-2 py-0.5 border border-slate-300 rounded text-xs"
                          />
                        ) : (
                          entry.remarks || '—'
                        )}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          {isEditing ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleSaveEdit(entry)}
                                className="p-1 text-emerald-600 hover:bg-emerald-50 rounded cursor-pointer"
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
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => handleStartEdit(entry)}
                                className="p-1 text-teal-700 hover:bg-teal-50 rounded cursor-pointer"
                                title="Edit / Complete"
                              >
                                <Edit2 size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(entry.id)}
                                className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                                title="Delete"
                              >
                                <Trash2 size={13} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot className="bg-slate-50 border-t-2 border-slate-300 font-bold text-xs">
              <tr>
                <td colSpan={5} className="py-2.5 px-3 text-right uppercase tracking-wide text-slate-700">
                  GRAND TOTAL (PUSHED TO IP BILLING):
                </td>
                <td className="py-2.5 px-3 text-right font-mono text-teal-900 text-sm">
                  {formatCurrency(totals.totalAmount)}
                </td>
                <td colSpan={3} className="py-2.5 px-3 text-[11px] text-slate-500 font-normal">
                  {totals.totalQty > 0 ? `${totals.totalQty} Qty` : ''}{totals.totalQty > 0 && totals.totalHours > 0 ? ' · ' : ''}{totals.totalHours > 0 ? `${totals.totalHours.toFixed(2)} hrs` : ''}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Preview Modal */}
      {showPreview && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-3 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
              <span className="font-bold text-sm text-slate-900">Procedure Sheet Preview — {patient.firstName} {patient.lastName}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrintSheet}
                  className="px-3 py-1.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer size={13} /> Print
                </button>
                <button
                  type="button"
                  onClick={() => setShowPreview(false)}
                  className="p-1.5 text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="text-center border-b border-slate-300 pb-2">
                <h2 className="text-base font-bold uppercase text-slate-900">{hospitalName}</h2>
                <p className="text-xs font-semibold text-slate-600">IP PROCEDURE &amp; NURSING USAGE SHEET</p>
              </div>
              <table className="w-full border-collapse border border-slate-300 text-xs">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-300 p-2">#</th>
                    <th className="border border-slate-300 p-2 text-left">Procedure</th>
                    <th className="border border-slate-300 p-2">Mode</th>
                    <th className="border border-slate-300 p-2">Date</th>
                    <th className="border border-slate-300 p-2">Qty / Time</th>
                    <th className="border border-slate-300 p-2 text-right">Rate</th>
                    <th className="border border-slate-300 p-2 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((e, i) => (
                    <tr key={e.id}>
                      <td className="border border-slate-300 p-2 text-center">{i + 1}</td>
                      <td className="border border-slate-300 p-2 font-bold">{e.procedureName}</td>
                      <td className="border border-slate-300 p-2 text-center">{e.billingType}</td>
                      <td className="border border-slate-300 p-2 text-center font-mono">{e.usageDate}</td>
                      <td className="border border-slate-300 p-2 text-center font-mono">
                        {e.billingType === 'HOURLY' ? `${formatTime12Hour(e.startTime)} - ${e.endTime ? formatTime12Hour(e.endTime) : 'Running'} (${e.totalHours.toFixed(2)}h)` : `Qty: ${e.quantity}`}
                      </td>
                      <td className="border border-slate-300 p-2 text-right font-mono">₹{e.unitRate.toFixed(2)}</td>
                      <td className="border border-slate-300 p-2 text-right font-mono font-bold">₹{e.totalAmount.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
