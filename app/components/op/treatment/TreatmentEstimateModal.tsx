'use client';

import React from 'react';
import { X, Printer, Calculator, FileText } from 'lucide-react';
import { AdvisedTreatmentItem } from '@/lib/data/treatment-catalog';

interface TreatmentEstimateModalProps {
  isOpen: boolean;
  onClose: () => void;
  patient: any;
  doctorName?: string;
  treatments: AdvisedTreatmentItem[];
  visitToken?: number | string;
}

export default function TreatmentEstimateModal({
  isOpen,
  onClose,
  patient,
  doctorName = 'Hospital Doctor',
  treatments,
  visitToken = 'OP-1'
}: TreatmentEstimateModalProps) {
  if (!isOpen) return null;

  const totalEstimate = treatments.reduce((sum, item) => sum + (Number(item.rate || 0) * Number(item.quantity || 1)), 0);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl overflow-hidden border border-slate-300 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-gradient-to-r from-purple-800 to-indigo-900 text-white px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calculator size={18} className="text-purple-200" />
            <h3 className="font-bold text-sm tracking-wide">Clinical Treatment & Procedure Cost Estimate</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-purple-200 hover:text-white rounded hover:bg-white/10 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Printable Content */}
        <div className="p-6 space-y-4 print:p-0 text-slate-800 text-xs">
          {/* Hospital Header */}
          <div className="border-b border-slate-200 pb-3 text-center">
            <h2 className="text-base font-extrabold text-slate-900 uppercase tracking-wider">Hospital Treatment & Rehabilitation Estimate</h2>
            <p className="text-[11px] text-slate-500">Estimated procedure charges advised by treating clinician</p>
          </div>

          {/* Patient Details */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 p-3 rounded border border-slate-200 text-[11px]">
            <div>
              <span className="text-slate-500 block">Patient Name:</span>
              <strong className="text-slate-900">{patient?.firstName} {patient?.lastName || ''}</strong>
            </div>
            <div>
              <span className="text-slate-500 block">Token / OP No:</span>
              <strong className="text-slate-900">T-{visitToken} &bull; {patient?.patientId || 'N/A'}</strong>
            </div>
            <div>
              <span className="text-slate-500 block">Age / Gender:</span>
              <strong className="text-slate-900">{patient?.age || 'N/A'} Y / {patient?.gender || 'N/A'}</strong>
            </div>
            <div>
              <span className="text-slate-500 block">Advising Doctor:</span>
              <strong className="text-slate-900">{doctorName}</strong>
            </div>
          </div>

          {/* Treatments Table */}
          <div className="border border-slate-200 rounded overflow-hidden">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                  <th className="py-2 px-3 w-10 text-center">S.No</th>
                  <th className="py-2 px-3">Treatment / Clinical Procedure</th>
                  <th className="py-2 px-3 w-16 text-center">Qty</th>
                  <th className="py-2 px-3 w-28 text-right">Unit Rate (₹)</th>
                  <th className="py-2 px-3 w-28 text-right">Est. Total (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {treatments.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-4 text-center text-slate-400 italic">No treatments advised yet.</td>
                  </tr>
                ) : (
                  treatments.map((item, idx) => (
                    <tr key={item.id || idx} className="hover:bg-slate-50">
                      <td className="py-2 px-3 text-center text-slate-500">{idx + 1}</td>
                      <td className="py-2 px-3 font-semibold text-slate-800">
                        {item.treatmentName}
                        {item.notes && <span className="block text-[10px] text-slate-500 font-normal">{item.notes}</span>}
                      </td>
                      <td className="py-2 px-3 text-center">{item.quantity}</td>
                      <td className="py-2 px-3 text-right font-mono">₹{item.rate.toFixed(2)}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                        ₹{(item.rate * item.quantity).toFixed(2)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="bg-purple-50/70 border-t-2 border-purple-200 font-bold text-xs">
                  <td colSpan={4} className="py-2.5 px-3 text-right text-purple-900 uppercase">
                    Total Estimated Amount:
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-sm text-purple-950 font-extrabold">
                    ₹{totalEstimate.toFixed(2)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <p className="text-[10px] text-slate-500 italic">
            * Note: This is an estimated price quotation for clinical procedures and physiotherapy. Final bill may vary based on actual supplies used or physician orders.
          </p>
        </div>

        {/* Footer Actions */}
        <div className="bg-slate-50 px-5 py-3 border-t border-slate-200 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 border border-slate-300 text-xs font-semibold rounded text-slate-700 hover:bg-white"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-4 py-1.5 bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold rounded shadow-xs transition-colors cursor-pointer"
          >
            <Printer size={14} /> Print Estimate
          </button>
        </div>
      </div>
    </div>
  );
}
