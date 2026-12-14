'use client';

import React from 'react';
import { Activity, Printer, Check, AlertCircle, Sparkles, X } from 'lucide-react';

export function isSubHeaderRow(name: string): boolean {
    if (!name) return false;
    const n = name.trim().toUpperCase();
    return [
        'DIFFERENTIAL COUNT',
        'ABSOLUTE COUNTS',
        'RED CELL INDICES',
        'PLATELET INDICES',
        'MACROSCOPIC EXAMINATION',
        'MICROSCOPIC EXAMINATION',
        'PHYSICAL EXAMINATION',
        'CHEMICAL EXAMINATION',
        'LIPID RATIOS',
        'THYROID HORMONES',
        'URINE MICROSCOPY',
        'URINE ROUTINE'
    ].includes(n);
}

export interface LabParameterItem {
    name: string;
    value?: string | number;
    range?: string;
    unit?: string;
    status?: 'NORMAL' | 'HIGH' | 'LOW' | 'CRITICAL' | string;
    isSubHeader?: boolean;
    groupHeader?: string;
    testHeader?: string;
    itemId?: string;
}

interface LabReportSheetProps {
    uhid?: string;
    patientName?: string;
    age?: string | number;
    gender?: string;
    refDoctor?: string;
    reportNo?: string;
    reportDate?: string;
    department?: string;
    testTitle?: string;
    specimen?: string;
    status?: string;
    parameters: LabParameterItem[];
    isEntryMode?: boolean;
    values?: Record<string, any>;
    onValueChange?: (paramName: string, value: string, itemId?: string) => void;
    onStatusToggle?: (paramName: string, status: string, itemId?: string) => void;
    impression?: string;
    findings?: string;
    onImpressionChange?: (value: string) => void;
    onFindingsChange?: (value: string) => void;
    onAutoGenerateSummary?: () => void;
    onPrint?: () => void;
    onClose?: () => void;
    compactSheet?: boolean;
}

export default function LabReportSheet({
    uhid = '—',
    patientName = 'Patient Name',
    age = '',
    gender = '',
    refDoctor = 'Attending Physician',
    reportNo = '1547',
    reportDate = '',
    department = 'HEMATOLOGY',
    testTitle = 'COMPLETE BLOOD COUNT',
    specimen = 'BLOOD',
    status,
    parameters = [],
    isEntryMode = false,
    values = {},
    onValueChange,
    onStatusToggle,
    impression = '',
    findings = '',
    onImpressionChange,
    onFindingsChange,
    onAutoGenerateSummary,
    onPrint,
    onClose,
    compactSheet = false
}: LabReportSheetProps) {
    const isCompact = isEntryMode || compactSheet;
    const ageSexStr = `${age ? `${age} Y` : ''} ${gender ? `${gender}` : ''}`.trim() || '—';
    const deptUpper = (department || 'LABORATORY').toUpperCase();
    const testTitleUpper = (testTitle || 'INVESTIGATION REPORT').toUpperCase();

    // Check if parameters have custom group or test headers
    const hasCustomHeaders = parameters.some(p => p.groupHeader || p.testHeader);

    // Group parameters and auto-insert subheadings (like DIFFERENTIAL COUNT) if not already present
    const renderedRows: {
        type: 'group' | 'testHeader' | 'subheading' | 'param';
        data?: LabParameterItem;
        title?: string;
        idx?: number;
    }[] = [];

    let lastGroupHeader: string | null = null;
    let lastTestHeader: string | null = null;
    let hasInsertedDiffCount = false;

    parameters.forEach((param, i) => {
        const pNameUpper = (param.name || '').trim().toUpperCase();

        // 1. Group Header change (e.g. HEMATOLOGY, ENZYMES ASSAY, BIOCHEMISTRY)
        if (param.groupHeader && param.groupHeader.toUpperCase() !== lastGroupHeader) {
            lastGroupHeader = param.groupHeader.toUpperCase();
            lastTestHeader = null;
            renderedRows.push({ type: 'group', title: lastGroupHeader });
        }

        // 2. Test Title change (e.g. BLOOD GROUP, SGOT (AST), COMPLETE BLOOD COUNT)
        if (param.testHeader && param.testHeader.toUpperCase() !== lastTestHeader) {
            lastTestHeader = param.testHeader.toUpperCase();
            renderedRows.push({ type: 'testHeader', title: lastTestHeader });
            hasInsertedDiffCount = false;
        }

        // 3. Subheadings (e.g. DIFFERENTIAL COUNT, URINE MICROSCOPY)
        if (isSubHeaderRow(param.name)) {
            renderedRows.push({ type: 'subheading', data: param });
            if (pNameUpper === 'DIFFERENTIAL COUNT') hasInsertedDiffCount = true;
            return;
        }

        // In CBC, if parameter is Neutrophils and no Differential Count header was added yet, auto add subheading
        const currentTitle = (param.testHeader || testTitleUpper).toUpperCase();
        if (!hasInsertedDiffCount && ['NEUTROPHILS', 'DIFFERENTIAL NEUTROPHILS'].includes(pNameUpper) && currentTitle.includes('BLOOD COUNT')) {
            renderedRows.push({
                type: 'subheading',
                data: { name: 'DIFFERENTIAL COUNT', range: '', unit: '' }
            });
            hasInsertedDiffCount = true;
        }

        renderedRows.push({ type: 'param', data: param, idx: i + 1 });
    });

    const formattedReportDate = (() => {
        if (!reportDate) return new Date().toLocaleDateString('en-GB');
        if (reportDate.includes('T')) {
            const d = new Date(reportDate);
            if (!isNaN(d.getTime())) return d.toLocaleDateString('en-GB');
        }
        return reportDate;
    })();

    const renderRowsTable = (rowsSlice: typeof renderedRows, showDefaultHeader: boolean) => (
        <table className="w-full text-left border-collapse">
            <thead>
                <tr className={`border-b-2 border-slate-800 bg-slate-100/90 text-slate-900 font-black uppercase tracking-wider ${isCompact ? 'text-[10.5px]' : 'text-xs'}`}>
                    <th className={`${isCompact ? 'py-1.5 px-2.5 w-[38%]' : 'py-2.5 px-4 w-[42%]'} border-r border-slate-300`}>TEST NAME</th>
                    <th className={`${isCompact ? 'py-1.5 px-2 w-[26%]' : 'py-2.5 px-4 w-[24%]'} border-r border-slate-300 text-center`}>RESULT</th>
                    <th className={`${isCompact ? 'py-1.5 px-2.5 w-[22%]' : 'py-2.5 px-4 w-[20%]'} border-r border-slate-300`}>NORMAL RANGE</th>
                    <th className={`${isCompact ? 'py-1.5 px-2.5 w-[14%]' : 'py-2.5 px-4 w-[14%]'}`}>UNITS</th>
                </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
                {showDefaultHeader && !hasCustomHeaders && (
                    <>
                        <tr className="bg-slate-50 border-b border-slate-300 font-black">
                            <td colSpan={4} className={`${isCompact ? 'py-1 px-2.5 text-[10px]' : 'py-2 px-4 text-[11px]'} uppercase text-slate-900 tracking-wider`}>
                                {deptUpper}
                            </td>
                        </tr>
                        {testTitleUpper !== deptUpper && (
                            <tr className="bg-white border-b border-slate-200 font-bold">
                                <td colSpan={4} className={`${isCompact ? 'py-1 px-2.5 text-[10px]' : 'py-1.5 px-4 text-[11px]'} uppercase text-slate-800 tracking-wide`}>
                                    {testTitleUpper}
                                </td>
                            </tr>
                        )}
                    </>
                )}

                {rowsSlice.map((row, idx) => {
                    if (row.type === 'group') {
                        return (
                            <tr key={`grp-${idx}`} className="bg-slate-100 border-y border-slate-300 font-black">
                                <td colSpan={4} className={`${isCompact ? 'py-1 px-2.5 text-[10px]' : 'py-2 px-4 text-[11px]'} uppercase text-slate-900 tracking-wider bg-slate-100/90 font-black`}>
                                    {row.title}
                                </td>
                            </tr>
                        );
                    }

                    if (row.type === 'testHeader') {
                        return (
                            <tr key={`th-${idx}`} className="bg-teal-50/70 border-b border-slate-300 font-black">
                                <td colSpan={4} className={`${isCompact ? 'py-1 px-2.5 text-[10px]' : 'py-1.5 px-4 text-[11px]'} uppercase text-teal-900 tracking-wide font-extrabold`}>
                                    ▶ {row.title}
                                </td>
                            </tr>
                        );
                    }

                    if (row.type === 'subheading') {
                        return (
                            <tr key={`sub-${idx}`} className="bg-slate-50/80 border-y border-slate-200 font-black">
                                <td colSpan={4} className={`${isCompact ? 'py-0.5 px-2.5 text-[9.5px]' : 'py-1.5 px-4 text-[10.5px]'} uppercase text-slate-800 tracking-wider`}>
                                    {row.data?.name}
                                </td>
                            </tr>
                        );
                    }

                    const p = row.data!;
                    const isIndented = hasInsertedDiffCount && [
                        'neutrophils', 'lymphocytes', 'eosinophils', 'monocytes', 'basophils'
                    ].some(k => p.name.toLowerCase().includes(k));

                    const itemKey = p.itemId ? `${p.itemId}_${p.name}` : p.name;
                    const currentVal = values[itemKey] !== undefined
                        ? values[itemKey]
                        : (values[p.name] !== undefined ? values[p.name] : (p.value !== undefined ? String(p.value) : ''));

                    const status = values[`${itemKey}_status`] || values[`${p.name}_status`] || p.status || 'NORMAL';
                    const isHigh = status === 'HIGH';
                    const isLow = status === 'LOW';
                    const isAbnormal = isHigh || isLow;

                    return (
                        <tr key={`param-${idx}`} className="hover:bg-teal-50/30 transition-colors">
                            <td className={`${isCompact ? 'py-1 px-2.5 text-[11px]' : 'py-2 px-4'} border-r border-slate-200 font-semibold text-slate-800 ${isIndented ? (isCompact ? 'pl-5' : 'pl-7') : ''}`}>
                                {p.name}
                            </td>

                            <td className={`${isCompact ? 'py-0.5 px-2' : 'py-1.5 px-3'} border-r border-slate-200 text-center`}>
                                {isEntryMode ? (
                                    <div className="flex items-center justify-center gap-1">
                                        <input
                                            type="text"
                                            value={currentVal}
                                            onChange={(e) => onValueChange && onValueChange(p.name, e.target.value, p.itemId)}
                                            placeholder="0"
                                            className={`w-20 text-center py-0.5 px-1.5 border rounded text-xs font-black outline-none transition focus:ring-2 focus:ring-teal-600 shadow-2xs ${
                                                isHigh
                                                    ? 'bg-rose-50 border-rose-300 text-rose-700 font-extrabold'
                                                    : isLow
                                                    ? 'bg-amber-50 border-amber-300 text-amber-700 font-extrabold'
                                                    : 'bg-white border-slate-300 text-slate-900'
                                            }`}
                                        />
                                        {onStatusToggle && (
                                            <div className="inline-flex rounded border border-slate-200 overflow-hidden text-[9px] font-bold">
                                                <button
                                                    type="button"
                                                    tabIndex={-1}
                                                    onClick={() => onStatusToggle(p.name, 'NORMAL', p.itemId)}
                                                    className={`px-1.5 py-0.5 transition cursor-pointer ${status === 'NORMAL' ? 'bg-emerald-600 text-white font-black' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
                                                    title="Normal"
                                                >
                                                    N
                                                </button>
                                                <button
                                                    type="button"
                                                    tabIndex={-1}
                                                    onClick={() => onStatusToggle(p.name, 'HIGH', p.itemId)}
                                                    className={`px-1.5 py-0.5 transition cursor-pointer ${isHigh ? 'bg-rose-600 text-white font-black' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
                                                    title="High"
                                                >
                                                    H
                                                </button>
                                                <button
                                                    type="button"
                                                    tabIndex={-1}
                                                    onClick={() => onStatusToggle(p.name, 'LOW', p.itemId)}
                                                    className={`px-1.5 py-0.5 transition cursor-pointer ${isLow ? 'bg-amber-600 text-white font-black' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
                                                    title="Low"
                                                >
                                                    L
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <span className={`font-black text-xs ${
                                        isHigh
                                            ? 'text-rose-600 font-extrabold'
                                            : isLow
                                            ? 'text-amber-600 font-extrabold'
                                            : 'text-slate-900'
                                    }`}>
                                        {currentVal || '—'}
                                        {isAbnormal && (
                                            <span className="ml-1 text-[9px] font-bold">
                                                ({isHigh ? '▲' : '▼'})
                                            </span>
                                        )}
                                    </span>
                                )}
                            </td>

                            <td className={`${isCompact ? 'py-1 px-2.5 text-[10.5px]' : 'py-2 px-4 text-[11px]'} border-r border-slate-200 text-slate-600 font-mono`}>
                                {p.range || '—'}
                            </td>

                            <td className={`${isCompact ? 'py-1 px-2.5 text-[10.5px]' : 'py-2 px-4 text-[11px]'} text-slate-600 font-mono`}>
                                {p.unit || '—'}
                            </td>
                        </tr>
                    );
                })}
            </tbody>
        </table>
    );

    const shouldUseTwoColumns = isCompact && renderedRows.length > 8;
    const splitIndex = (() => {
        if (!shouldUseTwoColumns) return renderedRows.length;
        const mid = Math.ceil(renderedRows.length / 2);
        // Prefer splitting right before a group or testHeader near the midpoint
        for (let offset = 0; offset <= 4; offset++) {
            if (mid + offset < renderedRows.length && (renderedRows[mid + offset].type === 'group' || renderedRows[mid + offset].type === 'testHeader')) {
                return mid + offset;
            }
            if (mid - offset > 2 && (renderedRows[mid - offset].type === 'group' || renderedRows[mid - offset].type === 'testHeader')) {
                return mid - offset;
            }
        }
        return mid;
    })();

    return (
        <div className="w-full bg-white text-slate-900 shadow-sm border border-slate-300 font-sans text-xs select-text">
            {/* ── Top Header Actions (Print / Metadata bar - shown only in Full Print/View Mode) ── */}
            {!isCompact && (
                <div className="px-5 py-2.5 bg-slate-100 border-b border-slate-300 flex flex-wrap items-center justify-between gap-2 print:hidden">
                    <div className="flex items-center gap-2">
                        <span className="font-extrabold text-[11px] text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                            <Activity size={13} className="text-teal-700" />
                            Clinical Laboratory Investigation Report
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-teal-50 text-teal-800 border border-teal-200">
                            {deptUpper}
                        </span>
                        {specimen && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                Specimen: {specimen}
                            </span>
                        )}
                        {status && (
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase ${
                                status.toUpperCase() === 'COMPLETED'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}>
                                Status: {status}
                            </span>
                        )}
                    </div>

                    {onPrint && (
                        <button
                            type="button"
                            onClick={onPrint}
                            className="px-3 py-1 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded text-xs font-bold shadow-2xs flex items-center gap-1.5 transition cursor-pointer"
                            title="Print Report (A4 Paper Format)"
                        >
                            <Printer size={13} />
                            <span>Print Report</span>
                        </button>
                    )}
                </div>
            )}

            {/* ── Patient & Report Details ── */}
            {isCompact ? (
                <div className="px-3.5 py-1.5 border-b border-slate-300 bg-slate-50 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11px]">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        <div className="flex items-center gap-1.5">
                            <span className="font-bold text-slate-500 uppercase">Patient:</span>
                            <span className="font-black text-slate-900 uppercase">{patientName}</span>
                            {uhid && uhid !== '—' && (
                                <span className="px-1.5 py-0.2 bg-teal-50 text-teal-800 border border-teal-200 rounded font-mono font-bold text-[10px]">
                                    {uhid}
                                </span>
                            )}
                        </div>
                        {ageSexStr && ageSexStr !== '—' && (
                            <div>
                                <span className="font-bold text-slate-500 uppercase mr-1">Age/Sex:</span>
                                <span className="font-bold text-slate-800">{ageSexStr}</span>
                            </div>
                        )}
                        <div>
                            <span className="font-bold text-slate-500 uppercase mr-1">Ref. Dr.:</span>
                            <span className="font-bold text-slate-800 uppercase">{refDoctor}</span>
                        </div>
                    </div>
                    <div className="flex items-center gap-3 ml-auto">
                        <div>
                            <span className="font-bold text-slate-500 uppercase mr-1">Date:</span>
                            <span className="font-bold text-slate-800">{formattedReportDate}</span>
                        </div>
                        {onClose && (
                            <button
                                type="button"
                                onClick={onClose}
                                className="w-6 h-6 rounded bg-slate-200 hover:bg-rose-600 text-slate-700 hover:text-white transition flex items-center justify-center cursor-pointer"
                                title="Close (Esc)"
                            >
                                <X size={14} />
                            </button>
                        )}
                    </div>
                </div>
            ) : (
                <div className="p-5 border-b border-slate-300 bg-white">
                    <div className="grid grid-cols-2 gap-y-1.5 text-xs">
                        {/* Row 1 */}
                        <div className="flex items-baseline">
                            <span className="w-28 font-bold text-slate-800">UHID.No.</span>
                            <span className="font-bold text-slate-900 font-mono">: {uhid}</span>
                        </div>
                        <div className="flex items-baseline justify-end">
                            <span className="font-bold text-slate-800 mr-2">OP Report No.</span>
                            <span className="font-bold text-slate-900 font-mono">: {reportNo}</span>
                        </div>

                        {/* Row 2 */}
                        <div className="flex items-baseline">
                            <span className="w-28 font-bold text-slate-800">Patient Name</span>
                            <span className="font-black text-slate-900 uppercase tracking-tight">: {patientName}</span>
                        </div>
                        <div className="flex items-baseline justify-end">
                            <span className="font-bold text-slate-800 mr-2">Date</span>
                            <span className="font-bold text-slate-900">: {formattedReportDate}</span>
                        </div>

                        {/* Row 3 */}
                        <div className="flex items-baseline">
                            <span className="w-28 font-bold text-slate-800">Age/Sex</span>
                            <span className="font-bold text-slate-900">: {ageSexStr}</span>
                        </div>
                        <div className="flex items-baseline justify-end">
                            <span className="font-bold text-slate-800 mr-2">Department</span>
                            <span className="font-bold text-slate-900 uppercase">: {deptUpper}</span>
                        </div>

                        {/* Row 4 */}
                        <div className="flex items-baseline">
                            <span className="w-28 font-bold text-slate-800">Ref. By.Dr.</span>
                            <span className="font-bold text-slate-900 uppercase">: {refDoctor}</span>
                        </div>
                        <div className="flex items-baseline justify-end">
                            <span className="font-bold text-slate-800 mr-2">Specimen</span>
                            <span className="font-bold text-slate-900 uppercase">: {specimen}</span>
                        </div>
                    </div>
                </div>
            )}

            {/* ── 4-Column Report Table (2-Column Side-by-Side in Entry Mode when > 8 rows) ── */}
            {shouldUseTwoColumns ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-300 border-b border-slate-300 items-start">
                    <div className="overflow-x-auto">
                        {renderRowsTable(renderedRows.slice(0, splitIndex), true)}
                    </div>
                    <div className="overflow-x-auto">
                        {renderRowsTable(renderedRows.slice(splitIndex), false)}
                    </div>
                </div>
            ) : (
                <div className="overflow-x-auto border-b border-slate-300">
                    {renderRowsTable(renderedRows, true)}
                </div>
            )}

            {/* ── Impression & Findings Section ── */}
            {(impression || findings || isEntryMode) && (
                <div className={`${isEntryMode ? 'px-3.5 py-2 bg-slate-50 border-b border-slate-200' : 'p-4 bg-slate-50 border-b border-slate-300 space-y-3'}`}>
                    {isEntryMode ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                                <div className="flex items-center justify-between mb-1">
                                    <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                                        Clinical Impression / Summary
                                    </label>
                                    {onAutoGenerateSummary && (
                                        <button
                                            type="button"
                                            onClick={onAutoGenerateSummary}
                                            className="px-2 py-0.5 bg-teal-700 hover:bg-teal-800 text-white text-[9px] font-bold flex items-center gap-1 transition shadow-2xs rounded cursor-pointer"
                                        >
                                            <Sparkles size={10} /> Auto-Generate
                                        </button>
                                    )}
                                </div>
                                <input
                                    type="text"
                                    value={impression}
                                    onChange={(e) => onImpressionChange && onImpressionChange(e.target.value)}
                                    placeholder="Enter clinical impression or summary..."
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs outline-none focus:ring-1 focus:ring-teal-600 font-medium"
                                />
                            </div>
                            <div>
                                <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block mb-1">
                                    Technician Remarks / Findings
                                </label>
                                <input
                                    type="text"
                                    value={findings}
                                    onChange={(e) => onFindingsChange && onFindingsChange(e.target.value)}
                                    placeholder="Enter technician remarks or findings..."
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs outline-none focus:ring-1 focus:ring-teal-600 font-medium"
                                />
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-2">
                         
                            {findings && (
                                <div className="p-2.5 bg-slate-100 border border-slate-200 rounded text-xs">
                                    <span className="font-bold text-slate-800 block mb-0.5">Technician Remarks:</span>
                                    <span className="text-slate-700">{findings}</span>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* ── Report Footer: Page No & Signatures (Hidden in Compact/Entry Mode to fit 1 screen) ── */}
            {!isCompact && (
                <div className="p-5 flex flex-col justify-between space-y-8 bg-white">
                    <div className="text-center font-bold text-xs text-slate-800">
                        Page No. 1
                    </div>

                    <div className="flex justify-between items-end pt-4 px-4 text-xs font-bold text-slate-800 border-t border-slate-200">
                        <div className="text-center">
                            <div className="w-36 border-t border-slate-400 mb-1 pt-1">Lab Technician</div>
                        </div>
                        <div className="text-center text-[10px] text-slate-400 font-normal italic">
                            *** End of Report ***
                        </div>
                        <div className="text-center">
                            <div className="w-44 border-t border-slate-400 mb-1 pt-1">Lab Incharge / Pathologist</div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// HTML Print Template generator (100% Matching media_1795760101929_27bc533a.jpg)
// ─────────────────────────────────────────────────────────────────────────────
export interface GenerateLabReportPrintHtmlOptions {
    patient?: any;
    item?: any;
    parsedResult?: any;
    uhid?: string;
    patientName?: string;
    age?: string | number;
    gender?: string;
    refDoctor?: string;
    reportNo?: string;
    reportDate?: string;
    department?: string;
    testTitle?: string;
    specimen?: string;
    parameters?: LabParameterItem[];
    impression?: string;
    findings?: string;
    paperSize?: 'AUTO' | 'A4' | 'A5';
    autoPrint?: boolean;
    hideToolbar?: boolean;
}

/**
 * Prints an HTML document using a hidden iframe inside the current window,
 * avoiding opening a new Electron BrowserWindow or browser popup.
 */
export function printHtmlInCurrentWindow(html: string): void {
    if (typeof document === 'undefined') return;
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    document.body.appendChild(iframe);

    const win = iframe.contentWindow;
    const doc = win?.document || iframe.contentDocument;
    if (!doc || !win) {
        iframe.remove();
        return;
    }

    const cleanup = () => {
        setTimeout(() => {
            try { iframe.remove(); } catch {}
        }, 500);
    };

    win.addEventListener('afterprint', cleanup, { once: true });

    doc.open();
    doc.write(html);
    doc.close();

    setTimeout(() => {
        try {
            win.focus();
            win.print();
        } catch {
            cleanup();
        }
    }, 250);
}

export function generateLabReportPrintHtml(options: GenerateLabReportPrintHtmlOptions) {
    const item = options.item || {};
    const patient = options.patient || {};
    const testTitle = options.testTitle || (item.bodyPart !== 'N/A' && item.bodyPart ? item.bodyPart : (item.scanType || 'INVESTIGATION'));
    const deptUpper = (options.department || item.scanType || 'LABORATORY').toUpperCase();
    const patientName = options.patientName || `${patient?.firstName || ''} ${patient?.lastName || ''}`.trim() || item.patientName || 'Patient';

    const isUuid = (v: unknown) => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v.trim());
    const uhidCandidates = [
        patient?.uhid,
        item?.uhid,
        item?.patient?.patientId,
        patient?.patientId,
        options.uhid,
        item?.patientId,
    ].filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
    const uhid = uhidCandidates.find(v => !isUuid(v)) || uhidCandidates[0] || '—';

    const isIpPatient = Boolean(item?.admissionId || item?.patientType === 'IP' || patient?.admissionId);
    const visitTypeLabel = isIpPatient ? 'IP' : 'OP';

    const age = options.age !== undefined && options.age !== '' ? options.age : (patient?.age || item.patientAge || '');
    const gender = options.gender || patient?.gender || item.patientGender || '';
    const ageSexStr = `${age ? `${age} Y` : ''} ${gender ? `${gender}` : ''}`.trim() || '—';
    const refDoctor = options.refDoctor || item.doctorName || (patient?.primaryDoctor?.name) || 'Attending Physician';
    const reportNo = options.reportNo || (item.id ? item.id.slice(0, 6).toUpperCase() : '1547');
    const dateStr = options.reportDate || (item.updatedAt
        ? new Date(item.updatedAt).toLocaleDateString('en-GB').replace(/\//g, '-')
        : new Date().toLocaleDateString('en-GB').replace(/\//g, '-'));
    const impression = options.impression || options.parsedResult?.impression || options.parsedResult?.summary || '';
    const findings = options.findings || options.parsedResult?.findings || options.parsedResult?.notes || '';
    const parameters = options.parameters || [];

    // Check if parameters have custom group or test headers
    const hasCustomHeaders = parameters.some(p => p.groupHeader || p.testHeader);

    // Group rows and auto-insert subheadings
    const renderedRows: {
        type: 'group' | 'testHeader' | 'subheading' | 'param';
        data?: LabParameterItem;
        title?: string;
    }[] = [];

    let lastGroupHeader: string | null = null;
    let lastTestHeader: string | null = null;
    let hasInsertedDiffCount = false;

    parameters.forEach((param) => {
        const pNameUpper = (param.name || '').trim().toUpperCase();

        if (param.groupHeader && param.groupHeader.toUpperCase() !== lastGroupHeader) {
            lastGroupHeader = param.groupHeader.toUpperCase();
            lastTestHeader = null;
            renderedRows.push({ type: 'group', title: lastGroupHeader });
        }

        if (param.testHeader && param.testHeader.toUpperCase() !== lastTestHeader) {
            lastTestHeader = param.testHeader.toUpperCase();
            renderedRows.push({ type: 'testHeader', title: lastTestHeader });
            hasInsertedDiffCount = false;
        }

        if (isSubHeaderRow(param.name)) {
            renderedRows.push({ type: 'subheading', data: param });
            if (pNameUpper === 'DIFFERENTIAL COUNT') hasInsertedDiffCount = true;
            return;
        }

        const currentTitle = (param.testHeader || testTitle).toUpperCase();
        if (!hasInsertedDiffCount && ['NEUTROPHILS', 'DIFFERENTIAL NEUTROPHILS'].includes(pNameUpper) && currentTitle.includes('BLOOD COUNT')) {
            renderedRows.push({
                type: 'subheading',
                data: { name: 'DIFFERENTIAL COUNT', range: '', unit: '' }
            });
            hasInsertedDiffCount = true;
        }

        renderedRows.push({ type: 'param', data: param });
    });

    const paramRowCount = renderedRows.filter(r => r.type === 'param').length;
    const isSmallA5 = options.paperSize === 'A5'
        || (options.paperSize !== 'A4' && paramRowCount <= 5 && !impression && !findings);

    const formatResultCellHtml = (p: LabParameterItem) => {
        const valText = p.value !== undefined && p.value !== '' ? String(p.value) : '—';
        const pStatus = String(p.status || 'NORMAL').toUpperCase();
        const isHigh = pStatus === 'HIGH' || pStatus === 'CRITICAL';
        const isLow = pStatus === 'LOW';
        const arrowHtml = isHigh
            ? ' <span class="flag-arrow flag-high">(▲)</span>'
            : isLow
            ? ' <span class="flag-arrow flag-low">(▼)</span>'
            : '';
        const resClass = isHigh ? 'res-col res-high' : isLow ? 'res-col res-low' : 'res-col';
        return `<td class="${resClass}">${valText}${arrowHtml}</td>`;
    };

    const rowsHtmlA4 = renderedRows.map(row => {
        if (row.type === 'group') {
            return `<tr class="header-banner"><td colspan="4">${row.title}</td></tr>`;
        }
        if (row.type === 'testHeader') {
            return `<tr class="sub-banner"><td colspan="4"><u>${row.title}</u></td></tr>`;
        }
        if (row.type === 'subheading') {
            return `<tr class="sub-banner"><td colspan="4">${row.data?.name}</td></tr>`;
        }
        const p = row.data!;
        const isIndented = ['neutrophils', 'lymphocytes', 'eosinophils', 'monocytes', 'basophils'].some(k => p.name.toLowerCase().includes(k));
        return `
        <tr>
            <td class="${isIndented ? 'indented' : ''}">${p.name}</td>
            ${formatResultCellHtml(p)}
            <td class="range-col">${p.range || ''}</td>
            <td class="unit-col">${p.unit || ''}</td>
        </tr>`;
    }).join('');

    const rowsHtmlA5 = renderedRows.map(row => {
        if (row.type === 'group') {
            return `<tr class="header-banner"><td colspan="4">${row.title}</td></tr>`;
        }
        if (row.type === 'testHeader') {
            return `<tr class="sub-banner"><td colspan="4">${row.title}</td></tr>`;
        }
        if (row.type === 'subheading') {
            return `<tr class="sub-banner"><td colspan="4">${row.data?.name}</td></tr>`;
        }
        const p = row.data!;
        const isIndented = ['neutrophils', 'lymphocytes', 'eosinophils', 'monocytes', 'basophils'].some(k => p.name.toLowerCase().includes(k));
        return `
        <tr>
            <td class="${isIndented ? 'indented' : ''}">${p.name}</td>
            ${formatResultCellHtml(p)}
            <td class="unit-col">${p.unit || ''}</td>
            <td class="range-col">${p.range || ''}</td>
        </tr>`;
    }).join('');

    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8" />
    <title>Diagnostic Lab Report - ${patientName}</title>
    <style>
        @page {
            size: A4 portrait;
            margin: 0;
        }
        * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
        }
        body {
            font-family: Arial, "Helvetica Neue", Helvetica, sans-serif;
            color: #000;
            background: #e2e8f0;
            margin: 0;
            padding: 0;
            font-size: 9.5pt;
            line-height: 1.3;
        }
        .no-print-bar {
            background: #0f172a;
            color: #fff;
            padding: 8px 16px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            font-size: 12px;
        }
        .no-print-bar button {
            padding: 5px 12px;
            border-radius: 4px;
            border: 1px solid #475569;
            background: #1e293b;
            color: #fff;
            font-weight: 700;
            cursor: pointer;
            margin-left: 6px;
        }
        .no-print-bar button.active {
            background: #0f766e;
            border-color: #14b8a6;
        }
        .no-print-bar button.print-btn {
            background: #0d9488;
            border-color: #14b8a6;
        }

        /* A5 Small Test Sheet (210mm x 148mm top half for V.G.R Pre-Printed A5) */
        .sheet-a5 {
            position: relative;
            width: 210mm;
            height: 148mm;
            margin: 10px auto;
            background: #fff;
            padding: 39mm 12mm 16mm 12mm;
            box-shadow: 0 2px 10px rgba(0,0,0,0.15);
            overflow: hidden;
            display: flex;
            flex-direction: column;
        }
        /* A4 Large Test Sheet (210mm x 297mm for V.G.R Pre-Printed A4) */
        .sheet-a4 {
            position: relative;
            width: 210mm;
            min-height: 297mm;
            margin: 10px auto;
            background: #fff;
            padding: 45mm 14mm 24mm 14mm;
            box-shadow: 0 2px 10px rgba(0,0,0,0.15);
            display: flex;
            flex-direction: column;
        }
        .content-grow {
            flex: 1;
        }

        .patient-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 3mm;
            font-size: 9.5pt;
        }
        .patient-table td {
            padding: 1.5px 4px;
            vertical-align: top;
        }
        .lbl {
            font-weight: 600;
            color: #000;
            width: 24mm;
            display: inline-block;
        }
        .val {
            font-weight: 700;
            color: #000;
        }
        .lab-table {
            width: 100%;
            border-collapse: collapse;
            border: 1px solid #000;
        }
        .lab-table th {
            border-top: 1px solid #000;
            border-bottom: 1px solid #000;
            padding: 3.5px 6px;
            font-weight: 700;
            text-align: left;
            font-size: 9pt;
            background-color: transparent;
        }
        .lab-table td {
            border-bottom: 1px solid #e2e8f0;
            padding: 2.5px 6px;
            font-size: 9pt;
        }
        .lab-table tr.header-banner td {
            font-weight: 700;
            font-size: 9.5pt;
            border-top: 1px solid #000;
            border-bottom: 1px solid #000;
            padding: 3.5px 6px;
        }
        .lab-table tr.sub-banner td {
            font-weight: 700;
            font-size: 8.5pt;
            border-top: 1px solid #666;
            border-bottom: 1px solid #666;
            padding: 2.5px 6px;
        }
        .indented {
            padding-left: 14px !important;
        }
        .res-col {
            font-weight: 800;
            text-align: center;
        }
        .res-high {
            font-weight: 900;
            color: #be123c;
        }
        .res-low {
            font-weight: 900;
            color: #b45309;
        }
        .flag-arrow {
            font-weight: 900;
            font-size: 8.5pt;
            margin-left: 2px;
        }
        .range-col, .unit-col {
            color: #111;
        }
        .end-report {
            text-align: center;
            font-weight: 700;
            font-size: 9pt;
            margin-top: 4mm;
        }
        .remarks-box {
            margin-top: 3mm;
            padding: 4px 6px;
            border: 1px solid #999;
            font-size: 8.5pt;
        }
        .footer-bar {
            margin-top: auto;
            padding-top: 4mm;
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            font-size: 9pt;
            font-weight: 700;
        }

        @media print {
            body { background: transparent; margin: 0; padding: 0; }
            .no-print-bar { display: none !important; }
            .sheet-a5, .sheet-a4 {
                margin: 0;
                box-shadow: none;
                background: transparent;
            }
        }
    </style>
</head>
<body>
    ${!options.hideToolbar ? `
    <div class="no-print-bar">
        <span>V.G.R Diagnostics Pre-Printed Lab Report (${isSmallA5 ? 'A5 Small Test' : 'A4 Large Test'})</span>
        <div>
            <button type="button" id="btnA5" class="${isSmallA5 ? 'active' : ''}" onclick="setMode('a5')">A5 Small Test</button>
            <button type="button" id="btnA4" class="${!isSmallA5 ? 'active' : ''}" onclick="setMode('a4')">A4 Large Test</button>
            <button type="button" class="print-btn" onclick="window.print()">Print Report</button>
        </div>
    </div>
    ` : ''}

    <div id="reportSheet" class="${isSmallA5 ? 'sheet-a5' : 'sheet-a4'}">
        <div class="content-grow">
            <!-- A5 Header Meta -->
            <table id="metaA5" class="patient-table" style="${isSmallA5 ? '' : 'display:none;'}">
                <tr>
                    <td style="width: 62%;"><span class="lbl">Report No.</span> <span class="val">${reportNo}</span></td>
                    <td style="width: 38%;"><span class="lbl" style="width: 22mm;">Date</span> <span class="val">${dateStr}</span></td>
                </tr>
                <tr>
                    <td><span class="lbl">Patient Name</span> <span class="val">${patientName.toUpperCase()}</span></td>
                    <td><span class="lbl" style="width: 22mm;">UHID.No.</span> <span class="val">${uhid}</span></td>
                </tr>
                <tr>
                    <td><span class="lbl">Age/Sex</span> <span style="font-weight:600;">${ageSexStr}</span></td>
                    <td><span class="lbl" style="width: 22mm;">Type</span> <span style="font-weight:600;">${visitTypeLabel}</span></td>
                </tr>
                <tr>
                    <td><span class="lbl">Ref. By.</span> <span style="font-weight:600;">${refDoctor}</span></td>
                    <td><span class="lbl" style="width: 22mm;">Page No.</span> <span style="font-weight:600;">1</span></td>
                </tr>
            </table>

            <!-- A4 Header Meta -->
            <table id="metaA4" class="patient-table" style="${!isSmallA5 ? '' : 'display:none;'}">
                <tr>
                    <td style="width: 62%;"><span class="lbl">UHID.No.</span> <span class="val">${uhid}</span></td>
                    <td style="width: 38%; text-align: right;"><span class="lbl" style="width: 28mm; text-align: left;">${visitTypeLabel} Report No.</span> <span class="val">${reportNo}</span></td>
                </tr>
                <tr>
                    <td><span class="lbl">Patient Name</span> <span class="val">${patientName.toUpperCase()}</span></td>
                    <td style="text-align: right;"><span class="lbl" style="width: 28mm; text-align: left;">Date</span> <span class="val">${dateStr}</span></td>
                </tr>
                <tr>
                    <td><span class="lbl">Age/Sex</span> <span style="font-weight:600;">${ageSexStr}</span></td>
                    <td></td>
                </tr>
                <tr>
                    <td><span class="lbl">Ref. By.Dr.</span> <span style="font-weight:600;">${refDoctor}</span></td>
                    <td></td>
                </tr>
            </table>

            <!-- A5 4-Column Table (TEST NAME | RESULT | UNITS | NORMAL RANGE) -->
            <table id="tableA5" class="lab-table" style="${isSmallA5 ? '' : 'display:none;'}">
                <thead>
                    <tr>
                        <th style="width: 44%;">TEST NAME</th>
                        <th style="width: 18%; text-align: center;">RESULT</th>
                        <th style="width: 14%;">UNITS</th>
                        <th style="width: 24%;">NORMAL RANGE</th>
                    </tr>
                </thead>
                <tbody>
                    ${!hasCustomHeaders ? `
                    <tr class="header-banner"><td colspan="4">${deptUpper}</td></tr>
                    ${testTitle.toUpperCase() !== deptUpper ? `<tr class="sub-banner"><td colspan="4">${testTitle.toUpperCase()}</td></tr>` : ''}
                    ` : ''}
                    ${rowsHtmlA5}
                </tbody>
            </table>

            <!-- A4 4-Column Table (TEST NAME | RESULT | NORMAL RANGE | UNITS) -->
            <table id="tableA4" class="lab-table" style="${!isSmallA5 ? '' : 'display:none;'}">
                <thead>
                    <tr>
                        <th style="width: 44%;">TEST NAME</th>
                        <th style="width: 18%; text-align: center;">RESULT</th>
                        <th style="width: 24%;">NORMAL RANGE</th>
                        <th style="width: 14%;">UNITS</th>
                    </tr>
                </thead>
                <tbody>
                    ${!hasCustomHeaders ? `
                    <tr class="header-banner"><td colspan="4">${deptUpper}</td></tr>
                    ${testTitle.toUpperCase() !== deptUpper ? `<tr class="sub-banner"><td colspan="4">${testTitle.toUpperCase()}</td></tr>` : ''}
                    ` : ''}
                    ${rowsHtmlA4}
                </tbody>
            </table>

            ${impression || findings ? `
            <div class="remarks-box">
                ${impression ? `<div><strong>IMPRESSION:</strong> ${impression}</div>` : ''}
                ${findings ? `<div style="margin-top: 3px;"><strong>REMARKS:</strong> ${findings}</div>` : ''}
            </div>` : ''}

            <div class="end-report">*** End of Report ***</div>
        </div>

        <div class="footer-bar">
            <div>Lab Technician</div>
            <div id="a4PageNo" style="${!isSmallA5 ? '' : 'display:none;'}">Page No. &nbsp;&nbsp;&nbsp; 1</div>
            <div>Lab Incharge</div>
        </div>
    </div>

    <script>
        function setMode(mode) {
            var sheet = document.getElementById('reportSheet');
            var isA5 = mode === 'a5';
            sheet.className = isA5 ? 'sheet-a5' : 'sheet-a4';
            document.getElementById('metaA5').style.display = isA5 ? '' : 'none';
            document.getElementById('metaA4').style.display = isA5 ? 'none' : '';
            document.getElementById('tableA5').style.display = isA5 ? '' : 'none';
            document.getElementById('tableA4').style.display = isA5 ? 'none' : '';
            document.getElementById('a4PageNo').style.display = isA5 ? 'none' : '';
            document.getElementById('btnA5').className = isA5 ? 'active' : '';
            document.getElementById('btnA4').className = isA5 ? '' : 'active';
        }
        ${options.autoPrint !== false ? 'window.onload = function() { window.print(); };' : ''}
    </script>
</body>
</html>
    `;
}
