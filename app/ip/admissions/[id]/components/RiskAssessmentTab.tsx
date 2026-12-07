'use client';

import React, { useState, useEffect } from 'react';
import {
  AlertTriangle, ShieldAlert, CheckCircle, Activity,
  Clock, Plus, User, FileText, ChevronDown, Check, HelpCircle
} from 'lucide-react';
import { toast } from 'sonner';
import { formatDate } from '@/lib/utils/format';

interface RiskRecord {
  id: string;
  admissionId: string;
  patientId: string;
  assessmentType: 'MORSE_FALL' | 'BRADEN_BEDSORE';
  totalScore: number;
  riskLevel: string;
  details: any;
  interventions: string;
  assessedBy: string;
  assessedAt: string;
}

export default function RiskAssessmentTab({
  admissionId,
  admission
}: {
  admissionId: string;
  admission: any;
}) {
  const [assessments, setAssessments] = useState<RiskRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeForm, setActiveForm] = useState<'MORSE' | 'BRADEN' | null>(null);
  const [saving, setSaving] = useState(false);

  // Morse Fall State
  const [morseHistory, setMorseHistory] = useState(0);
  const [morseSecondary, setMorseSecondary] = useState(0);
  const [morseAid, setMorseAid] = useState(0);
  const [morseIV, setMorseIV] = useState(0);
  const [morseGait, setMorseGait] = useState(0);
  const [morseMental, setMorseMental] = useState(0);
  const [morseInterventions, setMorseInterventions] = useState<string[]>([
    'Yellow Fall Risk Band applied',
    'Bed kept in lowest position with side rails up & locked',
    'Call bell placed within patient reach'
  ]);
  const [morseAssessor, setMorseAssessor] = useState('Staff Nurse');

  // Braden State
  const [bradenSensory, setBradenSensory] = useState(4);
  const [bradenMoisture, setBradenMoisture] = useState(4);
  const [bradenActivity, setBradenActivity] = useState(4);
  const [bradenMobility, setBradenMobility] = useState(4);
  const [bradenNutrition, setBradenNutrition] = useState(3);
  const [bradenFriction, setBradenFriction] = useState(3);
  const [bradenInterventions, setBradenInterventions] = useState<string[]>([
    'Q2H position change schedule initiated',
    'Skin inspection per shift',
    'Adequate hydration & nutritional support'
  ]);
  const [bradenAssessor, setBradenAssessor] = useState('Staff Nurse');

  const fetchAssessments = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/clinical/risk-assessments?admissionId=${admissionId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setAssessments(data.data || []);
        }
      }
    } catch (err) {
      console.error('Failed to load risk assessments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssessments();
  }, [admissionId]);

  // Calculations for Morse
  const morseTotal = morseHistory + morseSecondary + morseAid + morseIV + morseGait + morseMental;
  const getMorseRisk = (score: number) => {
    if (score >= 45) return { level: 'HIGH', label: 'High Fall Risk', color: 'bg-red-50 text-red-700 border-red-300' };
    if (score >= 25) return { level: 'MEDIUM', label: 'Moderate Fall Risk', color: 'bg-amber-50 text-amber-700 border-amber-300' };
    return { level: 'LOW', label: 'Low Fall Risk', color: 'bg-emerald-50 text-emerald-700 border-emerald-300' };
  };
  const morseRisk = getMorseRisk(morseTotal);

  // Calculations for Braden
  const bradenTotal = bradenSensory + bradenMoisture + bradenActivity + bradenMobility + bradenNutrition + bradenFriction;
  const getBradenRisk = (score: number) => {
    if (score <= 9) return { level: 'VERY_HIGH', label: 'Very High Risk (Severe)', color: 'bg-red-100 text-red-800 border-red-400' };
    if (score <= 12) return { level: 'HIGH', label: 'High Risk', color: 'bg-red-50 text-red-700 border-red-300' };
    if (score <= 14) return { level: 'MEDIUM', label: 'Moderate Risk', color: 'bg-amber-50 text-amber-700 border-amber-300' };
    if (score <= 18) return { level: 'LOW', label: 'Mild Risk', color: 'bg-blue-50 text-blue-700 border-blue-300' };
    return { level: 'NONE', label: 'No Risk', color: 'bg-emerald-50 text-emerald-700 border-emerald-300' };
  };
  const bradenRisk = getBradenRisk(bradenTotal);

  const handleSaveMorse = async () => {
    setSaving(true);
    try {
      const payload = {
        admissionId,
        patientId: admission.patientId,
        assessmentType: 'MORSE_FALL',
        totalScore: morseTotal,
        riskLevel: morseRisk.level,
        details: {
          historyOfFalls: morseHistory,
          secondaryDiagnosis: morseSecondary,
          ambulatoryAid: morseAid,
          ivTherapy: morseIV,
          gait: morseGait,
          mentalStatus: morseMental
        },
        interventions: morseInterventions.join('; '),
        assessedBy: morseAssessor
      };

      const res = await fetch('/api/clinical/risk-assessments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to save Morse assessment');

      toast.success('Morse Fall Scale assessment saved successfully');
      setActiveForm(null);
      fetchAssessments();
    } catch (err: any) {
      toast.error(err.message || 'Error saving assessment');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBraden = async () => {
    setSaving(true);
    try {
      const payload = {
        admissionId,
        patientId: admission.patientId,
        assessmentType: 'BRADEN_BEDSORE',
        totalScore: bradenTotal,
        riskLevel: bradenRisk.level,
        details: {
          sensoryPerception: bradenSensory,
          moisture: bradenMoisture,
          activity: bradenActivity,
          mobility: bradenMobility,
          nutrition: bradenNutrition,
          frictionAndShear: bradenFriction
        },
        interventions: bradenInterventions.join('; '),
        assessedBy: bradenAssessor
      };

      const res = await fetch('/api/clinical/risk-assessments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to save Braden assessment');

      toast.success('Braden Bedsore assessment saved successfully');
      setActiveForm(null);
      fetchAssessments();
    } catch (err: any) {
      toast.error(err.message || 'Error saving assessment');
    } finally {
      setSaving(false);
    }
  };

  const latestMorse = assessments.find(a => a.assessmentType === 'MORSE_FALL');
  const latestBraden = assessments.find(a => a.assessmentType === 'BRADEN_BEDSORE');

  return (
    <div className="space-y-6">
      {/* Top Banner / Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Fall Risk Card */}
        <div className="bg-white border border-slate-200 p-5 rounded-none shadow-2xs">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Morse Fall Risk Assessment</h3>
                <p className="text-xs text-slate-500">NABH PSQ.3 Standard: Patient Fall Prevention</p>
              </div>
            </div>
            {latestMorse ? (
              <span className={`text-xs px-2.5 py-1 font-bold border ${getMorseRisk(latestMorse.totalScore).color}`}>
                Score {latestMorse.totalScore} · {getMorseRisk(latestMorse.totalScore).label}
              </span>
            ) : (
              <span className="text-xs px-2.5 py-1 bg-slate-100 text-slate-600 font-bold">
                Pending Assessment
              </span>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>
              {latestMorse ? (
                <>Last assessed by <strong className="text-slate-800">{latestMorse.assessedBy}</strong> on {formatDate(latestMorse.assessedAt)}</>
              ) : (
                'No Morse fall scale completed for this admission'
              )}
            </span>
            <button
              type="button"
              onClick={() => setActiveForm(activeForm === 'MORSE' ? null : 'MORSE')}
              className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition"
            >
              {activeForm === 'MORSE' ? 'Close Assessment' : '+ Assess Fall Risk'}
            </button>
          </div>
        </div>

        {/* Braden Bedsore Card */}
        <div className="bg-white border border-slate-200 p-5 rounded-none shadow-2xs">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-rose-100 text-rose-700 flex items-center justify-center font-bold">
                <ShieldAlert size={20} />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Braden Bedsore Risk Assessment</h3>
                <p className="text-xs text-slate-500">NABH COP.4 Standard: Pressure Ulcer Prevention</p>
              </div>
            </div>
            {latestBraden ? (
              <span className={`text-xs px-2.5 py-1 font-bold border ${getBradenRisk(latestBraden.totalScore).color}`}>
                Score {latestBraden.totalScore}/23 · {getBradenRisk(latestBraden.totalScore).label}
              </span>
            ) : (
              <span className="text-xs px-2.5 py-1 bg-slate-100 text-slate-600 font-bold">
                Pending Assessment
              </span>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>
              {latestBraden ? (
                <>Last assessed by <strong className="text-slate-800">{latestBraden.assessedBy}</strong> on {formatDate(latestBraden.assessedAt)}</>
              ) : (
                'No Braden pressure sore assessment completed'
              )}
            </span>
            <button
              type="button"
              onClick={() => setActiveForm(activeForm === 'BRADEN' ? null : 'BRADEN')}
              className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition"
            >
              {activeForm === 'BRADEN' ? 'Close Assessment' : '+ Assess Bedsore Risk'}
            </button>
          </div>
        </div>
      </div>

      {/* ── Interactive Morse Fall Scale Form ───────────────────── */}
      {activeForm === 'MORSE' && (
        <div className="bg-white border-2 border-amber-400 p-6 rounded-none shadow-md">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <AlertTriangle className="text-amber-600" size={18} />
                Morse Fall Scale Clinical Evaluation
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Evaluates 6 validated physiological risk factors. Score determines nurse fall prevention protocol.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <span className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">Calculated Score</span>
                <div className="text-xl font-black text-slate-900">{morseTotal} <span className="text-xs font-normal text-slate-500">/ 125</span></div>
              </div>
              <span className={`text-xs px-3 py-1.5 font-bold border ${morseRisk.color}`}>
                {morseRisk.label}
              </span>
            </div>
          </div>

          <div className="space-y-4">
            {/* 1. History of Falling */}
            <div className="border border-slate-200 p-3 bg-slate-50">
              <label className="text-xs font-bold text-slate-800 block mb-1">
                1. History of falling (within last 3 months or immediate reason for admission)
              </label>
              <div className="flex gap-4 text-xs font-medium">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="m_hist"
                    checked={morseHistory === 0}
                    onChange={() => setMorseHistory(0)}
                  />
                  <span>No (0 points)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="m_hist"
                    checked={morseHistory === 25}
                    onChange={() => setMorseHistory(25)}
                  />
                  <span className="text-amber-700 font-bold">Yes (25 points)</span>
                </label>
              </div>
            </div>

            {/* 2. Secondary Diagnosis */}
            <div className="border border-slate-200 p-3 bg-slate-50">
              <label className="text-xs font-bold text-slate-800 block mb-1">
                2. Secondary diagnosis (More than one medical diagnosis in chart)
              </label>
              <div className="flex gap-4 text-xs font-medium">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="m_sec"
                    checked={morseSecondary === 0}
                    onChange={() => setMorseSecondary(0)}
                  />
                  <span>No (0 points)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="m_sec"
                    checked={morseSecondary === 15}
                    onChange={() => setMorseSecondary(15)}
                  />
                  <span className="text-amber-700 font-bold">Yes (15 points)</span>
                </label>
              </div>
            </div>

            {/* 3. Ambulatory Aid */}
            <div className="border border-slate-200 p-3 bg-slate-50">
              <label className="text-xs font-bold text-slate-800 block mb-1">
                3. Ambulatory Aid
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs font-medium">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="m_aid"
                    checked={morseAid === 0}
                    onChange={() => setMorseAid(0)}
                  />
                  <span>None / Bed rest / Nurse assist (0)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="m_aid"
                    checked={morseAid === 15}
                    onChange={() => setMorseAid(15)}
                  />
                  <span className="text-amber-700 font-bold">Crutches / Cane / Walker (15)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="m_aid"
                    checked={morseAid === 30}
                    onChange={() => setMorseAid(30)}
                  />
                  <span className="text-red-700 font-bold">Furniture clutching (30)</span>
                </label>
              </div>
            </div>

            {/* 4. IV / Saline Lock */}
            <div className="border border-slate-200 p-3 bg-slate-50">
              <label className="text-xs font-bold text-slate-800 block mb-1">
                4. Intravenous Therapy / Heparin Lock
              </label>
              <div className="flex gap-4 text-xs font-medium">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="m_iv"
                    checked={morseIV === 0}
                    onChange={() => setMorseIV(0)}
                  />
                  <span>No (0 points)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="m_iv"
                    checked={morseIV === 20}
                    onChange={() => setMorseIV(20)}
                  />
                  <span className="text-amber-700 font-bold">Yes (20 points)</span>
                </label>
              </div>
            </div>

            {/* 5. Gait */}
            <div className="border border-slate-200 p-3 bg-slate-50">
              <label className="text-xs font-bold text-slate-800 block mb-1">
                5. Gait / Transferring
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs font-medium">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="m_gait"
                    checked={morseGait === 0}
                    onChange={() => setMorseGait(0)}
                  />
                  <span>Normal / Bed rest / Immobile (0)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="m_gait"
                    checked={morseGait === 10}
                    onChange={() => setMorseGait(10)}
                  />
                  <span className="text-amber-700 font-bold">Weak / Short steps (10)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="m_gait"
                    checked={morseGait === 20}
                    onChange={() => setMorseGait(20)}
                  />
                  <span className="text-red-700 font-bold">Impaired / Loss of balance (20)</span>
                </label>
              </div>
            </div>

            {/* 6. Mental Status */}
            <div className="border border-slate-200 p-3 bg-slate-50">
              <label className="text-xs font-bold text-slate-800 block mb-1">
                6. Mental Status
              </label>
              <div className="flex gap-4 text-xs font-medium">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="m_mental"
                    checked={morseMental === 0}
                    onChange={() => setMorseMental(0)}
                  />
                  <span>Oriented to own ability (0)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="m_mental"
                    checked={morseMental === 15}
                    onChange={() => setMorseMental(15)}
                  />
                  <span className="text-red-700 font-bold">Overestimates ability / Forgets limitations (15)</span>
                </label>
              </div>
            </div>

            {/* Recommended Nursing Interventions */}
            <div className="border border-amber-200 bg-amber-50/50 p-4">
              <label className="text-xs font-bold text-amber-900 block mb-2">
                Mandatory NABH Fall Prevention Interventions to Enforce:
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {[
                  'Yellow Fall Risk Band applied',
                  'Bed kept in lowest position with side rails up & locked',
                  'Call bell placed within patient reach',
                  'Non-skid footwear verified',
                  '1-to-1 assisted ambulation required',
                  'Patient & caregiver educated on fall precautions'
                ].map(item => (
                  <label key={item} className="flex items-center gap-2 cursor-pointer text-slate-800">
                    <input
                      type="checkbox"
                      checked={morseInterventions.includes(item)}
                      onChange={e => {
                        if (e.target.checked) {
                          setMorseInterventions([...morseInterventions, item]);
                        } else {
                          setMorseInterventions(morseInterventions.filter(i => i !== item));
                        }
                      }}
                    />
                    <span>{item}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Assessor info & Save */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-200 flex-wrap gap-3">
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-600">Assessed by:</label>
                <input
                  type="text"
                  value={morseAssessor}
                  onChange={e => setMorseAssessor(e.target.value)}
                  className="border border-slate-300 px-2 py-1 text-xs font-medium w-48"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setActiveForm(null)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveMorse}
                  disabled={saving}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition flex items-center gap-2"
                >
                  <Check size={14} />
                  {saving ? 'Saving...' : 'Save Fall Risk Assessment'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Interactive Braden Bedsore Scale Form ────────────────── */}
      {activeForm === 'BRADEN' && (
        <div className="bg-white border-2 border-rose-400 p-6 rounded-none shadow-md">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <ShieldAlert className="text-rose-600" size={18} />
                Braden Scale for Predicting Pressure Sore Risk
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Evaluates 6 subscales (Sensory, Moisture, Activity, Mobility, Nutrition, Friction). Lower score indicates higher bedsore risk.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <span className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">Calculated Score</span>
                <div className="text-xl font-black text-slate-900">{bradenTotal} <span className="text-xs font-normal text-slate-500">/ 23</span></div>
              </div>
              <span className={`text-xs px-3 py-1.5 font-bold border ${bradenRisk.color}`}>
                {bradenRisk.label}
              </span>
            </div>
          </div>

          <div className="space-y-4">
            {/* 1. Sensory Perception */}
            <div className="border border-slate-200 p-3 bg-slate-50">
              <label className="text-xs font-bold text-slate-800 block mb-1">
                1. Sensory Perception (Ability to respond meaningfully to pressure-related discomfort)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                {[
                  { val: 1, label: '1. Completely Limited' },
                  { val: 2, label: '2. Very Limited' },
                  { val: 3, label: '3. Slightly Limited' },
                  { val: 4, label: '4. No Impairment' }
                ].map(opt => (
                  <label key={opt.val} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="b_sensory"
                      checked={bradenSensory === opt.val}
                      onChange={() => setBradenSensory(opt.val)}
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* 2. Moisture */}
            <div className="border border-slate-200 p-3 bg-slate-50">
              <label className="text-xs font-bold text-slate-800 block mb-1">
                2. Moisture (Degree to which skin is exposed to moisture)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                {[
                  { val: 1, label: '1. Constantly Moist' },
                  { val: 2, label: '2. Very Moist' },
                  { val: 3, label: '3. Occasionally Moist' },
                  { val: 4, label: '4. Rarely Moist' }
                ].map(opt => (
                  <label key={opt.val} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="b_moist"
                      checked={bradenMoisture === opt.val}
                      onChange={() => setBradenMoisture(opt.val)}
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* 3. Activity */}
            <div className="border border-slate-200 p-3 bg-slate-50">
              <label className="text-xs font-bold text-slate-800 block mb-1">
                3. Activity (Degree of physical activity)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                {[
                  { val: 1, label: '1. Bedfast' },
                  { val: 2, label: '2. Chairfast' },
                  { val: 3, label: '3. Walks Occasionally' },
                  { val: 4, label: '4. Walks Frequently' }
                ].map(opt => (
                  <label key={opt.val} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="b_act"
                      checked={bradenActivity === opt.val}
                      onChange={() => setBradenActivity(opt.val)}
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* 4. Mobility */}
            <div className="border border-slate-200 p-3 bg-slate-50">
              <label className="text-xs font-bold text-slate-800 block mb-1">
                4. Mobility (Ability to change and control body position)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                {[
                  { val: 1, label: '1. Completely Immobile' },
                  { val: 2, label: '2. Very Limited' },
                  { val: 3, label: '3. Slightly Limited' },
                  { val: 4, label: '4. No Limitations' }
                ].map(opt => (
                  <label key={opt.val} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="b_mob"
                      checked={bradenMobility === opt.val}
                      onChange={() => setBradenMobility(opt.val)}
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* 5. Nutrition */}
            <div className="border border-slate-200 p-3 bg-slate-50">
              <label className="text-xs font-bold text-slate-800 block mb-1">
                5. Nutrition (Usual food intake pattern)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                {[
                  { val: 1, label: '1. Very Poor' },
                  { val: 2, label: '2. Probably Inadequate' },
                  { val: 3, label: '3. Adequate' },
                  { val: 4, label: '4. Excellent' }
                ].map(opt => (
                  <label key={opt.val} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="b_nutr"
                      checked={bradenNutrition === opt.val}
                      onChange={() => setBradenNutrition(opt.val)}
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* 6. Friction & Shear */}
            <div className="border border-slate-200 p-3 bg-slate-50">
              <label className="text-xs font-bold text-slate-800 block mb-1">
                6. Friction & Shear
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                {[
                  { val: 1, label: '1. Problem (Requires maximum assist)' },
                  { val: 2, label: '2. Potential Problem (Moves feebly)' },
                  { val: 3, label: '3. No Apparent Problem' }
                ].map(opt => (
                  <label key={opt.val} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="b_fric"
                      checked={bradenFriction === opt.val}
                      onChange={() => setBradenFriction(opt.val)}
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Pressure Sore Care Plan */}
            <div className="border border-rose-200 bg-rose-50/50 p-4">
              <label className="text-xs font-bold text-rose-900 block mb-2">
                Mandatory NABH Pressure Sore Prevention Interventions:
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {[
                  'Q2H position change schedule initiated',
                  'Skin inspection per shift (bony prominences)',
                  'Air ripple mattress installed',
                  'Barrier cream applied for moisture protection',
                  'Heel and elbow protectors placed',
                  'High protein nutritional supplement advised'
                ].map(item => (
                  <label key={item} className="flex items-center gap-2 cursor-pointer text-slate-800">
                    <input
                      type="checkbox"
                      checked={bradenInterventions.includes(item)}
                      onChange={e => {
                        if (e.target.checked) {
                          setBradenInterventions([...bradenInterventions, item]);
                        } else {
                          setBradenInterventions(bradenInterventions.filter(i => i !== item));
                        }
                      }}
                    />
                    <span>{item}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Assessor info & Save */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-200 flex-wrap gap-3">
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-600">Assessed by:</label>
                <input
                  type="text"
                  value={bradenAssessor}
                  onChange={e => setBradenAssessor(e.target.value)}
                  className="border border-slate-300 px-2 py-1 text-xs font-medium w-48"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setActiveForm(null)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveBraden}
                  disabled={saving}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition flex items-center gap-2"
                >
                  <Check size={14} />
                  {saving ? 'Saving...' : 'Save Braden Assessment'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Assessment History Log ───────────────────────────────── */}
      <div className="bg-white border border-slate-200 rounded-none shadow-2xs">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <Activity size={16} className="text-blue-600" />
            Clinical Risk Assessment History
          </h3>
          <span className="text-xs text-slate-500 font-medium">
            {assessments.length} record{assessments.length !== 1 ? 's' : ''} logged
          </span>
        </div>

        {assessments.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-xs">
            No risk assessments recorded for this patient yet. Click &quot;+ Assess Fall Risk&quot; or &quot;+ Assess Bedsore Risk&quot; above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                <tr>
                  <th className="px-4 py-3">Date & Time</th>
                  <th className="px-4 py-3">Scale</th>
                  <th className="px-4 py-3">Score & Risk</th>
                  <th className="px-4 py-3">Interventions Enacted</th>
                  <th className="px-4 py-3">Assessor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assessments.map(rec => {
                  const isMorse = rec.assessmentType === 'MORSE_FALL';
                  const riskInfo = isMorse
                    ? getMorseRisk(rec.totalScore)
                    : getBradenRisk(rec.totalScore);

                  return (
                    <tr key={rec.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-slate-800 whitespace-nowrap">
                        {formatDate(rec.assessedAt)}
                      </td>
                      <td className="px-4 py-3 font-bold whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-none border ${isMorse ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-rose-50 text-rose-800 border-rose-200'}`}>
                          {isMorse ? 'Morse Fall Scale' : 'Braden Bedsore Scale'}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`px-2 py-0.5 font-bold border ${riskInfo.color}`}>
                          Score: {rec.totalScore} ({riskInfo.label})
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700 max-w-xl">
                        {rec.interventions ? (
                          <div className="flex flex-wrap gap-1">
                            {rec.interventions.split(';').map((it: string, i: number) => {
                              const trimmed = it.trim();
                              if (!trimmed) return null;
                              return (
                                <span key={i} className="inline-block px-2 py-0.5 bg-slate-100 text-slate-800 rounded-none border border-slate-200 text-[11px] font-medium">
                                  ✓ {trimmed}
                                </span>
                              );
                            })}
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Standard care</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                        {rec.assessedBy}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
