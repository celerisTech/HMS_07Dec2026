'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Stethoscope, MessageSquare, Plus, Search, Trash2, Edit2, Save, X,
  FolderPlus, Tag, Layers, RefreshCw, Check
} from 'lucide-react';
import { DEFAULT_COMPLAINT_GROUPS, ComplaintGroup } from '@/app/components/op/ChiefComplaintPicklistModal';
import { DEFAULT_DIAGNOSIS_GROUPS, DiagnosisGroup } from '@/app/components/op/DiagnosisPicklistModal';
import ConfirmDialog from '@/app/components/ConfirmDialog';

const toast = {
  success: (msg: string) => {
    if (typeof window !== 'undefined') {
      import('sonner').then(m => m.toast.success(msg)).catch(() => {});
    }
  },
  error: (msg: string) => {
    if (typeof window !== 'undefined') {
      import('sonner').then(m => m.toast.error(msg)).catch(() => {});
    }
  }
};

export default function ClinicalPicklistsSettingsView() {
  const [activeSubTab, setActiveSubTab] = useState<'complaints' | 'diagnoses'>('complaints');

  // ── Chief Complaints State ──
  const [complaintGroups, setComplaintGroups] = useState<ComplaintGroup[]>(DEFAULT_COMPLAINT_GROUPS);
  const [complaintSearch, setComplaintSearch] = useState('');
  const [selectedComplaintGroup, setSelectedComplaintGroup] = useState<string>('All');
  const [isAddComplaintModal, setIsAddComplaintModal] = useState(false);
  const [newComplaintText, setNewComplaintText] = useState('');
  const [newComplaintGroupName, setNewComplaintGroupName] = useState('General / Constitutional');

  // ── Diagnosis Specialty State ──
  const [diagnosisGroups, setDiagnosisGroups] = useState<DiagnosisGroup[]>(DEFAULT_DIAGNOSIS_GROUPS);
  const [diagnosisSearch, setDiagnosisSearch] = useState('');
  const [selectedDiagnosisGroup, setSelectedDiagnosisGroup] = useState<string>('All');
  const [isAddDiagnosisModal, setIsAddDiagnosisModal] = useState(false);
  const [newDiagnosisText, setNewDiagnosisText] = useState('');
  const [newDiagnosisGroupName, setNewDiagnosisGroupName] = useState('Cardiac');

  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {}
  });

  const persistPicklistMaster = async (
    storageKey: string,
    settingKey: 'chief_complaint_picklist_master' | 'diagnosis_picklist_master',
    data: unknown[]
  ) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(data));
    } catch {}
    try {
      const res = await fetch('/api/admin/hospital-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: settingKey, value: data }),
      });
      if (!res.ok) {
        toast.error('Saved locally, but failed to sync picklist to server');
      }
    } catch {
      toast.error('Saved locally, but failed to sync picklist to server');
    }
  };

  // Load from DB (hospital-settings) with localStorage fallback on mount
  useEffect(() => {
    let cancelled = false;

    const loadLocalFallback = () => {
      try {
        const savedComplaints = localStorage.getItem('hms_chief_complaint_master');
        if (savedComplaints) {
          const parsed = JSON.parse(savedComplaints);
          if (!cancelled && Array.isArray(parsed) && parsed.length > 0) setComplaintGroups(parsed);
        }
      } catch {}

      try {
        const savedDiagnoses = localStorage.getItem('hms_diagnosis_master');
        if (savedDiagnoses) {
          const parsed = JSON.parse(savedDiagnoses);
          if (!cancelled && Array.isArray(parsed) && parsed.length > 0) setDiagnosisGroups(parsed);
        }
      } catch {}
    };

    const loadFromServer = async () => {
      loadLocalFallback();
      try {
        const res = await fetch('/api/admin/hospital-settings');
        if (!res.ok) return;
        const json = await res.json();
        const data = json?.data;
        if (!data || cancelled) return;

        if (Array.isArray(data.chief_complaint_picklist_master) && data.chief_complaint_picklist_master.length > 0) {
          setComplaintGroups(data.chief_complaint_picklist_master);
          try {
            localStorage.setItem('hms_chief_complaint_master', JSON.stringify(data.chief_complaint_picklist_master));
          } catch {}
        }

        if (Array.isArray(data.diagnosis_picklist_master) && data.diagnosis_picklist_master.length > 0) {
          setDiagnosisGroups(data.diagnosis_picklist_master);
          try {
            localStorage.setItem('hms_diagnosis_master', JSON.stringify(data.diagnosis_picklist_master));
          } catch {}
        }
      } catch {}
    };

    loadFromServer();
    return () => {
      cancelled = true;
    };
  }, []);

  // Save Complaints
  const handleSaveComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedComplaint = newComplaintText.trim();
    if (!trimmedComplaint) return;

    const groupTarget = newComplaintGroupName.trim() || 'General';
    const updated = complaintGroups.map(g => ({ ...g, complaints: [...g.complaints] }));
    const existing = updated.find(g => g.group.toLowerCase() === groupTarget.toLowerCase());

    if (existing) {
      if (!existing.complaints.includes(trimmedComplaint)) {
        existing.complaints.unshift(trimmedComplaint);
      }
    } else {
      updated.unshift({
        id: `custom_${Date.now()}`,
        group: groupTarget,
        complaints: [trimmedComplaint]
      });
    }

    setComplaintGroups(updated);
    await persistPicklistMaster('hms_chief_complaint_master', 'chief_complaint_picklist_master', updated);

    setNewComplaintText('');
    setIsAddComplaintModal(false);
    toast.success(`Complaint added to ${groupTarget}`);
  };

  const handleDeleteComplaint = (groupName: string, complaint: string) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Remove Complaint',
      message: `Remove "${complaint}" from ${groupName}?`,
      onConfirm: async () => {
        const updated = complaintGroups.map(g => {
          if (g.group === groupName) {
            return { ...g, complaints: g.complaints.filter(c => c !== complaint) };
          }
          return g;
        });
        setComplaintGroups(updated);
        await persistPicklistMaster('hms_chief_complaint_master', 'chief_complaint_picklist_master', updated);
        toast.success(`Removed "${complaint}"`);
      }
    });
  };

  // Save Diagnoses
  const handleSaveDiagnosis = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedDiagnosis = newDiagnosisText.trim();
    if (!trimmedDiagnosis) return;

    const groupTarget = newDiagnosisGroupName.trim() || 'General';
    const updated = diagnosisGroups.map(g => ({ ...g, diagnoses: [...g.diagnoses] }));
    const existing = updated.find(g => g.group.toLowerCase() === groupTarget.toLowerCase());

    if (existing) {
      if (!existing.diagnoses.includes(trimmedDiagnosis)) {
        existing.diagnoses.unshift(trimmedDiagnosis);
      }
    } else {
      updated.unshift({
        id: `custom_${Date.now()}`,
        group: groupTarget,
        diagnoses: [trimmedDiagnosis]
      });
    }

    setDiagnosisGroups(updated);
    await persistPicklistMaster('hms_diagnosis_master', 'diagnosis_picklist_master', updated);

    setNewDiagnosisText('');
    setIsAddDiagnosisModal(false);
    toast.success(`Diagnosis added to ${groupTarget}`);
  };

  const handleDeleteDiagnosis = (groupName: string, diag: string) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Remove Diagnosis',
      message: `Remove "${diag}" from ${groupName}?`,
      onConfirm: async () => {
        const updated = diagnosisGroups.map(g => {
          if (g.group === groupName) {
            return { ...g, diagnoses: g.diagnoses.filter(d => d !== diag) };
          }
          return g;
        });
        setDiagnosisGroups(updated);
        await persistPicklistMaster('hms_diagnosis_master', 'diagnosis_picklist_master', updated);
        toast.success(`Removed "${diag}"`);
      }
    });
  };

  // Filtered Complaints
  const filteredComplaints = useMemo(() => {
    const list: { group: string; complaint: string }[] = [];
    complaintGroups.forEach(g => {
      if (selectedComplaintGroup === 'All' || g.group === selectedComplaintGroup) {
        g.complaints.forEach(c => {
          if (!complaintSearch || c.toLowerCase().includes(complaintSearch.toLowerCase()) || g.group.toLowerCase().includes(complaintSearch.toLowerCase())) {
            list.push({ group: g.group, complaint: c });
          }
        });
      }
    });
    return list;
  }, [complaintGroups, selectedComplaintGroup, complaintSearch]);

  // Filtered Diagnoses
  const filteredDiagnoses = useMemo(() => {
    const list: { group: string; diagnosis: string }[] = [];
    diagnosisGroups.forEach(g => {
      if (selectedDiagnosisGroup === 'All' || g.group === selectedDiagnosisGroup) {
        g.diagnoses.forEach(d => {
          if (!diagnosisSearch || d.toLowerCase().includes(diagnosisSearch.toLowerCase()) || g.group.toLowerCase().includes(diagnosisSearch.toLowerCase())) {
            list.push({ group: g.group, diagnosis: d });
          }
        });
      }
    });
    return list;
  }, [diagnosisGroups, selectedDiagnosisGroup, diagnosisSearch]);

  const totalComplaintsCount = useMemo(() => complaintGroups.reduce((acc, g) => acc + g.complaints.length, 0), [complaintGroups]);
  const totalDiagnosesCount = useMemo(() => diagnosisGroups.reduce((acc, g) => acc + g.diagnoses.length, 0), [diagnosisGroups]);

  return (
    <div className="space-y-3.5">
      {/* ── Sub Header Bar & Mode Toggle ── */}
      <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
              <Layers size={16} className="text-teal-700" />
              Clinical Picklists Master
            </h2>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
              {activeSubTab === 'complaints' ? `${totalComplaintsCount} Complaints` : `${totalDiagnosesCount} Specialty Diagnoses`}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Centrally manage chief complaints and specialty clinical diagnoses used across doctor consultation screens
          </p>
        </div>

        {/* Sub-Tab Switcher */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-md border border-slate-200">
          <button
            type="button"
            onClick={() => setActiveSubTab('complaints')}
            className={`px-3 py-1 rounded text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeSubTab === 'complaints'
                ? 'bg-white text-teal-800 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MessageSquare size={13} className="text-teal-700" />
            <span>Chief Complaints ({totalComplaintsCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('diagnoses')}
            className={`px-3 py-1 rounded text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeSubTab === 'diagnoses'
                ? 'bg-white text-teal-800 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Stethoscope size={13} className="text-indigo-700" />
            <span>Specialty Diagnoses ({totalDiagnosesCount})</span>
          </button>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════
          SUB-TAB 1: CHIEF COMPLAINTS MASTER
         ══════════════════════════════════════════════════════════ */}
      {activeSubTab === 'complaints' && (
        <div className="space-y-3.5">
          {/* Controls Strip */}
          <div className="bg-white p-3 border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={complaintSearch}
                onChange={(e) => setComplaintSearch(e.target.value)}
                placeholder="Search symptom, complaint, or group..."
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 font-medium"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={selectedComplaintGroup}
                onChange={(e) => setSelectedComplaintGroup(e.target.value)}
                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 font-semibold focus:outline-none focus:border-teal-500 shadow-2xs cursor-pointer"
              >
                <option value="All">All Groups ({complaintGroups.length})</option>
                {complaintGroups.map(g => (
                  <option key={g.id} value={g.group}>{g.group} ({g.complaints.length})</option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setIsAddComplaintModal(true)}
                className="px-3.5 py-1.5 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Plus size={13} className="stroke-[3]" />
                Add Complaint
              </button>
            </div>
          </div>

          {/* Complaints Table */}
          <div className="bg-white border border-slate-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto max-h-[550px] overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200 text-slate-700 uppercase font-bold text-[11px] tracking-wider">
                  <tr>
                    <th className="py-2.5 px-3.5 text-center w-12">#</th>
                    <th className="py-2.5 px-3.5">Complaint / Clinical Symptom</th>
                    <th className="py-2.5 px-3.5 w-60">Symptom Category / Group</th>
                    <th className="py-2.5 px-3.5 text-center w-24">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredComplaints.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-slate-400 italic">
                        No complaints found matching your search.
                      </td>
                    </tr>
                  ) : (
                    filteredComplaints.map((item, idx) => (
                      <tr key={`${item.group}-${item.complaint}-${idx}`} className="hover:bg-teal-50/40 transition-colors">
                        <td className="py-2.5 px-3.5 text-center text-slate-400 font-mono text-[11px]">
                          {idx + 1}.
                        </td>
                        <td className="py-2.5 px-3.5 font-bold text-slate-900">
                          {item.complaint}
                        </td>
                        <td className="py-2.5 px-3.5">
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                            {item.group}
                          </span>
                        </td>
                        <td className="py-2.5 px-3.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleDeleteComplaint(item.group, item.complaint)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors"
                            title="Remove complaint"
                          >
                            <Trash2 size={13} />
                          </button>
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

      {/* ══════════════════════════════════════════════════════════
          SUB-TAB 2: DIAGNOSIS SPECIALTY MASTER
         ══════════════════════════════════════════════════════════ */}
      {activeSubTab === 'diagnoses' && (
        <div className="space-y-3.5">
          {/* Controls Strip */}
          <div className="bg-white p-3 border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={diagnosisSearch}
                onChange={(e) => setDiagnosisSearch(e.target.value)}
                placeholder="Search disease or specialty category..."
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 font-medium"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={selectedDiagnosisGroup}
                onChange={(e) => setSelectedDiagnosisGroup(e.target.value)}
                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 font-semibold focus:outline-none focus:border-teal-500 shadow-2xs cursor-pointer"
              >
                <option value="All">All Specialties ({diagnosisGroups.length})</option>
                {diagnosisGroups.map(g => (
                  <option key={g.id} value={g.group}>{g.group} ({g.diagnoses.length})</option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setIsAddDiagnosisModal(true)}
                className="px-3.5 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Plus size={13} className="stroke-[3]" />
                Add Diagnosis
              </button>
            </div>
          </div>

          {/* Diagnoses Table */}
          <div className="bg-white border border-slate-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto max-h-[550px] overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200 text-slate-700 uppercase font-bold text-[11px] tracking-wider">
                  <tr>
                    <th className="py-2.5 px-3.5 text-center w-12">#</th>
                    <th className="py-2.5 px-3.5">Clinical Diagnosis / Disease Name</th>
                    <th className="py-2.5 px-3.5 w-60">Medical Specialty</th>
                    <th className="py-2.5 px-3.5 text-center w-24">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDiagnoses.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-slate-400 italic">
                        No diagnoses found matching your search.
                      </td>
                    </tr>
                  ) : (
                    filteredDiagnoses.map((item, idx) => (
                      <tr key={`${item.group}-${item.diagnosis}-${idx}`} className="hover:bg-indigo-50/40 transition-colors">
                        <td className="py-2.5 px-3.5 text-center text-slate-400 font-mono text-[11px]">
                          {idx + 1}.
                        </td>
                        <td className="py-2.5 px-3.5 font-bold text-slate-900">
                          {item.diagnosis}
                        </td>
                        <td className="py-2.5 px-3.5">
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200">
                            {item.group}
                          </span>
                        </td>
                        <td className="py-2.5 px-3.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleDeleteDiagnosis(item.group, item.diagnosis)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors"
                            title="Remove diagnosis"
                          >
                            <Trash2 size={13} />
                          </button>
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

      {/* ── Add Complaint Modal ── */}
      {isAddComplaintModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-2xs animate-in fade-in duration-150">
          <div className="bg-white rounded-lg shadow-2xl border border-slate-300 w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="bg-[#f8fafc] border-b border-slate-200 px-4 py-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <MessageSquare size={15} className="text-teal-600" />
                Add Chief Complaint
              </h3>
              <button
                type="button"
                onClick={() => setIsAddComplaintModal(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleSaveComplaint} className="p-4 space-y-3.5 text-xs">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Complaint / Symptom Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={newComplaintText}
                  onChange={(e) => setNewComplaintText(e.target.value)}
                  placeholder="e.g. Chest Tightness, Blurred Vision"
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs font-medium"
                  autoFocus
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Symptom Group / Category
                </label>
                <input
                  type="text"
                  value={newComplaintGroupName}
                  onChange={(e) => setNewComplaintGroupName(e.target.value)}
                  list="complaint-group-datalist"
                  placeholder="Type or select group..."
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                />
                <datalist id="complaint-group-datalist">
                  {complaintGroups.map(g => (
                    <option key={g.id} value={g.group} />
                  ))}
                </datalist>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsAddComplaintModal(false)}
                  className="px-3.5 py-1.5 border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded shadow-2xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Save size={13} />
                  Save Complaint
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Add Diagnosis Modal ── */}
      {isAddDiagnosisModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-2xs animate-in fade-in duration-150">
          <div className="bg-white rounded-lg shadow-2xl border border-slate-300 w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="bg-[#f8fafc] border-b border-slate-200 px-4 py-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Stethoscope size={15} className="text-teal-700" />
                Add Specialty Diagnosis
              </h3>
              <button
                type="button"
                onClick={() => setIsAddDiagnosisModal(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleSaveDiagnosis} className="p-4 space-y-3.5 text-xs">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Diagnosis / Disease Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={newDiagnosisText}
                  onChange={(e) => setNewDiagnosisText(e.target.value)}
                  placeholder="e.g. Acute Appendicitis, Glaucoma"
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs font-medium"
                  autoFocus
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Medical Specialty Group
                </label>
                <input
                  type="text"
                  value={newDiagnosisGroupName}
                  onChange={(e) => setNewDiagnosisGroupName(e.target.value)}
                  list="diagnosis-group-datalist"
                  placeholder="Type or select specialty..."
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                />
                <datalist id="diagnosis-group-datalist">
                  {diagnosisGroups.map(g => (
                    <option key={g.id} value={g.group} />
                  ))}
                </datalist>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsAddDiagnosisModal(false)}
                  className="px-3.5 py-1.5 border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-teal-700 hover:bg-teal-800 text-white font-bold rounded shadow-2xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Save size={13} />
                  Save Diagnosis
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Confirm Delete Dialog ── */}
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog({ ...confirmDialog, isOpen: false })}
      />
    </div>
  );
}
