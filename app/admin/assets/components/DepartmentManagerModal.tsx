"use client";

import { useState, useEffect } from "react";
import { X, Plus, Building2, Layers } from "lucide-react";
import ConfirmDialog from "@/app/components/ConfirmDialog";

interface DepartmentManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function DepartmentManagerModal({ isOpen, onClose }: DepartmentManagerModalProps) {
  const [departments, setDepartments] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newDepartmentName, setNewDepartmentName] = useState("");
  const [newDepartmentDesc, setNewDepartmentDesc] = useState("");

  const [alertDialog, setAlertDialog] = useState<{ isOpen: boolean; title: string; message: string }>({
    isOpen: false,
    title: "",
    message: "",
  });

  const fetchDepartments = async () => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/admin/departments");
      if (response.ok) {
        setDepartments(await response.json());
      }
    } catch (error) {
      console.error("Failed to fetch departments:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchDepartments();
    }
  }, [isOpen]);

  // Handle ESC key to close modal
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !alertDialog.isOpen) onClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isOpen, onClose, alertDialog.isOpen]);

  const handleAddDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDepartmentName.trim()) return;

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/admin/departments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newDepartmentName,
          description: newDepartmentDesc,
        }),
      });

      if (response.ok) {
        setNewDepartmentName("");
        setNewDepartmentDesc("");
        fetchDepartments();
      } else {
        const data = await response.json();
        setAlertDialog({
          isOpen: true,
          title: "Action Failed",
          message: data.error || "Failed to add department",
        });
      }
    } catch (error) {
      console.error("Error adding department:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-3 animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-100 rounded-none shadow-2xl border-2 border-slate-500 w-full max-w-4xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex justify-between items-center px-5 py-3 border-b border-slate-300 bg-white flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-slate-100 text-slate-800 border border-slate-300 rounded-none">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">Manage Departments</h2>
                <span className="bg-slate-800 text-white border border-slate-900 px-2 py-0.5 rounded-none text-[11px] font-bold">
                  {departments.length} Depts
                </span>
              </div>
              <p className="text-[11px] text-slate-600 font-medium">Hospital Clinical & Administrative Departments Register</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-none bg-white hover:bg-slate-200 text-slate-700 hover:text-slate-900 transition-colors flex items-center justify-center border border-slate-400 shadow-2xs group cursor-pointer"
            title="Close (Esc)"
          >
            <X className="w-4 h-4 group-hover:scale-110 transition-transform" />
          </button>
        </div>

        {/* Side-by-Side 2-Column Layout */}
        <div className="p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          {/* Left Column (5 Cols): Add New Department Form */}
          <div className="md:col-span-5 bg-white p-4 rounded-none border border-slate-300 shadow-2xs space-y-3">
            <div className="flex items-center gap-1.5 pb-2 border-b border-slate-200">
              <Plus className="w-3.5 h-3.5 text-slate-800" />
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Add New Department</h3>
            </div>
            
            <form onSubmit={handleAddDepartment} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Department Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g., Cardiology, Radiology, ICU"
                  required
                  value={newDepartmentName}
                  onChange={(e) => setNewDepartmentName(e.target.value)}
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-1 focus:ring-slate-800 focus:border-slate-800 placeholder:text-slate-400 shadow-2xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Description (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g., Inpatient cardiology & diagnostics"
                  value={newDepartmentDesc}
                  onChange={(e) => setNewDepartmentDesc(e.target.value)}
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-1 focus:ring-slate-800 focus:border-slate-800 placeholder:text-slate-400 shadow-2xs"
                />
              </div>
              <button
                type="submit"
                disabled={isSubmitting || !newDepartmentName.trim()}
                className="w-full inline-flex items-center justify-center gap-1.5 bg-slate-900 hover:bg-black text-white px-4 py-2 rounded-none text-xs font-bold uppercase tracking-wider transition-all shadow-2xs disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? (
                  <span>Saving...</span>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    <span>Save Department</span>
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Right Column (7 Cols): Existing Departments Registry Table */}
          <div className="md:col-span-7 bg-white rounded-none border border-slate-300 shadow-2xs overflow-hidden flex flex-col">
            <div className="px-3.5 py-2 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-slate-600" />
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Department Registry</h3>
              </div>
              <span className="text-[10px] font-bold text-slate-700 bg-slate-200 px-2 py-0.5 rounded-none border border-slate-300">
                {departments.length} Listed
              </span>
            </div>

            <div className="overflow-x-auto max-h-[310px] overflow-y-auto">
              <table className="w-full border-collapse text-left">
                <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
                  <tr className="divide-x divide-slate-200 text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                    <th className="px-2.5 py-1.5 text-center w-8 bg-slate-100">#</th>
                    <th className="px-3 py-1.5 min-w-[120px]">Department Name</th>
                    <th className="px-3 py-1.5 min-w-[160px]">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {isLoading ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-8 text-center text-slate-500">Loading departments...</td>
                    </tr>
                  ) : departments.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-8 text-center text-slate-500 font-medium">No departments registered.</td>
                    </tr>
                  ) : (
                    departments.map((dept, index) => (
                      <tr key={dept.id} className="divide-x divide-slate-100 hover:bg-slate-50 transition-colors">
                        <td className="px-2.5 py-2 text-center font-mono text-[11px] font-bold text-slate-500 bg-slate-50/50">
                          {index + 1}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <span className="font-bold text-slate-900">{dept.name}</span>
                        </td>
                        <td className="px-3 py-2 text-slate-600 text-[11px]">
                          {dept.description || <span className="text-slate-400 italic">No description</span>}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-2.5 bg-white border-t border-slate-300 flex justify-end items-center flex-shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-white hover:bg-slate-100 text-slate-800 border border-slate-400 rounded-none text-xs font-bold transition-all cursor-pointer shadow-2xs"
            title="Close (Esc)"
          >
            Close (Esc)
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
