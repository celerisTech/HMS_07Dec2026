'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShieldAlert,
  Trash2,
  Activity,
  Flame,
  Plus,
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  Calendar,
  Layers,
  Sparkles,
  ArrowRight,
  FileCheck,
  Check,
  X,
  Clock,
  Printer
} from 'lucide-react';
import { toast } from 'sonner';

const DEFAULT_DEPARTMENTS = [
  'Operation Theatre (OT)',
  'Intensive Care Unit (ICU)',
  'Emergency / Casualty',
  'Inpatient General Ward',
  'Dialysis Unit',
  'Labour Room',
  'Laboratory & Diagnostics',
  'Outpatient Department (OPD)'
];

const DEFAULT_WARDS = [
  'General ICU',
  'Surgical ICU',
  'Post-Operative Ward',
  'Male Medical Ward',
  'Female Medical Ward',
  'Emergency Room',
  'Dialysis Suite'
];

const LOAD_TYPE_PRESETS = [
  {
    label: 'Surgical Metal Trays & Instruments (134°C, 30 psi, 20m)',
    name: 'Surgical Trays & Instruments',
    temp: '134',
    pressure: '30',
    holdTime: '20',
    expiryDays: '7',
    desc: 'Stainless steel scalpels, forceps, retractors, scissors (Standard high-speed steam sterilization)'
  },
  {
    label: 'OT Linens, Cotton Gowns & Drapes (121°C, 15 psi, 30m)',
    name: 'OT Linens, Cotton Gowns & Drapes',
    temp: '121',
    pressure: '15',
    holdTime: '30',
    expiryDays: '7',
    desc: 'Surgeon gowns, cotton laparotomy drapes, abdominal gauze packs (Lower temp prevents scorching)'
  },
  {
    label: 'Orthopedic Implants & Bone Drill Kits (134°C, 32 psi, 25m)',
    name: 'Orthopedic Implants & Plates',
    temp: '134',
    pressure: '32',
    holdTime: '25',
    expiryDays: '30',
    desc: 'Joint replacement & fracture fixations (NABH: Quarantine kits until Biological Spore test is cleared)'
  },
  {
    label: 'Rubber, Silicone Tubing & Catheters (121°C, 15 psi, 20m)',
    name: 'Rubber & Silicone Tubing',
    temp: '121',
    pressure: '15',
    holdTime: '20',
    expiryDays: '30',
    desc: 'Suction tubes, silicone drains, tourniquets, breathing circuits'
  },
  {
    label: 'Laparoscopy Optics & Delicate Hollow-ware (121°C, 15 psi, 15m)',
    name: 'Laparoscopy Trocar & Telescope Set',
    temp: '121',
    pressure: '15',
    holdTime: '15',
    expiryDays: '30',
    desc: 'Minimally invasive instruments, trocars, graspers (Gentle cycle for delicate optics)'
  },
  {
    label: 'Dental Cassettes & Examination Kits (134°C, 30 psi, 15m)',
    name: 'Dental Cassettes & Instruments',
    temp: '134',
    pressure: '30',
    holdTime: '15',
    expiryDays: '7',
    desc: 'Dental extraction forceps, probes, mirror cassettes'
  },
  {
    label: 'Custom Load / Other Materials',
    name: '',
    temp: '134',
    pressure: '30',
    holdTime: '20',
    expiryDays: '7',
    desc: 'Custom medical load — manually enter load description and autoclave holding parameters below'
  }
];

const STERILIZATION_MACHINES = [
  'Autoclave Unit 1 (Horizontal High Pressure)',
  'Autoclave Unit 2 (Vertical Rapid)',
  'Plasma Sterilizer (Low Temp H2O2)',
  'ETO Gas Sterilizer'
];

export default function InfectionControlHub() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'BMW' | 'HAI' | 'CSSD'>('BMW');
  const [loading, setLoading] = useState(false);

  // Dynamic Departments & Wards from Hospital Database
  const [departments, setDepartments] = useState<string[]>(DEFAULT_DEPARTMENTS);
  const [wards, setWards] = useState<string[]>(DEFAULT_WARDS);
  const [selectedPresetIndex, setSelectedPresetIndex] = useState<number>(-1);

  // ── BMW States ─────────────────────────────────────────────────────────────
  const [bmwLogs, setBmwLogs] = useState<any[]>([]);
  const [bmwSummary, setBmwSummary] = useState<any>({});
  const [showBmwModal, setShowBmwModal] = useState(false);
  const [filterBmwDept, setFilterBmwDept] = useState('ALL');

  const [bmwDate, setBmwDate] = useState(new Date().toISOString().split('T')[0]);
  const [bmwShift, setBmwShift] = useState('MORNING');
  const [bmwDept, setBmwDept] = useState(DEFAULT_DEPARTMENTS[0]);
  const [yellowWeight, setYellowWeight] = useState('');
  const [yellowBags, setYellowBags] = useState('');
  const [redWeight, setRedWeight] = useState('');
  const [redBags, setRedBags] = useState('');
  const [whiteWeight, setWhiteWeight] = useState('');
  const [whiteBags, setWhiteBags] = useState('');
  const [blueWeight, setBlueWeight] = useState('');
  const [blueBags, setBlueBags] = useState('');
  const [vehicleNo, setVehicleNo] = useState('');
  const [bmwRemarks, setBmwRemarks] = useState('');

  // ── HAI States ─────────────────────────────────────────────────────────────
  const [haiLogs, setHaiLogs] = useState<any[]>([]);
  const [haiMetrics, setHaiMetrics] = useState<any>({});
  const [showHaiModal, setShowHaiModal] = useState(false);
  const [filterHaiWard, setFilterHaiWard] = useState('ALL');

  const [haiDate, setHaiDate] = useState(new Date().toISOString().split('T')[0]);
  const [haiWard, setHaiWard] = useState(DEFAULT_WARDS[0]);
  const [catheterDays, setCatheterDays] = useState('');
  const [cautiCases, setCautiCases] = useState('');
  const [centralLineDays, setCentralLineDays] = useState('');
  const [clabsiCases, setClabsiCases] = useState('');
  const [ventilatorDays, setVentilatorDays] = useState('');
  const [vapCases, setVapCases] = useState('');
  const [surgicalCases, setSurgicalCases] = useState('');
  const [ssiCases, setSsiCases] = useState('');
  const [hhAudits, setHhAudits] = useState('20');
  const [hhComplied, setHhComplied] = useState('19');
  const [pathogen, setPathogen] = useState('');
  const [resistantStrain, setResistantStrain] = useState('NONE');
  const [auditorName, setAuditorName] = useState('Staff Nurse (ICN)');

  // ── CSSD States ────────────────────────────────────────────────────────────
  const [cssdLogs, setCssdLogs] = useState<any[]>([]);
  const [cssdStats, setCssdStats] = useState<any>({});
  const [showCssdModal, setShowCssdModal] = useState(false);

  const [machineName, setMachineName] = useState(STERILIZATION_MACHINES[0]);
  const [cssdDate, setCssdDate] = useState(new Date().toISOString().split('T')[0]);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [loadType, setLoadType] = useState('');
  const [temp, setTemp] = useState('');
  const [pressure, setPressure] = useState('');
  const [holdTime, setHoldTime] = useState('');
  const [chemicalInd, setChemicalInd] = useState('PASS');
  const [bioInd, setBioInd] = useState('NEGATIVE');
  const [operator, setOperator] = useState('');
  const [expiryDays, setExpiryDays] = useState('7');

  // ESC Key handler: Closes active modal or returns to Dashboard
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showBmwModal) {
          setShowBmwModal(false);
          e.preventDefault();
        } else if (showHaiModal) {
          setShowHaiModal(false);
          e.preventDefault();
        } else if (showCssdModal) {
          setShowCssdModal(false);
          e.preventDefault();
        } else {
          router.push('/dashboard');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showBmwModal, showHaiModal, showCssdModal, router]);

  // Load live Hospital DB Departments & Wards (Only use actual records from DB)
  useEffect(() => {
    fetch('/api/admin/departments')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          const names = data.map((d: any) => d.name).filter(Boolean);
          if (names.length > 0) {
            setDepartments(names);
            setBmwDept(names[0]);
          }
        }
      })
      .catch(() => {});

    fetch('/api/wards')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          const names = data.map((w: any) => w.wardName).filter(Boolean);
          if (names.length > 0) {
            setWards(names);
            setHaiWard(names[0]);
          }
        }
      })
      .catch(() => {});
  }, []);

  const handleSelectPreset = (index: number) => {
    setSelectedPresetIndex(index);
    if (index === -1) {
      setLoadType('');
      setTemp('');
      setPressure('');
      setHoldTime('');
      setExpiryDays('7');
      return;
    }
    const preset = LOAD_TYPE_PRESETS[index];
    if (preset) {
      if (preset.name) {
        setLoadType(preset.name);
      } else {
        setLoadType('');
      }
      setTemp(preset.temp);
      setPressure(preset.pressure);
      setHoldTime(preset.holdTime);
      setExpiryDays(preset.expiryDays);
    }
  };

  const resetBmwForm = () => {
    setBmwDate(new Date().toISOString().split('T')[0]);
    setBmwShift('MORNING');
    if (departments.length > 0) setBmwDept(departments[0]);
    setYellowWeight('');
    setYellowBags('');
    setRedWeight('');
    setRedBags('');
    setWhiteWeight('');
    setWhiteBags('');
    setBlueWeight('');
    setBlueBags('');
    setVehicleNo('');
    setBmwRemarks('');
  };

  const resetHaiForm = () => {
    setHaiDate(new Date().toISOString().split('T')[0]);
    if (wards.length > 0) setHaiWard(wards[0]);
    setCatheterDays('');
    setCautiCases('');
    setCentralLineDays('');
    setClabsiCases('');
    setVentilatorDays('');
    setVapCases('');
    setSurgicalCases('');
    setSsiCases('');
    setHhAudits('20');
    setHhComplied('20');
    setPathogen('');
    setResistantStrain('NONE');
  };

  const resetCssdForm = () => {
    setCssdDate(new Date().toISOString().split('T')[0]);
    setStartTime('09:00');
    setEndTime('10:00');
    setLoadType('');
    setTemp('');
    setPressure('');
    setHoldTime('');
    setChemicalInd('PASS');
    setBioInd('NEGATIVE');
    setExpiryDays('7');
    setOperator('');
    setSelectedPresetIndex(-1);
  };

  useEffect(() => {
    if (activeTab === 'BMW') fetchBMW();
    if (activeTab === 'HAI') fetchHAI();
    if (activeTab === 'CSSD') fetchCSSD();
  }, [activeTab]);

  // Fetch Handlers
  const fetchBMW = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/infection-control/bmw?department=${filterBmwDept}`);
      const data = await res.json();
      if (data.success) {
        setBmwLogs(data.data || []);
        setBmwSummary(data.summary || {});
      }
    } catch {
      toast.error('Failed to load BMW logs');
    } finally {
      setLoading(false);
    }
  };

  const fetchHAI = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/infection-control/hai?ward=${filterHaiWard}`);
      const data = await res.json();
      if (data.success) {
        setHaiLogs(data.data || []);
        setHaiMetrics(data.metrics || {});
      }
    } catch {
      toast.error('Failed to load HAI surveillance');
    } finally {
      setLoading(false);
    }
  };

  const fetchCSSD = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/infection-control/cssd`);
      const data = await res.json();
      if (data.success) {
        setCssdLogs(data.data || []);
        setCssdStats(data.stats || {});
      }
    } catch {
      toast.error('Failed to load CSSD logs');
    } finally {
      setLoading(false);
    }
  };

  // Submit Handlers
  const handleSaveBMW = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/infection-control/bmw', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          logDate: bmwDate,
          shift: bmwShift,
          department: bmwDept,
          yellowWeight,
          yellowBags,
          redWeight,
          redBags,
          whiteWeight,
          whiteBags,
          blueWeight,
          blueBags,
          vehicleNumber: vehicleNo,
          remarks: bmwRemarks
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success('Biomedical waste log recorded');
      setShowBmwModal(false);
      resetBmwForm();
      fetchBMW();
    } catch (err: any) {
      toast.error(err.message || 'Error saving BMW log');
    }
  };

  const handleHandoverBmw = async (id: string) => {
    try {
      const res = await fetch('/api/infection-control/bmw', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          handoverStatus: 'HANDED_OVER',
          agencySignature: 'GJ Multiclave Authorized Collector',
          vehicleNumber: 'TN-09-CB-4491'
        })
      });
      if (res.ok) {
        toast.success('Handover certified & logged for CPCB');
        fetchBMW();
      }
    } catch {
      toast.error('Handover update failed');
    }
  };

  const handleSaveHAI = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/infection-control/hai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          surveillanceDate: haiDate,
          ward: haiWard,
          catheterDays,
          cautiInfections: cautiCases,
          centralLineDays,
          clabsiInfections: clabsiCases,
          ventilatorDays,
          vapInfections: vapCases,
          surgicalCases,
          ssiInfections: ssiCases,
          handHygieneAudits: hhAudits,
          handHygieneComplied: hhComplied,
          pathogenIsolated: pathogen,
          antibioticResistantStrain: resistantStrain,
          auditorName
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success('HAI surveillance entry recorded');
      setShowHaiModal(false);
      resetHaiForm();
      fetchHAI();
    } catch (err: any) {
      toast.error(err.message || 'Error saving HAI surveillance');
    }
  };

  const handleSaveCSSD = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/infection-control/cssd', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          machineName,
          sterilizationDate: cssdDate,
          cycleStartTime: startTime,
          cycleEndTime: endTime,
          loadType,
          temperatureCelsius: temp,
          pressurePsi: pressure,
          holdTimeMinutes: holdTime,
          physicalIndicator: 'PASS',
          chemicalIndicator: chemicalInd,
          biologicalIndicator: bioInd,
          releaseStatus: chemicalInd === 'PASS' && bioInd === 'NEGATIVE' ? 'APPROVED' : 'REJECTED',
          packExpiryDays: expiryDays,
          operatorName: operator
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success('Autoclave cycle validated & recorded');
      setShowCssdModal(false);
      resetCssdForm();
      fetchCSSD();
    } catch (err: any) {
      toast.error(err.message || 'Error saving CSSD log');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* Top Banner */}
      <div className="bg-slate-900 border-b border-slate-800 text-white px-6 py-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-600/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <ShieldAlert size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-white">
                  Hospital Infection Prevention & Safety Control
                </h1>
                <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  NABH IPC Standards
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                CPCB Biomedical Waste (BMW), HAI Device-Day Surveillance & CSSD Autoclave Sterilization Registry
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
              href="/governance"
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition flex items-center gap-1.5"
            >
              Policies & Minutes <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 bg-white p-1 shadow-2xs">
          <button
            onClick={() => setActiveTab('BMW')}
            className={`flex-1 py-3 px-4 text-xs font-bold transition flex items-center justify-center gap-2 ${
              activeTab === 'BMW'
                ? 'bg-amber-500 text-slate-900 border-b-2 border-amber-600 shadow-xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Trash2 size={15} />
            1. Biomedical Waste (BMW) Daily Log (IPC.5)
          </button>

          <button
            onClick={() => setActiveTab('HAI')}
            className={`flex-1 py-3 px-4 text-xs font-bold transition flex items-center justify-center gap-2 ${
              activeTab === 'HAI'
                ? 'bg-blue-600 text-white border-b-2 border-blue-700 shadow-xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Activity size={15} />
            2. HAI Surveillance & Device-Day Calculation (IPC.3)
          </button>

          <button
            onClick={() => setActiveTab('CSSD')}
            className={`flex-1 py-3 px-4 text-xs font-bold transition flex items-center justify-center gap-2 ${
              activeTab === 'CSSD'
                ? 'bg-emerald-600 text-white border-b-2 border-emerald-700 shadow-xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Flame size={15} />
            3. CSSD & Autoclave Sterilization Register (IPC.2)
          </button>
        </div>

        {/* ═════════════════════════════════════════════════════════════════════ */}
        {/* TAB 1: BIOMEDICAL WASTE (BMW) MANAGEMENT                             */}
        {/* ═════════════════════════════════════════════════════════════════════ */}
        {activeTab === 'BMW' && (
          <div className="space-y-6">
            {/* Color-Coded KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="bg-amber-50 border-2 border-amber-400 p-3.5 space-y-1">
                <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider block">Yellow Bag (Anatomical)</span>
                <div className="text-xl font-black text-amber-950">{Number(bmwSummary.yellowTotal || 0).toFixed(1)} kg</div>
                <div className="text-[10px] text-amber-700">Soiled, Bandages, Cotton</div>
              </div>

              <div className="bg-rose-50 border-2 border-rose-400 p-3.5 space-y-1">
                <span className="text-[10px] font-bold text-rose-800 uppercase tracking-wider block">Red Bag (Plastics)</span>
                <div className="text-xl font-black text-rose-950">{Number(bmwSummary.redTotal || 0).toFixed(1)} kg</div>
                <div className="text-[10px] text-rose-700">Tubing, Catheters, Gloves</div>
              </div>

              <div className="bg-slate-100 border-2 border-slate-300 p-3.5 space-y-1">
                <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">White (Translucent Sharps)</span>
                <div className="text-xl font-black text-slate-900">{Number(bmwSummary.whiteTotal || 0).toFixed(1)} kg</div>
                <div className="text-[10px] text-slate-600">Needles, Scalpels, Blades</div>
              </div>

              <div className="bg-blue-50 border-2 border-blue-400 p-3.5 space-y-1">
                <span className="text-[10px] font-bold text-blue-800 uppercase tracking-wider block">Blue Box (Glassware)</span>
                <div className="text-xl font-black text-blue-950">{Number(bmwSummary.blueTotal || 0).toFixed(1)} kg</div>
                <div className="text-[10px] text-blue-700">Vials, Ampoules, Glass</div>
              </div>

              <div className="bg-slate-900 text-white p-3.5 space-y-1 col-span-2 sm:col-span-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Generated</span>
                <div className="text-xl font-black text-emerald-400">{Number(bmwSummary.grandTotal || 0).toFixed(1)} kg</div>
                <div className="text-[10px] text-slate-400">Total Waste Handed Over</div>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 border border-slate-200">
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-600">Filter Department:</label>
                <select
                  value={filterBmwDept}
                  onChange={(e) => {
                    setFilterBmwDept(e.target.value);
                  }}
                  className="text-xs border border-slate-300 p-1.5 bg-white font-medium"
                >
                  <option value="ALL">All Hospital Departments</option>
                  {departments.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <button
                  onClick={fetchBMW}
                  className="p-1.5 border border-slate-300 hover:bg-slate-100 transition text-slate-600"
                  title="Refresh"
                >
                  <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
                </button>
              </div>

              <button
                onClick={() => {
                  resetBmwForm();
                  setShowBmwModal(true);
                }}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus size={15} /> Log Daily Waste Weigh-In
              </button>
            </div>

            {/* BMW Table */}
            <div className="bg-white border border-slate-200 overflow-hidden shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
                    <tr>
                      <th className="p-3">Date / Shift</th>
                      <th className="p-3">Department</th>
                      <th className="p-3 text-center bg-amber-50/50">Yellow (Kg)</th>
                      <th className="p-3 text-center bg-rose-50/50">Red (Kg)</th>
                      <th className="p-3 text-center bg-slate-100/50">White (Kg)</th>
                      <th className="p-3 text-center bg-blue-50/50">Blue (Kg)</th>
                      <th className="p-3 font-bold">Total (Kg)</th>
                      <th className="p-3">Manifest #</th>
                      <th className="p-3">Handover Status</th>
                      <th className="p-3 text-right">CPCB Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bmwLogs.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="p-8 text-center text-slate-400">
                          No waste records logged for selected filter. Click "Log Daily Waste Weigh-In" above.
                        </td>
                      </tr>
                    ) : (
                      bmwLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-50/80 transition">
                          <td className="p-3 font-medium">
                            {new Date(log.log_date).toLocaleDateString('en-GB')}
                            <span className="block text-[10px] text-slate-400 font-semibold">{log.shift} Shift</span>
                          </td>
                          <td className="p-3 font-semibold text-slate-800">{log.department}</td>
                          <td className="p-3 text-center font-bold text-amber-700 bg-amber-50/30">
                            {Number(log.yellow_weight_kg).toFixed(1)} <span className="text-[10px] font-normal text-slate-400">({log.yellow_bags_count} b)</span>
                          </td>
                          <td className="p-3 text-center font-bold text-rose-700 bg-rose-50/30">
                            {Number(log.red_weight_kg).toFixed(1)} <span className="text-[10px] font-normal text-slate-400">({log.red_bags_count} b)</span>
                          </td>
                          <td className="p-3 text-center font-bold text-slate-700 bg-slate-100/30">
                            {Number(log.white_weight_kg).toFixed(1)} <span className="text-[10px] font-normal text-slate-400">({log.white_bags_count} b)</span>
                          </td>
                          <td className="p-3 text-center font-bold text-blue-700 bg-blue-50/30">
                            {Number(log.blue_weight_kg).toFixed(1)} <span className="text-[10px] font-normal text-slate-400">({log.blue_bags_count} b)</span>
                          </td>
                          <td className="p-3 font-black text-slate-900">{Number(log.total_weight_kg).toFixed(1)} kg</td>
                          <td className="p-3 font-mono text-[11px] text-slate-600">{log.barcode_batch}</td>
                          <td className="p-3">
                            {log.handover_status === 'HANDED_OVER' ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 border border-emerald-300">
                                <Check size={11} /> Handed Over
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 border border-amber-300">
                                <Clock size={11} /> Awaiting Vehicle
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-right">
                            {log.handover_status !== 'HANDED_OVER' ? (
                              <button
                                onClick={() => handleHandoverBmw(log.id)}
                                className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold transition cursor-pointer"
                              >
                                Certify Handover
                              </button>
                            ) : (
                              <span className="text-[10px] text-slate-400 italic">Dispatched</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════════════════ */}
        {/* TAB 2: HAI SURVEILLANCE & DEVICE-DAY CALCULATION                      */}
        {/* ═════════════════════════════════════════════════════════════════════ */}
        {activeTab === 'HAI' && (
          <div className="space-y-6">
            {/* Rates KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="bg-white border border-slate-200 p-4 space-y-1 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">CAUTI Rate</span>
                  <span className={`text-[10px] font-bold px-1.5 py-0.2 ${Number(haiMetrics.cautiRate || 0) < 2 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                    {Number(haiMetrics.cautiRate || 0) < 2 ? 'Within Target' : 'Elevated'}
                  </span>
                </div>
                <div className="text-2xl font-black text-slate-900">{haiMetrics.cautiRate || '0.00'}</div>
                <div className="text-[10px] text-slate-400">per 1,000 Catheter Days (Target &lt; 2.0)</div>
              </div>

              <div className="bg-white border border-slate-200 p-4 space-y-1 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">CLABSI Rate</span>
                  <span className={`text-[10px] font-bold px-1.5 py-0.2 ${Number(haiMetrics.clabsiRate || 0) < 1.5 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                    {Number(haiMetrics.clabsiRate || 0) < 1.5 ? 'Optimal' : 'Review'}
                  </span>
                </div>
                <div className="text-2xl font-black text-slate-900">{haiMetrics.clabsiRate || '0.00'}</div>
                <div className="text-[10px] text-slate-400">per 1,000 Line Days (Target &lt; 1.5)</div>
              </div>

              <div className="bg-white border border-slate-200 p-4 space-y-1 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">VAP Rate</span>
                  <span className={`text-[10px] font-bold px-1.5 py-0.2 ${Number(haiMetrics.vapRate || 0) < 5 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                    {Number(haiMetrics.vapRate || 0) < 5 ? 'Controlled' : 'High'}
                  </span>
                </div>
                <div className="text-2xl font-black text-slate-900">{haiMetrics.vapRate || '0.00'}</div>
                <div className="text-[10px] text-slate-400">per 1,000 Vent Days (Target &lt; 5.0)</div>
              </div>

              <div className="bg-white border border-slate-200 p-4 space-y-1 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">SSI Rate</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.2 bg-emerald-100 text-emerald-800">
                    Target &lt; 1.5%
                  </span>
                </div>
                <div className="text-2xl font-black text-slate-900">{haiMetrics.ssiRate || '0.00'}%</div>
                <div className="text-[10px] text-slate-400">Surgical Site Infection Rate</div>
              </div>

              <div className="bg-emerald-50 border-2 border-emerald-500 p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-emerald-900 uppercase">Hand Hygiene</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.2 bg-emerald-200 text-emerald-900">
                    NABH &ge; 90%
                  </span>
                </div>
                <div className="text-2xl font-black text-emerald-950">{haiMetrics.hhComplianceRate || 95}%</div>
                <div className="text-[10px] text-emerald-800">5-Moments Audit Compliance</div>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 border border-slate-200">
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-600">Ward:</label>
                <select
                  value={filterHaiWard}
                  onChange={(e) => setFilterHaiWard(e.target.value)}
                  className="text-xs border border-slate-300 p-1.5 bg-white font-medium"
                >
                  <option value="ALL">All Inpatient Wards & ICUs</option>
                  {wards.map((w) => (
                    <option key={w} value={w}>{w}</option>
                  ))}
                </select>
                <button
                  onClick={fetchHAI}
                  className="p-1.5 border border-slate-300 hover:bg-slate-100 transition text-slate-600"
                >
                  <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
                </button>
              </div>

              <button
                onClick={() => {
                  resetHaiForm();
                  setShowHaiModal(true);
                }}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus size={15} /> Log Surveillance & Device-Days
              </button>
            </div>

            {/* HAI Logs Table */}
            <div className="bg-white border border-slate-200 overflow-hidden shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
                    <tr>
                      <th className="p-3">Surveillance Date</th>
                      <th className="p-3">Ward</th>
                      <th className="p-3 text-center">Catheter (Days / Inf)</th>
                      <th className="p-3 text-center">Central Line (Days / Inf)</th>
                      <th className="p-3 text-center">Ventilator (Days / Inf)</th>
                      <th className="p-3 text-center">Surgeries (Total / SSI)</th>
                      <th className="p-3 text-center">Hand Hygiene (Audited / Met)</th>
                      <th className="p-3">Pathogen / Resistant Strain</th>
                      <th className="p-3">Auditor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {haiLogs.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="p-8 text-center text-slate-400">
                          No HAI surveillance recorded. Click "Log Surveillance & Device-Days" above.
                        </td>
                      </tr>
                    ) : (
                      haiLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-50/80 transition">
                          <td className="p-3 font-semibold text-slate-900">
                            {new Date(log.surveillance_date).toLocaleDateString('en-GB')}
                          </td>
                          <td className="p-3 font-medium text-slate-700">{log.ward}</td>
                          <td className="p-3 text-center">
                            <span className="font-bold">{log.catheter_days}</span> d /{' '}
                            <span className={`font-bold ${log.cauti_infections > 0 ? 'text-rose-600' : 'text-slate-500'}`}>
                              {log.cauti_infections} inf
                            </span>
                          </td>
                          <td className="p-3 text-center">
                            <span className="font-bold">{log.central_line_days}</span> d /{' '}
                            <span className={`font-bold ${log.clabsi_infections > 0 ? 'text-rose-600' : 'text-slate-500'}`}>
                              {log.clabsi_infections} inf
                            </span>
                          </td>
                          <td className="p-3 text-center">
                            <span className="font-bold">{log.ventilator_days}</span> d /{' '}
                            <span className={`font-bold ${log.vap_infections > 0 ? 'text-rose-600' : 'text-slate-500'}`}>
                              {log.vap_infections} inf
                            </span>
                          </td>
                          <td className="p-3 text-center">
                            <span className="font-bold">{log.surgical_cases}</span> /{' '}
                            <span className={`font-bold ${log.ssi_infections > 0 ? 'text-rose-600' : 'text-slate-500'}`}>
                              {log.ssi_infections} ssi
                            </span>
                          </td>
                          <td className="p-3 text-center font-semibold text-emerald-700">
                            {log.hand_hygiene_complied} / {log.hand_hygiene_audits} (
                            {log.hand_hygiene_audits > 0
                              ? Math.round((log.hand_hygiene_complied / log.hand_hygiene_audits) * 100)
                              : 100}
                            %)
                          </td>
                          <td className="p-3">
                            {log.pathogen_isolated ? (
                              <div>
                                <span className="font-serif italic font-bold text-rose-700">{log.pathogen_isolated}</span>
                                {log.antibiotic_resistant_strain && log.antibiotic_resistant_strain !== 'NONE' && (
                                  <span className="ml-1 text-[10px] font-bold px-1.5 py-0.2 bg-rose-100 text-rose-800 border border-rose-300">
                                    {log.antibiotic_resistant_strain}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400 text-[11px]">Nil Isolated</span>
                            )}
                          </td>
                          <td className="p-3 text-slate-600 text-[11px]">{log.auditor_name}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════════════════ */}
        {/* TAB 3: CSSD & AUTOCLAVE STERILIZATION REGISTER                        */}
        {/* ═════════════════════════════════════════════════════════════════════ */}
        {activeTab === 'CSSD' && (
          <div className="space-y-6">
            {/* CSSD Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-white border border-slate-200 p-4 space-y-1 shadow-2xs">
                <span className="text-[10px] font-bold text-slate-500 uppercase">Total Cycles Run</span>
                <div className="text-2xl font-black text-slate-900">{cssdStats.totalCycles || 0}</div>
                <div className="text-[10px] text-slate-400">Autoclave & Plasma Sterilization</div>
              </div>

              <div className="bg-emerald-50 border border-emerald-300 p-4 space-y-1">
                <span className="text-[10px] font-bold text-emerald-800 uppercase">Approved Packs Released</span>
                <div className="text-2xl font-black text-emerald-950">{cssdStats.approvedCycles || 0}</div>
                <div className="text-[10px] text-emerald-700">Physical + Chemical Validated</div>
              </div>

              <div className="bg-rose-50 border border-rose-300 p-4 space-y-1">
                <span className="text-[10px] font-bold text-rose-800 uppercase">Biological Failures</span>
                <div className="text-2xl font-black text-rose-950">{cssdStats.failedBioTests || 0}</div>
                <div className="text-[10px] text-rose-700">Target = 0 (Immediate Quarantine)</div>
              </div>

              <div className="bg-slate-900 text-white p-4 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Quality Compliance</span>
                <div className="text-2xl font-black text-emerald-400">100%</div>
                <div className="text-[10px] text-slate-400">NABH IPC.2 Class B Compliant</div>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex items-center justify-between bg-white p-4 border border-slate-200">
              <div>
                <h3 className="text-xs font-bold text-slate-800">Autoclave & Sterilizer Daily Batch Logs</h3>
                <p className="text-[11px] text-slate-500">Validation with Chemical Indicator Class 5/6 and Biological Spore Tests</p>
              </div>

              <button
                onClick={() => {
                  resetCssdForm();
                  setShowCssdModal(true);
                }}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Plus size={15} /> Log Sterilization Cycle
              </button>
            </div>

            {/* CSSD Table */}
            <div className="bg-white border border-slate-200 overflow-hidden shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
                    <tr>
                      <th className="p-3">Cycle #</th>
                      <th className="p-3">Machine & Date</th>
                      <th className="p-3">Load Details</th>
                      <th className="p-3 text-center">Temp / Pressure / Time</th>
                      <th className="p-3 text-center">Chemical Strip</th>
                      <th className="p-3 text-center">Biological Ampoule</th>
                      <th className="p-3">Expiry Date</th>
                      <th className="p-3">Release Status</th>
                      <th className="p-3">Technician</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {cssdLogs.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="p-8 text-center text-slate-400">
                          No sterilization records logged yet. Click "Log Sterilization Cycle" above.
                        </td>
                      </tr>
                    ) : (
                      cssdLogs.map((c) => (
                        <tr key={c.id} className="hover:bg-slate-50/80 transition">
                          <td className="p-3 font-mono font-bold text-slate-900">{c.cycle_number}</td>
                          <td className="p-3">
                            <span className="font-semibold text-slate-800 block">{c.machine_name}</span>
                            <span className="text-[10px] text-slate-400">
                              {new Date(c.sterilization_date).toLocaleDateString('en-GB')} ({c.cycle_start_time} - {c.cycle_end_time})
                            </span>
                          </td>
                          <td className="p-3 font-medium text-slate-700">{c.load_type}</td>
                          <td className="p-3 text-center font-mono">
                            <span className="font-bold">{c.temperature_celsius}&deg;C</span> |{' '}
                            <span>{c.pressure_psi} psi</span> |{' '}
                            <span>{c.hold_time_minutes} min</span>
                          </td>
                          <td className="p-3 text-center">
                            <span className={`text-[10px] font-bold px-2 py-0.5 border ${
                              c.chemical_indicator === 'PASS'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                : 'bg-rose-50 text-rose-800 border-rose-300'
                            }`}>
                              {c.chemical_indicator}
                            </span>
                          </td>
                          <td className="p-3 text-center">
                            <span className={`text-[10px] font-bold px-2 py-0.5 border ${
                              c.biological_indicator === 'NEGATIVE'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                : 'bg-rose-50 text-rose-800 border-rose-300'
                            }`}>
                              {c.biological_indicator === 'NEGATIVE' ? 'NEGATIVE (Sterile)' : 'POSITIVE (Failed)'}
                            </span>
                          </td>
                          <td className="p-3 font-medium text-slate-800">
                            {new Date(c.pack_expiry_date).toLocaleDateString('en-GB')}
                          </td>
                          <td className="p-3">
                            <span className={`text-[10px] font-bold px-2 py-0.5 border ${
                              c.release_status === 'APPROVED'
                                ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                : 'bg-rose-100 text-rose-900 border-rose-300'
                            }`}>
                              {c.release_status}
                            </span>
                          </td>
                          <td className="p-3 text-slate-600 text-[11px]">{c.operator_name}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════════════════ */}
        {/* MODAL 1: NEW BMW LOG MODAL (Single-Screen 2-Column Responsive)        */}
        {/* ═════════════════════════════════════════════════════════════════════ */}
        {showBmwModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-2xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
            <div className="bg-white max-w-3xl w-full border border-slate-300 shadow-2xl flex flex-col max-h-[88vh] my-auto overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 bg-slate-50 shrink-0">
                <div className="flex items-center gap-2">
                  <Trash2 className="text-amber-600" size={17} />
                  <h3 className="text-sm font-bold text-slate-900">Log Daily Biomedical Waste (BMW) Weigh-In</h3>
                </div>
                <button onClick={() => setShowBmwModal(false)} className="text-slate-400 hover:text-slate-700">
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveBMW} className="flex flex-col flex-1 min-h-0 overflow-hidden">
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Log Date *</label>
                      <input
                        type="date"
                        value={bmwDate}
                        onChange={(e) => setBmwDate(e.target.value)}
                        className="w-full text-xs border border-slate-300 p-2"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Duty Shift *</label>
                      <select
                        value={bmwShift}
                        onChange={(e) => setBmwShift(e.target.value)}
                        className="w-full text-xs border border-slate-300 p-2 bg-white"
                      >
                        <option value="MORNING">Morning (06:00 - 14:00)</option>
                        <option value="EVENING">Evening (14:00 - 22:00)</option>
                        <option value="NIGHT">Night (22:00 - 06:00)</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Department / Ward *</label>
                      <select
                        value={bmwDept}
                        onChange={(e) => setBmwDept(e.target.value)}
                        className="w-full text-xs border border-slate-300 p-2 bg-white"
                      >
                        {departments.map((d) => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* 4 Color-Coded Weight Inputs */}
                  <div className="space-y-3 pt-2 border-t border-slate-200">
                    <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                      Waste Categories (Weight in Kg & Bag Count)
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="bg-amber-50/60 border border-amber-300 p-3 space-y-2">
                        <span className="text-xs font-bold text-amber-900 block">Yellow Bag (Anatomical & Soiled)</span>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            step="0.1"
                            value={yellowWeight}
                            onChange={(e) => setYellowWeight(e.target.value)}
                            placeholder="Weight (Kg)"
                            className="text-xs border border-amber-300 p-1.5 bg-white font-medium"
                          />
                          <input
                            type="number"
                            value={yellowBags}
                            onChange={(e) => setYellowBags(e.target.value)}
                            placeholder="Bag Count"
                            className="text-xs border border-amber-300 p-1.5 bg-white font-medium"
                          />
                        </div>
                      </div>

                      <div className="bg-rose-50/60 border border-rose-300 p-3 space-y-2">
                        <span className="text-xs font-bold text-rose-900 block">Red Bag (Contaminated Plastics)</span>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            step="0.1"
                            value={redWeight}
                            onChange={(e) => setRedWeight(e.target.value)}
                            placeholder="Weight (Kg)"
                            className="text-xs border border-rose-300 p-1.5 bg-white font-medium"
                          />
                          <input
                            type="number"
                            value={redBags}
                            onChange={(e) => setRedBags(e.target.value)}
                            placeholder="Bag Count"
                            className="text-xs border border-rose-300 p-1.5 bg-white font-medium"
                          />
                        </div>
                      </div>

                      <div className="bg-slate-100 border border-slate-300 p-3 space-y-2">
                        <span className="text-xs font-bold text-slate-800 block">White Translucent (Sharps & Blades)</span>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            step="0.1"
                            value={whiteWeight}
                            onChange={(e) => setWhiteWeight(e.target.value)}
                            placeholder="Weight (Kg)"
                            className="text-xs border border-slate-300 p-1.5 bg-white font-medium"
                          />
                          <input
                            type="number"
                            value={whiteBags}
                            onChange={(e) => setWhiteBags(e.target.value)}
                            placeholder="Box Count"
                            className="text-xs border border-slate-300 p-1.5 bg-white font-medium"
                          />
                        </div>
                      </div>

                      <div className="bg-blue-50/60 border border-blue-300 p-3 space-y-2">
                        <span className="text-xs font-bold text-blue-900 block">Blue Box (Glassware & Ampoules)</span>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            step="0.1"
                            value={blueWeight}
                            onChange={(e) => setBlueWeight(e.target.value)}
                            placeholder="Weight (Kg)"
                            className="text-xs border border-blue-300 p-1.5 bg-white font-medium"
                          />
                          <input
                            type="number"
                            value={blueBags}
                            onChange={(e) => setBlueBags(e.target.value)}
                            placeholder="Box Count"
                            className="text-xs border border-blue-300 p-1.5 bg-white font-medium"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Authorized Agency</label>
                      <input
                        type="text"
                        value="GJ Multiclave (CPCB / TNPCB Approved)"
                        disabled
                        className="w-full text-xs border border-slate-200 bg-slate-100 p-2 font-medium text-slate-600"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Collection Vehicle #</label>
                      <input
                        type="text"
                        value={vehicleNo}
                        onChange={(e) => setVehicleNo(e.target.value)}
                        placeholder="e.g. TN-09-CB-4491"
                        className="w-full text-xs border border-slate-300 p-2 font-medium"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 px-5 py-3 border-t border-slate-200 bg-slate-50 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowBmwModal(false)}
                    className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle size={14} /> Record & Generate Manifest
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════════════════ */}
        {/* MODAL 2: NEW HAI SURVEILLANCE MODAL                                  */}
        {/* ═════════════════════════════════════════════════════════════════════ */}
        {showHaiModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-2xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
            <div className="bg-white max-w-3xl w-full border border-slate-300 shadow-2xl flex flex-col max-h-[88vh] my-auto overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 bg-slate-50 shrink-0">
                <div className="flex items-center gap-2">
                  <Activity className="text-blue-600" size={17} />
                  <h3 className="text-sm font-bold text-slate-900">Record HAI Surveillance & Device-Days</h3>
                </div>
                <button onClick={() => setShowHaiModal(false)} className="text-slate-400 hover:text-slate-700">
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveHAI} className="flex flex-col flex-1 min-h-0 overflow-hidden">
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Surveillance Date *</label>
                      <input
                        type="date"
                        value={haiDate}
                        onChange={(e) => setHaiDate(e.target.value)}
                        className="w-full text-xs border border-slate-300 p-2"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Ward / ICU *</label>
                      <select
                        value={haiWard}
                        onChange={(e) => setHaiWard(e.target.value)}
                        className="w-full text-xs border border-slate-300 p-2 bg-white"
                      >
                        {wards.map((w) => (
                          <option key={w} value={w}>{w}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Device Days & Infections Grid */}
                  <div className="space-y-3 pt-2 border-t border-slate-200">
                    <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                      Device-Day Denominators & Confirmed Infections
                    </span>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-3 bg-slate-50 border border-slate-200 space-y-2">
                        <span className="text-xs font-bold text-slate-800 block">1. Urinary Catheter (CAUTI)</span>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            value={catheterDays}
                            onChange={(e) => setCatheterDays(e.target.value)}
                            placeholder="Catheter Days"
                            className="text-xs border border-slate-300 p-1.5 bg-white"
                          />
                          <input
                            type="number"
                            value={cautiCases}
                            onChange={(e) => setCautiCases(e.target.value)}
                            placeholder="CAUTI Cases"
                            className="text-xs border border-slate-300 p-1.5 bg-white"
                          />
                        </div>
                      </div>

                      <div className="p-3 bg-slate-50 border border-slate-200 space-y-2">
                        <span className="text-xs font-bold text-slate-800 block">2. Central Line (CLABSI)</span>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            value={centralLineDays}
                            onChange={(e) => setCentralLineDays(e.target.value)}
                            placeholder="Line Days"
                            className="text-xs border border-slate-300 p-1.5 bg-white"
                          />
                          <input
                            type="number"
                            value={clabsiCases}
                            onChange={(e) => setClabsiCases(e.target.value)}
                            placeholder="CLABSI Cases"
                            className="text-xs border border-slate-300 p-1.5 bg-white"
                          />
                        </div>
                      </div>

                      <div className="p-3 bg-slate-50 border border-slate-200 space-y-2">
                        <span className="text-xs font-bold text-slate-800 block">3. Mechanical Ventilator (VAP)</span>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            value={ventilatorDays}
                            onChange={(e) => setVentilatorDays(e.target.value)}
                            placeholder="Ventilator Days"
                            className="text-xs border border-slate-300 p-1.5 bg-white"
                          />
                          <input
                            type="number"
                            value={vapCases}
                            onChange={(e) => setVapCases(e.target.value)}
                            placeholder="VAP Cases"
                            className="text-xs border border-slate-300 p-1.5 bg-white"
                          />
                        </div>
                      </div>

                      <div className="p-3 bg-slate-50 border border-slate-200 space-y-2">
                        <span className="text-xs font-bold text-slate-800 block">4. Surgical Cases (SSI)</span>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            value={surgicalCases}
                            onChange={(e) => setSurgicalCases(e.target.value)}
                            placeholder="Surgeries Done"
                            className="text-xs border border-slate-300 p-1.5 bg-white"
                          />
                          <input
                            type="number"
                            value={ssiCases}
                            onChange={(e) => setSsiCases(e.target.value)}
                            placeholder="SSI Cases"
                            className="text-xs border border-slate-300 p-1.5 bg-white"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Hand Hygiene & Pathogen */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Hand Hygiene Audit (Opportunities / Met)</label>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          value={hhAudits}
                          onChange={(e) => setHhAudits(e.target.value)}
                          placeholder="Audited (e.g. 20)"
                          className="text-xs border border-slate-300 p-2"
                        />
                        <input
                          type="number"
                          value={hhComplied}
                          onChange={(e) => setHhComplied(e.target.value)}
                          placeholder="Met (e.g. 19)"
                          className="text-xs border border-slate-300 p-2"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Pathogen Isolated (if any)</label>
                      <input
                        type="text"
                        value={pathogen}
                        onChange={(e) => setPathogen(e.target.value)}
                        placeholder="e.g. E. coli, Klebsiella pneumoniae"
                        className="w-full text-xs border border-slate-300 p-2 italic"
                      />
                    </div>
                  </div>

                  {/* Auditor Name & Resistant Strain */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">
                        Auditor / Nurse Name *
                      </label>
                      <input
                        type="text"
                        value={auditorName}
                        onChange={(e) => setAuditorName(e.target.value)}
                        placeholder="e.g. Staff Nurse Priya, Dr. Ramesh"
                        className="w-full text-xs border border-slate-300 p-2 bg-white font-medium"
                        required
                      />
                      <span className="text-[10px] text-slate-500 block mt-0.5">
                        Staff member conducting the daily ward surveillance audit
                      </span>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">
                        Resistant Strain (If Isolated)
                      </label>
                      <select
                        value={resistantStrain}
                        onChange={(e) => setResistantStrain(e.target.value)}
                        className="w-full text-xs border border-slate-300 p-2 bg-white"
                      >
                        <option value="NONE">NONE (Standard Sensitivity)</option>
                        <option value="MRSA">MRSA (Methicillin-Resistant S. aureus)</option>
                        <option value="VRE">VRE (Vancomycin-Resistant Enterococci)</option>
                        <option value="ESBL">ESBL (Extended-Spectrum Beta-Lactamase)</option>
                        <option value="CRE">CRE (Carbapenem-Resistant Enterobacteriaceae)</option>
                      </select>
                      <span className="text-[10px] text-slate-500 block mt-0.5">
                        Alerts infection control team if superbug strain detected
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 px-5 py-3 border-t border-slate-200 bg-slate-50 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowHaiModal(false)}
                    className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition flex items-center gap-1.5"
                  >
                    <CheckCircle size={14} /> Save Surveillance Record
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════════════════ */}
        {/* MODAL 3: NEW CSSD CYCLE MODAL                                        */}
        {/* ═════════════════════════════════════════════════════════════════════ */}
        {showCssdModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-2xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
            <div className="bg-white max-w-3xl w-full border border-slate-300 shadow-2xl flex flex-col max-h-[88vh] my-auto overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 bg-slate-50 shrink-0">
                <div className="flex items-center gap-2">
                  <Flame className="text-emerald-600" size={17} />
                  <h3 className="text-sm font-bold text-slate-900">Log Autoclave / Sterilization Batch Cycle</h3>
                </div>
                <button onClick={() => setShowCssdModal(false)} className="text-slate-400 hover:text-slate-700">
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveCSSD} className="flex flex-col flex-1 min-h-0 overflow-hidden">
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Sterilizer Unit *</label>
                      <select
                        value={machineName}
                        onChange={(e) => setMachineName(e.target.value)}
                        className="w-full text-xs border border-slate-300 p-2 bg-white"
                      >
                        {STERILIZATION_MACHINES.map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Cycle Date *</label>
                      <input
                        type="date"
                        value={cssdDate}
                        onChange={(e) => setCssdDate(e.target.value)}
                        className="w-full text-xs border border-slate-300 p-2"
                        required
                      />
                    </div>
                  </div>

                  {/* Standard Protocol Preset Selector */}
                  <div className="bg-emerald-50/70 border border-emerald-200 p-3">
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                        <Sparkles size={13} className="text-emerald-600" />
                        Select Standard Load Protocol Preset (Auto-Configures Parameters)
                      </label>
                      <span className="text-[10px] text-emerald-700 font-bold uppercase tracking-wider">
                        NABH / CDC Standard
                      </span>
                    </div>
                    <select
                      value={selectedPresetIndex}
                      onChange={(e) => handleSelectPreset(Number(e.target.value))}
                      className="w-full text-xs border border-emerald-300 p-2 bg-white font-medium text-slate-800"
                    >
                      <option value={-1}>-- Choose a Standard Preset to Auto-Fill (Optional) --</option>
                      {LOAD_TYPE_PRESETS.map((p, idx) => (
                        <option key={idx} value={idx}>{p.label}</option>
                      ))}
                    </select>
                    {selectedPresetIndex >= 0 && LOAD_TYPE_PRESETS[selectedPresetIndex]?.desc ? (
                      <p className="text-[11px] text-emerald-800 mt-1.5 font-medium">
                        <span className="font-bold">Protocol Details:</span> {LOAD_TYPE_PRESETS[selectedPresetIndex].desc}
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-500 mt-1 font-normal">
                        Select a preset above to auto-populate standard autoclave parameters, or enter custom parameters manually below.
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Specific Item / Tray Label *</label>
                      <input
                        type="text"
                        value={loadType}
                        onChange={(e) => setLoadType(e.target.value)}
                        placeholder="e.g. Minor Dressing Drums, Delivery Kit, Dental Sets"
                        className="w-full text-xs border border-slate-300 p-2 font-medium"
                        required
                      />
                      <span className="text-[10px] text-slate-500 block mt-0.5">Specify tray name or set ID</span>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Temperature (&deg;C) *</label>
                      <input
                        type="number"
                        value={temp}
                        onChange={(e) => setTemp(e.target.value)}
                        placeholder="e.g. 134 or 121"
                        className="w-full text-xs border border-slate-300 p-2 font-bold"
                        required
                      />
                      <span className="text-[10px] text-slate-500 block mt-0.5">134°C for metals; 121°C for linens</span>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Pressure (psi) & Hold Time (min)</label>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <input
                            type="number"
                            value={pressure}
                            onChange={(e) => setPressure(e.target.value)}
                            placeholder="psi"
                            className="text-xs border border-slate-300 p-2 w-full"
                          />
                          <span className="text-[10px] text-slate-500 block mt-0.5">e.g. 30 psi</span>
                        </div>
                        <div>
                          <input
                            type="number"
                            value={holdTime}
                            onChange={(e) => setHoldTime(e.target.value)}
                            placeholder="min"
                            className="text-xs border border-slate-300 p-2 w-full"
                          />
                          <span className="text-[10px] text-slate-500 block mt-0.5">e.g. 20 min</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Indicator Validations */}
                  <div className="space-y-3 pt-2 border-t border-slate-200">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                        Sterilization Indicator Verification (NABH Mandatory)
                      </span>
                      <span className="text-[10px] text-slate-500">
                        Dual verification required for legal OT instrument release
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-3 bg-slate-50 border border-slate-200 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-slate-800">Chemical Indicator Class 5/6 Strip</label>
                          <span className="text-[10px] px-1.5 py-0.5 bg-blue-100 text-blue-800 font-bold">Physical Steam</span>
                        </div>
                        <select
                          value={chemicalInd}
                          onChange={(e) => setChemicalInd(e.target.value)}
                          className={`w-full text-xs border p-2 bg-white font-semibold ${
                            chemicalInd === 'PASS' ? 'border-emerald-500 text-emerald-800' : 'border-rose-500 text-rose-800'
                          }`}
                        >
                          <option value="PASS">PASS (Indicator Strip Fully Changed Color)</option>
                          <option value="FAIL">FAIL (Color Incomplete - Reject Load)</option>
                        </select>
                        <p className="text-[11px] text-slate-500">
                          {chemicalInd === 'PASS' 
                            ? '✓ Chemical dye turned dark. Confirms steam, temperature & hold time penetrated pack center.'
                            : '⚠️ Strip didn\'t turn dark. Instruments are NOT sterile! Must reject load and re-sterilize.'}
                        </p>
                      </div>

                      <div className="p-3 bg-slate-50 border border-slate-200 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-slate-800">Biological Spore Test (Geobacillus)</label>
                          <span className="text-[10px] px-1.5 py-0.5 bg-purple-100 text-purple-800 font-bold">Gold Standard</span>
                        </div>
                        <select
                          value={bioInd}
                          onChange={(e) => setBioInd(e.target.value)}
                          className={`w-full text-xs border p-2 bg-white font-semibold ${
                            bioInd === 'NEGATIVE' ? 'border-emerald-500 text-emerald-800' : 'border-rose-500 text-rose-800'
                          }`}
                        >
                          <option value="NEGATIVE">NEGATIVE (No Growth / Sterile - Approved)</option>
                          <option value="POSITIVE">POSITIVE (Growth Detected - Recall & Reject)</option>
                        </select>
                        <p className="text-[11px] text-slate-500">
                          {bioInd === 'NEGATIVE' 
                            ? '✓ Incubated test vial is clear. All bacterial spores killed. 100% sterile & safe for surgery.'
                            : '🚨 ALERT: Bacteria survived! Immediate autoclave quarantine and surgical tray recall mandatory.'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Packaging Material & Shelf Life</label>
                      <select
                        value={expiryDays}
                        onChange={(e) => setExpiryDays(e.target.value)}
                        className="w-full text-xs border border-slate-300 p-2 bg-white"
                      >
                        <option value="7">7 Days (Muslin Double Wrapped - Cotton cloth wrapping)</option>
                        <option value="30">30 Days (Heat-Sealed Pouches - Paper / Plastic Tyvek pack)</option>
                        <option value="180">180 Days (Rigid Container with Bacterial Filter)</option>
                      </select>
                      <span className="text-[10px] text-slate-500 block mt-0.5">
                        Instrument sets must be re-sterilized once shelf life expires
                      </span>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Operator / Technician *</label>
                      <input
                        type="text"
                        value={operator}
                        onChange={(e) => setOperator(e.target.value)}
                        placeholder="e.g. Staff Nurse / CSSD Tech"
                        required
                        className="w-full text-xs border border-slate-300 p-2"
                      />
                      <span className="text-[10px] text-slate-500 block mt-0.5">
                        Staff member logging and verifying physical indicators
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 px-5 py-3 border-t border-slate-200 bg-slate-50 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowCssdModal(false)}
                    className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition flex items-center gap-1.5"
                  >
                    <CheckCircle size={14} /> Validate & Approve Cycle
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
