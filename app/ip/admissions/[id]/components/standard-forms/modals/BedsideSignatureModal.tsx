import React from 'react';
import { PenTool, CheckCircle2, X } from 'lucide-react';
import SignaturePad from '@/app/components/clinical/SignaturePad';

export interface SignatureModalState {
  role: 'NURSE' | 'DOCTOR' | 'INCHARGE' | 'DUTY_NURSE';
  title: string;
  nurseName?: string;
}

interface BedsideSignatureModalProps {
  modalState: SignatureModalState | null;
  onClose: () => void;
  onSaveSignature: (dataUrl: string, role: 'NURSE' | 'DOCTOR' | 'INCHARGE' | 'DUTY_NURSE') => void;
  savedSignature?: string;
}

export default function BedsideSignatureModal({
  modalState,
  onClose,
  onSaveSignature,
  savedSignature = ''
}: BedsideSignatureModalProps) {
  if (!modalState) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-6 animate-in fade-in duration-150">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-lg w-full p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-teal-600 rounded text-white shadow-xs">
              <PenTool size={16} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{modalState.title}</h3>
              <span className="text-[11px] text-slate-500">NABH PRE.2 Compliant E-Signature Capture</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 bg-slate-100 hover:bg-slate-200 p-1.5 rounded-lg transition cursor-pointer"
            title="Close"
          >
            <X size={16} />
          </button>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          Use your mouse pad, laptop touchpad, or touch screen to draw your signature in the canvas below. Once saved, it will automatically stamp on the official MAR Drug Chart PDF.
        </p>

        <SignaturePad
          label={
            modalState.role === 'INCHARGE'
              ? 'Ward Incharge Signature Canvas (Mouse Pad / Touchpad)'
              : modalState.role === 'DUTY_NURSE' || modalState.role === 'NURSE'
              ? 'Nurse Bedside Signature Canvas (Mouse Pad / Touchpad)'
              : 'Consultant Signature Canvas (Mouse Pad / Touchpad)'
          }
          onSave={(dataUrl) => onSaveSignature(dataUrl, modalState.role)}
          savedSignature={savedSignature}
          heightClass="h-44"
        />

        <div className="flex items-center justify-between pt-3 border-t border-slate-200">
          <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
            <CheckCircle2 size={13} className="text-emerald-600" />
            Reflected on A4 Drug Chart PDF
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded-lg text-xs font-bold transition cursor-pointer shadow-xs"
          >
            Done / Save
          </button>
        </div>
      </div>
    </div>
  );
}

