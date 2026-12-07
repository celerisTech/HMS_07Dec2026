'use client';

import React, { useState } from 'react';
import {
  AlertTriangle, Shield, Printer, X, Check, Save, User,
  Car, Phone, MapPin, FileText, Activity, AlertCircle, FileCheck
} from 'lucide-react';
import { toast } from 'sonner';
import { printStandardHospitalForm } from '@/lib/reports/form-generator';
import SignaturePad from '@/app/components/clinical/SignaturePad';

interface AccidentRegisterModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialPatient?: {
    uhid?: string;
    patientName?: string;
    age?: number | string;
    gender?: string;
    phone?: string;
    address?: string;
  };
}

export default function AccidentRegisterModal({
  isOpen,
  onClose,
  initialPatient = {}
}: AccidentRegisterModalProps) {
  const [uhid, setUhid] = useState(initialPatient.uhid || '');
  const [patientName, setPatientName] = useState(initialPatient.patientName || '');
  const [age, setAge] = useState(initialPatient.age || '');
  const [gender, setGender] = useState(initialPatient.gender || 'M');
  const [fatherOrHusbandName, setFatherOrHusbandName] = useState('');
  const [occupation, setOccupation] = useState('');
  const [address, setAddress] = useState(initialPatient.address || '');
  const [phone, setPhone] = useState(initialPatient.phone || '');
  const [mark1, setMark1] = useState('');
  const [mark2, setMark2] = useState('');

  const [modeOfArrival, setModeOfArrival] = useState('Ambulance');
  const [broughtBy, setBroughtBy] = useState('');
  const [relationship, setRelationship] = useState('Relative');
  const [isPoliceInformed, setIsPoliceInformed] = useState(true);
  const [policeStation, setPoliceStation] = useState('Sathyamangalam PS');
  const [emergencyType, setEmergencyType] = useState('RTA');
  const [mechanismOfInjury, setMechanismOfInjury] = useState('');
  const [thirdPartyVehicleNo, setThirdPartyVehicleNo] = useState('');
  const [siteOfAccident, setSiteOfAccident] = useState('Road');
  const [landmark, setLandmark] = useState('');

  const [injury1, setInjury1] = useState('');
  const [injury2, setInjury2] = useState('');
  const [injury3, setInjury3] = useState('');
  const [injuryNature, setInjuryNature] = useState<'SIMPLE' | 'GRIEVOUS' | 'OPINION_RESERVED'>('GRIEVOUS');
  const [isDyingDeclaration, setIsDyingDeclaration] = useState(false);
  const [outcome, setOutcome] = useState('ADMISSION_TO_WARD');
  const [doctorName, setDoctorName] = useState('Dr. S. Krishnamoorthi');
  const [doctorRegNo, setDoctorRegNo] = useState('76409');

  const [signatureData, setSignatureData] = useState('');
  const [showSigPad, setShowSigPad] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedRecord, setSavedRecord] = useState<any>(null);

  if (!isOpen) return null;

  const handleSave = async () => {
    if (!uhid.trim() || !patientName.trim()) {
      toast.error('UHID and Patient Name are required for MLC records');
      return;
    }
    if (!broughtBy.trim()) {
      toast.error('"Brought By" person details are mandatory for Medico-Legal Cases');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        uhid: uhid.trim(),
        patientName: patientName.trim(),
        age: parseInt(age.toString(), 10) || 0,
        gender,
        fatherOrHusbandName,
        occupation,
        address,
        phone,
        identificationMarks: [mark1, mark2].filter(Boolean),
        modeOfArrival,
        broughtBy,
        relationship,
        isPoliceInformed,
        policeStation,
        policeIntimationDate: isPoliceInformed ? new Date().toISOString() : null,
        emergencyType,
        mechanismOfInjury,
        thirdPartyVehicleNo,
        siteOfAccident,
        landmark,
        incidentDateTime: new Date().toISOString(),
        injuriesSustained: [injury1, injury2, injury3].filter(Boolean),
        injuryNature,
        isDyingDeclaration,
        outcome,
        doctorName,
        doctorRegNo,
        patientOrAttenderSignature: signatureData || null
      };

      const res = await fetch('/api/clinical/accident-register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || 'Failed to save accident register');
      }

      const saved = await res.json();
      setSavedRecord(saved);
      toast.success(`Accident Register recorded successfully (${saved.arNumber || 'AR Created'})`);
    } catch (err: any) {
      toast.error(err.message || 'Error recording MLC case');
    } finally {
      setSaving(false);
    }
  };

  const printForm = (code: 'RH/039' | 'POLICE_INTIMATION' | 'WOUND_CERTIFICATE') => {
    printStandardHospitalForm({
      formCode: code,
      context: {
        patientName,
        age,
        gender,
        uhid,
        phone,
        address,
        guardianName: fatherOrHusbandName || broughtBy,
        relationship,
        consultantName: doctorName,
        date: new Date().toLocaleDateString('en-GB')
      },
      customData: {
        arNumber: savedRecord?.arNumber || 'AR/2026/001',
        foilNumber: savedRecord?.foilNumber || 'FOIL-2026-001',
        modeOfArrival,
        broughtBy,
        relationship,
        isPoliceInformed,
        policeStation,
        policeIntimationDate: new Date().toLocaleDateString('en-GB'),
        emergencyType,
        mechanismOfInjury,
        thirdPartyVehicleNo,
        siteOfAccident,
        landmark,
        injury1,
        injury2,
        injury3,
        injuryNature,
        isDyingDeclaration,
        outcome,
        mark1,
        mark2,
        doctorRegNo
      },
      signatures: {
        patient: signatureData || undefined
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-4xl overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]">
        {/* Pinned Header */}
        <div className="bg-gradient-to-r from-red-950 via-slate-900 to-red-950 text-white px-6 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-500/20 border border-red-400/30 flex items-center justify-center text-red-400">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold tracking-tight">Accident Register & Medico-Legal Case (MLC)</h2>
                <span className="font-mono text-[10px] bg-red-500/30 text-red-200 border border-red-400/40 px-2 py-0.5 rounded font-bold">
                  RH/039
                </span>
              </div>
              <p className="text-xs text-red-200">Casualty Trauma Admission, Police Intimation & Wound Certification</p>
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
        <div className="bg-red-50/70 border-b border-red-200 px-6 py-2.5 flex items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-red-900 font-bold flex items-center gap-1.5">
            <Shield className="w-4 h-4 text-red-700" />
            <span>Statutory Medico-Legal Documentation Suite</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => printForm('RH/039')}
              className="px-3 py-1.5 bg-white text-slate-800 hover:bg-slate-100 text-xs font-bold border border-slate-300 rounded-lg flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
            >
              <Printer size={13} className="text-red-700" />
              <span>Print Accident Register</span>
            </button>
            <button
              type="button"
              onClick={() => printForm('POLICE_INTIMATION')}
              className="px-3 py-1.5 bg-white text-slate-800 hover:bg-slate-100 text-xs font-bold border border-slate-300 rounded-lg flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
            >
              <FileText size={13} className="text-blue-700" />
              <span>Police Intimation Foil</span>
            </button>
            <button
              type="button"
              onClick={() => printForm('WOUND_CERTIFICATE')}
              className="px-3 py-1.5 bg-white text-slate-800 hover:bg-slate-100 text-xs font-bold border border-slate-300 rounded-lg flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
            >
              <FileCheck size={13} className="text-emerald-700" />
              <span>Wound Certificate</span>
            </button>
          </div>
        </div>

        {/* Scrollable Form Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
          {/* Patient Demographics */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="font-bold text-slate-800 uppercase tracking-wider text-[11px] flex items-center gap-1.5 border-b pb-2">
              <User className="w-3.5 h-3.5 text-blue-600" />
              Patient Identity & Contact Details
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="text-slate-600 font-bold block mb-1">UHID / Patient ID *</label>
                <input
                  type="text"
                  value={uhid}
                  onChange={e => setUhid(e.target.value)}
                  placeholder="UHID-00123"
                  className="w-full p-2 border border-slate-300 rounded-lg font-mono font-bold bg-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-slate-600 font-bold block mb-1">Patient Full Name *</label>
                <input
                  type="text"
                  value={patientName}
                  onChange={e => setPatientName(e.target.value)}
                  placeholder="Patient Name"
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold bg-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-600 font-bold block mb-1">Age</label>
                  <input
                    type="number"
                    value={age}
                    onChange={e => setAge(e.target.value)}
                    placeholder="Yrs"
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
                    <option value="M">Male</option>
                    <option value="F">Female</option>
                    <option value="O">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-slate-600 font-bold block mb-1">Father / Husband Name</label>
                <input
                  type="text"
                  value={fatherOrHusbandName}
                  onChange={e => setFatherOrHusbandName(e.target.value)}
                  placeholder="Father / Spouse"
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="text-slate-600 font-bold block mb-1">Occupation</label>
                <input
                  type="text"
                  value={occupation}
                  onChange={e => setOccupation(e.target.value)}
                  placeholder="e.g. Driver, Farmer"
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-slate-600 font-bold block mb-1">Residential Address</label>
                <input
                  type="text"
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  placeholder="Full address"
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-slate-600 font-bold block mb-1">Identification Mark 1</label>
                <input
                  type="text"
                  value={mark1}
                  onChange={e => setMark1(e.target.value)}
                  placeholder="e.g. Mole on right clavicle"
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-slate-600 font-bold block mb-1">Identification Mark 2</label>
                <input
                  type="text"
                  value={mark2}
                  onChange={e => setMark2(e.target.value)}
                  placeholder="e.g. Linear scar over left knee"
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                />
              </div>
            </div>
          </div>

          {/* Trauma & Arrival Details */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="font-bold text-slate-800 uppercase tracking-wider text-[11px] flex items-center gap-1.5 border-b pb-2">
              <Car className="w-3.5 h-3.5 text-amber-600" />
              Arrival, Incident & Police Intimation
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-slate-600 font-bold block mb-1">Mode of Arrival</label>
                <select
                  value={modeOfArrival}
                  onChange={e => setModeOfArrival(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold bg-white"
                >
                  <option value="Ambulance">108 / Private Ambulance</option>
                  <option value="Car / Auto">Car / Auto</option>
                  <option value="Wheelchair">Wheelchair</option>
                  <option value="Stretcher">Stretcher</option>
                  <option value="Police Van">Police Vehicle</option>
                  <option value="Walk">Walking</option>
                </select>
              </div>
              <div>
                <label className="text-slate-600 font-bold block mb-1">Brought By (Name) *</label>
                <input
                  type="text"
                  value={broughtBy}
                  onChange={e => setBroughtBy(e.target.value)}
                  placeholder="Person name"
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold bg-white"
                />
              </div>
              <div>
                <label className="text-slate-600 font-bold block mb-1">Relationship</label>
                <input
                  type="text"
                  value={relationship}
                  onChange={e => setRelationship(e.target.value)}
                  placeholder="Relative / Friend / Passerby / Police"
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                />
              </div>

              <div>
                <label className="text-slate-600 font-bold block mb-1">Type of Emergency *</label>
                <select
                  value={emergencyType}
                  onChange={e => setEmergencyType(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold bg-white"
                >
                  <option value="RTA (Road Traffic Accident)">Road Traffic Accident (RTA)</option>
                  <option value="Assault / Physical Violence">Assault / Physical Violence</option>
                  <option value="Fall from Height">Fall from Height</option>
                  <option value="Poisoning / Substance Ingestion">Poisoning / Substance</option>
                  <option value="Burn / Thermal Injury">Burn Injury</option>
                  <option value="Industrial / Workplace Accident">Industrial Accident</option>
                  <option value="Drowning">Drowning</option>
                  <option value="Self Inflicted / Suicide Attempt">Self Inflicted</option>
                </select>
              </div>
              <div>
                <label className="text-slate-600 font-bold block mb-1">Site / Landmark of Accident</label>
                <input
                  type="text"
                  value={landmark}
                  onChange={e => setLandmark(e.target.value)}
                  placeholder="Near Main Bus Stand / Highway"
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="text-slate-600 font-bold block mb-1">Third Party Vehicle No.</label>
                <input
                  type="text"
                  value={thirdPartyVehicleNo}
                  onChange={e => setThirdPartyVehicleNo(e.target.value)}
                  placeholder="TN 36 AB 1234 (if applicable)"
                  className="w-full p-2 border border-slate-300 rounded-lg font-mono bg-white"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="text-slate-600 font-bold block mb-1">Mechanism of Injury & History</label>
                <textarea
                  rows={2}
                  value={mechanismOfInjury}
                  onChange={e => setMechanismOfInjury(e.target.value)}
                  placeholder="Describe exact incident sequence, impact zone, velocity, and time..."
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white resize-none"
                />
              </div>

              <div className="sm:col-span-3 bg-red-100/60 border border-red-200 p-3 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPoliceInformed}
                    onChange={e => setIsPoliceInformed(e.target.checked)}
                    className="w-4 h-4 text-red-600"
                  />
                  <span className="font-bold text-red-950">Police Station Intimated (Mandatory for MLC)</span>
                </label>
                {isPoliceInformed && (
                  <div className="flex items-center gap-2">
                    <span className="text-slate-600 font-semibold">Station:</span>
                    <input
                      type="text"
                      value={policeStation}
                      onChange={e => setPoliceStation(e.target.value)}
                      className="px-2.5 py-1 border border-slate-300 rounded bg-white font-bold"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Injury Classification & Clinical Opinion */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="font-bold text-slate-800 uppercase tracking-wider text-[11px] flex items-center gap-1.5 border-b pb-2">
              <Activity className="w-3.5 h-3.5 text-rose-600" />
              Injuries Sustained & Medico-Legal Opinion
            </div>
            <div className="space-y-2">
              <input
                type="text"
                value={injury1}
                onChange={e => setInjury1(e.target.value)}
                placeholder="Injury 1: e.g. Laceration 4x2 cm over right frontal scalp"
                className="w-full p-2 border border-slate-300 rounded-lg bg-white font-medium"
              />
              <input
                type="text"
                value={injury2}
                onChange={e => setInjury2(e.target.value)}
                placeholder="Injury 2: e.g. Compound fracture both bones of right leg"
                className="w-full p-2 border border-slate-300 rounded-lg bg-white font-medium"
              />
              <input
                type="text"
                value={injury3}
                onChange={e => setInjury3(e.target.value)}
                placeholder="Injury 3: e.g. Multiple abrasions over right shoulder & elbow"
                className="w-full p-2 border border-slate-300 rounded-lg bg-white font-medium"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div>
                <label className="text-slate-600 font-bold block mb-1">Nature of Injury Opinion *</label>
                <select
                  value={injuryNature}
                  onChange={e => setInjuryNature(e.target.value as any)}
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold bg-white"
                >
                  <option value="SIMPLE">SIMPLE</option>
                  <option value="GRIEVOUS">GRIEVOUS</option>
                  <option value="OPINION_RESERVED">OPINION RESERVED</option>
                </select>
              </div>

              <div>
                <label className="text-slate-600 font-bold block mb-1">Casualty Outcome *</label>
                <select
                  value={outcome}
                  onChange={e => setOutcome(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold bg-white"
                >
                  <option value="ADMISSION_TO_WARD">Admitted to Ward / OT</option>
                  <option value="ADMISSION_TO_ICU">Admitted to ICU / Trauma Unit</option>
                  <option value="MANAGED_IN_ER">Treated in ER & Discharged</option>
                  <option value="REFERRED_TO_OTHER">Referred to Tertiary Care</option>
                  <option value="EXPIRED">Expired in Casualty</option>
                </select>
              </div>

              <div>
                <label className="text-slate-600 font-bold block mb-1">Dying Declaration Required?</label>
                <select
                  value={isDyingDeclaration ? 'YES' : 'NO'}
                  onChange={e => setIsDyingDeclaration(e.target.value === 'YES')}
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold bg-white"
                >
                  <option value="NO">NO</option>
                  <option value="YES">YES (Inform Magistrate / Police)</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Pinned Footer */}
        <div className="bg-slate-50 border-t border-slate-200 px-6 py-3.5 flex items-center justify-between shrink-0">
          <div className="text-xs text-slate-500 font-semibold">
            {savedRecord ? `✓ Saved: ${savedRecord.arNumber}` : 'Record will generate AR & Foil numbers on save'}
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
              className="px-5 py-2 bg-red-700 hover:bg-red-800 text-white rounded-xl font-bold text-xs shadow-md shadow-red-700/20 flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              <Save size={14} />
              <span>{saving ? 'Recording MLC...' : 'Save Accident Register Record'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

