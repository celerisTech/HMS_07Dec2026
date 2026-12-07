"use client";
import { useState, useEffect } from "react";
import { X, Plus, Trash2 } from "lucide-react";
import ConfirmDialog from "@/app/components/ConfirmDialog";
interface CategoryManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
}
export default function CategoryManagerModal({ isOpen, onClose }: CategoryManagerModalProps) {
  const [activeTab, setActiveTab] = useState<"categories" | "subcategories" | "itemTypes">("categories");
  const [categories, setCategories] = useState<any[]>([]);
  const [subcategories, setSubcategories] = useState<any[]>([]);
  const [itemTypes, setItemTypes] = useState<any[]>([]);
  
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form states
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState("");

  const [alertDialog, setAlertDialog] = useState<{ isOpen: boolean; title: string; message: string }>({
    isOpen: false,
    title: "",
    message: "",
  });

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [catRes, subRes, itemRes] = await Promise.all([
        fetch("/api/admin/asset-categories"),
        fetch("/api/admin/asset-subcategories"),
        fetch("/api/admin/asset-item-types"),
      ]);
      
      if (catRes.ok) setCategories(await catRes.json());
      if (subRes.ok) setSubcategories(await subRes.json());
      if (itemRes.ok) setItemTypes(await itemRes.json());
    } catch (error) {
      console.error("Failed to fetch classification data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchData();
      // Reset form
      setNewName("");
      setNewDesc("");
      setSelectedCategoryId("");
      setSelectedSubcategoryId("");
    }
  }, [isOpen, activeTab]);

  // Handle ESC key to close modal
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !alertDialog.isOpen) onClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isOpen, onClose, alertDialog.isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    setIsSubmitting(true);
    try {
      let endpoint = "";
      let payload: any = { name: newName, description: newDesc };

      if (activeTab === "categories") {
        endpoint = "/api/admin/asset-categories";
      } else if (activeTab === "subcategories") {
        if (!selectedCategoryId) {
          setAlertDialog({
            isOpen: true,
            title: "Selection Required",
            message: "Please select a Category",
          });
          return;
        }
        endpoint = "/api/admin/asset-subcategories";
        payload.categoryId = selectedCategoryId;
      } else if (activeTab === "itemTypes") {
        if (!selectedSubcategoryId) {
          setAlertDialog({
            isOpen: true,
            title: "Selection Required",
            message: "Please select a Subcategory",
          });
          return;
        }
        endpoint = "/api/admin/asset-item-types";
        payload.subCategoryId = selectedSubcategoryId;
      }

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        setNewName("");
        setNewDesc("");
        // Reset selections dependent on what was just created? Probably just keeping them makes multiple entries easier.
        fetchData();
      } else {
        const data = await response.json();
        setAlertDialog({
          isOpen: true,
          title: "Action Failed",
          message: data.error || "Failed to add item",
        });
      }
    } catch (error) {
      console.error("Error adding item:", error);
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
        className="bg-slate-100 rounded-none shadow-2xl border-2 border-slate-500 w-full max-w-5xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex justify-between items-center px-5 py-3 border-b border-slate-300 bg-white flex-shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">Classification & Categories</h2>
              <span className="bg-slate-800 text-white border border-slate-900 px-2 py-0.5 rounded-none text-[11px] font-bold">
                {activeTab === "categories" ? `${categories.length} Categories` : activeTab === "subcategories" ? `${subcategories.length} Subcategories` : `${itemTypes.length} Types`}
              </span>
            </div>
            <p className="text-[11px] text-slate-600 font-medium">Configure item categories, subcategories, and equipment types</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-none bg-white hover:bg-slate-200 text-slate-700 hover:text-slate-900 transition-colors flex items-center justify-center border border-slate-400 shadow-2xs group cursor-pointer"
            title="Close (Esc)"
          >
            <X className="w-4 h-4 group-hover:scale-110 transition-transform" />
          </button>
        </div>

        {/* Modern Tabs */}
        <div className="flex border-b border-slate-300 bg-slate-50 px-5 gap-2 pt-2 flex-shrink-0">
          {[
            { id: "categories", label: "Categories" },
            { id: "subcategories", label: "Subcategories" },
            { id: "itemTypes", label: "Item Types" }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-2 font-bold text-xs uppercase tracking-wider border-b-2 transition-all cursor-pointer ${
                activeTab === tab.id
                  ? "border-slate-900 text-slate-900 bg-white rounded-none shadow-2xs"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Side-by-Side 2-Column Layout */}
        <div className="p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          {/* Left Column (5 Cols): Add New Form */}
          <div className="md:col-span-5 bg-white p-4 rounded-none border border-slate-300 shadow-2xs space-y-3">
            <div className="flex items-center gap-1.5 pb-2 border-b border-slate-200">
              <Plus className="w-3.5 h-3.5 text-slate-800" />
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Add New {activeTab === "categories" ? "Category" : activeTab === "subcategories" ? "Subcategory" : "Item Type"}
              </h3>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              {activeTab === "subcategories" && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Parent Category <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={selectedCategoryId}
                    onChange={(e) => setSelectedCategoryId(e.target.value)}
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-semibold focus:ring-1 focus:ring-slate-800 focus:border-slate-800 shadow-2xs"
                  >
                    <option value="">Select Category *</option>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              )}

              {activeTab === "itemTypes" && (
                <div className="space-y-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Filter Category
                    </label>
                    <select
                      value={selectedCategoryId}
                      onChange={(e) => {
                        setSelectedCategoryId(e.target.value);
                        setSelectedSubcategoryId("");
                      }}
                      className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-semibold focus:ring-1 focus:ring-slate-800 focus:border-slate-800 shadow-2xs"
                    >
                      <option value="">All Categories</option>
                      {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Parent Subcategory <span className="text-rose-500">*</span>
                    </label>
                    <select
                      required
                      value={selectedSubcategoryId}
                      onChange={(e) => setSelectedSubcategoryId(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-semibold focus:ring-1 focus:ring-slate-800 focus:border-slate-800 shadow-2xs"
                    >
                      <option value="">Select Subcategory *</option>
                      {subcategories
                        .filter(s => !selectedCategoryId || s.categoryId === selectedCategoryId)
                        .map(s => <option key={s.id} value={s.id}>{s.name} ({s.category?.name})</option>)}
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Enter name..."
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-1 focus:ring-slate-800 focus:border-slate-800 placeholder:text-slate-400 shadow-2xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Description (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Enter short description..."
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-1 focus:ring-slate-800 focus:border-slate-800 placeholder:text-slate-400 shadow-2xs"
                />
              </div>
              
              <button
                type="submit"
                disabled={isSubmitting || !newName.trim()}
                className="w-full inline-flex items-center justify-center gap-1.5 bg-slate-900 hover:bg-black text-white px-4 py-2 rounded-none text-xs font-bold uppercase tracking-wider transition-all shadow-2xs disabled:opacity-50 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isSubmitting ? "Adding..." : "Add Entry"}</span>
              </button>
            </form>
          </div>

          {/* Right Column (7 Cols): Existing Classification List Table */}
          <div className="md:col-span-7 bg-white rounded-none border border-slate-300 shadow-2xs overflow-hidden flex flex-col">
            <div className="px-3.5 py-2 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Existing {activeTab === "categories" ? "Categories" : activeTab === "subcategories" ? "Subcategories" : "Item Types"}
              </h3>
              <span className="text-[10px] font-bold text-slate-700 bg-slate-200 px-2 py-0.5 rounded-none border border-slate-300">
                {activeTab === "categories" ? categories.length : activeTab === "subcategories" ? subcategories.length : itemTypes.length} Total
              </span>
            </div>
            
            <div className="overflow-x-auto max-h-[310px] overflow-y-auto">
              <table className="w-full border-collapse text-left">
                <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
                  <tr className="divide-x divide-slate-200 text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                    <th className="px-2.5 py-1.5 text-center w-8 bg-slate-100">#</th>
                    <th className="px-3 py-1.5 min-w-[120px]">Name</th>
                    <th className="px-3 py-1.5 min-w-[150px]">Hierarchy / Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {isLoading ? (
                    <tr><td colSpan={3} className="px-4 py-8 text-center text-slate-500">Loading records...</td></tr>
                  ) : activeTab === "categories" ? (
                    categories.length === 0 ? (
                      <tr><td colSpan={3} className="px-4 py-8 text-center text-slate-500 font-medium">No categories found.</td></tr>
                    ) : (
                      categories.map((item, idx) => (
                        <tr key={item.id} className="divide-x divide-slate-100 hover:bg-slate-50 transition-colors">
                          <td className="px-2.5 py-2 text-center font-mono text-[11px] font-bold text-slate-500 bg-slate-50/50">{idx + 1}</td>
                          <td className="px-3 py-2 font-bold text-slate-900 whitespace-nowrap">{item.name}</td>
                          <td className="px-3 py-2 text-slate-600 text-[11px]">{item.description || <span className="text-slate-400 italic">-</span>}</td>
                        </tr>
                      ))
                    )
                  ) : activeTab === "subcategories" ? (
                    subcategories.length === 0 ? (
                      <tr><td colSpan={3} className="px-4 py-8 text-center text-slate-500 font-medium">No subcategories found.</td></tr>
                    ) : (
                      subcategories.map((item, idx) => (
                        <tr key={item.id} className="divide-x divide-slate-100 hover:bg-slate-50 transition-colors">
                          <td className="px-2.5 py-2 text-center font-mono text-[11px] font-bold text-slate-500 bg-slate-50/50">{idx + 1}</td>
                          <td className="px-3 py-2 font-bold text-slate-900 whitespace-nowrap">{item.name}</td>
                          <td className="px-3 py-2 text-[11px] text-slate-600">
                            <span className="font-semibold text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded-none border border-slate-300">{item.category?.name || 'Unknown'}</span>
                            {item.description && <span className="ml-1.5 text-slate-500">• {item.description}</span>}
                          </td>
                        </tr>
                      ))
                    )
                  ) : (
                    itemTypes.length === 0 ? (
                      <tr><td colSpan={3} className="px-4 py-8 text-center text-slate-500 font-medium">No item types found.</td></tr>
                    ) : (
                      itemTypes.map((item, idx) => (
                        <tr key={item.id} className="divide-x divide-slate-100 hover:bg-slate-50 transition-colors">
                          <td className="px-2.5 py-2 text-center font-mono text-[11px] font-bold text-slate-500 bg-slate-50/50">{idx + 1}</td>
                          <td className="px-3 py-2 font-bold text-slate-900 whitespace-nowrap">{item.name}</td>
                          <td className="px-3 py-2 text-[11px] text-slate-600">
                            <span className="font-semibold text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded-none border border-slate-300">{item.subCategory?.name || 'Unknown'}</span>
                            {item.description && <span className="ml-1.5 text-slate-500">• {item.description}</span>}
                          </td>
                        </tr>
                      ))
                    )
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
