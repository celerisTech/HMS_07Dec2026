'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import { X, Printer, Settings2, RotateCcw } from 'lucide-react';
import { generateOPCaseSheetHtml, OPCaseSheetData } from '@/lib/reports/op-case-sheet-generator';
import { printHtmlInCurrentWindow } from '@/app/components/diagnostics/LabReportSheet';

interface OPCaseSheetPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: OPCaseSheetData;
}

const CALIBRATION_STORAGE_KEY = 'hms_op_preprinted_calibration_v2';

export default function OPCaseSheetPrintModal({ isOpen, onClose, data }: OPCaseSheetPrintModalProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const printIframeRef = useRef<HTMLIFrameElement>(null);

  // Pre-printed A4 overlay mode (prints only data values & checkmarks at exact mm coordinates)
  const [prePrintedMode, setPrePrintedMode] = useState(true);
  const [offsetX, setOffsetX] = useState<number>(0);
  const [offsetY, setOffsetY] = useState<number>(0);

  // Common universal case sheet: No header and no footer by default
  const [includeHeader, setIncludeHeader] = useState(false);
  const [headerTemplate, setHeaderTemplate] = useState<'SARASHWADHY' | 'DYNAMIC'>('SARASHWADHY');
  const [includeKuralFooter, setIncludeKuralFooter] = useState(false);

  // Load saved printer calibration offsets
  useEffect(() => {
    try {
      const saved = localStorage.getItem(CALIBRATION_STORAGE_KEY);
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

  // Persist calibration offsets when changed
  useEffect(() => {
    try {
      localStorage.setItem(
        CALIBRATION_STORAGE_KEY,
        JSON.stringify({ offsetX, offsetY, prePrintedMode })
      );
    } catch {
      // Ignore storage errors
    }
  }, [offsetX, offsetY, prePrintedMode]);

  const compiledData = useMemo(() => {
    return {
      ...data,
      prePrintedMode,
      calibrationOffsetX: offsetX,
      calibrationOffsetY: offsetY,
      includeHeader,
      headerTemplate,
      includeKuralFooter,
    };
  }, [data, prePrintedMode, offsetX, offsetY, includeHeader, headerTemplate, includeKuralFooter]);

  // On-screen preview always shows the full readable OP Case Sheet layout
  const previewHtmlContent = useMemo(() => {
    return generateOPCaseSheetHtml({
      ...compiledData,
      prePrintedMode: false,
    });
  }, [compiledData]);

  // Print payload uses pre-printed A4 overlay when prePrintedMode is enabled
  const printHtmlContent = useMemo(() => {
    return generateOPCaseSheetHtml(compiledData);
  }, [compiledData]);

  if (!isOpen) return null;

  const handlePrint = () => {
    if (prePrintedMode) {
      if (printIframeRef.current && printIframeRef.current.contentWindow) {
        printIframeRef.current.contentWindow.focus();
        printIframeRef.current.contentWindow.print();
        return;
      }
      printHtmlInCurrentWindow(printHtmlContent);
      return;
    }
    if (iframeRef.current && iframeRef.current.contentWindow) {
      iframeRef.current.contentWindow.focus();
      iframeRef.current.contentWindow.print();
      return;
    }
    printHtmlInCurrentWindow(printHtmlContent);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 bg-slate-900/70 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-5xl h-[94vh] flex flex-col bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden">
        
        {/* Top Header Bar (Standard Light/Teal Theme) */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 bg-[#f8fafc] shrink-0">
          <div className="flex items-center gap-2.5">
            <Printer size={18} className="text-teal-700 shrink-0" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 tracking-wide">
                OP Case Sheet Print Preview
              </h3>
              <p className="text-[11px] text-slate-500">
                UHID: {data.uhid || '—'} · {data.patientName || 'Patient'} · Front &amp; Back (2-Page A4 Layout)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-1.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded shadow-2xs transition-colors cursor-pointer"
            >
              <Printer size={14} />
              <span>Print Sheet</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded transition-colors cursor-pointer"
              title="Close preview"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Dynamic Options Strip */}
        <div className="px-5 py-2.5 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex items-center gap-4 flex-wrap">
            <span className="font-bold text-slate-700 flex items-center gap-1">
              <Settings2 size={13} className="text-slate-500" />
              Print Mode:
            </span>

            {/* Pre-Printed Overlay Mode Toggle */}
            <label className="inline-flex items-center gap-1.5 cursor-pointer font-bold text-teal-800 bg-teal-50 border border-teal-200 px-2.5 py-1 rounded">
              <input
                type="checkbox"
                checked={prePrintedMode}
                onChange={(e) => setPrePrintedMode(e.target.checked)}
                className="accent-teal-700 rounded w-4 h-4"
              />
              <span>Pre-Printed A4 Overlay (Front &amp; Back)</span>
            </label>

            {prePrintedMode ? (
              <div className="flex items-center gap-3 flex-wrap">
                <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                  <span>X Offset (mm):</span>
                  <input
                    type="number"
                    step="0.5"
                    min="-15"
                    max="15"
                    value={offsetX}
                    onChange={(e) => setOffsetX(parseFloat(e.target.value) || 0)}
                    className="w-16 bg-white border border-slate-300 rounded px-1.5 py-0.5 text-xs font-mono text-center"
                  />
                </label>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                  <span>Y Offset (mm):</span>
                  <input
                    type="number"
                    step="0.5"
                    min="-15"
                    max="15"
                    value={offsetY}
                    onChange={(e) => setOffsetY(parseFloat(e.target.value) || 0)}
                    className="w-16 bg-white border border-slate-300 rounded px-1.5 py-0.5 text-xs font-mono text-center"
                  />
                </label>
                {(offsetX !== 0 || offsetY !== 0) && (
                  <button
                    type="button"
                    onClick={() => { setOffsetX(0); setOffsetY(0); }}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-600 hover:text-slate-900 bg-white border border-slate-300 rounded px-2 py-0.5 cursor-pointer"
                    title="Reset calibration offsets"
                  >
                    <RotateCcw size={11} />
                    Reset
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Optional Header Toggle */}
                <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-slate-800">
                  <input
                    type="checkbox"
                    checked={includeHeader}
                    onChange={(e) => setIncludeHeader(e.target.checked)}
                    className="accent-teal-700 rounded w-4 h-4"
                  />
                  <span>Add Hospital Header</span>
                </label>

                {/* Format Selector (only if header is enabled) */}
                {includeHeader && (
                  <div className="flex items-center gap-1.5 ml-2">
                    <span className="text-slate-500 text-[11px]">Format:</span>
                    <select
                      value={headerTemplate}
                      onChange={(e) => setHeaderTemplate(e.target.value as any)}
                      className="bg-white border border-slate-300 rounded px-2 py-1 text-xs font-semibold text-slate-800"
                    >
                      <option value="SARASHWADHY">Sarashwadhy Hospital Header (3 Doctors)</option>
                      <option value="DYNAMIC">Dynamic Hospital Header</option>
                    </select>
                  </div>
                )}

                {/* Optional Kural Footer Toggle */}
                <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-slate-800 ml-2">
                  <input
                    type="checkbox"
                    checked={includeKuralFooter}
                    onChange={(e) => setIncludeKuralFooter(e.target.checked)}
                    className="accent-teal-700 rounded w-4 h-4"
                  />
                  <span>Thirukkural Quote Footer</span>
                </label>
              </>
            )}
          </div>

          <div className="text-[11px] font-semibold text-slate-600">
            A4 Portrait (210×297mm) · Front &amp; Back
          </div>
        </div>

        {/* Hidden iframe for Pre-Printed A4 Overlay printing */}
        {prePrintedMode && (
          <iframe
            ref={printIframeRef}
            srcDoc={printHtmlContent}
            title="OP Case Sheet Pre-Printed Overlay Frame"
            style={{ position: 'fixed', right: 0, bottom: 0, width: 0, height: 0, border: 0, opacity: 0, pointerEvents: 'none' }}
          />
        )}

        {/* Live Preview Frame (Full readable OP Case Sheet on screen) */}
        <div className="flex-1 bg-slate-200/70 p-2 sm:p-3 overflow-y-auto flex justify-center">
          <div className="w-full max-w-[218mm] bg-transparent overflow-hidden">
            <iframe
              ref={iframeRef}
              srcDoc={previewHtmlContent}
              title="OP Case Sheet Preview"
              className="w-full h-[76vh] border-0"
            />
          </div>
        </div>

        {/* Footer info */}
        <div className="px-4 py-2 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-[11px] text-slate-600 shrink-0">
          <span>
            {prePrintedMode
              ? 'Pre-Printed Mode: Print Dialog-la Paper = A4, Margins = None, Scale = 100% set pannunga.'
              : 'Standard Outpatient Clinical Documentation · Common For All OP Hospitals'}
          </span>
          <div className="flex items-center gap-3">
            <button
              onClick={handlePrint}
              className="font-bold text-teal-700 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Printer size={12} /> Direct Print (Ctrl+P)
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
