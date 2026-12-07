'use client';

import React, { useState } from 'react';
import {
  Baby, Heart, Printer, X, Save, Check, Shield, Activity,
  Sparkles, Calendar, Clock, AlertCircle, Award
} from 'lucide-react';
import { toast } from 'sonner';
import { printStandardHospitalForm } from '@/lib/reports/form-generator';

interface NewBornCaseSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  motherContext?: {
    motherUhid?: string;
    motherAdmissionId?: string;
    motherName?: string;
    address?: string;
  };
}

export default function NewBornCaseSheetModal({
  isOpen,
  onClose,
  motherContext = {}
}: NewBornCaseSheetModalProps) {
  const [babyName, setBabyName] = useState(
    motherContext.motherName ? `Baby of ${motherContext.motherName}` : 'New Born Baby'
  );
  const [gender, setGender] = useState('M');
  const [fatherName, setFatherName] = useState('');
  const [address, setAddress] = useState(motherContext.address || '');
  const [pediatricianName, setPediatricianName] = useState('Dr. S. Krishnamoorthi');
  const [dateOfDelivery, setDateOfDelivery] = useState(new Date().toISOString().slice(0, 10));
  const [timeOfDelivery, setTimeOfDelivery] = useState(
    new Date().toLocaleTimeString('en-US', { hour12: true, hour: '2-digit', minute: '2-digit' })
  );
  const [anp, setAnp] = useState('Staff Nurse In-Charge');
  const [modeOfDelivery, setModeOfDelivery] = useState<'NORMAL' | 'VACCUM' | 'FORCEPS' | 'LSCS'>('NORMAL');

  // APGAR Scores
  const [apgar1Min, setApgar1Min] = useState(8);
  const [apgar5Min, setApgar5Min] = useState(10);
  const [birthWeightKg, setBirthWeightKg] = useState('3.10');

  // Complications & Resuscitation
  const [complications, setComplications] = useState('NIL');
  const [resuscitationDetails, setResuscitationDetails] = useState('Routine warmth, tactile stimulation & airway clearing');

  // Physical Exam
  const [cry, setCry] = useState('Lusty & Vigorous');
  const [colour, setColour] = useState('Pink / Normal');
  const [activity, setActivity] = useState('Active & Moving all 4 limbs');
  const [pulse, setPulse] = useState('140');
  const [temp, setTemp] = useState('98.4');
  const [rr, setRr] = useState('42');
  const [cvs, setCvs] = useState('S1, S2 heard normal, No murmur');
  const [abdomen, setAbdomen] = useState('Soft, Non-distended, Cord intact');
  const [rs, setRs] = useState('Clear, Bilateral air entry equal');
  const [genitalia, setGenitalia] = useState('Normal male/female');
  const [cns, setCns] = useState('Normal reflexes (Moro, Grasp, Rooting, Sucking +)');
  const [extremities, setExtremities] = useState('Normal extremities and digits');
  const [eyesEars, setEyesEars] = useState('Bilateral red reflex present, Normal pinna');
  const [congenitalAnomaly, setCongenitalAnomaly] = useState('NIL apparent on clinical examination');

  const [provisionalDiagnosis, setProvisionalDiagnosis] = useState('Full Term Live Newborn Baby, Clinically Healthy');
  const [finalDiagnosis, setFinalDiagnosis] = useState('Healthy Term Infant');

  const [saving, setSaving] = useState(false);
  const [savedBabyUhid, setSavedBabyUhid] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSave = async () => {
    if (!babyName.trim() || !pediatricianName.trim()) {
      toast.error('Baby Name and Paediatrician Name are required');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        motherAdmissionId: motherContext.motherAdmissionId || null,
        motherUhid: motherContext.motherUhid || null,
        babyName: babyName.trim(),
        gender,
        fatherName,
        address,
        pediatricianName,
        dateOfDelivery,
        timeOfDelivery,
        anp,
        modeOfDelivery,
        apgar1Min,
        apgar5Min,
        complications,
        resuscitationDetails,
        birthWeightKg,
        congenitalAnomaly,
        provisionalDiagnosis,
        finalDiagnosis,
        physicalExam: {
          cry, colour, activity, pulse, temp, rr, cvs, abdomen, rs, genitalia, cns, extremities, eyesEars
        }
      };

      const res = await fetch('/api/clinical/newborn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || 'Failed to save newborn record');
      }

      const saved = await res.json();
      setSavedBabyUhid(saved.babyUhid);
      toast.success(`New Born Case Sheet created (${saved.babyUhid})`);
    } catch (err: any) {
      toast.error(err.message || 'Error saving newborn case sheet');
    } finally {
      setSaving(false);
    }
  };

  const handlePrint = (code: 'RH/001' | 'RH/035') => {
    printStandardHospitalForm({
      formCode: code,
      context: {
        patientName: babyName,
        age: '0 Days',
        gender,
        uhid: savedBabyUhid || `BABY-${Date.now().toString().slice(-6)}`,
        address,
        consultantName: pediatricianName,
        guardianName: fatherName || (motherContext.motherName ? `Mother: ${motherContext.motherName}` : ''),
        date: new Date(dateOfDelivery).toLocaleDateString('en-GB')
      },
      customData: {
        babyName,
        fatherName,
        pediatricianName,
        deliveryDateTime: `${dateOfDelivery} ${timeOfDelivery}`,
        deliveryMode: modeOfDelivery,
        apgar1Min,
        apgar5Min,
        complications,
        resuscitation: resuscitationDetails,
        birthWeightKg,
        cry,
        colour,
        activity,
        pulse,
        temp,
        rr,
        cvs,
        abdomen,
        rs,
        genitalia,
        cns,
        extremities,
        eyesEars,
        congenitalAnomaly,
        provisionalDiagnosis,
        finalDiagnosis
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-4xl overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]">
        {/* Pinned Header */}
        <div className="bg-gradient-to-r from-pink-900 via-rose-950 to-pink-900 text-white px-6 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-pink-500/20 border border-pink-400/30 flex items-center justify-center text-pink-300">
              <Baby className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold tracking-tight">New Born Baby Case Sheet & Pediatric Dossier</h2>
                <span className="font-mono text-[10px] bg-pink-500/30 text-pink-200 border border-pink-400/40 px-2 py-0.5 rounded font-bold">
                  RH/001
                </span>
              </div>
              <p className="text-xs text-pink-200">Delivery Assessment, APGAR Scoring, Physical Exam & IAP Immunization Schedule</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action / Print Bar */}
        <div className="bg-pink-50/70 border-b border-pink-200 px-6 py-2.5 flex items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-pink-950 font-bold flex items-center gap-1.5">
            <Heart className="w-4 h-4 text-pink-600" />
            <span>Neonatal Care & Pediatric Assessment</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handlePrint('RH/001')}
              className="px-3.5 py-1.5 bg-white text-slate-800 hover:bg-slate-100 text-xs font-bold border border-slate-300 rounded-lg flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
            >
              <Printer size={13} className="text-pink-700" />
              <span>Print New Born Case Sheet (RH/001)</span>
            </button>
            <button
              type="button"
              onClick={() => handlePrint('RH/035')}
              className="px-3.5 py-1.5 bg-white text-slate-800 hover:bg-slate-100 text-xs font-bold border border-slate-300 rounded-lg flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
            >
              <Award size={13} className="text-indigo-700" />
              <span>Print IAP Immunization Card (RH/035)</span>
            </button>
          </div>
        </div>

        {/* Scrollable Form Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
          {/* Baby & Mother Details */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="font-bold text-slate-800 uppercase tracking-wider text-[11px] border-b pb-2 flex items-center justify-between">
              <span>1. Baby Demographics & Delivery Details</span>
              {motherContext.motherUhid && (
                <span className="text-[10px] font-mono text-purple-700 bg-purple-100 px-2 py-0.5 rounded">
                  Mother UHID: {motherContext.motherUhid}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label className="text-slate-600 font-bold block mb-1">Baby Name / Label *</label>
                <input
                  type="text"
                  value={babyName}
                  onChange={e => setBabyName(e.target.value)}
                  placeholder="Baby of Mother Name"
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold bg-white"
                />
              </div>
              <div>
                <label className="text-slate-600 font-bold block mb-1">Gender</label>
                <select
                  value={gender}
                  onChange={e => setGender(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold bg-white"
                >
                  <option value="M">Male (Boy)</option>
                  <option value="F">Female (Girl)</option>
                </select>
              </div>
              <div>
                <label className="text-slate-600 font-bold block mb-1">Birth Weight (Kg) *</label>
                <input
                  type="number"
                  step="0.01"
                  value={birthWeightKg}
                  onChange={e => setBirthWeightKg(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg font-mono font-bold bg-white"
                />
              </div>

              <div>
                <label className="text-slate-600 font-bold block mb-1">Father's Name</label>
                <input
                  type="text"
                  value={fatherName}
                  onChange={e => setFatherName(e.target.value)}
                  placeholder="Father Name"
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="text-slate-600 font-bold block mb-1">Paediatrician in Attendance *</label>
                <input
                  type="text"
                  value={pediatricianName}
                  onChange={e => setPediatricianName(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold bg-white"
                />
              </div>
              <div>
                <label className="text-slate-600 font-bold block mb-1">Date of Delivery</label>
                <input
                  type="date"
                  value={dateOfDelivery}
                  onChange={e => setDateOfDelivery(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white font-bold"
                />
              </div>
              <div>
                <label className="text-slate-600 font-bold block mb-1">Time of Delivery</label>
                <input
                  type="text"
                  value={timeOfDelivery}
                  onChange={e => setTimeOfDelivery(e.target.value)}
                  placeholder="10:30 AM"
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white font-bold"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-slate-600 font-bold block mb-1.5">Mode of Delivery *</label>
                <div className="grid grid-cols-4 gap-2">
                  {(['NORMAL', 'VACCUM', 'FORCEPS', 'LSCS'] as const).map(m => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setModeOfDelivery(m)}
                      className={`py-1.5 rounded-lg font-bold text-center border transition-all ${
                        modeOfDelivery === m
                          ? 'bg-pink-600 text-white border-pink-600 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="text-slate-600 font-bold block mb-1">Residential Address</label>
                <input
                  type="text"
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  placeholder="Residential address"
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                />
              </div>
            </div>
          </div>

          {/* APGAR & Resuscitation */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="font-bold text-slate-800 uppercase tracking-wider text-[11px] border-b pb-2 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-rose-600" />
              2. APGAR Scoring (0 to 10) & Neonatal Resuscitation
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="border border-slate-200 rounded-xl p-3 bg-white space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">APGAR at 1 Minute:</span>
                  <span className="text-base font-extrabold font-mono text-pink-700">{apgar1Min} / 10</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="10"
                  value={apgar1Min}
                  onChange={e => setApgar1Min(parseInt(e.target.value, 10))}
                  className="w-full accent-pink-600"
                />
                <div className="text-[10px] text-slate-400 flex justify-between font-mono">
                  <span>0 (Severe Dep.)</span>
                  <span>4-6 (Moderate)</span>
                  <span>7-10 (Normal)</span>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl p-3 bg-white space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">APGAR at 5 Minutes:</span>
                  <span className="text-base font-extrabold font-mono text-emerald-700">{apgar5Min} / 10</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="10"
                  value={apgar5Min}
                  onChange={e => setApgar5Min(parseInt(e.target.value, 10))}
                  className="w-full accent-emerald-600"
                />
                <div className="text-[10px] text-slate-400 flex justify-between font-mono">
                  <span>0 (Severe Dep.)</span>
                  <span>4-6 (Moderate)</span>
                  <span>7-10 (Normal)</span>
                </div>
              </div>

              <div>
                <label className="text-slate-600 font-bold block mb-1">Complications If Any</label>
                <input
                  type="text"
                  value={complications}
                  onChange={e => setComplications(e.target.value)}
                  placeholder="e.g. Meconium stained liquor, cord around neck"
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                />
              </div>

              <div>
                <label className="text-slate-600 font-bold block mb-1">Resuscitation Administered</label>
                <input
                  type="text"
                  value={resuscitationDetails}
                  onChange={e => setResuscitationDetails(e.target.value)}
                  placeholder="Routine drying & warmth / Bag & mask ventilation"
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                />
              </div>
            </div>
          </div>

          {/* Physical Examination Grid */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="font-bold text-slate-800 uppercase tracking-wider text-[11px] border-b pb-2 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              3. Neonatal Physical Examination
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-slate-600 font-bold block mb-1">General Cry</label>
                <input
                  type="text"
                  value={cry}
                  onChange={e => setCry(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="text-slate-600 font-bold block mb-1">Skin Colour</label>
                <input
                  type="text"
                  value={colour}
                  onChange={e => setColour(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="text-slate-600 font-bold block mb-1">Motor Activity</label>
                <input
                  type="text"
                  value={activity}
                  onChange={e => setActivity(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                />
              </div>

              <div>
                <label className="text-slate-600 font-bold block mb-1">Heart Rate (Pulse/min)</label>
                <input
                  type="text"
                  value={pulse}
                  onChange={e => setPulse(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white font-mono"
                />
              </div>
              <div>
                <label className="text-slate-600 font-bold block mb-1">Temperature (°F)</label>
                <input
                  type="text"
                  value={temp}
                  onChange={e => setTemp(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white font-mono"
                />
              </div>
              <div>
                <label className="text-slate-600 font-bold block mb-1">Respiratory Rate (/min)</label>
                <input
                  type="text"
                  value={rr}
                  onChange={e => setRr(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white font-mono"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="text-slate-600 font-bold block mb-1">Congenital Anomaly Screening</label>
                <input
                  type="text"
                  value={congenitalAnomaly}
                  onChange={e => setCongenitalAnomaly(e.target.value)}
                  placeholder="NIL apparent (cleft lip/palate, club foot, spina bifida absent)"
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Pinned Footer */}
        <div className="bg-slate-50 border-t border-slate-200 px-6 py-3.5 flex items-center justify-between shrink-0">
          <div className="text-xs text-slate-500 font-semibold">
            {savedBabyUhid ? `✓ Recorded: ${savedBabyUhid}` : 'Generates baby UHID on save'}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 rounded-xl text-slate-700 font-bold text-xs hover:bg-slate-100 transition"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-5 py-2 bg-pink-700 hover:bg-pink-800 text-white rounded-xl font-bold text-xs shadow-md shadow-pink-700/20 flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              <Save size={14} />
              <span>{saving ? 'Saving...' : 'Save New Born Case Record'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

