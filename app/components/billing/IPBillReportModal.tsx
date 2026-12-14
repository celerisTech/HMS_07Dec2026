'use client';

import React, { useMemo, useRef, useState } from 'react';
import { Printer, X } from 'lucide-react';
import { printHtmlInCurrentWindow } from '@/app/components/diagnostics/LabReportSheet';

export interface IPBillReportLine {
    section:
        | 'ROOM CHARGES'
        | 'PROFESSIONAL CHARGES'
        | 'NURSING CHARGE'
        | 'EQUIPMENTS'
        | 'PROCEDURE CHARGES'
        | 'INVESTIGATIONS'
        | 'Others';
    description: string;
    subLabel?: string;
    daysQty: number;
    rate: number;
    amount: number;
}

export interface IPBillReportProps {
    isOpen: boolean;
    onClose: () => void;
    reportTitle?: string;
    patient: {
        ipNo?: string;
        patName: string;
        sexAge?: string;
        address?: string;
        uhidNo?: string;
        billNo?: string;
        date?: string;
        time?: string;
        doa?: string;
        dod?: string;
    };
    items: IPBillReportLine[];
    summary: {
        grossTotal: number;
        cashReceived: number;
        subTotal: number;
        discountRs: number;
        netAmount: number;
        advanceRecd: number;
        balanceAmount: number;
    };
}

const SECTION_ORDER: IPBillReportLine['section'][] = [
    'ROOM CHARGES',
    'PROFESSIONAL CHARGES',
    'NURSING CHARGE',
    'EQUIPMENTS',
    'PROCEDURE CHARGES',
    'INVESTIGATIONS',
    'Others',
];

function numberToIndianWords(num: number): string {
    const n = Math.round(Math.max(0, Number(num) || 0));
    if (n === 0) return 'Rupees Zero Only';
    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
        'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    const twoDigits = (v: number): string => v < 20 ? ones[v] : `${tens[Math.floor(v / 10)]}${v % 10 ? ' ' + ones[v % 10] : ''}`.trim();
    const threeDigits = (v: number): string => v < 100 ? twoDigits(v) : `${ones[Math.floor(v / 100)]} Hundred${v % 100 ? ' ' + twoDigits(v % 100) : ''}`.trim();

    let rem = n;
    const parts: string[] = [];
    if (rem >= 10000000) { parts.push(`${threeDigits(Math.floor(rem / 10000000))} Crore`); rem %= 10000000; }
    if (rem >= 100000) { parts.push(`${twoDigits(Math.floor(rem / 100000))} Lakh`); rem %= 100000; }
    if (rem >= 1000) { parts.push(`${twoDigits(Math.floor(rem / 1000))} Thousand`); rem %= 1000; }
    if (rem > 0) parts.push(threeDigits(rem));
    return `Rupees ${parts.join(' ').trim()} Only`;
}

function escapeHtml(str: string): string {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

type PaginatedRow =
    | { kind: 'section'; section: string }
    | { kind: 'item'; sno: number; item: IPBillReportLine };

const ROWS_PER_PAGE = 26;

export default function IPBillReportModal({
    isOpen,
    onClose,
    reportTitle = 'IN PATIENT BILL',
    patient,
    items,
    summary,
}: IPBillReportProps) {
    const [prePrintedMode, setPrePrintedMode] = useState(true);

    const paginatedPages = useMemo<PaginatedRow[][]>(() => {
        const map = new Map<IPBillReportLine['section'], IPBillReportLine[]>();
        SECTION_ORDER.forEach(s => map.set(s, []));
        items.forEach(it => {
            const sec = SECTION_ORDER.includes(it.section) ? it.section : 'Others';
            map.get(sec)!.push(it);
        });

        const flatRows: PaginatedRow[] = [];
        let runningSno = 0;
        SECTION_ORDER.forEach(sec => {
            const rows = map.get(sec) || [];
            if (rows.length > 0) {
                flatRows.push({ kind: 'section', section: sec });
                rows.forEach(it => {
                    runningSno += 1;
                    flatRows.push({ kind: 'item', sno: runningSno, item: it });
                });
            }
        });

        if (flatRows.length === 0) return [[]];

        const pages: PaginatedRow[][] = [];
        let idx = 0;
        while (idx < flatRows.length) {
            let sliceEnd = Math.min(idx + ROWS_PER_PAGE, flatRows.length);
            // Avoid leaving a lone section header as the very last row of a page
            if (sliceEnd < flatRows.length && flatRows[sliceEnd - 1]?.kind === 'section') {
                sliceEnd -= 1;
            }
            if (sliceEnd <= idx) {
                sliceEnd = Math.min(idx + ROWS_PER_PAGE, flatRows.length);
            }
            pages.push(flatRows.slice(idx, sliceEnd));
            idx = sliceEnd;
        }
        return pages;
    }, [items]);

    if (!isOpen) return null;

    const amountInWords = numberToIndianWords(summary.balanceAmount > 0 ? summary.balanceAmount : summary.netAmount);
    const totalPages = paginatedPages.length;

    const buildPrintHtml = () => {
        const pagesHtml = paginatedPages.map((pageRows, pageIdx) => {
            const isLastPage = pageIdx === totalPages - 1;
            const pageLabel = `${pageIdx + 1} of ${totalPages}`;

            const bodyRowsHtml = pageRows.length === 0
                ? `<tr><td colspan="5" style="text-align:center;padding:12mm 0;color:#64748b;font-style:italic;">No billable items</td></tr>`
                : pageRows.map(r => {
                    if (r.kind === 'section') {
                        return `<tr class="sec-row"><td class="col-sno"></td><td class="col-desc sec-title">${escapeHtml(r.section)}</td><td class="col-qty"></td><td class="col-rate"></td><td class="col-amt"></td></tr>`;
                    }
                    const it = r.item;
                    return `<tr class="item-row">
                        <td class="col-sno center">${r.sno}</td>
                        <td class="col-desc"><div class="desc-flex"><span>${escapeHtml(it.description).toUpperCase()}</span>${it.subLabel ? `<span class="sub-lbl">${escapeHtml(it.subLabel).toUpperCase()}</span>` : ''}</div></td>
                        <td class="col-qty num">${Number(it.daysQty || 1).toFixed(1)}</td>
                        <td class="col-rate num">${Number(it.rate || 0).toFixed(2)}</td>
                        <td class="col-amt num bold">${Number(it.amount || 0).toFixed(2)}</td>
                    </tr>`;
                }).join('');

            const footerHtml = isLastPage
                ? `<div class="footer-wrap">
                    <div class="footer-left">
                        <div class="page-num-top">${pageLabel}</div>
                        <div class="words-line">${escapeHtml(amountInWords)}</div>
                        <div class="jurisdiction">E &amp; OE. Subject to Sathyamangalam - 638 402. Jurisdiction</div>
                    </div>
                    <div class="footer-right">
                        <div class="sum-row"><span>Gross Total</span><span class="num bold">${summary.grossTotal.toFixed(2)}</span></div>
                        <div class="sum-row"><span>Cash Received</span><span class="num bold">${summary.cashReceived.toFixed(2)}</span></div>
                        <div class="sum-row"><span>Sub Total</span><span class="num bold">${summary.subTotal.toFixed(2)}</span></div>
                        <div class="sum-row"><span>Discount Rs.</span><span class="num bold">${summary.discountRs.toFixed(2)}</span></div>
                        <div class="sum-row net"><span>Net Amount Rs</span><span class="num bold">${summary.netAmount.toFixed(2)}</span></div>
                        <div class="sum-row"><span>Less Advance Recd</span><span class="num bold">${summary.advanceRecd.toFixed(2)}</span></div>
                        <div class="sum-row bal"><span>Balance Amount</span><span class="num bold">${summary.balanceAmount.toFixed(2)}</span></div>
                    </div>
                </div>`
                : `<div class="footer-wrap cont-footer">
                    <div class="footer-left">
                        <div class="page-num-top">${pageLabel}</div>
                        <div class="cont-msg">(Continued in next page...)</div>
                        <div class="jurisdiction">E &amp; OE. Subject to Sathyamangalam - 638 402. Jurisdiction</div>
                    </div>
                    <div class="footer-right">
                        <div class="sum-row"><span>Cash Received</span><span class="num bold">${summary.cashReceived.toFixed(2)}</span></div>
                        <div class="sum-row"><span>Sub Total</span><span class="num bold">${summary.subTotal.toFixed(2)}</span></div>
                    </div>
                </div>`;

            return `
            <div class="a4-page">
                <div class="sheet">
                    ${!prePrintedMode ? `
                    <div class="letterhead">
                        <div class="ta">சரஸ்வதி ஹாஸ்பிடல்</div>
                        <div class="en">SARASHWADHY HOSPITAL</div>
                        <div class="addr">29, Rangasamuthiram Lane No.1, Opp. to Panchayat Union Office, Sathyamangalam-638 402, Erode Dt.</div>
                    </div>` : ''}
                    <div class="banner">${escapeHtml(reportTitle)}</div>
                    <div class="meta-grid">
                        <div class="meta-left">
                            <div class="meta-row"><span class="meta-lbl">IP No</span><span class="meta-val">${escapeHtml(patient.ipNo || '—')}</span></div>
                            <div class="meta-row"><span class="meta-lbl">Pat. Name</span><span class="meta-val">${escapeHtml(patient.patName).toUpperCase()}</span></div>
                            <div class="meta-row"><span class="meta-lbl">Sex/Age</span><span class="meta-val">${escapeHtml(patient.sexAge || '—')}</span></div>
                            <div class="meta-row"><span class="meta-lbl">Address</span><span class="meta-val" style="font-weight:600;white-space:pre-line;">${escapeHtml(patient.address || '—').toUpperCase()}</span></div>
                        </div>
                        <div class="meta-right">
                            <div class="meta-row"><span class="meta-lbl">UHID.No</span><span class="meta-val">${escapeHtml(patient.uhidNo || '—')}</span></div>
                            <div class="meta-row"><span class="meta-lbl">Bill No</span><span class="meta-val">${escapeHtml(patient.billNo || 'PREVIEW')}</span></div>
                            <div class="meta-row"><span class="meta-lbl">Date</span><span class="meta-val">${escapeHtml(patient.date || '—')}</span></div>
                            <div class="meta-row"><span class="meta-lbl">Time</span><span class="meta-val">${escapeHtml(patient.time || '')}</span></div>
                            <div class="meta-row"><span class="meta-lbl">DOA</span><span class="meta-val">${escapeHtml(patient.doa || '—')}</span></div>
                            <div class="meta-row"><span class="meta-lbl">DOD</span><span class="meta-val">${escapeHtml(patient.dod || '—')}</span></div>
                        </div>
                    </div>

                    <div class="table-area">
                        <table>
                            <thead>
                                <tr>
                                    <th class="col-sno center">S.No</th>
                                    <th class="col-desc">Description</th>
                                    <th class="col-qty num">Days/Qty</th>
                                    <th class="col-rate num">Rate</th>
                                    <th class="col-amt num">Amount</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${bodyRowsHtml}
                                <tr class="spacer-row">
                                    <td class="col-sno"></td>
                                    <td class="col-desc"></td>
                                    <td class="col-qty"></td>
                                    <td class="col-rate"></td>
                                    <td class="col-amt"></td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    ${footerHtml}

                    <div class="sig-bar">
                        <span></span>
                        <span>Authorised Signatory</span>
                    </div>
                </div>
            </div>`;
        }).join('');

        return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(reportTitle)} - ${escapeHtml(patient.billNo || patient.patName)}</title>
<style>
  @page { size: A4 portrait; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  body { font-family: Arial, Helvetica, sans-serif; color: #000; background: #fff; font-size: 9pt; line-height: 1.25; }
  .a4-page {
    width: 210mm;
    height: 297mm;
    padding: ${prePrintedMode ? '36mm 9mm 16mm 9mm' : '10mm 9mm 10mm 9mm'};
    page-break-after: always;
    break-after: page;
    display: flex;
    flex-direction: column;
  }
  .a4-page:last-child { page-break-after: auto; break-after: auto; }
  .sheet {
    flex: 1;
    border: 1px solid #000;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .letterhead { text-align: center; border-bottom: 1.5px solid #991b1b; padding: 3mm 4mm 2mm; }
  .letterhead .ta { font-size: 11pt; font-weight: 700; color: #7f1d1d; }
  .letterhead .en { font-size: 15pt; font-weight: 900; color: #1e293b; }
  .letterhead .addr { font-size: 7.5pt; color: #334155; }
  .banner { background: #cbd5e1; text-align: center; font-weight: 800; font-size: 9.5pt; padding: 1mm 0; border-bottom: 1px solid #000; letter-spacing: 0.4px; }
  .meta-grid { display: flex; border-bottom: 1px solid #000; font-size: 8.5pt; }
  .meta-left { width: 62%; border-right: 1px solid #000; }
  .meta-right { width: 38%; }
  .meta-row { display: flex; border-bottom: 1px solid #cbd5e1; min-height: 4.5mm; }
  .meta-row:last-child { border-bottom: none; }
  .meta-lbl { width: 20mm; padding: 0.6mm 1.5mm; font-weight: 600; border-right: 1px solid #cbd5e1; flex-shrink: 0; }
  .meta-val { padding: 0.6mm 1.5mm; font-weight: 700; flex: 1; }
  .table-area { flex: 1; display: flex; flex-direction: column; overflow: hidden; }
  .table-area table { width: 100%; height: 100%; border-collapse: collapse; table-layout: fixed; }
  th { background: #94a3b8; color: #000; font-weight: 800; font-size: 8.5pt; padding: 1mm 1.5mm; border-bottom: 1px solid #000; border-right: 1px solid #000; text-align: left; }
  th:last-child { border-right: none; }
  td { padding: 0.7mm 1.5mm; border-right: 1px solid #64748b; border-bottom: 1px solid #e2e8f0; vertical-align: top; font-size: 8.5pt; }
  td:last-child { border-right: none; }
  .col-sno { width: 10mm; }
  .col-desc { width: auto; }
  .col-qty { width: 16mm; }
  .col-rate { width: 20mm; }
  .col-amt { width: 24mm; }
  .sec-row td { font-weight: 800; font-size: 8.5pt; background: #f8fafc; border-bottom: 1px solid #64748b; border-top: 1px solid #64748b; padding: 0.8mm 1.5mm; }
  .sec-title { text-decoration: underline; }
  .desc-flex { display: flex; justify-content: space-between; gap: 3mm; }
  .sub-lbl { font-weight: 600; flex-shrink: 0; }
  .spacer-row td { height: 100%; border-bottom: none; padding: 0; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  .center { text-align: center; }
  .bold { font-weight: 700; }
  .footer-wrap { border-top: 1px solid #000; display: flex; font-size: 8.5pt; }
  .footer-left { width: 62%; border-right: 1px solid #000; padding: 1.5mm 2mm; display: flex; flex-direction: column; justify-content: space-between; }
  .footer-right { width: 38%; }
  .page-num-top { font-weight: 700; font-size: 8.5pt; margin-bottom: 2mm; }
  .cont-msg { text-align: center; font-weight: 700; font-size: 9pt; margin: 3mm 0; }
  .words-line { font-weight: 700; font-size: 8.5pt; margin: 2mm 0; }
  .jurisdiction { font-size: 7pt; color: #334155; }
  .sum-row { display: flex; justify-content: space-between; padding: 0.6mm 2mm; font-size: 8.5pt; }
  .sum-row.net { border-top: 1px solid #000; font-weight: 800; font-size: 9.5pt; padding: 1mm 2mm; }
  .sum-row.bal { font-weight: 800; border-top: 1px solid #cbd5e1; padding-top: 0.8mm; }
  .sig-bar { border-top: 1px solid #000; padding: 1mm 2mm; display: flex; justify-content: space-between; font-size: 8pt; font-weight: 700; }
</style>
</head>
<body>
  ${pagesHtml}
</body>
</html>`;
    };

    const handlePrint = () => {
        printHtmlInCurrentWindow(buildPrintHtml());
    };

    return (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/65 backdrop-blur-xs p-3 sm:p-5">
            <div className="bg-white rounded-lg shadow-2xl border border-slate-300 w-full max-w-4xl max-h-[94vh] flex flex-col overflow-hidden">
                {/* Modal Toolbar */}
                <div className="px-4 py-2.5 bg-slate-900 text-white flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-3 flex-wrap">
                        <span className="text-sm font-bold tracking-wide">{reportTitle} — Report Preview ({totalPages} {totalPages === 1 ? 'Page' : 'Pages'})</span>
                        <label className="flex items-center gap-1.5 text-xs text-teal-300 font-semibold cursor-pointer select-none bg-slate-800 px-2 py-1 rounded border border-slate-700">
                            <input
                                type="checkbox"
                                checked={prePrintedMode}
                                onChange={e => setPrePrintedMode(e.target.checked)}
                                className="accent-teal-500 rounded cursor-pointer"
                            />
                            Pre-Printed A4 Letterhead
                        </label>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={handlePrint}
                            className="px-3.5 py-1.5 bg-teal-600 hover:bg-teal-500 text-white rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
                        >
                            <Printer size={13} /> Print Bill
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded cursor-pointer"
                        >
                            <X size={16} />
                        </button>
                    </div>
                </div>

                {/* Printable Sheet Preview (Multi-Page) */}
                <div className="p-4 sm:p-6 overflow-y-auto bg-slate-200 flex-1 space-y-6">
                    {paginatedPages.map((pageRows, pageIdx) => {
                        const isLastPage = pageIdx === totalPages - 1;
                        const pageLabel = `${pageIdx + 1} of ${totalPages}`;
                        return (
                            <div key={pageIdx} className="bg-white mx-auto max-w-[780px] shadow-md p-3">
                                <div className="border border-slate-700 text-[11px] text-slate-900 font-sans">
                                    {!prePrintedMode && (
                                        <div className="text-center border-b-2 border-red-800 px-4 py-2">
                                            <div className="text-sm font-bold text-red-900">சரஸ்வதி ஹாஸ்பிடல்</div>
                                            <div className="text-xl font-black text-slate-900 tracking-wide">SARASHWADHY HOSPITAL</div>
                                            <div className="text-[10px] text-slate-600">
                                                29, Rangasamuthiram Lane No.1, Opp. to Panchayat Union Office, Sathyamangalam-638 402, Erode Dt.
                                            </div>
                                        </div>
                                    )}

                                    <div className="bg-slate-300 text-center font-extrabold text-xs py-1 border-b border-slate-700 tracking-wider uppercase">
                                        {reportTitle}
                                    </div>

                                    <div className="grid grid-cols-12 border-b border-slate-700">
                                        <div className="col-span-7 border-r border-slate-700">
                                            <div className="flex border-b border-slate-300">
                                                <span className="w-20 px-2 py-0.5 font-semibold border-r border-slate-300 shrink-0">IP No</span>
                                                <span className="px-2 py-0.5 font-bold">{patient.ipNo || '—'}</span>
                                            </div>
                                            <div className="flex border-b border-slate-300">
                                                <span className="w-20 px-2 py-0.5 font-semibold border-r border-slate-300 shrink-0">Pat. Name</span>
                                                <span className="px-2 py-0.5 font-bold uppercase">{patient.patName}</span>
                                            </div>
                                            <div className="flex border-b border-slate-300">
                                                <span className="w-20 px-2 py-0.5 font-semibold border-r border-slate-300 shrink-0">Sex/Age</span>
                                                <span className="px-2 py-0.5 font-bold">{patient.sexAge || '—'}</span>
                                            </div>
                                            <div className="flex">
                                                <span className="w-20 px-2 py-0.5 font-semibold border-r border-slate-300 shrink-0">Address</span>
                                                <span className="px-2 py-0.5 font-semibold uppercase whitespace-pre-line">{patient.address || '—'}</span>
                                            </div>
                                        </div>
                                        <div className="col-span-5">
                                            <div className="flex border-b border-slate-300">
                                                <span className="w-20 px-2 py-0.5 font-semibold border-r border-slate-300 shrink-0">UHID.No</span>
                                                <span className="px-2 py-0.5 font-bold">{patient.uhidNo || '—'}</span>
                                            </div>
                                            <div className="flex border-b border-slate-300">
                                                <span className="w-20 px-2 py-0.5 font-semibold border-r border-slate-300 shrink-0">Bill No</span>
                                                <span className="px-2 py-0.5 font-bold">{patient.billNo || 'PREVIEW'}</span>
                                            </div>
                                            <div className="flex border-b border-slate-300">
                                                <span className="w-20 px-2 py-0.5 font-semibold border-r border-slate-300 shrink-0">Date</span>
                                                <span className="px-2 py-0.5 font-bold">{patient.date || '—'}</span>
                                            </div>
                                            <div className="flex border-b border-slate-300">
                                                <span className="w-20 px-2 py-0.5 font-semibold border-r border-slate-300 shrink-0">Time</span>
                                                <span className="px-2 py-0.5 font-bold">{patient.time || ''}</span>
                                            </div>
                                            <div className="flex border-b border-slate-300">
                                                <span className="w-20 px-2 py-0.5 font-semibold border-r border-slate-300 shrink-0">DOA</span>
                                                <span className="px-2 py-0.5 font-bold">{patient.doa || '—'}</span>
                                            </div>
                                            <div className="flex">
                                                <span className="w-20 px-2 py-0.5 font-semibold border-r border-slate-300 shrink-0">DOD</span>
                                                <span className="px-2 py-0.5 font-bold">{patient.dod || '—'}</span>
                                            </div>
                                        </div>
                                    </div>

                                    <table className="w-full border-collapse">
                                        <thead>
                                            <tr className="bg-slate-400/70 text-slate-950 font-extrabold border-b border-slate-700">
                                                <th className="py-1 px-2 border-r border-slate-700 w-10 text-center">S.No</th>
                                                <th className="py-1 px-2 border-r border-slate-700 text-left">Description</th>
                                                <th className="py-1 px-2 border-r border-slate-700 w-16 text-right">Days/Qty</th>
                                                <th className="py-1 px-2 border-r border-slate-700 w-20 text-right">Rate</th>
                                                <th className="py-1 px-2 w-24 text-right">Amount</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {pageRows.length === 0 ? (
                                                <tr><td colSpan={5} className="py-6 text-center text-slate-400 italic">No billable items</td></tr>
                                            ) : (
                                                pageRows.map((r, idx) => r.kind === 'section' ? (
                                                    <tr key={`sec-${idx}`} className="bg-slate-50 border-y border-slate-400">
                                                        <td className="border-r border-slate-400 py-0.5 px-2"></td>
                                                        <td className="border-r border-slate-400 py-0.5 px-2 font-extrabold underline uppercase text-[11px]">{r.section}</td>
                                                        <td className="border-r border-slate-400"></td>
                                                        <td className="border-r border-slate-400"></td>
                                                        <td></td>
                                                    </tr>
                                                ) : (
                                                    <tr key={`item-${r.sno}`} className="border-b border-slate-200">
                                                        <td className="py-0.5 px-2 border-r border-slate-400 text-center">{r.sno}</td>
                                                        <td className="py-0.5 px-2 border-r border-slate-400">
                                                            <div className="flex items-center justify-between gap-2">
                                                                <span className="font-medium uppercase">{r.item.description}</span>
                                                                {r.item.subLabel && <span className="font-semibold uppercase text-slate-700 shrink-0">{r.item.subLabel}</span>}
                                                            </div>
                                                        </td>
                                                        <td className="py-0.5 px-2 border-r border-slate-400 text-right font-mono">{Number(r.item.daysQty || 1).toFixed(1)}</td>
                                                        <td className="py-0.5 px-2 border-r border-slate-400 text-right font-mono">{Number(r.item.rate || 0).toFixed(2)}</td>
                                                        <td className="py-0.5 px-2 text-right font-mono font-bold">{Number(r.item.amount || 0).toFixed(2)}</td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>

                                    {isLastPage ? (
                                        <div className="grid grid-cols-12 border-t border-slate-700">
                                            <div className="col-span-7 border-r border-slate-700 p-2 flex flex-col justify-between">
                                                <div className="font-bold text-[11px]">{pageLabel}</div>
                                                <div className="font-bold text-[11px] my-2">{amountInWords}</div>
                                                <div className="text-[9.5px] text-slate-600">E &amp; OE. Subject to Sathyamangalam - 638 402. Jurisdiction</div>
                                            </div>
                                            <div className="col-span-5 divide-y divide-slate-200">
                                                <div className="flex justify-between px-2.5 py-0.5"><span className="font-semibold">Gross Total</span><span className="font-mono font-bold">{summary.grossTotal.toFixed(2)}</span></div>
                                                <div className="flex justify-between px-2.5 py-0.5"><span className="font-semibold">Cash Received</span><span className="font-mono font-bold">{summary.cashReceived.toFixed(2)}</span></div>
                                                <div className="flex justify-between px-2.5 py-0.5"><span className="font-semibold">Sub Total</span><span className="font-mono font-bold">{summary.subTotal.toFixed(2)}</span></div>
                                                <div className="flex justify-between px-2.5 py-0.5"><span className="font-semibold">Discount Rs.</span><span className="font-mono font-bold">{summary.discountRs.toFixed(2)}</span></div>
                                                <div className="flex justify-between px-2.5 py-1 border-t border-slate-700 bg-slate-50 font-extrabold text-xs"><span>Net Amount Rs</span><span className="font-mono">{summary.netAmount.toFixed(2)}</span></div>
                                                <div className="flex justify-between px-2.5 py-0.5"><span className="font-semibold">Less Advance Recd</span><span className="font-mono font-bold">{summary.advanceRecd.toFixed(2)}</span></div>
                                                <div className="flex justify-between px-2.5 py-1 font-extrabold bg-slate-50"><span>Balance Amount</span><span className="font-mono">{summary.balanceAmount.toFixed(2)}</span></div>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-12 border-t border-slate-700">
                                            <div className="col-span-7 border-r border-slate-700 p-2 flex flex-col justify-between">
                                                <div className="font-bold text-[11px]">{pageLabel}</div>
                                                <div className="text-center font-bold text-[11px] my-2">(Continued in next page...)</div>
                                                <div className="text-[9.5px] text-slate-600">E &amp; OE. Subject to Sathyamangalam - 638 402. Jurisdiction</div>
                                            </div>
                                            <div className="col-span-5 divide-y divide-slate-200">
                                                <div className="flex justify-between px-2.5 py-1"><span className="font-semibold">Cash Received</span><span className="font-mono font-bold">{summary.cashReceived.toFixed(2)}</span></div>
                                                <div className="flex justify-between px-2.5 py-1"><span className="font-semibold">Sub Total</span><span className="font-mono font-bold">{summary.subTotal.toFixed(2)}</span></div>
                                            </div>
                                        </div>
                                    )}

                                    <div className="border-t border-slate-700 px-3 py-1 flex justify-end text-[10px] font-semibold text-slate-700">
                                        <span>Authorised Signatory</span>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
