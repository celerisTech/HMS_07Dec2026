"use client";

import { useState, useRef, useEffect } from "react";
import { 
  X, FileText, Download, ShieldAlert, 
  Calendar, Building2, Package, Loader2,
  Table as TableIcon, FileBarChart, ShieldCheck
} from "lucide-react";
import { formatDate } from "@/lib/utils/format";

interface AssetReportsModalProps {
  isOpen: boolean;
  onClose: () => void;
  assets: any[];
}

type ReportType = 'AMC_EXPIRED' | 'WARRANTY_EXPIRED';

export default function AssetReportsModal({ isOpen, onClose, assets }: AssetReportsModalProps) {
  const [selectedReport, setSelectedReport] = useState<ReportType>('AMC_EXPIRED');
  const [isExporting, setIsExporting] = useState(false);
  const pdfTemplateRef = useRef<HTMLDivElement>(null);

  // Handle ESC key to close modal
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const now = new Date();

  // Filter logic
  const expiredAMCAssets = assets.filter(a => a.underAMC && a.amcExpiryDate && new Date(a.amcExpiryDate) < now);
  const expiredWarrantyAssets = assets.filter(a => a.warrantyExpiryDate && new Date(a.warrantyExpiryDate) < now);

  const activeAssets = selectedReport === 'AMC_EXPIRED' ? expiredAMCAssets : expiredWarrantyAssets;

  const handleDownloadCSV = () => {
    setIsExporting(true);
    try {
      const headers = ["Asset Code", "Name", "Category", "Department", "Supplier", selectedReport === 'AMC_EXPIRED' ? "AMC Multi-Expiry" : "Warranty Expiry"];
      const rows = activeAssets.map(a => [
        a.assetCode,
        a.name,
        a.category?.name || "N/A",
        a.department?.name || "N/A",
        a.supplier?.name || "N/A",
        formatDate(selectedReport === 'AMC_EXPIRED' ? a.amcExpiryDate : a.warrantyExpiryDate)
      ]);

      const csvContent = [
        headers.join(","),
        ...rows.map(r => r.map(cell => `"${cell || ''}"`).join(","))
      ].join("\n");

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      link.setAttribute("download", `${selectedReport.toLowerCase()}_report_${formatDate(now)}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error("CSV Export failed:", error);
    } finally {
      setIsExporting(false);
    }
  };

  const handleGeneratePDF = async () => {
    if (!pdfTemplateRef.current) return;
    setIsExporting(true);
    
    try {
      const element = pdfTemplateRef.current;
      element.style.display = 'block';
      
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import("html2canvas"),
        // @ts-ignore
        import("jspdf/dist/jspdf.umd.min.js"),
      ]);

      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff'
      } as any);
      
      element.style.display = 'none';
      
      const imgData = canvas.toDataURL('image/png');
      
      // A4 dimensions in mm
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      
      // Calculate dimensions to fit width while maintaining aspect ratio
      const imgWidth = pdfWidth - 20; // 10mm margin on each side
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      
      pdf.addImage(imgData, 'PNG', 10, 10, imgWidth, imgHeight);
      pdf.save(`${selectedReport.toLowerCase()}_report_${formatDate(now)}.pdf`);
    } catch (error) {
      console.error("PDF Export failed:", error);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[10000] flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-100 rounded-none shadow-2xl w-full max-w-2xl overflow-hidden border-2 border-slate-500 my-auto"
      >
        {/* Header */}
        <div className="px-6 py-3.5 border-b border-slate-300 flex justify-between items-center bg-white flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-slate-100 border border-slate-300 rounded-none flex items-center justify-center text-slate-800 shadow-2xs">
              <FileBarChart className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Infrastructure Reports</h2>
              <p className="text-[11px] text-slate-600 font-medium">Generate compliance and audit-ready documents</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-none bg-white hover:bg-slate-100 text-slate-700 hover:text-slate-900 transition-colors flex items-center justify-center border border-slate-400 shadow-2xs group cursor-pointer"
            title="Close (Esc)"
          >
            <X className="w-4 h-4 group-hover:scale-110 transition-transform" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 bg-slate-100 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setSelectedReport('AMC_EXPIRED')}
              className={`p-3.5 rounded-none border transition-all text-left flex items-start gap-3 cursor-pointer ${
                selectedReport === 'AMC_EXPIRED' 
                ? 'border-slate-900 bg-white ring-1 ring-slate-800 shadow-2xs' 
                : 'border-slate-300 bg-white hover:bg-slate-50'
              }`}
            >
              <div className={`w-8 h-8 rounded-none flex items-center justify-center transition-colors flex-shrink-0 ${
                selectedReport === 'AMC_EXPIRED' ? 'bg-slate-900 text-white shadow-2xs' : 'bg-slate-200 text-slate-700'
              }`}>
                <ShieldAlert className="w-4 h-4" />
              </div>
              <div>
                <div className="font-bold text-slate-900 text-xs">AMC Expired</div>
                <div className="text-[10px] text-slate-600 font-bold uppercase tracking-wider mt-0.5">
                  {expiredAMCAssets.length} Items Found
                </div>
              </div>
            </button>

            <button
              onClick={() => setSelectedReport('WARRANTY_EXPIRED')}
              className={`p-3.5 rounded-none border transition-all text-left flex items-start gap-3 cursor-pointer ${
                selectedReport === 'WARRANTY_EXPIRED' 
                ? 'border-slate-900 bg-white ring-1 ring-slate-800 shadow-2xs' 
                : 'border-slate-300 bg-white hover:bg-slate-50'
              }`}
            >
              <div className={`w-8 h-8 rounded-none flex items-center justify-center transition-colors flex-shrink-0 ${
                selectedReport === 'WARRANTY_EXPIRED' ? 'bg-slate-900 text-white shadow-2xs' : 'bg-slate-200 text-slate-700'
              }`}>
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <div className="font-bold text-slate-900 text-xs">Warranty Expired</div>
                <div className="text-[10px] text-slate-600 font-bold uppercase tracking-wider mt-0.5">
                  {expiredWarrantyAssets.length} Items Found
                </div>
              </div>
            </button>
          </div>

          <div className="bg-white rounded-none p-3.5 border border-slate-300 shadow-2xs">
            <h4 className="text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">Report Description</h4>
            <p className="text-xs text-slate-700 leading-relaxed font-medium">
              {selectedReport === 'AMC_EXPIRED' 
                ? "Generates a manifest of all hospital assets with expired Annual Maintenance Contracts, including vendor details and contract values for audit review."
                : "A list of hospital equipment exceeding their warranty period, highlighting items requiring immediate extended cover or potential replacement."
              }
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-white border-t border-slate-300 flex justify-between gap-3 flex-shrink-0">
          <button 
            disabled={isExporting || activeAssets.length === 0}
            onClick={handleDownloadCSV}
            className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2 bg-white border border-slate-400 text-slate-800 rounded-none text-xs font-bold hover:bg-slate-100 transition-all disabled:opacity-50 cursor-pointer shadow-2xs"
          >
            <TableIcon className="w-3.5 h-3.5 text-emerald-600" />
            <span>Download CSV / Excel</span>
          </button>
          <button 
            disabled={isExporting || activeAssets.length === 0}
            onClick={handleGeneratePDF}
            className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2 bg-slate-900 text-white rounded-none text-xs font-bold hover:bg-black transition-all shadow-2xs disabled:opacity-50 cursor-pointer"
          >
            {isExporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            <span>Generate Official PDF</span>
          </button>
        </div>
      </div>

      {/* Hidden PDF Template - Fixed width for A4 consistency */}
      <div ref={pdfTemplateRef} style={{ display: 'none', width: '793px' }} className="p-12 bg-white text-slate-900 font-sans leading-relaxed">
        {/* Professional Header Section */}
        <div className="flex justify-between items-start mb-8 pb-6 border-b-2 border-slate-900">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <div className="bg-blue-700 text-white p-1.5 rounded font-black text-sm tracking-tighter">CH</div>
              <div className="text-2xl font-black tracking-tight text-slate-900">CELERIS HOSPITAL</div>
            </div>
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em]">Medical Excellence & Digital Infrastructure</div>
          </div>
          <div className="text-right">
            <div className="text-sm font-black text-blue-700 uppercase tracking-widest mb-1">
              {selectedReport.replace('_', ' ')}
            </div>
            <div className="text-[10px] font-mono text-slate-400">Ref: HMS/AST/REP/{now.getFullYear()}/{now.getMonth() + 1}</div>
            <div className="text-xs font-bold text-slate-600 mt-1">{formatDate(now)}</div>
          </div>
        </div>

        {/* Executive Summary Cards */}
        <div className="grid grid-cols-1 gap-6 mb-10">
          <div className="p-4 bg-slate-50 rounded-none border border-slate-100 flex flex-col justify-between">
            <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest">Total Assets Identified</span>
            <span className="text-2xl font-black text-slate-900">{activeAssets.length}</span>
          </div>
        </div>

        {/* Data Registry Table */}
        <div className="rounded-none border border-slate-200 overflow-hidden mb-12">
          <table className="w-full text-[10px] border-collapse">
             <thead>
                <tr className="bg-slate-900 text-white uppercase text-[9px] tracking-widest font-bold">
                  <th className="p-4 text-left w-28 border-r border-slate-800">Asset Identifier</th>
                  <th className="p-4 text-left border-r border-slate-800">Product Specification</th>
                  <th className="p-4 text-left w-36 border-r border-slate-800">Allocated Division</th>
                  <th className="p-4 text-left w-40 border-r border-slate-800">Vendor / Manufacturer</th>
                  <th className="p-4 text-right w-28">Expiry Matrix</th>
                </tr>
             </thead>
             <tbody className="text-slate-700 font-medium">
                {activeAssets.map((a, idx) => (
                  <tr key={a.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}>
                    <td className="p-4 border-r border-slate-100 font-mono font-bold text-slate-900 border-b border-slate-100 uppercase">{a.assetCode}</td>
                    <td className="p-4 border-r border-slate-100 border-b border-slate-100">
                      <div className="font-bold text-slate-900 text-xs mb-0.5">{a.name}</div>
                      <div className="text-[8px] text-slate-400 uppercase tracking-wider font-bold">
                        {a.category?.name} {a.subCategory?.name && ` | ${a.subCategory.name}`}
                      </div>
                    </td>
                    <td className="p-4 border-r border-slate-100 border-b border-slate-100 uppercase text-slate-600 font-bold">{a.department?.name || 'Central Inventory'}</td>
                    <td className="p-4 border-r border-slate-100 border-b border-slate-100 uppercase text-[9px] leading-tight font-semibold">
                      {a.supplier?.name || a.manufacturer || 'Direct Procurement'}
                    </td>
                    <td className="p-4 text-right border-b border-slate-100 bg-red-50/20">
                       <div className="font-black text-red-600 text-xs mb-0.5">{formatDate(selectedReport === 'AMC_EXPIRED' ? a.amcExpiryDate : a.warrantyExpiryDate)}</div>
                       <div className="text-[7px] uppercase font-black text-red-400">Past Due Date</div>
                    </td>
                  </tr>
                ))}
             </tbody>
          </table>
        </div>

        {/* Official Authentication & Footer */}
        <div className="mt-16 pt-12 border-t border-slate-100 flex justify-between items-start">
          <div className="text-left">
            <div className="w-56 h-1 bg-slate-900 mb-2"></div>
            <div className="text-[10px] font-black uppercase text-slate-900 tracking-wider">Asset Management Officer</div>
            <div className="text-[10px] text-slate-400 uppercase font-mono mt-1 italic">Validation Signature</div>
            <div className="text-[10px] mt-2 font-bold text-slate-600">{formatDate(now)}</div>
          </div>
          
          <div className="text-center pt-8">
            <div className="text-[8px] font-black uppercase tracking-[0.3em] text-slate-200">INTERNAL DOCUMENT CODE : HMS-QRD-99</div>
            <div className="text-[9px] font-bold text-slate-300 mt-2 italic">Automated Ledger End - Generated by HMS Core</div>
          </div>

          <div className="text-right">
            <div className="w-64 h-1 bg-slate-900 mb-2 ml-auto"></div>
            <div className="text-[10px] font-black uppercase text-slate-900 tracking-wider">Hospital Administrator</div>
            <div className="text-[10px] text-slate-400 uppercase font-mono mt-1 italic">Authorized Verification Seal</div>
            <div className="text-[9px] font-black text-slate-300 mt-4 uppercase tracking-widest">CONFIDENTIAL RECORD</div>
          </div>
        </div>
      </div>
    </div>
  );
}
