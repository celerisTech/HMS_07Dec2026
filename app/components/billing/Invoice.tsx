'use client';

import React from 'react';
import { format } from 'date-fns';
import { Printer, Info, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

interface InvoiceProps {
  bill: any;
}

export default function Invoice({ bill }: InvoiceProps) {
  if (!bill) return null;

  const handlePrint = () => {
    window.print();
  };

  const patient = bill.patient || {};
  const isIP = bill.billType === 'IP' || !!bill.admission;
  const hasAdvanceItem = (bill.items || []).some((it: any) =>
    (it.description || '').toLowerCase().includes('advance')
  );

  const titleText = isIP
    ? (hasAdvanceItem ? 'Inpatient Advance Receipt' : 'Inpatient Bill')
    : 'OP Bill';

  // Age calculation
  const ageDisplay = patient.dateOfBirth
    ? `${Math.floor((new Date().getTime() - new Date(patient.dateOfBirth).getTime()) / (365.25 * 24 * 60 * 60 * 1000))} years`
    : (patient.age ? `${patient.age} years` : '—');

  const genderDisplay = patient.gender
    ? (patient.gender.toLowerCase().startsWith('f') ? 'F' : 'M')
    : '—';

  // Doctor / Consultant
  const doctor = bill.opVisit?.doctor || bill.admission?.doctor || bill.doctor || {};
  const doctorName = doctor.firstName ? `Dr. ${doctor.firstName} ${doctor.lastName || ''}`.trim() : 'Dr. Consultant';
  const doctorSpec = doctor.specialization ? ` (${doctor.specialization})` : '';

  // Visit or Room Value
  const visitOrRoomLabel = isIP ? 'Room / Bed:' : 'OP No:';
  const visitOrRoomValue = isIP
    ? `${bill.admission?.roomNumber || bill.admission?.room?.roomNumber || '—'} / ${bill.admission?.bedNumber || bill.admission?.bed?.bedNumber || '—'}`
    : (bill.opVisit?.tokenNumber || '1');

  // Formatted date & time
  const dateFormatted = format(new Date(bill.billDate || bill.createdAt || Date.now()), 'dd/MM/yyyy HH:mm');

  // Splits calculation
  const finalAmount = Number(bill.totalAmount || 0);
  const splits = (bill.splits && bill.splits.length > 0)
    ? bill.splits
    : [{ paymentMode: bill.paymentMode ? bill.paymentMode.replace('_', ' ') : 'Cash', amount: finalAmount, reference: bill.billNumber }];
  const split1 = splits[0] || { paymentMode: 'Cash', amount: finalAmount };
  const split2 = splits[1];

  // Calculations
  const subtotal = Number(bill.subtotal ?? bill.totalAmount ?? 0);
  const discountAmount = Number(bill.discountAmount ?? 0);
  const discountPercent = Number(bill.discountPercent ?? (discountAmount > 0 && subtotal > 0 ? (discountAmount / subtotal) * 100 : 0));
  const amountReceivable = Number(bill.totalAmount ?? Math.max(0, subtotal - discountAmount));
  const advancePaid = Number(bill.advancePaid ?? 0);
  const isPaid = bill.paymentStatus === 'paid' || bill.paymentStatus === 'PAID';
  const amountReceived = isPaid ? amountReceivable : 0;
  const balanceDue = Number(bill.balanceAmount ?? Math.max(0, amountReceivable - amountReceived));

  return (
    <div className="min-h-screen bg-slate-100 py-6 print:bg-white print:py-0">
      {/* Print CSS */}
      <style dangerouslySetInnerHTML={{
        __html: `
          @media print {
            @page { size: A4 portrait; margin: 10mm; }
            body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; background: white !important; }
            body * { visibility: hidden !important; }
            .op-bill-container, .op-bill-container * { visibility: visible !important; }
            .op-bill-container {
              position: absolute !important;
              left: 0 !important;
              top: 0 !important;
              width: 100% !important;
              max-width: 100% !important;
              border: none !important;
              box-shadow: none !important;
              margin: 0 !important;
              padding: 0 !important;
            }
            .no-print { display: none !important; }
          }
        `
      }} />

      {/* Bill Receipt Preview Container */}
      <div className="op-bill-container bg-white w-full max-w-4xl mx-auto border border-slate-300 shadow-xl overflow-hidden flex flex-col print:shadow-none print:border-none">
        
        {/* No-Print Actions Bar */}
        <div className="no-print bg-slate-100 border-b border-slate-200 px-4 py-2.5 flex items-center justify-between text-xs shrink-0">
          <span className="font-bold text-slate-700 flex items-center gap-2">
            <span>Bill Receipt Preview</span>
            <span className="text-[10px] bg-teal-50 text-teal-700 border border-teal-200 px-2 py-0.5 rounded font-mono font-bold uppercase">
              {titleText}
            </span>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-1.5 bg-teal-700 hover:bg-teal-800 text-white font-bold rounded-none shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Printer size={13} />
              <span>Print Bill</span>
            </button>
            <Link
              href="/billing/investigation"
              className="px-3 py-1.5 bg-white hover:bg-slate-200 text-slate-700 font-semibold rounded-none border border-slate-300 cursor-pointer flex items-center gap-1"
            >
              <ArrowLeft size={13} />
              <span>Back to Billing</span>
            </Link>
          </div>
        </div>

        {/* Bill Content matching user's Image 2 screenshot */}
        <div className="p-6 bg-white overflow-y-auto space-y-4 font-sans text-slate-900">
          
          {/* Header Banner: Teal outlined box */}
          <div className="border border-teal-500 py-1.5 text-center">
            <h1 className="text-base font-bold text-teal-600 tracking-wider">
              {titleText}
            </h1>
          </div>

          {/* Patient & Bill Metadata Box (Two-row rectangular border) */}
          <div className="border border-slate-300 p-3 text-xs leading-relaxed space-y-2 text-slate-800">
            {/* Row 1 */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-center">
              <div>
                <span className="font-bold text-slate-900">Name:</span> {patient.firstName || 'Mr.'} {patient.lastName || ''}
              </div>
              <div>
                <span className="font-bold text-slate-900">ID:</span> {patient.patientId || patient.id || 'N/A'}
              </div>
              <div>
                <span className="font-bold text-slate-900">Age:</span> {ageDisplay}
              </div>
              <div>
                <span className="font-bold text-slate-900">Gender:</span> {genderDisplay}
              </div>
              <div className="flex items-center gap-1">
                <span className="font-bold text-slate-900">Mobile:</span> {patient.phone || 'N/A'}
                <Info size={13} className="text-teal-600 inline shrink-0" />
              </div>
            </div>

            {/* Row 2 */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-center pt-1 border-t border-slate-100">
              <div>
                <span className="font-bold text-slate-900">{visitOrRoomLabel}</span> {visitOrRoomValue}
              </div>
              <div>
                <span className="font-bold text-slate-900">Bill No:</span> {bill.billNumber || 'N/A'}
              </div>
              <div className="sm:col-span-1 truncate" title={doctorName + doctorSpec}>
                <span className="font-bold text-slate-900">Consultant:</span> {doctorName}{doctorSpec}
              </div>
              <div>
                <span className="font-bold text-slate-900">Ref By:</span> {doctorName}
              </div>
              <div>
                <span className="font-bold text-slate-900">Date:</span> {dateFormatted}
              </div>
            </div>
          </div>

          {/* Payment Types & Transaction IDs Line */}
          <div className="text-xs space-y-1 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="font-bold text-slate-900">Payment Type 1:</span> {split1.paymentMode}: ₹{Number(split1.amount).toFixed(2)}
              </div>
              <div className="flex items-center gap-6 text-slate-700">
                <div>
                  <span className="font-bold text-slate-900">Transaction ID:</span> {split1.reference || bill.billNumber || 'N/A'}
                </div>
                <div>
                  <span className="font-bold text-slate-900">Transaction Date:</span> {format(new Date(bill.billDate || bill.createdAt || Date.now()), 'dd/MM/yyyy')}
                </div>
                <div>
                  <span className="font-bold text-slate-900">Bank:</span>
                </div>
              </div>
            </div>

            {split2 && (
              <div className="flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-slate-900">Payment Type 2:</span> {split2.paymentMode}: ₹{Number(split2.amount).toFixed(2)}
                </div>
              </div>
            )}
          </div>

          {/* Items Table (Orange Header matching screenshot) */}
          <div className="border border-slate-300 overflow-hidden">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-300 bg-slate-50/50 text-[#ea580c] font-bold">
                  <th className="py-2 px-3 text-left">Items</th>
                  <th className="py-2 px-3 text-center w-16">Qty</th>
                  <th className="py-2 px-3 text-right w-24">Price</th>
                  <th className="py-2 px-3 text-right w-20">Tax(%)</th>
                  <th className="py-2 px-3 text-right w-20">Dis(%)</th>
                  <th className="py-2 px-3 text-right w-24">Dis(Amt)</th>
                  <th className="py-2 px-3 text-right w-28">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-800">
                {(bill.items || []).map((it: any, idx: number) => {
                  const qty = Number(it.quantity || 1);
                  const price = Number(it.unitPrice ?? it.amount ?? 0);
                  const itemTotal = Number(it.amount ?? (qty * price));
                  return (
                    <tr key={it.id || idx}>
                      <td className="py-2.5 px-3 uppercase font-medium">{it.description || it.name}</td>
                      <td className="py-2.5 px-3 text-center">{qty}</td>
                      <td className="py-2.5 px-3 text-right font-mono">₹{price.toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{(Number(it.taxPercent || 0)).toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{(Number(it.discountPercent || 0)).toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right font-mono">₹{(Number(it.discountAmount || 0)).toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold">₹{itemTotal.toFixed(2)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Calculations Summary (Right-aligned, exact match to screenshot) */}
          <div className="flex justify-end pt-1">
            <div className="w-72 space-y-1 text-xs">
              <div className="flex justify-between py-0.5">
                <span className="font-bold text-slate-900">Total:</span>
                <span className="font-mono font-bold text-slate-900">₹{subtotal.toFixed(2)}</span>
              </div>

              {discountAmount > 0 && (
                <div className="flex justify-between py-0.5">
                  <span className="font-bold text-slate-900">Discount({discountPercent.toFixed(2)}%) :</span>
                  <span className="font-mono font-bold text-slate-900">(-)₹{discountAmount.toFixed(2)}</span>
                </div>
              )}

              <div className="flex justify-between py-0.5 border-t border-slate-200">
                <span className="font-bold text-slate-900">Amount Receivable :</span>
                <span className="font-mono font-bold text-slate-900">₹{amountReceivable.toFixed(2)}</span>
              </div>

              {isIP && advancePaid > 0 && (
                <div className="flex justify-between py-0.5 text-blue-700">
                  <span className="font-bold">Advance Paid :</span>
                  <span className="font-mono font-bold">(-)₹{advancePaid.toFixed(2)}</span>
                </div>
              )}

              <div className="flex justify-between py-0.5 font-bold">
                <span className="text-slate-900">Amount Received :</span>
                <span className="font-mono text-slate-900">₹{amountReceived.toFixed(2)}</span>
              </div>

              {balanceDue > 0 && (
                <div className="flex justify-between py-1 px-1.5 font-bold text-amber-800 bg-amber-50 rounded border border-amber-300">
                  <span>Balance Due :</span>
                  <span className="font-mono">₹{balanceDue.toFixed(2)}</span>
                </div>
              )}
            </div>
          </div>

          {/* Discount Remark & Signatory */}
          <div className="pt-4 border-t border-slate-200 text-xs space-y-2 text-slate-700">
            {bill.discountRemark && (
              <div>
                <span className="font-bold text-slate-900">Discount Remark:</span> {bill.discountRemark}
              </div>
            )}
            <div className="flex justify-between items-end pt-6 text-[11px] text-slate-600">
              <div>
                <p className="font-bold text-slate-800">
                  Authorized by: {bill.cashier?.firstName ? `${bill.cashier.firstName} ${bill.cashier.lastName || ''}`.trim() : 'Admin'} / Cashier
                </p>
                <p className="text-[10px] text-slate-400">
                  Computer-generated {isIP ? 'inpatient bill receipt' : 'OP consultation / diagnostic bill receipt'}.
                </p>
              </div>
              <div className="text-right">
                <div className="border-t border-slate-300 w-36 ml-auto mb-1"></div>
                <p className="font-bold text-slate-800">Authorized Signatory</p>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
