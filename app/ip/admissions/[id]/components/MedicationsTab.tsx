'use client';

import { useState, useEffect } from 'react';
import { Plus, Pill, Clock, CheckCircle, X, Trash2, Package, Calendar, User, DollarSign, AlertCircle, ArrowUpDown } from 'lucide-react';
import { toast } from 'sonner';
import { hmsStore } from '@/lib/services/store.service';
import IPMedicineAutocomplete, { MedicineOption } from './IPMedicineAutocomplete';

function extractDosage(itemName: string, genericName?: string): string {
  const combined = `${itemName} ${genericName || ''}`;
  const match = combined.match(/(\d+(?:\.\d+)?\s*(?:mg|ml|mcg|g|iu|%|gm))/i);
  if (match) {
    return match[1].replace(/\s+/, '');
  }
  const numMatch = combined.match(/\b(\d{2,4})\b/);
  if (numMatch && numMatch[1]) {
    return `${numMatch[1]}mg`;
  }
  return '1 Tab';
}

function extractRoute(itemName: string, genericName?: string): string {
  const text = `${itemName} ${genericName || ''}`.toLowerCase();
  if (text.includes('inj') || text.includes('iv') || text.includes('infusion')) return 'IV';
  if (text.includes('im ') || text.includes('intramuscular')) return 'IM';
  if (text.includes('drop') || text.includes('oint') || text.includes('gel') || text.includes('cream')) return 'TOPICAL';
  if (text.includes('syp') || text.includes('syrup') || text.includes('susp')) return 'ORAL';
  return 'ORAL';
}

function extractFrequency(itemName: string, genericName?: string): string {
  const text = `${itemName} ${genericName || ''}`.toLowerCase();
  if (text.includes('atorva') || text.includes('rosuva') || text.includes('pantop') || text.includes('pan 40') || text.includes('omeprazole') || text.includes('rabeprazole')) {
    return '1-0-0';
  }
  return '1-0-1';
}

function extractDuration(itemName: string): string {
  if (itemName.toLowerCase().includes('azee') || itemName.toLowerCase().includes('azithro')) {
    return '3';
  }
  return '5';
}

export function computeTotalUnits(frequency: string, duration: string | number): number {
  let doses = 1;
  if (frequency) {
    const f = frequency.toLowerCase().trim();
    if (['od', 'hs', 'once', 'sos'].includes(f)) doses = 1;
    else if (['bd', 'bid', 'twice'].includes(f)) doses = 2;
    else if (['tds', 'tid', 'thrice'].includes(f)) doses = 3;
    else if (['qid'].includes(f)) doses = 4;
    else if (f.includes('-')) {
      const parts = f.split('-').map(p => parseInt(p.trim(), 10) || 0);
      const sum = parts.reduce((a, b) => a + b, 0);
      doses = sum > 0 ? sum : 1;
    } else if (!isNaN(Number(f))) {
      doses = Math.max(1, parseInt(f, 10));
    }
  }
  const days = parseInt(String(duration).replace(/\D+/g, ''), 10) || 1;
  return doses * days;
}

export default function MedicationsTab({ admissionId }: { admissionId: string }) {
  const [medications, setMedications] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedStock, setSelectedStock] = useState<{ stock: number; unitName: string } | null>(null);
  const [unitPrice, setUnitPrice] = useState<number>(0);
  const [newMed, setNewMed] = useState({
    itemId: null as string | number | null,
    medicineName: '',
    dosage: '',
    route: 'ORAL',
    frequency: '1-0-1',
    duration: '5',
    startDate: new Date().toISOString().split('T')[0],
    endDate: '',
    prescribedBy: '',
    notes: '',
    cost: ''
  });

  useEffect(() => {
    const cacheKey = `meds_${admissionId}`;
    const cached = hmsStore.get<any[]>(cacheKey);
    if (cached) {
      setMedications(cached);
    }
    fetchMeds();

    // Auto-fetch admission doctor
    const fetchAdmissionDoctor = async () => {
      try {
        const res = await fetch(`/api/ip/admissions/${admissionId}`);
        if (res.ok) {
          const adm = await res.json();
          if (adm.doctor) {
            const drName = `Dr. ${adm.doctor.firstName} ${adm.doctor.lastName}`.trim();
            setNewMed((prev) => ({
              ...prev,
              prescribedBy: prev.prescribedBy || drName,
            }));
          }
        }
      } catch (err) {
        console.error('Error fetching admission doctor:', err);
      }
    };
    fetchAdmissionDoctor();
  }, [admissionId]);

  const fetchMeds = async () => {
    try {
      const res = await fetch(`/api/ip/admissions/${admissionId}/medications`);
      if (!res.ok) {
        const errorData = await res.json();
        console.error('SERVER ERROR DETAILS:', errorData);
        throw new Error(`Failed to fetch medications: ${errorData.error || res.statusText}`);
      }
      const data = await res.json();
      const medsArray = Array.isArray(data) ? data : [];
      setMedications(medsArray);
      hmsStore.set(`meds_${admissionId}`, medsArray, 60000); // 1m TTL
    } catch (error) {
      console.error(error);
      setMedications([]);
    }
  };

  const handleMedicineSelect = (med: MedicineOption) => {
    setSelectedStock({
      stock: Number(med.currentStock),
      unitName: med.unitName || 'Nos',
    });

    const dosage = extractDosage(med.itemName, med.genericName);
    const route = extractRoute(med.itemName, med.genericName);
    const frequency = extractFrequency(med.itemName, med.genericName);
    const duration = extractDuration(med.itemName);
    
    // Prefer saleRate, fall back to mrp
    const rate = Number(med.saleRate ?? med.mrp ?? 0);
    setUnitPrice(rate);

    const totalUnits = computeTotalUnits(frequency, duration);
    const calculatedFee = rate > 0 ? String(Math.round(rate * totalUnits * 100) / 100) : '';

    setNewMed((prev) => ({
      ...prev,
      itemId: med.id,
      medicineName: med.itemName,
      dosage: dosage,
      route: route,
      frequency: frequency,
      duration: duration,
      cost: calculatedFee || prev.cost,
    }));
  };

  const handleFrequencyChange = (newFreq: string) => {
    const totalUnits = computeTotalUnits(newFreq, newMed.duration);
    setNewMed(prev => ({
      ...prev,
      frequency: newFreq,
      cost: unitPrice > 0 ? String(Math.round(unitPrice * totalUnits * 100) / 100) : prev.cost,
    }));
  };

  const handleDurationChange = (newDur: string) => {
    const totalUnits = computeTotalUnits(newMed.frequency, newDur);
    setNewMed(prev => ({
      ...prev,
      duration: newDur,
      cost: unitPrice > 0 ? String(Math.round(unitPrice * totalUnits * 100) / 100) : prev.cost,
    }));
  };

  const handleClearMedication = () => {
    setNewMed(prev => ({
      ...prev,
      itemId: null,
      medicineName: '',
      dosage: '',
      route: 'ORAL',
      frequency: '1-0-1',
      duration: '5',
      cost: '',
    }));
    setSelectedStock(null);
    setUnitPrice(0);
  };

  const calculateDeductUnits = () => {
    return computeTotalUnits(newMed.frequency, newMed.duration);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newMed.medicineName) return toast.error('Medicine name is required');

    setLoading(true);
    try {
      const res = await fetch(`/api/ip/admissions/${admissionId}/medications`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newMed)
      });

      if (!res.ok) throw new Error('Failed to add medication');
      const data = await res.json();

      setNewMed(prev => ({
        ...prev,
        itemId: null,
        medicineName: '',
        dosage: '',
        route: 'ORAL',
        frequency: '1-0-1',
        duration: '5',
        startDate: new Date().toISOString().split('T')[0],
        endDate: '',
        notes: '',
        cost: ''
      }));
      setSelectedStock(null);
      setUnitPrice(0);
      fetchMeds();
      
      if (data.stockDeducted) {
        toast.success(`Medication added to chart (${data.stockDeducted} units deducted from pharmacy)`);
      } else {
        toast.success('Medication added to chart');
      }
    } catch (error) {
      console.error(error);
      toast.error('Failed to add medication');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteMedication = async (medId: string) => {
    if (!confirm('Are you sure you want to remove this medication from the chart? The deducted pharmacy stock will be restored.')) return;
    try {
      const res = await fetch(`/api/ip/admissions/${admissionId}/medications?medId=${medId}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        toast.success('Medication removed and pharmacy stock restored');
        fetchMeds();
      } else {
        toast.error('Failed to remove medication');
      }
    } catch (error) {
      console.error(error);
      toast.error('Error removing medication');
    }
  };

  const handleAdminister = async (medId: string) => {
    try {
      const res = await fetch(`/api/ip/admissions/${admissionId}/medications/${medId}/administer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ administeredBy: 'Nurse', status: 'GIVEN' })
      });
      if (res.ok) {
        toast.success('Medication administered');
        fetchMeds();
      } else {
        toast.error('Failed to record administration');
      }
    } catch (error) {
      console.error(error);
      toast.error('Error recording administration');
    }
  };

  const getMedicationStatus = (med: any) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const startDate = med.startDate ? new Date(med.startDate) : null;
    if (startDate) startDate.setHours(0,0,0,0);
    
    const durationDays = parseInt(med.duration);
    let endDate = med.endDate ? new Date(med.endDate) : null;
    
    if (!endDate && startDate && !isNaN(durationDays)) {
        endDate = new Date(startDate);
        endDate.setDate(startDate.getDate() + durationDays - 1);
        endDate.setHours(23, 59, 59, 999);
    }

    if (endDate && today > endDate) {
      return { status: 'completed', label: 'Course Completed', color: 'text-gray-500', dayInfo: `Finished` };
    }
    
    if (startDate && today < startDate) {
      return { status: 'scheduled', label: 'Scheduled', color: 'text-blue-600', dayInfo: `Starts ${med.startDate?.split('T')[0] || med.startDate}` };
    }

    let dayInfo = '';
    if (startDate && !isNaN(durationDays)) {
        const diffTime = Math.abs(today.getTime() - startDate.getTime());
        const currentDay = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
        dayInfo = `Day ${currentDay} of ${durationDays}`;
        
        if (currentDay > durationDays) {
             return { status: 'completed', label: 'Course Completed', color: 'text-gray-500', dayInfo: `Finished` };
        }
    }

    return { status: 'active', label: 'Active', color: 'text-green-600', dayInfo };
  };

  const getMaxDosesPerDay = (freq: string): number => {
    if (!freq) return 1;
    const f = freq.toLowerCase().trim();
    if (['od', 'hs', 'once'].includes(f)) return 1;
    if (['bd', 'bid', 'twice'].includes(f)) return 2;
    if (['tds', 'tid', 'thrice'].includes(f)) return 3;
    if (['qid'].includes(f)) return 4;
    if (['sos', 'prn'].includes(f)) return 99; // as needed

    if (!isNaN(Number(f))) return Math.max(1, parseInt(f));

    if (f.includes('-')) {
      const sum = f.split('-').reduce((acc, val) => acc + (parseInt(val) || 0), 0);
      return Math.max(1, sum);
    }

    return 1;
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSubmit();
    }
  };

  const deductUnits = calculateDeductUnits();

  return (
    <div className="space-y-6">
      {/* ── Enhanced User-Friendly Quick Entry Form ── */}
      <div className="bg-slate-50 border border-slate-300 p-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 border-b border-slate-200 pb-2">
          <div className="flex items-center gap-2">
            <span className="p-1 bg-blue-100 text-blue-700 rounded-none border border-blue-200">
              <Pill size={14} />
            </span>
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Prescribe Medication to Chart
            </span>
          </div>

          {newMed.medicineName && selectedStock && (
            <div className="flex items-center gap-2 text-xs">
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 font-bold border ${
                selectedStock.stock >= deductUnits 
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-300' 
                  : 'bg-amber-50 text-amber-800 border-amber-300'
              }`}>
                <Package size={12} /> Stock: {selectedStock.stock} {selectedStock.unitName}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 font-bold">
                ⚡ Auto-Deducting: {deductUnits} units
              </span>
            </div>
          )}
        </div>

        {/* Inputs Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
          {/* 1. Medicine Name (col-span-4) */}
          <div className="md:col-span-4">
            <div className="flex items-center justify-between mb-1">
              <label className="block text-[11px] font-bold text-slate-700 uppercase">
                Medicine (Pharmacy Master) <span className="text-rose-500">*</span>
              </label>
              {newMed.medicineName && (
                <button
                  type="button"
                  onClick={handleClearMedication}
                  className="text-[10px] text-rose-600 hover:text-rose-800 font-bold hover:underline flex items-center gap-0.5 cursor-pointer"
                  title="Remove selected medication"
                >
                  <X size={11} /> Clear
                </button>
              )}
            </div>
            <IPMedicineAutocomplete
              value={newMed.medicineName}
              onChange={(val) => {
                setNewMed({ ...newMed, medicineName: val });
                if (!val) {
                  handleClearMedication();
                }
              }}
              onClear={handleClearMedication}
              onSelect={handleMedicineSelect}
              onKeyDown={handleKeyDown}
              selectedStock={selectedStock}
              hideInlineStockBadge={true}
              placeholder="Search pharmacy medicine..."
            />
          </div>

          {/* 2. Dosage (col-span-2) */}
          <div className="md:col-span-2">
            <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
              Dosage
            </label>
            <input
              placeholder="e.g. 10mg / 1 Tab"
              className="w-full px-3 py-2 border border-slate-300 rounded-none focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-xs font-medium"
              value={newMed.dosage}
              onChange={(e) => setNewMed({ ...newMed, dosage: e.target.value })}
              onKeyDown={handleKeyDown}
            />
            <div className="flex flex-wrap gap-1 mt-1">
              {['1 Tab', '10mg', '500mg', '650mg'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setNewMed({ ...newMed, dosage: d })}
                  className={`text-[10px] px-1.5 py-0.2 border rounded-none transition-colors ${
                    newMed.dosage === d 
                      ? 'bg-blue-600 text-white border-blue-600 font-bold' 
                      : 'bg-white border-slate-200 hover:border-blue-400 text-slate-600'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Route (col-span-1) */}
          <div className="md:col-span-1">
            <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
              Route
            </label>
            <select
              className="w-full px-2 py-2 border border-slate-300 rounded-none focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-xs font-bold"
              value={newMed.route}
              onChange={(e) => setNewMed({ ...newMed, route: e.target.value })}
            >
              <option value="ORAL">ORAL</option>
              <option value="IV">IV</option>
              <option value="IM">IM</option>
              <option value="SC">SC</option>
              <option value="TOPICAL">TOPICAL</option>
            </select>
          </div>

          {/* 4. Frequency (col-span-2) */}
          <div className="md:col-span-2">
            <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
              Frequency
            </label>
            <input
              placeholder="e.g. 1-0-1"
              className="w-full px-3 py-2 border border-slate-300 rounded-none focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-xs font-medium"
              value={newMed.frequency}
              onChange={(e) => handleFrequencyChange(e.target.value)}
              onKeyDown={handleKeyDown}
            />
            <div className="flex flex-wrap gap-1 mt-1">
              {[
                { label: '1-0-1', hint: 'BD' },
                { label: '1-0-0', hint: 'OD' },
                { label: '1-1-1', hint: 'TDS' },
                { label: '0-0-1', hint: 'HS' },
                { label: 'SOS', hint: 'SOS' },
              ].map((f) => (
                <button
                  key={f.label}
                  type="button"
                  onClick={() => handleFrequencyChange(f.label)}
                  className={`text-[10px] px-1.5 py-0.2 border rounded-none transition-colors ${
                    newMed.frequency === f.label
                      ? 'bg-blue-600 text-white border-blue-600 font-bold'
                      : 'bg-white border-slate-200 hover:border-blue-400 text-slate-600'
                  }`}
                  title={`${f.label} (${f.hint})`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* 5. Duration (col-span-1) */}
          <div className="md:col-span-1">
            <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1 text-center">
              Days
            </label>
            <input
              placeholder="Days"
              className="w-full px-2 py-2 border border-slate-300 rounded-none focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-xs font-medium text-center"
              value={newMed.duration}
              onChange={(e) => handleDurationChange(e.target.value)}
              onKeyDown={handleKeyDown}
            />
            <div className="flex flex-wrap gap-1 mt-1 justify-center">
              {['3', '5', '7', '10'].map((day) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => handleDurationChange(day)}
                  className={`text-[10px] px-1 py-0.2 border rounded-none transition-colors ${
                    newMed.duration === day
                      ? 'bg-blue-600 text-white border-blue-600 font-bold'
                      : 'bg-white border-slate-200 hover:border-blue-400 text-slate-600'
                  }`}
                >
                  {day}d
                </button>
              ))}
            </div>
          </div>

          {/* 6. Action Button (col-span-2) */}
          <div className="md:col-span-2 flex flex-col justify-end">
            <label className="block text-[11px] font-bold text-transparent mb-1 select-none">
              Action
            </label>
            <button
              onClick={() => handleSubmit()}
              disabled={loading}
              className="w-full py-2 px-3 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-bold text-xs rounded-none transition shadow-2xs flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
              title="Add to chart (or press Enter)"
            >
              <Plus size={15} />
              <span>{loading ? 'Adding...' : 'Add to Chart'}</span>
            </button>
          </div>
        </div>

        {/* Secondary Row: Start Date, Doctor, Fee, Notes */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 mt-3 pt-3 border-t border-slate-200/80 items-center text-xs">
          <div className="md:col-span-3">
            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
              Start Date
            </label>
            <input
              type="date"
              className="w-full px-3 py-1.5 border border-slate-300 rounded-none focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-xs"
              value={newMed.startDate}
              onChange={(e) => setNewMed({ ...newMed, startDate: e.target.value })}
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
              Prescribed By (Doctor)
            </label>
            <input
              placeholder="Doctor Name"
              className="w-full px-3 py-1.5 border border-slate-300 rounded-none focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-xs font-medium"
              value={newMed.prescribedBy}
              onChange={(e) => setNewMed({ ...newMed, prescribedBy: e.target.value })}
              onKeyDown={handleKeyDown}
            />
          </div>

          <div className="md:col-span-2">
            <div className="flex items-center justify-between mb-1">
              <label className="block text-[10px] font-bold text-slate-600 uppercase">
                Fee / Total (₹)
              </label>
              {unitPrice > 0 && (
                <span className="text-[10px] text-blue-700 font-semibold" title="Sale Rate per Unit">
                  @ ₹{unitPrice}/unit
                </span>
              )}
            </div>
            <div className="relative">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-bold pointer-events-none">₹</span>
              <input
                placeholder="0.00"
                type="number"
                step="any"
                className="w-full pl-6 pr-2 py-1.5 border border-slate-300 rounded-none focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-xs font-bold text-slate-800"
                value={newMed.cost}
                onChange={(e) => setNewMed({ ...newMed, cost: e.target.value })}
                onKeyDown={handleKeyDown}
              />
            </div>
            {unitPrice > 0 ? (
              <div className="text-[10px] text-slate-600 mt-1 font-medium leading-tight">
                ₹{unitPrice} × {deductUnits} units = <strong className="text-blue-700 font-bold">₹{Math.round(unitPrice * deductUnits * 100) / 100}</strong>
              </div>
            ) : (
              <div className="text-[10px] text-slate-400 mt-1 italic">
                Calculated on sale value
              </div>
            )}
          </div>

          <div className="md:col-span-3">
            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
              Notes (Optional)
            </label>
            <input
              placeholder="e.g. After food"
              className="w-full px-3 py-1.5 border border-slate-300 rounded-none focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-xs"
              value={newMed.notes}
              onChange={(e) => setNewMed({ ...newMed, notes: e.target.value })}
              onKeyDown={handleKeyDown}
            />
          </div>
        </div>
      </div>

      {/* ── Active Medication & Administration Chart Table ── */}
      <div className="bg-white rounded-none border border-slate-300 shadow-2xs overflow-hidden">
        <div className="p-3 bg-slate-100/70 border-b border-slate-300 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Active Medication Administration Chart</h3>
            <p className="text-[11px] text-slate-500">Track doses administered today for this patient</p>
          </div>
          <span className="text-xs font-bold px-2 py-0.5 bg-white border border-slate-200 text-slate-600">
            {medications.length} {medications.length === 1 ? 'Medication' : 'Medications'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse divide-x divide-slate-200 text-xs">
            <thead className="bg-[#f8fafc] border-b border-slate-300 text-[#b45309] font-bold text-[11px] uppercase tracking-wider select-none sticky top-0 z-10 shadow-2xs">
              <tr className="divide-x divide-slate-200">
                <th className="px-3.5 py-2.5 whitespace-nowrap">
                  <div className="flex items-center gap-1">
                    <span>Medicine</span>
                    <ArrowUpDown size={8} className="opacity-40" />
                  </div>
                </th>
                <th className="px-3 py-2.5 w-24 text-center whitespace-nowrap">Dosage</th>
                <th className="px-3 py-2.5 w-20 text-center whitespace-nowrap">Route</th>
                <th className="px-3 py-2.5 w-24 text-center whitespace-nowrap">Freq</th>
                <th className="px-3 py-2.5 w-24 text-center whitespace-nowrap">Duration</th>
                <th className="px-3.5 py-2.5 w-40 whitespace-nowrap">Doctor</th>
                <th className="px-3 py-2.5 w-20 text-center whitespace-nowrap">Fee (₹)</th>
                <th className="px-3 py-2.5 w-32 text-center whitespace-nowrap">Status</th>
                <th className="px-3.5 py-2.5 w-48 whitespace-nowrap">Today's Record</th>
                <th className="px-3.5 py-2.5 w-36 text-center whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white text-xs">
              {medications.map((med: any, idx: number) => {
                const medStatus = getMedicationStatus(med);
                
                const todayStart = new Date();
                todayStart.setHours(0, 0, 0, 0);
                const todayEnd = new Date();
                todayEnd.setHours(23, 59, 59, 999);

                const administrationsToday = (med.administrations || []).filter((admin: any) => {
                  const adminDate = new Date(admin.administeredAt);
                  return adminDate >= todayStart && adminDate <= todayEnd;
                });
                
                const dosesGivenToday = administrationsToday.length;
                const maxDoses = getMaxDosesPerDay(med.frequency);
                const isFullyGivenToday = dosesGivenToday >= maxDoses;
                const isGivenToday = dosesGivenToday > 0;

                return (
                  <tr
                    key={med.id}
                    className={`divide-x divide-slate-200 transition-colors ${
                      idx % 2 === 0 ? 'bg-[#eef8f1] hover:bg-[#e4f4e8]' : 'bg-white hover:bg-slate-50'
                    }`}
                  >
                    <td className="px-4 py-3.5 font-semibold text-slate-900">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 bg-blue-50 rounded-none text-blue-600">
                          <Pill size={14} />
                        </div>
                        <div>
                          <div>{med.medicineName}</div>
                          {med.notes && !med.notes.includes('PHARMA_DEDUCT:') && (
                            <div className="text-[11px] text-slate-400 font-normal">{med.notes}</div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-slate-700 text-center font-medium">{med.dosage || '—'}</td>
                    <td className="px-3 py-3.5 text-center">
                      <span className="text-[10px] font-bold bg-slate-100 px-2 py-0.5 rounded-none text-slate-600 border border-slate-200">
                        {med.route}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-slate-700 text-center font-mono font-medium">{med.frequency}</td>
                    <td className="px-3 py-3.5 text-slate-600 text-center">{med.duration ? `${med.duration} days` : '—'}</td>
                    <td className="px-4 py-3.5 text-slate-600 text-xs">{med.prescribedBy || '—'}</td>
                    <td className="px-3 py-3.5 text-slate-700 text-center font-mono text-xs">
                      {med.cost ? `₹${Number(med.cost).toFixed(2)}` : '—'}
                    </td>
                    <td className="px-3 py-3.5 text-center">
                      <div className="flex flex-col gap-1 items-center">
                        <span className={`text-[11px] font-bold ${medStatus.color} px-2 py-0.5 rounded-none bg-opacity-10 border border-current`}>
                          {medStatus.label}
                        </span>
                        {medStatus.dayInfo && <span className="text-[10px] text-slate-400 font-medium">{medStatus.dayInfo}</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      {isGivenToday ? (
                        <div className="space-y-1">
                          {administrationsToday.map((admin: any) => (
                            <div key={admin.id} className="flex items-center gap-1.5 text-[11px] text-emerald-600 font-medium bg-emerald-50 px-2 py-1 rounded-none border border-emerald-100 shadow-2xs">
                              <CheckCircle size={10} />
                              Given at {new Date(admin.administeredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </div>
                          ))}
                          {maxDoses < 99 && (
                              <span className={`text-[11px] italic block mt-1 px-2 py-0.5 rounded-none border text-center ${isFullyGivenToday ? 'text-emerald-700 bg-emerald-50 border-emerald-200 font-bold' : 'text-amber-600 bg-amber-50 border-amber-100'}`}>
                                {dosesGivenToday} / {maxDoses} doses given
                              </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-400 italic flex items-center gap-1">
                          <Clock size={10} /> Not given today {maxDoses < 99 ? `(0/${maxDoses})` : ''}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        {medStatus.status === 'active' && (
                          <button
                            onClick={() => handleAdminister(med.id)}
                            disabled={isFullyGivenToday}
                            className={`flex items-center justify-center gap-1.5 px-2.5 py-1 text-white rounded-none text-xs font-bold transition shadow-2xs active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed ${
                                isFullyGivenToday ? 'bg-slate-300 text-slate-500' : 'bg-emerald-600 hover:bg-emerald-700'
                            }`}
                          >
                            <CheckCircle size={12} /> {isFullyGivenToday ? 'Wait for Tomorrow' : 'Mark as Given'}
                          </button>
                        )}
                        {medStatus.status === 'completed' && (
                            <span className="text-[11px] font-bold text-slate-400 flex items-center justify-center gap-1">
                                <CheckCircle size={12} /> Course Finish
                            </span>
                        )}
                        <button
                          onClick={() => handleDeleteMedication(med.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-none transition-colors border border-transparent hover:border-rose-200"
                          title="Remove medication from chart & restore pharmacy stock"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {medications.length === 0 && (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-slate-400 bg-slate-50/50">
                    <div className="flex flex-col items-center justify-center gap-1.5">
                      <Pill size={24} className="text-slate-300" />
                      <p className="text-xs font-bold text-slate-600">No active medications recorded yet</p>
                      <p className="text-[11px] text-slate-400">Use the prescription form above to select from pharmacy stock and add medications.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
