"use client";

import { useState, useEffect } from "react";
import { X, Trash2 } from "lucide-react";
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

  // Handle ESC key to close modal
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !alertDialog.isOpen) onClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [onClose, alertDialog.isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (asset.status === 'IN_MAINTENANCE' || asset.assignments?.some((a:any) => a.status === 'ACTIVE')) {
       setAlertDialog({
         isOpen: true,
         title: "Cannot Dispose",
         message: "Cannot dispose an asset that is currently assigned or in maintenance. Please return or complete maintenance first.",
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

  return (
    <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md flex flex-col">
        <div className="flex justify-between items-center p-6 border-b border-slate-100">
          <h2 className="text-xl font-semibold text-red-600 flex items-center gap-2">
            <Trash2 className="w-5 h-5" />
            Dispose / Write-off Asset
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          <div className="mb-6 p-4 bg-red-50 rounded-lg border border-red-100 text-red-800 text-sm">
            <p className="font-medium mb-1">Warning: Irreversible Action</p>
            <p>You are about to permanently change the status of <strong>{asset.name}</strong> to OUT_OF_SERVICE and record its disposal. This action will release associated assignments but cannot be undone easily.</p>
          </div>

          <form id="dispose-form" onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Disposal Method *</label>
              <select
                name="method" required value={formData.method} onChange={handleChange}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
              >
                <option value="SCRAPPED">Scrapped (Destroyed)</option>
                <option value="SOLD">Sold</option>
                <option value="DONATED">Donated</option>
                <option value="RECYCLED">Recycled</option>
                <option value="RETURNED_TO_VENDOR">Returned to Vendor</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Disposal Date *</label>
                <input
                  type="date" name="date" required value={formData.date} onChange={handleChange}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Value Recovered ($)</label>
                <input
                  type="number" step="0.01" name="valueRecovered" value={formData.valueRecovered} onChange={handleChange}
                  placeholder="e.g. 500.00"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Reason for Disposal *</label>
              <input
                type="text" name="reason" required value={formData.reason} onChange={handleChange}
                placeholder="e.g., Broken beyond repair, Obsolete..."
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Additional Notes</label>
              <textarea
                name="notes" value={formData.notes} onChange={handleChange} rows={3}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                placeholder="Authorization details, destination..."
              />
            </div>
          </form>
        </div>

        <div className="p-6 border-t border-slate-100 bg-slate-50 flex justify-end gap-3 rounded-b-xl">
          <button
            type="button" onClick={onClose}
            className="px-4 py-2 font-medium text-slate-700 hover:bg-slate-200 bg-slate-100 rounded-lg transition-colors"
            disabled={isLoading}
          >
            Cancel
          </button>
          <button
            type="submit" form="dispose-form"
            className="px-6 py-2 bg-red-600 hover:bg-red-700 text-white font-medium rounded-lg transition-colors disabled:opacity-50"
            disabled={isLoading}
          >
            {isLoading ? "Processing..." : "Confirm Disposal"}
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
