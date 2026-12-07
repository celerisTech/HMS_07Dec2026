import React, { useState, useEffect } from 'react';
import {
  Plus, Trash2, RefreshCw, AlertCircle, Check, ArrowUpDown,
  FileText, ShieldAlert, AlertTriangle, CheckCircle, Zap, ShieldCheck
} from 'lucide-react';
import { resolvePatientClinicalContext } from '@/lib/clinical/patient-clinical-context';
import { cleanChiefComplaints, extractLastOpClinicalData, extractLastOpPrescriptions } from '../getInitialFormDefaults';
import { OnExaminationAndVitalsSection, SystemicExaminationSection } from '../OPExamAndSystemicSection';
import { toast } from 'sonner';

export interface RH008NurseInitialAssessmentViewProps {
  data: Record<string, any>;
  updateField: (key: string, value: any) => void;
  setData: React.Dispatch<React.SetStateAction<Record<string, any>>>;
  admission: any;
}

export default function RH008NurseInitialAssessmentView({
  data,
  updateField,
  setData,
  admission
}: RH008NurseInitialAssessmentViewProps) {

  const toggleCheck = (key: string) => {
    setData(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const getPainColorClass = (score: number, isSelected: boolean) => {
    if (isSelected) {
      if (score === 0) return 'bg-[#15803d] text-white ring-2 ring-emerald-400 font-black shadow-md scale-105';
      if (score <= 2) return 'bg-[#22c55e] text-white ring-2 ring-emerald-400 font-black shadow-md scale-105';
      if (score <= 4) return 'bg-[#84cc16] text-slate-900 ring-2 ring-lime-400 font-black shadow-md scale-105';
      if (score <= 6) return 'bg-[#eab308] text-slate-900 ring-2 ring-amber-400 font-black shadow-md scale-105';
      if (score <= 8) return 'bg-[#ea580c] text-white ring-2 ring-orange-400 font-black shadow-md scale-105';
      return 'bg-[#991b1b] text-white ring-2 ring-red-400 font-black shadow-md scale-105';
    }
    if (score === 0) return 'bg-[#15803d]/80 text-white hover:bg-[#15803d]';
    if (score <= 2) return 'bg-[#22c55e]/80 text-white hover:bg-[#22c55e]';
    if (score <= 4) return 'bg-[#84cc16]/80 text-slate-900 hover:bg-[#84cc16]';
    if (score <= 6) return 'bg-[#eab308]/80 text-slate-900 hover:bg-[#eab308]';
    if (score <= 8) return 'bg-[#ea580c]/80 text-white hover:bg-[#ea580c]';
    return 'bg-[#991b1b]/80 text-white hover:bg-[#991b1b]';
  };

      const priorMeds: any[] = Array.isArray(data.priorMedications) ? data.priorMedications : [];

      const handleAddPriorMed = () => {
        const next = [
          ...priorMeds,
          { slNo: priorMeds.length + 1, medication: '', dosage: '', frequency: '' }
        ];
        updateField('priorMedications', next);
      };

      const handleRemovePriorMed = (index: number) => {
        const next = priorMeds.filter((_, i) => i !== index).map((m, idx) => ({ ...m, slNo: idx + 1 }));
        updateField('priorMedications', next);
      };

      const handleUpdatePriorMed = (index: number, field: string, val: string) => {
        const next = [...priorMeds];
        next[index] = { ...next[index], [field]: val };
        updateField('priorMedications', next);
      };

      const handleSetAllADLIndependent = () => {
        setData(prev => ({
          ...prev,
          adlBathing: 'Independent',
          adlDressing: 'Independent',
          adlEating: 'Independent',
          adlStairClimbing: 'Independent',
          adlToiletUse: 'Independent',
          adlMobilization: 'Independent'
        }));
      };

      const clinicalContext = resolvePatientClinicalContext(admission);
      const latestOpVisit = Array.isArray(admission?.patient?.opVisits) && admission.patient.opVisits.length > 0
        ? admission.patient.opVisits[0]
        : null;

      const handlePrefillFromAdmission = () => {
        const p = admission?.patient;
        const v = admission?.vitals || {};
        const lastOp = extractLastOpClinicalData(admission);
        setData(prev => ({
          ...prev,
          ...Object.fromEntries(
            Object.entries(lastOp).filter(([k, val]) => {
              if (val === undefined || val === null || val === '' || val === false) return false;
              const existing = prev[k];
              return existing === undefined || existing === null || existing === '' || existing === false;
            })
          ),
          dateAdmitted: prev.dateAdmitted || (admission?.admissionDate ? new Date(admission.admissionDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]),
          timeAdmitted: prev.timeAdmitted || new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' }),
          arrivalMode: prev.arrivalMode || 'Walking',
          accompanyingPerson: prev.accompanyingPerson || p?.guardianName || '',
          relation: prev.relation || p?.guardianRelationship || '',
          pastSurgicalHistory: prev.pastSurgicalHistory || clinicalContext.pastSurgeriesDisplay || 'None',
          presentComplaints: cleanChiefComplaints(prev.presentComplaints || admission?.chiefComplaint || admission?.notes || ''),
          personalHistory: prev.personalHistory || clinicalContext.comorbidities.personalHistorySummary || '',
          familyHistory: prev.familyHistory || clinicalContext.comorbidities.familyHistorySummary || '',
          temp: prev.temp || latestOpVisit?.temperature || (v.temp ? String(v.temp) : '98.6'),
          bp: prev.bp || latestOpVisit?.bloodPressure || (v.bp ? String(v.bp) : '120/80'),
          spo2: prev.spo2 || latestOpVisit?.saturation || (v.spo2 ? String(v.spo2) : '99'),
          pulse: prev.pulse || latestOpVisit?.pulseRate || (v.pulse ? String(v.pulse) : '76'),
          rr: prev.rr || latestOpVisit?.respiratoryRate || (v.rr ? String(v.rr) : '18'),
          painScore: prev.painScore !== undefined && prev.painScore !== '' ? prev.painScore : '0',
          height: prev.height || latestOpVisit?.height || (v.height ? String(v.height) : p?.height ? String(p.height) : ''),
          weight: prev.weight || latestOpVisit?.weight || (v.weight ? String(v.weight) : p?.weight ? String(p.weight) : ''),
          drugAllergy: prev.drugAllergy || p?.allergies || 'No Known Drug Allergies',
          staffName: prev.staffName || 'Staff Nurse'
        }));
      };

      // Inpatient Risk Assessment Helpers & State calculations
      const getMorseRisk = (score: number) => {
        if (score >= 45) return { level: 'HIGH', label: 'High Fall Risk', color: 'bg-red-50 text-red-700 border-red-300' };
        if (score >= 25) return { level: 'MEDIUM', label: 'Moderate Fall Risk', color: 'bg-amber-50 text-amber-700 border-amber-300' };
        return { level: 'LOW', label: 'Low Fall Risk', color: 'bg-emerald-50 text-emerald-700 border-emerald-300' };
      };

      const getBradenRisk = (score: number) => {
        if (score <= 9) return { level: 'VERY_HIGH', label: 'Very High Risk (Severe)', color: 'bg-red-100 text-red-800 border-red-400' };
        if (score <= 12) return { level: 'HIGH', label: 'High Risk', color: 'bg-red-50 text-red-700 border-red-300' };
        if (score <= 14) return { level: 'MEDIUM', label: 'Moderate Risk', color: 'bg-amber-50 text-amber-700 border-amber-300' };
        if (score <= 18) return { level: 'LOW', label: 'Mild Risk', color: 'bg-blue-50 text-blue-700 border-blue-300' };
        return { level: 'NONE', label: 'No Risk', color: 'bg-emerald-50 text-emerald-700 border-emerald-300' };
      };

      const morseTotal = (data.morseHistory ?? 0) + (data.morseSecondary ?? 0) + (data.morseAid ?? 0) + (data.morseIV ?? 0) + (data.morseGait ?? 0) + (data.morseMental ?? 0);
      const bradenTotal = (data.bradenSensory ?? 4) + (data.bradenMoisture ?? 4) + (data.bradenActivity ?? 4) + (data.bradenMobility ?? 4) + (data.bradenNutrition ?? 3) + (data.bradenFriction ?? 3);

      const morseRisk = getMorseRisk(morseTotal);
      const bradenRisk = getBradenRisk(bradenTotal);

      const isMorseComplete = Boolean(data.morseAssessed);
      const isBradenComplete = Boolean(data.bradenAssessed);
      const isRiskAssessmentComplete = isMorseComplete && isBradenComplete;

      useEffect(() => {
        if (!admission?.id) return;
        if (data.morseAssessed && data.bradenAssessed) return;

        fetch(`/api/clinical/risk-assessments?admissionId=${admission.id}`)
          .then(r => r.json())
          .then(res => {
            if (res.success && Array.isArray(res.data) && res.data.length > 0) {
              const m = res.data.find((a: any) => a.assessmentType === 'MORSE_FALL');
              const b = res.data.find((a: any) => a.assessmentType === 'BRADEN_BEDSORE');
              setData(prev => {
                const next = { ...prev };
                if (m && !prev.morseAssessed) {
                  next.morseHistory = m.details?.historyOfFalls ?? prev.morseHistory ?? 0;
                  next.morseSecondary = m.details?.secondaryDiagnosis ?? prev.morseSecondary ?? 0;
                  next.morseAid = m.details?.ambulatoryAid ?? prev.morseAid ?? 0;
                  next.morseIV = m.details?.ivTherapy ?? prev.morseIV ?? 0;
                  next.morseGait = m.details?.gait ?? prev.morseGait ?? 0;
                  next.morseMental = m.details?.mentalStatus ?? prev.morseMental ?? 0;
                  next.morseTotal = m.totalScore ?? prev.morseTotal ?? 0;
                  next.morseRiskLevel = m.riskLevel || prev.morseRiskLevel || 'Low Fall Risk';
                  if (m.interventions) next.morseInterventions = m.interventions.split('; ');
                  if (m.assessedBy) next.morseAssessor = m.assessedBy;
                  next.morseAssessed = true;
                }
                if (b && !prev.bradenAssessed) {
                  next.bradenSensory = b.details?.sensoryPerception ?? prev.bradenSensory ?? 4;
                  next.bradenMoisture = b.details?.moisture ?? prev.bradenMoisture ?? 4;
                  next.bradenActivity = b.details?.activity ?? prev.bradenActivity ?? 4;
                  next.bradenMobility = b.details?.mobility ?? prev.bradenMobility ?? 4;
                  next.bradenNutrition = b.details?.nutrition ?? prev.bradenNutrition ?? 3;
                  next.bradenFriction = b.details?.frictionAndShear ?? prev.bradenFriction ?? 3;
                  next.bradenTotal = b.totalScore ?? prev.bradenTotal ?? 22;
                  next.bradenRiskLevel = b.riskLevel || prev.bradenRiskLevel || 'No Risk';
                  if (b.interventions) next.bradenInterventions = b.interventions.split('; ');
                  if (b.assessedBy) next.bradenAssessor = b.assessedBy;
                  next.bradenAssessed = true;
                }
                return next;
              });
            }
          })
          .catch(() => {});
      }, [admission?.id]);

      const handleSetMorse = (field: string, val: number) => {
        setData(prev => {
          const next = { ...prev, [field]: val };
          const h = field === 'morseHistory' ? val : (next.morseHistory ?? 0);
          const s = field === 'morseSecondary' ? val : (next.morseSecondary ?? 0);
          const a = field === 'morseAid' ? val : (next.morseAid ?? 0);
          const iv = field === 'morseIV' ? val : (next.morseIV ?? 0);
          const g = field === 'morseGait' ? val : (next.morseGait ?? 0);
          const m = field === 'morseMental' ? val : (next.morseMental ?? 0);
          const tot = h + s + a + iv + g + m;
          next.morseTotal = tot;
          next.morseRiskLevel = getMorseRisk(tot).label;
          next.morseAssessed = true;
          if (!Array.isArray(next.morseInterventions) || next.morseInterventions.length === 0) {
            next.morseInterventions = [
              'Bed kept in lowest position with side rails up & locked',
              'Call bell placed within patient reach'
            ];
          }
          return next;
        });
      };

      const handleSetBraden = (field: string, val: number) => {
        setData(prev => {
          const next = { ...prev, [field]: val };
          const se = field === 'bradenSensory' ? val : (next.bradenSensory ?? 4);
          const mo = field === 'bradenMoisture' ? val : (next.bradenMoisture ?? 4);
          const ac = field === 'bradenActivity' ? val : (next.bradenActivity ?? 4);
          const mb = field === 'bradenMobility' ? val : (next.bradenMobility ?? 4);
          const nu = field === 'bradenNutrition' ? val : (next.bradenNutrition ?? 3);
          const fr = field === 'bradenFriction' ? val : (next.bradenFriction ?? 3);
          const tot = se + mo + ac + mb + nu + fr;
          next.bradenTotal = tot;
          next.bradenRiskLevel = getBradenRisk(tot).label;
          next.bradenAssessed = true;
          if (!Array.isArray(next.bradenInterventions) || next.bradenInterventions.length === 0) {
            next.bradenInterventions = [
              'Q2H position change schedule initiated',
              'Adequate hydration & nutritional support'
            ];
          }
          return next;
        });
      };

      const handleToggleMorseIntervention = (item: string) => {
        setData(prev => {
          const current = Array.isArray(prev.morseInterventions) ? prev.morseInterventions : [];
          const nextList = current.includes(item)
            ? current.filter((i: string) => i !== item)
            : [...current, item];
          return { ...prev, morseInterventions: nextList, morseAssessed: true };
        });
      };

      const handleToggleBradenIntervention = (item: string) => {
        setData(prev => {
          const current = Array.isArray(prev.bradenInterventions) ? prev.bradenInterventions : [];
          const nextList = current.includes(item)
            ? current.filter((i: string) => i !== item)
            : [...current, item];
          return { ...prev, bradenInterventions: nextList, bradenAssessed: true };
        });
      };

      return (
        <div className="space-y-4">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-1">
              <span className="h-5 w-5 rounded-full bg-slate-900 text-white font-bold text-[10px] flex items-center justify-center">1</span>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">Page 1: Admission Intake, Baseline Vitals & Prior Medications</h3>
            </div>

            {/* General Intake Details */}
            <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2.5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">Date Admitted *</label>
                  <input
                    type="date"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs font-semibold"
                    value={data.dateAdmitted || ''}
                    onChange={e => updateField('dateAdmitted', e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">Time Admitted *</label>
                  <input
                    type="time"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs font-semibold"
                    value={data.timeAdmitted || ''}
                    onChange={e => updateField('timeAdmitted', e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">Patient Arrival Mode *</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {['Walking', 'Walker', 'Wheel Chair'].map(m => {
                      const active = (data.arrivalMode || 'Walking').toLowerCase() === m.toLowerCase();
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => updateField('arrivalMode', m)}
                          className={`py-1.5 text-center text-xs font-bold rounded border cursor-pointer transition-colors ${
                            active
                              ? 'bg-teal-700 text-white border-teal-700 shadow-sm'
                              : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                          }`}
                        >
                          {m}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">Accompanying Person Name</label>
                  <input
                    type="text"
                    placeholder="Attender / Guardian Name"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs"
                    value={data.accompanyingPerson || ''}
                    onChange={e => updateField('accompanyingPerson', e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">Relation</label>
                  <input
                    type="text"
                    placeholder="e.g., Father, Spouse, Son, Self"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs"
                    value={data.relation || ''}
                    onChange={e => updateField('relation', e.target.value)}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold text-slate-700 uppercase">Past Surgical History</label>
                  {clinicalContext.comorbidities.hasPastSurgeries && (
                    <span className="text-[9.5px] bg-blue-50 text-blue-700 border border-blue-200 font-bold px-1.5 py-0.5 rounded">
                      Surgeries Logged in OP
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  placeholder="e.g., Appendectomy (2018), LSCS (2020), None"
                  className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs font-medium"
                  value={data.pastSurgicalHistory !== undefined ? data.pastSurgicalHistory : (clinicalContext.pastSurgeriesDisplay || '')}
                  onChange={e => updateField('pastSurgicalHistory', e.target.value)}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Present Complaints with Duration *
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g., High fever with chills x 3 days, body pain, decreased oral intake..."
                  className="w-full px-3 py-2 border border-slate-300 rounded text-xs font-medium"
                  value={data.presentComplaints || ''}
                  onChange={e => updateField('presentComplaints', e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase">Personal History</label>
                    {clinicalContext.comorbidities.personalHistorySummary && (
                      <span className="text-[9.5px] bg-blue-50 text-blue-700 border border-blue-200 font-bold px-1.5 py-0.5 rounded">
                        Synced from OP Triage
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    placeholder="e.g., Smoking: No | Alcohol: No | Tobacco Chewer: No"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs font-medium bg-white"
                    value={data.personalHistory !== undefined ? data.personalHistory : (clinicalContext.comorbidities.personalHistorySummary || '')}
                    onChange={e => updateField('personalHistory', e.target.value)}
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase">Family Medical History</label>
                    {clinicalContext.comorbidities.familyHistorySummary && (
                      <span className="text-[9.5px] bg-blue-50 text-blue-700 border border-blue-200 font-bold px-1.5 py-0.5 rounded">
                        Synced from OP Triage
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    placeholder="e.g., Diabetes, Hypertension, None"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs font-medium bg-white"
                    value={data.familyHistory !== undefined ? data.familyHistory : (clinicalContext.comorbidities.familyHistorySummary || '')}
                    onChange={e => updateField('familyHistory', e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Assessment of Vital Signs */}
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Assessment of Vital Signs</h4>
                <span className="text-[10px] text-slate-500 font-semibold">Recorded by Ward Nurse on Bedside Admission</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
                <div className="p-2.5 bg-slate-50 border rounded text-center">
                  <span className="block text-[10px] font-bold text-slate-500 uppercase">Temp (°F)</span>
                  <input
                    type="text"
                    className="w-full text-center font-bold text-xs p-1 border rounded bg-white mt-1"
                    placeholder="98.6"
                    value={data.temp || ''}
                    onChange={e => updateField('temp', e.target.value)}
                  />
                </div>
                <div className="p-2.5 bg-slate-50 border rounded text-center">
                  <span className="block text-[10px] font-bold text-slate-500 uppercase">BP (mmHg)</span>
                  <input
                    type="text"
                    className="w-full text-center font-bold text-xs p-1 border rounded bg-white mt-1"
                    placeholder="120/80"
                    value={data.bp || ''}
                    onChange={e => updateField('bp', e.target.value)}
                  />
                </div>
                <div className="p-2.5 bg-slate-50 border rounded text-center">
                  <span className="block text-[10px] font-bold text-slate-500 uppercase">SpO2 (%)</span>
                  <input
                    type="text"
                    className="w-full text-center font-bold text-xs p-1 border rounded bg-white mt-1"
                    placeholder="99"
                    value={data.spo2 || ''}
                    onChange={e => updateField('spo2', e.target.value)}
                  />
                </div>
                <div className="p-2.5 bg-slate-50 border rounded text-center">
                  <span className="block text-[10px] font-bold text-slate-500 uppercase">Pulse (/mt)</span>
                  <input
                    type="text"
                    className="w-full text-center font-bold text-xs p-1 border rounded bg-white mt-1"
                    placeholder="76"
                    value={data.pulse || ''}
                    onChange={e => updateField('pulse', e.target.value)}
                  />
                </div>
                <div className="p-2.5 bg-slate-50 border rounded text-center">
                  <span className="block text-[10px] font-bold text-slate-500 uppercase">RR (/mt)</span>
                  <input
                    type="text"
                    className="w-full text-center font-bold text-xs p-1 border rounded bg-white mt-1"
                    placeholder="18"
                    value={data.rr || ''}
                    onChange={e => updateField('rr', e.target.value)}
                  />
                </div>
                <div className="p-2.5 bg-slate-50 border rounded text-center">
                  <span className="block text-[10px] font-bold text-slate-500 uppercase">Pain (0-10)</span>
                  <input
                    type="text"
                    className="w-full text-center font-bold text-xs p-1 border rounded bg-white mt-1"
                    placeholder="0"
                    value={data.painScore || ''}
                    onChange={e => updateField('painScore', e.target.value)}
                  />
                </div>
                <div className="p-2.5 bg-slate-50 border rounded text-center">
                  <span className="block text-[10px] font-bold text-slate-500 uppercase">Height (cm)</span>
                  <input
                    type="text"
                    className="w-full text-center font-bold text-xs p-1 border rounded bg-white mt-1"
                    placeholder="165"
                    value={data.height || ''}
                    onChange={e => updateField('height', e.target.value)}
                  />
                </div>
                <div className="p-2.5 bg-slate-50 border rounded text-center">
                  <span className="block text-[10px] font-bold text-slate-500 uppercase">Weight (kg)</span>
                  <input
                    type="text"
                    className="w-full text-center font-bold text-xs p-1 border rounded bg-white mt-1"
                    placeholder="65"
                    value={data.weight || ''}
                    onChange={e => updateField('weight', e.target.value)}
                  />
                </div>
              </div>

              {/* Extended Measurements: Sugar, Head Circumference & Remarks */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-slate-200">
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 uppercase mb-1">Sugar (mg/dl)</label>
                  <input
                    type="text"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs font-semibold"
                    placeholder="e.g. 110"
                    value={data.sugar || ''}
                    onChange={e => updateField('sugar', e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 uppercase mb-1">Head Circumference (cm)</label>
                  <input
                    type="text"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs font-semibold"
                    placeholder="e.g. 52"
                    value={data.headCircumference || ''}
                    onChange={e => updateField('headCircumference', e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 uppercase mb-1">Remarks</label>
                  <input
                    type="text"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs font-medium"
                    placeholder="Clinical remarks / observations..."
                    value={data.vitalsRemarks || ''}
                    onChange={e => updateField('vitalsRemarks', e.target.value)}
                  />
                </div>
              </div>

              {/* OP On Examination, Vitals & Systemic Examination */}
              <div className="pt-3 border-t border-slate-200 space-y-4">
                <OnExaminationAndVitalsSection data={data} updateField={updateField} />
                <SystemicExaminationSection data={data} updateField={updateField} />
              </div>

              {/* Comprehensive Pain Assessment (Wong-Baker / Numeric 0-10 Scale) */}
              <div className="pt-3 border-t border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <h5 className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">Pain Assessment Scale</h5>
                  <span className="text-[10px] text-slate-500 font-semibold">0 = No Pain, 10 = Maximum Pain</span>
                </div>

                {/* Pain Score Bar */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] font-bold text-slate-700">Pain Score :</span>
                    <span className="text-xs font-black text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-300">
                      {data.painScore !== undefined && data.painScore !== '' ? `${data.painScore} / 10` : 'Not Set'}
                    </span>
                  </div>
                  <div className="grid grid-cols-11 gap-1">
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => {
                      const isSelected = String(data.painScore) === String(n);
                      return (
                        <button
                          key={`overall-${n}`}
                          type="button"
                          onClick={() => {
                            updateField('overallPainScore', n);
                            updateField('painScore', n.toString());
                          }}
                          className={`py-2 text-center text-xs font-bold rounded transition-all cursor-pointer ${getPainColorClass(n, isSelected)}`}
                        >
                          {n}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Accessories / Prosthesis */}
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Accessories / Prosthesis</h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { key: 'dentures', label: 'Dentures' },
                  { key: 'hearingAid', label: 'Hearing Aid' },
                  { key: 'eyeglasses', label: 'Eyeglasses' },
                  { key: 'contactLenses', label: 'Contact Lenses' }
                ].map(acc => {
                  const val = data[acc.key] || 'No';
                  const isYes = val === 'Yes';
                  return (
                    <div key={acc.key} className="flex items-center justify-between p-2.5 bg-slate-50 border rounded">
                      <span className="text-xs font-bold text-slate-700">{acc.label}</span>
                      <div className="inline-flex rounded-md shadow-xs">
                        <button
                          type="button"
                          onClick={() => updateField(acc.key, 'Yes')}
                          className={`px-2.5 py-1 text-[11px] font-bold rounded-l border cursor-pointer ${
                            isYes ? 'bg-amber-600 text-white border-amber-600' : 'bg-white text-slate-600 border-slate-300'
                          }`}
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          onClick={() => updateField(acc.key, 'No')}
                          className={`px-2.5 py-1 text-[11px] font-bold rounded-r border-t border-b border-r cursor-pointer ${
                            !isYes ? 'bg-slate-700 text-white border-slate-700' : 'bg-white text-slate-600 border-slate-300'
                          }`}
                        >
                          No
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Medication Prior to Admission & Drug Allergy (Compact Single Box) */}
            <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Medication Prior to Admission &amp; Drug Allergy</h4>
                <button
                  type="button"
                  onClick={handleAddPriorMed}
                  className="px-2 py-0.5 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-300 rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  Add
                </button>
              </div>

              {/* Compact Allergy + Prior Meds Summary Box */}
              <div className="p-2.5 bg-slate-50/70 border border-slate-200 rounded-md space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-rose-800 uppercase shrink-0">
                    <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                    Drug Allergy * :
                  </span>
                  <input
                    type="text"
                    placeholder="e.g., No Known Drug Allergies (NKDA)"
                    className="flex-1 min-w-[180px] px-2 py-0.5 bg-white border border-rose-200 rounded text-xs font-bold text-rose-950"
                    value={data.drugAllergy || ''}
                    onChange={e => updateField('drugAllergy', e.target.value)}
                  />
                </div>

                <div className="border-t border-slate-200 pt-1.5 flex items-start gap-2 flex-wrap">
                  <span className="text-[10.5px] font-bold text-slate-600 uppercase shrink-0 pt-0.5">Prior Meds :</span>
                  {priorMeds.length === 0 ? (
                    <span className="text-xs text-slate-400 italic">None recorded</span>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 flex-1">
                      {priorMeds.map((med, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-slate-300 rounded text-[11px] text-slate-800 shadow-2xs"
                        >
                          <span className="text-teal-700 font-bold">&bull;</span>
                          <input
                            type="text"
                            placeholder="Med"
                            size={Math.max((med.medication || '').length, 4)}
                            className="bg-transparent font-bold text-slate-900 outline-none max-w-[140px]"
                            value={med.medication || ''}
                            onChange={e => handleUpdatePriorMed(idx, 'medication', e.target.value)}
                          />
                          {(med.dosage || med.medication === '') && (
                            <input
                              type="text"
                              placeholder="Dose"
                              size={Math.max((med.dosage || '').length, 4)}
                              className="bg-transparent text-slate-600 font-medium outline-none max-w-[70px]"
                              value={med.dosage || ''}
                              onChange={e => handleUpdatePriorMed(idx, 'dosage', e.target.value)}
                            />
                          )}
                          {(med.frequency || med.medication === '') && (
                            <input
                              type="text"
                              placeholder="Freq"
                              size={Math.max((med.frequency || '').length, 4)}
                              className="bg-transparent text-teal-700 font-semibold outline-none max-w-[60px]"
                              value={med.frequency || ''}
                              onChange={e => handleUpdatePriorMed(idx, 'frequency', e.target.value)}
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemovePriorMed(idx)}
                            className="text-slate-400 hover:text-rose-600 cursor-pointer ml-0.5 font-bold leading-none"
                            title="Remove"
                          >
                            &times;
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Prescribed Inpatient Medications (Last OP Prescribed Only) */}
            {(() => {
              const lastOpMeds = extractLastOpPrescriptions(admission);
              return (
                <div className="bg-white border border-teal-200 rounded-lg overflow-hidden shadow-2xs">
                  <div className="p-2 px-3 bg-gradient-to-r from-teal-50/90 to-slate-50 border-b border-teal-200 flex items-center justify-between">
                    <h4 className="text-xs font-bold text-teal-950 uppercase tracking-wider flex items-center gap-1.5">
                      <span>Last OP Prescribed Medications ({lastOpMeds.length})</span>
                    </h4>
                    <span className="text-[10px] font-semibold text-teal-700 bg-teal-100 px-2 py-0.5 rounded border border-teal-200">
                      From Last OP Visit
                    </span>
                  </div>
                  {lastOpMeds.length === 0 ? (
                    <div className="p-3 text-center text-xs text-slate-400 italic">
                      No medications prescribed in the last OP visit.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-[#f8fafc] border-b border-slate-300 text-slate-700 text-[10.5px] uppercase font-bold divide-x divide-slate-200">
                          <tr>
                            <th className="p-2 text-center w-10">#</th>
                            <th className="p-2">Medicine Name</th>
                            <th className="p-2 text-center w-24">Dose</th>
                            <th className="p-2 text-center w-20">Route</th>
                            <th className="p-2 text-center w-24">Freq</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 bg-white">
                          {lastOpMeds.map((m: any, idx: number) => (
                            <tr key={m.id || idx} className={`divide-x divide-slate-200 ${idx % 2 === 0 ? 'bg-[#f0fdf4]/50' : 'bg-white'}`}>
                              <td className="p-2 text-center font-bold text-slate-500">{idx + 1}</td>
                              <td className="p-2 font-bold text-slate-900">
                                <div>{m.name}</div>
                                {m.instructions && (
                                  <div className="text-[10px] text-slate-500 font-normal">{m.instructions}</div>
                                )}
                              </td>
                              <td className="p-2 text-center font-semibold text-slate-700">{m.dose || '—'}</td>
                              <td className="p-2 text-center text-slate-600">{m.route || 'Oral'}</td>
                              <td className="p-2 text-center font-bold text-teal-700">{m.interval || '1-0-1'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>

          {/* ========================================================= */}
          {/* PAGE 2 / 2 SECTION GROUP                                 */}
          {/* ========================================================= */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
              <span className="h-6 w-6 rounded-full bg-slate-900 text-white font-bold text-xs flex items-center justify-center">2</span>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">Page 2: ADL Independence, Fall Risk, Nutrition & Nursing Care Needs</h3>
            </div>

            {/* Assessment of Activities of Daily Living (ADL) */}
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Assessment of Activities of Daily Living (ADL)</h4>
                  <p className="text-[11px] text-slate-500">Record baseline patient dependency across 6 key functional metrics.</p>
                </div>
                <button
                  type="button"
                  onClick={handleSetAllADLIndependent}
                  className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Set All Independent
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {[
                  { key: 'adlBathing', label: 'Bathing' },
                  { key: 'adlDressing', label: 'Dressing' },
                  { key: 'adlEating', label: 'Eating' },
                  { key: 'adlStairClimbing', label: 'Stair Climbing' },
                  { key: 'adlToiletUse', label: 'Toilet Use' },
                  { key: 'adlMobilization', label: 'Mobilization / Walking' }
                ].map(item => {
                  const cur = data[item.key] || 'Independent';
                  return (
                    <div key={item.key} className="p-3 bg-slate-50 border rounded-lg flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">{item.label}</span>
                      <div className="grid grid-cols-3 gap-1">
                        {['Independent', 'Assist', 'Dependent'].map(opt => {
                          const active = cur.toLowerCase().includes(opt.toLowerCase());
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => updateField(item.key, opt)}
                              className={`px-2 py-1 text-[11px] font-bold rounded border cursor-pointer transition-colors ${
                                active
                                  ? opt === 'Independent'
                                    ? 'bg-emerald-700 text-white border-emerald-700'
                                    : opt === 'Assist'
                                    ? 'bg-amber-600 text-white border-amber-600'
                                    : 'bg-rose-600 text-white border-rose-600'
                                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Skin Integrity / Wound Assessment */}
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Skin Integrity / Wound Assessment</h4>
              <div className="flex flex-wrap gap-2">
                {['Normal Intact', 'Surgical', 'Burn', 'Trauma Injury', 'Blister'].map(t => {
                  const active = (data.skinIntegrity || 'Normal Intact').toLowerCase().includes(t.toLowerCase());
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => updateField('skinIntegrity', t)}
                      className={`px-3 py-1.5 text-xs font-bold rounded border cursor-pointer transition-colors ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Wound Details / Location / Condition</label>
                <input
                  type="text"
                  placeholder="e.g., Clean surgical incision right lower quadrant, no discharge, dry dressing in place"
                  className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs"
                  value={data.skinWoundDetails || ''}
                  onChange={e => updateField('skinWoundDetails', e.target.value)}
                />
              </div>
            </div>

            {/* Fall Risk Assessment (Checklist) */}
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Fall Risk Assessment (NABH Standard)</h4>
                <span className="text-[10px] text-slate-500 font-semibold">Check all applicable high-risk factors</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                {[
                  { key: 'fallRiskAge60', label: 'Age above 60' },
                  { key: 'fallRiskPrevFall', label: 'Previous Fall' },
                  { key: 'fallRiskImpaired', label: 'Impaired Judgement' },
                  { key: 'fallRiskWeakness', label: 'Muscular weakness' },
                  { key: 'fallRiskSensory', label: 'Sensory Deficit' },
                  { key: 'fallRiskAge16', label: 'Age below 16' }
                ].map(ch => (
                  <label
                    key={ch.key}
                    className={`p-2.5 border rounded-lg flex items-center gap-2 cursor-pointer transition-colors ${
                      data[ch.key] ? 'bg-amber-50 border-amber-300 text-amber-950 font-bold' : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={!!data[ch.key]}
                      onChange={() => toggleCheck(ch.key)}
                      className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500"
                    />
                    <span className="text-xs">{ch.label}</span>
                  </label>
                ))}
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Other Fall Risk Factors</label>
                <input
                  type="text"
                  placeholder="e.g., Post-anesthesia, Sedative medications, Dizziness"
                  className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs"
                  value={data.fallRiskOthers || ''}
                  onChange={e => updateField('fallRiskOthers', e.target.value)}
                />
              </div>
            </div>

            {/* Nutrition Assessment */}
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Nutrition Assessment</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="p-3 bg-slate-50 border rounded-lg">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Dietary History</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {['Vegetarian', 'Non-Vegetarian'].map(d => {
                      const active = (data.dietaryHistory || 'Non-Vegetarian') === d;
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => updateField('dietaryHistory', d)}
                          className={`py-1 text-xs font-bold rounded border cursor-pointer ${
                            active ? 'bg-teal-700 text-white border-teal-700' : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          {d}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-3 bg-slate-50 border rounded-lg">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Type of Feeding</label>
                  <div className="grid grid-cols-3 gap-1">
                    {['Independent', 'Partial Assist', 'totally Assist'].map(f => {
                      const active = (data.typeOfFeeding || 'Independent').toLowerCase().includes(f.toLowerCase().slice(0, 5));
                      return (
                        <button
                          key={f}
                          type="button"
                          onClick={() => updateField('typeOfFeeding', f)}
                          className={`py-1 px-1 text-[10px] font-bold rounded border cursor-pointer ${
                            active ? 'bg-teal-700 text-white border-teal-700' : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          {f}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-3 bg-slate-50 border rounded-lg grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Swallowing Problem</label>
                    <div className="grid grid-cols-2 gap-1">
                      {['No', 'Yes'].map(s => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => updateField('swallowingProblem', s)}
                          className={`py-1 text-xs font-bold rounded border cursor-pointer ${
                            (data.swallowingProblem || 'No') === s ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Chewing Problem</label>
                    <div className="grid grid-cols-2 gap-1">
                      {['No', 'Yes'].map(s => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => updateField('chewingProblem', s)}
                          className={`py-1 text-xs font-bold rounded border cursor-pointer ${
                            (data.chewingProblem || 'No') === s ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Comments on Nutrition</label>
                  <input
                    type="text"
                    placeholder="Normal appetite, soft diet tolerated"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs"
                    value={data.nutritionComments || ''}
                    onChange={e => updateField('nutritionComments', e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Diet Recommendations</label>
                  <input
                    type="text"
                    placeholder="Regular hospital diet / Diabetic diet / Renal diet"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs"
                    value={data.dietRecommendations || ''}
                    onChange={e => updateField('dietRecommendations', e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Nursing Care Needs (If Yes specify) */}
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Nursing Care Needs (If Yes specify)</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {[
                  { key: 'needLanguage', label: '1. Is there a language problem?', placeholder: 'No (Speaks Tamil / English)' },
                  { key: 'needFallRisk', label: '2. Is the patient at risk for falls?', placeholder: 'No / Bed rails elevated' },
                  { key: 'needOxygen', label: '3. Does patient require oxygen therapy?', placeholder: 'No / Yes (2L via nasal prongs)' },
                  { key: 'needADL', label: '4. Does patient require help for ADL?', placeholder: 'Independent / Requires assistance for ambulation' },
                  { key: 'needPsych', label: '5. Any psychological problem?', placeholder: 'No / None reported' },
                  { key: 'needPressureUlcer', label: '6. Is the patient at risk of pressure ulcers?', placeholder: 'No / Low risk, 2-hourly repositioning' }
                ].map(need => (
                  <div key={need.key}>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">{need.label}</label>
                    <input
                      type="text"
                      placeholder={need.placeholder}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs font-medium"
                      value={data[need.key] || ''}
                      onChange={e => updateField(need.key, e.target.value)}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* ========================================================= */}
            {/* PAGE 3: INPATIENT RISK ASSESSMENTS (NABH PSQ.3 / COP.4)   */}
            {/* ========================================================= */}
            <div id="inpatient-risk-assessment-section" className="space-y-3 pt-3 scroll-mt-20">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                <div className="flex items-center gap-2">
                  <span className="h-6 w-6 rounded-full bg-red-700 text-white font-bold text-xs flex items-center justify-center">3</span>
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                      <ShieldAlert className="text-red-600" size={15} />
                      Page 3: Inpatient Risk Assessments (Morse Fall & Braden Bedsore Scales)
                    </h3>
                    <p className="text-[10px] text-slate-500 font-medium">
                      NABH PSQ.3 & COP.4 Mandatory Hospital Safety Protocol · Required to complete before saving
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-1 text-xs font-bold rounded border flex items-center gap-1.5 ${
                    isRiskAssessmentComplete
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                      : 'bg-amber-50 text-amber-800 border-amber-300'
                  }`}>
                    {isRiskAssessmentComplete ? (
                      <>
                        <CheckCircle size={13} className="text-emerald-600" />
                        <span>Assessments Validated & Complete</span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle size={13} className="text-amber-600" />
                        <span>Pending Evaluation (Required to Save)</span>
                      </>
                    )}
                  </span>
                </div>
              </div>

              {/* Two Column Risk Assessment Cards: Morse Fall Scale & Braden Pressure Ulcer Scale */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {/* CARD 1: MORSE FALL RISK ASSESSMENT */}
                <div className="bg-white border-2 border-amber-300 rounded-lg p-3.5 space-y-3 shadow-2xs">
                  <div className="flex items-center justify-between border-b border-amber-200 pb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
                        <AlertTriangle size={16} />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Morse Fall Scale</h4>
                        <span className="text-[10px] text-slate-500">Fall Prevention Evaluation</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-slate-900 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                        Score: {morseTotal} / 125
                      </span>
                      <span className={`text-[11px] px-2 py-0.5 font-bold border rounded ${morseRisk.color}`}>
                        {morseRisk.label}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    {/* 1. History of Falling */}
                    <div className="p-2 bg-slate-50 border rounded">
                      <span className="font-bold text-slate-800 block mb-1">1. History of Falling (within last 3 months / reason for admission)</span>
                      <div className="flex gap-4">
                        {[
                          { val: 0, label: 'No (0)' },
                          { val: 25, label: 'Yes (25)' }
                        ].map(opt => (
                          <label key={opt.val} className="flex items-center gap-1.5 cursor-pointer font-medium">
                            <input
                              type="radio"
                              name="m_hist"
                              checked={(data.morseHistory ?? 0) === opt.val}
                              onChange={() => handleSetMorse('morseHistory', opt.val)}
                              className="text-amber-600 focus:ring-amber-500"
                            />
                            <span>{opt.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* 2. Secondary Diagnosis */}
                    <div className="p-2 bg-slate-50 border rounded">
                      <span className="font-bold text-slate-800 block mb-1">2. Secondary Diagnosis (&gt;1 medical diagnosis in chart)</span>
                      <div className="flex gap-4">
                        {[
                          { val: 0, label: 'No (0)' },
                          { val: 15, label: 'Yes (15)' }
                        ].map(opt => (
                          <label key={opt.val} className="flex items-center gap-1.5 cursor-pointer font-medium">
                            <input
                              type="radio"
                              name="m_sec"
                              checked={(data.morseSecondary ?? 0) === opt.val}
                              onChange={() => handleSetMorse('morseSecondary', opt.val)}
                              className="text-amber-600 focus:ring-amber-500"
                            />
                            <span>{opt.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* 3. Ambulatory Aid */}
                    <div className="p-2 bg-slate-50 border rounded">
                      <span className="font-bold text-slate-800 block mb-1">3. Ambulatory Aid</span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                        {[
                          { val: 0, label: 'None / Bed rest (0)' },
                          { val: 15, label: 'Crutches / Cane / Walker (15)' },
                          { val: 30, label: 'Furniture clutching (30)' }
                        ].map(opt => (
                          <label key={opt.val} className="flex items-center gap-1.5 cursor-pointer font-medium text-[11px]">
                            <input
                              type="radio"
                              name="m_aid"
                              checked={(data.morseAid ?? 0) === opt.val}
                              onChange={() => handleSetMorse('morseAid', opt.val)}
                              className="text-amber-600 focus:ring-amber-500"
                            />
                            <span>{opt.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* 4. IV Therapy */}
                    <div className="p-2 bg-slate-50 border rounded">
                      <span className="font-bold text-slate-800 block mb-1">4. IV Therapy / Heparin Lock</span>
                      <div className="flex gap-4">
                        {[
                          { val: 0, label: 'No (0)' },
                          { val: 20, label: 'Yes (20)' }
                        ].map(opt => (
                          <label key={opt.val} className="flex items-center gap-1.5 cursor-pointer font-medium">
                            <input
                              type="radio"
                              name="m_iv"
                              checked={(data.morseIV ?? 0) === opt.val}
                              onChange={() => handleSetMorse('morseIV', opt.val)}
                              className="text-amber-600 focus:ring-amber-500"
                            />
                            <span>{opt.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* 5. Gait */}
                    <div className="p-2 bg-slate-50 border rounded">
                      <span className="font-bold text-slate-800 block mb-1">5. Gait / Transferring</span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                        {[
                          { val: 0, label: 'Normal / Immobile (0)' },
                          { val: 10, label: 'Weak / Short steps (10)' },
                          { val: 20, label: 'Impaired / Loss of balance (20)' }
                        ].map(opt => (
                          <label key={opt.val} className="flex items-center gap-1.5 cursor-pointer font-medium text-[11px]">
                            <input
                              type="radio"
                              name="m_gait"
                              checked={(data.morseGait ?? 0) === opt.val}
                              onChange={() => handleSetMorse('morseGait', opt.val)}
                              className="text-amber-600 focus:ring-amber-500"
                            />
                            <span>{opt.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* 6. Mental Status */}
                    <div className="p-2 bg-slate-50 border rounded">
                      <span className="font-bold text-slate-800 block mb-1">6. Mental Status</span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {[
                          { val: 0, label: 'Oriented to own ability (0)' },
                          { val: 15, label: 'Overestimates ability / Forgets limits (15)' }
                        ].map(opt => (
                          <label key={opt.val} className="flex items-center gap-1.5 cursor-pointer font-medium text-[11px]">
                            <input
                              type="radio"
                              name="m_mental"
                              checked={(data.morseMental ?? 0) === opt.val}
                              onChange={() => handleSetMorse('morseMental', opt.val)}
                              className="text-amber-600 focus:ring-amber-500"
                            />
                            <span>{opt.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Morse Interventions */}
                    <div className="p-2.5 bg-amber-50/70 border border-amber-200 rounded">
                      <span className="font-bold text-amber-950 block mb-1.5 text-[11px] uppercase tracking-wide">
                        Mandatory Fall Prevention Interventions:
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                        {[
                          'Yellow Fall Risk Band applied',
                          'Bed kept in lowest position with side rails up & locked',
                          'Call bell placed within patient reach',
                          'Non-skid footwear verified',
                          '1-to-1 assisted ambulation required',
                          'Patient & caregiver educated on fall precautions'
                        ].map(item => {
                          const checked = Array.isArray(data.morseInterventions) && data.morseInterventions.includes(item);
                          return (
                            <label key={item} className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => handleToggleMorseIntervention(item)}
                                className="text-amber-600 focus:ring-amber-500 rounded w-3.5 h-3.5"
                              />
                              <span>{item}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    {/* Assessor Sign & Status */}
                    <div className="flex items-center justify-between pt-1 border-t border-slate-100 flex-wrap gap-2 text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-600 text-[11px]">Assessed By:</span>
                        <input
                          type="text"
                          value={data.morseAssessor || data.staffName || 'Staff Nurse'}
                          onChange={e => updateField('morseAssessor', e.target.value)}
                          className="px-2 py-1 border border-slate-300 rounded text-xs font-semibold text-slate-800 w-36"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          updateField('morseAssessed', true);
                          toast.success(`✓ Morse Fall Scale verified: Score ${morseTotal} (${morseRisk.label})`);
                        }}
                        className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                      >
                        <Check size={12} />
                        <span>{isMorseComplete ? '✓ Morse Verified' : 'Verify Morse Scale'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* CARD 2: BRADEN PRESSURE SORE RISK ASSESSMENT */}
                <div className="bg-white border-2 border-rose-300 rounded-lg p-3.5 space-y-3 shadow-2xs">
                  <div className="flex items-center justify-between border-b border-rose-200 pb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded bg-rose-100 text-rose-800 flex items-center justify-center font-bold">
                        <ShieldAlert size={16} />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Braden Bedsore Scale</h4>
                        <span className="text-[10px] text-slate-500">Pressure Ulcer Risk (Lower = Higher Risk)</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-slate-900 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded">
                        Score: {bradenTotal} / 23
                      </span>
                      <span className={`text-[11px] px-2 py-0.5 font-bold border rounded ${bradenRisk.color}`}>
                        {bradenRisk.label}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    {/* 1. Sensory Perception */}
                    <div className="p-2 bg-slate-50 border rounded">
                      <span className="font-bold text-slate-800 block mb-1">1. Sensory Perception</span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 text-[11px]">
                        {[
                          { val: 1, label: '1. Completely Ltd' },
                          { val: 2, label: '2. Very Ltd' },
                          { val: 3, label: '3. Slightly Ltd' },
                          { val: 4, label: '4. No Impairment' }
                        ].map(opt => (
                          <label key={opt.val} className="flex items-center gap-1 cursor-pointer font-medium">
                            <input
                              type="radio"
                              name="b_sensory"
                              checked={(data.bradenSensory ?? 4) === opt.val}
                              onChange={() => handleSetBraden('bradenSensory', opt.val)}
                              className="text-rose-600 focus:ring-rose-500"
                            />
                            <span>{opt.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* 2. Moisture */}
                    <div className="p-2 bg-slate-50 border rounded">
                      <span className="font-bold text-slate-800 block mb-1">2. Moisture Exposure</span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 text-[11px]">
                        {[
                          { val: 1, label: '1. Constantly' },
                          { val: 2, label: '2. Very Moist' },
                          { val: 3, label: '3. Occasionally' },
                          { val: 4, label: '4. Rarely Moist' }
                        ].map(opt => (
                          <label key={opt.val} className="flex items-center gap-1 cursor-pointer font-medium">
                            <input
                              type="radio"
                              name="b_moist"
                              checked={(data.bradenMoisture ?? 4) === opt.val}
                              onChange={() => handleSetBraden('bradenMoisture', opt.val)}
                              className="text-rose-600 focus:ring-rose-500"
                            />
                            <span>{opt.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* 3. Activity */}
                    <div className="p-2 bg-slate-50 border rounded">
                      <span className="font-bold text-slate-800 block mb-1">3. Activity Level</span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 text-[11px]">
                        {[
                          { val: 1, label: '1. Bedfast' },
                          { val: 2, label: '2. Chairfast' },
                          { val: 3, label: '3. Walks Occas.' },
                          { val: 4, label: '4. Walks Freq.' }
                        ].map(opt => (
                          <label key={opt.val} className="flex items-center gap-1 cursor-pointer font-medium">
                            <input
                              type="radio"
                              name="b_act"
                              checked={(data.bradenActivity ?? 4) === opt.val}
                              onChange={() => handleSetBraden('bradenActivity', opt.val)}
                              className="text-rose-600 focus:ring-rose-500"
                            />
                            <span>{opt.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* 4. Mobility */}
                    <div className="p-2 bg-slate-50 border rounded">
                      <span className="font-bold text-slate-800 block mb-1">4. Mobility (Body Position Control)</span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 text-[11px]">
                        {[
                          { val: 1, label: '1. Immobile' },
                          { val: 2, label: '2. Very Ltd' },
                          { val: 3, label: '3. Slightly Ltd' },
                          { val: 4, label: '4. No Limit' }
                        ].map(opt => (
                          <label key={opt.val} className="flex items-center gap-1 cursor-pointer font-medium">
                            <input
                              type="radio"
                              name="b_mob"
                              checked={(data.bradenMobility ?? 4) === opt.val}
                              onChange={() => handleSetBraden('bradenMobility', opt.val)}
                              className="text-rose-600 focus:ring-rose-500"
                            />
                            <span>{opt.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* 5. Nutrition */}
                    <div className="p-2 bg-slate-50 border rounded">
                      <span className="font-bold text-slate-800 block mb-1">5. Nutrition Pattern</span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 text-[11px]">
                        {[
                          { val: 1, label: '1. Very Poor' },
                          { val: 2, label: '2. Inadequate' },
                          { val: 3, label: '3. Adequate' },
                          { val: 4, label: '4. Excellent' }
                        ].map(opt => (
                          <label key={opt.val} className="flex items-center gap-1 cursor-pointer font-medium">
                            <input
                              type="radio"
                              name="b_nutr"
                              checked={(data.bradenNutrition ?? 3) === opt.val}
                              onChange={() => handleSetBraden('bradenNutrition', opt.val)}
                              className="text-rose-600 focus:ring-rose-500"
                            />
                            <span>{opt.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* 6. Friction & Shear */}
                    <div className="p-2 bg-slate-50 border rounded">
                      <span className="font-bold text-slate-800 block mb-1">6. Friction & Shear</span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 text-[11px]">
                        {[
                          { val: 1, label: '1. Problem (Max assist)' },
                          { val: 2, label: '2. Potential Problem' },
                          { val: 3, label: '3. No Apparent Problem' }
                        ].map(opt => (
                          <label key={opt.val} className="flex items-center gap-1 cursor-pointer font-medium">
                            <input
                              type="radio"
                              name="b_fric"
                              checked={(data.bradenFriction ?? 3) === opt.val}
                              onChange={() => handleSetBraden('bradenFriction', opt.val)}
                              className="text-rose-600 focus:ring-rose-500"
                            />
                            <span>{opt.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Braden Interventions */}
                    <div className="p-2.5 bg-rose-50/70 border border-rose-200 rounded">
                      <span className="font-bold text-rose-950 block mb-1.5 text-[11px] uppercase tracking-wide">
                        Mandatory Bedsore Prevention Interventions:
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                        {[
                          'Q2H position change schedule initiated',
                          'Skin inspection per shift (bony prominences)',
                          'Air ripple mattress installed',
                          'Barrier cream applied for moisture protection',
                          'Heel and elbow protectors placed',
                          'High protein nutritional supplement advised'
                        ].map(item => {
                          const checked = Array.isArray(data.bradenInterventions) && data.bradenInterventions.includes(item);
                          return (
                            <label key={item} className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => handleToggleBradenIntervention(item)}
                                className="text-rose-600 focus:ring-rose-500 rounded w-3.5 h-3.5"
                              />
                              <span>{item}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    {/* Assessor Sign & Status */}
                    <div className="flex items-center justify-between pt-1 border-t border-slate-100 flex-wrap gap-2 text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-600 text-[11px]">Assessed By:</span>
                        <input
                          type="text"
                          value={data.bradenAssessor || data.staffName || 'Staff Nurse'}
                          onChange={e => updateField('bradenAssessor', e.target.value)}
                          className="px-2 py-1 border border-slate-300 rounded text-xs font-semibold text-slate-800 w-36"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          updateField('bradenAssessed', true);
                          toast.success(`✓ Braden Scale verified: Score ${bradenTotal}/23 (${bradenRisk.label})`);
                        }}
                        className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                      >
                        <Check size={12} />
                        <span>{isBradenComplete ? '✓ Braden Verified' : 'Verify Braden Scale'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 4: Nursing Orientation & Signatures */}
            <div className="bg-white border border-slate-200 rounded-lg p-2.5 space-y-2 mt-3">
              <div>
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-1">Nursing Orientation</h4>
                <p className="text-[10px] text-slate-500 mb-2">Ward / Facilities / Hospital routine / Patient rights & responsibilities / Investigation / Medication</p>
                <textarea
                  rows={2}
                  className="w-full px-3 py-2 border border-slate-300 rounded text-xs font-medium"
                  value={data.orientationNotes || ''}
                  onChange={e => updateField('orientationNotes', e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Staff Nurse Name *</label>
                  <input
                    type="text"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs font-bold text-slate-900"
                    value={data.staffName || ''}
                    onChange={e => updateField('staffName', e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Staff ID No. *</label>
                  <input
                    type="text"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs font-semibold"
                    value={data.staffId || ''}
                    onChange={e => updateField('staffId', e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Completed Date & Time</label>
                  <div className="grid grid-cols-2 gap-1">
                    <input
                      type="text"
                      className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs font-medium text-center"
                      value={data.completedDate || ''}
                      onChange={e => updateField('completedDate', e.target.value)}
                    />
                    <input
                      type="text"
                      className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs font-medium text-center"
                      value={data.completedTime || ''}
                      onChange={e => updateField('completedTime', e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Team Nurse / Sister</label>
                  <input
                    type="text"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs font-semibold"
                    value={data.teamNurse || ''}
                    onChange={e => updateField('teamNurse', e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      );
}
