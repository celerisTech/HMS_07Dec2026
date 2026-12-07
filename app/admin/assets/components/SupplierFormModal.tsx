"use client";

import { useState, useEffect } from "react";
import { X, Building2, CreditCard, Landmark, ShieldCheck, MapPin, Phone, Mail, User, Info } from "lucide-react";
import ConfirmDialog from "@/app/components/ConfirmDialog";

interface SupplierFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (supplier: any) => void;
  supplier?: any;
}

export default function SupplierFormModal({ isOpen, onClose, onSuccess, supplier }: SupplierFormModalProps): React.JSX.Element | null {
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: supplier?.name || "",
    entityType: supplier?.entityType || "SUPPLIER",
    parentOrganization: supplier?.parentOrganization || "",
    accountingGroup: supplier?.accountingGroup || "Sundry Creditors",
    accountCode: supplier?.accountCode || "",
    billingAddress: supplier?.billingAddress || "",
    billingCity: supplier?.billingCity || "",
    billingPincode: supplier?.billingPincode || "",
    billingState: supplier?.billingState || "",
    shippingAddress: supplier?.shippingAddress || "",
    shippingCity: supplier?.shippingCity || "" ,
    shippingPincode: supplier?.shippingPincode || "",
    shippingState: supplier?.shippingState || "",
    contactPerson: supplier?.contactPerson || "",
    phone: supplier?.phone || "",
    email: supplier?.email || "",
    gstinNumber: supplier?.gstinNumber || "",
    panNumber: supplier?.panNumber || "",
    registrationType: supplier?.registrationType || "Regular",
    taxPercentage: supplier?.taxPercentage || "",
    openingBalance: supplier?.openingBalance || "",
    balanceType: supplier?.balanceType || "Debit (Dr)",
    creditLimit: supplier?.creditLimit || "",
    creditDays: supplier?.creditDays || "",
    enableOverdueWarning: supplier?.enableOverdueWarning || false,
    bankName: supplier?.bankName || "",
    accountNumber: supplier?.accountNumber || "",
    ifscCode: supplier?.ifscCode || "",
    branchName: supplier?.branchName || "",
    defaultPaymentMode: supplier?.defaultPaymentMode || "Cash",
    notes: supplier?.notes || "",
    isActive: supplier?.isActive ?? true,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  const [alertDialog, setAlertDialog] = useState<{ isOpen: boolean; title: string; message: string }>({
    isOpen: false,
    title: "",
    message: "",
  });

  useEffect(() => {
    if (supplier) {
      setFormData({
        name: supplier.name || "",
        entityType: supplier.entityType || "SUPPLIER",
        parentOrganization: supplier.parentOrganization || "",
        accountingGroup: supplier.accountingGroup || "Sundry Creditors",
        accountCode: supplier.accountCode || "",
        billingAddress: supplier.billingAddress || "",
        billingCity: supplier.billingCity || "",
        billingPincode: supplier.billingPincode || "",
        billingState: supplier.billingState || "",
        shippingAddress: supplier.shippingAddress || "",
        shippingCity: supplier.shippingCity || "",
        shippingPincode: supplier.shippingPincode || "",
        shippingState: supplier.shippingState || "",
        contactPerson: supplier.contactPerson || "",
        phone: supplier.phone || "",
        email: supplier.email || "",
        gstinNumber: supplier.gstinNumber || "",
        panNumber: supplier.panNumber || "",
        registrationType: supplier.registrationType || "Regular",
        taxPercentage: supplier.taxPercentage || "",
        openingBalance: supplier.openingBalance || "",
        balanceType: supplier.balanceType || "Debit (Dr)",
        creditLimit: supplier.creditLimit || "",
        creditDays: supplier.creditDays || "",
        enableOverdueWarning: supplier.enableOverdueWarning || false,
        bankName: supplier.bankName || "",
        accountNumber: supplier.accountNumber || "",
        ifscCode: supplier.ifscCode || "",
        branchName: supplier.branchName || "",
        defaultPaymentMode: supplier.defaultPaymentMode || "Cash",
        notes: supplier.notes || "",
        isActive: supplier.isActive ?? true,
      });
    } else {
      setFormData({
        name: "",
        entityType: "SUPPLIER",
        parentOrganization: "",
        accountingGroup: "Sundry Creditors",
        accountCode: "",
        billingAddress: "",
        billingCity: "",
        billingPincode: "",
        billingState: "",
        shippingAddress: "",
        shippingCity: "",
        shippingPincode: "",
        shippingState: "",
        contactPerson: "",
        phone: "",
        email: "",
        gstinNumber: "",
        panNumber: "",
        registrationType: "Regular",
        taxPercentage: "",
        openingBalance: "",
        balanceType: "Debit (Dr)",
        creditLimit: "",
        creditDays: "",
        enableOverdueWarning: false,
        bankName: "",
        accountNumber: "",
        ifscCode: "",
        branchName: "",
        defaultPaymentMode: "Cash",
        notes: "",
        isActive: true,
      });
    }
  }, [supplier]);

  // Handle ESC key to close modal
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !alertDialog.isOpen) onClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isOpen, onClose, alertDialog.isOpen]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target as any;
    
    let processedValue = type === "checkbox" ? (e.target as any).checked : value;
    
    // Automatically uppercase specific fields
    if (["gstinNumber", "panNumber", "ifscCode"].includes(name)) {
      processedValue = typeof processedValue === 'string' ? processedValue.toUpperCase() : processedValue;
    }

    setFormData((prev) => ({
      ...prev,
      [name]: processedValue,
    }));

    // Trigger instant below-field indicator validation
    validateField(name, processedValue);
  };

  const toggleEntityType = (typeId: string) => {
    const current = (formData.entityType || "SUPPLIER")
      .split(",")
      .map((s: string) => s.trim())
      .filter(Boolean);
    let updated: string[];
    if (current.includes(typeId)) {
      if (current.length === 1) return; // Keep at least one selected
      updated = current.filter((t: string) => t !== typeId);
    } else {
      updated = [...current, typeId];
    }
    setFormData((prev) => ({
      ...prev,
      entityType: updated.join(","),
    }));
  };

  const handleSameAsBilling = (checked: boolean) => {
    if (checked) {
      setFormData(prev => ({
        ...prev,
        shippingAddress: prev.billingAddress,
        shippingCity: prev.billingCity,
        shippingPincode: prev.billingPincode,
        shippingState: prev.billingState,
      }));
    }
  };

  const handleBlur = (name: string) => {
    validateField(name, formData[name as keyof typeof formData]);
  };

  const validateField = (name: string, value: any) => {
    const newErrors = { ...errors };
    const alphaSpaceHyphen = /^[a-zA-Z\s\-]+$/;
    const alphaSpace = /^[a-zA-Z\s]+$/;
    const phoneRegex = /^\d{10}$/;
    const pincodeRegex = /^\d{6}$/;
    const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
    const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
    const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/;
    const numericRegex = /^\d+$/;

    delete newErrors[name];

    if (name === "name") {
      if (!value) newErrors.name = "Ledger name is required";
      else if (!alphaSpaceHyphen.test(value)) newErrors.name = "Letters, spaces, and hyphens only";
    }

    if (["parentOrganization", "contactPerson"].includes(name) && value) {
      if (!alphaSpaceHyphen.test(value)) newErrors[name] = "Letters, spaces, and hyphens only";
    }

    if (["bankName", "branchName"].includes(name) && value) {
      if (!alphaSpace.test(value)) newErrors[name] = "Alphabets and spaces only";
    }

    if (name === "phone" && value) {
      if (!phoneRegex.test(value)) newErrors.phone = "Exactly 10 digits required";
    }

    if (["billingPincode", "shippingPincode"].includes(name) && value) {
      if (!pincodeRegex.test(value)) newErrors[name] = "Exactly 6 digits required";
    }

    if (["billingCity", "shippingCity", "billingState", "shippingState"].includes(name) && value) {
      if (!alphaSpace.test(value)) newErrors[name] = "Alphabets and spaces only";
    }

    if (name === "taxPercentage" && value !== "" && value !== null && value !== undefined) {
      const num = Number(value);
      if (isNaN(num) || num < 0) newErrors.taxPercentage = "Tax % cannot be negative";
      else if (num > 100) newErrors.taxPercentage = "Tax percentage cannot exceed 100%";
    }

    if (name === "accountNumber" && value) {
      if (!numericRegex.test(value)) newErrors.accountNumber = "Numeric digits only";
      else if (value.length > 20) newErrors.accountNumber = "Account number cannot exceed 20 digits";
    }

    if (name === "ifscCode" && value) {
      if (!ifscRegex.test(value)) newErrors.ifscCode = "Invalid IFSC format";
    }

    if (name === "gstinNumber" && value) {
      if (!gstRegex.test(value)) newErrors.gstinNumber = "Invalid GSTIN format";
    }

    if (name === "panNumber" && value) {
      if (!panRegex.test(value)) newErrors.panNumber = "Invalid PAN format";
    }

    setErrors(newErrors);
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};
    
    // Regex Patterns
    const alphaSpaceHyphen = /^[a-zA-Z\s\-]+$/;
    const alphaSpace = /^[a-zA-Z\s]+$/;
    const phoneRegex = /^\d{10}$/;
    const pincodeRegex = /^\d{6}$/;
    const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
    const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
    const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/;
    const numericRegex = /^\d+$/;

    // Validate Name (Required)
    if (!formData.name) {
      newErrors.name = "Ledger name is required";
    } else if (!alphaSpaceHyphen.test(formData.name)) {
      newErrors.name = "Letters, spaces, and hyphens only";
    }

    // Optional Alpha fields
    if (formData.parentOrganization && !alphaSpaceHyphen.test(formData.parentOrganization)) {
      newErrors.parentOrganization = "Letters, spaces, and hyphens only";
    }
    if (formData.contactPerson && !alphaSpaceHyphen.test(formData.contactPerson)) {
      newErrors.contactPerson = "Letters, spaces, and hyphens only";
    }
    if (formData.bankName && !alphaSpace.test(formData.bankName)) {
      newErrors.bankName = "Alphabets and spaces only";
    }
    if (formData.branchName && !alphaSpace.test(formData.branchName)) {
      newErrors.branchName = "Alphabets and spaces only";
    }

    // Phone
    if (formData.phone && !phoneRegex.test(formData.phone)) {
      newErrors.phone = "Exactly 10 digits required";
    }

    // Pincodes
    if (formData.billingPincode && !pincodeRegex.test(formData.billingPincode)) {
      newErrors.billingPincode = "Exactly 6 digits required";
    }
    if (formData.shippingPincode && !pincodeRegex.test(formData.shippingPincode)) {
      newErrors.shippingPincode = "Exactly 6 digits required";
    }

    // City & State
    if (formData.billingCity && !alphaSpace.test(formData.billingCity)) {
      newErrors.billingCity = "Alphabets and spaces only";
    }
    if (formData.shippingCity && !alphaSpace.test(formData.shippingCity)) {
      newErrors.shippingCity = "Alphabets and spaces only";
    }
    if (formData.billingState && !alphaSpace.test(formData.billingState)) {
      newErrors.billingState = "Alphabets and spaces only";
    }
    if (formData.shippingState && !alphaSpace.test(formData.shippingState)) {
      newErrors.shippingState = "Alphabets and spaces only";
    }

    // Tax %
    if (formData.taxPercentage !== "" && formData.taxPercentage !== null && formData.taxPercentage !== undefined) {
      const num = Number(formData.taxPercentage);
      if (isNaN(num) || num < 0) {
        newErrors.taxPercentage = "Tax % cannot be negative";
      } else if (num > 100) {
        newErrors.taxPercentage = "Tax percentage cannot exceed 100%";
      }
    }

    // Banking
    if (formData.accountNumber) {
      if (!numericRegex.test(formData.accountNumber)) {
        newErrors.accountNumber = "Numeric digits only";
      } else if (formData.accountNumber.length > 20) {
        newErrors.accountNumber = "Account number cannot exceed 20 digits";
      }
    }
    if (formData.ifscCode && !ifscRegex.test(formData.ifscCode)) {
      newErrors.ifscCode = "Invalid IFSC format";
    }

    // Statutory
    if (formData.gstinNumber && !gstRegex.test(formData.gstinNumber)) {
      newErrors.gstinNumber = "Invalid GSTIN format";
    }
    if (formData.panNumber && !panRegex.test(formData.panNumber)) {
      newErrors.panNumber = "Invalid PAN format";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validate()) {
      // Do not open blocking popup modal - inline text field indicators are already shown
      return;
    }

    setIsLoading(true);

    try {
      const url = supplier ? `/api/admin/suppliers/${supplier.id}` : `/api/admin/suppliers`;
      const method = supplier ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        const savedSupplier = await response.json();
        onSuccess(savedSupplier);
      } else {
        const data = await response.json();
        const errorMsg = data.error || `Failed to save ${formData.entityType.toLowerCase().replace('_', ' ')}`;
        if (errorMsg.toLowerCase().includes("tax")) {
          setErrors(prev => ({ ...prev, taxPercentage: errorMsg }));
        } else if (errorMsg.toLowerCase().includes("account")) {
          setErrors(prev => ({ ...prev, accountNumber: errorMsg }));
        } else if (errorMsg.toLowerCase().includes("gstin")) {
          setErrors(prev => ({ ...prev, gstinNumber: errorMsg }));
        } else if (errorMsg.toLowerCase().includes("pan")) {
          setErrors(prev => ({ ...prev, panNumber: errorMsg }));
        } else if (errorMsg.toLowerCase().includes("name") || errorMsg.toLowerCase().includes("ledger")) {
          setErrors(prev => ({ ...prev, name: errorMsg }));
        } else {
          setAlertDialog({
            isOpen: true,
            title: "Save Failed",
            message: errorMsg,
          });
        }
      }
    } catch (error) {
      console.error("Error saving supplier:", error);
      setAlertDialog({
        isOpen: true,
        title: "Error",
        message: "An unexpected error occurred while saving the supplier.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div
        onClick={(e) => {
          e.stopPropagation();
          if (e.target === e.currentTarget) onClose();
        }}
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[70] flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200"
      >
        <div
          onClick={(e) => e.stopPropagation()}
        className="bg-slate-100 w-full max-w-5xl rounded-none shadow-2xl flex flex-col overflow-hidden border-2 border-slate-500 my-auto"
      >
        {/* Compact Header */}
        <div className="bg-white px-6 py-3.5 flex justify-between items-center border-b border-slate-300 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-slate-100 border border-slate-300 rounded-none flex items-center justify-center text-slate-800 shadow-2xs">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {supplier ? `Edit ${formData.entityType.toLowerCase().replace('_', ' ')}` : `New ${formData.entityType.toLowerCase().replace('_', ' ')}`} Master
              </h2>
              <p className="text-[11px] text-slate-600 font-medium">
                Accounting & Vendor Ledger Registration
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              className="px-3.5 py-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-400 rounded-none transition-all cursor-pointer shadow-2xs"
              title="Cancel (Esc)"
            >
              Cancel (Esc)
            </button>
            <button 
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleSubmit(e);
              }}
              disabled={isLoading}
              className="bg-slate-900 text-white px-5 py-1.5 rounded-none text-xs font-bold hover:bg-black transition shadow-2xs disabled:opacity-50 cursor-pointer"
            >
              {isLoading ? "Saving..." : "Save Ledger"}
            </button>
          </div>
        </div>

        {/* Form Content - Compact Single Screen View */}
        <div className="px-6 py-4 bg-slate-100">
          <form className="flex flex-col gap-3.5">
            
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
              {/* Left Column (7 cols) */}
              <div className="lg:col-span-7 space-y-3.5">
                {/* Primary Info Card */}
                <div className="p-4 bg-white rounded-none border border-slate-300 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      Entity & Primary Details
                    </h4>
                    <div className="flex items-center gap-1.5">
                      {[
                        { id: 'SUPPLIER', label: 'Supplier' },
                        { id: 'SERVICE_PROVIDER', label: 'Service' },
                        { id: 'AMC_PROVIDER', label: 'AMC' }
                      ].map((type) => {
                        const isSelected = (formData.entityType || 'SUPPLIER')
                          .split(',')
                          .map((s: string) => s.trim())
                          .includes(type.id);

                        return (
                          <button
                            key={type.id}
                            type="button"
                            onClick={() => toggleEntityType(type.id)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-none text-[11px] font-bold transition-all border cursor-pointer select-none ${
                              isSelected
                                ? 'bg-slate-900 border-slate-900 text-white shadow-2xs'
                                : 'bg-white border-slate-300 text-slate-600 hover:border-slate-500 hover:text-slate-900'
                            }`}
                            title={`Toggle ${type.label}`}
                          >
                            <span className={`w-3.5 h-3.5 rounded-none border flex items-center justify-center text-[10px] ${
                              isSelected ? 'bg-emerald-500 border-emerald-500 text-white font-black' : 'border-slate-400 bg-white'
                            }`}>
                              {isSelected ? '✓' : ''}
                            </span>
                            <span>{type.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <FormField label="Ledger Name" name="name" value={formData.name} onChange={handleChange} onBlur={() => handleBlur("name")} error={errors.name} placeholder="e.g. Acme Corporation" required />
                    <FormField label="Parent Organization" name="parentOrganization" value={formData.parentOrganization} onChange={handleChange} onBlur={() => handleBlur("parentOrganization")} error={errors.parentOrganization} placeholder="e.g. Acme Group" />
                    <FormField label="Contact Person" name="contactPerson" value={formData.contactPerson} onChange={handleChange} onBlur={() => handleBlur("contactPerson")} error={errors.contactPerson} placeholder="Contact Person" />
                    <FormField label="Phone / Mobile" name="phone" value={formData.phone} onChange={handleChange} onBlur={() => handleBlur("phone")} error={errors.phone} placeholder="10 digits" maxLength={10} pattern="\d{10}" />
                  </div>
                </div>

                {/* Addresses Card */}
                <div className="p-4 bg-white rounded-none border border-slate-300 shadow-2xs space-y-2.5">
                  <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      Address Details
                    </h4>
                    <label className="flex items-center gap-1.5 cursor-pointer font-bold text-slate-800 text-[11px]">
                      <input type="checkbox" className="w-3.5 h-3.5 rounded-none text-slate-800 border-slate-400" onChange={(e) => handleSameAsBilling(e.target.checked)} />
                      <span>Ship same as Bill</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {/* Billing */}
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">Billing Address</label>
                      <input 
                        name="billingAddress" 
                        value={formData.billingAddress} 
                        onChange={handleChange} 
                        placeholder="Street / Area..."
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-none text-slate-900 focus:ring-1 focus:ring-slate-800 focus:border-slate-800 shadow-2xs"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input name="billingCity" value={formData.billingCity} onChange={handleChange} onBlur={() => handleBlur("billingCity")} placeholder="City" className={`w-full px-2.5 py-1.5 text-xs bg-white border ${errors.billingCity ? 'border-rose-500' : 'border-slate-300'} rounded-none text-slate-900 focus:ring-1 focus:ring-slate-800 shadow-2xs`} />
                        <input name="billingPincode" value={formData.billingPincode} onChange={handleChange} onBlur={() => handleBlur("billingPincode")} placeholder="Pincode" maxLength={6} className={`w-full px-2.5 py-1.5 text-xs bg-white border ${errors.billingPincode ? 'border-rose-500' : 'border-slate-300'} rounded-none text-slate-900 focus:ring-1 focus:ring-slate-800 shadow-2xs`} />
                      </div>
                      <input name="billingState" value={formData.billingState} onChange={handleChange} onBlur={() => handleBlur("billingState")} placeholder="State" className={`w-full px-2.5 py-1.5 text-xs bg-white border ${errors.billingState ? 'border-rose-500' : 'border-slate-300'} rounded-none text-slate-900 focus:ring-1 focus:ring-slate-800 shadow-2xs`} />
                    </div>

                    {/* Shipping */}
                    <div className="space-y-1.5 border-l border-slate-200 pl-3">
                      <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">Shipping Address</label>
                      <input 
                        name="shippingAddress" 
                        value={formData.shippingAddress} 
                        onChange={handleChange} 
                        placeholder="Shipping Address..."
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-none text-slate-900 focus:ring-1 focus:ring-slate-800 focus:border-slate-800 shadow-2xs"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input name="shippingCity" value={formData.shippingCity} onChange={handleChange} onBlur={() => handleBlur("shippingCity")} placeholder="City" className={`w-full px-2.5 py-1.5 text-xs bg-white border ${errors.shippingCity ? 'border-rose-500' : 'border-slate-300'} rounded-none text-slate-900 focus:ring-1 focus:ring-slate-800 shadow-2xs`} />
                        <input name="shippingPincode" value={formData.shippingPincode} onChange={handleChange} onBlur={() => handleBlur("shippingPincode")} placeholder="Pincode" maxLength={6} className={`w-full px-2.5 py-1.5 text-xs bg-white border ${errors.shippingPincode ? 'border-rose-500' : 'border-slate-300'} rounded-none text-slate-900 focus:ring-1 focus:ring-slate-800 shadow-2xs`} />
                      </div>
                      <input name="shippingState" value={formData.shippingState} onChange={handleChange} onBlur={() => handleBlur("shippingState")} placeholder="State" className={`w-full px-2.5 py-1.5 text-xs bg-white border ${errors.shippingState ? 'border-rose-500' : 'border-slate-300'} rounded-none text-slate-900 focus:ring-1 focus:ring-slate-800 shadow-2xs`} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column (5 cols) */}
              <div className="lg:col-span-5 space-y-3.5">
                {/* Statutory Details */}
                <div className="p-4 bg-white rounded-none border border-slate-300 shadow-2xs space-y-3">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider pb-2 border-b border-slate-200">
                    Statutory & Tax
                  </h4>
                  <div className="grid grid-cols-2 gap-3">
                    <FormField label="GSTIN" name="gstinNumber" value={formData.gstinNumber} onChange={handleChange} onBlur={() => handleBlur("gstinNumber")} error={errors.gstinNumber} placeholder="22AAAAA0000A1Z5" maxLength={15} />
                    <FormField label="PAN" name="panNumber" value={formData.panNumber} onChange={handleChange} onBlur={() => handleBlur("panNumber")} error={errors.panNumber} placeholder="ABCDE1234F" maxLength={10} />
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">Reg. Type</label>
                      <select name="registrationType" value={formData.registrationType} onChange={handleChange} className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-none text-slate-900 focus:ring-1 focus:ring-slate-800 shadow-2xs">
                        <option value="Regular">Regular</option>
                        <option value="Composition">Composition</option>
                        <option value="Unregistered">Unregistered</option>
                      </select>
                    </div>
                    <FormField label="Tax %" name="taxPercentage" type="number" value={formData.taxPercentage} onChange={handleChange} onBlur={() => handleBlur("taxPercentage")} error={errors.taxPercentage} placeholder="0" min={0} max={100} step="0.01" />
                  </div>
                </div>

                {/* Banking & Notes */}
                <div className="p-4 bg-white rounded-none border border-slate-300 shadow-2xs space-y-3">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider pb-2 border-b border-slate-200">
                    Banking & Payment
                  </h4>
                  <div className="grid grid-cols-2 gap-3">
                    <FormField label="Bank Name" name="bankName" value={formData.bankName} onChange={handleChange} onBlur={() => handleBlur("bankName")} error={errors.bankName} placeholder="e.g. HDFC Bank" />
                    <FormField label="Account No." name="accountNumber" value={formData.accountNumber} onChange={handleChange} onBlur={() => handleBlur("accountNumber")} error={errors.accountNumber} placeholder="Up to 20 digits" maxLength={20} />
                    <FormField label="IFSC Code" name="ifscCode" value={formData.ifscCode} onChange={handleChange} onBlur={() => handleBlur("ifscCode")} error={errors.ifscCode} placeholder="HDFC0001234" maxLength={11} />
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">Payment Mode</label>
                      <select name="defaultPaymentMode" value={formData.defaultPaymentMode} onChange={handleChange} className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-none text-slate-900 focus:ring-1 focus:ring-slate-800 shadow-2xs">
                        <option value="Cash">Cash</option>
                        <option value="Cheque">Cheque</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="UPI">UPI</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </form>
        </div>

        {/* Compact Footer bar */}
        <div className="bg-white px-6 py-2.5 flex justify-between items-center border-t border-slate-300 flex-shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">Status:</span>
            <div className="flex items-center gap-1.5 bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded-none border border-emerald-300">
              <div className="w-1.5 h-1.5 bg-emerald-600 rounded-none animate-pulse" />
              <span className="text-[11px] font-bold uppercase tracking-wider">Active Entity</span>
            </div>
          </div>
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
    </>
  );
}

function FormField({ label, name, value, onChange, onBlur, placeholder, type = "text", required = false, error, maxLength, pattern, min, max, step }: any) {
  return (
    <div className="space-y-1">
      <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
        {label} {required && <span className="text-rose-500 font-bold">*</span>}
      </label>
      <input
        type={type} 
        name={name} 
        required={required} 
        value={value} 
        onChange={onChange}
        onBlur={onBlur}
        maxLength={maxLength}
        pattern={pattern}
        min={min}
        max={max}
        step={step}
        className={`w-full px-2.5 py-1.5 bg-white border ${error ? "border-rose-500 focus:ring-rose-500" : "border-slate-300 focus:ring-slate-800"} rounded-none focus:outline-hidden focus:ring-1 text-slate-900 text-xs font-medium transition-all shadow-2xs`}
        placeholder={placeholder}
      />
      {error && <p className="text-[10px] text-rose-600 font-bold mt-0.5">{error}</p>}
    </div>
  );
}

