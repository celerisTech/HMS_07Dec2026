'use client';

import React from 'react';
import { OPCaseSheetConfig } from '@/lib/config/op-casesheet-config';

export type CaseSheetSectionType = 'comorbidities' | 'examination' | 'vitals' | 'systemic' | 'investigations';

interface Props {
  isOpen?: boolean;
  onClose?: () => void;
  section?: CaseSheetSectionType | null;
  config?: OPCaseSheetConfig;
  onConfigChange?: (updatedConfig: OPCaseSheetConfig) => void;
  onSaveSuccess?: () => void;
}

/**
 * CaseSheetSectionEditModal
 * Retained for backward-compatibility.
 * Configuration is now performed inline directly on the OP Case Sheet form layout.
 */
export default function CaseSheetSectionEditModal({
  isOpen = false,
  onClose,
}: Props) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xl max-w-md w-full text-center space-y-3">
        <h3 className="text-sm font-bold text-slate-800">Inline Configuration Active</h3>
        <p className="text-xs text-slate-500">
          All case sheet fields, vitals, examination signs, and lab parameters can now be added, edited, and deleted directly on the template form.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-bold"
        >
          OK
        </button>
      </div>
    </div>
  );
}

