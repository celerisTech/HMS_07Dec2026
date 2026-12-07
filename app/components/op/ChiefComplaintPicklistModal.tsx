'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { X, Search, Plus, Trash2, Check, ArrowRight, Settings } from 'lucide-react';
import { toast } from 'sonner';

export interface ComplaintGroup {
  id: string;
  group: string;
  complaints: string[];
}

export const DEFAULT_COMPLAINT_GROUPS: ComplaintGroup[] = [
  {
    id: 'general',
    group: 'General',
    complaints: [
      'Consultation',
      'Routine Health Checkup',
      'General Body Weakness / Fatigue',
      'Loss of appetite',
      'Weight loss',
      'Follow-up visit',
    ],
  },
  {
    id: 'teeth',
    group: 'Teeth',
    complaints: [
      'Tooth pain',
      'Tooth sensitivity',
      'Bleeding gums',
      'Swelling in the gums',
      'Difficulty chewing',
    ],
  },
  {
    id: 'back_pain',
    group: 'Back Pain',
    complaints: [
      'Back pain',
      'Back pain radiating to the legs',
      'Back pain with stiffness',
      'Back pain aggravated by movement',
      'Back pain with numbness or tingling in the legs',
    ],
  },
  {
    id: 'cardiac',
    group: 'Cardiac',
    complaints: [
      'Chest pain',
      'Palpitations',
      'Shortness of breath on exertion',
      'Swelling of bilateral legs',
      'Dizziness / Syncope',
    ],
  },
  {
    id: 'fever',
    group: 'Fever',
    complaints: [
      'Viral fever',
      'High grade fever with chills',
      'Dengue fever suspected',
      'Malaria',
      'Typhoid fever',
      'Urinary tract infection with fever',
    ],
  },
  {
    id: 'respiratory',
    group: 'Respiratory / ENT',
    complaints: [
      'Cough with expectoration',
      'Dry cough',
      'Sore throat / Difficulty swallowing',
      'Nasal discharge / Blockage',
      'Wheezing / Breathlessness',
      'Ear pain / Discharge',
    ],
  },
  {
    id: 'gastro',
    group: 'Gastrointestinal',
    complaints: [
      'Abdominal pain / Colic',
      'Acidity / Heartburn',
      'Nausea & Vomiting',
      'Loose stools / Diarrhea',
      'Constipation',
      'Bloating / Dyspepsia',
    ],
  },
  {
    id: 'neuro',
    group: 'Neurological',
    complaints: [
      'Headache / Migraine',
      'Giddiness / Vertigo',
      'Numbness or tingling sensation',
      'Tremors / Involuntary movements',
      'Sleep disturbance / Insomnia',
    ],
  },
  {
    id: 'ortho',
    group: 'Orthopedic / Joints',
    complaints: [
      'Joint pain (Knee / Shoulder)',
      'Joint swelling and stiffness',
      'Neck pain with radiation to arm',
      'Muscle spasm / Body ache',
      'Recent fall / Blunt trauma',
    ],
  },
  {
    id: 'derma',
    group: 'Dermatology / Skin',
    complaints: [
      'Skin rash / Itching',
      'Allergic reaction',
      'Boils / Abscess',
      'Dryness / Eczema patches',
      'Fungal infection',
    ],
  },
];

interface ChiefComplaintPicklistModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (selectedComplaints: string[]) => void;
  currentValue?: string;
}

export default function ChiefComplaintPicklistModal({
  isOpen,
  onClose,
  onApply,
  currentValue = '',
}: ChiefComplaintPicklistModalProps) {
  const [filterText, setFilterText] = useState('');
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [showOnlySelected, setShowOnlySelected] = useState(false);
  const [groups, setGroups] = useState<ComplaintGroup[]>(DEFAULT_COMPLAINT_GROUPS);

  // Master mode toggle to add custom complaints
  const [showMasterModal, setShowMasterModal] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newComplaintText, setNewComplaintText] = useState('');

  // Load custom master from localStorage if available
  useEffect(() => {
    try {
      const saved = localStorage.getItem('hms_chief_complaint_master');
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

  // Initialize selected items based on current value when modal opens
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
          g.complaints.forEach((c) => {
            if (lines.some((l) => l.toLowerCase() === c.toLowerCase())) {
              preSelected.add(c);
            }
          });
        });
      }
      setSelectedItems(preSelected);
    }
  }, [isOpen, currentValue, groups]);

  // Filter logic
  const filteredGroups = useMemo(() => {
    const query = filterText.trim().toLowerCase();

    return groups
      .map((g) => {
        let matchingComplaints = g.complaints;

        if (query) {
          const groupMatches = g.group.toLowerCase().includes(query);
          if (!groupMatches) {
            matchingComplaints = matchingComplaints.filter((c) =>
              c.toLowerCase().includes(query)
            );
          }
        }

        if (showOnlySelected) {
          matchingComplaints = matchingComplaints.filter((c) =>
            selectedItems.has(c)
          );
        }

        return {
          ...g,
          complaints: matchingComplaints,
        };
      })
      .filter((g) => g.complaints.length > 0);
  }, [groups, filterText, showOnlySelected, selectedItems]);

  if (!isOpen) return null;

  // Toggle single complaint
  const handleToggleComplaint = (complaint: string) => {
    const next = new Set(selectedItems);
    if (next.has(complaint)) {
      next.delete(complaint);
    } else {
      next.add(complaint);
    }
    setSelectedItems(next);
  };

  // Toggle all complaints in a group
  const handleToggleGroup = (group: ComplaintGroup) => {
    const next = new Set(selectedItems);
    const allSelected = group.complaints.every((c) => next.has(c));

    if (allSelected) {
      group.complaints.forEach((c) => next.delete(c));
    } else {
      group.complaints.forEach((c) => next.add(c));
    }
    setSelectedItems(next);
  };

  // Deselect All
  const handleDeselectAll = () => {
    setSelectedItems(new Set());
  };

  // Apply selected
  const handleConfirmApply = () => {
    const selectedList = Array.from(selectedItems);
    onApply(selectedList);
    toast.success(`Applied ${selectedList.length} chief complaint(s)`);
    onClose();
  };

  // Save new complaint to master
  const handleAddMasterComplaint = () => {
    if (!newComplaintText.trim()) return;

    const groupTarget = newGroupName.trim() || 'General';
    const updated = [...groups];
    const existing = updated.find(
      (g) => g.group.toLowerCase() === groupTarget.toLowerCase()
    );

    if (existing) {
      if (!existing.complaints.includes(newComplaintText.trim())) {
        existing.complaints.push(newComplaintText.trim());
      }
    } else {
      updated.push({
        id: `custom_${Date.now()}`,
        group: groupTarget,
        complaints: [newComplaintText.trim()],
      });
    }

    setGroups(updated);
    try {
      localStorage.setItem('hms_chief_complaint_master', JSON.stringify(updated));
    } catch {
      // ignore
    }

    // Auto-select the newly added complaint
    const next = new Set(selectedItems);
    next.add(newComplaintText.trim());
    setSelectedItems(next);

    setNewComplaintText('');
    setShowMasterModal(false);
    toast.success(`Added "${newComplaintText.trim()}" to ${groupTarget}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="relative w-full max-w-3xl bg-white rounded-lg shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Close Button at Top-Right matching reference */}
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
            Chief Complaint list can be managed from Chief Complaint Master
          </span>
          <button
            type="button"
            onClick={() => setShowMasterModal(true)}
            className="bg-[#e46a1b] hover:bg-[#d05c12] text-white text-[11px] sm:text-xs font-semibold px-3 py-1.5 rounded shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Settings size={12} />
            Chief Complaint Master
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
                      ? 'No complaints currently selected.'
                      : `No complaints found matching "${filterText}".`}
                  </td>
                </tr>
              ) : (
                filteredGroups.map((group) => {
                  const allInGroupSelected =
                    group.complaints.length > 0 &&
                    group.complaints.every((c) => selectedItems.has(c));
                  const someInGroupSelected =
                    group.complaints.some((c) => selectedItems.has(c)) &&
                    !allInGroupSelected;

                  return (
                    <tr
                      key={group.id}
                      className="hover:bg-slate-50/80 transition-colors align-top"
                    >
                      {/* Name Column: Bullet list of complaints */}
                      <td className="py-3 px-4 border-r border-slate-200">
                        <ul className="space-y-1">
                          {group.complaints.map((c) => {
                            const isChecked = selectedItems.has(c);
                            return (
                              <li
                                key={c}
                                onClick={() => handleToggleComplaint(c)}
                                className={`flex items-start gap-1.5 cursor-pointer select-none rounded px-1.5 py-0.5 transition-colors ${
                                  isChecked
                                    ? 'bg-teal-50 text-teal-900 font-semibold'
                                    : 'hover:bg-slate-100 text-slate-800'
                                }`}
                              >
                                <span className="text-slate-400 font-bold">•</span>
                                <span className="flex-1">{c}</span>
                                {isChecked && (
                                  <Check size={12} className="text-teal-600 mt-0.5" />
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </td>

                      {/* Group Column */}
                      <td className="py-3 px-4 border-r border-slate-200 font-medium text-slate-800">
                        {group.group}
                      </td>

                      {/* Checkbox Column for whole group */}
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
            <span className="font-bold text-slate-900">{selectedItems.size}</span> complaint(s) selected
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
              Apply to Chief Complaints
            </button>
          </div>
        </div>

        {/* ── Embedded Chief Complaint Master Modal ──────────────────────── */}
        {showMasterModal && (
          <div className="absolute inset-0 z-30 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-lg shadow-xl border border-slate-300 w-full max-w-md p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <h4 className="font-bold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Settings size={13} className="text-teal-600" />
                  Chief Complaint Master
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
                Add a new chief complaint item to standard picklist groups.
              </p>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Group / Category
                </label>
                <input
                  type="text"
                  placeholder="e.g. Teeth, Back Pain, Fever, General..."
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  className="w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-500"
                  list="group-datalist"
                />
                <datalist id="group-datalist">
                  {groups.map((g) => (
                    <option key={g.id} value={g.group} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Complaint Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Severe throbbing pain in molar"
                  value={newComplaintText}
                  onChange={(e) => setNewComplaintText(e.target.value)}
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
                  onClick={handleAddMasterComplaint}
                  disabled={!newComplaintText.trim()}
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
