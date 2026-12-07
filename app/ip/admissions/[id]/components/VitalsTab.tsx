'use client';

import React, { useState, useEffect } from 'react';
import { Activity, Plus, Thermometer, Heart, Wind, Clock, Save, X, Printer, Droplets, ShieldAlert, ArrowUpDown } from 'lucide-react';
import { toast } from 'sonner';
import { hmsStore } from '@/lib/services/store.service';
import { printStandardHospitalForm, FormPatientContext } from '@/lib/reports/form-generator';
import { HospitalHeaderConfig } from '@/lib/reports/hospital-forms-registry';

interface Observation {
    id: string;
    observationDate: string;
    temperature: string | null;
    bloodPressure: string | null;
    pulse: string | null;
    respiratoryRate: string | null;
    spO2: string | null;
    notes: string | null;
    o2FlowRate?: string | null;
    painScore?: string | null;
    urineOutput?: string | null;
    ivFluids?: string | null;
    staffSignature?: string | null;
}

function getVitalStatus(type: string, value: string) {
    const v = parseFloat(value);
    if (isNaN(v)) return 'normal';
    if (type === 'temp') return v > 100.4 ? 'high' : v < 97 ? 'low' : 'normal';
    if (type === 'pulse') return v > 100 ? 'high' : v < 60 ? 'low' : 'normal';
    if (type === 'spo2') return v < 95 ? 'low' : 'normal';
    return 'normal';
}

function VitalBadge({ value, type }: { value: string; type: string }) {
    const status = getVitalStatus(type, value);
    const colors = {
        high: 'text-red-700 bg-red-100 border-red-300',
        low: 'text-amber-700 bg-amber-100 border-amber-300',
        normal: 'text-emerald-700 bg-emerald-100 border-emerald-300'
    };
    if (value === '--' || !value) return <span className="text-slate-300 text-[26px] font-black">—</span>;
    return (
        <span className={`text-[26px] font-black px-2.5 py-0.5 rounded-none border shadow-2xs ${colors[status as keyof typeof colors]}`}>
            {value}
            {status !== 'normal' && (
                <span className="text-[12px] ml-1.5 font-bold uppercase tracking-wider bg-white/80 px-1.5 border border-slate-300">
                    {status}
                </span>
            )}
        </span>
    );
}

function VitalCard({ icon, label, unit, value, type }: { icon: React.ReactNode; label: string; unit: string; value: string; type: string }) {
    return (
        <div className="bg-slate-50 p-3 rounded-none border border-slate-300 shadow-2xs">
            <div className="flex items-center gap-1.5 text-slate-500 mb-1">
                {icon}
                <span className="text-[11px] font-bold uppercase tracking-wider">{label}</span>
                <span className="text-[10px] text-slate-400 font-semibold ml-auto">{unit}</span>
            </div>
            <VitalBadge value={value} type={type} />
        </div>
    );
}

export default function VitalsTab({ admissionId, admission }: { admissionId: string; admission?: any }) {
    const [observations, setObservations] = useState<Observation[]>([]);
    const [showForm, setShowForm] = useState(false);
    const [loading, setLoading] = useState(false);
    const [fetching, setFetching] = useState(true);
    const [hospitalBranding, setHospitalBranding] = useState<HospitalHeaderConfig | undefined>(undefined);
    const [nurses, setNurses] = useState<any[]>([]);

    useEffect(() => {
        // Fetch active nurses only
        fetch('/api/employees?type=NURSE&status=ACTIVE&limit=100')
            .then(r => r.json())
            .then(res => {
                if (res.success && Array.isArray(res.data)) {
                    const onlyNurses = res.data.filter((e: any) => e.employeeType === 'NURSE');
                    setNurses(onlyNurses.length > 0 ? onlyNurses : res.data);
                }
            })
            .catch(() => {});
    }, []);

    const [newVitals, setNewVitals] = useState({
        temperature: '',
        bloodPressure: '',
        pulse: '',
        respiratoryRate: '',
        spO2: '',
        o2FlowRate: '',
        painScore: '0',
        urineOutput: '',
        ivFluids: '',
        staffSignature: '',
        notes: ''
    });

    useEffect(() => {
        fetch('/api/hospital/branding')
            .then(r => r.json())
            .then(res => {
                if (res.success && res.data) {
                    setHospitalBranding({
                        hospitalName: res.data.hospitalName,
                        hospitalTamilName: res.data.hospitalName === 'SARASWATHI HOSPITAL' ? 'சரஸ்வதி மருத்துவமனை' : '',
                        addressLine1: res.data.address || '',
                        addressLine2: '',
                        phone1: res.data.phone || '',
                        phone2: res.data.emergencyPhone || '',
                        email: res.data.email || '',
                        nabhText: res.data.nabhStatus || 'NABH PRE-ACCREDITED',
                        tagline: res.data.subTitle || '',
                        logoUrl: res.data.logoUrl || ''
                    });
                }
            })
            .catch(() => {});
    }, []);

    const fetchObservations = async () => {
        const cacheKey = `vitals_${admissionId}`;
        const hasCache = !!hmsStore.get(cacheKey);

        if (!hasCache) setFetching(true);

        try {
            const res = await fetch(`/api/ip/admissions/${admissionId}/observations`);
            if (res.ok) {
                const data = await res.json();
                setObservations(Array.isArray(data) ? data : []);
                hmsStore.set(cacheKey, data, 60000); // 1 min TTL
            }
        } catch (e) {
            console.error(e);
        } finally {
            setFetching(false);
        }
    };

    useEffect(() => {
        const cached = hmsStore.get<Observation[]>(`vitals_${admissionId}`);
        if (cached) {
            setObservations(cached);
            setFetching(false);
        }
        fetchObservations();
    }, [admissionId]);

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            const res = await fetch(`/api/ip/admissions/${admissionId}/observations`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...newVitals, observationDate: new Date().toISOString() }),
            });
            if (res.ok) {
                setShowForm(false);
                setNewVitals({
                    temperature: '',
                    bloodPressure: '',
                    pulse: '',
                    respiratoryRate: '',
                    spO2: '',
                    o2FlowRate: '',
                    painScore: '0',
                    urineOutput: '',
                    ivFluids: '',
                    staffSignature: '',
                    notes: ''
                });
                fetchObservations();
                toast.success('Vitals recorded successfully');
            } else {
                toast.error('Failed to record vitals');
            }
        } catch (e) {
            console.error(e);
            toast.error('Network error saving vitals');
        } finally {
            setLoading(false);
        }
    };

    const buildPatientContext = (): FormPatientContext => {
        return {
            patientName: `${admission?.patient?.firstName || ''} ${admission?.patient?.lastName || ''}`.trim() || 'Patient',
            age: admission?.patient?.age,
            gender: admission?.patient?.gender,
            uhid: admission?.patient?.patientId,
            ipNo: admission?.admissionNumber || admission?.id,
            wardRoom: `${admission?.ward?.wardName || 'Ward'} / Room ${admission?.roomNumber || ''} Bed ${admission?.bedNumber || ''}`,
            consultantName: admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Dr. In-Charge',
            date: new Date().toLocaleDateString('en-GB'),
            diagnosis: admission?.diagnosis || ''
        };
    };

    const handlePrintHourlyVitals = () => {
        try {
            printStandardHospitalForm({
                formCode: 'RH/010',
                context: buildPatientContext(),
                hospitalConfig: hospitalBranding,
                customData: {
                    observations
                }
            });
            toast.success('Printing RH/010: Hourly Vitals Record');
        } catch (err: any) {
            toast.error('Print failed: ' + err.message);
        }
    };

    const handlePrintTprChart = () => {
        try {
            printStandardHospitalForm({
                formCode: 'RH/011',
                context: buildPatientContext(),
                hospitalConfig: hospitalBranding,
                customData: {
                    observations,
                    admissionDay: 'Active Stay'
                }
            });
            toast.success('Printing RH/011: TPR Vitals Chart');
        } catch (err: any) {
            toast.error('Print failed: ' + err.message);
        }
    };

    const latest = observations[0];

    return (
        <div className="space-y-5">
            {/* Top Bar with Print Replica & New Entry Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 border border-slate-300 shadow-2xs">
                <div>
                    <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                        <Activity className="text-blue-600" size={17} /> Bedside Vitals & Intensive Clinical Monitoring
                    </h3>
                    <p className="text-xs text-slate-500">
                        NABH Standard Bedside Charting &bull; Generates exact printable PDF replicas (RH/010 & RH/011) without handwriting
                    </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    <button
                        onClick={handlePrintHourlyVitals}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-none text-xs font-bold transition cursor-pointer shadow-2xs"
                        title="Print exact replica of RH/010 Hourly Vitals Record"
                    >
                        <Printer size={14} className="text-slate-600" /> Print Hourly Vitals (RH/010)
                    </button>

                    <button
                        onClick={handlePrintTprChart}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-none text-xs font-bold transition cursor-pointer shadow-2xs"
                        title="Print exact replica of RH/011 Graphic TPR Vitals Chart"
                    >
                        <Printer size={14} className="text-slate-600" /> Print TPR Chart (RH/011)
                    </button>

                    {!showForm && (
                        <button
                            onClick={() => setShowForm(true)}
                            className="flex items-center gap-1.5 bg-blue-600 text-white px-4 py-1.5 rounded-none text-xs font-bold hover:bg-blue-700 transition shadow-2xs border border-blue-700 cursor-pointer"
                        >
                            <Plus size={15} /> Record Vitals
                        </button>
                    )}
                </div>
            </div>

            {/* Add Form */}
            {showForm && (
                <form onSubmit={handleSave} className="bg-white rounded-none border border-slate-300 shadow-2xs overflow-hidden">
                    <div className="bg-slate-200/90 px-4 py-2.5 border-b border-slate-300 flex items-center justify-between">
                        <h3 className="font-bold text-[14px] text-slate-900 uppercase tracking-wider">
                            Record Hourly Bedside Observation
                        </h3>
                        <button type="button" onClick={() => setShowForm(false)} className="w-7 h-7 flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-300 rounded-none border border-slate-300 transition-colors cursor-pointer">
                            <X size={15} />
                        </button>
                    </div>
                    <div className="p-4 space-y-4">
                        {/* Primary Vitals Row */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
                            {[
                                { key: 'temperature', label: 'Temperature (°F)', placeholder: '98.6', presets: ['98.4', '98.6', '100.2'] },
                                { key: 'bloodPressure', label: 'Blood Pressure', placeholder: '120/80', presets: ['120/80', '130/90', '110/70'] },
                                { key: 'pulse', label: 'Pulse (bpm)', placeholder: '72', presets: ['72', '80', '90'] },
                                { key: 'respiratoryRate', label: 'Resp. Rate (/min)', placeholder: '16', presets: ['16', '18', '20'] },
                                { key: 'spO2', label: 'SpO2 (%)', placeholder: '98', presets: ['96', '98', '100'] },
                            ].map(f => (
                                <div key={f.key} className="space-y-1.5 bg-slate-50 p-2.5 border border-slate-300 rounded-none">
                                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">{f.label}</label>
                                    <input
                                        type="text"
                                        placeholder={f.placeholder}
                                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-[13px] font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500 transition-all"
                                        value={(newVitals as any)[f.key]}
                                        onChange={e => setNewVitals({ ...newVitals, [f.key]: e.target.value })}
                                    />
                                    <div className="flex flex-wrap gap-1">
                                        {f.presets.map(p => (
                                             <button
                                                key={p}
                                                type="button"
                                                onClick={() => setNewVitals({ ...newVitals, [f.key]: p })}
                                                className="text-[10px] px-1.5 py-0.5 bg-white text-slate-700 rounded-none hover:bg-slate-200 transition-colors border border-slate-300 font-bold"
                                            >
                                                {p}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Extended ICU & Ward Monitoring Parameters (RH/010) */}
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                            <div className="space-y-1 bg-slate-50 p-2.5 border border-slate-300">
                                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">O2 Flow Rate (L/min)</label>
                                <input
                                    type="text"
                                    placeholder="e.g., Room Air / 2 L/min"
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                    value={newVitals.o2FlowRate}
                                    onChange={e => setNewVitals({ ...newVitals, o2FlowRate: e.target.value })}
                                />
                            </div>

                            <div className="space-y-1 bg-slate-50 p-2.5 border border-slate-300">
                                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">Pain Score (0 - 10)</label>
                                <select
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                    value={newVitals.painScore}
                                    onChange={e => setNewVitals({ ...newVitals, painScore: e.target.value })}
                                >
                                    <option value="0">0 - No Pain (Comfortable)</option>
                                    <option value="2">2 - Mild (Hurts Little)</option>
                                    <option value="4">4 - Moderate (Hurts Bit More)</option>
                                    <option value="6">6 - Severe (Hurts Even More)</option>
                                    <option value="8">8 - Very Severe</option>
                                    <option value="10">10 - Worst Possible Pain</option>
                                </select>
                            </div>

                            <div className="space-y-1 bg-slate-50 p-2.5 border border-slate-300">
                                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">Urine Output (ml)</label>
                                <input
                                    type="text"
                                    placeholder="e.g., 200 ml"
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                    value={newVitals.urineOutput}
                                    onChange={e => setNewVitals({ ...newVitals, urineOutput: e.target.value })}
                                />
                            </div>

                            <div className="space-y-1 bg-slate-50 p-2.5 border border-slate-300">
                                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">Staff Nurse (Recorded By)</label>
                                <select
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                                    value={newVitals.staffSignature}
                                    onChange={e => setNewVitals({ ...newVitals, staffSignature: e.target.value })}
                                >
                                    <option value="">Select Staff Nurse...</option>
                                    {nurses.map(n => {
                                        const nurseFull = `${n.firstName} ${n.lastName || ''}`.trim();
                                        return (
                                            <option key={n.id} value={nurseFull}>
                                                {nurseFull} (Staff Nurse)
                                            </option>
                                        );
                                    })}
                                    <option value="Staff Nurse">Staff Nurse / Duty Nurse</option>
                                </select>
                            </div>
                        </div>

                        {/* IV Fluids & Notes */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                                    IV Fluids / Intake Details
                                </label>
                                <input
                                    type="text"
                                    placeholder="e.g., Normal Saline 500ml @ 75 ml/hr"
                                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-none text-xs font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                    value={newVitals.ivFluids}
                                    onChange={e => setNewVitals({ ...newVitals, ivFluids: e.target.value })}
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                                    Clinical Examination Notes / Remarks
                                </label>
                                <input
                                    type="text"
                                    placeholder="e.g., Chest clear, abdomen soft, breathing comfortable"
                                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-none text-xs font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                    value={newVitals.notes}
                                    onChange={e => setNewVitals({ ...newVitals, notes: e.target.value })}
                                />
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 border border-slate-300 rounded-none text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 cursor-pointer">
                                Cancel
                            </button>
                            <button type="submit" disabled={loading} className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-none text-xs font-bold hover:bg-blue-700 disabled:opacity-50 cursor-pointer shadow-2xs">
                                <Save size={14} /> {loading ? 'Saving...' : 'Save Bedside Vitals'}
                            </button>
                        </div>
                    </div>
                </form>
            )}

            {/* Latest Vitals Panel */}
            {latest && (
                <div className="bg-white rounded-none border border-slate-300 shadow-2xs overflow-hidden">
                    <div className="bg-slate-200/90 px-4 py-2 border-b border-slate-300 flex items-center justify-between">
                        <h3 className="font-bold text-xs text-slate-900 uppercase tracking-wider">Latest Bedside Reading</h3>
                        <span className="text-xs text-slate-600 font-semibold flex items-center gap-1.5">
                            <Clock size={13} className="text-slate-500" /> {new Date(latest.observationDate).toLocaleString()}
                        </span>
                    </div>
                    <div className="p-4 space-y-3">
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                            <VitalCard icon={<Thermometer size={16} />} label="Temperature" unit="°F" value={latest.temperature || '--'} type="temp" />
                            <VitalCard icon={<Heart size={16} />} label="Blood Pressure" unit="mmHg" value={latest.bloodPressure || '--'} type="bp" />
                            <VitalCard icon={<Activity size={16} />} label="Pulse" unit="bpm" value={latest.pulse || '--'} type="pulse" />
                            <VitalCard icon={<Wind size={16} />} label="Respiratory" unit="/min" value={latest.respiratoryRate || '--'} type="resp" />
                            <VitalCard icon={<Activity size={16} />} label="SpO2" unit="%" value={latest.spO2 || '--'} type="spo2" />
                        </div>
                        {(latest.notes || latest.o2FlowRate || latest.painScore || latest.urineOutput) && (
                            <div className="text-xs text-slate-700 bg-slate-50 rounded-none px-3.5 py-2 border border-slate-300 flex flex-wrap gap-4 items-center">
                                {latest.o2FlowRate && <span><strong>O2 Flow:</strong> {latest.o2FlowRate}</span>}
                                {latest.painScore && <span><strong>Pain Score:</strong> {latest.painScore}/10</span>}
                                {latest.urineOutput && <span><strong>Urine:</strong> {latest.urineOutput}</span>}
                                {latest.notes && <span><strong>Notes:</strong> {latest.notes}</span>}
                                {latest.staffSignature && <span className="ml-auto font-bold text-slate-900">Recorded by: {latest.staffSignature}</span>}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* History Table */}
            {observations.length > 0 && (
                <div className="bg-white rounded-none border border-slate-300 shadow-2xs overflow-hidden">
                    <div className="bg-slate-200/90 px-4 py-2 border-b border-slate-300 flex items-center justify-between">
                        <div>
                            <h3 className="font-bold text-xs text-slate-900 uppercase tracking-wider">
                                Hourly Monitoring Log (RH/010 Specification)
                            </h3>
                            <p className="text-[11px] text-slate-600 font-medium">{observations.length} readings recorded</p>
                        </div>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse divide-x divide-slate-200 text-xs">
                            <thead className="bg-[#f8fafc] border-b border-slate-300 divide-x divide-slate-200 font-bold text-[#b45309] text-[11px] uppercase tracking-wider select-none sticky top-0 z-10 shadow-2xs">
                                <tr>
                                    <th className="px-2.5 py-2.5 w-10 text-center whitespace-nowrap">
                                        <div className="flex items-center justify-center gap-0.5">
                                            <span>#</span>
                                            <ArrowUpDown size={8} className="opacity-40" />
                                        </div>
                                    </th>
                                    <th className="px-2.5 py-2.5 min-w-[140px] whitespace-nowrap">
                                        <div className="flex items-center gap-1">
                                            <span>Date / Time</span>
                                            <ArrowUpDown size={8} className="opacity-40" />
                                        </div>
                                    </th>
                                    <th className="px-2.5 py-2.5 text-center min-w-[80px] whitespace-nowrap">Temp (°F)</th>
                                    <th className="px-2.5 py-2.5 text-center min-w-[100px] whitespace-nowrap">BP (mmHg)</th>
                                    <th className="px-2.5 py-2.5 text-center min-w-[85px] whitespace-nowrap">Pulse</th>
                                    <th className="px-2.5 py-2.5 text-center min-w-[80px] whitespace-nowrap">Resp</th>
                                    <th className="px-2.5 py-2.5 text-center min-w-[80px] whitespace-nowrap">SpO2</th>
                                    <th className="px-2.5 py-2.5 text-center min-w-[80px] whitespace-nowrap">Pain</th>
                                    <th className="px-2.5 py-2.5 text-center min-w-[90px] whitespace-nowrap">Urine (ml)</th>
                                    <th className="px-2.5 py-2.5 min-w-[180px] whitespace-nowrap">Remarks / Notes</th>
                                    <th className="px-2.5 py-2.5 text-center min-w-[100px] whitespace-nowrap">Staff</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 bg-white">
                                {observations.map((obs: Observation, idx: number) => {
                                    const isMint = idx % 2 === 0;
                                    return (
                                        <tr key={obs.id} className={`divide-x divide-slate-200 transition-colors ${isMint ? 'bg-[#eef8f1] hover:bg-[#e4f4e8]' : 'bg-white hover:bg-slate-50'}`}>
                                            <td className="px-2.5 py-2 text-center font-mono font-bold text-slate-500">
                                                {idx + 1}
                                            </td>
                                            <td className="px-2.5 py-2 text-slate-800 font-semibold whitespace-nowrap">
                                                {new Date(obs.observationDate).toLocaleString()}
                                            </td>
                                            <td className="px-2.5 py-2 text-center font-bold">{obs.temperature || '—'}</td>
                                            <td className="px-2.5 py-2 text-center font-bold">{obs.bloodPressure || '—'}</td>
                                            <td className="px-2.5 py-2 text-center font-bold">{obs.pulse || '—'}</td>
                                            <td className="px-2.5 py-2 text-center">{obs.respiratoryRate || '—'}</td>
                                            <td className="px-2.5 py-2 text-center font-bold text-emerald-700">{obs.spO2 ? `${obs.spO2}%` : '—'}</td>
                                            <td className="px-2.5 py-2 text-center">{obs.painScore ? `${obs.painScore}/10` : '—'}</td>
                                            <td className="px-2.5 py-2 text-center">{obs.urineOutput || '—'}</td>
                                            <td className="px-2.5 py-2 text-slate-700">{obs.notes || '—'}</td>
                                            <td className="px-2.5 py-2 text-center font-medium text-slate-600">{obs.staffSignature || 'Staff'}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}
