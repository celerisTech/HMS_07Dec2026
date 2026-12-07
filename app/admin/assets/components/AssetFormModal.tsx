"use client";

import { useState, useEffect } from "react";
import {
  X,
  Package,
  FileText,
  Plus,
  Search,
  Building2,
  MapPin,
  ShieldCheck,
  Calendar,
  IndianRupee,
  Check,
  ChevronRight,
  ChevronLeft,
  Tag,
  Sliders,
  Sparkles,
  Info,
  CheckCircle2,
  AlertCircle,
  Layers
} from "lucide-react";
import ConfirmDialog from "@/app/components/ConfirmDialog";
import SupplierFormModal from "./SupplierFormModal";

interface AssetFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  asset?: any;
  onManageCategories?: () => void;
  initialStep?: number;
  onRefresh?: () => void;
}

export default function AssetFormModal({
  isOpen,
  onClose,
  onSuccess,
  asset,
  onManageCategories,
  initialStep = 1,
  onRefresh
}: AssetFormModalProps) {
  const [categories, setCategories] = useState<any[]>([]);
  const [subcategories, setSubcategories] = useState<any[]>([]);
  const [itemTypes, setItemTypes] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);
  const [wards, setWards] = useState<any[]>([]);
  const [selectedWardId, setSelectedWardId] = useState("");
  const [selectedRoomId, setSelectedRoomId] = useState("");
  const [selectedBedId, setSelectedBedId] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [currentStep, setCurrentStep] = useState(initialStep);

  const [alertDialog, setAlertDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
  }>({
    isOpen: false,
    title: "",
    message: "",
  });

  // Reset currentStep when modal opens
  useEffect(() => {
    if (isOpen) {
      setCurrentStep(initialStep);
    }
  }, [isOpen]);

  const [formData, setFormData] = useState({
    name: asset?.name || "",
    assetCode: asset?.assetCode || "",
    categoryId: asset?.categoryId || "",
    subCategoryId: asset?.subCategoryId || "",
    itemTypeId: asset?.itemTypeId || "",
    departmentId: asset?.departmentId || "",
    manufacturer: asset?.manufacturer || "",
    model: asset?.model || "",
    serialNumber: asset?.serialNumber || "",
    status: asset?.status || "ACTIVE",
    location: asset?.location || "",
    purchaseDate: asset?.purchaseDate ? new Date(asset.purchaseDate).toISOString().split('T')[0] : "",
    purchaseCost: asset?.purchaseCost || "",
    salvageValue: asset?.salvageValue || "",
    depreciationMethod: asset?.depreciationMethod || "STRAIGHT_LINE",
    supplierId: asset?.supplierId || "",
    warrantyExpiryDate: asset?.warrantyExpiryDate ? new Date(asset.warrantyExpiryDate).toISOString().split('T')[0] : "",
    expectedLifeYears: asset?.expectedLifeYears || "",
    depreciationPercentage: asset?.depreciationPercentage || "",
    notes: asset?.notes || "",
    version: asset?.version || 1,
    wardId: asset?.wardId || "",
    roomId: asset?.roomId || "",
    bedId: asset?.bedId || "",
    // AMC Info
    underAMC: asset?.underAMC || false,
    amcVendor: asset?.amcVendor || "",
    amcStartDate: asset?.amcStartDate ? new Date(asset.amcStartDate).toISOString().split('T')[0] : "",
    amcExpiryDate: asset?.amcExpiryDate ? new Date(asset.amcExpiryDate).toISOString().split('T')[0] : "",
    amcCost: asset?.amcCost || "",
    amcNotes: asset?.amcNotes || "",
  });

  // Sync with asset prop changes
  useEffect(() => {
    if (asset && isOpen) {
      setFormData(prev => ({
        ...prev,
        version: asset.version,
        name: asset.name || "",
        assetCode: asset.assetCode || "",
        wardId: asset.wardId || "",
        roomId: asset.roomId || "",
        bedId: asset.bedId || "",
        underAMC: asset.underAMC || false,
        amcVendor: asset.amcVendor || "",
        amcStartDate: asset.amcStartDate ? new Date(asset.amcStartDate).toISOString().split('T')[0] : "",
        amcExpiryDate: asset.amcExpiryDate ? new Date(asset.amcExpiryDate).toISOString().split('T')[0] : "",
        amcCost: asset.amcCost || "",
      }));
      if (asset.wardId) setSelectedWardId(asset.wardId);
      if (asset.roomId) setSelectedRoomId(asset.roomId);
      if (asset.bedId) setSelectedBedId(asset.bedId);
    }
  }, [asset, isOpen]);

  useEffect(() => {
    const fetchSelectData = async () => {
      try {
        const [catRes, depRes, locRes, subRes, itemRes, supRes] = await Promise.all([
          fetch("/api/admin/asset-categories"),
          fetch("/api/admin/departments"),
          fetch("/api/admin/locations"),
          fetch("/api/admin/asset-subcategories"),
          fetch("/api/admin/asset-item-types"),
          fetch("/api/admin/suppliers?entityType=SUPPLIER")
        ]);
        if (catRes.ok) setCategories(await catRes.json());
        if (depRes.ok) setDepartments(await depRes.json());
        if (locRes.ok) setWards(await locRes.json());
        if (subRes.ok) setSubcategories(await subRes.json());
        if (itemRes.ok) setItemTypes(await itemRes.json());
        if (supRes.ok) setSuppliers(await supRes.json());
      } catch (error) {
        console.error("Failed to fetch form data:", error);
      }
    };
    fetchSelectData();
  }, []);

  // Handle ESC key to go back to previous step or close modal
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSupplierModalOpen && !alertDialog.isOpen) {
        e.preventDefault();
        if (currentStep > 1) {
          setCurrentStep(prev => Math.max(prev - 1, 1));
        } else {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isOpen, onClose, isSupplierModalOpen, alertDialog.isOpen, currentStep]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      const newState = { ...prev, [name]: value };

      if (name === "expectedLifeYears" && value) {
        const years = parseFloat(value);
        if (years > 0) {
          newState.depreciationPercentage = (100 / years).toFixed(2);
        }
      } else if (name === "depreciationPercentage" && value) {
        const percentage = parseFloat(value);
        if (percentage > 0) {
          newState.expectedLifeYears = Math.round(100 / percentage).toString();
        }
      }

      return newState;
    });
  };

  // Build location string automatically
  useEffect(() => {
    let newLocation = "";
    if (selectedWardId) {
      const w = wards.find(w => w.id === selectedWardId);
      if (w) {
        newLocation += w.wardName;

        if (selectedRoomId) {
          const r = w.rooms?.find((r: any) => r.id === selectedRoomId);
          if (r) {
            newLocation += ` - Room ${r.roomNumber}`;

            if (selectedBedId) {
              const b = r.beds?.find((b: any) => b.id === selectedBedId);
              if (b) newLocation += ` (Bed ${b.bedNumber})`;
            }
          }
        }
      }
    }
    setFormData(prev => ({
      ...prev,
      location: newLocation,
      wardId: selectedWardId,
      roomId: selectedRoomId,
      bedId: selectedBedId
    }));
  }, [selectedWardId, selectedRoomId, selectedBedId, wards]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (currentStep < 4) {
      nextStep();
      return;
    }

    setIsLoading(true);

    try {
      const url = asset ? `/api/admin/assets/${asset.id}` : `/api/admin/assets`;
      const method = asset ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        onSuccess();
      } else {
        const data = await response.json();
        if (response.status === 409) {
          setAlertDialog({
            isOpen: true,
            title: "Data Conflict",
            message: "This asset was modified by another process. The form has been synchronized, please try saving again.",
          });
          if (onRefresh) onRefresh();
        } else {
          setAlertDialog({
            isOpen: true,
            title: "Save Failed",
            message: data.error || "Failed to save asset",
          });
        }
      }
    } catch (error) {
      console.error("Error saving asset:", error);
      setAlertDialog({
        isOpen: true,
        title: "Error",
        message: "An unexpected error occurred while saving the asset.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const nextStep = () => setCurrentStep(prev => Math.min(prev + 1, 4));
  const prevStep = () => setCurrentStep(prev => Math.max(prev - 1, 1));

  if (!isOpen) return null;

  const steps = [
    { step: 1, label: "Basic Info", desc: "Identity & Location" },
    { step: 2, label: "Manufacturing", desc: "Vendor & Serial" },
    { step: 3, label: "AMC Contract", desc: "Service & SLA" },
    { step: 4, label: "Finance & Notes", desc: "Depreciation & Value" }
  ];

  const selectedSupplierObj = suppliers.find(s => s.id === formData.supplierId);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[9998] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-2 sm:p-4 animate-in fade-in duration-200"
    >
      {/* Modal Container - Crisp Box Theme */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-5xl bg-slate-100 rounded-none shadow-2xl border-2 border-slate-500 flex flex-col overflow-hidden my-auto"
      >
        {/* Compact Modal Header */}
        <div className="px-5 py-3 flex items-center justify-between border-b border-slate-300 bg-white flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-none bg-slate-100 border border-slate-400 flex items-center justify-center text-slate-800 shadow-2xs flex-shrink-0">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 tracking-tight">
                  {asset ? "Edit Asset Record" : "Register New Asset"}
                </h2>
                <span className="inline-flex items-center px-2 py-0.5 rounded-none text-[11px] font-bold bg-slate-800 text-white border border-slate-900">
                  Step {currentStep} of 4
                </span>
              </div>
              <p className="text-xs text-slate-600 font-medium">
                {asset ? `Updating inventory ID: ${asset.assetCode || asset.name}` : "Complete wizard details to register hospital asset"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-none bg-white hover:bg-slate-200 text-slate-700 hover:text-slate-900 transition-colors flex items-center justify-center border border-slate-400 shadow-2xs group cursor-pointer"
            aria-label="Close modal"
            title="Close (Esc)"
          >
            <X className="w-4 h-4 group-hover:scale-110 transition-transform" />
          </button>
        </div>

        {/* Compact Stepper Wizard Bar */}
        <div className="bg-slate-50 border-b border-slate-300 px-6 py-2.5 flex-shrink-0">
          <div className="max-w-3xl mx-auto">
            <div className="grid grid-cols-4 relative">
              {/* Progress Line */}
              <div className="absolute top-3.5 left-[12.5%] right-[12.5%] h-0.5 bg-slate-300 z-0">
                <div
                  className="h-full bg-slate-800 transition-all duration-300"
                  style={{ width: `${((currentStep - 1) / 3) * 100}%` }}
                />
              </div>

              {steps.map((s) => {
                const isCompleted = currentStep > s.step;
                const isCurrent = currentStep === s.step;

                return (
                  <button
                    key={s.step}
                    type="button"
                    onClick={() => setCurrentStep(s.step)}
                    className="flex flex-col items-center relative z-10 group cursor-pointer focus:outline-hidden"
                  >
                    <div
                      className={`w-7 h-7 rounded-none flex items-center justify-center text-xs font-bold transition-all duration-150 shadow-2xs ${
                        isCompleted
                          ? "bg-emerald-700 text-white border border-emerald-800"
                          : isCurrent
                          ? "bg-slate-900 text-white border-2 border-slate-900 font-black scale-105"
                          : "bg-white text-slate-600 border border-slate-400 group-hover:border-slate-600"
                      }`}
                    >
                      {isCompleted ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : s.step}
                    </div>

                    <span
                      className={`block text-[11px] font-bold tracking-tight mt-1 transition-colors ${
                        isCurrent
                          ? "text-slate-900 font-extrabold"
                          : isCompleted
                          ? "text-slate-700"
                          : "text-slate-500"
                      }`}
                    >
                      {s.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Compact Form Body - Non-Scrollable Single Page Layout */}
        <div className="px-6 py-3.5 bg-slate-100">
          <form id="asset-form" onSubmit={handleSubmit}>

            {/* STEP 1: Basic Information */}
            {currentStep === 1 && (
              <div className="space-y-3 animate-in fade-in duration-200">
                {/* Core & Taxonomy Section */}
                <div className="bg-white p-3.5 rounded-none border border-slate-300 shadow-2xs space-y-2.5">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded-none bg-slate-100 text-slate-800 border border-slate-300 flex items-center justify-center">
                        <Tag className="w-3 h-3" />
                      </div>
                      <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Asset Identity & Classification</h3>
                    </div>
                    {onManageCategories && (
                      <button
                        type="button"
                        onClick={onManageCategories}
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-none transition-colors"
                      >
                        <Sliders className="w-3 h-3" />
                        <span>Manage Categories</span>
                      </button>
                    )}
                  </div>

                  {/* 2-Column Core Fields */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <FormField
                      label="Asset Name"
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      placeholder="e.g., Mindray Defibrillator BeneHeart D3"
                      required
                    />
                    <FormField
                      label="Asset Code / UDI"
                      name="assetCode"
                      value={formData.assetCode}
                      onChange={handleChange}
                      placeholder="e.g., AST-DEF-001"
                      required
                    />
                  </div>

                  {/* 4-Column Taxonomy Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        Category <span className="text-rose-500">*</span>
                      </label>
                      <select
                        name="categoryId"
                        required
                        value={formData.categoryId}
                        onChange={(e) => {
                          handleChange(e);
                          setFormData(prev => ({ ...prev, subCategoryId: "", itemTypeId: "" }));
                        }}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-1 focus:ring-slate-800 focus:border-slate-800 shadow-2xs"
                      >
                        <option value="">Select Category...</option>
                        {categories.map(c => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className={`block text-[11px] font-bold uppercase tracking-wider ${!formData.categoryId ? 'text-slate-400' : 'text-slate-700'}`}>
                        Subcategory
                      </label>
                      <select
                        name="subCategoryId"
                        value={formData.subCategoryId}
                        disabled={!formData.categoryId}
                        onChange={(e) => {
                          handleChange(e);
                          setFormData((prev) => ({ ...prev, itemTypeId: "" }));
                        }}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-1 focus:ring-slate-800 focus:border-slate-800 shadow-2xs disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-300"
                      >
                        <option value="">{formData.categoryId ? "Select Subcategory..." : "Choose Category First"}</option>
                        {subcategories.filter(s => s.categoryId === formData.categoryId).map(s => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className={`block text-[11px] font-bold uppercase tracking-wider ${!formData.subCategoryId ? 'text-slate-400' : 'text-slate-700'}`}>
                        Item Type
                      </label>
                      <select
                        name="itemTypeId"
                        value={formData.itemTypeId}
                        onChange={handleChange}
                        disabled={!formData.subCategoryId}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-1 focus:ring-slate-800 focus:border-slate-800 shadow-2xs disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-300"
                      >
                        <option value="">{formData.subCategoryId ? "Select Item Type..." : "Choose Subcategory First"}</option>
                        {itemTypes.filter(i => i.subCategoryId === formData.subCategoryId).map(i => (
                          <option key={i.id} value={i.id}>{i.name}</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        Department
                      </label>
                      <select
                        name="departmentId"
                        value={formData.departmentId}
                        onChange={handleChange}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-1 focus:ring-slate-800 focus:border-slate-800 shadow-2xs"
                      >
                        <option value="">Select Department...</option>
                        {departments.map(d => (
                          <option key={d.id} value={d.id}>{d.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Physical Location Card */}
                <div className="bg-white p-3.5 rounded-none border border-slate-300 shadow-2xs space-y-2.5">
                  <div className="flex items-center justify-between pb-1.5 border-b border-slate-200">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded-none bg-slate-100 text-slate-800 border border-slate-300 flex items-center justify-center">
                        <MapPin className="w-3 h-3" />
                      </div>
                      <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Hospital Physical Location</h3>
                    </div>
                    {formData.location && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-none bg-emerald-50 text-emerald-800 text-[11px] font-bold border border-emerald-300">
                        <CheckCircle2 className="w-3 h-3" /> Mapped
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        Ward
                      </label>
                      <select
                        value={selectedWardId}
                        onChange={(e) => {
                          setSelectedWardId(e.target.value);
                          setSelectedRoomId("");
                          setSelectedBedId("");
                        }}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-1 focus:ring-slate-800 focus:border-slate-800 shadow-2xs"
                      >
                        <option value="">Select Ward...</option>
                        {wards.map(w => (
                          <option key={w.id} value={w.id}>{w.wardName}</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className={`block text-[11px] font-bold uppercase tracking-wider ${!selectedWardId ? 'text-slate-400' : 'text-slate-700'}`}>
                        Room
                      </label>
                      <select
                        value={selectedRoomId}
                        onChange={(e) => {
                          setSelectedRoomId(e.target.value);
                          setSelectedBedId("");
                        }}
                        disabled={!selectedWardId}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-1 focus:ring-slate-800 focus:border-slate-800 shadow-2xs disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-300"
                      >
                        <option value="">{selectedWardId ? "Select Room..." : "Choose Ward First"}</option>
                        {wards.find(w => w.id === selectedWardId)?.rooms?.map((r: any) => (
                          <option key={r.id} value={r.id}>Room {r.roomNumber}</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className={`block text-[11px] font-bold uppercase tracking-wider ${!selectedRoomId ? 'text-slate-400' : 'text-slate-700'}`}>
                        Bed
                      </label>
                      <select
                        value={selectedBedId}
                        onChange={(e) => setSelectedBedId(e.target.value)}
                        disabled={!selectedRoomId}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-1 focus:ring-slate-800 focus:border-slate-800 shadow-2xs disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-300"
                      >
                        <option value="">{selectedRoomId ? "Select Bed..." : "Choose Room First"}</option>
                        {wards.find((w: any) => w.id === selectedWardId)?.rooms?.find((r: any) => r.id === selectedRoomId)?.beds?.map((b: any) => (
                          <option key={b.id} value={b.id}>Bed {b.bedNumber}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Computed Location Preview */}
                  <div className="p-2 bg-slate-50 rounded-none border border-slate-300 flex items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex-shrink-0">
                      Location Summary:
                    </span>
                    <input
                      type="text"
                      name="location"
                      value={formData.location}
                      onChange={handleChange}
                      placeholder="e.g., General Ward - Room 102 (Bed 4) or enter custom location"
                      className="w-full bg-transparent border-none text-slate-900 font-semibold text-xs focus:outline-hidden focus:ring-0 placeholder:text-slate-500 truncate"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: Manufacturing & Ledger Master */}
            {currentStep === 2 && (
              <div className="space-y-3 animate-in fade-in duration-200">
                {/* Manufacturer Information Card */}
                <div className="bg-white p-3.5 rounded-none border border-slate-300 shadow-2xs space-y-3">
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
                    <div className="w-5 h-5 rounded-none bg-slate-100 text-slate-800 border border-slate-300 flex items-center justify-center">
                      <Building2 className="w-3 h-3" />
                    </div>
                    <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Manufacturer & Serial Information</h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <FormField
                      label="Manufacturer"
                      name="manufacturer"
                      value={formData.manufacturer}
                      onChange={handleChange}
                      placeholder="e.g., Mindray, GE, Philips"
                    />
                    <FormField
                      label="Model Name / Number"
                      name="model"
                      value={formData.model}
                      onChange={handleChange}
                      placeholder="e.g., BeneHeart D3"
                    />
                    <FormField
                      label="Serial Number"
                      name="serialNumber"
                      value={formData.serialNumber}
                      onChange={handleChange}
                      placeholder="e.g., SN-8839210-KL"
                    />
                  </div>
                </div>

                {/* Supplier / Ledger Master Card */}
                <div className="bg-white p-3.5 rounded-none border border-slate-300 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded-none bg-emerald-50 text-emerald-800 border border-emerald-300 flex items-center justify-center">
                        <Building2 className="w-3 h-3" />
                      </div>
                      <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Ledger Master (Supplier / Vendor)</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsSupplierModalOpen(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-none transition-colors"
                    >
                      <Plus className="w-3 h-3" />
                      <span>New Ledger</span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        Select Ledger Account <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <select
                          name="supplierId"
                          required
                          value={formData.supplierId}
                          onChange={(e) => {
                            handleChange(e);
                            const sup = suppliers.find(s => s.id === e.target.value);
                            if (sup) {
                              setFormData(prev => ({ ...prev, amcVendor: sup.name }));
                            }
                          }}
                          className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-1 focus:ring-slate-800 focus:border-slate-800 shadow-2xs transition-all"
                        >
                          <option value="">Choose Supplier / Ledger...</option>
                          {suppliers.map(s => (
                            <option key={s.id} value={s.id}>
                              {s.name} {s.accountCode ? `(${s.accountCode})` : ""}
                            </option>
                          ))}
                        </select>
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                      </div>
                    </div>

                    {/* Selected Supplier Preview */}
                    {selectedSupplierObj && (
                      <div className="p-3 bg-slate-50 rounded-none border border-slate-300 flex items-start gap-3">
                        <div className="w-8 h-8 bg-slate-200 rounded-none border border-slate-300 flex items-center justify-center text-slate-700 flex-shrink-0">
                          <Building2 className="w-4 h-4" />
                        </div>
                        <div className="flex-1 space-y-0.5 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h5 className="text-xs font-bold text-slate-900">{selectedSupplierObj.name}</h5>
                            {selectedSupplierObj.accountCode && (
                              <span className="px-1.5 py-0.2 rounded-none bg-slate-200 border border-slate-300 text-slate-800 text-[10px] font-bold">
                                {selectedSupplierObj.accountCode}
                              </span>
                            )}
                            <span className="px-1.5 py-0.2 rounded-none bg-slate-200 border border-slate-300 text-slate-800 text-[10px] font-bold">
                              {selectedSupplierObj.entityType || "SUPPLIER"}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 font-medium truncate">
                            {selectedSupplierObj.phone && `📞 ${selectedSupplierObj.phone}`}
                            {selectedSupplierObj.phone && selectedSupplierObj.email && " • "}
                            {selectedSupplierObj.email && `✉️ ${selectedSupplierObj.email}`}
                          </p>
                          {selectedSupplierObj.billingAddress && (
                            <p className="text-[11px] text-slate-500 truncate">
                              📍 {selectedSupplierObj.billingAddress}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 3: AMC Contract */}
            {currentStep === 3 && (
              <div className="space-y-3 animate-in fade-in duration-200">
                <div className="bg-white p-3.5 rounded-none border border-slate-300 shadow-2xs space-y-3.5">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded-none bg-slate-100 text-slate-800 border border-slate-300 flex items-center justify-center">
                        <ShieldCheck className="w-3 h-3" />
                      </div>
                      <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Annual Maintenance Contract (AMC)</h3>
                    </div>

                    {/* AMC Toggle Box */}
                    <label className="relative inline-flex items-center cursor-pointer select-none">
                      <input
                        type="checkbox"
                        name="underAMC"
                        checked={formData.underAMC}
                        onChange={(e) => setFormData(prev => ({ ...prev, underAMC: e.target.checked }))}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-slate-200 border border-slate-400 peer-focus:outline-hidden rounded-none peer peer-checked:after:translate-x-4 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-slate-700 after:border-slate-800 after:border after:rounded-none after:h-4 after:w-4 after:transition-all peer-checked:bg-slate-900 peer-checked:after:bg-white"></div>
                      <span className={`ml-2 text-[11px] font-bold uppercase tracking-wider ${formData.underAMC ? 'text-slate-900 font-extrabold' : 'text-slate-600'}`}>
                        {formData.underAMC ? "AMC Active" : "No AMC"}
                      </span>
                    </label>
                  </div>

                  {!formData.underAMC ? (
                    <div className="p-6 bg-slate-50 rounded-none border border-dashed border-slate-300 flex flex-col items-center justify-center text-center space-y-1.5">
                      <div className="w-8 h-8 rounded-none bg-slate-200 border border-slate-300 flex items-center justify-center text-slate-600">
                        <FileText className="w-4 h-4" />
                      </div>
                      <h4 className="text-slate-900 font-bold text-xs">No AMC Maintenance Contract Active</h4>
                      <p className="text-[11px] text-slate-600 max-w-sm">
                        Toggle the switch above to link service SLA terms, annual costs, and vendor coverage dates.
                      </p>
                      <button
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, underAMC: true }))}
                        className="text-xs font-bold text-blue-700 hover:text-blue-900 underline cursor-pointer pt-1"
                      >
                        Enable AMC for this asset
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                        <div className="sm:col-span-2">
                          <FormField
                            label="AMC Provider / Vendor Name"
                            name="amcVendor"
                            value={formData.amcVendor}
                            onChange={handleChange}
                            placeholder="e.g., GE Healthcare Services India"
                            required={formData.underAMC}
                          />
                        </div>
                        <FormField
                          label="Start Date"
                          name="amcStartDate"
                          type="date"
                          value={formData.amcStartDate}
                          onChange={handleChange}
                        />
                        <FormField
                          label="Expiry Date"
                          name="amcExpiryDate"
                          type="date"
                          value={formData.amcExpiryDate}
                          onChange={handleChange}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <FormField
                          label="Annual AMC Cost (₹)"
                          name="amcCost"
                          type="number"
                          value={formData.amcCost}
                          onChange={handleChange}
                          placeholder="0.00"
                        />
                        <div className="sm:col-span-2 space-y-1">
                          <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                            Contract Terms / SLA Notes
                          </label>
                          <input
                            type="text"
                            name="amcNotes"
                            value={formData.amcNotes}
                            onChange={handleChange}
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-1 focus:ring-slate-800 focus:border-slate-800 shadow-2xs placeholder:text-slate-400"
                            placeholder="e.g., 4 scheduled quarterly visits, 24/7 breakdown support, spare parts covered..."
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* STEP 4: Finance & Notes */}
            {currentStep === 4 && (
              <div className="space-y-3 animate-in fade-in duration-200">
                {/* Financial Details Card */}
                <div className="bg-white p-3.5 rounded-none border border-slate-300 shadow-2xs space-y-3">
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
                    <div className="w-5 h-5 rounded-none bg-slate-100 text-slate-800 border border-slate-300 flex items-center justify-center">
                      <IndianRupee className="w-3 h-3" />
                    </div>
                    <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Procurement & Depreciation Accounting</h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <FormField
                      label="Purchase Date"
                      name="purchaseDate"
                      type="date"
                      value={formData.purchaseDate}
                      onChange={handleChange}
                    />
                    <FormField
                      label="Purchase Cost (₹)"
                      name="purchaseCost"
                      type="number"
                      value={formData.purchaseCost}
                      onChange={handleChange}
                      placeholder="0.00"
                    />
                    <FormField
                      label="Salvage Value (₹)"
                      name="salvageValue"
                      type="number"
                      value={formData.salvageValue}
                      onChange={handleChange}
                      placeholder="0.00"
                    />
                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        Depreciation Method
                      </label>
                      <select
                        name="depreciationMethod"
                        value={formData.depreciationMethod}
                        onChange={handleChange}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-1 focus:ring-slate-800 focus:border-slate-800 shadow-2xs"
                      >
                        <option value="STRAIGHT_LINE">Straight-Line Method</option>
                        <option value="DECLINING_BALANCE">Written Down Value</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <FormField
                      label="Warranty Expiry Date"
                      name="warrantyExpiryDate"
                      type="date"
                      value={formData.warrantyExpiryDate}
                      onChange={handleChange}
                    />
                    <FormField
                      label="Expected Life (Years)"
                      name="expectedLifeYears"
                      type="number"
                      value={formData.expectedLifeYears}
                      onChange={handleChange}
                      placeholder="e.g., 5"
                    />
                    <FormField
                      label="Depreciation Rate (%)"
                      name="depreciationPercentage"
                      type="number"
                      value={formData.depreciationPercentage}
                      onChange={handleChange}
                      placeholder="e.g., 20.00"
                    />
                  </div>
                </div>

                {/* General Notes Card */}
                <div className="bg-white p-3.5 rounded-none border border-slate-300 shadow-2xs space-y-1.5">
                  <div className="flex items-center gap-2 pb-1 border-b border-slate-200">
                    <div className="w-5 h-5 rounded-none bg-slate-100 text-slate-800 border border-slate-300 flex items-center justify-center">
                      <FileText className="w-3 h-3" />
                    </div>
                    <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">General Remarks & Asset History</h3>
                  </div>
                  <input
                    type="text"
                    name="notes"
                    value={formData.notes || ""}
                    onChange={handleChange}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-1 focus:ring-slate-800 focus:border-slate-800 shadow-2xs placeholder:text-slate-400"
                    placeholder="Add any additional technical specifications, calibration requirements, or handling instructions..."
                  />
                </div>
              </div>
            )}

          </form>
        </div>

        {/* Compact Modal Footer */}
        <div className="px-5 py-3 bg-white border-t border-slate-300 flex items-center justify-between gap-4 flex-shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-none border border-slate-400 bg-white hover:bg-slate-100 text-slate-800 font-bold text-xs transition-all shadow-2xs cursor-pointer"
              disabled={isLoading}
              title="Close (Esc)"
            >
              Cancel {currentStep === 1 && <span className="text-[10px] text-slate-500 font-normal ml-1">(Esc)</span>}
            </button>
            {currentStep > 1 && (
              <button
                type="button"
                onClick={prevStep}
                className="inline-flex items-center gap-1 px-4 py-1.5 rounded-none border border-slate-400 bg-white hover:bg-slate-100 text-slate-800 font-bold text-xs transition-all shadow-2xs cursor-pointer"
                disabled={isLoading}
                title="Previous Step (Esc)"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Back</span>
                <span className="text-[10px] text-slate-500 font-normal ml-0.5">(Esc)</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-block text-[11px] font-bold text-slate-600 uppercase tracking-widest mr-1">
              Step {currentStep} of 4
            </span>
            {currentStep < 4 ? (
              <button
                type="button"
                onClick={nextStep}
                className="inline-flex items-center gap-1.5 px-6 py-1.5 bg-slate-900 hover:bg-black text-white text-xs font-bold rounded-none transition-all shadow-2xs cursor-pointer"
              >
                <span>Continue</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="submit"
                form="asset-form"
                disabled={isLoading}
                className="inline-flex items-center gap-1.5 px-6 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-none transition-all shadow-2xs disabled:opacity-50 cursor-pointer"
              >
                {isLoading ? (
                  <span>Saving Asset...</span>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                    <span>{asset ? "Update Asset" : "Finalize & Register"}</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Embedded New Supplier Modal */}
      <SupplierFormModal
        isOpen={isSupplierModalOpen}
        onClose={() => setIsSupplierModalOpen(false)}
        onSuccess={(newSup) => {
          setSuppliers(prev => [newSup, ...prev]);
          setFormData(prev => ({ ...prev, supplierId: newSup.id, amcVendor: newSup.name }));
          setIsSupplierModalOpen(false);
        }}
      />

      {/* Confirmation / Alert Dialog */}
      <ConfirmDialog
        isOpen={alertDialog.isOpen}
        title={alertDialog.title}
        message={alertDialog.message}
        onConfirm={() => setAlertDialog(prev => ({ ...prev, isOpen: false }))}
        showCancel={false}
        confirmText="OK"
        isDestructive={false}
      />
    </div>
  );
}

// Reusable Compact Basic Form Field Component with crisp box UI
function FormField({
  label,
  name,
  value,
  onChange,
  placeholder,
  type = "text",
  required = false
}: any) {
  return (
    <div className="space-y-1">
      <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
        {label} {required && <span className="text-rose-500">*</span>}
      </label>
      <input
        type={type}
        name={name}
        required={required}
        value={value}
        onChange={onChange}
        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-1 focus:ring-slate-800 focus:border-slate-800 placeholder:text-slate-400 transition-all shadow-2xs"
        placeholder={placeholder}
      />
    </div>
  );
}

