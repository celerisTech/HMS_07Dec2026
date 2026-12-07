'use client';

import React from 'react';
import { Sparkles } from 'lucide-react';

export interface SavePackageModalProps {
  isOpen: boolean;
  onClose: () => void;
  newPackageName: string;
  setNewPackageName: (val: string) => void;
  draftItems: any[];
  handleSaveCurrentAsPackage: () => void;
}

export default function SavePackageModal({
  isOpen,
  onClose,
  newPackageName,
  setNewPackageName,
  draftItems,
  handleSaveCurrentAsPackage
}: SavePackageModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in">
      <div className="bg-white rounded-lg shadow-2xl border border-slate-300 max-w-md w-full overflow-hidden">
        <div className="bg-[#791e5a] px-4 py-3 text-white flex items-center justify-between">
          <span className="font-bold text-sm flex items-center gap-1.5">
            <Sparkles size={14} /> Save Medication Package
          </span>
          <button
            type="button"
            onClick={onClose}
            className="text-white hover:text-purple-200 text-sm font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>
        <div className="p-4 space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Package Name <span className="text-rose-500">*</span></label>
            <input
              type="text"
              value={newPackageName}
              onChange={(e) => setNewPackageName(e.target.value)}
              placeholder="e.g. Viral Fever Kit, Post-Op Antibiotic, Eye Allergy"
              autoFocus
              className="w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600"
            />
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded p-2 text-slate-700">
            <span className="font-bold text-[10px] text-slate-500 uppercase block mb-1">Medicines to include ({draftItems.length}):</span>
            <p className="text-[11px] leading-relaxed">
              {draftItems.map(it => `${it.name} ${it.dosage}`).join(', ') || 'No medicines in draft'}
            </p>
          </div>
        </div>
        <div className="bg-slate-100 border-t border-slate-300 px-4 py-2.5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded text-xs font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSaveCurrentAsPackage}
            className="px-3.5 py-1.5 bg-[#2bb673] hover:bg-[#259b62] text-white rounded text-xs font-bold shadow-xs cursor-pointer"
          >
            ✓ Save Package
          </button>
        </div>
      </div>
    </div>
  );
}

