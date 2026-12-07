'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { X, Search, Check, Settings } from 'lucide-react';
import { toast } from 'sonner';

export interface DiagnosisGroup {
  id: string;
  group: string;
  diagnoses: string[];
}

export const DEFAULT_DIAGNOSIS_GROUPS: DiagnosisGroup[] = [
  {
    id: 'cardiac',
    group: 'Cardiac',
    diagnoses: [
      'Hypertension',
      'Coronary Artery Disease',
      'Arrhythmia',
      'Heart Failure',
      'Valvular Heart Disease',
      'Angina Pectoris',
    ],
  },
  {
    id: 'fever',
    group: 'Fever',
    diagnoses: [
      'Viral fever',
      'Dengue Fever',
      'Malaria',
      'Typhoid Fever',
      'Urinary Tract Infection',
      'Acute Upper Respiratory Infection',
    ],
  },
  {
    id: 'teeth',
    group: 'Teeth',
    diagnoses: [
      'Dental caries',
      'Gingivitis',
      'Periodontitis',
      'Pulpitis',
      'Periapical abscess',
      'Tooth attrition',
    ],
  },
  {
    id: 'ortho',
    group: 'Orthopedic / Spine',
    diagnoses: [
      'Lumbar Spondylosis',
      'Sciatica / Radiculopathy',
      'Cervical Spondylosis',
      'Osteoarthritis Knee',
      'Myofascial Pain Syndrome',
      'Intervertebral disc prolapse',
    ],
  },
  {
    id: 'respiratory',
    group: 'Respiratory',
    diagnoses: [
      'Bronchial Asthma',
      'Acute Bronchitis',
      'COPD',
      'Allergic Rhinitis',
      'Community Acquired Pneumonia',
      'Pharyngitis / Tonsillitis',
    ],
  },
  {
    id: 'gastro',
    group: 'Gastroenterology',
    diagnoses: [
      'GERD (Gastroesophageal Reflux Disease)',
      'Acute Gastroenteritis',
      'Peptic Ulcer Disease',
      'Irritable Bowel Syndrome',
      'Gastritis / Hyperacidity',
      'Fatty Liver Disease (NAFLD)',
    ],
  },
  {
    id: 'endocrine',
    group: 'Endocrine / Metabolic',
    diagnoses: [
      'Type 2 Diabetes Mellitus',
      'Type 1 Diabetes Mellitus',
      'Hypothyroidism',
      'Hyperthyroidism',
      'Dyslipidemia',
      'Hyperuricemia / Gout',
    ],
  },
  {
    id: 'neuro',
    group: 'Neurology',
    diagnoses: [
      'Tension Headache',
      'Migraine without Aura',
      'Benign Paroxysmal Positional Vertigo',
      'Cerebrovascular Accident (Stroke)',
      'Peripheral Neuropathy',
    ],
  },
  {
    id: 'derma',
    group: 'Dermatology',
    diagnoses: [
      'Tinea Corporis / Fungal Dermatitis',
      'Contact Dermatitis',
      'Urticaria',
      'Acne Vulgaris',
      'Atopic Eczema',
    ],
  },
];

interface DiagnosisPicklistModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (selectedDiagnoses: string[]) => void;
  currentValue?: string;
}

export default function DiagnosisPicklistModal({
  isOpen,
  onClose,
  onApply,
  currentValue = '',
}: DiagnosisPicklistModalProps) {
  const [filterText, setFilterText] = useState('');
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [showOnlySelected, setShowOnlySelected] = useState(false);
  const [groups, setGroups] = useState<DiagnosisGroup[]>(DEFAULT_DIAGNOSIS_GROUPS);

  // Master mode toggle
  const [showMasterModal, setShowMasterModal] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newDiagnosisText, setNewDiagnosisText] = useState('');

  // Load custom master from localStorage if available
  useEffect(() => {
    try {
      const saved = localStorage.getItem('hms_diagnosis_master');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setGroups(parsed);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  // Pre-select matches
  useEffect(() => {
    if (isOpen) {
      setFilterText('');
      setShowOnlySelected(false);
      const preSelected = new Set<string>();
      if (currentValue) {
        const lines = currentValue
          .split('\n')
          .map((line) => line.replace(/^[•\-\*]\s*/, '').trim())
          .filter(Boolean);

        groups.forEach((g) => {
          g.diagnoses.forEach((d) => {
            if (lines.some((l) => l.toLowerCase() === d.toLowerCase())) {
              preSelected.add(d);
            }
          });
        });
      }
      setSelectedItems(preSelected);
    }
  }, [isOpen, currentValue, groups]);

  const filteredGroups = useMemo(() => {
    const query = filterText.trim().toLowerCase();
    return groups
      .map((g) => {
        let matching = g.diagnoses;
        if (query) {
          const groupMatch = g.group.toLowerCase().includes(query);
          if (!groupMatch) {
            matching = matching.filter((d) => d.toLowerCase().includes(query));
          }
        }
        if (showOnlySelected) {
          matching = matching.filter((d) => selectedItems.has(d));
        }
        return {
          ...g,
          diagnoses: matching,
        };
      })
      .filter((g) => g.diagnoses.length > 0);
  }, [groups, filterText, showOnlySelected, selectedItems]);

  if (!isOpen) return null;

  const handleToggleDiagnosis = (diag: string) => {
    const next = new Set(selectedItems);
    if (next.has(diag)) next.delete(diag);
    else next.add(diag);
    setSelectedItems(next);
  };

  const handleToggleGroup = (group: DiagnosisGroup) => {
    const next = new Set(selectedItems);
    const allSelected = group.diagnoses.every((d) => next.has(d));
    if (allSelected) {
      group.diagnoses.forEach((d) => next.delete(d));
    } else {
      group.diagnoses.forEach((d) => next.add(d));
    }
    setSelectedItems(next);
  };

  const handleDeselectAll = () => {
    setSelectedItems(new Set());
  };

  const handleConfirmApply = () => {
    const list = Array.from(selectedItems);
    onApply(list);
    toast.success(`Applied ${list.length} diagnosis(es)`);
    onClose();
  };

  const handleAddMasterDiagnosis = () => {
    if (!newDiagnosisText.trim()) return;
    const groupTarget = newGroupName.trim() || 'General';
    const updated = [...groups];
    const existing = updated.find(
      (g) => g.group.toLowerCase() === groupTarget.toLowerCase()
    );

    if (existing) {
      if (!existing.diagnoses.includes(newDiagnosisText.trim())) {
        existing.diagnoses.push(newDiagnosisText.trim());
      }
    } else {
      updated.push({
        id: `custom_${Date.now()}`,
        group: groupTarget,
        diagnoses: [newDiagnosisText.trim()],
      });
    }

    setGroups(updated);
    try {
      localStorage.setItem('hms_diagnosis_master', JSON.stringify(updated));
    } catch {
      // ignore
    }

    const next = new Set(selectedItems);
    next.add(newDiagnosisText.trim());
    setSelectedItems(next);

    setNewDiagnosisText('');
    setShowMasterModal(false);
    toast.success(`Added "${newDiagnosisText.trim()}" to ${groupTarget}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="relative w-full max-w-3xl bg-white rounded-lg shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Top-Right Close Button */}
        <button
          onClick={onClose}
          type="button"
          title="Close"
          className="absolute top-2.5 right-2.5 z-20 w-7 h-7 bg-slate-800 hover:bg-slate-950 text-white rounded-full flex items-center justify-center shadow-md transition-all cursor-pointer border border-white"
        >
          <X size={14} />
        </button>

        {/* ── Top Blue Banner ──────────────────────────────────────────────── */}
        <div className="bg-[#e8f4f8] border-b border-[#cde4ec] px-4 py-2.5 flex items-center justify-between pr-12">
          <span className="text-[#1e6b80] font-semibold text-xs sm:text-sm tracking-wide">
            Diagnosis list can be managed from Diagnosis Master
          </span>
          <button
            type="button"
            onClick={() => setShowMasterModal(true)}
            className="bg-[#e46a1b] hover:bg-[#d05c12] text-white text-[11px] sm:text-xs font-semibold px-3 py-1.5 rounded shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Settings size={12} />
            Diagnosis Master
          </button>
        </div>

        {/* ── Search / Filter Bar ──────────────────────────────────────────── */}
        <div className="p-3 bg-white border-b border-slate-200">
          <div className="relative">
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Type here to filter"
              className="w-full bg-white border border-slate-300 rounded px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-teal-500 focus:border-teal-500 transition-all"
              autoFocus
            />
            {filterText && (
              <button
                type="button"
                onClick={() => setFilterText('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {/* ── Table Container ──────────────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200 text-slate-800 text-xs font-bold">
              <tr>
                <th className="py-2.5 px-4 w-[60%] border-r border-slate-200">Name</th>
                <th className="py-2.5 px-4 w-[25%] border-r border-slate-200">Group</th>
                <th className="py-2.5 px-4 w-[15%] text-right whitespace-nowrap">
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={handleDeselectAll}
                      className="bg-[#f0ad4e] hover:bg-[#ec971f] text-white text-[10px] font-semibold px-2 py-0.5 rounded shadow-xs transition-colors cursor-pointer"
                    >
                      Deselect All
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowOnlySelected(!showOnlySelected)}
                      className={`${
                        showOnlySelected
                          ? 'bg-[#d9534f] ring-2 ring-rose-400'
                          : 'bg-[#e46a1b] hover:bg-[#d05c12]'
                      } text-white text-[10px] font-semibold px-2 py-0.5 rounded shadow-xs transition-colors cursor-pointer`}
                    >
                      {showOnlySelected ? 'Show All' : 'Show Selected'}
                    </button>
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs text-slate-700">
              {filteredGroups.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-8 text-center text-slate-400 font-medium">
                    {showOnlySelected
                      ? 'No diagnoses currently selected.'
                      : `No diagnoses found matching "${filterText}".`}
                  </td>
                </tr>
              ) : (
                filteredGroups.map((group) => {
                  const allInGroupSelected =
                    group.diagnoses.length > 0 &&
                    group.diagnoses.every((d) => selectedItems.has(d));
                  const someInGroupSelected =
                    group.diagnoses.some((d) => selectedItems.has(d)) &&
                    !allInGroupSelected;

                  return (
                    <tr
                      key={group.id}
                      className="hover:bg-slate-50/80 transition-colors align-top"
                    >
                      <td className="py-3 px-4 border-r border-slate-200">
                        <ul className="space-y-1">
                          {group.diagnoses.map((d) => {
                            const isChecked = selectedItems.has(d);
                            return (
                              <li
                                key={d}
                                onClick={() => handleToggleDiagnosis(d)}
                                className={`flex items-start gap-1.5 cursor-pointer select-none rounded px-1.5 py-0.5 transition-colors ${
                                  isChecked
                                    ? 'bg-teal-50 text-teal-900 font-semibold'
                                    : 'hover:bg-slate-100 text-slate-800'
                                }`}
                              >
                                <span className="text-slate-400 font-bold">•</span>
                                <span className="flex-1">{d}</span>
                                {isChecked && (
                                  <Check size={12} className="text-teal-600 mt-0.5" />
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </td>

                      <td className="py-3 px-4 border-r border-slate-200 font-medium text-slate-800">
                        {group.group}
                      </td>

                      <td className="py-3 px-4 text-center">
                        <label className="inline-flex items-center justify-center cursor-pointer p-1">
                          <input
                            type="checkbox"
                            checked={allInGroupSelected}
                            ref={(el) => {
                              if (el) el.indeterminate = someInGroupSelected;
                            }}
                            onChange={() => handleToggleGroup(group)}
                            className="w-4 h-4 text-teal-600 rounded border-slate-300 focus:ring-teal-500 cursor-pointer"
                          />
                        </label>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ── Bottom Modal Footer ──────────────────────────────────────────── */}
        <div className="bg-slate-50 border-t border-slate-200 px-4 py-3 flex items-center justify-between">
          <div className="text-xs text-slate-600 font-medium">
            <span className="font-bold text-slate-900">{selectedItems.size}</span> diagnosis(es) selected
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmApply}
              className="px-4 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Check size={13} />
              Apply to Diagnosis
            </button>
          </div>
        </div>

        {/* ── Embedded Diagnosis Master Modal ─────────────────────────────── */}
        {showMasterModal && (
          <div className="absolute inset-0 z-30 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-lg shadow-xl border border-slate-300 w-full max-w-md p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <h4 className="font-bold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Settings size={13} className="text-teal-600" />
                  Diagnosis Master
                </h4>
                <button
                  type="button"
                  onClick={() => setShowMasterModal(false)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X size={14} />
                </button>
              </div>

              <p className="text-[11px] text-slate-600">
                Add a new clinical diagnosis to the master picklist groups.
              </p>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Group / Category
                </label>
                <input
                  type="text"
                  placeholder="e.g. Cardiac, Fever, Orthopedic..."
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  className="w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-500"
                  list="diagnosis-group-datalist"
                />
                <datalist id="diagnosis-group-datalist">
                  {groups.map((g) => (
                    <option key={g.id} value={g.group} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Diagnosis Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Acute Appendicitis"
                  value={newDiagnosisText}
                  onChange={(e) => setNewDiagnosisText(e.target.value)}
                  className="w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-500"
                  autoFocus
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowMasterModal(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAddMasterDiagnosis}
                  disabled={!newDiagnosisText.trim()}
                  className="px-3.5 py-1.5 bg-[#e46a1b] hover:bg-[#d05c12] text-white text-xs font-semibold rounded disabled:opacity-50 transition-colors"
                >
                  Save to Master
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
