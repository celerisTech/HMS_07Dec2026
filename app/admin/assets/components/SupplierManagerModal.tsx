"use client";

import { useState, useEffect } from "react";
import { X, Search, Plus, Edit2, Trash2, Building2, User, Phone, Mail, Box, AlertCircle } from "lucide-react";
import ConfirmDialog from "@/app/components/ConfirmDialog";
import SupplierFormModal from "./SupplierFormModal";

interface SupplierManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SupplierManagerModal({ isOpen, onClose }: SupplierManagerModalProps) {
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState<any>(null);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);

  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    isDestructive: boolean;
  }>({
    isOpen: false,
    title: "",
    message: "",
    onConfirm: () => {},
    isDestructive: false,
  });

  const [alertDialog, setAlertDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
  }>({
    isOpen: false,
    title: "",
    message: "",
  });
  useEffect(() => {
    if (isOpen) {
      fetchSuppliers();
    }
  }, [isOpen]);
  // Handle ESC key to close modal
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isFormOpen && !confirmDialog.isOpen && !alertDialog.isOpen) onClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isOpen, onClose, isFormOpen, confirmDialog.isOpen, alertDialog.isOpen]);

  const fetchSuppliers = async (showLoading = true) => {
    if (showLoading) setIsLoading(true);
    try {
      const response = await fetch("/api/admin/suppliers");
      if (response.ok) {
        setSuppliers(await response.json());
      }
    } catch (error) {
      console.error("Error fetching suppliers:", error);
    } finally {
      if (showLoading) setIsLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    setConfirmDialog({
      isOpen: true,
      title: "Delete Supplier",
      message: "Are you sure you want to delete this supplier? This action cannot be undone.",
      isDestructive: true,
      onConfirm: async () => {
        setConfirmDialog(prev => ({ ...prev, isOpen: false }));
        setIsDeleting(id);
        try {
          const response = await fetch(`/api/admin/suppliers/${id}`, { method: "DELETE" });
          const data = await response.json();
          
          if (response.ok) {
            setSuppliers(prev => prev.filter(s => s.id !== id));
          } else {
            setAlertDialog({
              isOpen: true,
              title: "Delete Failed",
              message: data.error || "Failed to delete supplier",
            });
          }
        } catch (error) {
          console.error("Error deleting supplier:", error);
          setAlertDialog({
            isOpen: true,
            title: "Error",
            message: "An unexpected error occurred while deleting the supplier.",
          });
        } finally {
          setIsDeleting(null);
        }
      }
    });
  };

  const filteredSuppliers = suppliers.filter(s => 
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.contactPerson?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (!isOpen) return null;

  return (
    <>
      <div
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[60] flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200"
      >
        <div
          onClick={(e) => e.stopPropagation()}
        className="bg-slate-100 w-full max-w-5xl rounded-none shadow-2xl flex flex-col overflow-hidden border-2 border-slate-500 my-auto max-h-[88vh]"
      >
        {/* Compact Header */}
        <div className="px-6 py-3.5 border-b border-slate-300 flex justify-between items-center bg-white flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-slate-100 border border-slate-300 rounded-none flex items-center justify-center text-slate-800 shadow-2xs">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Ledger Directory</h2>
              <p className="text-[11px] text-slate-600 font-medium">Manage vendor, supplier, and AMC provider masters</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => {
                setSelectedSupplier(null);
                setIsFormOpen(true);
              }}
              className="flex items-center gap-1.5 bg-slate-900 text-white px-3.5 py-1.5 rounded-none text-xs font-bold hover:bg-black transition shadow-2xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Ledger</span>
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-none bg-white hover:bg-slate-100 text-slate-700 hover:text-slate-900 transition-colors flex items-center justify-center border border-slate-400 shadow-2xs group cursor-pointer"
              title="Close (Esc)"
            >
              <X className="w-4 h-4 group-hover:scale-110 transition-transform" />
            </button>
          </div>
        </div>

        {/* Compact Toolbar */}
        <div className="p-3 border-b border-slate-300 flex gap-3 items-center bg-slate-50 flex-shrink-0">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input 
              type="text" 
              placeholder="Search by name, contact person, or email..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-300 rounded-none text-xs text-slate-900 focus:outline-hidden focus:ring-1 focus:ring-slate-800 focus:border-slate-800 shadow-2xs placeholder:text-slate-400"
            />
          </div>
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase tracking-wider px-2 border border-slate-300 bg-white py-1">
            <Box className="w-3.5 h-3.5" />
            <span>{filteredSuppliers.length} Records</span>
          </div>
        </div>

        {/* Table Content */}
        <div className="flex-1 overflow-auto bg-white">
          {isLoading ? (
            <div className="py-16 flex items-center justify-center">
              <div className="w-7 h-7 border-2 border-slate-800 border-t-transparent rounded-none animate-spin"></div>
            </div>
          ) : filteredSuppliers.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-slate-500 py-12 px-6 text-center">
              <Building2 className="w-12 h-12 mb-2 opacity-30" />
              <p className="text-sm font-bold text-slate-700">No suppliers found</p>
              <p className="text-xs mt-0.5">Try adjusting your search query or create a new ledger.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-300 text-[10px] font-bold text-slate-700 uppercase tracking-wider z-10 shadow-2xs">
                <tr>
                  <th className="px-5 py-2.5">Supplier / Ledger</th>
                  <th className="px-5 py-2.5">Contact Details</th>
                  <th className="px-5 py-2.5">City & State</th>
                  <th className="px-5 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {filteredSuppliers.map((supplier) => (
                  <tr key={supplier.id} className="hover:bg-slate-50 transition-colors group">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-slate-100 border border-slate-300 rounded-none flex items-center justify-center font-bold text-slate-700 text-xs">
                           {supplier.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 text-xs uppercase">
                            {supplier.name}
                          </div>
                          <div className="text-[10px] text-slate-500 font-medium">
                            {supplier.entityType?.replace('_', ' ') || "Supplier"} • {supplier.accountCode || "No Code"}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <div className="space-y-0.5">
                        <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                          <User className="w-3 h-3 text-slate-500" />
                          <span>{supplier.contactPerson || "N/A"}</span>
                        </div>
                        <div className="text-[11px] text-slate-600 flex items-center gap-1.5">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{supplier.phone || "No phone"}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                       <div className="text-xs text-slate-800 font-medium">
                         {supplier.billingCity || "City N/A"}
                       </div>
                       <div className="text-[10px] text-slate-500 font-bold uppercase">
                         {supplier.billingState || "State N/A"}
                       </div>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button 
                          onClick={() => {
                            setSelectedSupplier(supplier);
                            setIsFormOpen(true);
                          }}
                          className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200 rounded-none transition-all cursor-pointer border border-transparent hover:border-slate-300"
                          title="Edit Supplier"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          onClick={() => handleDelete(supplier.id)}
                          disabled={isDeleting === supplier.id}
                          className="p-1.5 text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded-none transition-all disabled:opacity-50 cursor-pointer border border-transparent hover:border-rose-200"
                          title="Delete Supplier"
                        >
                          {isDeleting === supplier.id ? (
                            <div className="w-3.5 h-3.5 border-2 border-rose-500 border-t-transparent rounded-none animate-spin"></div>
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
      </div>

      {isFormOpen && (
        <SupplierFormModal 
          isOpen={isFormOpen}
          onClose={() => setIsFormOpen(false)}
          onSuccess={(saved) => {
            setIsFormOpen(false);
            if (saved && saved.id) {
              setSuppliers(prev => {
                const idx = prev.findIndex(s => s.id === saved.id);
                if (idx >= 0) {
                  const updated = [...prev];
                  updated[idx] = { ...updated[idx], ...saved };
                  return updated;
                }
                return [saved, ...prev];
              });
            }
            fetchSuppliers(false);
          }}
          supplier={selectedSupplier}
        />
      )}
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog(prev => ({ ...prev, isOpen: false }))}
        isDestructive={confirmDialog.isDestructive}
        confirmText="Delete"
      />

      <ConfirmDialog
        isOpen={alertDialog.isOpen}
        title={alertDialog.title}
        message={alertDialog.message}
        onConfirm={() => setAlertDialog(prev => ({ ...prev, isOpen: false }))}
        showCancel={false}
        confirmText="OK"
      />
    </>
  );
}
