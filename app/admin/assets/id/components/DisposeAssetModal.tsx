"use client";

import { useState } from "react";
import { X, Trash2, Calendar, FileText, AlertTriangle, ShieldCheck, Banknote } from "lucide-react";
import ConfirmDialog from "@/app/components/ConfirmDialog";

interface DisposeAssetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  asset: any;
}

export default function DisposeAssetModal({ isOpen, onClose, onSuccess, asset }: DisposeAssetModalProps) {
  const [isLoading, setIsLoading] = useState(false);

  const [formData, setFormData] = useState({
    method: "SCRAPPED", // SCRAPPED, SOLD, DONATED, RECYCLED
    date: new Date().toISOString().split('T')[0],
    reason: "",
    valueRecovered: "",
    notes: "",
  });

  const [alertDialog, setAlertDialog] = useState<{ isOpen: boolean; title: string; message: string }>({
    isOpen: false,
    title: "",
    message: "",
  });

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement | HTMLTextAreaElement | HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // MAINTENANCE block remains as it's a critical safety check, 
    // but ASSIGNMENT check is removed because backend handles auto-recall.
    if (asset.status === 'IN_MAINTENANCE') {
       setAlertDialog({
         isOpen: true,
         title: "Maintenance In Progress",
         message: "This asset is currently undergoing maintenance. Please complete or cancel the maintenance record before disposal.",
       });
       return;
    }

    setIsLoading(true);

    try {
      const response = await fetch(`/api/admin/assets/${asset.id}/dispose`, {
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
          title: "Disposal Failed",
          message: data.error || "Failed to dispose asset",
        });
      }
    } catch (error) {
      console.error("Error disposing asset:", error);
      setAlertDialog({
        isOpen: true,
        title: "Error",
        message: "An unexpected error occurred while disposing the asset.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  const hasActiveAssignments = asset.assignments?.some((a: any) => a.status === 'ACTIVE');

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[60] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200 border border-slate-200">
        
        {/* Header */}
        <div className="flex justify-between items-center px-8 py-5 border-b border-red-50 bg-red-50/10">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-red-600 rounded-xl text-white shadow-lg shadow-red-200">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-800 tracking-tight">Dispose Asset</h2>
              <p className="text-[10px] text-red-500 font-bold uppercase tracking-widest">Final Lifecycle Action</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full transition-all text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-8 space-y-8">
          {/* Risk Warning */}
          <div className="p-5 bg-red-50 border border-red-100 rounded-2xl relative overflow-hidden group">
            <div className="absolute right-0 top-0 p-3 opacity-5 pointer-events-none">
                <AlertTriangle className="w-20 h-20 text-red-600" />
            </div>
            <h3 className="text-xs font-black text-red-600 uppercase tracking-widest mb-2 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" />
              Critical Authorization Required
            </h3>
            <p className="text-sm font-medium text-red-800/80 leading-relaxed">
              You are terminating the lifecycle of <strong>{asset.name}</strong>. 
              {hasActiveAssignments && (
                <span className="block mt-2 font-bold underline">Note: Active assignments will be automatically revoked and closed.</span>
              )}
            </p>
          </div>

          <form id="dispose-form" onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-tighter flex items-center gap-2">
                  <FileText className="w-3 h-3 text-red-500" />
                  Disposal Method
                </label>
                <select
                  name="method" required value={formData.method} onChange={handleChange}
                  className="w-full px-4 py-2.5 bg-slate-50 border-2 border-slate-100 rounded-xl focus:border-red-500 focus:bg-white transition-all outline-none text-sm font-bold text-slate-700 shadow-sm"
                >
                  <option value="SCRAPPED">Scrapped (Destroyed)</option>
                  <option value="SOLD">Sold / Auctioned</option>
                  <option value="DONATED">Donated</option>
                  <option value="RECYCLED">Recycled</option>
                  <option value="RETURNED_TO_VENDOR">Returned to Vendor</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-tighter flex items-center gap-2">
                  <Calendar className="w-3 h-3 text-red-500" />
                  Disposal Date
                </label>
                <input
                  type="date" name="date" required value={formData.date} onChange={handleChange}
                  className="w-full px-4 py-2.5 bg-slate-50 border-2 border-slate-100 rounded-xl focus:border-red-500 focus:bg-white transition-all outline-none text-sm font-bold text-slate-700 shadow-sm"
                />
              </div>
            </div>

            <div className="space-y-2">
               <label className="text-[11px] font-black text-slate-500 uppercase tracking-tighter flex items-center gap-2">
                  <Banknote className="w-3 h-3 text-red-500" />
                  Reason for Disposal
                </label>
                <input
                  type="text" name="reason" required value={formData.reason} onChange={handleChange}
                  className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl focus:border-red-500 focus:bg-white transition-all outline-none text-sm font-semibold text-slate-700 shadow-sm"
                  placeholder="e.g. End of useful life, significant damage..."
                />
            </div>

            <div className="space-y-2">
               <label className="text-[11px] font-black text-slate-500 uppercase tracking-tighter flex items-center gap-2">
                  <AlertTriangle className="w-3 h-3 text-red-500" />
                  Authorization Notes
                </label>
                <textarea
                  name="notes" value={formData.notes} onChange={handleChange} rows={3}
                  className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl focus:border-red-500 focus:bg-white transition-all outline-none text-sm font-medium text-slate-600 resize-none shadow-sm"
                  placeholder="Enter any additional authorization details or destination Info..."
                />
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="p-8 border-t border-slate-100 bg-slate-50/50 flex justify-end gap-4">
          <button
            type="button" onClick={onClose}
            className="px-8 py-3 font-black text-slate-500 hover:bg-slate-200 bg-slate-100 rounded-2xl transition-all text-xs uppercase tracking-widest"
            disabled={isLoading}
          >
            Cancel
          </button>
          <button
            type="submit" form="dispose-form"
            className="px-10 py-3 bg-red-600 hover:bg-red-700 text-white font-black rounded-2xl transition-all shadow-xl shadow-red-200 disabled:opacity-50 text-xs uppercase tracking-widest flex items-center gap-2"
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <div className="w-3 h-3 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                Processing...
              </>
            ) : "Confirm Disposal"}
          </button>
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
