'use client';

import React, { useState, useEffect } from 'react';
import { HeartPulse, X, Check, Activity, Thermometer, Wind, Scale } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '@/lib/services/api-client';

interface RecordVitalsModalProps {
  isOpen: boolean;
  onClose: () => void;
  patientId: string;
  patientName: string;
  activeVisitId?: string;
  activeAdmissionId?: string;
  initialVitals?: {
    bloodPressure?: string | null;
    pulseRate?: number | string | null;
    temperature?: number | string | null;
    saturation?: number | string | null;
    weight?: number | string | null;
    height?: number | string | null;
  } | null;
  onSuccess?: () => void;
}

export default function RecordVitalsModal({
  isOpen,
  onClose,
  patientId,
  patientName,
  activeVisitId,
  activeAdmissionId,
  initialVitals,
  onSuccess
}: RecordVitalsModalProps) {
  const [sourceType, setSourceType] = useState<'OP' | 'IP'>(activeAdmissionId ? 'IP' : 'OP');
  const [systolic, setSystolic] = useState('');
  const [diastolic, setDiastolic] = useState('');
  const [pulseRate, setPulseRate] = useState('');
  const [temperature, setTemperature] = useState('');
  const [saturation, setSaturation] = useState('');
  const [respiratoryRate, setRespiratoryRate] = useState('');
  const [notes, setNotes] = useState('');
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Parse initial vitals
  useEffect(() => {
    if (initialVitals) {
      if (initialVitals.bloodPressure) {
        const parts = String(initialVitals.bloodPressure).split('/');
        setSystolic(parts[0] || '');
        setDiastolic(parts[1] || '');
      } else {
        setSystolic('');
        setDiastolic('');
      }
      setPulseRate(initialVitals.pulseRate ? String(initialVitals.pulseRate) : '');
      setTemperature(initialVitals.temperature ? String(initialVitals.temperature) : '');
      setSaturation(initialVitals.saturation ? String(initialVitals.saturation) : '');
      setWeight(initialVitals.weight ? String(initialVitals.weight) : '');
      setHeight(initialVitals.height ? String(initialVitals.height) : '');
    } else {
      setSystolic('');
      setDiastolic('');
      setPulseRate('');
      setTemperature('');
      setSaturation('');
      setWeight('');
      setHeight('');
    }
  }, [initialVitals, isOpen]);

  if (!isOpen) return null;

  // Auto-calculate BMI
  const w = parseFloat(weight);
  const h = parseFloat(height);
  let bmi: number | null = null;
  let bmiCategory = '';
  let bmiColor = 'text-slate-600 bg-slate-100';

  if (!isNaN(w) && !isNaN(h) && h > 0 && w > 0) {
    const hM = h / 100;
    bmi = parseFloat((w / (hM * hM)).toFixed(1));
    if (bmi < 18.5) {
      bmiCategory = 'Underweight';
      bmiColor = 'text-amber-800 bg-amber-100';
    } else if (bmi < 25) {
      bmiCategory = 'Normal';
      bmiColor = 'text-emerald-800 bg-emerald-100';
    } else if (bmi < 30) {
      bmiCategory = 'Overweight';
      bmiColor = 'text-amber-800 bg-amber-100';
    } else {
      bmiCategory = 'Obese';
      bmiColor = 'text-rose-800 bg-rose-100';
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const bp = systolic.trim() && diastolic.trim() ? `${systolic.trim()}/${diastolic.trim()}` : systolic.trim() || diastolic.trim() || null;

      const payload = {
        bloodPressure: bp,
        pulseRate: pulseRate.trim() || null,
        temperature: temperature.trim() || null,
        saturation: saturation.trim() || null,
        respiratoryRate: respiratoryRate.trim() || null,
        notes: notes.trim() || null,
        weight: weight.trim() || null,
        height: height.trim() || null,
        source: sourceType,
        admissionId: sourceType === 'IP' ? (activeAdmissionId || undefined) : undefined,
        visitId: sourceType === 'OP' ? (activeVisitId || undefined) : undefined
      };

      const res: any = await apiClient.post(`/patients/${encodeURIComponent(patientId)}/vitals`, payload);
      const data = res?.data?.success !== undefined ? res.data : res;

      if (data?.success) {
        toast.success(`Vitals recorded for ${patientName} (${sourceType === 'IP' ? 'Inpatient Observation' : 'Outpatient Visit'})`);
        if (onSuccess) onSuccess();
        onClose();
      } else {
        toast.error(data?.error || 'Failed to save vitals');
      }
    } catch (err: any) {
      console.error('Error saving vitals:', err);
      toast.error(err.message || 'Error recording vitals. Please check connection.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150">
      <div className="bg-white rounded-lg shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden my-auto">
        {/* Modal Header */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-blue-700 to-indigo-800 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-white/10 rounded">
              <HeartPulse className="w-5 h-5 text-rose-300" />
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-tight">Record Clinical Vitals</h2>
              <p className="text-[11px] text-blue-100">Patient: <span className="font-semibold text-white">{patientName}</span></p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white p-1 rounded hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Encounter Selection Toggle */}
          <div className="bg-slate-50 p-2 rounded-lg border border-slate-200">
            <label className="text-[11px] font-bold text-slate-700 block mb-1.5 uppercase tracking-wider">
              Encounter Type
            </label>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setSourceType('OP')}
                className={`py-1.5 px-3 rounded font-bold border transition-all ${
                  sourceType === 'OP'
                    ? 'bg-emerald-600 text-white border-emerald-700 shadow-2xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Outpatient (OP) Visit
              </button>
              <button
                type="button"
                onClick={() => setSourceType('IP')}
                className={`py-1.5 px-3 rounded font-bold border transition-all ${
                  sourceType === 'IP'
                    ? 'bg-indigo-600 text-white border-indigo-700 shadow-2xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Inpatient (IP) Stay
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* Blood Pressure */}
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-blue-600" />
                <span>Blood Pressure (mmHg)</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  placeholder="Systolic (e.g. 120)"
                  value={systolic}
                  onChange={(e) => setSystolic(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded text-xs text-slate-800 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500"
                />
                <span className="text-slate-400 font-bold">/</span>
                <input
                  type="number"
                  placeholder="Diastolic (e.g. 80)"
                  value={diastolic}
                  onChange={(e) => setDiastolic(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded text-xs text-slate-800 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <span className="text-[10px] text-slate-400">Normal range: 90/60 – 120/80 mmHg</span>
            </div>

            {/* Pulse Rate */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <HeartPulse className="w-3.5 h-3.5 text-rose-500" />
                <span>Pulse Rate (bpm)</span>
              </label>
              <input
                type="number"
                placeholder="e.g. 72"
                value={pulseRate}
                onChange={(e) => setPulseRate(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded text-xs text-slate-800 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500"
              />
              <span className="text-[10px] text-slate-400">Normal: 60 – 100 bpm</span>
            </div>

            {/* SpO2 Saturation */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Wind className="w-3.5 h-3.5 text-cyan-600" />
                <span>SpO2 Saturation (%)</span>
              </label>
              <input
                type="number"
                placeholder="e.g. 98"
                min="50"
                max="100"
                value={saturation}
                onChange={(e) => setSaturation(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded text-xs text-slate-800 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500"
              />
              <span className="text-[10px] text-slate-400">Normal: 95% – 100%</span>
            </div>

            {/* Respiratory Rate */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Wind className="w-3.5 h-3.5 text-teal-600" />
                <span>Respiratory Rate (/min)</span>
              </label>
              <input
                type="number"
                placeholder="e.g. 18"
                value={respiratoryRate}
                onChange={(e) => setRespiratoryRate(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded text-xs text-slate-800 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500"
              />
              <span className="text-[10px] text-slate-400">Normal: 12 – 20 /min</span>
            </div>

            {/* Temperature */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Thermometer className="w-3.5 h-3.5 text-amber-500" />
                <span>Temperature (°F)</span>
              </label>
              <input
                type="number"
                step="0.1"
                placeholder="e.g. 98.6"
                value={temperature}
                onChange={(e) => setTemperature(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded text-xs text-slate-800 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500"
              />
              <span className="text-[10px] text-slate-400">Normal: 97.5°F – 99.0°F</span>
            </div>

            {/* Weight */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Scale className="w-3.5 h-3.5 text-emerald-600" />
                <span>Weight (kg)</span>
              </label>
              <input
                type="number"
                step="0.1"
                placeholder="e.g. 68.5"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded text-xs text-slate-800 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Height */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">
                Height (cm)
              </label>
              <input
                type="number"
                step="0.1"
                placeholder="e.g. 172"
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded text-xs text-slate-800 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Auto BMI */}
            <div className="space-y-1 flex flex-col justify-end">
              <label className="text-xs font-bold text-slate-700">Calculated BMI</label>
              <div className="h-[34px] flex items-center gap-2 px-3 bg-slate-50 border border-slate-200 rounded">
                <span className="text-xs font-bold text-slate-900">{bmi ? `${bmi} kg/m²` : '—'}</span>
                {bmiCategory && (
                  <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold uppercase ${bmiColor}`}>
                    {bmiCategory}
                  </span>
                )}
              </div>
            </div>

            {/* Notes */}
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-bold text-slate-700">Clinical Observation Notes (Optional)</label>
              <input
                type="text"
                placeholder="e.g. Patient resting comfortably, regular vitals"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded text-xs text-slate-800 focus:bg-white focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Form Actions */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 border border-slate-300 text-slate-700 hover:bg-slate-100 rounded text-xs font-bold transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-bold shadow-xs transition-colors disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Saving...' : 'Save Vitals'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
