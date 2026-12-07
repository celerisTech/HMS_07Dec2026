'use client';

import React, { useMemo, useState, useEffect, useRef } from 'react';
import { format } from 'date-fns';
import { Printer, Info, RotateCcw, Settings2 } from 'lucide-react';
import { computeOverallBill } from '@/lib/utils/overall-bill';
import { printHtmlInCurrentWindow } from '@/app/components/diagnostics/LabReportSheet';

const BILL_CALIBRATION_STORAGE_KEY = 'hms_op_bill_preprinted_calibration_v1';

function numberToIndianWords(num: number): string {
    const n = Math.round(Number(num) || 0);
    if (n === 0) return 'Rupees Zero Only';

    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
        'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

    const twoDigits = (val: number): string => {
        if (val < 20) return ones[val];
        return `${tens[Math.floor(val / 10)]}${val % 10 ? ' ' + ones[val % 10] : ''}`.trim();
    };

    const threeDigits = (val: number): string => {
        if (val < 100) return twoDigits(val);
        return `${ones[Math.floor(val / 100)]} Hundred${val % 100 ? ' ' + twoDigits(val % 100) : ''}`.trim();
    };

    let rem = n;
    const parts: string[] = [];
    if (rem >= 10000000) {
        parts.push(`${threeDigits(Math.floor(rem / 10000000))} Crore`);
        rem %= 10000000;
    }
    if (rem >= 100000) {
        parts.push(`${twoDigits(Math.floor(rem / 100000))} Lakh`);
        rem %= 100000;
    }
    if (rem >= 1000) {
        parts.push(`${twoDigits(Math.floor(rem / 1000))} Thousand`);
        rem %= 1000;
    }
    if (rem > 0) {
        parts.push(threeDigits(rem));
    }

    return `Rupees ${parts.join(' ').trim()} Only`;
}

export interface BillReceiptItem {
    name: string;
    quantity?: number;
    price: number;
    taxPercent?: number;
    discountPercent?: number;
    discountAmount?: number;
    total: number;
}

export interface PaymentSplit {
    paymentMode: string;
    amount: number | string;
    reference?: string | null;
}

interface OPBillReceiptModalProps {
    isOpen: boolean;
    onClose: () => void;
    onNavigateToManage?: () => void;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    visit: any;
    billData?: {
        billNo?: string;
        billTitle?: string;
        amountReceivable?: number;
        amountReceived?: number;
        discountPercent?: number;
        discountAmount?: number;
        discountRemark?: string;
        splits?: PaymentSplit[];
        refBy?: string;
        cashierName?: string;
        items?: BillReceiptItem[];
    };
}

export default function OPBillReceiptModal({
    isOpen,
    onClose,
    onNavigateToManage,
    visit,
    billData,
}: OPBillReceiptModalProps) {
    const iframeRef = useRef<HTMLIFrameElement>(null);
    const [prePrintedMode, setPrePrintedMode] = useState(true);
    const [offsetX, setOffsetX] = useState<number>(0);
    const [offsetY, setOffsetY] = useState<number>(0);

    useEffect(() => {
        try {
            const saved = localStorage.getItem(BILL_CALIBRATION_STORAGE_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (typeof parsed.offsetX === 'number') setOffsetX(parsed.offsetX);
                if (typeof parsed.offsetY === 'number') setOffsetY(parsed.offsetY);
                if (typeof parsed.prePrintedMode === 'boolean') setPrePrintedMode(parsed.prePrintedMode);
            }
        } catch {
            // Ignore storage errors
        }
    }, []);

    useEffect(() => {
        try {
            localStorage.setItem(
                BILL_CALIBRATION_STORAGE_KEY,
                JSON.stringify({ offsetX, offsetY, prePrintedMode })
            );
        } catch {
            // Ignore storage errors
        }
    }, [offsetX, offsetY, prePrintedMode]);

    if (!isOpen || !visit) return null;

    const patient = visit.patient || {};
    const doctor = visit.doctor || {};

    // Age calculation
    const ageDisplay = patient.dateOfBirth
        ? `${Math.floor((new Date().getTime() - new Date(patient.dateOfBirth).getTime()) / (365.25 * 24 * 60 * 60 * 1000))} years`
        : (patient.age ? `${patient.age} years` : '42 years');

    // Date & Time
    const visitDt = new Date(visit.visitDate || visit.createdAt || Date.now());
    const dateFormatted = format(visitDt, 'dd/MM/yyyy HH:mm');
    const billDateOnly = format(visitDt, 'dd-MM-yyyy');
    const billTimeOnly = format(visitDt, 'HH:mm:ss');

    // Compute visit overall bill summary as single source of truth if custom billData items are not provided
    const overallBill = useMemo(() => computeOverallBill(visit), [visit]);

    // Items list: prioritize billData.items, otherwise derive from overallBill.items (excluding cancelled tests)
    const items: BillReceiptItem[] = useMemo(() => {
        if (billData?.items && billData.items.length > 0) {
            return billData.items;
        }

        const validItems = overallBill.items.filter(it => it.status !== 'CANCELLED');
        if (validItems.length > 0) {
            return validItems.map(it => ({
                name: it.description,
                quantity: it.quantity || 1,
                price: it.unitPrice,
                taxPercent: 0,
                discountPercent: 0,
                discountAmount: 0,
                total: it.amount
            }));
        }

        // Fallback default consultation if no items
        const doctorFee = Number(visit.consultationFee ?? doctor.consultationFee ?? 500);
        return [
            {
                name: `Consultation (Dr. ${doctor.firstName || 'Abid'} ${doctor.lastName || 'Khan'}${doctor.specialization ? ` - ${doctor.specialization}` : ''})`,
                quantity: 1,
                price: doctorFee,
                taxPercent: 0,
                discountPercent: 0,
                discountAmount: 0,
                total: doctorFee
            }
        ];
    }, [billData?.items, overallBill.items, doctor, visit]);

    // Bill Number: support multiple bills or primary bill
    const billNo = billData?.billNo ||
        (overallBill.invoiceNumbers.length > 0 ? overallBill.invoiceNumbers.join(' / ') : null) ||
        visit.billNumber ||
        visit.paymentRequests?.[0]?.invoiceNumber ||
        visit.bills?.[0]?.billNumber ||
        `OPC${format(new Date(), 'yyMM')}-${visit.tokenNumber || 1}`;

    const subtotal = items.reduce((acc, it) => acc + (Number(it.total ?? it.price) || 0), 0);
    const discountAmount = Number(billData?.discountAmount ?? overallBill.discountAmount ?? 0);
    const discountPercent = Number(billData?.discountPercent ?? (discountAmount > 0 && subtotal > 0 ? (discountAmount / subtotal) * 100 : 0));
    const amountReceivable = Number(billData?.amountReceivable ?? Math.max(0, subtotal - discountAmount));
    const amountReceived = Number(billData?.amountReceived ?? overallBill.paidAmount ?? amountReceivable);

    // Splits calculation
    const rawSplits: PaymentSplit[] = useMemo(() => {
        if (billData?.splits && billData.splits.length > 0) {
            return billData.splits;
        }

        // Aggregate payment modes & amounts from paid items in overallBill
        const modeMap = new Map<string, number>();
        let refStr: string | null = null;

        overallBill.items.forEach(it => {
            if (it.status === 'PAID' && it.paymentMode) {
                const m = it.paymentMode;
                modeMap.set(m, (modeMap.get(m) || 0) + it.amount);
            }
            if (it.refNumber && !refStr) refStr = it.refNumber;
        });

        // Also check payment requests for splits
        (visit.paymentRequests || []).forEach((pr: any) => {
            if (pr.invoiceNumber && !refStr) refStr = pr.invoiceNumber;
        });

        if (modeMap.size > 0) {
            return Array.from(modeMap.entries()).map(([mode, amt]) => ({
                paymentMode: mode,
                amount: amt,
                reference: refStr
            }));
        }

        return [{ paymentMode: visit.paymentMode || 'Cash', amount: amountReceived, reference: refStr }];
    }, [billData?.splits, overallBill.items, visit, amountReceived]);

    const split1 = rawSplits[0] || { paymentMode: 'Cash', amount: amountReceived };
    const split2 = rawSplits[1];

    // Referring Doctor name
    const refByDoctor = billData?.refBy ||
        (doctor.firstName ? `Dr. ${doctor.firstName} ${doctor.lastName || ''}`.trim() : 'self');

    const esc = (val: unknown): string => {
        if (val === null || val === undefined) return '';
        return String(val).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    };

    const patientFullName = `${patient.firstName || ''} ${patient.lastName || ''}`.trim();
    const patientUhid = patient.patientId || patient.uhid || patient.id || '';
    const patientGender = patient.gender
        ? (patient.gender.toLowerCase().startsWith('f') ? 'Female' : 'Male')
        : 'Male';
    const patientSexAge = patient.age || patient.dateOfBirth
        ? `${patientGender} / ${ageDisplay}`
        : patientGender;
    const patientPlace = patient.address || patient.city || '';
    const patientMobile = patient.phone || patient.mobile || '';
    const termsText = rawSplits.map(s => s.paymentMode).filter(Boolean).join(' / ') || 'Cash';
    const amountInWords = numberToIndianWords(amountReceivable);
    const isIpBill = Boolean(billData?.billTitle && billData.billTitle.toUpperCase().includes('IP')) || Boolean(visit?.admissionId || visit?.isIP);
    const displayBillTitle = billData?.billTitle || (isIpBill ? 'IP Bill' : 'OP Bill');
    const prePrintedTitle = (billData?.billTitle && billData.billTitle !== 'OP Bill')
        ? billData.billTitle.toUpperCase()
        : (isIpBill ? 'INPATIENT BILL' : 'OUT PATIENT BILL');

    const prePrintedBillHtml = useMemo(() => {
        const rowsHtml = items.slice(0, 7).map((it, idx) => {
            const amtStr = Number(it.total ?? it.price ?? 0).toFixed(2);
            return `
                <tr class="item-row">
                    <td class="col-sno">${idx + 1}</td>
                    <td class="col-desc">${esc(String(it.name || '').toUpperCase())}</td>
                    <td class="col-amt">${amtStr}</td>
                </tr>
            `;
        }).join('');

        return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>OP Bill - ${esc(String(billNo).replace(/[\\/:*?"<>|]/g, '-'))}</title>
  <style>
    @page { size: A4 portrait; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      font-family: Arial, "Helvetica Neue", Helvetica, sans-serif;
      color: #000000;
      background: #e2e8f0;
      font-size: 8.5pt;
      line-height: 1.25;
    }
    .a5-page {
      position: relative;
      width: 210mm;
      height: 148mm;
      margin: 8px auto;
      background: #ffffff;
      overflow: hidden;
      box-shadow: 0 2px 10px rgba(0,0,0,0.15);
    }
    .offset-layer {
      position: absolute;
      inset: 0;
      transform: translate(${offsetX}mm, ${offsetY}mm);
    }
    /* Fits cleanly in the blank middle zone between pre-printed header (0-34mm) and footer (132-148mm) */
    .bill-body {
      position: absolute;
      top: 34.5mm;
      left: 8.5mm;
      width: 193mm;
    }
    .title-bar {
      background: #d4d4d4;
      text-align: center;
      font-weight: 700;
      font-size: 10pt;
      letter-spacing: 0.4px;
      padding: 1mm 0;
      margin-bottom: 2mm;
    }
    .meta-wrap {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 2mm;
      font-size: 8.5pt;
      line-height: 1.35;
    }
    .meta-left {
      width: 125mm;
    }
    .meta-right {
      width: 62mm;
    }
    .meta-table {
      width: 100%;
      border-collapse: collapse;
    }
    .meta-table td {
      padding: 0.3mm 0.5mm;
      vertical-align: top;
    }
    .meta-lbl {
      width: 21mm;
      font-weight: 600;
      white-space: nowrap;
    }
    .meta-val {
      font-weight: 700;
      word-break: break-word;
    }
    .meta-r-lbl {
      width: 15mm;
      font-weight: 600;
      white-space: nowrap;
    }
    .meta-r-colon {
      width: 3mm;
      text-align: center;
    }
    .meta-r-val {
      font-weight: 700;
      text-align: right;
      white-space: nowrap;
    }
    .items-box {
      width: 100%;
      border: 1px solid #000000;
    }
    .items-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
    }
    .items-table th {
      border-bottom: 1px solid #000000;
      padding: 1mm 1.5mm;
      font-size: 8.5pt;
      font-weight: 700;
      text-align: center;
    }
    .col-sno {
      width: 11mm;
      border-right: 1px solid #000000;
      text-align: center;
      padding: 0.9mm 1mm;
      vertical-align: top;
    }
    .col-desc {
      padding: 0.9mm 2mm;
      vertical-align: top;
    }
    .col-amt {
      width: 27mm;
      border-left: 1px solid #000000;
      text-align: right;
      padding: 0.9mm 2mm;
      vertical-align: top;
    }
    .spacer-row td {
      height: 100%;
      padding: 0;
    }
    .items-body-wrap {
      height: 33mm;
      position: relative;
    }
    .items-body-wrap table {
      height: 100%;
    }
    .item-row td {
      height: 4.5mm;
      font-size: 8.5pt;
    }
    .summary-table {
      width: 100%;
      border-collapse: collapse;
      border-top: 1px solid #000000;
    }
    .words-cell {
      padding: 2.5mm 2mm 1mm 2mm;
      vertical-align: bottom;
      font-size: 8.5pt;
    }
    .net-lbl-cell {
      width: 30mm;
      border-left: 1px solid #000000;
      border-right: 1px solid #000000;
      padding: 1.5mm 2mm;
      font-weight: 700;
      font-size: 9.5pt;
      vertical-align: middle;
    }
    .net-val-cell {
      width: 27mm;
      padding: 1.5mm 2mm;
      text-align: right;
      font-weight: 700;
      font-size: 9.5pt;
      vertical-align: middle;
    }
    .footer-sign-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      margin-top: 9mm;
      font-size: 8pt;
    }
    .jurisdiction {
      font-size: 6.5pt;
    }
    .signatory {
      font-weight: 600;
    }
    @media print {
      body { background: transparent; margin: 0; padding: 0; }
      .a5-page { margin: 0; box-shadow: none; background: transparent; }
    }
  </style>
</head>
<body>
  <div class="a5-page">
    <div class="offset-layer">
      <div class="bill-body">
        <div class="title-bar">${esc(prePrintedTitle)}</div>

        <div class="meta-wrap">
          <div class="meta-left">
            <table class="meta-table">
              <tr><td class="meta-lbl">UHID.No</td><td class="meta-val">${esc(patientUhid)}</td></tr>
              <tr><td class="meta-lbl">Pat.Name</td><td class="meta-val">${esc(patientFullName.toUpperCase())}</td></tr>
              <tr><td class="meta-lbl">Sex / Age</td><td style="font-weight:600;">${esc(patientSexAge)}</td></tr>
              <tr><td class="meta-lbl">Place</td><td style="font-size:8pt;">${esc(patientPlace.toUpperCase())}</td></tr>
              <tr><td class="meta-lbl">Mobile No</td><td style="font-weight:600;">${esc(patientMobile)}</td></tr>
            </table>
          </div>
          <div class="meta-right">
            <table class="meta-table">
              <tr><td class="meta-r-lbl">Bill No</td><td class="meta-r-colon">:</td><td class="meta-r-val">${esc(billNo)}</td></tr>
              <tr><td class="meta-r-lbl">Date</td><td class="meta-r-colon">:</td><td class="meta-r-val">${esc(billDateOnly)}</td></tr>
              <tr><td class="meta-r-lbl">Terms</td><td class="meta-r-colon">:</td><td class="meta-r-val">${esc(termsText)}</td></tr>
              <tr><td class="meta-r-lbl">Time</td><td class="meta-r-colon">:</td><td class="meta-r-val" style="font-weight:600;">${esc(billTimeOnly)}</td></tr>
            </table>
          </div>
        </div>

        <div class="items-box">
          <table class="items-table">
            <thead>
              <tr>
                <th class="col-sno">S.No</th>
                <th class="col-desc" style="text-align:center;">Description</th>
                <th class="col-amt" style="text-align:center;">Amount</th>
              </tr>
            </thead>
          </table>
          <div class="items-body-wrap">
            <table class="items-table">
              <tbody>
                ${rowsHtml}
                <tr class="spacer-row">
                  <td class="col-sno"></td>
                  <td class="col-desc"></td>
                  <td class="col-amt"></td>
                </tr>
              </tbody>
            </table>
          </div>
          <table class="summary-table">
            <tr>
              <td class="words-cell">${esc(amountInWords)}</td>
              <td class="net-lbl-cell">Net Amount</td>
              <td class="net-val-cell">${amountReceivable.toFixed(2)}</td>
            </tr>
          </table>
        </div>

        <div class="footer-sign-row">
          <div class="jurisdiction">E &amp; OE. Subject to Sathyamangalam - 638 402. Jurisdiction</div>
          <div class="signatory">Authorised Signatory</div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
    }, [items, offsetX, offsetY, patientUhid, patientFullName, patientSexAge, patientPlace, patientMobile, billNo, billDateOnly, termsText, billTimeOnly, amountInWords, amountReceivable, prePrintedTitle]);

    const handlePrint = () => {
        if (prePrintedMode) {
            if (iframeRef.current && iframeRef.current.contentWindow) {
                iframeRef.current.contentWindow.focus();
                iframeRef.current.contentWindow.print();
                return;
            }
            printHtmlInCurrentWindow(prePrintedBillHtml);
            return;
        }
        window.print();
    };

    return (
        <div
            className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 overflow-y-auto print:p-0 print:bg-white print:static"
            onClick={onClose}
        >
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

            <div
                className="op-bill-container bg-white w-full max-w-4xl rounded-none border border-slate-300 shadow-2xl overflow-hidden flex flex-col my-auto max-h-[95vh] print:max-h-none print:shadow-none print:border-none"
                onClick={(e) => e.stopPropagation()}
            >
                {/* No-Print Actions Bar */}
                <div className="no-print bg-slate-100 border-b border-slate-200 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
                    <div className="flex items-center gap-3 flex-wrap">
                        <span className="font-bold text-slate-700 flex items-center gap-1">
                            <Settings2 size={13} className="text-slate-500" />
                            {isIpBill ? 'IP Bill Receipt Preview' : 'OP Bill Receipt Preview'}
                        </span>
                        <label className="inline-flex items-center gap-1.5 cursor-pointer font-bold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">
                            <input
                                type="checkbox"
                                checked={prePrintedMode}
                                onChange={(e) => setPrePrintedMode(e.target.checked)}
                                className="accent-teal-700 w-3.5 h-3.5"
                            />
                            <span>Pre-Printed A5 Overlay</span>
                        </label>
                        {prePrintedMode && (
                            <div className="flex items-center gap-2">
                                <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                                    <span>X (mm):</span>
                                    <input
                                        type="number"
                                        step="0.5"
                                        min="-15"
                                        max="15"
                                        value={offsetX}
                                        onChange={(e) => setOffsetX(parseFloat(e.target.value) || 0)}
                                        className="w-14 bg-white border border-slate-300 rounded px-1 py-0.5 text-xs font-mono text-center"
                                    />
                                </label>
                                <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                                    <span>Y (mm):</span>
                                    <input
                                        type="number"
                                        step="0.5"
                                        min="-15"
                                        max="15"
                                        value={offsetY}
                                        onChange={(e) => setOffsetY(parseFloat(e.target.value) || 0)}
                                        className="w-14 bg-white border border-slate-300 rounded px-1 py-0.5 text-xs font-mono text-center"
                                    />
                                </label>
                                {(offsetX !== 0 || offsetY !== 0) && (
                                    <button
                                        type="button"
                                        onClick={() => { setOffsetX(0); setOffsetY(0); }}
                                        className="inline-flex items-center gap-1 text-[11px] text-slate-600 hover:text-slate-900 bg-white border border-slate-300 rounded px-1.5 py-0.5 cursor-pointer"
                                    >
                                        <RotateCcw size={10} /> Reset
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={handlePrint}
                            className="px-4 py-1.5 bg-teal-700 hover:bg-teal-800 text-white font-bold rounded-none shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                        >
                            <Printer size={13} />
                            <span>Print {isIpBill ? 'IP Bill' : 'OP Bill'}</span>
                        </button>
                        {onNavigateToManage && (
                            <button
                                type="button"
                                onClick={onNavigateToManage}
                                className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold rounded-none border border-slate-300 cursor-pointer"
                            >
                                ← Manage OP
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-3 py-1.5 bg-white hover:bg-slate-200 text-slate-700 font-semibold rounded-none border border-slate-300 cursor-pointer"
                        >
                            Close (Esc)
                        </button>
                    </div>
                </div>

                {/* Hidden iframe for Pre-Printed A5 Overlay printing (in current window) */}
                {prePrintedMode && (
                    <iframe
                        ref={iframeRef}
                        srcDoc={prePrintedBillHtml}
                        title="OP Bill Pre-Printed A5 Print Frame"
                        style={{ position: 'fixed', right: 0, bottom: 0, width: 0, height: 0, border: 0, opacity: 0, pointerEvents: 'none' }}
                    />
                )}

                <div className="p-6 bg-white overflow-y-auto space-y-4 font-sans text-slate-900">
                    {/* Header Banner: Teal outlined box */}
                    <div className="border border-teal-500 py-1.5 text-center">
                        <h1 className="text-base font-bold text-teal-600 tracking-wider">
                            {displayBillTitle}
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
                                <span className="font-bold text-slate-900">Gender:</span> {patient.gender ? (patient.gender.toLowerCase().startsWith('f') ? 'F' : 'M') : 'M'}
                            </div>
                            <div className="flex items-center gap-1">
                                <span className="font-bold text-slate-900">Mobile:</span> {patient.phone || 'N/A'}
                                <Info size={13} className="text-teal-600 inline shrink-0" />
                            </div>
                        </div>

                        {/* Row 2 */}
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-center pt-1 border-t border-slate-100">
                            <div>
                                <span className="font-bold text-slate-900">{isIpBill ? 'IP No:' : 'OP No:'}</span> {visit.tokenNumber || '1'}
                            </div>
                            <div>
                                <span className="font-bold text-slate-900">Bill No:</span> {billNo}
                            </div>
                            <div className="sm:col-span-1 truncate" title={`Dr. ${doctor.firstName || ''} ${doctor.lastName || ''}`}>
                                <span className="font-bold text-slate-900">Consultant:</span> Dr. {doctor.firstName || 'Abid'} {doctor.lastName || 'Khan'} {doctor.specialization ? `(${doctor.specialization})` : ''}
                            </div>
                            <div>
                                <span className="font-bold text-slate-900">Ref By:</span> {refByDoctor}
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
                                    <span className="font-bold text-slate-900">Transaction ID:</span> {split1.reference || split2?.reference || 'N/A'}
                                </div>
                                <div>
                                    <span className="font-bold text-slate-900">Transaction Date:</span>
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
                                {items.map((it, idx) => (
                                    <tr key={idx}>
                                        <td className="py-2.5 px-3 uppercase font-medium">{it.name}</td>
                                        <td className="py-2.5 px-3 text-center">{it.quantity || 1}</td>
                                        <td className="py-2.5 px-3 text-right font-mono">₹{Number(it.price).toFixed(2)}</td>
                                        <td className="py-2.5 px-3 text-right font-mono">{(it.taxPercent || 0).toFixed(2)}</td>
                                        <td className="py-2.5 px-3 text-right font-mono">{(it.discountPercent || 0).toFixed(2)}</td>
                                        <td className="py-2.5 px-3 text-right font-mono">₹{Number(it.discountAmount || 0).toFixed(2)}</td>
                                        <td className="py-2.5 px-3 text-right font-mono font-semibold">₹{Number(it.total).toFixed(2)}</td>
                                    </tr>
                                ))}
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

                            <div className="flex justify-between py-0.5 font-bold">
                                <span className="text-slate-900">Amount Received :</span>
                                <span className="font-mono text-slate-900">₹{amountReceived.toFixed(2)}</span>
                            </div>

                            {amountReceivable > amountReceived && (
                                <div className="flex justify-between py-1 px-1.5 font-bold text-amber-800 bg-amber-50 rounded border border-amber-300">
                                    <span>Balance Due :</span>
                                    <span className="font-mono">₹{(amountReceivable - amountReceived).toFixed(2)}</span>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Discount Remark & Signatory */}
                    <div className="pt-4 border-t border-slate-200 text-xs space-y-2 text-slate-700">
                        {billData?.discountRemark && (
                            <div>
                                <span className="font-bold text-slate-900">Discount Remark:</span> {billData.discountRemark}
                            </div>
                        )}
                        <div className="flex justify-between items-end pt-6 text-[11px] text-slate-600">
                            <div>
                                <p className="font-bold text-slate-800">Authorized by: {billData?.cashierName || 'Admin'} / Cashier</p>
                                <p className="text-[10px] text-slate-400">Computer-generated {isIpBill ? 'IP' : 'OP'} consultation / diagnostic bill receipt.</p>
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
