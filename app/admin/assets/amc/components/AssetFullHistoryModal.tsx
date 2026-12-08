"use client";

import { useEffect, useState, useRef } from "react";
import { 
  X, History, Wrench, ShieldCheck, FileText, 
  Calendar, User, Building2, Package, 
  CheckCircle2, Clock, AlertTriangle, ListFilter,
  Download, RefreshCw
} from "lucide-react";
import { formatDate, formatDateTime, formatCurrency } from "@/lib/utils/format";

interface AssetFullHistoryModalProps {
  isOpen: boolean;
  onCloseAction: () => void;
  assetId: string;
}

type TabType = 'TIMELINE' | 'MAINTENANCE' | 'AMC';

export default function AssetFullHistoryModal({ isOpen, onCloseAction, assetId }: AssetFullHistoryModalProps) {
  const [asset, setAsset] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabType>('TIMELINE');
  const [isDownloading, setIsDownloading] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);
  const fullReportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen && assetId) {
      fetchAssetDetails();
    }
  }, [isOpen, assetId]);

  // Handle ESC key to close modal
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseAction();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [onCloseAction]);

  const fetchAssetDetails = async () => {
    setIsLoading(true);
    try {
      const response = await fetch(`/api/admin/assets/${assetId}`);
      if (response.ok) {
        setAsset(await response.json());
      }
    } catch (error) {
      console.error("Error fetching asset history:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = async () => {
    if (!fullReportRef.current || !asset) return;
    
    setIsDownloading(true);
    try {
      const element = fullReportRef.current;
      element.style.display = 'block';
      element.style.position = 'fixed';
      element.style.left = '-9999px';
      element.style.top = '0';
      element.style.width = '800px';
      
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import("html2canvas"),
        // @ts-ignore - Importing from dist to force UMD version and avoid node.js detection issues
        import("jspdf/dist/jspdf.umd.min.js"),
      ]);

      // @ts-ignore
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        windowWidth: 800
      } as any);
      
      element.style.display = 'none';
      
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'px',
        format: [canvas.width / 2, canvas.height / 2]
      });
      
      pdf.addImage(imgData, 'PNG', 0, 0, canvas.width / 2, canvas.height / 2);
      pdf.save(`Asset_Profile_${asset.assetCode || assetId}.pdf`);
    } catch (error) {
      console.error('Download error:', error);
    } finally {
      setIsDownloading(false);
    }
  };

  if (!isOpen) return null;

  // Combine all events: Purchase, Maintenance records, AMC updates, and general audit logs
  const getEvents = () => {
    if (!asset) return [];
    const events: any[] = [];

    // Add Purchase Event
    if (asset.purchaseDate) {
      events.push({
        id: 'purchase',
        date: new Date(asset.purchaseDate),
        type: 'PURCHASE',
        title: 'Initial Purchase',
        status: 'COMPLETED',
        description: `Asset purchased from ${asset.supplier?.name || "unspecified vendor"}.`,
        meta: {
          supplier: asset.supplier?.name,
          cost: asset.purchaseCost
        },
        icon: <Package className="w-4 h-4" />
      });
    }

    // Add Maintenance Records
    asset.maintenanceRecords?.forEach((rec: any) => {
      events.push({
        id: rec.id,
        date: new Date(rec.scheduledDate),
        type: 'MAINTENANCE',
        title: `${rec.maintenanceType} Maintenance`,
        status: rec.status,
        description: rec.notes || "No additional notes provided.",
        meta: {
          technician: rec.technicianName,
          cost: rec.cost,
          company: rec.serviceCompany?.name
        },
        icon: <Wrench className="w-4 h-4" />
      });
    });

    // Add AMC Updates from Audit Logs
    asset.auditLogs?.forEach((log: any) => {
      const isAMC = log.action === "AMC_UPDATED";
      let details: any = {};
      try {
        details = log.details ? JSON.parse(log.details) : {};
      } catch (e) {
        details = { reason: log.details };
      }
      
      events.push({
        id: log.id,
        date: new Date(log.createdAt),
        type: isAMC ? 'AMC' : 'AUDIT',
        title: isAMC ? "AMC Contract Renewed" : `Asset ${log.action.replace(/_/g, ' ')}`,
        status: 'COMPLETED',
        description: isAMC ? (details.current?.amcNotes || details.reason || "Contract terms updated.") : (log.action === "CREATED" ? "Asset added to inventory." : "Asset configuration updated."),
        meta: {
          user: log.user?.name || "System",
          details: details
        },
        icon: isAMC ? <ShieldCheck className="w-4 h-4" /> : <History className="w-4 h-4" />
      });
    });

    return events.sort((a, b) => b.date.getTime() - a.date.getTime());
  };

  const timelineEvents = getEvents();

  const renderTimeline = () => {
    if (!asset) return null;

    return (
      <div className="overflow-x-auto border border-slate-300 rounded-none shadow-[0_2px_10px_rgba(0,0,0,0.04)] bg-white">
        <table className="w-full border-collapse text-left divide-x divide-slate-200">
          <thead className="bg-slate-200 border-b border-slate-300">
            <tr className="divide-x divide-slate-300 text-[11px] font-bold text-slate-700 uppercase tracking-wider">
              <th className="px-2.5 py-2.5 text-center w-10 bg-slate-300/60">#</th>
              <th className="px-3 py-2.5 w-28">Date</th>
              <th className="px-2.5 py-2.5 text-center w-28">Type</th>
              <th className="px-3 py-2.5 min-w-[180px]">Activity / Event</th>
              <th className="px-3 py-2.5 min-w-[240px]">Details & Remarks</th>
              <th className="px-3 py-2.5 text-right w-32 bg-slate-300/40">Ref Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white text-xs">
            {timelineEvents.map((event: any, idx: number) => {
              const isEven = idx % 2 === 1;
              const typeBadge =
                event.type === 'PURCHASE'
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                  : event.type === 'MAINTENANCE'
                  ? 'bg-blue-100 text-blue-800 border-blue-300'
                  : event.type === 'AMC'
                  ? 'bg-indigo-100 text-indigo-800 border-indigo-300'
                  : 'bg-slate-100 text-slate-700 border-slate-300';

              const refVal = event.meta?.cost
                ? `₹${Number(event.meta.cost).toLocaleString('en-IN')}`
                : event.meta?.details?.current?.amcCost
                ? `₹${Number(event.meta.details.current.amcCost).toLocaleString('en-IN')}`
                : '-';

              return (
                <tr
                  key={idx}
                  className={`divide-x divide-slate-200 transition-colors ${
                    isEven ? 'bg-slate-50/70' : 'bg-white'
                  } hover:bg-blue-50/80`}
                >
                  <td className="px-2.5 py-2 text-center font-mono text-[11px] font-bold text-slate-500 bg-slate-100/60">
                    {idx + 1}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap font-medium text-slate-800">
                    {formatDate(event.date)}
                  </td>
                  <td className="px-2.5 py-2 text-center whitespace-nowrap">
                    <span className={`px-2 py-0.5 rounded-none text-[10px] font-bold uppercase tracking-wider border shadow-2xs inline-block ${typeBadge}`}>
                      {event.type}
                    </span>
                  </td>
                  <td className="px-3 py-2 font-bold text-slate-900">
                    {event.title}
                  </td>
                  <td className="px-3 py-2 text-slate-600">
                    {event.description}
                  </td>
                  <td className={`px-3 py-2 text-right font-mono font-bold ${refVal !== '-' ? 'text-slate-900' : 'text-slate-400'}`}>
                    {refVal}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="bg-slate-100/80 px-4 py-2 border-t border-slate-300 flex items-center justify-between text-xs font-bold text-slate-600">
          <span>Total Log Entries: {timelineEvents.length}</span>
          <span className="text-[11px] text-slate-500 font-medium">Asset Lifecycle & Audit History Register</span>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[80] flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-none shadow-2xl w-full max-w-5xl flex flex-col overflow-hidden max-h-[92vh] border border-slate-300 animate-in zoom-in-95 duration-200">
        {/* Header - Crisp Hospital Style */}
        <div className="px-5 py-3.5 border-b border-slate-300 bg-slate-100/90 flex justify-between items-center flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-600 text-white rounded-none shadow-sm flex items-center justify-center shrink-0">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-slate-900">{asset?.name || "Loading..."}</h2>
                {asset?.status && (
                  <span className={`px-2 py-0.5 rounded-none text-[11px] font-bold uppercase tracking-wider border shadow-2xs ${
                    asset.status === 'ACTIVE' 
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300' 
                      : 'bg-rose-100 text-rose-800 border-rose-300'
                  }`}>
                    {asset.status}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5 font-medium flex-wrap">
                <span className="font-mono font-bold text-blue-900 bg-blue-100 border border-blue-300 px-1.5 py-0.2 rounded-none text-[11px]">
                  {asset?.assetCode}
                </span>
                {asset?.category?.name && (
                  <>
                    <span className="text-slate-300">|</span>
                    <span className="px-1.5 py-0.2 rounded-none text-[11px] font-bold uppercase tracking-wider bg-indigo-100 text-indigo-800 border border-indigo-300">
                      {asset.category.name}
                    </span>
                  </>
                )}
                {asset?.department?.name && (
                  <>
                    <span className="text-slate-300">|</span>
                    <span className="text-slate-700 text-xs font-semibold">
                      Dept: {asset.department.name}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
          
          <button 
            onClick={onCloseAction} 
            className="p-1.5 hover:bg-slate-200 rounded-none transition-colors text-slate-500 hover:text-slate-800 border border-slate-300 bg-white cursor-pointer shadow-2xs"
            title="Close Modal (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Procurement KPI Strip - Structured with Vertical Dividers */}
        {asset?.purchaseDate && (
          <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-300 border-b border-slate-300 bg-slate-50/80 text-xs flex-shrink-0">
            <div className="p-3">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-0.5">Procurement Date</span>
              <span className="text-xs font-bold text-slate-900">{formatDate(asset.purchaseDate)}</span>
            </div>
            <div className="p-3 bg-blue-50/40">
              <span className="text-[10px] font-bold text-blue-700 uppercase tracking-widest block mb-0.5">Purchase Cost</span>
              <span className="text-xs font-black text-blue-900 font-mono">₹{Number(asset.purchaseCost || 0).toLocaleString('en-IN')}</span>
            </div>
            <div className="p-3">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-0.5">Vendor Reference</span>
              <span className="text-xs font-bold text-slate-900 truncate block" title={asset.supplier?.name || 'Internal'}>
                {asset.supplier?.name || 'Internal'}
              </span>
            </div>
            <div className="p-3">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-0.5">Warranty Until</span>
              <span className={`text-xs font-bold ${asset.warrantyExpiryDate && new Date(asset.warrantyExpiryDate) < new Date() ? 'text-rose-600' : 'text-slate-900'}`}>
                {formatDate(asset.warrantyExpiryDate)}
              </span>
            </div>
          </div>
        )}

        {/* Navigation Tabs Bar */}
        <div className="flex items-center border-b border-slate-300 bg-slate-100/70 px-5 gap-1 flex-shrink-0">
          {(['TIMELINE', 'MAINTENANCE', 'AMC'] as TabType[]).map(tab => {
            const label = tab === 'TIMELINE' ? 'History Timeline' : tab === 'MAINTENANCE' ? 'Maintenance Log' : 'AMC Contracts';
            const count = tab === 'TIMELINE' ? timelineEvents.length : tab === 'MAINTENANCE' ? (asset?.maintenanceRecords?.length || 0) : undefined;
            
            return (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition-all border-b-2 -mb-[1px] cursor-pointer ${
                  activeTab === tab 
                    ? 'border-blue-600 text-blue-700 bg-white shadow-2xs' 
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                <span>{label}</span>
                {count !== undefined && (
                  <span className={`px-1.5 py-0.2 rounded-none text-[10px] font-bold border font-mono ${
                    activeTab === tab ? 'bg-blue-100 text-blue-800 border-blue-300' : 'bg-slate-200 text-slate-600 border-slate-300'
                  }`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Scrollable Content Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-slate-50">
          {isLoading ? (
            <div className="h-48 flex flex-col items-center justify-center text-slate-400 gap-2">
              <RefreshCw className="w-6 h-6 animate-spin text-blue-600" />
              <p className="text-xs font-bold uppercase tracking-widest text-slate-600">Loading history records...</p>
            </div>
          ) : (
            <div ref={reportRef} className="space-y-4">
              {activeTab === 'TIMELINE' && renderTimeline()}
               
              {/* TAB 2: MAINTENANCE */}
              {activeTab === 'MAINTENANCE' && (
                <div className="animate-in fade-in duration-200">
                  {asset.maintenanceRecords?.length > 0 ? (
                    <div className="overflow-x-auto border border-slate-300 rounded-none shadow-[0_2px_10px_rgba(0,0,0,0.04)] bg-white">
                      <table className="w-full border-collapse text-left divide-x divide-slate-200">
                        <thead className="bg-slate-200 border-b border-slate-300">
                          <tr className="divide-x divide-slate-300 text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                            <th className="px-2.5 py-2.5 text-center w-10 bg-slate-300/60">#</th>
                            <th className="px-3 py-2.5 w-32">Service Date</th>
                            <th className="px-3 py-2.5 w-36">Type</th>
                            <th className="px-3 py-2.5 min-w-[200px]">Notes</th>
                            <th className="px-3 py-2.5 w-36">Technician</th>
                            <th className="px-3 py-2.5 text-right w-28 bg-slate-300/40">Cost</th>
                            <th className="px-2.5 py-2.5 text-center w-28">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 bg-white text-xs">
                          {asset.maintenanceRecords.map((rec: any, index: number) => {
                            const isEven = index % 2 === 1;
                            return (
                              <tr 
                                key={rec.id} 
                                className={`divide-x divide-slate-200 transition-colors ${
                                  isEven ? 'bg-slate-50/70' : 'bg-white'
                                } hover:bg-blue-50/80`}
                              >
                                <td className="px-2.5 py-2 text-center font-mono text-[11px] font-bold text-slate-500 bg-slate-100/60">
                                  {index + 1}
                                </td>
                                <td className="px-3 py-2 whitespace-nowrap font-medium text-slate-900">
                                  {formatDate(rec.scheduledDate)}
                                </td>
                                <td className="px-3 py-2 font-bold text-blue-700">
                                  {rec.maintenanceType}
                                </td>
                                <td className="px-3 py-2 text-slate-600">
                                  {rec.notes || '-'}
                                </td>
                                <td className="px-3 py-2 text-slate-800">
                                  {rec.technicianName || '-'}
                                </td>
                                <td className="px-3 py-2 text-right font-mono font-bold text-slate-900">
                                  ₹{Number(rec.cost || 0).toLocaleString('en-IN')}
                                </td>
                                <td className="px-2.5 py-2 text-center whitespace-nowrap">
                                  <span className={`px-2 py-0.5 rounded-none text-[10px] font-bold uppercase tracking-wider border shadow-2xs ${
                                    rec.status === 'COMPLETED' 
                                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300' 
                                      : 'bg-amber-100 text-amber-800 border-amber-300'
                                  }`}>
                                    {rec.status}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="py-12 text-center text-slate-500 text-xs border border-slate-300 bg-white">
                      <Wrench className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      <p className="font-bold text-slate-700">No maintenance history recorded.</p>
                    </div>
                  )}
                </div>
              )}
             
              {/* TAB 3: AMC */}
              {activeTab === 'AMC' && (
                <div className="space-y-4 animate-in fade-in duration-200">
                  <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-300 border border-slate-300 bg-white rounded-none shadow-[0_2px_10px_rgba(0,0,0,0.04)] text-xs">
                    <div className="p-3">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-0.5">Current Provider</span>
                      <span className="text-xs font-bold text-slate-900">{asset?.amcVendor || 'Not Assigned'}</span>
                    </div>
                    <div className="p-3 bg-blue-50/40">
                      <span className="text-[10px] font-bold text-blue-700 uppercase tracking-widest block mb-0.5">Annual Cost</span>
                      <span className="text-xs font-black text-blue-900 font-mono">₹{Number(asset?.amcCost || 0).toLocaleString('en-IN')}</span>
                    </div>
                    <div className="p-3">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-0.5">Contract Start</span>
                      <span className="text-xs font-bold text-slate-900">{formatDate(asset?.amcStartDate)}</span>
                    </div>
                    <div className="p-3">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-0.5">Expiry Date</span>
                      <span className="text-xs font-bold text-rose-700">{formatDate(asset?.amcExpiryDate)}</span>
                    </div>
                  </div>

                  <div className="overflow-x-auto border border-slate-300 rounded-none shadow-[0_2px_10px_rgba(0,0,0,0.04)] bg-white">
                    <div className="bg-slate-200 px-4 py-2 border-b border-slate-300 flex items-center justify-between">
                      <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Renewal History Registry</h3>
                    </div>
                    <table className="w-full border-collapse text-left divide-x divide-slate-200">
                      <thead className="bg-slate-100 border-b border-slate-300">
                        <tr className="divide-x divide-slate-300 text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                          <th className="px-3 py-2 w-32">Date</th>
                          <th className="px-3 py-2">Previous Supplier</th>
                          <th className="px-3 py-2">New Supplier</th>
                          <th className="px-3 py-2 text-right w-28">Prev Cost</th>
                          <th className="px-3 py-2 text-right w-28">New Cost</th>
                          <th className="px-3 py-2 text-center w-32">Validity</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 bg-white text-xs">
                        {asset.auditLogs?.filter((l: any) => l.action === "AMC_UPDATED").map((log: any) => {
                          let details: any = {};
                          try { details = JSON.parse(log.details); } catch(e) {}
                          const prev = details.previous || {};
                          const curr = details.current || {};

                          return (
                            <tr key={log.id} className="divide-x divide-slate-200 hover:bg-slate-50/70 transition-colors">
                              <td className="px-3 py-2 font-bold text-slate-900">{formatDate(log.createdAt)}</td>
                              <td className="px-3 py-2 text-slate-500">{prev.amcVendor || '-'}</td>
                              <td className="px-3 py-2 font-bold text-slate-900">{curr.amcVendor || '-'}</td>
                              <td className="px-3 py-2 text-right text-slate-500 font-mono">₹{Number(prev.amcCost || 0).toLocaleString('en-IN')}</td>
                              <td className="px-3 py-2 text-right font-mono font-black text-emerald-700">₹{Number(curr.amcCost).toLocaleString('en-IN')}</td>
                              <td className="px-3 py-2 text-center font-bold text-slate-600">{formatDate(curr.amcExpiryDate)}</td>
                            </tr>
                          );
                        })}
                        {(!asset.auditLogs || asset.auditLogs.filter((l: any) => l.action === "AMC_UPDATED").length === 0) && (
                          <tr>
                            <td colSpan={6} className="py-8 text-center text-slate-400 italic">No renewal entries in system registry.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
        
        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-300 bg-slate-100/90 flex justify-between items-center flex-shrink-0">
          <div className="text-[11px] font-bold text-slate-600 flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
            <span>Created: {formatDate(asset?.createdAt)}</span>
            <span className="text-slate-300">|</span>
            <span className="font-mono text-slate-500">Registry Code: {asset?.assetCode}</span>
          </div>
          
          <div className="flex gap-2">
            <button 
              onClick={onCloseAction}
              className="px-4 py-1.5 text-xs font-bold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-200 border border-slate-300 rounded-none transition-colors shadow-2xs cursor-pointer"
            >
              Close
            </button>
            <button 
              onClick={handleDownload}
              disabled={isDownloading}
              className={`px-5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-none text-xs font-bold transition-all shadow-sm flex items-center gap-2 cursor-pointer ${isDownloading ? 'opacity-70 cursor-not-allowed' : ''}`}
            >
              {isDownloading ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Generating PDF...</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Report</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Hidden Full Report Template for PDF Download - Tally Style Ledger */}
      <div ref={fullReportRef} style={{ display: 'none' }} className="p-8 bg-white text-black font-sans text-xs leading-none">
        {/* Tally Header Section */}
        <div className="border border-black p-4 mb-4">
          <div className="flex justify-between items-start border-b border-black pb-4 mb-4">
            <div>
              <div className="text-xl font-black uppercase tracking-tight">HOSPITAL MANAGEMENT SYSTEMS</div>
              <div className="text-[10px] font-bold text-slate-600 mt-1">Infrastructure Intelligence & Asset Registry Division</div>
            </div>
            <div className="text-right">
              <div className="text-lg font-bold uppercase underline">Asset History Ledger</div>
              <div className="mt-1 font-mono">{formatDate(new Date())} to {formatDate(new Date())}</div>
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-8">
            <div className="space-y-1">
              <div className="flex justify-between"><span className="font-bold">Asset Name:</span> <span className="uppercase">{asset?.name}</span></div>
              <div className="flex justify-between"><span className="font-bold">Asset Code:</span> <span className="font-mono">{asset?.assetCode}</span></div>
              <div className="flex justify-between"><span className="font-bold">Current Status:</span> <span className="uppercase">{asset?.status}</span></div>
            </div>
            <div className="space-y-1 border-l border-black pl-8">
              <div className="flex justify-between"><span className="font-bold">Registry Date:</span> <span>{formatDate(asset?.purchaseDate)}</span></div>
              <div className="flex justify-between"><span className="font-bold">Primary Vendor:</span> <span className="uppercase">{asset?.supplier?.name || 'Internal'}</span></div>
              <div className="flex justify-between"><span className="font-bold">Capital Value:</span> <span className="font-bold">₹{Number(asset?.purchaseCost || 0).toLocaleString('en-IN')}</span></div>
            </div>
          </div>
        </div>

        {/* I. Procurement Section */}
        <div className="mb-6">
          <div className="bg-slate-100 border-x border-t border-black px-4 py-2 font-black uppercase tracking-widest text-[10px]">I. Procurement & Capital Details</div>
          <table className="w-full border-collapse border border-black">
            <tbody>
              <tr>
                <th className="w-[20%] border border-black p-2 text-left bg-slate-50 uppercase text-[9px]">Purchased On</th>
                <td className="w-[30%] border border-black p-2 font-bold">{formatDate(asset?.purchaseDate)}</td>
                <th className="w-[20%] border border-black p-2 text-left bg-slate-50 uppercase text-[9px]">Purchase Cost</th>
                <td className="w-[30%] border border-black p-2 font-bold">₹{Number(asset?.purchaseCost || 0).toLocaleString('en-IN')}</td>
              </tr>
              <tr>
                <th className="border border-black p-2 text-left bg-slate-50 uppercase text-[9px]">Supplier Name</th>
                <td className="border border-black p-2 font-bold uppercase">{asset?.supplier?.name || 'Internal'}</td>
                <th className="border border-black p-2 text-left bg-slate-50 uppercase text-[9px]">Warranty Exp.</th>
                <td className="border border-black p-2 font-bold">{formatDate(asset?.warrantyExpiryDate)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* II. Maintenance Ledger */}
        <div className="mb-6">
          <div className="bg-slate-100 border-x border-t border-black px-4 py-2 font-black uppercase tracking-widest text-[10px]">II. Maintenance & Service Ledger</div>
          <table className="w-full border-collapse border border-black text-[10px]">
            <thead>
              <tr className="bg-slate-50">
                <th className="border border-black p-2 text-left w-24 uppercase">Date</th>
                <th className="border border-black p-2 text-left w-20 uppercase">Type</th>
                <th className="border border-black p-2 text-left uppercase">Particulars / Service Description</th>
                <th className="border border-black p-2 text-left w-32 uppercase">Technician</th>
                <th className="border border-black p-2 text-right w-24 uppercase">Cost (INR)</th>
              </tr>
            </thead>
            <tbody>
              {asset?.maintenanceRecords?.length > 0 ? (
                asset.maintenanceRecords.map((rec: any) => (
                  <tr key={rec.id}>
                    <td className="border border-black p-2">{formatDate(rec.scheduledDate)}</td>
                    <td className="border border-black p-2 text-slate-500 font-bold">MAIN</td>
                    <td className="border border-black p-2 uppercase font-bold">{rec.maintenanceType} - <span className="normal-case font-normal text-slate-600">{rec.notes}</span></td>
                    <td className="border border-black p-2 uppercase">{rec.technicianName}</td>
                    <td className="border border-black p-2 text-right font-bold text-[11px] font-mono">₹{Number(rec.cost || 0).toLocaleString('en-IN')}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="border border-black p-8 text-center italic text-slate-400">No transactions recorded in maintenance ledger.</td>
                </tr>
              )}
            </tbody>
            {asset?.maintenanceRecords?.length > 0 && (
              <tfoot>
                <tr className="bg-slate-50 font-black">
                  <td colSpan={4} className="border border-black p-2 text-right">LEDGER TOTAL (MAINTENANCE):</td>
                  <td className="border border-black p-2 text-right text-[11px] font-mono">₹{asset.maintenanceRecords.reduce((acc: number, r: any) => acc + Number(r.cost || 0), 0).toLocaleString('en-IN')}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* III. AMC Renewal Ledger */}
        <div className="mb-8">
          <div className="bg-slate-100 border-x border-t border-black px-4 py-2 font-black uppercase tracking-widest text-[10px]">III. Contract Renewal History Ledger</div>
          <table className="w-full border-collapse border border-black text-[10px]">
            <thead>
              <tr className="bg-slate-50">
                <th className="border border-black p-2 text-left w-24 uppercase">Audit Date</th>
                <th className="border border-black p-2 text-left w-20 uppercase">Type</th>
                <th className="border border-black p-2 text-left uppercase">Renewal Details (Prev → New)</th>
                <th className="border border-black p-2 text-right w-24 uppercase">Contract Cost</th>
                <th className="border border-black p-2 text-right w-24 uppercase">Expiry Date</th>
              </tr>
            </thead>
            <tbody>
              {asset?.auditLogs?.filter((l: any) => l.action === "AMC_UPDATED").length > 0 ? (
                asset.auditLogs.filter((l: any) => l.action === "AMC_UPDATED").map((log: any) => {
                  let details: any = {};
                  try { details = JSON.parse(log.details); } catch(e) {}
                  const curr = details.current || {};
                  const prev = details.previous || {};
                  return (
                    <tr key={log.id}>
                      <td className="border border-black p-2">{formatDate(log.createdAt)}</td>
                      <td className="border border-black p-2 text-slate-500 font-bold">AMC</td>
                      <td className="border border-black p-2">
                        <span className="text-slate-400 uppercase">{prev.amcVendor || 'Initial'}</span>
                        <span className="mx-2 text-slate-300">→</span>
                        <span className="uppercase font-bold">{curr.amcVendor}</span>
                      </td>
                      <td className="border border-black p-2 text-right font-bold font-mono">₹{Number(curr.amcCost || 0).toLocaleString('en-IN')}</td>
                      <td className="border border-black p-2 text-right font-mono">{formatDate(curr.amcExpiryDate)}</td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="border border-black p-8 text-center italic text-slate-400">No transactions recorded in renewal ledger.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Formal Tally Style Footer */}
        <div className="mt-20">
          <div className="flex justify-between items-end border-t border-black pt-12">
            <div className="text-center w-48">
              <div className="border-t border-dotted border-black pt-2 text-[9px] font-bold uppercase">Prepared By</div>
              <div className="text-[8px] text-slate-400 mt-1 uppercase">Registry Clerk</div>
            </div>
            <div className="text-center italic text-slate-400 text-[9px] mb-2">This is a system-generated document and does not require a physical signature if verified online.</div>
            <div className="text-center w-64">
              <div className="border-t border-dotted border-black pt-2 text-[9px] font-bold uppercase tracking-widest">Authorised Signatory</div>
              <div className="text-[8px] text-slate-400 mt-1 uppercase tracking-widest leading-none">For Hospital Management Systems Intelligence Division</div>
            </div>
          </div>
          <div className="text-center mt-8 text-[8px] font-mono text-slate-400 uppercase tracking-widest">
            Registry Ref: HMS/LGR/{asset?.assetCode || 'SYS'}/{new Date().getFullYear()} • Page 1 of 1
          </div>
        </div>
      </div>
    </div>
  );
}
