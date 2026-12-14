'use client';

import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Eye, FileText, Image as ImageIcon, Printer, Sparkles, X, CheckCircle2, AlertCircle, LayoutList } from 'lucide-react';
import { toast } from 'sonner';
import LabReportSheet, { generateLabReportPrintHtml, printHtmlInCurrentWindow, LabParameterItem } from '@/app/components/diagnostics/LabReportSheet';

interface DiagnosticResultsSummaryProps {
    diagnosticOrders: any[];
    patient: any;
    doctorName?: string;
    onViewImage?: (url: string) => void;
    onOrderMore?: () => void;
}

export default function DiagnosticResultsSummary({
    diagnosticOrders,
    patient,
    doctorName,
    onViewImage,
    onOrderMore
}: DiagnosticResultsSummaryProps) {
    const [selectedCompletedTest, setSelectedCompletedTest] = useState<any | null>(null);
    const [localExpandedImage, setLocalExpandedImage] = useState<string | null>(null);
    const [viewMode, setViewMode] = useState<'combined' | 'list'>('combined');

    const handleSetExpandedImage = onViewImage || setLocalExpandedImage;

    const parseDiagnosticResult = (raw: any): any => {
        if (!raw) return null;
        if (typeof raw === 'object') return raw;
        if (typeof raw === 'string') {
            const trimmed = raw.trim();
            if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
                try {
                    return JSON.parse(trimmed);
                } catch {
                    return { text: raw };
                }
            }
            return { text: raw };
        }
        return null;
    };

    const handlePrintDiagnosticReport = (item: any) => {
        const parsed = parseDiagnosticResult(item.result);
        const printWin = window.open('', '_blank', 'width=850,height=900');
        if (!printWin) {
            toast.error('Please allow popups to print report');
            return;
        }
        const testName = item.bodyPart && item.bodyPart !== 'N/A' ? item.bodyPart : item.scanType;
        const patientName = `${patient?.firstName || ''} ${patient?.lastName || ''}`.trim() || 'Patient';
        const age = patient?.age || '';
        const gender = patient?.gender || '';
        const uhid = patient?.patientId || '';
        const dateStr = item.updatedAt ? new Date(item.updatedAt).toLocaleDateString('en-GB') : new Date().toLocaleDateString('en-GB');

        const paramsList: LabParameterItem[] = parsed?.parameters || (parsed ? Object.entries(parsed)
            .filter(([k, v]) => !['findings', 'impression', 'summary', 'attachmentUrl', 'completedDate', 'scanType', 'testName', 'patientName', 'bodyPart', 'text'].includes(k) && typeof v !== 'object')
            .map(([k, v]) => ({ name: k, value: String(v), unit: '', range: 'Normal Limits', status: 'NORMAL' })) : []);

        const html = generateLabReportPrintHtml({
            uhid: uhid || '—',
            patientName,
            age,
            gender,
            refDoctor: patient?.doctorName || 'Attending Doctor',
            reportNo: item.id ? String(item.id).slice(-4) : '1547',
            reportDate: dateStr,
            department: item.scanType || 'Laboratory',
            testTitle: testName,
            specimen: 'BLOOD',
            parameters: paramsList,
            impression: parsed?.impression || parsed?.summary || '',
            findings: parsed?.findings || parsed?.notes || parsed?.text || (typeof item.result === 'string' && !parsed?.parameters ? item.result : '')
        });

        printWin.document.write(html);
        printWin.document.close();
    };

    const allItems = useMemo(() => (diagnosticOrders || []).flatMap((order: any) =>
        (order.items || []).map((item: any) => ({
            ...item,
            orderDate: order.orderDate || order.createdAt
        }))
    ), [diagnosticOrders]);

    const completedItems = useMemo(() =>
        allItems.filter((item: any) => item.status !== 'CANCELLED' && (item.status === 'COMPLETED' || Boolean(item.result))),
        [allItems]
    );

    const pendingItems = useMemo(() =>
        allItems.filter((item: any) => item.status !== 'CANCELLED' && item.status !== 'COMPLETED' && !item.result),
        [allItems]
    );

    const combinedReport = useMemo(() => {
        const categoryOrder = [
            'HAEMATOLOGY', 'HEMATOLOGY', 'BIOCHEMISTRY', 'ENZYMES ASSAY', 'ELECTROLYTES',
            'URINE ANALYSIS', 'ROUTINE PACKAGES', 'IMMUNO - SEROLOGY',
            'COAGULATION ASSAY', 'ENDOCRINOLOGY', 'RADIOLOGY', 'IMAGING'
        ];

        const sorted = [...completedItems].sort((a, b) => {
            const catA = String(a.scanType || '').toUpperCase();
            const catB = String(b.scanType || '').toUpperCase();
            const idxA = categoryOrder.findIndex(c => catA.includes(c));
            const idxB = categoryOrder.findIndex(c => catB.includes(c));
            const sortA = idxA >= 0 ? idxA : 999;
            const sortB = idxB >= 0 ? idxB : 999;
            if (sortA !== sortB) return sortA - sortB;
            return catA.localeCompare(catB);
        });

        const params: LabParameterItem[] = [];
        const impressions: string[] = [];
        const findingsList: string[] = [];
        const attachments: { title: string; url: string }[] = [];
        let lastDept = '';

        sorted.forEach((item: any) => {
            const dept = String(item.scanType || 'LABORATORY').toUpperCase();
            const testTitle = (item.bodyPart && item.bodyPart !== 'N/A' && item.bodyPart !== 'General' ? item.bodyPart : item.scanType || 'INVESTIGATION').toUpperCase();
            const parsed = parseDiagnosticResult(item.result);

            const itemParams: LabParameterItem[] = Array.isArray(parsed?.parameters) && parsed.parameters.length > 0
                ? parsed.parameters
                : (parsed
                    ? Object.entries(parsed)
                        .filter(([k, v]) => !['findings', 'impression', 'summary', 'attachmentUrl', 'completedDate', 'scanType', 'testName', 'patientName', 'bodyPart', 'text', 'parameters'].includes(k) && !k.endsWith('_unit') && !k.endsWith('_range') && !k.endsWith('_status') && !k.endsWith('_manualStatus') && typeof v !== 'object')
                        .map(([k, v]) => ({
                            name: k,
                            value: String(v),
                            unit: parsed[`${k}_unit`] || '',
                            range: parsed[`${k}_range`] || 'Normal Limits',
                            status: parsed[`${k}_status`] || 'NORMAL',
                        }))
                    : []);

            itemParams.forEach((p, pIdx) => {
                params.push({
                    ...p,
                    itemId: item.id,
                    groupHeader: (dept !== lastDept && pIdx === 0) ? dept : undefined,
                    testHeader: pIdx === 0 ? testTitle : undefined,
                });
                if (pIdx === 0 && dept !== lastDept) {
                    lastDept = dept;
                }
            });

            if (parsed?.impression || parsed?.summary) {
                impressions.push(`${testTitle}: ${parsed.impression || parsed.summary}`);
            }
            if (parsed?.findings || parsed?.notes || parsed?.text) {
                findingsList.push(`${testTitle}: ${parsed.findings || parsed.notes || parsed.text}`);
            }
            if (item.attachmentUrl) {
                attachments.push({ title: testTitle, url: item.attachmentUrl });
            }
        });

        const latestItem = sorted[0];
        return {
            parameters: params,
            impression: impressions.join('\n'),
            findings: findingsList.join('\n'),
            attachments,
            reportDate: latestItem?.updatedAt
                ? new Date(latestItem.updatedAt).toLocaleDateString('en-GB')
                : new Date().toLocaleDateString('en-GB'),
        };
    }, [completedItems]);

    const handlePrintCombinedReport = () => {
        if (combinedReport.parameters.length === 0) return;
        const patientName = `${patient?.firstName || ''} ${patient?.lastName || ''}`.trim() || 'Patient';
        const html = generateLabReportPrintHtml({
            uhid: patient?.patientId || '—',
            patientName,
            age: patient?.age || '',
            gender: patient?.gender || '',
            refDoctor: doctorName || patient?.doctorName || 'Attending Doctor',
            reportNo: completedItems[0]?.id ? String(completedItems[0].id).slice(0, 6).toUpperCase() : 'LAB',
            reportDate: combinedReport.reportDate,
            department: 'LABORATORY',
            testTitle: 'CONSOLIDATED INVESTIGATION REPORT',
            specimen: 'BLOOD',
            parameters: combinedReport.parameters,
            impression: combinedReport.impression,
            findings: combinedReport.findings,
            paperSize: 'A4',
        });
        printHtmlInCurrentWindow(html);
    };

    if (allItems.length === 0) {
        return (
            <div className="py-14 text-center bg-slate-50/60 border border-dashed border-slate-300 rounded-lg space-y-3">
                <div className="w-12 h-12 mx-auto rounded-full bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700">
                    <FileText size={22} />
                </div>
                <div className="space-y-1">
                    <h4 className="text-sm font-bold text-slate-800">No Investigation Reports Recorded Yet</h4>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                        Any laboratory or radiology investigations ordered in the Investigation tab will appear here along with their verified test results, parameters, and printable reports once processed by the lab.
                    </p>
                </div>
                {onOrderMore && (
                    <button
                        type="button"
                        onClick={onOrderMore}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                    >
                        Go to Investigation Tab
                    </button>
                )}
            </div>
        );
    }

    const patientFullName = `${patient?.firstName || ''} ${patient?.lastName || ''}`.trim() || 'Patient';
    const showCombined = viewMode === 'combined' && completedItems.length > 0 && combinedReport.parameters.length > 0;

    return (
        <div className="space-y-3 pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                        <FileText size={15} className="text-teal-700" />
                        Diagnostic & Lab Results ({allItems.length})
                    </h3>
                    <p className="text-[11px] text-slate-500">
                        Review completed lab reports, parameter intervals, and scanned imaging to advise targeted treatment.
                    </p>
                </div>

                {completedItems.length > 0 && (
                    <div className="flex items-center gap-2">
                        <div className="inline-flex rounded border border-slate-300 bg-slate-100 p-0.5 text-xs">
                            <button
                                type="button"
                                onClick={() => setViewMode('combined')}
                                className={`px-2.5 py-1 rounded font-bold transition cursor-pointer flex items-center gap-1 ${
                                    showCombined ? 'bg-teal-700 text-white shadow-2xs' : 'text-slate-700 hover:bg-white'
                                }`}
                            >
                                <FileText size={12} />
                                <span>Combined Report ({completedItems.length})</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode('list')}
                                className={`px-2.5 py-1 rounded font-bold transition cursor-pointer flex items-center gap-1 ${
                                    !showCombined ? 'bg-slate-800 text-white shadow-2xs' : 'text-slate-700 hover:bg-white'
                                }`}
                            >
                                <LayoutList size={12} />
                                <span>Individual Tests ({allItems.length})</span>
                            </button>
                        </div>

                        {showCombined && (
                            <button
                                type="button"
                                onClick={handlePrintCombinedReport}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded shadow-2xs transition cursor-pointer"
                            >
                                <Printer size={13} />
                                <span>Print Combined Report</span>
                            </button>
                        )}
                    </div>
                )}
            </div>

            {/* Pending Tests Notice if any are still in progress */}
            {showCombined && pendingItems.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded px-3 py-2 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
                    <span>
                        <strong>Pending / In-Progress ({pendingItems.length}):</strong>{' '}
                        {pendingItems.map((i: any) => i.bodyPart && i.bodyPart !== 'N/A' ? i.bodyPart : i.scanType).join(', ')}
                    </span>
                </div>
            )}

            {showCombined ? (
                <div className="border border-slate-300 rounded-lg overflow-hidden bg-white shadow-xs">
                    <LabReportSheet
                        uhid={patient?.patientId || '—'}
                        patientName={patientFullName}
                        age={patient?.age || ''}
                        gender={patient?.gender || ''}
                        refDoctor={doctorName || patient?.doctorName || 'Attending Doctor'}
                        reportNo=""
                        reportDate={combinedReport.reportDate}
                        department=""
                        testTitle="CONSOLIDATED INVESTIGATION REPORT"
                        specimen=""
                        parameters={combinedReport.parameters}
                        isEntryMode={false}
                        compactSheet={true}
                        impression={combinedReport.impression}
                        findings={combinedReport.findings}
                        onPrint={handlePrintCombinedReport}
                    />

                    {combinedReport.attachments.length > 0 && (
                        <div className="p-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-slate-700 flex items-center gap-1">
                                <ImageIcon size={13} className="text-teal-700" />
                                Attached Scans:
                            </span>
                            {combinedReport.attachments.map((att, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={() => handleSetExpandedImage(att.url)}
                                    className="px-2.5 py-1 bg-white hover:bg-teal-50 border border-slate-300 rounded text-xs font-semibold text-teal-800 cursor-pointer"
                                >
                                    {att.title}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            ) : (
            <div className="border border-slate-300 rounded bg-white overflow-hidden shadow-2xs">
                <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-b border-slate-300 font-bold text-slate-800">
                        <tr>
                            <th className="py-2.5 px-3 w-12 text-center">S.No</th>
                            <th className="py-2.5 px-3 w-56">Investigation / Test</th>
                            <th className="py-2.5 px-3">Parameters & Clinical Results</th>
                            <th className="py-2.5 px-3 w-28 text-center">Scan / Image</th>
                            <th className="py-2.5 px-3 w-28 text-center">Status</th>
                            <th className="py-2.5 px-3 w-36 text-center">Action / Report</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                        {allItems.map((item: any, idx: number) => {
                            const parsed = parseDiagnosticResult(item.result);
                            const testName = item.bodyPart !== 'N/A' && item.bodyPart ? item.bodyPart : item.scanType;
                            const isCancelled = item.status === 'CANCELLED';
                            const isCompleted = item.status === 'COMPLETED';
                            const isInProgress = item.status === 'IN_PROGRESS';

                            return (
                                <tr key={`diag-res-${item.id}`} className="hover:bg-slate-50/80 transition-colors">
                                    <td className="py-2.5 px-3 text-center text-slate-500 font-mono">
                                        {idx + 1}
                                    </td>
                                    <td className="py-2.5 px-3">
                                        <div className="font-bold text-slate-900">{testName}</div>
                                        <div className="text-[10px] text-teal-700 font-semibold uppercase tracking-wider">
                                            {item.scanType}
                                        </div>
                                    </td>
                                    <td className="py-2.5 px-3">
                                        {isCancelled ? (
                                            <span className="text-[11px] text-amber-800 italic">
                                                Cancelled during billing
                                            </span>
                                        ) : isInProgress ? (
                                            <span className="text-[11px] text-blue-700 italic">
                                                Processing in Lab / Diagnostic Dept...
                                            </span>
                                        ) : (isCompleted || item.result) ? (
                                            <span className="text-[11px] font-medium text-emerald-700">
                                                {parsed?.parameters && Array.isArray(parsed.parameters) && parsed.parameters.length > 0
                                                    ? `Report Ready (${parsed.parameters.length} parameters) — Click Open to view`
                                                    : 'Report Ready — Click Open to view'}
                                            </span>
                                        ) : (
                                            <span className="text-[11px] text-slate-400 italic">
                                                {item.notes ? `Note: ${item.notes}` : 'Test ordered, awaiting processing'}
                                            </span>
                                        )}
                                    </td>
                                    <td className="py-2.5 px-3 text-center">
                                        {item.attachmentUrl ? (
                                            <button
                                                type="button"
                                                onClick={() => handleSetExpandedImage(item.attachmentUrl)}
                                                className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 hover:text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-2 py-1 rounded cursor-pointer transition-colors"
                                                title="View Scan or Attachment"
                                            >
                                                <ImageIcon size={12} /> Scan
                                            </button>
                                        ) : (
                                            <span className="text-slate-400">—</span>
                                        )}
                                    </td>
                                    <td className="py-2.5 px-3 text-center">
                                        <span
                                            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase border ${
                                                isCompleted
                                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                                                    : isInProgress
                                                    ? 'bg-blue-100 text-blue-800 border-blue-200'
                                                    : isCancelled
                                                    ? 'bg-slate-100 text-slate-600 border-slate-300'
                                                    : 'bg-amber-100 text-amber-800 border-amber-200'
                                            }`}
                                        >
                                            {(item.status || 'ORDERED').replace('_', ' ')}
                                        </span>
                                    </td>
                                    <td className="py-2.5 px-3 text-center">
                                        {isCompleted || item.result ? (
                                            <div className="flex items-center justify-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedCompletedTest(item)}
                                                    className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 hover:text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-2.5 py-1 rounded cursor-pointer transition-colors"
                                                >
                                                    <Eye size={11} /> Open
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handlePrintDiagnosticReport(item)}
                                                    className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-200 px-2 py-1 rounded cursor-pointer transition-colors"
                                                    title="Print official report"
                                                >
                                                    <Printer size={11} />
                                                </button>
                                            </div>
                                        ) : isCancelled ? (
                                            <span className="text-[11px] text-slate-400 italic">Cancelled</span>
                                        ) : (
                                            <span className="text-[11px] text-slate-400 italic">
                                                {isInProgress ? 'Lab In-Progress' : 'Awaiting Lab'}
                                            </span>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
            )}

            {/* ── View Completed Test Report & Scans Modal ── */}
            {selectedCompletedTest && (() => {
                const parsed = parseDiagnosticResult(selectedCompletedTest.result);
                const testName = selectedCompletedTest.bodyPart !== 'N/A' && selectedCompletedTest.bodyPart ? selectedCompletedTest.bodyPart : selectedCompletedTest.scanType;
                const patientName = `${patient?.firstName || ''} ${patient?.lastName || ''}`.trim() || 'Patient';
                const paramsList = parsed?.parameters || (parsed ? Object.entries(parsed)
                    .filter(([k, v]) => !['findings', 'impression', 'summary', 'attachmentUrl', 'completedDate', 'scanType', 'testName', 'patientName', 'bodyPart', 'text'].includes(k) && typeof v !== 'object')
                    .map(([k, v]) => ({ name: k, value: String(v), unit: '', range: 'Normal Limits', status: 'NORMAL' })) : []);

                return typeof document !== 'undefined' ? createPortal(
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-2xs animate-in fade-in duration-150">
                        <div className="bg-white rounded-xl shadow-2xl border border-slate-300 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
                            {/* Modal Body: Standard Printed Investigation Report */}
                            <div className="p-4 overflow-y-auto space-y-4 flex-1">
                                <LabReportSheet
                                    uhid={patient?.patientId || '—'}
                                    patientName={patientName}
                                    age={patient?.age || ''}
                                    gender={patient?.gender || ''}
                                    refDoctor={patient?.doctorName || 'Attending Doctor'}
                                    reportNo={selectedCompletedTest.id ? String(selectedCompletedTest.id).slice(-4) : '1547'}
                                    reportDate={selectedCompletedTest.updatedAt ? new Date(selectedCompletedTest.updatedAt).toLocaleDateString('en-GB') : 'Today'}
                                    department={selectedCompletedTest.scanType || 'Laboratory'}
                                    testTitle={testName}
                                    specimen="BLOOD"
                                    status={selectedCompletedTest.status}
                                    parameters={paramsList}
                                    impression={parsed?.impression || parsed?.summary || ''}
                                    findings={parsed?.findings || parsed?.notes || parsed?.text || (typeof selectedCompletedTest.result === 'string' && !parsed?.parameters ? selectedCompletedTest.result : '')}
                                    onPrint={() => handlePrintDiagnosticReport(selectedCompletedTest)}
                                />

                                {selectedCompletedTest.attachmentUrl && (
                                    <div className="border border-slate-200 rounded p-3.5 space-y-2 bg-slate-50">
                                        <div className="flex items-center justify-between">
                                            <h5 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                                                <ImageIcon size={14} className="text-teal-700" />
                                                Scanned Lab / Imaging Report Image
                                            </h5>
                                            <button
                                                type="button"
                                                onClick={() => handleSetExpandedImage(selectedCompletedTest.attachmentUrl)}
                                                className="text-xs font-bold text-teal-700 hover:text-teal-900 underline cursor-pointer"
                                            >
                                                Full Screen
                                            </button>
                                        </div>
                                        <div
                                            onClick={() => handleSetExpandedImage(selectedCompletedTest.attachmentUrl)}
                                            className="relative border border-slate-300 rounded overflow-hidden bg-black/5 max-h-80 flex items-center justify-center cursor-pointer group"
                                        >
                                            <img
                                                src={selectedCompletedTest.attachmentUrl}
                                                alt="Diagnostic scan"
                                                className="max-h-80 w-auto object-contain group-hover:scale-102 transition-transform"
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="px-5 py-3 bg-slate-100 border-t border-slate-200 flex justify-end">
                                <button
                                    type="button"
                                    onClick={() => setSelectedCompletedTest(null)}
                                    className="px-4 py-2 bg-slate-700 hover:bg-slate-800 text-white text-xs font-bold rounded-lg cursor-pointer transition-colors"
                                >
                                    Close Report
                                </button>
                            </div>
                        </div>
                    </div>,
                    document.body
                ) : null;
            })()}

            {/* Local Image Zoom Modal if not passed from parent */}
            {!onViewImage && localExpandedImage && typeof document !== 'undefined' && createPortal(
                <div
                    className="fixed inset-0 z-[110] bg-black/80 flex items-center justify-center p-4 cursor-pointer"
                    onClick={() => setLocalExpandedImage(null)}
                >
                    <div className="relative max-w-4xl max-h-[90vh] bg-white rounded-lg p-2 shadow-2xl" onClick={e => e.stopPropagation()}>
                        <button
                            type="button"
                            onClick={() => setLocalExpandedImage(null)}
                            className="absolute top-3 right-3 p-1.5 bg-slate-900/70 hover:bg-slate-900 text-white rounded-full transition-colors cursor-pointer"
                        >
                            <X size={16} />
                        </button>
                        <img src={localExpandedImage} alt="Expanded scan" className="max-h-[85vh] w-auto object-contain rounded" />
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
