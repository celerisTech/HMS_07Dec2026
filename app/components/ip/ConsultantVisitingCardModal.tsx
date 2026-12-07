/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  X, Plus, Printer, RefreshCw, Clock,
  Stethoscope, Bed, CheckCircle, Trash2
} from 'lucide-react';
import { formatDate } from '@/lib/utils/format';
import { toast } from 'sonner';

interface InpatientOption {
  admissionId: string;
  admissionNumber: string;
  admissionDate: string;
  roomNumber: string;
  bedNumber: string;
  diagnosis: string;
  patientId: string;
  uhid: string;
  firstName: string;
  lastName: string;
  age: number;
  gender: string;
  phone: string;
  totalVisits: number;
  todayVisits: number;
}

interface VisitItem {
  id: string;
  admissionId: string;
  patientId: string;
  dayNumber: number;
  visitDate: string;
  visitTime: string;
  doctorId?: string | null;
  doctorName: string;
  specialization?: string | null;
  nurseStaffName?: string | null;
  signature?: string | null;
  visitType?: string;
  remarks?: string | null;
  createdAt?: string;
}

interface DayWiseGroup {
  dayNumber: number;
  date: string;
  visits: VisitItem[];
}

interface ConsultantVisitingCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialAdmissionId?: string;
  initialPatientName?: string;
  loggedInStaffName?: string;
}

export default function ConsultantVisitingCardModal({
  isOpen,
  onClose,
  initialAdmissionId,
  initialPatientName = '',
  loggedInStaffName = 'Staff Nurse',
}: ConsultantVisitingCardModalProps) {
  const [inpatients, setInpatients] = useState<InpatientOption[]>([]);
  const [selectedAdmissionId, setSelectedAdmissionId] = useState<string>(initialAdmissionId || '');
  const [selectedInpatient, setSelectedInpatient] = useState<InpatientOption | null>(null);
  const [admissionDetails, setAdmissionDetails] = useState<any>(null);
  const [dayWiseList, setDayWiseList] = useState<DayWiseGroup[]>([]);
  const [totalVisitsCount, setTotalVisitsCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);

  // Doctors list for dropdown
  const [availableDoctors, setAvailableDoctors] = useState<{ id: string; name: string; spec: string }[]>([]);

  // Add Visit Form State
  const [visitDate, setVisitDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [visitTime, setVisitTime] = useState<string>('11:00 AM');
  const [doctorName, setDoctorName] = useState<string>('');
  const [specialization, setSpecialization] = useState<string>('');
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [nurseStaffName, setNurseStaffName] = useState<string>(loggedInStaffName);
  const [visitType, setVisitType] = useState<string>('ROUTINE');
  const [remarks, setRemarks] = useState<string>('');
  const [showAddForm, setShowAddForm] = useState<boolean>(true);

  // Hospital Branding
  const [hospitalName, setHospitalName] = useState<string>('SARASHWADY HOSPITAL');

  // Fetch active inpatients for dropdown selector
  const fetchInpatients = useCallback(async () => {
    try {
      const res = await fetch('/api/ip/consultant-visits?activeInpatients=true');
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setInpatients(json.data);
      }
    } catch (err) {
      console.error('Failed to load inpatients:', err);
    }
  }, []);

  // Fetch hospital branding
  useEffect(() => {
    fetch('/api/hospital/branding')
      .then(r => r.json())
      .then(res => {
        if (res.success && res.data?.hospitalName) {
          setHospitalName(res.data.hospitalName.toUpperCase());
        }
      })
      .catch(() => {});
  }, []);

  // Fetch doctors for dropdown
  useEffect(() => {
    fetch('/api/employees/available-doctors')
      .then(r => r.json())
      .then(res => {
        if (res.success && Array.isArray(res.data)) {
          setAvailableDoctors(res.data.map((d: any) => ({
            id: d.id,
            name: `Dr. ${d.firstName} ${d.lastName || ''}`.trim(),
            spec: d.specialization || d.qualification || 'Consultant',
          })));
        }
      })
      .catch(() => {});
  }, []);

  // Load Inpatients on modal open
  useEffect(() => {
    if (isOpen) {
      fetchInpatients();
      if (initialAdmissionId) {
        setSelectedAdmissionId(initialAdmissionId);
      }
    }
  }, [isOpen, initialAdmissionId, fetchInpatients]);

  // Load patient's visits when selectedAdmissionId changes
  const loadPatientVisits = useCallback(async (admId: string) => {
    if (!admId) {
      setDayWiseList([]);
      setAdmissionDetails(null);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/ip/consultant-visits?admissionId=${admId}`);
      const json = await res.json();
      if (json.success) {
        setAdmissionDetails(json.admission);
        setDayWiseList(json.dayWiseList || []);
        setTotalVisitsCount(json.totalVisits || 0);

        // Pre-fill doctor if admission has an attending doctor
        if (json.admission?.attendingDoctor && !doctorName) {
          const doc = json.admission.attendingDoctor;
          setDoctorName(`Dr. ${doc.firstName} ${doc.lastName || ''}`.trim());
          setSpecialization(doc.specialization || '');
        }
      } else {
        toast.error(json.error || 'Failed to load visits');
      }
    } catch (err: any) {
      console.error('Error loading patient visits:', err);
      toast.error('Could not load consultant visits');
    } finally {
      setLoading(false);
    }
  }, [doctorName]);

  useEffect(() => {
    if (selectedAdmissionId) {
      loadPatientVisits(selectedAdmissionId);
      const match = inpatients.find(p => p.admissionId === selectedAdmissionId);
      if (match) setSelectedInpatient(match);
    }
  }, [selectedAdmissionId, inpatients, loadPatientVisits]);

  // Handle Doctor Select from Dropdown
  const handleSelectDoctorChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setSelectedDoctorId(val);
    if (val === 'CUSTOM') {
      setDoctorName('');
      setSpecialization('');
    } else {
      const found = availableDoctors.find(d => d.id === val);
      if (found) {
        setDoctorName(found.name);
        setSpecialization(found.spec);
      }
    }
  };

  // Handle Save New Visit
  const handleSaveVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAdmissionId) {
      toast.error('Please select an Inpatient first');
      return;
    }
    if (!doctorName.trim()) {
      toast.error('Please enter or select the Consultant Doctor Name');
      return;
    }
    if (!visitDate) {
      toast.error('Please select Visit Date');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/ip/consultant-visits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          admissionId: selectedAdmissionId,
          visitDate,
          visitTime,
          doctorId: selectedDoctorId && selectedDoctorId !== 'CUSTOM' ? selectedDoctorId : null,
          doctorName: doctorName.trim(),
          specialization: specialization.trim(),
          nurseStaffName: nurseStaffName.trim(),
          signature: nurseStaffName.trim(),
          visitType,
          remarks: remarks.trim(),
        }),
      });

      const json = await res.json();
      if (json.success) {
        toast.success('Consultant visit recorded successfully!');
        setRemarks('');
        loadPatientVisits(selectedAdmissionId);
        fetchInpatients(); // Refresh inpatient visit counters
      } else {
        toast.error(json.error || 'Failed to record visit');
      }
    } catch (err: any) {
      console.error('Error saving visit:', err);
      toast.error('Failed to save visit');
    } finally {
      setSaving(false);
    }
  };

  // Handle Delete Visit
  const handleDeleteVisit = async (visitId: string) => {
    if (!confirm('Are you sure you want to remove this visit entry?')) return;
    try {
      const res = await fetch(`/api/ip/consultant-visits?id=${visitId}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.success) {
        toast.success('Visit entry deleted');
        if (selectedAdmissionId) {
          loadPatientVisits(selectedAdmissionId);
          fetchInpatients();
        }
      } else {
        toast.error(json.error || 'Failed to delete visit');
      }
    } catch (err: any) {
      console.error('Delete error:', err);
      toast.error('Failed to delete visit');
    }
  };

  // Printable Content
  const handlePrint = () => {
    window.print();
  };

  if (!isOpen) return null;

  const currentPatient = admissionDetails?.patient || selectedInpatient;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-300 w-full max-w-5xl flex flex-col max-h-[92vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Top Header Bar */}
        <div className="bg-gradient-to-r from-teal-800 via-teal-700 to-cyan-800 text-white px-4 py-3 flex items-center justify-between shrink-0 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-teal-200">
              <Stethoscope size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-extrabold tracking-tight">
                  Consultant Visiting Card
                </h2>
                <span className="bg-amber-400 text-slate-900 text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider shadow-2xs">
                  Day-Wise Doctor Rounds
                </span>
              </div>
              <p className="text-[11px] text-teal-100/80">
                Log and track bedside visits made by Doctors &amp; Specialists during Inpatient admission
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              disabled={!selectedAdmissionId}
              className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded flex items-center gap-1.5 transition cursor-pointer disabled:opacity-40"
              title="Print Visiting Card Sheet"
            >
              <Printer size={13} />
              <span className="hidden sm:inline">Print Card</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Inpatient Patient Selector (Dropdown when opened without specific admission) */}
        <div className="bg-slate-100 border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 flex-1 min-w-[300px]">
            <label className="text-xs font-bold text-slate-700 whitespace-nowrap">
              Select Inpatient:
            </label>
            <select
              value={selectedAdmissionId}
              onChange={(e) => setSelectedAdmissionId(e.target.value)}
              className="flex-1 max-w-xl px-3 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer shadow-2xs"
            >
              <option value="">-- Choose Admitted Patient (Room / Bed / Name) --</option>
              {inpatients.map((ip) => (
                <option key={ip.admissionId} value={ip.admissionId}>
                  Room {ip.roomNumber || '—'} (Bed {ip.bedNumber || '—'}) • {ip.firstName} {ip.lastName} ({ip.uhid}) — {ip.todayVisits} Visits Today
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => selectedAdmissionId && loadPatientVisits(selectedAdmissionId)}
              disabled={loading || !selectedAdmissionId}
              className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-200 transition cursor-pointer disabled:opacity-40"
              title="Refresh"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(!showAddForm)}
              className="px-3 py-1 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded shadow-2xs flex items-center gap-1 transition cursor-pointer"
            >
              <Plus size={13} />
              <span>{showAddForm ? 'Hide Entry Form' : '+ Add Doctor Visit'}</span>
            </button>
          </div>
        </div>

        {/* Scrollable Content Area */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3.5 bg-slate-50">
          
          {/* Patient Header Card (Matching Physical Visiting Card Header) */}
          {currentPatient && (
            <div className="bg-white border-2 border-slate-300 rounded-lg p-3 sm:p-3.5 shadow-2xs">
              <div className="text-center pb-2 mb-2.5 border-b border-dashed border-slate-200">
                <h3 className="font-black text-sm sm:text-base text-slate-900 tracking-wider">
                  {hospitalName}
                </h3>
                <p className="text-[11px] font-bold text-teal-800 uppercase tracking-widest mt-0.5">
                  Consultant Visiting Card
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 text-xs">
                <div className="bg-slate-50 p-2 rounded border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Hospital / UHID:</span>
                  <span className="font-mono font-bold text-teal-700">{currentPatient.patientId || currentPatient.uhid}</span>
                </div>
                <div className="bg-slate-50 p-2 rounded border border-slate-200 sm:col-span-2">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Patient Name:</span>
                  <span className="font-bold text-slate-900 text-xs sm:text-sm">
                    {currentPatient.firstName} {currentPatient.lastName}
                  </span>
                </div>
                <div className="bg-slate-50 p-2 rounded border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Age / Sex:</span>
                  <span className="font-semibold text-slate-800">
                    {currentPatient.age ? `${currentPatient.age} Y` : '—'} / {currentPatient.gender || '—'}
                  </span>
                </div>
                <div className="bg-slate-50 p-2 rounded border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Room / Bed No:</span>
                  <span className="font-bold text-amber-800 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200">
                    Room {admissionDetails?.roomNumber || selectedInpatient?.roomNumber || '—'} (Bed {admissionDetails?.bedNumber || selectedInpatient?.bedNumber || '—'})
                  </span>
                </div>
                <div className="bg-slate-50 p-2 rounded border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">D.O.A (Admitted):</span>
                  <span className="font-semibold text-slate-800">
                    {formatDate(admissionDetails?.admissionDate || selectedInpatient?.admissionDate)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Nurse Entry Form: Log a Visit */}
          {showAddForm && selectedAdmissionId && (
            <form onSubmit={handleSaveVisit} className="bg-white border-2 border-teal-200 rounded-lg p-3.5 shadow-xs space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <div className="flex items-center gap-1.5 text-xs font-bold text-teal-800">
                  <Plus size={14} className="text-teal-600" />
                  <span>Record Doctor Bedside Visit (Nurse Entry)</span>
                </div>
                <span className="text-[10px] font-semibold text-slate-400">
                  Backdating supported (e.g. log yesterday&apos;s visit anytime)
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 text-xs">
                {/* 1. Date of Visit */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Date of Visit *
                  </label>
                  <input
                    type="date"
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                    required
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                {/* 2. Time of Visit */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Time of Visit *
                  </label>
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={visitTime}
                      onChange={(e) => setVisitTime(e.target.value)}
                      placeholder="e.g. 11:00 AM"
                      required
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                  {/* Quick time pills */}
                  <div className="flex gap-1 mt-1 overflow-x-auto">
                    {['08:00 AM', '11:00 AM', '02:00 PM', '06:00 PM', '08:15 PM'].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setVisitTime(t)}
                        className={`text-[9px] px-1 py-0.2 rounded border transition cursor-pointer whitespace-nowrap ${
                          visitTime === t ? 'bg-teal-700 text-white border-teal-700 font-bold' : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3. Consultant Doctor Selection */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Select Doctor *
                  </label>
                  <select
                    value={selectedDoctorId}
                    onChange={handleSelectDoctorChange}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
                  >
                    <option value="">-- Choose Hospital Doctor --</option>
                    {availableDoctors.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.name} ({doc.spec})
                      </option>
                    ))}
                    <option value="CUSTOM">-- Type External / Other Doctor --</option>
                  </select>
                </div>

                {/* 4. Consultant Name (editable / custom) */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Doctor Name / Degree *
                  </label>
                  <input
                    type="text"
                    value={doctorName}
                    onChange={(e) => setDoctorName(e.target.value)}
                    placeholder="e.g. Dr. V.G.R M.D."
                    required
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              {/* Row 2: Nurse Signature & Clinical Remarks */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs">
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Nurse Staff Signature / Name
                  </label>
                  <input
                    type="text"
                    value={nurseStaffName}
                    onChange={(e) => setNurseStaffName(e.target.value)}
                    placeholder="Nurse Name"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div className="sm:col-span-6">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Clinical Notes / Doctor Advice (Optional)
                  </label>
                  <input
                    type="text"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="e.g. Examined patient, vitals stable, continue current medication"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div className="sm:col-span-3 flex items-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-1.5 px-3 bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs rounded shadow-2xs transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {saving ? (
                      <>
                        <RefreshCw size={12} className="animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle size={13} />
                        <span>Save Doctor Visit</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Main Day-Wise Table (Exact format matching paper sheet) */}
          {!selectedAdmissionId ? (
            <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-slate-500">
              <Bed className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-700">Please select an Admitted Inpatient from the dropdown above</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Their day-wise consultant visiting card records will appear here.</p>
            </div>
          ) : dayWiseList.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-slate-500">
              <CheckCircle className="w-10 h-10 text-teal-400 mx-auto mb-2" />
              <p className="text-xs font-bold text-slate-700">No Consultant Bedside Visits Recorded Yet for this Admission</p>
              <p className="text-[11px] text-slate-400 mt-1 max-w-md mx-auto">
                Use the entry form above to log the first visit made by the doctor. Each visit will be automatically organized day-wise.
              </p>
            </div>
          ) : (
            <div className="bg-white border-2 border-slate-300 rounded-lg overflow-hidden shadow-2xs">
              <div className="bg-slate-100 px-3.5 py-2 border-b border-slate-200 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-800">Visiting Card Table:</span>
                  <span className="bg-teal-100 text-teal-800 font-black px-2 py-0.5 rounded text-[11px]">
                    {totalVisitsCount} Total Visits Recorded
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-600 font-medium">
                    Across {dayWiseList.length} Admission {dayWiseList.length === 1 ? 'Day' : 'Days'}
                  </span>
                </div>
                <span className="text-[10px] text-slate-400 font-medium hidden sm:inline">
                  NABH Compliant Doctor Rounds Register
                </span>
              </div>

              {/* Day-Wise Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 uppercase text-[10px] tracking-wider select-none">
                    <tr>
                      <th className="py-2.5 px-3 border-r border-slate-200 text-center w-12">S.No</th>
                      <th className="py-2.5 px-3 border-r border-slate-200 w-36 whitespace-nowrap">Date / Day</th>
                      <th className="py-2.5 px-4 border-r border-slate-200">Name of the Consultant</th>
                      <th className="py-2.5 px-3 border-r border-slate-200 w-28 whitespace-nowrap">Time of Visit</th>
                      <th className="py-2.5 px-3 border-r border-slate-200 w-36 whitespace-nowrap">Signature / Staff</th>
                      <th className="py-2.5 px-3 text-right w-16">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {dayWiseList.map((dayGroup, groupIdx) => (
                      <React.Fragment key={dayGroup.dayNumber}>
                        {dayGroup.visits.map((visit, vIdx) => {
                          const isFirstOfDay = vIdx === 0;
                          return (
                            <tr
                              key={visit.id}
                              className={`hover:bg-teal-50/40 transition-colors ${
                                groupIdx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'
                              }`}
                            >
                              {/* S.No: Show group index on first row of the day */}
                              <td className="py-2 px-3 border-r border-slate-200 text-center font-bold text-slate-700 align-top">
                                {isFirstOfDay ? (
                                  <span className="w-6 h-6 rounded-full bg-slate-100 border border-slate-300 inline-flex items-center justify-center text-xs font-bold text-slate-800">
                                    {groupIdx + 1}
                                  </span>
                                ) : null}
                              </td>

                              {/* Date & Day: Show on first row of the day */}
                              <td className="py-2 px-3 border-r border-slate-200 font-bold text-slate-800 align-top whitespace-nowrap">
                                {isFirstOfDay ? (
                                  <div>
                                    <div className="text-xs font-bold text-slate-900">
                                      {formatDate(dayGroup.date)}
                                    </div>
                                    <span className="inline-block mt-0.5 text-[10px] font-extrabold bg-teal-50 text-teal-800 border border-teal-200 px-1.5 py-0.2 rounded">
                                      Day {dayGroup.dayNumber}
                                    </span>
                                  </div>
                                ) : null}
                              </td>

                              {/* Name of Consultant */}
                              <td className="py-2 px-4 border-r border-slate-200 align-top">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-bold text-slate-900 text-xs">
                                    {visit.doctorName}
                                  </span>
                                  {visit.specialization && (
                                    <span className="text-[10px] font-medium text-slate-500">
                                      ({visit.specialization})
                                    </span>
                                  )}
                                </div>
                                {visit.remarks && (
                                  <p className="text-[11px] text-slate-500 italic mt-0.5">
                                    Note: {visit.remarks}
                                  </p>
                                )}
                              </td>

                              {/* Time of Visit */}
                              <td className="py-2 px-3 border-r border-slate-200 font-mono font-bold text-slate-800 align-top whitespace-nowrap">
                                <div className="flex items-center gap-1">
                                  <Clock size={11} className="text-slate-400 shrink-0" />
                                  <span>{visit.visitTime}</span>
                                </div>
                              </td>

                              {/* Signature / Staff Nurse */}
                              <td className="py-2 px-3 border-r border-slate-200 font-medium text-slate-700 align-top text-[11px] whitespace-nowrap">
                                <span className="bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 text-slate-700 font-semibold block w-fit">
                                  {visit.signature || visit.nurseStaffName || 'Staff Nurse'}
                                </span>
                              </td>

                              {/* Action: Delete */}
                              <td className="py-2 px-3 text-right align-top">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteVisit(visit.id)}
                                  className="text-slate-300 hover:text-red-600 p-1 rounded transition cursor-pointer"
                                  title="Delete this visit entry"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Table Footer with Summary */}
              <div className="bg-slate-50 px-4 py-2.5 border-t border-slate-200 flex flex-wrap items-center justify-between text-xs text-slate-600">
                <div className="flex items-center gap-3">
                  <span className="font-semibold">
                    Total Doctor Rounds: <strong className="text-slate-900">{totalVisitsCount} Visits</strong>
                  </span>
                  <span>·</span>
                  <span className="font-semibold">
                    Status: <strong className="text-teal-700">Auto-saved to Patient History</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-3 py-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold text-xs rounded flex items-center gap-1 transition cursor-pointer shadow-2xs"
                >
                  <Printer size={12} />
                  <span>Print Sheet</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
