"use client";

import { useState, useEffect } from "react";
import { X, ArrowRightLeft, User, Building2, Calendar, FileText, CheckCircle2, History, UserCheck, MoveRight, ClipboardList } from "lucide-react";
import ConfirmDialog from "@/app/components/ConfirmDialog";
import { formatDateTime } from "@/lib/utils/format";

interface AssignAssetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  asset: any;
}

export default function AssignAssetModal({ isOpen, onClose, onSuccess, asset: initialAsset }: AssignAssetModalProps) {
  const [asset, setAsset] = useState<any>(initialAsset);
  const [departments, setDepartments] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingData, setIsFetchingData] = useState(true);

  const [formData, setFormData] = useState({
    departmentId: initialAsset?.departmentId || "",
    assignedToEmployeeId: "",
    notes: "",
  });
  
  const [alertDialog, setAlertDialog] = useState<{ isOpen: boolean; title: string; message: string }>({
    isOpen: false,
    title: "",
    message: "",
  });

  useEffect(() => {
    if (isOpen) {
      const fetchData = async () => {
        setIsFetchingData(true);
        try {
          const [depRes, usrRes, assetRes] = await Promise.all([
            fetch("/api/admin/departments"),
            fetch("/api/employees?type=LAB_TECHNICIAN&status=ACTIVE&limit=1000"),
            fetch(`/api/admin/assets/${initialAsset.id}`)
          ]);
          
          if (depRes.ok) setDepartments(await depRes.json());
          if (usrRes.ok) {
            const res = await usrRes.json();
            if (res.success) {
              setUsers(Array.isArray(res.data) ? res.data : []);
            }
          }
          if (assetRes.ok) {
            const fullAsset = await assetRes.json();
            setAsset(fullAsset);
            setFormData(prev => ({
              ...prev,
              departmentId: fullAsset.departmentId || ""
            }));
          }
        } catch (error) {
          console.error("Failed to fetch assign data:", error);
        } finally {
          setIsFetchingData(false);
        }
      };
      fetchData();
    }
  }, [isOpen, initialAsset.id]);

  // Handle ESC key to close modal
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !alertDialog.isOpen) onClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isOpen, onClose, alertDialog.isOpen]);

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const response = await fetch(`/api/admin/assets/${asset.id}/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        onSuccess();
      } else {
        const data = await response.json();
        setAlertDialog({
          isOpen: true,
          title: "Assignment Failed",
          message: data.error || "Failed to assign asset",
        });
      }
    } catch (error) {
      console.error("Error assigning asset:", error);
      setAlertDialog({
        isOpen: true,
        title: "Error",
        message: "An unexpected error occurred while assigning the asset.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const activeAssignment = asset?.assignments?.find((a: any) => a.status === 'ACTIVE');
  // Filter only ASSIGNED and TRANSFERRED logs
  const transferLogs = asset?.auditLogs?.filter((log: any) => log.action === 'ASSIGNED' || log.action === 'TRANSFERRED') || [];

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[60] flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-100 rounded-none shadow-2xl w-full max-w-5xl flex flex-col overflow-hidden border-2 border-slate-500 my-auto"
      >
        {/* Compact Header */}
        <div className="flex justify-between items-center px-6 py-3.5 border-b border-slate-300 bg-white flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-slate-100 border border-slate-300 rounded-none flex items-center justify-center text-slate-800 shadow-2xs">
              <ArrowRightLeft className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 tracking-tight">
                {activeAssignment ? "Transfer Asset Control" : "Direct Asset Assignment"}
              </h2>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-[11px] font-bold text-slate-700 bg-slate-200 px-2 py-0.5 rounded-none border border-slate-300">Asset: {asset.assetCode || asset.name}</span>
                <span className="text-[11px] font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded-none border border-slate-300">SN: {asset.serialNumber || 'N/A'}</span>
              </div>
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

        <div className="p-4 bg-slate-100">
          {/* Dashboard Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            
            {/* Left Panel: Configuration (5 cols) */}
            <div className="lg:col-span-5 space-y-3">
              <div className="p-4 bg-white rounded-none border border-slate-300 shadow-2xs space-y-3">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider pb-2 border-b border-slate-200">
                  Target Custody Configuration
                </h4>
                
                <form id="assign-form" onSubmit={handleSubmit} className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-slate-700" />
                      Target Department <span className="text-rose-500">*</span>
                    </label>
                    <select
                      name="departmentId" value={formData.departmentId} onChange={handleChange}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-1 focus:ring-slate-800 shadow-2xs"
                      required
                    >
                      <option value="">Select Department...</option>
                      {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                  </div>
                  
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-slate-700" />
                      Responsible Custodian / Staff
                    </label>
                    <select
                      name="assignedToEmployeeId" value={formData.assignedToEmployeeId} onChange={handleChange}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-1 focus:ring-slate-800 shadow-2xs"
                    >
                      <option value="">No specific technician (Optional)</option>
                      {users && users.map(u => (
                        <option key={u.id} value={u.id}>
                          {u.firstName} {u.lastName} ({u.employeeCode})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                      <ClipboardList className="w-3.5 h-3.5 text-slate-700" />
                      Transfer Authorization Notes
                    </label>
                    <textarea
                      name="notes" value={formData.notes} onChange={handleChange} rows={2}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-1 focus:ring-slate-800 shadow-2xs resize-none placeholder:text-slate-400"
                      placeholder="Specify reason for department transfer or handling instructions..."
                    />
                  </div>
                </form>
              </div>
            </div>

            {/* Right Panel: Enhanced Audit Report (7 cols) */}
            <div className="lg:col-span-7 space-y-3">
              <div className="p-4 bg-white rounded-none border border-slate-300 shadow-2xs space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Asset Logistics Audit Trail</h4>
                  <span className="text-[11px] font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded-none border border-slate-300">
                    {transferLogs.length} Records
                  </span>
                </div>

                {isFetchingData ? (
                  <div className="flex flex-col items-center justify-center py-8 bg-slate-50 rounded-none border border-slate-300">
                    <div className="w-6 h-6 border-2 border-slate-800 border-t-transparent rounded-none animate-spin mb-2"></div>
                    <span className="text-xs font-bold text-slate-600">Retrieving Chain of Custody...</span>
                  </div>
                ) : (
                  <div className="bg-white border border-slate-300 rounded-none overflow-hidden shadow-2xs max-h-48 overflow-y-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200">
                          <th className="px-3 py-2 text-[10px] font-bold text-slate-600 uppercase tracking-wider">Date</th>
                          <th className="px-3 py-2 text-[10px] font-bold text-slate-600 uppercase tracking-wider">Event</th>
                          <th className="px-3 py-2 text-[10px] font-bold text-slate-600 uppercase tracking-wider">Details</th>
                          <th className="px-3 py-2 text-[10px] font-bold text-slate-600 uppercase tracking-wider">User</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {transferLogs.length > 0 ? (
                          transferLogs.map((log: any, idx: number) => {
                            const isTransfer = log.action === 'TRANSFERRED';
                            const detailsStr = log.details || '';
                            const currentMatch = detailsStr.match(/Current: (.*?)\./);
                            const prevMatch = detailsStr.match(/\(Prev: (.*?)\)/);
                            
                            const currentInfo = currentMatch ? currentMatch[1] : (isTransfer ? "New Assignment" : detailsStr);
                            const prevInfo = prevMatch ? prevMatch[1] : (isTransfer ? "Previously Assigned" : "Initial Record");

                            return (
                              <tr key={idx} className="hover:bg-slate-50 transition-colors">
                                <td className="px-3 py-2 whitespace-nowrap">
                                  <span className="text-[11px] font-bold text-slate-800">{formatDateTime(log.createdAt).split(' ')[0]}</span>
                                </td>
                                <td className="px-3 py-2">
                                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-none border ${
                                    isTransfer ? 'bg-amber-50 text-amber-900 border-amber-300' : 'bg-emerald-50 text-emerald-900 border-emerald-300'
                                  }`}>
                                    {log.action}
                                  </span>
                                </td>
                                <td className="px-3 py-2">
                                  <span className="text-xs font-semibold text-slate-800 truncate max-w-[160px] block" title={currentInfo}>
                                    {currentInfo}
                                  </span>
                                </td>
                                <td className="px-3 py-2">
                                  <span className="text-[11px] font-bold text-slate-700 uppercase">
                                    {log.user?.username || 'SYSTEM'}
                                  </span>
                                </td>
                              </tr>
                            );
                          })
                        ) : (
                          <tr>
                            <td colSpan={4} className="px-3 py-6 text-center text-slate-500 italic text-xs">
                              No logistics audit records available.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Global Action Footer */}
        <div className="px-6 py-3 border-t border-slate-300 bg-white flex justify-between items-center flex-shrink-0">
          <div className="flex items-center gap-3 text-slate-600 text-[11px] font-bold uppercase tracking-wider">
            <span className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-none bg-emerald-600"></div> System Active</span>
            <span className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-none bg-slate-700"></div> Audit Ready</span>
          </div>
          <div className="flex gap-2.5">
            <button
              type="button" onClick={onClose}
              className="px-4 py-1.5 font-bold text-slate-800 hover:bg-slate-100 bg-white border border-slate-400 rounded-none transition-all text-xs cursor-pointer shadow-2xs"
              disabled={isLoading}
              title="Close (Esc)"
            >
              Close (Esc)
            </button>
            <button
              type="submit" form="assign-form"
              className="px-6 py-1.5 bg-slate-900 hover:bg-black text-white font-bold rounded-none transition-all shadow-2xs disabled:opacity-50 text-xs flex items-center gap-1.5 cursor-pointer"
              disabled={isLoading || isFetchingData}
            >
              {isLoading ? (
                <>
                  <div className="w-3 h-3 border-2 border-white/20 border-t-white rounded-none animate-spin" />
                  Processing...
                </>
              ) : (activeAssignment ? "Execute Control Transfer" : "Confirm Assignment")}
            </button>
          </div>
        </div>
      </div>
      
      <ConfirmDialog
        isOpen={alertDialog.isOpen}
        title={alertDialog.title}
        message={alertDialog.message}
        onConfirm={() => setAlertDialog({ ...alertDialog, isOpen: false })}
        showCancel={false}
        confirmText="OK"
        isDestructive={false}
      />
    </div>
  );
}
