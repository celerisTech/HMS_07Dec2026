"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { Plus, Search, Filter, PenSquare, Trash2, Settings, Eye, Building2, ArrowRightLeft, CornerDownLeft, AlertCircle, BarChart3, ShieldCheck, History as LucideHistory, ArrowLeft, FileBarChart, RefreshCw } from "lucide-react";
import Link from "next/link";
import AssetSidebar from "./components/AssetSidebar";
import ConfirmDialog from "@/app/components/ConfirmDialog";
import { hmsStore } from "@/lib/services/store.service";

const AssetFormModal = dynamic(() => import("./components/AssetFormModal"), { ssr: false });
const CategoryManagerModal = dynamic(() => import("./components/CategoryManagerModal"), { ssr: false });
const DepartmentManagerModal = dynamic(() => import("./components/DepartmentManagerModal"), { ssr: false });
const SupplierManagerModal = dynamic(() => import("./components/SupplierManagerModal"), { ssr: false });
const AssignAssetModal = dynamic(() => import("./components/AssignAssetModal"), { ssr: false });
const AssetFullHistoryModal = dynamic(() => import("./amc/components/AssetFullHistoryModal"), { ssr: false });
const AssetReportsModal = dynamic(() => import("./components/AssetReportsModal"), { ssr: false });

export default function AssetsPage() {
  const [assets, setAssets] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isDepartmentModalOpen, setIsDepartmentModalOpen] = useState(false);
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [isReportsModalOpen, setIsReportsModalOpen] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState<any>(null);
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [amcFilter, setAmcFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [categories, setCategories] = useState<any[]>([]);

  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    isDestructive: boolean;
    confirmText?: string;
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

  const fetchAssets = async (showSpinner = false) => {
    if (showSpinner) setIsLoading(true);
    try {
      const url = statusFilter ? `/api/admin/assets?status=${statusFilter}` : "/api/admin/assets";
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        setAssets(data);
        hmsStore.set(`assets_list_${statusFilter}`, data, 60000);
      }
    } catch (error) {
      console.error("Error fetching assets:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const cached = hmsStore.get<any[]>("asset_categories");
      if (cached) setCategories(cached);

      const response = await fetch("/api/admin/asset-categories");
      if (response.ok) {
        const data = await response.json();
        setCategories(data);
        hmsStore.set("asset_categories", data, 120000);
      }
    } catch (error) {
      console.error("Error fetching categories:", error);
    }
  };

  useEffect(() => {
    const cached = hmsStore.get<any[]>(`assets_list_${statusFilter}`);
    if (cached) {
      setAssets(cached);
      setIsLoading(false);
      fetchAssets(false);
    } else {
      fetchAssets(true);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchCategories();
  }, []);

  const handleCreateAsset = () => {
    setSelectedAsset(null);
    setIsModalOpen(true);
  };

  const handleEditAsset = (asset: any) => {
    setSelectedAsset(asset);
    setIsModalOpen(true);
  };

  const handleAssignAsset = (asset: any) => {
    setSelectedAsset(asset);
    setIsAssignModalOpen(true);
  };

  const handleReturnAsset = async (asset: any) => {
    setConfirmDialog({
      isOpen: true,
      title: "Return Asset",
      message: `Are you sure you want to return ${asset.name}?`,
      isDestructive: false,
      confirmText: "Return",
      onConfirm: async () => {
        setConfirmDialog(prev => ({ ...prev, isOpen: false }));
        try {
          const response = await fetch(`/api/admin/assets/${asset.id}/return`, { method: "POST" });
          if (response.ok) {
            fetchAssets();
          } else {
            setAlertDialog({
              isOpen: true,
              title: "Return Failed",
              message: "Failed to return asset",
            });
          }
        } catch (error) {
          console.error(error);
          setAlertDialog({
            isOpen: true,
            title: "Error",
            message: "An unexpected error occurred while returning the asset.",
          });
        }
      }
    });
  };

  const handleDeleteAsset = async (id: string) => {
    setConfirmDialog({
      isOpen: true,
      title: "Delete Asset",
      message: "Are you sure you want to delete this asset?",
      isDestructive: true,
      confirmText: "Delete",
      onConfirm: async () => {
        setConfirmDialog(prev => ({ ...prev, isOpen: false }));
        try {
          const response = await fetch(`/api/admin/assets/${id}`, {
            method: "DELETE",
          });

          if (response.ok) {
            fetchAssets();
          } else {
            setAlertDialog({
              isOpen: true,
              title: "Delete Failed",
              message: "Failed to delete asset.",
            });
          }
        } catch (error) {
          console.error("Error deleting asset:", error);
          setAlertDialog({
            isOpen: true,
            title: "Error",
            message: "An unexpected error occurred while deleting the asset.",
          });
        }
      }
    });
  };

  const filteredAssets = assets.filter(asset => {
    const searchLower = searchQuery.toLowerCase();
    const nameMatch = (asset.name || "").toLowerCase().includes(searchLower);
    const codeMatch = (asset.assetCode || "").toLowerCase().includes(searchLower);
    const catMatch = (asset.category?.name || "").toLowerCase().includes(searchLower);
    
    if (searchQuery && !nameMatch && !codeMatch && !catMatch) return false;
    
    if (categoryFilter && asset.categoryId !== categoryFilter) return false;
    
    if (amcFilter) {
      const now = new Date();
      if (amcFilter === 'NONE' && asset.underAMC) return false;
      if (amcFilter === 'ACTIVE' && (!asset.underAMC || (asset.amcExpiryDate && new Date(asset.amcExpiryDate) < now))) return false;
      if (amcFilter === 'EXPIRED' && (!asset.underAMC || !asset.amcExpiryDate || new Date(asset.amcExpiryDate) >= now)) return false;
      if (amcFilter === 'EXPIRING') {
        if (!asset.underAMC || !asset.amcExpiryDate) return false;
        const days = (new Date(asset.amcExpiryDate).getTime() - now.getTime()) / (1000 * 3600 * 24);
        if (days <= 0 || days > 30) return false;
      }
    }
    
    if (statusFilter) {
      return asset.status === statusFilter;
    }
    return asset.status !== 'DISPOSED';
  });

  return (
    <div className="min-h-screen bg-slate-200 text-slate-900 flex">
      {/* Asset Suite Sidebar */}
      <AssetSidebar
        currentModule="assets"
        totalCount={assets.length}
        onAddAsset={handleCreateAsset}
        onOpenDepartments={() => setIsDepartmentModalOpen(true)}
        onOpenSuppliers={() => setIsSupplierModalOpen(true)}
        onOpenCategories={() => setIsCategoryModalOpen(true)}
        onOpenReports={() => setIsReportsModalOpen(true)}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        amcFilter={amcFilter}
        setAmcFilter={setAmcFilter}
        assets={assets}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(prev => !prev)}
        onDataChange={() => {
          fetchAssets();
          fetchCategories();
        }}
      />

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 p-3 sm:p-5 space-y-3.5 overflow-x-hidden">
        {/* Header Strip */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-none shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">Asset Management</h1>
              <span className="bg-blue-100 text-blue-800 border border-blue-300 px-2 py-0.5 rounded-none text-xs font-bold shadow-2xs">
                {filteredAssets.length} of {assets.length} Items
              </span>
            </div>
            <p className="text-slate-500 text-xs font-medium">Biomedical & Facilities Asset Registry Active List</p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/dashboard"
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-teal-700 text-slate-800 hover:text-white border border-slate-300 hover:border-teal-700 rounded-none text-xs font-bold shadow-2xs transition-all"
              title="Return to Main Dashboard"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Dashboard</span>
            </Link>
            <button
              onClick={() => fetchAssets()}
              disabled={isLoading}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-none text-xs font-bold shadow-2xs transition-all cursor-pointer disabled:opacity-50"
              title="Refresh Assets Registry"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin text-blue-600" : "text-slate-600"}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              onClick={handleCreateAsset}
              className="flex items-center gap-1.5 px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-none text-xs font-bold shadow-sm transition-all cursor-pointer"
              title="Register New Asset"
            >
              <Plus className="w-4 h-4" />
              <span>Add Asset</span>
            </button>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="bg-white rounded-none p-3 shadow-[0_2px_10px_rgba(0,0,0,0.04)] space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 text-xs">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search asset name or code..."
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded-none text-xs font-medium text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 shadow-2xs placeholder:text-slate-400"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div>
              <select
                title="Category Filter"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-none text-xs font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 shadow-2xs cursor-pointer"
              >
                <option value="">All Categories</option>
                {categories.map((cat: any) => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
            </div>
            <div>
              <select
                title="AMC Status Filter"
                value={amcFilter}
                onChange={(e) => setAmcFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-none text-xs font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 shadow-2xs cursor-pointer"
              >
                <option value="">All AMC Status</option>
                <option value="ACTIVE">AMC Active</option>
                <option value="EXPIRING">AMC Expiring Soon</option>
                <option value="EXPIRED">AMC Expired</option>
                <option value="NONE">No AMC</option>
              </select>
            </div>
            <div>
              <select
                title="Asset Status Filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-none text-xs font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 shadow-2xs cursor-pointer"
              >
                <option value="">All Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="IN_MAINTENANCE">In Maintenance</option>
                <option value="OUT_OF_SERVICE">Out of Service</option>
                <option value="DISPOSED">Disposed</option>
              </select>
            </div>
          </div>
        </div>

        {/* Structured Assets Table Container */}
        <div className="bg-white rounded-none shadow-[0_2px_10px_rgba(0,0,0,0.04)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left divide-x divide-slate-200">
              <thead className="bg-slate-200 border-b border-slate-300">
                <tr className="divide-x divide-slate-300 text-[12px] font-bold text-slate-700 uppercase tracking-wider">
                  <th className="px-2.5 py-2.5 text-center w-10 bg-slate-300/60">#</th>
                  <th className="px-2.5 py-2.5 min-w-[100px]">Asset Code</th>
                  <th className="px-3 py-2.5 min-w-[180px]">Asset Name & Model</th>
                  <th className="px-2.5 py-2.5 min-w-[110px]">Category</th>
                  <th className="px-2.5 py-2.5 min-w-[110px]">Department</th>
                  <th className="px-2.5 py-2.5 text-center min-w-[100px]">AMC Status</th>
                  <th className="px-2.5 py-2.5 text-center min-w-[95px]">Status</th>
                  <th className="px-2.5 py-2.5 text-center min-w-[160px] bg-slate-300/40">Actions</th>
                </tr>
              </thead>

            <tbody className="divide-y divide-slate-200 bg-white text-[13px]">
              {isLoading ? (
                Array.from({ length: 7 }).map((_, i) => (
                  <tr key={i} className="animate-pulse divide-x divide-slate-200">
                    <td className="px-2.5 py-2 text-center bg-slate-50"><div className="h-3 bg-slate-200 rounded-none w-4 mx-auto" /></td>
                    <td className="px-2.5 py-2"><div className="h-3 bg-slate-200 rounded-none w-16" /></td>
                    <td className="px-3 py-2"><div className="h-3 bg-slate-200 rounded-none w-32" /></td>
                    <td className="px-2.5 py-2"><div className="h-4 bg-slate-200 rounded-none w-20" /></td>
                    <td className="px-2.5 py-2"><div className="h-3 bg-slate-200 rounded-none w-16" /></td>
                    <td className="px-2.5 py-2 text-center"><div className="h-4 bg-slate-200 rounded-none w-16 mx-auto" /></td>
                    <td className="px-2.5 py-2 text-center"><div className="h-4 bg-slate-200 rounded-none w-14 mx-auto" /></td>
                    <td className="px-2.5 py-2 text-center"><div className="h-5 bg-slate-200 rounded-none w-28 mx-auto" /></td>
                  </tr>
                ))
              ) : filteredAssets.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-16 text-center text-slate-500 font-medium bg-slate-50">
                    <div className="max-w-xs mx-auto space-y-2">
                      <p className="text-sm font-bold text-slate-700">No Assets Found</p>
                      <p className="text-xs text-slate-500">
                        {searchQuery ? `No equipment matched "${searchQuery}".` : "No assets recorded yet. Click 'Add Asset' to register equipment."}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredAssets.map((asset, index) => {
                  const isEven = index % 2 === 1;
                  return (
                    <tr
                      key={asset.id}
                      className={`divide-x divide-slate-200 transition-colors ${
                        isEven ? 'bg-slate-50/70' : 'bg-white'
                      } hover:bg-blue-50/80`}
                    >
                      {/* SL # */}
                      <td className="px-2.5 py-2 text-center font-mono text-[12px] font-bold text-slate-500 bg-slate-100/60">
                        {index + 1}
                      </td>
                      {/* Asset Code */}
                      <td className="px-2.5 py-2 whitespace-nowrap">
                        <span className="font-mono font-bold text-blue-900 bg-blue-100 border border-blue-300 px-2 py-0.5 rounded-none text-[13px] shadow-2xs">
                          {asset.assetCode}
                        </span>
                      </td>
                      {/* Asset Name */}
                      <td className="px-3 py-2 whitespace-nowrap">
                        <button 
                          onClick={() => {
                            setSelectedAssetId(asset.id);
                            setIsHistoryModalOpen(true);
                          }}
                          className="flex flex-col text-left group/name cursor-pointer"
                        >
                          <span className="font-bold text-slate-900 text-[13px] group-hover/name:text-blue-700 transition-colors">
                            {asset.name}
                          </span>
                          {(asset.subCategory || asset.itemType) && (
                            <span className="text-[11px] text-slate-500 font-medium">
                              {[asset.subCategory?.name, asset.itemType?.name].filter(Boolean).join(' > ')}
                            </span>
                          )}
                        </button>
                      </td>
                      {/* Category */}
                      <td className="px-2.5 py-2 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-none text-[11px] font-bold uppercase tracking-wider bg-indigo-100 text-indigo-800 border border-indigo-300 shadow-2xs">
                          {asset.category?.name || 'Uncategorized'}
                        </span>
                      </td>
                      {/* Department */}
                      <td className="px-2.5 py-2 whitespace-nowrap text-slate-800 font-medium">
                        {asset.department?.name || '-'}
                      </td>

                      {/* AMC Status */}
                      <td className="px-2.5 py-2 text-center whitespace-nowrap">
                        {asset.underAMC && asset.status !== 'DISPOSED' ? (
                          <span className={`px-2 py-0.5 rounded-none text-[11px] font-bold uppercase tracking-wider border shadow-2xs ${
                            asset.amcExpiryDate && new Date(asset.amcExpiryDate) < new Date()
                              ? 'bg-rose-100 text-rose-800 border-rose-300'
                              : asset.amcExpiryDate && new Date(asset.amcExpiryDate) < new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
                              ? 'bg-amber-100 text-amber-800 border-amber-300'
                              : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                          }`}>
                            {asset.amcExpiryDate && new Date(asset.amcExpiryDate) < new Date()
                              ? 'AMC Expired'
                              : asset.amcExpiryDate && new Date(asset.amcExpiryDate) < new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
                              ? 'AMC Expiring'
                              : 'AMC Active'}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-none text-[11px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600 border border-slate-300 shadow-2xs">
                            None
                          </span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-2.5 py-2 text-center whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-none text-[11px] font-bold uppercase tracking-wider border shadow-2xs ${
                          asset.status === 'ACTIVE'
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                            : asset.status === 'IN_MAINTENANCE'
                            ? 'bg-amber-100 text-amber-800 border-amber-300'
                            : asset.status === 'OUT_OF_SERVICE'
                            ? 'bg-rose-100 text-rose-800 border-rose-300'
                            : 'bg-slate-100 text-slate-700 border-slate-300'
                        }`}>
                          {asset.status.replace(/_/g, ' ')}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-2.5 py-2 whitespace-nowrap text-center bg-slate-50/40">
                        <div className="flex items-center justify-center gap-1.5">
                          {asset.assignments?.some((a: any) => a.status === 'ACTIVE') && (
                            <button
                              onClick={() => handleReturnAsset(asset)}
                              className="px-2 py-1 bg-amber-50 hover:bg-amber-600 text-amber-700 hover:text-white rounded-none text-[12px] font-bold border border-amber-200 transition shadow-2xs inline-flex items-center gap-1 cursor-pointer"
                              title="Return Asset"
                            >
                              <CornerDownLeft size={12} />
                              <span>Return</span>
                            </button>
                          )}
                          {asset.status !== 'DISPOSED' && (
                            <>
                              <button
                                onClick={() => handleAssignAsset(asset)}
                                className="px-2 py-1 bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white rounded-none text-[12px] font-bold border border-indigo-200 transition shadow-2xs inline-flex items-center gap-1 cursor-pointer"
                                title={asset.assignments?.some((a: any) => a.status === 'ACTIVE') ? "Transfer Asset" : "Assign Asset"}
                              >
                                <ArrowRightLeft size={12} />
                                <span>{asset.assignments?.some((a: any) => a.status === 'ACTIVE') ? "Transfer" : "Assign"}</span>
                              </button>

                              <button
                                onClick={() => handleEditAsset(asset)}
                                className="p-1 bg-slate-100 hover:bg-slate-700 text-slate-700 hover:text-white rounded-none text-[12px] font-bold border border-slate-300 transition shadow-2xs inline-flex items-center justify-center cursor-pointer"
                                title="Edit Asset"
                              >
                                <PenSquare size={12} />
                              </button>
                              
                              <button
                                onClick={() => handleDeleteAsset(asset.id)}
                                className="p-1 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white rounded-none text-[12px] font-bold border border-rose-200 transition shadow-2xs inline-flex items-center justify-center cursor-pointer"
                                title="Delete Asset"
                              >
                                <Trash2 size={12} />
                              </button>
                            </>
                          )}
                          
                          <button
                            onClick={() => {
                              setSelectedAssetId(asset.id);
                              setIsHistoryModalOpen(true);
                            }}
                            className="p-1 bg-slate-100 hover:bg-slate-700 text-slate-700 hover:text-white rounded-none text-[12px] font-bold border border-slate-300 transition shadow-2xs inline-flex items-center justify-center cursor-pointer"
                            title="History Log"
                          >
                            <LucideHistory size={12} />
                          </button>

                          <Link
                            href={`/admin/assets/${asset.id}`}
                            className="p-1 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white rounded-none text-[12px] font-bold border border-blue-200 transition shadow-2xs inline-flex items-center justify-center cursor-pointer"
                            title="View Asset Details"
                          >
                            <Eye size={12} />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Standard Grid Footer */}
        <div className="bg-slate-200/95 border-t border-slate-300 px-4 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[13px]">
          <div className="text-slate-600 font-medium">
            Total Equipment: <span className="font-bold text-slate-900">{filteredAssets.length}</span> Records
          </div>
          <div className="text-slate-600 font-medium">
            Biomedical & Facilities Asset Registry Active List
          </div>
        </div>
      </div>
      </main>

      {isModalOpen && (
        <AssetFormModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSuccess={() => {
            setIsModalOpen(false);
            fetchAssets();
          }}
          asset={selectedAsset}
          onManageCategories={() => {
            setIsModalOpen(false);
            setIsCategoryModalOpen(true);
          }}
        />
      )}

      {isCategoryModalOpen && (
        <CategoryManagerModal
          isOpen={isCategoryModalOpen}
          onClose={() => setIsCategoryModalOpen(false)}
        />
      )}

      {isDepartmentModalOpen && (
        <DepartmentManagerModal
          isOpen={isDepartmentModalOpen}
          onClose={() => setIsDepartmentModalOpen(false)}
        />
      )}

      {isSupplierModalOpen && (
        <SupplierManagerModal
          isOpen={isSupplierModalOpen}
          onClose={() => setIsSupplierModalOpen(false)}
        />
      )}


      {isAssignModalOpen && selectedAsset && (
        <AssignAssetModal
          isOpen={isAssignModalOpen}
          onClose={() => setIsAssignModalOpen(false)}
          onSuccess={() => {
            setIsAssignModalOpen(false);
            fetchAssets();
          }}
          asset={selectedAsset}
        />
      )}

      {isHistoryModalOpen && selectedAssetId && (
        <AssetFullHistoryModal
          isOpen={isHistoryModalOpen}
          onCloseAction={() => {
            setIsHistoryModalOpen(false);
            setSelectedAssetId(null);
          }}
          assetId={selectedAssetId}
        />
      )}

      {isReportsModalOpen && (
        <AssetReportsModal
          isOpen={isReportsModalOpen}
          onClose={() => setIsReportsModalOpen(false)}
          assets={assets}
        />
      )}

      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog(prev => ({ ...prev, isOpen: false }))}
        isDestructive={confirmDialog.isDestructive}
        confirmText={confirmDialog.confirmText}
      />

      <ConfirmDialog
        isOpen={alertDialog.isOpen}
        title={alertDialog.title}
        message={alertDialog.message}
        onConfirm={() => setAlertDialog(prev => ({ ...prev, isOpen: false }))}
        showCancel={false}
        confirmText="OK"
      />
    </div>
  );
}
