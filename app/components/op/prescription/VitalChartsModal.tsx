'use client';

import React from 'react';
import {
  Activity, Heart, Thermometer, Gauge, ShieldAlert, Save, Loader2
} from 'lucide-react';

export interface VitalChartsModalProps {
  isOpen: boolean;
  onClose: () => void;
  patient: any;
  localVitals: {
    bloodPressure: string;
    pulseRate: string;
    temperature: string;
    saturation: string;
    weight: string;
    height: string;
  };
  setLocalVitals: React.Dispatch<React.SetStateAction<any>>;
  handleSaveVitals: () => void;
  savingVitals: boolean;
  isHighBP: boolean;
  isFever: boolean;
  isLowSpO2: boolean;
  bmi: string | number;
}

export default function VitalChartsModal({
  isOpen,
  onClose,
  patient,
  localVitals,
  setLocalVitals,
  handleSaveVitals,
  savingVitals,
  isHighBP,
  isFever,
  isLowSpO2,
  bmi
}: VitalChartsModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in">
      <div className="bg-white rounded-lg shadow-2xl border border-slate-300 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="bg-[#2bb673] px-4 py-3 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity size={18} />
            <div>
              <h3 className="font-bold text-sm">Patient Vital Charts & Clinical Safety</h3>
              <p className="text-[10px] text-emerald-100">NABH AAC.2 (Assessment of Patient) & MOM.2 (Medication Safety Verification)</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white hover:text-emerald-100 p-1 text-sm font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Patient Demographic Strip */}
        <div className="bg-slate-50 border-b border-slate-200 px-4 py-2 flex items-center justify-between text-xs text-slate-700">
          <div className="flex items-center gap-3">
            <span className="font-bold text-slate-900">{patient?.firstName} {patient?.lastName}</span>
            <span>Gender: <strong>{patient?.gender || '—'}</strong></span>
            <span>Age: <strong>{patient?.age || '—'} yrs</strong></span>
            <span>UHID: <strong>{patient?.patientId || '—'}</strong></span>
          </div>
          <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
            NABH MOM.2 Compliant
          </span>
        </div>

        {/* Body */}
        <div className="p-4 space-y-4 overflow-y-auto text-xs">
          
          {/* Dynamic Alerts Strip */}
          {(isHighBP || isFever || isLowSpO2) && (
            <div className="bg-rose-50 border border-rose-300 rounded p-2.5 space-y-1 text-rose-800">
              <div className="flex items-center gap-1.5 font-bold">
                <ShieldAlert size={14} className="text-rose-600" />
                <span>Clinical Medication Safety Alerts Detected:</span>
              </div>
              <ul className="list-disc list-inside text-[11px] space-y-0.5 pl-1">
                {isHighBP && (
                  <li><strong>Hypertension ({localVitals.bloodPressure} mmHg):</strong> Avoid NSAIDs (Diclofenac/Ibuprofen) without renal monitoring. Consider antihypertensives.</li>
                )}
                {isFever && (
                  <li><strong>Pyrexia / Fever ({localVitals.temperature}°F):</strong> Verify antipyretic dosing (Paracetamol 15mg/kg in pediatrics). Check hydration.</li>
                )}
                {isLowSpO2 && (
                  <li><strong>Hypoxemia (SpO2 {localVitals.saturation}%):</strong> Exercise extreme caution with sedatives and opioids. Assess airway immediately.</li>
                )}
              </ul>
            </div>
          )}

          {/* Vitals Grid with 6 Safety Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            
            {/* Blood Pressure */}
            <div className={`p-2.5 rounded border ${isHighBP ? 'bg-rose-50 border-rose-300' : 'bg-slate-50 border-slate-200'}`}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-bold text-slate-600 uppercase flex items-center gap-1">
                  <Heart size={11} className={isHighBP ? 'text-rose-600' : 'text-slate-500'} /> Blood Pressure
                </span>
                <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${
                  isHighBP ? 'bg-rose-600 text-white' : 'bg-emerald-100 text-emerald-800'
                }`}>
                  {isHighBP ? 'Stage 2 HTN' : 'Normal (120/80)'}
                </span>
              </div>
              <input
                type="text"
                value={localVitals.bloodPressure}
                onChange={(e) => setLocalVitals({ ...localVitals, bloodPressure: e.target.value })}
                placeholder="120/80"
                className="w-full bg-white border border-slate-300 rounded px-2 py-1 font-mono font-bold text-sm text-slate-900"
              />
              <span className="text-[10px] text-slate-500 block mt-0.5">mmHg</span>
            </div>

            {/* Pulse Rate */}
            <div className="p-2.5 rounded border bg-slate-50 border-slate-200">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-bold text-slate-600 uppercase flex items-center gap-1">
                  <Heart size={11} className="text-rose-500" /> Pulse Rate
                </span>
                <span className="text-[9px] font-bold text-slate-500">60 - 100 bpm</span>
              </div>
              <input
                type="text"
                value={localVitals.pulseRate}
                onChange={(e) => setLocalVitals({ ...localVitals, pulseRate: e.target.value })}
                placeholder="72"
                className="w-full bg-white border border-slate-300 rounded px-2 py-1 font-mono font-bold text-sm text-slate-900"
              />
              <span className="text-[10px] text-slate-500 block mt-0.5">beats / min</span>
            </div>

            {/* SpO2 */}
            <div className={`p-2.5 rounded border ${isLowSpO2 ? 'bg-rose-50 border-rose-300' : 'bg-slate-50 border-slate-200'}`}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-bold text-slate-600 uppercase flex items-center gap-1">
                  <Gauge size={11} className={isLowSpO2 ? 'text-rose-600' : 'text-slate-500'} /> Oxygen (SpO2)
                </span>
                <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${
                  isLowSpO2 ? 'bg-rose-600 text-white' : 'bg-emerald-100 text-emerald-800'
                }`}>
                  {isLowSpO2 ? 'Hypoxic (<95%)' : 'Normal (≥95%)'}
                </span>
              </div>
              <input
                type="text"
                value={localVitals.saturation}
                onChange={(e) => setLocalVitals({ ...localVitals, saturation: e.target.value })}
                placeholder="98"
                className="w-full bg-white border border-slate-300 rounded px-2 py-1 font-mono font-bold text-sm text-slate-900"
              />
              <span className="text-[10px] text-slate-500 block mt-0.5">% on room air</span>
            </div>

            {/* Temperature */}
            <div className={`p-2.5 rounded border ${isFever ? 'bg-rose-50 border-rose-300' : 'bg-slate-50 border-slate-200'}`}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-bold text-slate-600 uppercase flex items-center gap-1">
                  <Thermometer size={11} className={isFever ? 'text-rose-600' : 'text-slate-500'} /> Temperature
                </span>
                <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${
                  isFever ? 'bg-rose-600 text-white' : 'bg-emerald-100 text-emerald-800'
                }`}>
                  {isFever ? 'Fever (>99.5°F)' : 'Afebrile (98.6°F)'}
                </span>
              </div>
              <input
                type="text"
                value={localVitals.temperature}
                onChange={(e) => setLocalVitals({ ...localVitals, temperature: e.target.value })}
                placeholder="98.6"
                className="w-full bg-white border border-slate-300 rounded px-2 py-1 font-mono font-bold text-sm text-slate-900"
              />
              <span className="text-[10px] text-slate-500 block mt-0.5">°F</span>
            </div>

            {/* Weight, Height & Calculated BMI */}
            <div className="p-2.5 rounded border bg-slate-50 border-slate-200 col-span-2 md:col-span-1">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-bold text-slate-600 uppercase">Weight & Height</span>
                <span className="text-[9px] font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.2 rounded">
                  BMI: {bmi || '—'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <input
                    type="text"
                    value={localVitals.weight}
                    onChange={(e) => setLocalVitals({ ...localVitals, weight: e.target.value })}
                    placeholder="Weight (kg)"
                    className="w-full bg-white border border-slate-300 rounded px-1.5 py-1 text-xs text-slate-900"
                  />
                  <span className="text-[9px] text-slate-400">kg</span>
                </div>
                <div>
                  <input
                    type="text"
                    value={localVitals.height}
                    onChange={(e) => setLocalVitals({ ...localVitals, height: e.target.value })}
                    placeholder="Height (cm)"
                    className="w-full bg-white border border-slate-300 rounded px-1.5 py-1 text-xs text-slate-900"
                  />
                  <span className="text-[9px] text-slate-400">cm</span>
                </div>
              </div>
            </div>

          </div>

        </div>

        {/* Footer */}
        <div className="bg-slate-100 border-t border-slate-300 px-4 py-2.5 flex items-center justify-between">
          <span className="text-[11px] text-slate-500 italic">
            Changes saved here will sync to the OP Case Sheet and Patient Master.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded text-xs font-semibold cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleSaveVitals}
              disabled={savingVitals}
              className="px-3.5 py-1.5 bg-[#2bb673] hover:bg-[#259b62] text-white rounded text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1"
            >
              {savingVitals ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
              <span>✓ Save & Update Vitals</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
