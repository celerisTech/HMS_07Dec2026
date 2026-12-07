"use client";

import { useState, useEffect, Suspense } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,Calendar, Plus, ShieldAlert,
  History, Info, ChevronRight, Package, MapPin, Tag, Wrench,
  FileText, Building2, PenSquare,AlertTriangle,
  RefreshCw
} from "lucide-react";
import Link from "next/link";
import { formatDate, formatCurrency, formatDateTime } from "@/lib/utils/format";
import MaintenanceFormModal from "./components/MaintenanceFormModal";
import DisposeAssetModal from "./components/DisposeAssetModal";
import AssetFormModal from "../components/AssetFormModal";
import AssetSidebar from "../components/AssetSidebar";

function AssetDetailContent() {
  const { id } = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') || "overview";

  const [asset, setAsset] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMaintenanceModalOpen, setIsMaintenanceModalOpen] = useState(false);
  const [selectedMaintenanceRecord, setSelectedMaintenanceRecord] = useState<any>(null);
  const [isDisposeModalOpen, setIsDisposeModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(initialTab);

  const fetchAssetDetails = async () => {
    setIsLoading(true);
    try {
      const response = await fetch(`/api/admin/assets/${id}`);
      if (response.ok) {
        setAsset(await response.json());
      } else {
        router.push("/admin/assets");
      }
    } catch (error) {
      console.error("Error fetching asset details:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAssetDetails();
  }, [id, router]);

  useEffect(() => {
    if (searchParams.get('action') === 'log' && asset && asset.status !== 'DISPOSED') {
      setSelectedMaintenanceRecord(null);
      setIsMaintenanceModalOpen(true);
      setActiveTab('maintenance');
    }
  }, [searchParams, asset]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-200 flex items-center justify-center p-6">
        <div className="bg-white p-6 shadow-md border border-slate-300 flex items-center gap-3 text-slate-700 font-bold text-sm">
          <RefreshCw className="w-5 h-5 text-blue-600 animate-spin" />
          <span>Loading asset details from hospital registry...</span>
        </div>
      </div>
    );
  }

  if (!asset) return null;

  const cost = Number(asset.purchaseCost) || 0;
  const salvage = Number(asset.salvageValue) || 0;
  const life = Number(asset.expectedLifeYears) || 0;
  let annualDepreciation = 0;
  if (cost > 0 && (asset.depreciationMethod === "STRAIGHT_LINE" || !asset.depreciationMethod) && life > 0) {
    annualDepreciation = (cost - salvage) / life;
  }
  let currentBookValue = cost;
  if (asset.purchaseDate && life > 0) {
    const yearsElapsed = (new Date().getTime() - new Date(asset.purchaseDate).getTime()) / (1000 * 60 * 60 * 24 * 365.25);
    const totalDepreciation = annualDepreciation * Math.min(Math.max(yearsElapsed, 0), life);
    currentBookValue = Math.max(cost - totalDepreciation, salvage);
  }

  return (
    <div className="min-h-screen bg-slate-200 text-slate-900 flex">
      {/* Asset Suite Sidebar */}
      <AssetSidebar
        currentModule={activeTab === 'maintenance' ? "maintenance" : "assets"}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(prev => !prev)}
        onLogMaintenance={() => {
          setSelectedMaintenanceRecord(null);
          setIsMaintenanceModalOpen(true);
          setActiveTab('maintenance');
        }}
      />

      <main className="flex-1 min-w-0 p-3 sm:p-5 space-y-3.5 overflow-x-hidden">
        
        {/* Top Header Strip - Matches Assets List Page */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-none shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
          <div className="flex items-center gap-3">
            <Link
              href="/admin/assets"
              className="p-2 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-none transition-all shadow-2xs cursor-pointer"
              title="Back to Asset Registry"
            >
              <ArrowLeft size={18} />
            </Link>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">{asset.name}</h1>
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
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium mt-0.5">
                <Link href="/admin/assets" className="hover:text-blue-600 transition-colors">Assets</Link>
                <ChevronRight size={12} className="text-slate-400" />
                <span className="text-slate-700 font-semibold">{asset.assetCode}</span>
                {asset.category?.name && (
                  <>
                    <ChevronRight size={12} className="text-slate-400" />
                    <span className="text-slate-500">{asset.category.name}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setIsEditModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-none text-xs font-bold shadow-2xs transition-all cursor-pointer"
            >
              <PenSquare className="w-3.5 h-3.5 text-blue-600" />
              <span>Edit Asset</span>
            </button>

            {asset.status !== 'DISPOSED' && (
              <button
                onClick={() => {
                  setSelectedMaintenanceRecord(null);
                  setIsMaintenanceModalOpen(true);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-none text-xs font-bold shadow-2xs transition-all cursor-pointer"
              >
                <Wrench className="w-3.5 h-3.5 text-blue-600" />
                <span>Log Maintenance</span>
              </button>
            )}

            {asset.status !== 'OUT_OF_SERVICE' && asset.status !== 'DISPOSED' && (
              <button
                onClick={() => setIsDisposeModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-300 rounded-none text-xs font-bold shadow-2xs transition-all cursor-pointer"
              >
                <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                <span>Dispose</span>
              </button>
            )}
          </div>
        </div>

        {/* Hero Card & Structured KPI Strip */}
        <div className="bg-white rounded-none shadow-[0_2px_10px_rgba(0,0,0,0.04)] p-4 space-y-3.5 border-t-2 border-t-blue-600">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-blue-600 text-white rounded-none shadow-sm flex items-center justify-center shrink-0">
                <Package className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono font-bold text-blue-900 bg-blue-100 border border-blue-300 px-2 py-0.5 rounded-none text-xs shadow-2xs">
                    {asset.assetCode}
                  </span>
                  <h2 className="text-lg font-bold text-slate-900">{asset.name}</h2>
                  {asset.model && (
                    <span className="text-xs font-bold text-slate-600 bg-slate-100 border border-slate-300 px-2 py-0.5 rounded-none">
                      Model: {asset.model}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-600 font-medium mt-1 flex-wrap">
                  <span className="flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-slate-400" />
                    <strong className="text-slate-700">Category:</strong> {asset.category?.name || 'Uncategorized'}
                  </span>
                  <span className="text-slate-300">|</span>
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <strong className="text-slate-700">Location:</strong> {asset.location || 'N/A'}
                  </span>
                  {asset.barcode && (
                    <>
                      <span className="text-slate-300">|</span>
                      <span className="flex items-center gap-1 font-mono">
                        <Tag className="w-3.5 h-3.5 text-slate-400" />
                        <strong className="text-slate-700">Barcode:</strong> {asset.barcode}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Quick Summary Grid - Structured Clean Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-300 border border-slate-300 bg-slate-50/70 rounded-none overflow-hidden shadow-2xs">
            <div className="p-3">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-0.5">Department</span>
              <p className="text-xs font-bold text-slate-900">{asset.department?.name || "Unassigned"}</p>
            </div>
            <div className="p-3">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-0.5">Serial Number</span>
              <p className="text-xs font-mono font-bold text-slate-900">{asset.serialNumber || "N/A"}</p>
            </div>
            <div className="p-3 bg-blue-50/40">
              <span className="text-[10px] font-bold text-blue-700 uppercase tracking-widest block mb-0.5">Book Value</span>
              <p className="text-sm font-black text-blue-900 font-mono">{formatCurrency(currentBookValue)}</p>
            </div>
            <div className="p-3">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-0.5">Warranty Expiry</span>
              <p className={`text-xs font-bold ${asset.warrantyExpiryDate && new Date(asset.warrantyExpiryDate) < new Date() ? 'text-rose-600' : 'text-slate-900'}`}>
                {formatDate(asset.warrantyExpiryDate)}
              </p>
            </div>
            <div className="p-3">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">AMC Status</span>
              {asset.underAMC && asset.status !== 'DISPOSED' ? (
                <span className={`px-2 py-0.5 rounded-none text-[11px] font-bold uppercase tracking-wider border shadow-2xs inline-block ${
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
                <span className="px-2 py-0.5 rounded-none text-[11px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600 border border-slate-300 shadow-2xs inline-block">
                  None
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Tabs Bar */}
        <div className="bg-white rounded-none shadow-[0_2px_10px_rgba(0,0,0,0.04)] border-b border-slate-300 flex overflow-x-auto">
          {[
            { id: 'overview', label: 'Overview', icon: Info },
            { id: 'maintenance', label: 'Maintenance & Service History', icon: Wrench, count: asset.maintenanceRecords?.length || 0 },
            { id: 'vendor', label: 'Vendor & AMC Contracts', icon: FileText }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-5 py-3 text-xs font-bold transition-all border-b-2 whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? 'border-blue-600 text-blue-700 bg-blue-50/50 shadow-2xs'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <tab.icon className={`w-3.5 h-3.5 ${activeTab === tab.id ? 'text-blue-600' : 'text-slate-400'}`} />
              <span>{tab.label}</span>
              {tab.count !== undefined && tab.count > 0 && (
                <span className={`px-1.5 py-0.2 rounded-none text-[10px] font-bold border font-mono ${
                  activeTab === tab.id ? 'bg-blue-100 text-blue-800 border-blue-300' : 'bg-slate-100 text-slate-600 border-slate-300'
                }`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Tab Content Panels */}
        <div>
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              
              {/* Technical Specifications Table */}
              <div className="bg-white rounded-none shadow-[0_2px_10px_rgba(0,0,0,0.04)] border border-slate-300 overflow-hidden">
                <div className="bg-slate-200 px-4 py-2.5 border-b border-slate-300 flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-xs uppercase tracking-wider text-slate-800">
                    <Package className="w-4 h-4 text-blue-600" />
                    <span>Technical Specifications</span>
                  </div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Hardware & Registry</span>
                </div>

                <table className="w-full text-xs text-left border-collapse">
                  <tbody className="divide-y divide-slate-200 divide-x divide-slate-200">
                    <TableRow label="Manufacturer" value={asset.manufacturer} />
                    <TableRow label="Model Name" value={asset.model} />
                    <TableRow label="Serial Number" value={asset.serialNumber} isMono />
                    <TableRow label="Asset Code" value={asset.assetCode} isMono badge="blue" />
                    <TableRow label="Asset Category" value={asset.category?.name} badge="indigo" />
                    {asset.subCategory && <TableRow label="Sub Category" value={asset.subCategory?.name} />}
                    {asset.itemType && <TableRow label="Item Type" value={asset.itemType?.name} />}
                    <TableRow label="Department" value={asset.department?.name} />
                    <TableRow label="Current Location" value={asset.location} />
                    <TableRow label="Barcode" value={asset.barcode} isMono />
                    <TableRow label="Asset Status" value={asset.status.replace(/_/g, ' ')} />
                  </tbody>
                </table>
              </div>

              {/* Lifecycle & Finance Table */}
              <div className="bg-white rounded-none shadow-[0_2px_10px_rgba(0,0,0,0.04)] border border-slate-300 overflow-hidden">
                <div className="bg-slate-200 px-4 py-2.5 border-b border-slate-300 flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-xs uppercase tracking-wider text-slate-800">
                    <Calendar className="w-4 h-4 text-indigo-600" />
                    <span>Lifecycle & Financial Valuation</span>
                  </div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Depreciation & Costs</span>
                </div>

                <table className="w-full text-xs text-left border-collapse">
                  <tbody className="divide-y divide-slate-200 divide-x divide-slate-200">
                    <TableRow label="Purchase Date" value={formatDate(asset.purchaseDate)} />
                    <TableRow label="Purchase Cost" value={asset.purchaseCost ? formatCurrency(asset.purchaseCost) : "N/A"} isMono bold />
                    <TableRow label="Current Book Value" value={formatCurrency(currentBookValue)} isMono bold highlight />
                    <TableRow label="Expected Lifespan" value={asset.expectedLifeYears ? `${asset.expectedLifeYears} Years` : "N/A"} />
                    <TableRow label="Depreciation Method" value={asset.depreciationMethod === "DECLINING_BALANCE" ? "Declining Balance" : "Straight-Line"} />
                    <TableRow label="Depreciation Rate" value={asset.depreciationPercentage ? `${asset.depreciationPercentage}%` : "N/A"} />
                    <TableRow label="Salvage Value" value={formatCurrency(salvage)} isMono />
                    <TableRow 
                      label="Warranty Expiry" 
                      value={formatDate(asset.warrantyExpiryDate)} 
                      status={asset.warrantyExpiryDate && new Date(asset.warrantyExpiryDate) < new Date() ? 'danger' : 'normal'} 
                    />
                  </tbody>
                </table>
              </div>

            </div>
          )}

          {/* TAB 2: MAINTENANCE & SERVICE HISTORY */}
          {activeTab === 'maintenance' && (
            <div className="space-y-3.5">
              <div className="bg-white rounded-none shadow-[0_2px_10px_rgba(0,0,0,0.04)] border border-slate-300 overflow-hidden">
                <div className="bg-slate-200 px-4 py-2.5 border-b border-slate-300 flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-xs uppercase tracking-wider text-slate-800">
                    <Wrench className="w-4 h-4 text-blue-600" />
                    <span>Equipment Maintenance & Service History</span>
                  </div>
                  {asset.status !== 'DISPOSED' && (
                    <button
                      onClick={() => {
                        setSelectedMaintenanceRecord(null);
                        setIsMaintenanceModalOpen(true);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-none text-xs font-bold shadow-2xs transition-all cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Log Maintenance</span>
                    </button>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left divide-x divide-slate-200">
                    <thead className="bg-slate-100 border-b border-slate-300">
                      <tr className="divide-x divide-slate-300 text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        <th className="px-2.5 py-2 text-center w-10 bg-slate-200/60">#</th>
                        <th className="px-3 py-2 min-w-[100px]">Date</th>
                        <th className="px-3 py-2 min-w-[130px]">Type</th>
                        <th className="px-3 py-2 min-w-[150px]">Service Company</th>
                        <th className="px-3 py-2 min-w-[120px]">Technician</th>
                        <th className="px-3 py-2 min-w-[100px]">Cost</th>
                        <th className="px-2.5 py-2 text-center min-w-[95px]">Status</th>
                        <th className="px-3 py-2 min-w-[200px]">Notes</th>
                        <th className="px-2.5 py-2 text-center w-20 bg-slate-200/40">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white text-xs">
                      {asset.maintenanceRecords?.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="px-6 py-12 text-center text-slate-500 font-medium bg-slate-50">
                            <Wrench className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                            <p className="font-bold text-slate-700 text-xs">No maintenance records found</p>
                            <p className="text-[11px] text-slate-400 mt-0.5">Click 'Log Maintenance' above to record routine checks, calibrations or repairs.</p>
                          </td>
                        </tr>
                      ) : (
                        asset.maintenanceRecords?.map((record: any, index: number) => {
                          const isEven = index % 2 === 1;
                          return (
                            <tr
                              key={record.id}
                              className={`divide-x divide-slate-200 transition-colors ${
                                isEven ? 'bg-slate-50/70' : 'bg-white'
                              } hover:bg-blue-50/80`}
                            >
                              <td className="px-2.5 py-2 text-center font-mono text-[11px] font-bold text-slate-500 bg-slate-100/60">
                                {index + 1}
                              </td>
                              <td className="px-3 py-2 whitespace-nowrap font-medium text-slate-800">
                                {formatDate(record.scheduledDate)}
                              </td>
                              <td className="px-3 py-2 whitespace-nowrap font-bold text-slate-900">
                                {record.maintenanceType}
                              </td>
                              <td className="px-3 py-2 whitespace-nowrap text-slate-700">
                                {record.serviceCompany?.name || "-"}
                              </td>
                              <td className="px-3 py-2 whitespace-nowrap text-slate-700">
                                {record.technicianName || "-"}
                              </td>
                              <td className="px-3 py-2 whitespace-nowrap font-mono font-bold text-slate-900">
                                {record.cost ? formatCurrency(record.cost) : "₹0.00"}
                              </td>
                              <td className="px-2.5 py-2 text-center whitespace-nowrap">
                                <span className={`px-2 py-0.5 rounded-none text-[10px] font-bold uppercase tracking-wider border shadow-2xs ${
                                  record.status === 'COMPLETED'
                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                    : record.status === 'IN_PROGRESS'
                                    ? 'bg-blue-100 text-blue-800 border-blue-300'
                                    : 'bg-amber-100 text-amber-800 border-amber-300'
                                }`}>
                                  {record.status?.replace(/_/g, ' ')}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-slate-600 truncate max-w-xs" title={record.notes}>
                                {record.notes || "-"}
                              </td>
                              <td className="px-2.5 py-2 text-center whitespace-nowrap">
                                <button
                                  onClick={() => {
                                    setSelectedMaintenanceRecord(record);
                                    setIsMaintenanceModalOpen(true);
                                  }}
                                  className="px-2 py-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-none text-[11px] font-bold shadow-2xs transition-colors cursor-pointer"
                                  title="View or update maintenance log"
                                >
                                  Edit
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="bg-slate-100/80 px-4 py-2 border-t border-slate-300 flex items-center justify-between text-xs font-bold text-slate-600">
                  <span>Total Service Records: {asset.maintenanceRecords?.length || 0}</span>
                  <span className="text-[11px] text-slate-500 font-medium">Hospital Asset Biomedical Maintenance Register</span>
                </div>
              </div>

              {/* Audit Activity */}
              {asset.auditLogs && asset.auditLogs.length > 0 && (
                <div className="bg-white rounded-none shadow-[0_2px_10px_rgba(0,0,0,0.04)] border border-slate-300 overflow-hidden">
                  <div className="bg-slate-200 px-4 py-2 border-b border-slate-300 flex items-center justify-between">
                    <span className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5 text-slate-600" />
                      Recent Activity & Change Audit Trail
                    </span>
                    <span className="text-[10px] font-bold text-slate-500 uppercase">{asset.auditLogs.length} Events</span>
                  </div>
                  <div className="divide-y divide-slate-200 text-xs">
                    {asset.auditLogs.slice(0, 5).map((log: any) => (
                      <div key={log.id} className="p-3 flex items-center justify-between hover:bg-slate-50">
                        <div className="flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span>
                          <span className="font-bold text-slate-800">{log.action?.replace(/_/g, ' ')}</span>
                          {log.details && (
                            <span className="text-slate-500 text-[11px] truncate max-w-md">({typeof log.details === 'string' ? log.details : JSON.stringify(log.details)})</span>
                          )}
                        </div>
                        <span className="text-slate-400 font-mono text-[11px] whitespace-nowrap">{formatDateTime(log.createdAt)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: VENDOR & AMC CONTRACTS */}
          {activeTab === 'vendor' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              
              {/* Supplier Master Info Table */}
              <div className="bg-white rounded-none shadow-[0_2px_10px_rgba(0,0,0,0.04)] border border-slate-300 overflow-hidden">
                <div className="bg-slate-200 px-4 py-2.5 border-b border-slate-300 flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-xs uppercase tracking-wider text-slate-800">
                    <Building2 className="w-4 h-4 text-blue-600" />
                    <span>Supplier / Vendor Information</span>
                  </div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Master Vendor</span>
                </div>

                <table className="w-full text-xs text-left border-collapse">
                  <tbody className="divide-y divide-slate-200 divide-x divide-slate-200">
                    <TableRow label="Supplier Name" value={asset.supplier?.name} bold />
                    <TableRow label="Account Code" value={asset.supplier?.accountCode} isMono />
                    <TableRow label="Contact Person" value={asset.supplier?.contactPerson} />
                    <TableRow label="Phone" value={asset.supplier?.phone} isMono />
                    <TableRow label="Email" value={asset.supplier?.email} />
                    <TableRow label="Billing Address" value={asset.supplier?.billingAddress || "N/A"} />
                    <TableRow label="GSTIN" value={asset.supplier?.gstinNumber} isMono />
                  </tbody>
                </table>
              </div>

              {/* AMC Contract Details Table */}
              <div className="bg-white rounded-none shadow-[0_2px_10px_rgba(0,0,0,0.04)] border border-slate-300 overflow-hidden">
                <div className="bg-slate-200 px-4 py-2.5 border-b border-slate-300 flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-xs uppercase tracking-wider text-slate-800">
                    <FileText className="w-4 h-4 text-indigo-600" />
                    <span>Annual Maintenance Contract (AMC)</span>
                  </div>
                  {asset.underAMC ? (
                    <span className="px-2 py-0.5 rounded-none text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-300 shadow-2xs">
                      Active Contract
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-none text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600 border border-slate-300 shadow-2xs">
                      No Contract
                    </span>
                  )}
                </div>

                <table className="w-full text-xs text-left border-collapse">
                  <tbody className="divide-y divide-slate-200 divide-x divide-slate-200">
                    <TableRow label="AMC Provider / Vendor" value={asset.amcVendor} bold />
                    <TableRow label="Annual Contract Cost" value={asset.amcCost ? formatCurrency(asset.amcCost) : null} isMono bold />
                    <TableRow label="Contract Start Date" value={formatDate(asset.amcStartDate)} />
                    <TableRow
                      label="Contract Expiry Date"
                      value={formatDate(asset.amcExpiryDate)}
                      status={asset.amcExpiryDate && new Date(asset.amcExpiryDate) < new Date() ? 'danger' : 'normal'}
                    />
                    <TableRow label="Contract Notes / Terms" value={asset.amcNotes} />
                  </tbody>
                </table>
              </div>

            </div>
          )}
        </div>

      </main>

      {/* Modals */}
      {isMaintenanceModalOpen && (
        <MaintenanceFormModal
          isOpen={isMaintenanceModalOpen}
          onCloseAction={() => {
            setIsMaintenanceModalOpen(false);
            setSelectedMaintenanceRecord(null);
          }}
          onSuccessAction={() => {
            setIsMaintenanceModalOpen(false);
            setSelectedMaintenanceRecord(null);
            fetchAssetDetails();
          }}
          assetId={asset.id}
          record={selectedMaintenanceRecord}
        />
      )}

      {isDisposeModalOpen && (
        <DisposeAssetModal
          isOpen={isDisposeModalOpen}
          onClose={() => setIsDisposeModalOpen(false)}
          onSuccess={() => {
            setIsDisposeModalOpen(false);
            fetchAssetDetails();
          }}
          asset={asset}
        />
      )}

      {isEditModalOpen && (
        <AssetFormModal
          isOpen={isEditModalOpen}
          asset={asset}
          onClose={() => setIsEditModalOpen(false)}
          onSuccess={() => {
            setIsEditModalOpen(false);
            fetchAssetDetails();
          }}
          onRefresh={fetchAssetDetails}
        />
      )}
    </div>
  );
}

export default function AssetDetailPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-slate-200 flex items-center justify-center p-6 text-slate-500 font-bold text-sm">
        Loading asset details...
      </div>
    }>
      <AssetDetailContent />
    </Suspense>
  );
}

// Reusable Structured Spec Table Row matching Table Design
function TableRow({
  label,
  value,
  isMono,
  bold,
  highlight,
  badge,
  status
}: {
  label: string;
  value?: string | number | null;
  isMono?: boolean;
  bold?: boolean;
  highlight?: boolean;
  badge?: 'blue' | 'indigo' | 'green';
  status?: 'normal' | 'danger';
}) {
  const displayVal = value !== undefined && value !== null && value !== '' ? value : '-';

  return (
    <tr className="hover:bg-blue-50/60 transition-colors">
      <td className="w-2/5 px-3.5 py-2.5 font-bold text-slate-600 bg-slate-50/70 border-r border-slate-200 text-xs">
        {label}
      </td>
      <td className={`w-3/5 px-3.5 py-2.5 text-xs ${highlight ? 'bg-blue-50/40 text-blue-900' : 'text-slate-800'}`}>
        {badge === 'blue' ? (
          <span className="font-mono font-bold text-blue-900 bg-blue-100 border border-blue-300 px-2 py-0.5 rounded-none text-xs shadow-2xs">
            {displayVal}
          </span>
        ) : badge === 'indigo' ? (
          <span className="px-2 py-0.5 rounded-none text-[11px] font-bold uppercase tracking-wider bg-indigo-100 text-indigo-800 border border-indigo-300 shadow-2xs">
            {displayVal}
          </span>
        ) : status === 'danger' ? (
          <span className="text-rose-700 font-bold flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            <span>{displayVal}</span>
            <span className="px-1.5 py-0.2 bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-bold uppercase rounded-none">Expired</span>
          </span>
        ) : (
          <span className={`${isMono ? 'font-mono' : ''} ${bold ? 'font-black text-slate-900' : 'font-semibold'}`}>
            {displayVal}
          </span>
        )}
      </td>
    </tr>
  );
}
