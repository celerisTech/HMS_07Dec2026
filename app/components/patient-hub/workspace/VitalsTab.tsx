'use client';

import { hmsStore } from '@/lib/services/store.service';

import React, { useState, useEffect } from 'react';
import {
  HeartPulse,
  Activity,
  Wind,
  Thermometer,
  Scale,
  Plus,
  RefreshCw,
  Clock,
  ShieldCheck,
  AlertTriangle,
  Bed,
  Stethoscope
} from 'lucide-react';
import apiClient from '@/lib/services/api-client';
import { PatientSummary } from '@/lib/services/patient-hub.service';
import RecordVitalsModal from './RecordVitalsModal';

interface VitalsTabProps {
  patientId: string;
  summary: PatientSummary;
  onRefreshSummary?: () => void;
}

interface VitalRecord {
  id: string;
  source?: 'OP' | 'IP';
  encounterType?: string;
  encounterLabel?: string;
  visitId?: string | null;
  admissionId?: string | null;
  tokenNumber?: number | string | null;
  roomNumber?: string | null;
  bedNumber?: string | null;
  recordedAt: string;
  bloodPressure: string | null;
  pulseRate: string | null;
  temperature: string | null;
  saturation: string | null;
  respiratoryRate?: string | null;
  weight: string | null;
  height: string | null;
  bmi: number | null;
  notes?: string | null;
  doctor: string;
}

export default function VitalsTab({ patientId, summary, onRefreshSummary }: VitalsTabProps) {
  const cached = hmsStore.get<VitalRecord[]>(`patient_vitals_${patientId}`);
  const [vitalsList, setVitalsList] = useState<VitalRecord[]>(cached || []);
  const [loading, setLoading] = useState(!cached);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [filter, setFilter] = useState<'ALL' | 'OP' | 'IP'>('ALL');

  const fetchVitals = async () => {
    if (!cached) setLoading(true);
    try {
      const res: any = await apiClient.get(`/patients/${encodeURIComponent(patientId)}/vitals`);
      const payload = res?.data?.success !== undefined ? res.data : res;
      if (payload?.success && Array.isArray(payload.data)) {
        setVitalsList(payload.data);
        hmsStore.set(`patient_vitals_${patientId}`, payload.data, 180000);
      }
    } catch (err) {
      console.error('Error fetching vitals:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVitals();
  }, [patientId]);

  const opCount = vitalsList.filter(v => v.source === 'OP').length;
  const ipCount = vitalsList.filter(v => v.source === 'IP').length;

  const filteredVitals = vitalsList.filter(v => {
    if (filter === 'OP') return v.source === 'OP';
    if (filter === 'IP') return v.source === 'IP';
    return true;
  });

  const latest = vitalsList[0] || (summary.lastVitals ? {
    id: 'latest',
    source: 'OP' as const,
    encounterType: 'Outpatient Visit',
    encounterLabel: 'OP Visit',
    recordedAt: summary.lastVitals.recordedAt,
    bloodPressure: summary.lastVitals.bloodPressure,
    pulseRate: summary.lastVitals.pulseRate ? String(summary.lastVitals.pulseRate) : null,
    temperature: summary.lastVitals.temperature ? String(summary.lastVitals.temperature) : null,
    saturation: summary.lastVitals.saturation ? String(summary.lastVitals.saturation) : null,
    weight: summary.lastVitals.weight ? String(summary.lastVitals.weight) : null,
    height: summary.lastVitals.height ? String(summary.lastVitals.height) : null,
    bmi: null,
    doctor: summary.today?.doctor?.name || 'Attending Staff'
  } : null);

  const handleModalSuccess = () => {
    fetchVitals();
    if (onRefreshSummary) onRefreshSummary();
  };

  return (
    <div className="space-y-4">
      {/* Vitals Actions Header */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <HeartPulse className="w-4 h-4 text-rose-500" />
            <span>Clinical Vitals & Triage Monitoring</span>
            {latest?.source && (
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                latest.source === 'IP'
                  ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
              }`}>
                Latest: {latest.source === 'IP' ? 'IP Observation' : 'OP Consultation'}
              </span>
            )}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Biometric assessment and vital sign tracking across Outpatient Visits and Inpatient (IP) stays.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchVitals}
            disabled={loading}
            className="p-1.5 text-slate-500 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded border border-slate-300 transition-colors"
            title="Refresh vitals records"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-bold shadow-2xs transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Record New Vitals</span>
          </button>
        </div>
      </div>

      {/* Latest Vitals Visual Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        {/* Blood Pressure */}
        <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <Activity className="w-3 h-3 text-blue-600" />
              BP
            </span>
            <span className="w-2 h-2 rounded-full bg-blue-500" />
          </div>
          <div className="my-2">
            <div className="text-lg font-black text-slate-900 leading-none">
              {latest?.bloodPressure || '—'}
            </div>
            <span className="text-[10px] text-slate-400 font-medium">mmHg</span>
          </div>
          <div className="text-[10px] text-slate-500 font-semibold bg-slate-50 px-1.5 py-0.5 rounded text-center">
            {latest?.bloodPressure ? 'Target: <120/80' : 'Not recorded'}
          </div>
        </div>

        {/* Pulse Rate */}
        <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <HeartPulse className="w-3 h-3 text-rose-500" />
              Pulse
            </span>
            <span className="w-2 h-2 rounded-full bg-rose-500" />
          </div>
          <div className="my-2">
            <div className="text-lg font-black text-slate-900 leading-none">
              {latest?.pulseRate || '—'}
            </div>
            <span className="text-[10px] text-slate-400 font-medium">bpm</span>
          </div>
          <div className="text-[10px] text-slate-500 font-semibold bg-slate-50 px-1.5 py-0.5 rounded text-center">
            {latest?.pulseRate ? '60 - 100 bpm' : 'Not recorded'}
          </div>
        </div>

        {/* SpO2 Saturation */}
        <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <Wind className="w-3 h-3 text-cyan-600" />
              SpO2
            </span>
            <span className="w-2 h-2 rounded-full bg-cyan-500" />
          </div>
          <div className="my-2">
            <div className="text-lg font-black text-slate-900 leading-none">
              {latest?.saturation ? `${latest.saturation}%` : '—'}
            </div>
            <span className="text-[10px] text-slate-400 font-medium">Saturation</span>
          </div>
          <div className="text-[10px] text-slate-500 font-semibold bg-slate-50 px-1.5 py-0.5 rounded text-center">
            {latest?.saturation && Number(latest.saturation) < 95 ? (
              <span className="text-rose-600 font-bold">Low Saturation</span>
            ) : (
              'Normal: ≥95%'
            )}
          </div>
        </div>

        {/* Temperature */}
        <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <Thermometer className="w-3 h-3 text-amber-500" />
              Temp
            </span>
            <span className="w-2 h-2 rounded-full bg-amber-500" />
          </div>
          <div className="my-2">
            <div className="text-lg font-black text-slate-900 leading-none">
              {latest?.temperature ? `${latest.temperature}°F` : '—'}
            </div>
            <span className="text-[10px] text-slate-400 font-medium">Body Temp</span>
          </div>
          <div className="text-[10px] text-slate-500 font-semibold bg-slate-50 px-1.5 py-0.5 rounded text-center">
            {latest?.temperature ? 'Target: 98.6°F' : 'Not recorded'}
          </div>
        </div>

        {/* Weight & Height */}
        <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <Scale className="w-3 h-3 text-emerald-600" />
              Weight
            </span>
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
          </div>
          <div className="my-2">
            <div className="text-lg font-black text-slate-900 leading-none">
              {latest?.weight ? `${latest.weight} kg` : '—'}
            </div>
            <span className="text-[10px] text-slate-400 font-medium">{latest?.height ? `${latest.height} cm` : 'Height: —'}</span>
          </div>
          <div className="text-[10px] text-slate-500 font-semibold bg-slate-50 px-1.5 py-0.5 rounded text-center truncate">
            {latest?.height && latest?.weight ? `${latest.weight}kg / ${latest.height}cm` : 'Biometrics'}
          </div>
        </div>

        {/* Calculated BMI */}
        <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">BMI</span>
            <span className="w-2 h-2 rounded-full bg-purple-500" />
          </div>
          <div className="my-2">
            <div className="text-lg font-black text-slate-900 leading-none">
              {latest?.bmi ? `${latest.bmi}` : '—'}
            </div>
            <span className="text-[10px] text-slate-400 font-medium">kg/m²</span>
          </div>
          <div className="text-[10px] text-slate-700 font-bold bg-slate-50 px-1.5 py-0.5 rounded text-center">
            {latest?.bmi ? (
              latest.bmi < 18.5 ? 'Underweight' : latest.bmi < 25 ? 'Normal' : latest.bmi < 30 ? 'Overweight' : 'Obese'
            ) : (
              '18.5 - 24.9'
            )}
          </div>
        </div>
      </div>

      {/* Filter Tabs for OP vs IP */}
      {vitalsList.length > 0 && (
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs w-fit">
          <button
            type="button"
            onClick={() => setFilter('ALL')}
            className={`px-3 py-1 rounded font-bold transition-all ${
              filter === 'ALL'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Vitals ({vitalsList.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('OP')}
            className={`px-3 py-1 rounded font-bold transition-all flex items-center gap-1.5 ${
              filter === 'OP'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Stethoscope className="w-3.5 h-3.5" />
            <span>OP Consultations ({opCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setFilter('IP')}
            className={`px-3 py-1 rounded font-bold transition-all flex items-center gap-1.5 ${
              filter === 'IP'
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Bed className="w-3.5 h-3.5" />
            <span>IP Inpatient Observations ({ipCount})</span>
          </button>
        </div>
      )}

      {/* Historical Vitals Table */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            <span>
              {filter === 'ALL'
                ? `Vitals History Log (${vitalsList.length} Entries)`
                : filter === 'OP'
                ? `Outpatient Vitals History (${filteredVitals.length} Entries)`
                : `Inpatient Daily Observations (${filteredVitals.length} Entries)`}
            </span>
          </h3>
          <span className="text-[11px] text-slate-500">Chronological clinical log</span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-400 animate-pulse">Loading vitals history...</div>
        ) : filteredVitals.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-xs text-slate-500">
              {filter === 'ALL'
                ? 'No vitals recordings found for this patient.'
                : filter === 'OP'
                ? 'No outpatient vitals recorded.'
                : 'No inpatient daily observations recorded.'}
            </p>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-600 text-white rounded text-xs font-bold hover:bg-blue-700 transition"
            >
              <Plus className="w-3 h-3" />
              <span>Record First Vitals</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-100/75 border-b border-slate-200 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
                <tr className="divide-x divide-slate-200">
                  <th className="px-3 py-2">Date & Time</th>
                  <th className="px-3 py-2 text-center">Encounter / Source</th>
                  <th className="px-3 py-2 text-center">Blood Pressure</th>
                  <th className="px-3 py-2 text-center">Pulse Rate</th>
                  <th className="px-3 py-2 text-center">SpO2</th>
                  <th className="px-3 py-2 text-center">Resp Rate</th>
                  <th className="px-3 py-2 text-center">Temperature</th>
                  <th className="px-3 py-2 text-center">Weight / Height</th>
                  <th className="px-3 py-2 text-center">BMI</th>
                  <th className="px-3 py-2">Clinician / Doctor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-700">
                {filteredVitals.map((rec, i) => {
                  const isIP = rec.source === 'IP';
                  return (
                    <tr key={rec.id || i} className="divide-x divide-slate-100 hover:bg-blue-50/50 transition-colors">
                      <td className="px-3 py-2 whitespace-nowrap font-medium text-slate-900">
                        {new Date(rec.recordedAt).toLocaleString('en-GB', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </td>
                      <td className="px-3 py-2 text-center whitespace-nowrap">
                        {isIP ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-100 text-indigo-900 border border-indigo-200">
                            <Bed className="w-3 h-3 text-indigo-600" />
                            <span>IP Ward {rec.bedNumber ? `· Bed ${rec.bedNumber}` : ''}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-200">
                            <Stethoscope className="w-3 h-3 text-emerald-600" />
                            <span>OP Visit {rec.tokenNumber ? `· Token #${rec.tokenNumber}` : ''}</span>
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-center font-bold text-slate-900">
                        {rec.bloodPressure || '—'}
                      </td>
                      <td className="px-3 py-2 text-center font-semibold">
                        {rec.pulseRate ? `${rec.pulseRate} bpm` : '—'}
                      </td>
                      <td className="px-3 py-2 text-center font-semibold">
                        {rec.saturation ? (
                          <span className={Number(rec.saturation) < 95 ? 'text-rose-600 font-bold' : 'text-slate-900'}>
                            {rec.saturation}%
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-3 py-2 text-center font-semibold">
                        {rec.respiratoryRate ? `${rec.respiratoryRate} /min` : '—'}
                      </td>
                      <td className="px-3 py-2 text-center font-semibold">
                        {rec.temperature ? `${rec.temperature}°F` : '—'}
                      </td>
                      <td className="px-3 py-2 text-center">
                        {[rec.weight ? `${rec.weight}kg` : null, rec.height ? `${rec.height}cm` : null].filter(Boolean).join(' / ') || '—'}
                      </td>
                      <td className="px-3 py-2 text-center font-bold text-slate-900">
                        {rec.bmi ? `${rec.bmi}` : '—'}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-slate-600 font-medium">
                        {rec.doctor}
                        {rec.notes && (
                          <span className="block text-[10px] text-slate-400 italic truncate max-w-[140px]" title={rec.notes}>
                            {rec.notes}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Record Vitals Modal */}
      <RecordVitalsModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        patientId={patientId}
        patientName={summary.patient.name}
        activeVisitId={summary.today?.visitId}
        activeAdmissionId={summary.activeAdmission?.admissionId}
        initialVitals={summary.lastVitals}
        onSuccess={handleModalSuccess}
      />
    </div>
  );
}
