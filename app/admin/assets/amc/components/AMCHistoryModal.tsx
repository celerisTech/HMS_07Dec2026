"use client";

import { useEffect, useState } from "react";
import { X, History } from "lucide-react";
import { formatDate, formatDateTime } from "@/lib/utils/format";

interface AMCHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  assetId: string;
  assetName: string;
}

export default function AMCHistoryModal({ isOpen, onClose, assetId, assetName }: AMCHistoryModalProps) {
  const [logs, setLogs] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (isOpen && assetId) {
      const fetchHistory = async () => {
        setIsLoading(true);
        try {
          const response = await fetch(`/api/admin/assets/${assetId}`);
          if (response.ok) {
            const data = await response.json();
            // Filter only AMC_UPDATED logs and sort by newest first
            const amcLogs = data.auditLogs
              .filter((log: any) => log.action === "AMC_UPDATED")
              .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
            
            setLogs(amcLogs);
          }
        } catch (error) {
          console.error("Error fetching AMC history:", error);
        } finally {
          setIsLoading(false);
        }
      };

      fetchHistory();
    }
  }, [isOpen, assetId]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl flex flex-col overflow-hidden max-h-[85vh]">
        <div className="flex justify-between items-center p-5 border-b border-slate-100 bg-slate-50 flex-shrink-0">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <History className="w-5 h-5 text-indigo-500" />
            AMC Renewal History
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 flex-1 overflow-y-auto">
          <div className="mb-6 pb-4 border-b border-slate-100 flex items-end justify-between">
            <div>
              <p className="text-sm text-slate-500 mb-1">Asset</p>
              <p className="font-bold text-slate-800 text-lg">{assetName}</p>
            </div>
            <span className="text-xs font-medium bg-indigo-100 text-indigo-800 px-3 py-1 rounded-full">
              {logs.length} Records Found
            </span>
          </div>

          {isLoading ? (
            <div className="py-12 flex justify-center items-center text-slate-400">
               <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500 mr-3"></div>
               Loading history...
            </div>
          ) : logs.length === 0 ? (
            <div className="py-12 text-center text-slate-400">
              <History className="w-12 h-12 mx-auto mb-3 opacity-20" />
              <p>No AMC renewal history found for this asset.</p>
            </div>
          ) : (
             <div className="space-y-4">
              {logs.map((log) => {
                const details = JSON.parse(log.details);
                const prev = details.previous;
                const curr = details.current;

                return (
                  <div key={log.id} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="bg-slate-50 border-b border-slate-100 p-3 px-4 flex justify-between items-center">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Renewal Date</span>
                      <span className="text-sm font-semibold text-slate-700">
                        {formatDateTime(log.createdAt)}
                      </span>
                    </div>
                    
                    <div className="p-4 grid grid-cols-2 gap-6 relative">
                       {/* Connection Line */}
                      <div className="absolute left-1/2 top-4 bottom-4 w-px bg-slate-200 -translate-x-1/2"></div>
                      <div className="absolute left-1/2 top-1/2 w-8 h-8 bg-white border border-slate-200 rounded-full -translate-x-1/2 -translate-y-1/2 flex items-center justify-center shadow-sm">
                        <History className="w-4 h-4 text-slate-400" />
                      </div>

                      <div className="pr-4">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-3">Previous State</p>
                        {prev.amcVendor ? (
                           <div className="space-y-3">
                              <div>
                                <p className="text-xs text-slate-500">Vendor</p>
                                <p className="text-sm font-semibold text-slate-700">{prev.amcVendor}</p>
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <p className="text-xs text-slate-500">Duration</p>
                                  <p className="text-xs font-medium text-slate-600">
                                     {formatDate(prev.amcStartDate)} <br/>
                                     to {formatDate(prev.amcExpiryDate)}
                                  </p>
                                </div>
                                <div>
                                   <p className="text-xs text-slate-500">Cost</p>
                                   <p className="text-sm font-semibold text-slate-700">₹{Number(prev.amcCost).toLocaleString('en-IN')}</p>
                                </div>
                              </div>
                           </div>
                        ) : (
                          <div className="h-full flex items-center justify-center text-sm italic text-slate-400 py-6">
                            No Previous AMC Record
                          </div>
                        )}
                      </div>

                      <div className="pl-4">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-indigo-500 mb-3">New Contract</p>
                        <div className="space-y-3">
                           <div>
                             <p className="text-xs text-slate-500">Vendor</p>
                             <p className="text-sm font-bold text-slate-900">{curr.amcVendor}</p>
                           </div>
                           <div className="grid grid-cols-2 gap-2">
                             <div>
                               <p className="text-xs text-slate-500">Duration</p>
                               <p className="text-xs font-semibold text-slate-800">
                                  {formatDate(curr.amcStartDate)} <br/>
                                  to {formatDate(curr.amcExpiryDate)}
                               </p>
                             </div>
                             <div>
                                <p className="text-xs text-slate-500">Cost</p>
                                <p className="text-sm font-bold text-indigo-600">₹{Number(curr.amcCost).toLocaleString('en-IN')}</p>
                             </div>
                           </div>
                        </div>
                      </div>
                    </div>
                    {curr.amcNotes && (
                      <div className="bg-slate-50 p-3 px-4 border-t border-slate-100">
                        <p className="text-xs font-medium text-slate-500 italic">Notes: {curr.amcNotes}</p>
                      </div>
                    )}
                  </div>
                );
              })}
             </div>
          )}
        </div>
      </div>
    </div>
  );
}
