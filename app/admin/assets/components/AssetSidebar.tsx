"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  FileBarChart,
  Building2,
  Truck,
  Layers,
  Plus,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Wrench,
  XCircle,
  HelpCircle,
  LayoutDashboard,
  Menu,
  X,
  Search,
  Package
} from "lucide-react";
import CategoryManagerModal from "./CategoryManagerModal";
import DepartmentManagerModal from "./DepartmentManagerModal";
import SupplierManagerModal from "./SupplierManagerModal";
import AssetReportsModal from "./AssetReportsModal";

export interface AssetSidebarProps {
  currentModule?: "assets" | "amc" | "reports" | "maintenance";
  totalCount?: number;
  onAddAsset?: () => void;
  onLogMaintenance?: () => void;
  onOpenDepartments?: () => void;
  onOpenSuppliers?: () => void;
  onOpenCategories?: () => void;
  onOpenReports?: () => void;
  // Optional filter controls for Assets page
  statusFilter?: string;
  setStatusFilter?: (status: string) => void;
  amcFilter?: string;
  setAmcFilter?: (filter: string) => void;
  // Assets list for reports if modal triggered internally
  assets?: any[];
  // Collapse controls
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  onDataChange?: () => void;
}

export default function AssetSidebar({
  currentModule = "assets",
  totalCount = 0,
  onAddAsset,
  onLogMaintenance,
  onOpenDepartments,
  onOpenSuppliers,
  onOpenCategories,
  onOpenReports,
  statusFilter,
  setStatusFilter,
  amcFilter,
  setAmcFilter,
  assets = [],
  isCollapsed: controlledCollapsed,
  onToggleCollapse,
  onDataChange,
}: AssetSidebarProps) {
  const router = useRouter();
  const [internalCollapsed, setInternalCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  // Fallback internal modal states if not handled by parent
  const [internalDeptOpen, setInternalDeptOpen] = useState(false);
  const [internalSupplierOpen, setInternalSupplierOpen] = useState(false);
  const [internalCatOpen, setInternalCatOpen] = useState(false);
  const [internalReportsOpen, setInternalReportsOpen] = useState(false);
  const [internalSelectAssetOpen, setInternalSelectAssetOpen] = useState(false);
  const [assetSearchQuery, setAssetSearchQuery] = useState("");
  const [allAssetsList, setAllAssetsList] = useState<any[]>(assets);
  const [isLoadingAssets, setIsLoadingAssets] = useState(false);

  const handleLogMaintenance = async () => {
    if (onLogMaintenance) {
      onLogMaintenance();
    } else {
      setInternalSelectAssetOpen(true);
      if (allAssetsList.length === 0) {
        setIsLoadingAssets(true);
        try {
          const res = await fetch("/api/admin/assets");
          if (res.ok) {
            const data = await res.json();
            setAllAssetsList(Array.isArray(data) ? data : []);
          }
        } catch (e) {
          console.error("Error loading assets for maintenance:", e);
        } finally {
          setIsLoadingAssets(false);
        }
      }
    }
  };

  const isCollapsed = controlledCollapsed !== undefined ? controlledCollapsed : internalCollapsed;
  const toggleCollapse = onToggleCollapse || (() => setInternalCollapsed(prev => !prev));

  const handleOpenDept = () => {
    if (onOpenDepartments) onOpenDepartments();
    else setInternalDeptOpen(true);
  };

  const handleOpenSuppliers = () => {
    if (onOpenSuppliers) onOpenSuppliers();
    else setInternalSupplierOpen(true);
  };

  const handleOpenCategories = () => {
    if (onOpenCategories) onOpenCategories();
    else setInternalCatOpen(true);
  };

  const handleOpenReports = () => {
    if (onOpenReports) onOpenReports();
    else setInternalReportsOpen(true);
  };

  return (
    <>
      {/* Mobile Toggle Floating Button */}
      <div className="lg:hidden fixed bottom-4 right-4 z-50">
        <button
          onClick={() => setIsMobileOpen(prev => !prev)}
          className="p-3 bg-blue-600 text-white rounded-none shadow-lg flex items-center justify-center hover:bg-blue-700 transition"
          title="Toggle Navigation Menu"
        >
          {isMobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          onClick={() => setIsMobileOpen(false)}
          className="lg:hidden fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40 transition-opacity"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`
          fixed lg:sticky top-0 h-screen z-40 bg-white border-r border-slate-300 flex flex-col justify-between
          transition-all duration-200 select-none shadow-[2px_0_12px_rgba(0,0,0,0.04)]
          ${isCollapsed ? "w-16" : "w-44"}
          ${isMobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
        `}
      >
        {/* Top Header & Branding */}
        <div>
          <div className="p-3 border-b border-slate-200 bg-slate-50/80">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 overflow-hidden">
                <Link
                  href="/dashboard"
                  className="p-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 hover:text-slate-900 rounded-none transition flex-shrink-0"
                  title="Back to Main Hospital Dashboard"
                >
                  <ArrowLeft size={16} />
                </Link>

                {!isCollapsed && (
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-slate-900 truncate tracking-tight flex items-center gap-1.5">
                      <span>Asset Suite</span>
                      <span className="text-[10px] font-semibold bg-blue-100 text-blue-700 px-1.5 py-0.2 border border-blue-200 rounded-none">
                        HMS
                      </span>
                    </h2>
                    <p className="text-[11px] text-slate-500 truncate font-medium">
                      Biomedical & Facilities
                    </p>
                  </div>
                )}
              </div>

              {/* Collapse Toggle for Desktop */}
              <button
                onClick={toggleCollapse}
                className="hidden lg:flex p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-200/80 rounded-none transition cursor-pointer flex-shrink-0"
                title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
              >
                {isCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
              </button>
            </div>
          </div>

          {/* Primary Action Buttons: Add Asset & Log Maintenance */}
          {(onAddAsset || onLogMaintenance) && (
            <div className="p-3 border-b border-slate-200 space-y-1.5">
              {onAddAsset && (
                <button
                  onClick={onAddAsset}
                  className={`
                    w-full bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-none text-xs transition-all shadow-sm
                    flex items-center justify-center gap-2 cursor-pointer
                    ${isCollapsed ? "p-2.5" : "px-3 py-2"}
                  `}
                  title="Add New Hospital Asset"
                >
                  <Plus size={15} className="flex-shrink-0" />
                  {!isCollapsed && <span>Add Asset</span>}
                </button>
              )}
              {onLogMaintenance && (
                <button
                  onClick={handleLogMaintenance}
                  className={`
                    w-full bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-300 font-bold rounded-none text-xs transition-all shadow-2xs
                    flex items-center justify-center gap-2 cursor-pointer
                    ${isCollapsed ? "p-2.5" : "px-3 py-2"}
                  `}
                  title="Log Maintenance for this Asset"
                >
                  <Wrench size={15} className="flex-shrink-0 text-blue-600" />
                  {!isCollapsed && <span>Log Maintenance</span>}
                </button>
              )}
            </div>
          )}

          {/* Navigation Items */}
          <div className="p-2 space-y-4 overflow-y-auto max-h-[calc(100vh-230px)]">
            {/* Core Modules Group */}
            <div>
              {!isCollapsed && (
                <div className="px-2.5 pb-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Core Modules
                </div>
              )}

              <nav className="space-y-1">
                {/* 1. Asset Registry */}
                <Link
                  href="/admin/assets"
                  className={`
                    flex items-center gap-2.5 px-2.5 py-2 rounded-none text-xs font-semibold transition-all group
                    ${
                      currentModule === "assets"
                        ? "bg-blue-600 text-white shadow-2xs font-bold"
                        : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                    }
                  `}
                  title="Asset Registry - Equipment & Facilities List"
                >

                  {!isCollapsed && (
                    <div className="flex-1 flex items-center justify-between min-w-0">
                      <span className="truncate">Asset Registry</span>
                      {totalCount > 0 && (
                        <span
                          className={`text-[10px] px-1.5 py-0.2 rounded-none font-bold ${
                            currentModule === "assets"
                              ? "bg-blue-700 text-white"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {totalCount}
                        </span>
                      )}
                    </div>
                  )}
                </Link>

                {/* 2. AMC Dashboard */}
                <Link
                  href="/admin/assets/amc"
                  className={`
                    flex items-center gap-2.5 px-2.5 py-2 rounded-none text-xs font-semibold transition-all group
                    ${
                      currentModule === "amc"
                        ? "bg-blue-600 text-white shadow-2xs font-bold"
                        : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                    }
                  `}
                  title="AMC & Maintenance Contracts Dashboard"
                >
                  <ShieldCheck
                    size={16}
                    className={`flex-shrink-0 ${
                      currentModule === "amc" ? "text-white" : "text-indigo-600"
                    }`}
                  />
                  {!isCollapsed && (
                    <span className="truncate">AMC Dashboard</span>
                  )}
                </Link>

                {/* 3. Log Maintenance */}
                <button
                  type="button"
                  onClick={handleLogMaintenance}
                  className={`
                    w-full text-left flex items-center gap-2.5 px-2.5 py-2 rounded-none text-xs font-semibold transition-all group cursor-pointer
                    ${
                      currentModule === "maintenance"
                        ? "bg-blue-600 text-white shadow-2xs font-bold"
                        : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                    }
                  `}
                  title="Log Equipment Maintenance Record"
                >
                  <Wrench
                    size={16}
                    className={`flex-shrink-0 ${
                      currentModule === "maintenance" ? "text-white" : "text-amber-600"
                    }`}
                  />
                  {!isCollapsed && (
                    <span className="truncate">Log Maintenance</span>
                  )}
                </button>

                {/* 4. Reports & Analytics */}
                <button
                  type="button"
                  onClick={handleOpenReports}
                  className={`
                    w-full text-left flex items-center gap-2.5 px-2.5 py-2 rounded-none text-xs font-semibold transition-all group cursor-pointer
                    ${
                      currentModule === "reports"
                        ? "bg-blue-600 text-white shadow-2xs font-bold"
                        : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                    }
                  `}
                  title="Asset & Valuation Reports"
                >
                  <FileBarChart
                    size={16}
                    className={`flex-shrink-0 ${
                      currentModule === "reports" ? "text-white" : "text-emerald-600"
                    }`}
                  />
                  {!isCollapsed && (
                    <span className="truncate">Reports & Audits</span>
                  )}
                </button>
              </nav>
            </div>

            {/* Master Data Management Group */}
            <div>
              {!isCollapsed && (
                <div className="px-2.5 pb-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Master Management
                </div>
              )}

              <nav className="space-y-1">
                {/* 4. Departments */}
                <button
                  type="button"
                  onClick={handleOpenDept}
                  className="w-full text-left flex items-center gap-2.5 px-2.5 py-2 rounded-none text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-all cursor-pointer group"
                  title="Hospital Departments Configuration"
                >
                  <Building2 size={16} className="text-slate-600 flex-shrink-0 group-hover:text-blue-600" />
                  {!isCollapsed && (
                    <span className="truncate">Departments</span>
                  )}
                </button>

                {/* 5. Suppliers */}
                <button
                  type="button"
                  onClick={handleOpenSuppliers}
                  className="w-full text-left flex items-center gap-2.5 px-2.5 py-2 rounded-none text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-all cursor-pointer group"
                  title="Vendors & Supplier Directory"
                >
                  <Truck size={16} className="text-slate-600 flex-shrink-0 group-hover:text-blue-600" />
                  {!isCollapsed && (
                    <span className="truncate">Suppliers</span>
                  )}
                </button>

                {/* 6. Categories */}
                <button
                  type="button"
                  onClick={handleOpenCategories}
                  className="w-full text-left flex items-center gap-2.5 px-2.5 py-2 rounded-none text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-all cursor-pointer group"
                  title="Asset Categories & Classifications"
                >
                  <Layers size={16} className="text-slate-600 flex-shrink-0 group-hover:text-blue-600" />
                  {!isCollapsed && (
                    <span className="truncate">Categories</span>
                  )}
                </button>

                {/* 7. Stock & Inventory Levels */}
                <Link
                  href="/inventory/stock"
                  className="w-full text-left flex items-center gap-2.5 px-2.5 py-2 rounded-none text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-all cursor-pointer group"
                  title="Hospital Stock Registry & Stock Levels"
                >
                  <Package size={16} className="text-teal-600 flex-shrink-0 group-hover:text-blue-600" />
                  {!isCollapsed && (
                    <span className="truncate">Stock Levels</span>
                  )}
                </Link>
              </nav>
            </div>

            {/* Quick Status Filters (When on Assets page) */}
            {setStatusFilter && !isCollapsed && (
              <div>
                <div className="px-2.5 pb-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <Filter size={10} />
                  <span>Quick Views</span>
                </div>

                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter("");
                      if (setAmcFilter) setAmcFilter("");
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-none text-[11px] font-medium transition cursor-pointer flex items-center justify-between ${
                      !statusFilter && !amcFilter
                        ? "bg-slate-200 text-slate-900 font-bold"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <span>All Registered</span>
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter("ACTIVE");
                      if (setAmcFilter) setAmcFilter("");
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-none text-[11px] font-medium transition cursor-pointer flex items-center justify-between ${
                      statusFilter === "ACTIVE"
                        ? "bg-emerald-100 text-emerald-900 font-bold border border-emerald-300"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <span>Active In Use</span>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter("IN_MAINTENANCE");
                      if (setAmcFilter) setAmcFilter("");
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-none text-[11px] font-medium transition cursor-pointer flex items-center justify-between ${
                      statusFilter === "IN_MAINTENANCE"
                        ? "bg-amber-100 text-amber-900 font-bold border border-amber-300"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <span>In Maintenance</span>
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                  </button>

                  {setAmcFilter && (
                    <button
                      type="button"
                      onClick={() => {
                        setAmcFilter("EXPIRING");
                        setStatusFilter("");
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-none text-[11px] font-medium transition cursor-pointer flex items-center justify-between ${
                        amcFilter === "EXPIRING"
                          ? "bg-rose-100 text-rose-900 font-bold border border-rose-300"
                          : "text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      <span>AMC Expiring Soon</span>
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-slate-200 bg-slate-50">
          {!isCollapsed ? (
            <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
              <span className="truncate">Biomedical Active Registry</span>
              <span className="text-[10px] bg-slate-200 px-1.5 py-0.5 rounded-none font-bold text-slate-700">
                v2.0
              </span>
            </div>
          ) : (
            <div className="flex justify-center">
              <span className="w-2 h-2 rounded-full bg-emerald-500" title="System Online" />
            </div>
          )}
        </div>
      </aside>

      {/* Internal Modals (Triggered if page didn't handle them) */}
      {internalDeptOpen && (
        <DepartmentManagerModal
          isOpen={internalDeptOpen}
          onClose={() => {
            setInternalDeptOpen(false);
            if (onDataChange) onDataChange();
          }}
        />
      )}

      {internalSupplierOpen && (
        <SupplierManagerModal
          isOpen={internalSupplierOpen}
          onClose={() => {
            setInternalSupplierOpen(false);
            if (onDataChange) onDataChange();
          }}
        />
      )}

      {internalCatOpen && (
        <CategoryManagerModal
          isOpen={internalCatOpen}
          onClose={() => {
            setInternalCatOpen(false);
            if (onDataChange) onDataChange();
          }}
        />
      )}

      {internalReportsOpen && (
        <AssetReportsModal
          isOpen={internalReportsOpen}
          onClose={() => setInternalReportsOpen(false)}
          assets={assets}
        />
      )}

      {/* Select Asset Modal for Maintenance */}
      {internalSelectAssetOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-300 shadow-2xl w-full max-w-xl max-h-[85vh] flex flex-col rounded-none animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="bg-slate-100 px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-amber-600" />
                <h3 className="font-bold text-sm text-slate-900 uppercase tracking-wider">
                  Select Equipment to Log Maintenance
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInternalSelectAssetOpen(false)}
                className="text-slate-400 hover:text-slate-700 font-bold text-base px-2 py-0.5 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Search Bar */}
            <div className="p-3 border-b border-slate-200 bg-slate-50/50">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={assetSearchQuery}
                  onChange={(e) => setAssetSearchQuery(e.target.value)}
                  placeholder="Search equipment by name, code (AST-...), serial no, or department..."
                  className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-300 rounded-none text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-600"
                  autoFocus
                />
              </div>
            </div>

            {/* Asset Selection List */}
            <div className="overflow-y-auto max-h-96 divide-y divide-slate-100 p-2">
              {isLoadingAssets ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  Loading equipment registry...
                </div>
              ) : (() => {
                const query = assetSearchQuery.toLowerCase().trim();
                const list = (allAssetsList.length > 0 ? allAssetsList : assets).filter((a: any) =>
                  !query ||
                  (a.name && a.name.toLowerCase().includes(query)) ||
                  (a.assetCode && a.assetCode.toLowerCase().includes(query)) ||
                  (a.serialNumber && a.serialNumber.toLowerCase().includes(query)) ||
                  (a.department?.name && a.department.name.toLowerCase().includes(query)) ||
                  (a.location && a.location.toLowerCase().includes(query))
                );
                if (list.length === 0) {
                  return (
                    <div className="py-8 text-center text-xs text-slate-400">
                      {assetSearchQuery ? `No equipment found matching "${assetSearchQuery}".` : 'No active equipment found.'}
                    </div>
                  );
                }
                return list.map((a: any) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setInternalSelectAssetOpen(false);
                      router.push(`/admin/assets/${a.id}?tab=maintenance&action=log`);
                    }}
                    className="w-full text-left p-2.5 hover:bg-blue-50/80 transition-colors flex items-center justify-between gap-3 cursor-pointer group"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold px-1.5 py-0.2 bg-slate-100 text-slate-700 border border-slate-200">
                          {a.assetCode || 'AST'}
                        </span>
                        <p className="text-xs font-bold text-slate-900 truncate group-hover:text-blue-700">
                          {a.name}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-500">
                        {a.department?.name && <span>Dept: {a.department.name}</span>}
                        {a.location && <span>• Location: {a.location}</span>}
                        {a.model && <span>• Model: {a.model}</span>}
                      </div>
                    </div>
                    <div className="shrink-0 flex items-center gap-2">
                      <span className="text-[10px] font-bold px-2 py-0.5 border border-emerald-300 bg-emerald-50 text-emerald-800">
                        Log Maintenance →
                      </span>
                    </div>
                  </button>
                ));
              })()}
            </div>

            {/* Modal Footer */}
            <div className="bg-slate-50 p-2.5 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setInternalSelectAssetOpen(false)}
                className="px-3 py-1 bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
