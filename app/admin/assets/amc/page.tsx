"use client";

import { useState, useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import {
  Users, Search, AlertTriangle, ShieldCheck, Clock, FileText,
  History as LucideHistory, Box, Banknote, ChevronRight, ArrowLeft,
  FileBarChart, CheckCircle2, RefreshCw, X, Calendar, Building2,
  Tag, Filter
} from "lucide-react";
import AssetSidebar from "../components/AssetSidebar";
import { formatDate, formatCurrency } from "@/lib/utils/format";
import Link from "next/link";

const RenewAMCModal = dynamic(() => import("./components/RenewAMCModal"), { ssr: false });
const AssetFullHistoryModal = dynamic(() => import("./components/AssetFullHistoryModal"), { ssr: false });
const AssetReportsModal = dynamic(() => import("../components/AssetReportsModal"), { ssr: false });

export default function AMCDashboard() {
  const [assets, setAssets] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("");

  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [selectedAssets, setSelectedAssets] = useState<string[]>([]);
  const [isRenewModalOpen, setIsRenewModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [isReportsModalOpen, setIsReportsModalOpen] = useState(false);

  useEffect(() => {
    fetchAllAssets();
  }, []);

  const fetchAllAssets = async () => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/admin/assets/amc");
      if (response.ok) {
        setAssets(await response.json());
      }
    } catch (error) {
      console.error("Error fetching assets:", error);
    } finally {
      setIsLoading(false);
    }
  };

  // Compute AMC stats
  const stats = useMemo(() => {
    const now = Date.now();
    const in30Days = now + 30 * 24 * 60 * 60 * 1000;

    let active = 0;
    let expiring = 0;
    let expired = 0;
    let noAmc = 0;

    assets.forEach((a) => {
      if (!a.underAMC || a.status === "DISPOSED") {
        noAmc++;
      } else if (!a.amcExpiryDate) {
        active++;
      } else {
        const exp = new Date(a.amcExpiryDate).getTime();
        if (exp < now) {
          expired++;
        } else if (exp <= in30Days) {
          expiring++;
        } else {
          active++;
        }
      }
    });

    return {
      total: assets.length,
      active,
      expiring,
      expired,
      noAmc,
    };
  }, [assets]);

  // Unique categories for filter dropdown
  const categories = useMemo(() => {
    const map = new Map<string, string>();
    assets.forEach((a) => {
      if (a.category?.id && a.category?.name) {
        map.set(a.category.id, a.category.name);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [assets]);

  // Filtered Assets
  const filteredAssets = useMemo(() => {
    const now = Date.now();
    const in30Days = now + 30 * 24 * 60 * 60 * 1000;
    const term = searchTerm.toLowerCase().trim();

    return assets.filter((asset) => {
      // Search
      const matchSearch =
        !term ||
        asset.name?.toLowerCase().includes(term) ||
        asset.assetCode?.toLowerCase().includes(term) ||
        asset.serialNumber?.toLowerCase().includes(term) ||
        asset.supplier?.name?.toLowerCase().includes(term) ||
        asset.amcVendor?.toLowerCase().includes(term) ||
        asset.department?.name?.toLowerCase().includes(term);

      if (!matchSearch) return false;

      // Category filter
      if (categoryFilter && asset.category?.id !== categoryFilter) {
        return false;
      }

      // Status filter
      if (statusFilter === "ACTIVE") {
        if (!asset.underAMC || asset.status === "DISPOSED") return false;
        if (asset.amcExpiryDate && new Date(asset.amcExpiryDate).getTime() < in30Days) return false;
      } else if (statusFilter === "EXPIRING") {
        if (!asset.underAMC || !asset.amcExpiryDate || asset.status === "DISPOSED") return false;
        const exp = new Date(asset.amcExpiryDate).getTime();
        if (exp < now || exp > in30Days) return false;
      } else if (statusFilter === "EXPIRED") {
        if (!asset.underAMC || !asset.amcExpiryDate || asset.status === "DISPOSED") return false;
        if (new Date(asset.amcExpiryDate).getTime() >= now) return false;
      } else if (statusFilter === "NONE") {
        if (asset.underAMC && asset.status !== "DISPOSED") return false;
      }

      return true;
    });
  }, [assets, searchTerm, statusFilter, categoryFilter]);

  const getStatusBadge = (asset: any) => {
    if (!asset.underAMC || asset.status === "DISPOSED") {
      return (
        <span className="px-2 py-0.5 rounded-none text-[11px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600 border border-slate-300 shadow-2xs inline-block">
          No AMC
        </span>
      );
    }

    if (!asset.amcExpiryDate) {
      return (
        <span className="px-2 py-0.5 rounded-none text-[11px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-300 shadow-2xs inline-block">
          AMC Active
        </span>
      );
    }

    const exp = new Date(asset.amcExpiryDate).getTime();
    const now = Date.now();
    const in30Days = now + 30 * 24 * 60 * 60 * 1000;

    if (exp < now) {
      return (
        <span className="px-2 py-0.5 rounded-none text-[11px] font-bold uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-300 shadow-2xs inline-block">
          AMC Expired
        </span>
      );
    }

    if (exp <= in30Days) {
      return (
        <span className="px-2 py-0.5 rounded-none text-[11px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-300 shadow-2xs inline-block">
          AMC Expiring
        </span>
      );
    }

    return (
      <span className="px-2 py-0.5 rounded-none text-[11px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-300 shadow-2xs inline-block">
        AMC Active
      </span>
    );
  };

  const toggleAssetSelection = (id: string) => {
    setSelectedAssets((prev) =>
      prev.includes(id) ? prev.filter((aId) => aId !== id) : [...prev, id]
    );
  };

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedAssets(filteredAssets.map((a) => a.id));
    } else {
      setSelectedAssets([]);
    }
  };

  return (
    <div className="min-h-screen bg-slate-200 text-slate-900 flex">
      {/* Asset Suite Sidebar */}
      <AssetSidebar
        currentModule="amc"
        totalCount={assets.length}
        assets={assets}
        onOpenReports={() => setIsReportsModalOpen(true)}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(prev => !prev)}
        onDataChange={() => fetchAllAssets()}
      />

      <main className="flex-1 min-w-0 p-3 sm:p-5 space-y-3.5 overflow-x-hidden">
        
        {/* Header Strip - Exactly matches Asset Management Page */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-none shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">AMC & Maintenance Contracts</h1>
              <span className="bg-blue-100 text-blue-800 border border-blue-300 px-2 py-0.5 rounded-none text-xs font-bold shadow-2xs">
                {assets.length} Contracts
              </span>
            </div>
            <p className="text-slate-500 text-xs font-medium">Warranty, Annual Maintenance Contracts & Service Registry</p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {selectedAssets.length > 0 && (
              <button
                onClick={() => setIsRenewModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-none text-xs font-bold shadow-sm transition-all cursor-pointer"
              >
                <LucideHistory className="w-3.5 h-3.5" />
                <span>Renew Selected ({selectedAssets.length})</span>
              </button>
            )}

            <button
              onClick={() => setIsReportsModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 rounded-none text-xs font-bold shadow-2xs transition-all cursor-pointer"
            >
              <FileBarChart className="w-3.5 h-3.5 text-blue-600" />
              <span>Download Reports</span>
            </button>
          </div>
        </div>

        {/* Structured KPI Strip - Excel-like Crisp Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-300 border border-slate-300 bg-white rounded-none shadow-[0_2px_10px_rgba(0,0,0,0.04)] overflow-hidden">
          <div 
            onClick={() => setStatusFilter("all")}
            className={`p-3.5 cursor-pointer transition-colors ${statusFilter === 'all' ? 'bg-blue-50/70 border-b-2 border-b-blue-600' : 'hover:bg-slate-50'}`}
          >
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">Total Equipment</span>
            <div className="flex items-baseline justify-between">
              <span className="text-xl font-black text-slate-900">{stats.total}</span>
              <span className="text-[11px] text-slate-500 font-medium">Registered</span>
            </div>
          </div>

          <div 
            onClick={() => setStatusFilter("ACTIVE")}
            className={`p-3.5 cursor-pointer transition-colors ${statusFilter === 'ACTIVE' ? 'bg-emerald-50/70 border-b-2 border-b-emerald-600' : 'hover:bg-slate-50'}`}
          >
            <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-widest block mb-1">Active AMC</span>
            <div className="flex items-baseline justify-between">
              <span className="text-xl font-black text-emerald-800">{stats.active}</span>
              <span className="text-[11px] text-emerald-600 font-bold">Under Contract</span>
            </div>
          </div>

          <div 
            onClick={() => setStatusFilter("EXPIRING")}
            className={`p-3.5 cursor-pointer transition-colors ${statusFilter === 'EXPIRING' ? 'bg-amber-50/70 border-b-2 border-b-amber-600' : 'hover:bg-slate-50'}`}
          >
            <span className="text-[10px] font-bold text-amber-700 uppercase tracking-widest block mb-1">Expiring Soon</span>
            <div className="flex items-baseline justify-between">
              <span className="text-xl font-black text-amber-800">{stats.expiring}</span>
              <span className="text-[11px] text-amber-600 font-bold">&lt; 30 Days</span>
            </div>
          </div>

          <div 
            onClick={() => setStatusFilter("EXPIRED")}
            className={`p-3.5 cursor-pointer transition-colors ${statusFilter === 'EXPIRED' ? 'bg-rose-50/70 border-b-2 border-b-rose-600' : 'hover:bg-slate-50'}`}
          >
            <span className="text-[10px] font-bold text-rose-700 uppercase tracking-widest block mb-1">Expired Contracts</span>
            <div className="flex items-baseline justify-between">
              <span className="text-xl font-black text-rose-800">{stats.expired}</span>
              <span className="text-[11px] text-rose-600 font-bold">Needs Renewal</span>
            </div>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="bg-white rounded-none p-3 shadow-[0_2px_10px_rgba(0,0,0,0.04)] space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            {/* Search */}
            <div className="relative sm:col-span-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search equipment, code or supplier..."
                className="w-full pl-8 pr-7 py-1.5 bg-slate-50 border border-slate-300 rounded-none text-xs font-medium text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 shadow-2xs placeholder:text-slate-400"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Status Filter */}
            <div>
              <select
                title="AMC Status Filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-none text-xs font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 shadow-2xs cursor-pointer"
              >
                <option value="all">All Contracts ({stats.total})</option>
                <option value="ACTIVE">Active AMC ({stats.active})</option>
                <option value="EXPIRING">Expiring in 30 Days ({stats.expiring})</option>
                <option value="EXPIRED">Expired AMC ({stats.expired})</option>
                <option value="NONE">No AMC ({stats.noAmc})</option>
              </select>
            </div>

            {/* Category Filter */}
            <div>
              <select
                title="Category Filter"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-none text-xs font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 shadow-2xs cursor-pointer"
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Structured AMC Table Container - Exactly Matches Asset Registry Table */}
        <div className="bg-white rounded-none shadow-[0_2px_10px_rgba(0,0,0,0.04)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left divide-x divide-slate-200">
              <thead className="bg-slate-200 border-b border-slate-300">
                <tr className="divide-x divide-slate-300 text-[12px] font-bold text-slate-700 uppercase tracking-wider">
                  <th className="px-2.5 py-2.5 text-center w-10 bg-slate-300/60">
                    <input
                      type="checkbox"
                      checked={
                        filteredAssets.length > 0 &&
                        selectedAssets.length === filteredAssets.length
                      }
                      onChange={handleSelectAll}
                      className="rounded-none border-slate-400 text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                  </th>
                  <th className="px-2.5 py-2.5 min-w-[110px]">Asset Code</th>
                  <th className="px-3.5 py-2.5 min-w-[200px]">Asset & Supplier</th>
                  <th className="px-2.5 py-2.5 min-w-[120px]">Category</th>
                  <th className="px-2.5 py-2.5 min-w-[110px]">Department</th>
                  <th className="px-2.5 py-2.5 text-center min-w-[120px]">AMC Status</th>
                  <th className="px-2.5 py-2.5 text-center min-w-[110px]">Expiry Date</th>
                  <th className="px-2.5 py-2.5 text-right min-w-[100px]">Annual Cost</th>
                  <th className="px-2.5 py-2.5 text-center min-w-[140px] bg-slate-300/40">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200 bg-white text-[13px]">
                {isLoading ? (
                  Array.from({ length: 7 }).map((_, i) => (
                    <tr key={i} className="divide-x divide-slate-200 animate-pulse">
                      <td className="px-2.5 py-2 text-center bg-slate-50"><div className="h-3 bg-slate-200 rounded-none w-4 mx-auto" /></td>
                      <td className="px-2.5 py-2"><div className="h-3 bg-slate-200 rounded-none w-16" /></td>
                      <td className="px-3.5 py-2"><div className="h-3 bg-slate-200 rounded-none w-36" /></td>
                      <td className="px-2.5 py-2"><div className="h-4 bg-slate-200 rounded-none w-20" /></td>
                      <td className="px-2.5 py-2"><div className="h-3 bg-slate-200 rounded-none w-16" /></td>
                      <td className="px-2.5 py-2 text-center"><div className="h-4 bg-slate-200 rounded-none w-20 mx-auto" /></td>
                      <td className="px-2.5 py-2 text-center"><div className="h-3 bg-slate-200 rounded-none w-16 mx-auto" /></td>
                      <td className="px-2.5 py-2 text-right"><div className="h-3 bg-slate-200 rounded-none w-16 ml-auto" /></td>
                      <td className="px-2.5 py-2 text-center"><div className="h-5 bg-slate-200 rounded-none w-24 mx-auto" /></td>
                    </tr>
                  ))
                ) : filteredAssets.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-6 py-16 text-center text-slate-500 font-medium bg-slate-50">
                      <div className="max-w-xs mx-auto space-y-2">
                        <Box className="w-10 h-10 mx-auto text-slate-400" />
                        <p className="text-sm font-bold text-slate-700">No AMC Records Found</p>
                        <p className="text-xs text-slate-500">
                          {searchTerm ? `No equipment matched "${searchTerm}".` : "No maintenance contracts match the selected filters."}
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredAssets.map((asset, index) => {
                    const isEven = index % 2 === 1;
                    const isSelected = selectedAssets.includes(asset.id);

                    return (
                      <tr
                        key={asset.id}
                        className={`divide-x divide-slate-200 transition-colors ${
                          isSelected
                            ? "bg-blue-100/70 ring-1 ring-inset ring-blue-300"
                            : isEven
                            ? "bg-slate-50/70"
                            : "bg-white"
                        } hover:bg-blue-50/80`}
                      >
                        {/* Checkbox */}
                        <td className="px-2.5 py-2 text-center bg-slate-100/60">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleAssetSelection(asset.id)}
                            className="rounded-none border-slate-400 text-blue-600 focus:ring-blue-500 cursor-pointer"
                          />
                        </td>

                        {/* Asset Code */}
                        <td className="px-2.5 py-2 whitespace-nowrap">
                          <span className="font-mono font-bold text-blue-900 bg-blue-100 border border-blue-300 px-2 py-0.5 rounded-none text-[13px] shadow-2xs">
                            {asset.assetCode}
                          </span>
                        </td>

                        {/* Asset Name & Supplier */}
                        <td className="px-3.5 py-2 whitespace-nowrap">
                          <button
                            onClick={() => {
                              setSelectedAssetId(asset.id);
                              setIsHistoryModalOpen(true);
                            }}
                            className="text-left group/name cursor-pointer block"
                          >
                            <span className="font-bold text-slate-900 text-[13px] group-hover/name:text-blue-700 transition-colors block">
                              {asset.name}
                            </span>
                          </button>
                          <div className="text-[11px] text-slate-500 font-medium flex items-center gap-1 mt-0.5">
                            <Users className="w-3 h-3 text-slate-400 shrink-0" />
                            <span className="truncate max-w-[200px]" title={asset.supplier?.name || asset.amcVendor || "No Vendor Assigned"}>
                              {asset.supplier?.name || asset.amcVendor || "No Vendor Assigned"}
                            </span>
                          </div>
                        </td>

                        {/* Category */}
                        <td className="px-2.5 py-2 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-none text-[11px] font-bold uppercase tracking-wider bg-indigo-100 text-indigo-800 border border-indigo-300 shadow-2xs">
                            {asset.category?.name || "Uncategorized"}
                          </span>
                        </td>

                        {/* Department */}
                        <td className="px-2.5 py-2 whitespace-nowrap text-slate-800 font-medium text-xs">
                          {asset.department?.name || "-"}
                        </td>

                        {/* AMC Status */}
                        <td className="px-2.5 py-2 text-center whitespace-nowrap">
                          {getStatusBadge(asset)}
                        </td>

                        {/* Expiry Date */}
                        <td className="px-2.5 py-2 text-center whitespace-nowrap font-mono text-xs">
                          {asset.amcExpiryDate && asset.underAMC ? (
                            <span className={`font-semibold ${
                              new Date(asset.amcExpiryDate) < new Date() ? 'text-rose-700' : 'text-slate-800'
                            }`}>
                              {formatDate(asset.amcExpiryDate)}
                            </span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>

                        {/* Annual Cost */}
                        <td className="px-2.5 py-2 text-right whitespace-nowrap font-mono font-bold text-xs text-slate-900">
                          {asset.amcCost ? formatCurrency(asset.amcCost) : "-"}
                        </td>

                        {/* Actions */}
                        <td className="px-2.5 py-2 whitespace-nowrap text-center bg-slate-50/40">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => {
                                setSelectedAssetId(asset.id);
                                setIsHistoryModalOpen(true);
                              }}
                              className="px-2 py-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-none text-[11px] font-bold shadow-2xs transition-colors cursor-pointer inline-flex items-center gap-1"
                              title="View Full History Log"
                            >
                              <LucideHistory className="w-3.5 h-3.5 text-slate-600" />
                            </button>

                            <button
                              onClick={() => {
                                setSelectedAssets([asset.id]);
                                setIsRenewModalOpen(true);
                              }}
                              className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-300 rounded-none text-[11px] font-bold shadow-2xs transition-colors cursor-pointer inline-flex items-center gap-1"
                              title="Renew AMC Contract"
                            >
                              <FileText className="w-3.5 h-3.5 text-blue-600" />
                              <span>Renew</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Standard Table Footer - Exactly matches Asset Registry */}
          <div className="bg-slate-100/80 px-4 py-2 border-t border-slate-300 flex items-center justify-between text-xs font-bold text-slate-600">
            <div>
              Total AMC Items: <span className="font-bold text-slate-900">{filteredAssets.length}</span> Records
              {selectedAssets.length > 0 && (
                <span className="ml-2 text-blue-700">({selectedAssets.length} Selected)</span>
              )}
            </div>
            <div className="text-xs font-bold text-slate-600">
              Biomedical & Facilities AMC Contract Registry
            </div>
          </div>
        </div>

      </main>

      {/* Modals */}
      {isRenewModalOpen && (
        <RenewAMCModal
          isOpen={isRenewModalOpen}
          onClose={() => {
            setIsRenewModalOpen(false);
            setSelectedAssets([]);
          }}
          onSuccess={() => {
            setIsRenewModalOpen(false);
            setSelectedAssets([]);
            fetchAllAssets();
          }}
          asset={selectedAssets.length === 1 ? assets.find((a) => a.id === selectedAssets[0]) : null}
          assetIds={selectedAssets}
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
    </div>
  );
}
