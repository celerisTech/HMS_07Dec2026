"use client";

import { useState, useEffect } from "react";
import { X, Search, ChevronDown, Plus } from "lucide-react";
import ConfirmDialog from "@/app/components/ConfirmDialog";
import SupplierFormModal from "../../components/SupplierFormModal";

interface ServiceCompany {
  id: string;
  name: string;
  parentOrganization?: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  billingAddress?: string;
}

interface MaintenanceFormModalProps {
  isOpen: boolean;
  onCloseAction: () => void;
  onSuccessAction: () => void;
  assetId: string;
  record?: any;
}

export default function MaintenanceFormModal({ isOpen, onCloseAction, onSuccessAction, assetId, record }: MaintenanceFormModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [companies, setCompanies] = useState<ServiceCompany[]>([]);
  const [showCompanyList, setShowCompanyList] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [isAddingCompany, setIsAddingCompany] = useState(false);
  
  const [alertDialog, setAlertDialog] = useState<{ isOpen: boolean; title: string; message: string }>({
    isOpen: false,
    title: "",
    message: "",
  });

  // Close on Escape key
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen && !isLoading) {
        onCloseAction();
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isOpen, onCloseAction, isLoading]);

  const [formData, setFormData] = useState({
    maintenanceType: record?.maintenanceType || "PREVENTIVE",
    status: record?.status || "SCHEDULED",
    priority: record?.priority || "MEDIUM",
    scheduledDate: record?.scheduledDate ? new Date(record.scheduledDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
    completedDate: record?.completedDate ? new Date(record.completedDate).toISOString().split('T')[0] : "",
    cost: record?.cost || "",
    nextDueDate: record?.nextDueDate ? new Date(record.nextDueDate).toISOString().split('T')[0] : "",
    notes: record?.notes || "",
    serviceCompanyId: record?.serviceCompanyId || "",
    servicingCompany: record?.serviceCompany?.name || "", // UI name
    technicianName: record?.technicianName || "",
    technicianContact: record?.technicianContact || "",
  });

  useEffect(() => {
    if (isOpen) {
      fetchCompanies();
    }
  }, [isOpen]);

  const fetchCompanies = async () => {
    try {
      const response = await fetch("/api/admin/suppliers?entityType=SERVICE_PROVIDER");
      if (response.ok) {
        const data = await response.json();
        setCompanies(data);
      }
    } catch (error) {
      console.error("Error fetching companies:", error);
    }
  };

  useEffect(() => {
    if (record) {
      setFormData({
        maintenanceType: record.maintenanceType,
        status: record.status,
        priority: record.priority,
        scheduledDate: record.scheduledDate ? new Date(record.scheduledDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
        completedDate: record.completedDate ? new Date(record.completedDate).toISOString().split('T')[0] : "",
        cost: record.cost || "",
        nextDueDate: record.nextDueDate ? new Date(record.nextDueDate).toISOString().split('T')[0] : "",
        notes: record.notes || "",
        serviceCompanyId: record.serviceCompanyId || "",
        servicingCompany: record.serviceCompany?.name || "",
        technicianName: record.technicianName || "",
        technicianContact: record.technicianContact || "",
      });
      setSearchTerm(record.serviceCompany?.name || "");
    } else {
      setFormData({
        maintenanceType: "PREVENTIVE",
        status: "SCHEDULED",
        priority: "MEDIUM",
        scheduledDate: new Date().toISOString().split('T')[0],
        completedDate: "",
        cost: "",
        nextDueDate: "",
        notes: "",
        serviceCompanyId: "",
        servicingCompany: "",
        technicianName: "",
        technicianContact: "",
      });
      setSearchTerm("");
    }
  }, [record, isOpen]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    
    setFormData((prev) => {
      const newData = { ...prev, [name]: value };
      
      // Auto-fill/clear completed date based on status transition
      if (name === "status") {
        if (value === "COMPLETED" && !prev.completedDate) {
          newData.completedDate = new Date().toISOString().split('T')[0];
        } else if (value === "SCHEDULED" || value === "IN_PROGRESS") {
          newData.completedDate = "";
        }
      }
      
      return newData;
    });
  };

  const handleSelectCompany = (company: ServiceCompany) => {
    setFormData((prev) => ({
      ...prev,
      serviceCompanyId: company.id,
      servicingCompany: company.name,
      technicianName: company.contactPerson || "",
      technicianContact: company.phone || company.email || "",
    }));
    setSearchTerm(company.name);
    setShowCompanyList(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const url = `/api/admin/assets/${assetId}/maintenance`;
      const method = record ? "PATCH" : "POST";
      const payload = {
        ...formData,
        scheduledDate: formData.scheduledDate || (formData.completedDate ? formData.completedDate : new Date().toISOString().split('T')[0]),
        ...(record ? { id: record.id } : {})
      };

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        onSuccessAction();
      } else {
        const data = await response.json();
        setAlertDialog({
          isOpen: true,
          title: "Maintenance Log Failed",
          message: data.error || "Failed to log maintenance record",
        });
      }
    } catch (error) {
      console.error("Error logging maintenance:", error);
      setAlertDialog({
        isOpen: true,
        title: "Error",
        message: "An unexpected error occurred while logging maintenance.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const filteredCompanies = companies.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.parentOrganization?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isLoading) onCloseAction();
      }}
    >
      <SupplierFormModal 
        isOpen={isAddingCompany} 
        onClose={() => setIsAddingCompany(false)} 
        onSuccess={(newSup) => {
          setCompanies(prev => [newSup, ...prev]);
          handleSelectCompany(newSup);
          setIsAddingCompany(false);
        }} 
      />

      <div className="bg-white rounded-none shadow-xl w-full max-w-lg flex flex-col relative max-h-[92vh] overflow-hidden">

        <div className="flex justify-between items-center px-5 py-2.5 border-b border-slate-100 flex-shrink-0">
          <h2 className="text-base font-semibold text-slate-800">{record ? "Update Maintenance" : "Log Maintenance"}</h2>
          <button 
            type="button"
            onClick={onCloseAction} 
            disabled={isLoading}
            className="text-slate-400 hover:text-slate-600 transition-colors p-1"
            title="Close Modal (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1">
          <form id="maintenance-form" onSubmit={handleSubmit} className="space-y-4">
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Type *</label>
                <select
                  name="maintenanceType" 
                  required 
                  value={formData.maintenanceType} 
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-slate-200 rounded-none focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                >
                  <option value="PREVENTIVE">Preventive</option>
                  <option value="REPAIR">Repair</option>
                  <option value="CALIBRATION">Calibration</option>
                  <option value="INSPECTION">Inspection</option>
                  <option value="UPGRADE">Upgrade</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Status *</label>
                <select
                  name="status" 
                  required 
                  value={formData.status} 
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-slate-200 rounded-none focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                >
                  <option value="SCHEDULED">Scheduled</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Priority</label>
                <select
                  name="priority" 
                  value={formData.priority} 
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-slate-200 rounded-none focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="CRITICAL">Critical</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Cost (₹)</label>
                <input
                  type="number" 
                  step="0.01" 
                  name="cost" 
                  value={formData.cost} 
                  onChange={handleChange}
                  placeholder="0.00"
                  className="w-full px-3 py-2 border border-slate-200 rounded-none focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Completed Date</label>
                <input
                  type="date" 
                  name="completedDate" 
                  value={formData.completedDate} 
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-slate-200 rounded-none focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm disabled:bg-slate-50 disabled:text-slate-400"
                  disabled={formData.status === "SCHEDULED"}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-indigo-700 mb-1">Next Due Date</label>
                <input
                  type="date" 
                  name="nextDueDate" 
                  value={formData.nextDueDate} 
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-indigo-200 rounded-none focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-indigo-50/30 text-sm"
                />
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <h3 className="text-sm font-semibold text-slate-800 mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-blue-500 rounded-none"></span>
                  Provider Information
                </div>
                {!isAddingCompany && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingCompany(true);
                      setShowCompanyList(false);
                    }}
                    className="text-[10px] font-bold text-blue-600 uppercase hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Quick Add
                  </button>
                )}
              </h3>
              
              <div className="relative mb-4">
                <label className="block text-sm font-medium text-slate-700 mb-1">Servicing Company</label>
                <div className="relative">
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      setShowCompanyList(true);
                      if (e.target.value === "") {
                        setFormData(prev => ({ ...prev, serviceCompanyId: "", servicingCompany: "" }));
                      }
                    }}
                    onFocus={() => setShowCompanyList(true)}
                    placeholder="Search or select company..."
                    className="w-full pl-9 pr-10 py-2 border border-slate-200 rounded-none focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  />
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer" onClick={() => setShowCompanyList(!showCompanyList)} />
                </div>

                {showCompanyList && (
                  <div className="absolute z-10 w-full mt-1 bg-white border border-slate-200 rounded-none shadow-lg max-h-48 overflow-y-auto">
                    {filteredCompanies.length > 0 ? (
                      filteredCompanies.map((company) => (
                        <div
                          key={company.id}
                          className="px-4 py-2 hover:bg-slate-50 cursor-pointer border-b border-slate-50 last:border-0"
                          onClick={() => handleSelectCompany(company)}
                        >
                          <div className="text-sm font-medium text-slate-800">{company.name}</div>
                          {company.parentOrganization && (
                            <div className="text-xs text-slate-500">Parent: {company.parentOrganization}</div>
                          )}
                        </div>
                      ))
                    ) : (
                      <div className="px-4 py-3 text-sm text-slate-500 text-center italic">
                        {searchTerm ? (
                          <div className="flex flex-col gap-2">
                             <span>No matches found.</span>
                             <button
                               onClick={() => {
                                 setIsAddingCompany(true);
                                 setShowCompanyList(false);
                               }}
                               className="text-blue-600 font-bold hover:underline"
                             >
                               Create "{searchTerm}"?
                             </button>
                          </div>
                        ) : "No matches found."}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Technician Name</label>
                  <input
                    type="text" 
                    name="technicianName" 
                    value={formData.technicianName} 
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-slate-200 rounded-none focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                    placeholder="e.g. John Doe"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Technician Contact</label>
                  <input
                    type="text" 
                    name="technicianContact" 
                    value={formData.technicianContact} 
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-slate-200 rounded-none focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                    placeholder="Phone or Email"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Notes</label>
              <textarea
                name="notes" 
                value={formData.notes} 
                onChange={handleChange} 
                rows={3}
                placeholder="Details of work performed or issues found..."
                className="w-full px-3 py-2 border border-slate-200 rounded-none focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              />
            </div>

          </form>
        </div>

        <div className="p-5 border-t border-slate-100 bg-slate-50 flex justify-end gap-3 rounded-none flex-shrink-0">
          <button
            type="button"
            onClick={onCloseAction}
            className="px-4 py-2 font-medium text-slate-700 hover:bg-slate-200 bg-slate-100 rounded-none transition-colors cursor-pointer"
            disabled={isLoading}
          >
            Cancel
          </button>
          <button
            type="submit"
            form="maintenance-form"
            className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-none transition-colors disabled:opacity-50 cursor-pointer"
            disabled={isLoading}
          >
            {isLoading ? "Saving..." : "Save Record"}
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
