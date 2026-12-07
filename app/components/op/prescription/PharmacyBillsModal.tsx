'use client';

import React from 'react';
import { FileSpreadsheet, Loader2 } from 'lucide-react';

export interface PharmacyBillsModalProps {
  isOpen: boolean;
  onClose: () => void;
  loadingBills: boolean;
  pharmacyBills: any[];
}

export default function PharmacyBillsModal({
  isOpen,
  onClose,
  loadingBills,
  pharmacyBills
}: PharmacyBillsModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in">
      <div className="bg-white rounded-lg shadow-2xl border border-slate-300 max-w-3xl w-full max-h-[85vh] flex flex-col overflow-hidden">
        
        <div className="bg-[#791e5a] px-4 py-3 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileSpreadsheet size={18} />
            <div>
              <h3 className="font-bold text-sm">Past Pharmacy Bills & Dispensing History</h3>
              <p className="text-[10px] text-purple-200">NABH MOM.6 (Patient Medication Adherence & Dispense Audit)</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white hover:text-purple-200 p-1 text-sm font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-3 flex-1">
          {loadingBills ? (
            <div className="py-12 text-center text-slate-500 flex flex-col items-center justify-center gap-2">
              <Loader2 size={24} className="animate-spin text-[#791e5a]" />
              <span>Loading patient pharmacy bills...</span>
            </div>
          ) : pharmacyBills.length === 0 ? (
            <div className="py-12 text-center text-slate-400 italic">
              No previous pharmacy or OPD bills recorded for this patient.
            </div>
          ) : (
            <div className="space-y-3">
              {pharmacyBills.map((b: any) => (
                <div key={b.id} className="border border-slate-200 rounded p-3 bg-slate-50 space-y-2">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 text-xs">Invoice: {b.billNumber}</span>
                      <span className="text-[10px] text-slate-500">
                        {b.billDate ? new Date(b.billDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                        b.paymentStatus === 'PAID' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {b.paymentStatus || 'COMPLETED'}
                      </span>
                      <span className="font-mono font-bold text-slate-900 text-xs">₹{b.totalAmount || 0}</span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-600 uppercase">Dispensed Items ({b.items?.length || 0}):</span>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                      {(b.items || []).map((it: any) => (
                        <div key={it.id} className="bg-white border border-slate-200 rounded px-2 py-1 text-[11px] flex items-center justify-between">
                          <span className="font-medium text-slate-800 truncate mr-2">{it.description}</span>
                          <span className="text-slate-500 font-mono text-[10px] whitespace-nowrap">Qty: {it.quantity} | ₹{it.amount}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-slate-100 border-t border-slate-300 px-4 py-2.5 text-right">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-[#791e5a] hover:bg-[#601446] text-white rounded text-xs font-semibold cursor-pointer"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
}

