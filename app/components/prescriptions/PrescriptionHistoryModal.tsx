'use client';

import { useState, useMemo } from 'react';
import { format } from 'date-fns';
import {
  History, Pill, Calendar, User, Plus, X, Search,
  ChevronDown, ChevronUp, Layers, ShieldCheck, Check
} from 'lucide-react';

interface PrescriptionHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  pastPrescriptions: any[];
  onReusePrescription: (prescription: any, selectedItems?: any[]) => void;
}

export default function PrescriptionHistoryModal({
  isOpen,
  onClose,
  pastPrescriptions,
  onReusePrescription,
}: PrescriptionHistoryModalProps) {
  const [searchTerm, setSearchTerm] = useState('');
  
  // Track open/collapsed state per prescription ID
  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    if (pastPrescriptions.length > 0) {
      initial[pastPrescriptions[0].id] = true;
    }
    return initial;
  });

  // Track selected item indices per prescription: { [prescriptionId]: number[] }
  const [selectedItemIndices, setSelectedItemIndices] = useState<Record<string, number[]>>({});

  // Filter prescriptions by search term
  const filteredPrescriptions = useMemo(() => {
    if (!searchTerm.trim()) return pastPrescriptions;
    const term = searchTerm.toLowerCase();
    return pastPrescriptions.filter(p => {
      const docName = `${p.doctorFirstName || ''} ${p.doctorLastName || ''}`.toLowerCase();
      const dateStr = p.createdAt ? format(new Date(p.createdAt), 'dd MMM yyyy').toLowerCase() : '';
      const hasMed = (p.items || []).some((item: any) =>
        item.medicineName?.toLowerCase().includes(term)
      );
      return docName.includes(term) || dateStr.includes(term) || hasMed;
    });
  }, [pastPrescriptions, searchTerm]);

  const toggleExpand = (id: string) => {
    setExpandedMap(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const expandAll = () => {
    const allExpanded: Record<string, boolean> = {};
    pastPrescriptions.forEach(p => { allExpanded[p.id] = true; });
    setExpandedMap(allExpanded);
  };

  const collapseAll = () => {
    setExpandedMap({});
  };

  const isAllExpanded = pastPrescriptions.length > 0 && pastPrescriptions.every(p => expandedMap[p.id]);

  const toggleItemSelection = (pId: string, idx: number, totalCount: number) => {
    setSelectedItemIndices(prev => {
      const current = prev[pId] !== undefined ? prev[pId] : Array.from({ length: totalCount }, (_, i) => i);
      const isSelected = current.includes(idx);
      const updated = isSelected ? current.filter(i => i !== idx) : [...current, idx];
      return { ...prev, [pId]: updated };
    });
  };

  const selectAllItems = (pId: string, totalCount: number) => {
    setSelectedItemIndices(prev => ({
      ...prev,
      [pId]: Array.from({ length: totalCount }, (_, i) => i)
    }));
  };

  const deselectAllItems = (pId: string) => {
    setSelectedItemIndices(prev => ({
      ...prev,
      [pId]: []
    }));
  };

  // Copy selected medicines from this prescription
  const handleCopySelected = (prescription: any) => {
    const totalCount = prescription.items?.length || 0;
    const selectedIndices = selectedItemIndices[prescription.id] !== undefined
      ? selectedItemIndices[prescription.id]
      : Array.from({ length: totalCount }, (_, i) => i);

    const itemsToCopy = (prescription.items || [])
      .filter((_: any, idx: number) => selectedIndices.includes(idx))
      .map((item: any) => ({
        ...item,
        newFrequency: item.frequency || '',
        newDuration: item.duration || '',
      }));

    if (itemsToCopy.length === 0) return;
    onReusePrescription(prescription, itemsToCopy);
  };

  // One-click copy entire prescription
  const handleCopyAll = (prescription: any) => {
    const itemsToCopy = (prescription.items || []).map((item: any) => ({
      ...item,
      newFrequency: item.frequency || '',
      newDuration: item.duration || '',
    }));
    onReusePrescription(prescription, itemsToCopy);
  };

  // Rules of hooks: early return strictly after all hooks
  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 bg-slate-900/65 backdrop-blur-sm flex items-center justify-center z-[70] p-3 sm:p-5 overflow-y-auto animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div 
        className="bg-white rounded-3xl shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col my-auto border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={e => e.stopPropagation()}
      >
        {/* Top Gradient Ribbon */}
        <div className="h-1.5 w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-teal-500" />

        {/* Modal Header */}
        <div className="bg-gradient-to-b from-slate-50 to-white px-6 py-4 border-b border-slate-200/80 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center shadow-xs">
              <History className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-bold text-slate-900 tracking-tight">
                  Patient Prescription History
                </h2>
                <span className="text-[11px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full shadow-2xs">
                  {pastPrescriptions.length} Past {pastPrescriptions.length === 1 ? 'Visit' : 'Visits'}
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Select past medications to add to current prescription.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search Bar & Quick Controls */}
        <div className="px-6 py-3.5 bg-slate-50/70 border-b border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Search medicine, doctor, date..."
              className="w-full pl-10 pr-8 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-900 placeholder:text-slate-400 shadow-2xs transition-all"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5 self-end sm:self-center">
            <button
              type="button"
              onClick={isAllExpanded ? collapseAll : expandAll}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
            >
              <Layers size={13} className="text-slate-500" />
              <span>{isAllExpanded ? 'Collapse All' : 'Expand All'}</span>
            </button>
          </div>
        </div>

        {/* Prescriptions List Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4 bg-slate-50/40">
          {filteredPrescriptions.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-3xl border border-dashed border-slate-200 space-y-3 shadow-xs">
              <div className="w-14 h-14 bg-blue-50 rounded-2xl flex items-center justify-center mx-auto text-blue-500 border border-blue-100">
                <History size={26} />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-800">No Prescriptions Found</p>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  {searchTerm
                    ? 'No past prescriptions match your search term. Clear search to view all.'
                    : 'This patient has no recorded prescriptions from earlier visits yet.'}
                </p>
              </div>
            </div>
          ) : (
            filteredPrescriptions.map((p, pIdx) => {
              const items = p.items || [];
              const totalItems = items.length;
              const isExpanded = !!expandedMap[p.id];
              const formattedDate = p.createdAt ? format(new Date(p.createdAt), 'dd MMMM yyyy, hh:mm a') : 'Previous Visit';
              const doctorName = p.doctorFirstName ? `Dr. ${p.doctorFirstName} ${p.doctorLastName || ''}` : 'Attending Physician';
              const currentSelections = selectedItemIndices[p.id] !== undefined
                ? selectedItemIndices[p.id]
                : Array.from({ length: totalItems }, (_, i) => i);
              const selectedCount = currentSelections.length;

              return (
                <div
                  key={p.id || pIdx}
                  className={`bg-white rounded-2xl border transition-all duration-200 shadow-xs overflow-hidden ${
                    isExpanded ? 'border-blue-300 shadow-sm ring-1 ring-blue-500/10' : 'border-slate-200/90 hover:border-slate-300'
                  }`}
                >
                  {/* Card Header Bar */}
                  <div className="p-4 bg-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100">
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-200/60 shrink-0">
                        <Pill className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-slate-900">{formattedDate}</span>
                          <span className="text-[11px] font-bold px-2.5 py-0.5 bg-blue-50 text-blue-700 rounded-full border border-blue-200/70">
                            {totalItems} {totalItems === 1 ? 'Medicine' : 'Medicines'}
                          </span>
                          {p.billNumber && (
                            <span className="text-[10px] font-mono text-slate-500 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                              Bill: {p.billNumber}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-500 font-medium mt-1">
                          <User size={13} className="text-slate-400" />
                          <span>Prescribed by: <strong className="text-slate-700 font-semibold">{doctorName}</strong></span>
                        </div>
                      </div>
                    </div>

                    {/* Actions for this prescription */}
                    <div className="flex items-center gap-2.5 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => handleCopyAll(p)}
                        className="flex items-center gap-1.5 px-3.5 py-2 bg-[#1B4F8A] hover:bg-[#153e6d] text-white rounded-xl text-xs font-bold shadow-xs hover:shadow-sm transition-all cursor-pointer"
                        title="Add all medicines from this visit to current prescription"
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>Add Entire Rx</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleExpand(p.id)}
                        className="flex items-center gap-1.5 px-3 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                        title={isExpanded ? 'Collapse medicines' : 'View medicines'}
                      >
                        <span>{isExpanded ? 'Hide' : 'Select'}</span>
                        {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                    </div>
                  </div>

                  {/* Medicines List (Expanded Mode) */}
                  {isExpanded && (
                    <div className="p-4 sm:p-5 bg-slate-50/40 border-t border-slate-100 space-y-3 animate-in fade-in duration-150">
                      
                      {/* Sub-header controls */}
                      <div className="flex items-center justify-between flex-wrap gap-2 text-xs pb-1 border-b border-slate-200/60">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-800 text-xs">
                            Select Medicines ({selectedCount} of {totalItems} selected):
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => selectAllItems(p.id, totalItems)}
                            className="text-xs font-bold text-blue-600 hover:text-blue-800 cursor-pointer"
                          >
                            Select All
                          </button>
                          <span className="text-slate-300">|</span>
                          <button
                            type="button"
                            onClick={() => deselectAllItems(p.id)}
                            className="text-xs font-bold text-slate-500 hover:text-slate-700 cursor-pointer"
                          >
                            Deselect All
                          </button>
                        </div>
                      </div>

                      {/* Clean Tablet Cards (No frequency/duration inputs) */}
                      <div className="space-y-2">
                        {items.map((item: any, idx: number) => {
                          const isChecked = currentSelections.includes(idx);

                          return (
                            <div
                              key={idx}
                              onClick={() => toggleItemSelection(p.id, idx, totalItems)}
                              className={`rounded-xl p-3.5 border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                                isChecked
                                  ? 'bg-blue-50/50 border-blue-300 shadow-2xs ring-1 ring-blue-500/10'
                                  : 'bg-white border-slate-200 opacity-60 hover:opacity-90'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                {/* Checkbox */}
                                <div className="shrink-0" onClick={e => e.stopPropagation()}>
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => toggleItemSelection(p.id, idx, totalItems)}
                                    className="w-4.5 h-4.5 rounded text-blue-600 border-slate-300 focus:ring-blue-500 cursor-pointer"
                                  />
                                </div>

                                {/* Medicine Details */}
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-sm font-bold text-slate-900 tracking-tight">
                                    {item.medicineName}
                                  </span>
                                  {item.dosage && (
                                    <span className="text-[11px] font-bold px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md border border-slate-200">
                                      Dose: {item.dosage}
                                    </span>
                                  )}
                                  {item.route && (
                                    <span className="text-[10px] font-bold px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded border border-blue-200">
                                      {item.route}
                                    </span>
                                  )}
                                  {item.beforeAfterFood && (
                                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
                                      (item.beforeAfterFood || '').toLowerCase().includes('before')
                                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    }`}>
                                      {item.beforeAfterFood}
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Subtle Past Reference Info (Read-Only) */}
                              {(item.frequency || item.duration) && (
                                <div className="shrink-0 pl-7 sm:pl-0">
                                  <span className="text-[11px] font-semibold text-slate-600 bg-white border border-slate-200 px-2.5 py-1 rounded-lg">
                                    {item.frequency || '-'}{item.duration ? ` • ${item.duration}` : ''}
                                  </span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* General doctor notes attached to prescription */}
                      {p.generalInstructions && (
                        <div className="bg-amber-50/60 p-3 rounded-xl border border-amber-200/60 text-xs">
                          <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wide block mb-0.5">Doctor Advice:</span>
                          <p className="text-slate-700 italic">"{p.generalInstructions}"</p>
                        </div>
                      )}

                      {/* Card Bottom CTA */}
                      <div className="flex justify-end pt-1">
                        <button
                          type="button"
                          onClick={() => handleCopySelected(p)}
                          disabled={selectedCount === 0}
                          className="flex items-center gap-2 px-5 py-2.5 bg-[#1B4F8A] hover:bg-[#153e6d] disabled:opacity-40 text-white rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                          <span>Add {selectedCount} Selected Medicine{selectedCount !== 1 ? 's' : ''} to Prescription</span>
                        </button>
                      </div>

                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200/80 bg-white flex items-center justify-between flex-wrap gap-3">
          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Adding past medicines creates a <strong>fresh prescription</strong> for this visit. Original past records remain untouched.</span>
          </p>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
