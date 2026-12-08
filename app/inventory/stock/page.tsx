"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  Package,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  TrendingDown,
  RefreshCw,
  Search,
  Filter,
  ArrowUpDown,
  Download,
  Printer,
  Plus,
  SlidersHorizontal,
  ArrowLeft,
  Boxes,
  Calendar,
  Layers,
  ChevronRight,
  ShieldAlert,
  Clock,
  Sparkles,
  FileSpreadsheet
} from "lucide-react";
import StandardHeader from "@/app/components/StandardHeader";
import { useVirtualRows } from "@/lib/hooks/useVirtualRows";

interface StockItem {
  id: number;
  itemCode: string;
  itemName: string;
  genericName: string;
  itemType: string;
  categoryId: number | null;
  categoryName: string;
  unitName: string;
  purchaseRate: number;
  saleRate: number;
  mrp: number;
  currentStock: number;
  branchStock: number;
  minimumStockLevel: number;
  maximumStockLevel: number;
  reorderLevel: number;
  batchNo: string;
  expiryDate: string | null;
  daysUntilExpiry: number | null;
  isExpiringSoon: boolean;
  brand: string;
  manufacturer: string;
  stockStatus: "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";
  statusLabel: string;
  statusColor: string;
  stockPercentage: number;
  isActive: boolean;
  updatedAt: string;
}

interface StockSummary {
  totalItems: number;
  inStockCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  expiringSoonCount: number;
  totalStockUnits: number;
  totalValuation: number;
}

export default function StockListPage() {
  const [items, setItems] = useState<StockItem[]>([]);
  const [summary, setSummary] = useState<StockSummary>({
    totalItems: 0,
    inStockCount: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    expiringSoonCount: 0,
    totalStockUnits: 0,
    totalValuation: 0,
  });
  const [categories, setCategories] = useState<{ id: number; category_name: string }[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"name" | "stockAsc" | "stockDesc" | "rate">("stockAsc");
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");

  // Adjustment Modal State
  const [selectedItemForAdjust, setSelectedItemForAdjust] = useState<StockItem | null>(null);
  const [adjustForm, setAdjustForm] = useState({
    currentStock: 0,
    minimumStockLevel: 0,
    reorderLevel: 0,
    maximumStockLevel: 0,
    saleRate: 0,
    mrp: 0,
    reason: "Physical Stock Audit",
    notes: "",
  });
  const [isAdjusting, setIsAdjusting] = useState(false);

  // New Item Modal State
  const [isNewItemModalOpen, setIsNewItemModalOpen] = useState(false);
  const [newItemForm, setNewItemForm] = useState({
    itemName: "",
    genericName: "",
    itemCode: "",
    unitName: "Nos",
    initialStock: 100,
    minimumStockLevel: 10,
    reorderLevel: 20,
    maximumStockLevel: 250,
    saleRate: 50,
    mrp: 55,
    purchaseRate: 35,
    batchNo: "",
    brand: "",
    manufacturer: "",
  });
  const [isSubmittingNew, setIsSubmittingNew] = useState(false);

  // Toast / Alert
  const [toastMessage, setToastMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3500);
  };

  const fetchStockData = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    else setIsRefreshing(true);

    try {
      const res = await fetch(`/api/inventory/stock?_t=${Date.now()}`, { cache: "no-store" });
      const json = await res.json();
      if (json.success && json.data) {
        setItems(json.data.items || []);
        setSummary(json.data.summary || {});
        setCategories(json.data.categories || []);
        setLastUpdated(new Date());
      } else {
        showToast(json.error || "Failed to load stock data", "error");
      }
    } catch (e: any) {
      console.error("Error fetching stock:", e);
      showToast("Network error loading stock records", "error");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchStockData();
  }, [fetchStockData]);

  // Open Adjust Modal
  const handleOpenAdjust = (item: StockItem) => {
    setSelectedItemForAdjust(item);
    setAdjustForm({
      currentStock: item.currentStock,
      minimumStockLevel: item.minimumStockLevel,
      reorderLevel: item.reorderLevel,
      maximumStockLevel: item.maximumStockLevel,
      saleRate: item.saleRate,
      mrp: item.mrp,
      reason: "Physical Stock Audit",
      notes: "",
    });
  };

  // Submit Adjustment
  const handleSaveAdjustment = async () => {
    if (!selectedItemForAdjust) return;
    setIsAdjusting(true);
    try {
      const res = await fetch("/api/inventory/stock", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId: selectedItemForAdjust.id,
          currentStock: Number(adjustForm.currentStock),
          minimumStockLevel: Number(adjustForm.minimumStockLevel),
          reorderLevel: Number(adjustForm.reorderLevel),
          maximumStockLevel: Number(adjustForm.maximumStockLevel),
          saleRate: Number(adjustForm.saleRate),
          mrp: Number(adjustForm.mrp),
          reason: adjustForm.reason,
          notes: adjustForm.notes,
          adjustedBy: "Inventory Desk",
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Stock updated for ${selectedItemForAdjust.itemName}`, "success");
        setSelectedItemForAdjust(null);
        fetchStockData(true);
      } else {
        showToast(data.error || "Update failed", "error");
      }
    } catch (err: any) {
      showToast(err.message || "Failed to update stock", "error");
    } finally {
      setIsAdjusting(false);
    }
  };

  // Submit New Stock Item
  const handleCreateNewItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemForm.itemName.trim()) {
      showToast("Item name is required", "error");
      return;
    }
    setIsSubmittingNew(true);
    try {
      const res = await fetch("/api/inventory/stock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newItemForm),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Created new stock item: ${newItemForm.itemName}`, "success");
        setIsNewItemModalOpen(false);
        setNewItemForm({
          itemName: "",
          genericName: "",
          itemCode: "",
          unitName: "Nos",
          initialStock: 100,
          minimumStockLevel: 10,
          reorderLevel: 20,
          maximumStockLevel: 250,
          saleRate: 50,
          mrp: 55,
          purchaseRate: 35,
          batchNo: "",
          brand: "",
          manufacturer: "",
        });
        fetchStockData(true);
      } else {
        showToast(data.error || "Creation failed", "error");
      }
    } catch (err: any) {
      showToast(err.message || "Failed to add item", "error");
    } finally {
      setIsSubmittingNew(false);
    }
  };

  // Export to CSV
  const handleExportCSV = () => {
    if (items.length === 0) {
      showToast("No stock records to export", "error");
      return;
    }
    const headers = [
      "Item Code",
      "Item Name",
      "Generic Formulation",
      "Category",
      "Current Stock",
      "Unit",
      "Min Stock Level",
      "Reorder Level",
      "Max Stock Level",
      "Stock Status",
      "Sale Rate (INR)",
      "MRP (INR)",
      "Batch No",
      "Expiry Date",
    ];

    const rows = filteredAndSortedItems.map((item) => [
      `"${item.itemCode}"`,
      `"${item.itemName.replace(/"/g, '""')}"`,
      `"${(item.genericName || "").replace(/"/g, '""')}"`,
      `"${item.categoryName}"`,
      item.currentStock,
      `"${item.unitName}"`,
      item.minimumStockLevel,
      item.reorderLevel,
      item.maximumStockLevel,
      `"${item.statusLabel}"`,
      item.saleRate,
      item.mrp,
      `"${item.batchNo || ""}"`,
      `"${item.expiryDate ? item.expiryDate.split("T")[0] : ""}"`,
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `hospital_stock_level_report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("Stock report CSV exported successfully");
  };

  // Filtered & Sorted Items
  const filteredAndSortedItems = useMemo(() => {
    let result = [...items];

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (i) =>
          i.itemName.toLowerCase().includes(q) ||
          i.genericName.toLowerCase().includes(q) ||
          i.itemCode.toLowerCase().includes(q) ||
          i.brand.toLowerCase().includes(q) ||
          i.manufacturer.toLowerCase().includes(q)
      );
    }

    // Status filter
    if (statusFilter === "in_stock") {
      result = result.filter((i) => i.stockStatus === "IN_STOCK");
    } else if (statusFilter === "low_stock") {
      result = result.filter((i) => i.stockStatus === "LOW_STOCK");
    } else if (statusFilter === "out_of_stock") {
      result = result.filter((i) => i.stockStatus === "OUT_OF_STOCK");
    } else if (statusFilter === "expiring_soon") {
      result = result.filter((i) => i.isExpiringSoon);
    }

    // Category filter
    if (categoryFilter !== "all") {
      result = result.filter((i) => String(i.categoryId) === categoryFilter || i.categoryName === categoryFilter);
    }

    // Sorting
    result.sort((a, b) => {
      if (sortBy === "stockAsc") return a.currentStock - b.currentStock;
      if (sortBy === "stockDesc") return b.currentStock - a.currentStock;
      if (sortBy === "name") return a.itemName.localeCompare(b.itemName);
      if (sortBy === "rate") return b.saleRate - a.saleRate;
      return 0;
    });

    return result;
  }, [items, searchQuery, statusFilter, categoryFilter, sortBy]);

  const {
    containerRef: tableContainerRef,
    visibleItems: visibleTableItems,
    topSpacerHeight,
    bottomSpacerHeight,
    isVirtualized,
  } = useVirtualRows(filteredAndSortedItems, { rowHeight: 56, overscan: 10, threshold: 80 });

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <StandardHeader />

      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed top-16 right-6 z-50 px-4 py-2.5 rounded-none shadow-xl border text-xs font-bold transition-all animate-in fade-in slide-in-from-top-2 ${
            toastMessage.type === "success"
              ? "bg-emerald-900 text-emerald-100 border-emerald-700"
              : "bg-rose-900 text-rose-100 border-rose-700"
          }`}
        >
          {toastMessage.text}
        </div>
      )}

      {/* Sub-header / Breadcrumbs & Actions */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 sticky top-14 z-20 shadow-2xs">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-none border border-slate-300 transition-colors"
              title="Return to Dashboard"
            >
              <ArrowLeft size={16} />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Hospital Inventory</span>
                <span className="text-slate-300">•</span>
                <span className="text-[11px] font-bold text-blue-600 bg-blue-50 px-1.5 py-0.2 border border-blue-200">
                  Live Stock Engine
                </span>
              </div>
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                <span>Stock List & Stock Levels</span>
              </h1>
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            <button
              onClick={() => fetchStockData(true)}
              disabled={isRefreshing}
              className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold border border-slate-300 flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Sync live inventory levels"
            >
              <RefreshCw size={13} className={isRefreshing ? "animate-spin text-blue-600" : ""} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              onClick={handleExportCSV}
              className="px-2.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold border border-slate-300 flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Export stock data to CSV file"
            >
              <FileSpreadsheet size={13} className="text-emerald-600" />
              <span>Export CSV</span>
            </button>

            <button
              onClick={() => window.print()}
              className="px-2.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold border border-slate-300 flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Print stock level summary"
            >
              <Printer size={13} className="text-slate-600" />
              <span className="hidden sm:inline">Print</span>
            </button>

            <button
              onClick={() => setIsNewItemModalOpen(true)}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus size={14} />
              <span>+ Add Stock Item</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-5 flex-1 space-y-4">
        {/* KPI Cards Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {/* 1. Total Catalog Items */}
          <div className="bg-white p-3.5 border border-slate-200 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Total Items</span>
              <div className="w-7 h-7 bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
                <Package size={15} />
              </div>
            </div>
            <div>
              <div className="text-2xl font-black text-slate-900 tracking-tight">{summary.totalItems}</div>
              <p className="text-[11px] text-slate-400 mt-0.5">Active stock catalogue</p>
            </div>
          </div>

          {/* 2. In Stock */}
          <div
            onClick={() => setStatusFilter(statusFilter === "in_stock" ? "all" : "in_stock")}
            className={`bg-white p-3.5 border transition-all cursor-pointer shadow-2xs flex flex-col justify-between ${
              statusFilter === "in_stock" ? "border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/20" : "border-slate-200 hover:border-emerald-300"
            }`}
          >
            <div className="flex items-center justify-between text-emerald-700 mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider">In Stock (Optimal)</span>
              <div className="w-7 h-7 bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
                <CheckCircle2 size={15} />
              </div>
            </div>
            <div>
              <div className="text-2xl font-black text-emerald-700 tracking-tight">{summary.inStockCount}</div>
              <p className="text-[11px] text-emerald-600 mt-0.5 font-medium">
                {summary.totalItems > 0 ? Math.round((summary.inStockCount / summary.totalItems) * 100) : 0}% of inventory
              </p>
            </div>
          </div>

          {/* 3. Low Stock Alert */}
          <div
            onClick={() => setStatusFilter(statusFilter === "low_stock" ? "all" : "low_stock")}
            className={`bg-white p-3.5 border transition-all cursor-pointer shadow-2xs flex flex-col justify-between ${
              statusFilter === "low_stock" ? "border-amber-500 ring-2 ring-amber-500/20 bg-amber-50/20" : "border-slate-200 hover:border-amber-300"
            }`}
          >
            <div className="flex items-center justify-between text-amber-700 mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider">Low Stock (Reorder)</span>
              <div className="w-7 h-7 bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-100">
                <AlertTriangle size={15} />
              </div>
            </div>
            <div>
              <div className="text-2xl font-black text-amber-700 tracking-tight">{summary.lowStockCount}</div>
              <p className="text-[11px] text-amber-600 mt-0.5 font-medium">Threshold exceeded</p>
            </div>
          </div>

          {/* 4. Out of Stock */}
          <div
            onClick={() => setStatusFilter(statusFilter === "out_of_stock" ? "all" : "out_of_stock")}
            className={`bg-white p-3.5 border transition-all cursor-pointer shadow-2xs flex flex-col justify-between ${
              statusFilter === "out_of_stock" ? "border-rose-500 ring-2 ring-rose-500/20 bg-rose-50/20" : "border-slate-200 hover:border-rose-300"
            }`}
          >
            <div className="flex items-center justify-between text-rose-700 mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider">Out of Stock</span>
              <div className="w-7 h-7 bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-100">
                <XCircle size={15} />
              </div>
            </div>
            <div>
              <div className="text-2xl font-black text-rose-700 tracking-tight">{summary.outOfStockCount}</div>
              <p className="text-[11px] text-rose-600 mt-0.5 font-medium">Critical replenishment</p>
            </div>
          </div>

          {/* 5. Inventory Valuation */}
          <div className="bg-white p-3.5 border border-slate-200 shadow-2xs flex flex-col justify-between col-span-2 sm:col-span-1">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Stock Valuation</span>
              <div className="w-7 h-7 bg-slate-100 text-slate-700 flex items-center justify-center border border-slate-200 font-bold text-xs">
                ₹
              </div>
            </div>
            <div>
              <div className="text-xl font-black text-slate-900 tracking-tight">
                ₹{summary.totalValuation.toLocaleString("en-IN")}
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">{summary.totalStockUnits.toLocaleString("en-IN")} total units</p>
            </div>
          </div>
        </div>

        {/* Filters & Control Panel */}
        <div className="bg-white border border-slate-200 p-3.5 space-y-3 shadow-2xs">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by medicine/item name, generic formulation, code (MED-...), brand..."
                className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded-none text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-600 focus:bg-white transition"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Category Dropdown */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-500 shrink-0">Category:</span>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="bg-white border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-800 rounded-none focus:outline-none focus:border-blue-600 cursor-pointer"
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.category_name}>
                    {c.category_name}
                  </option>
                ))}
              </select>

              {/* Sort By */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="bg-white border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-800 rounded-none focus:outline-none focus:border-blue-600 cursor-pointer"
              >
                <option value="stockAsc">Stock: Lowest First (Critical)</option>
                <option value="stockDesc">Stock: Highest First</option>
                <option value="name">Name: A to Z</option>
                <option value="rate">Price: High to Low</option>
              </select>

              {/* View Mode Toggle */}
              <div className="flex border border-slate-300 overflow-hidden">
                <button
                  onClick={() => setViewMode("table")}
                  className={`px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                    viewMode === "table" ? "bg-blue-600 text-white" : "bg-white text-slate-700 hover:bg-slate-100"
                  }`}
                  title="Table grid view"
                >
                  Table
                </button>
                <button
                  onClick={() => setViewMode("cards")}
                  className={`px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                    viewMode === "cards" ? "bg-blue-600 text-white" : "bg-white text-slate-700 hover:bg-slate-100"
                  }`}
                  title="Visual cards view"
                >
                  Cards
                </button>
              </div>
            </div>
          </div>

          {/* Quick Status Filter Tabs */}
          <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-slate-100 text-xs">
            <span className="text-[11px] font-bold text-slate-400 mr-1 uppercase">Filter:</span>

            <button
              onClick={() => setStatusFilter("all")}
              className={`px-2.5 py-1 text-[11px] font-bold transition cursor-pointer border ${
                statusFilter === "all"
                  ? "bg-slate-800 text-white border-slate-800"
                  : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200"
              }`}
            >
              All Items ({items.length})
            </button>

            <button
              onClick={() => setStatusFilter("in_stock")}
              className={`px-2.5 py-1 text-[11px] font-bold transition cursor-pointer border flex items-center gap-1 ${
                statusFilter === "in_stock"
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              In Stock ({summary.inStockCount})
            </button>

            <button
              onClick={() => setStatusFilter("low_stock")}
              className={`px-2.5 py-1 text-[11px] font-bold transition cursor-pointer border flex items-center gap-1 ${
                statusFilter === "low_stock"
                  ? "bg-amber-600 text-white border-amber-600"
                  : "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              Low Stock Alert ({summary.lowStockCount})
            </button>

            <button
              onClick={() => setStatusFilter("out_of_stock")}
              className={`px-2.5 py-1 text-[11px] font-bold transition cursor-pointer border flex items-center gap-1 ${
                statusFilter === "out_of_stock"
                  ? "bg-rose-600 text-white border-rose-600"
                  : "bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
              Out of Stock ({summary.outOfStockCount})
            </button>

            {summary.expiringSoonCount > 0 && (
              <button
                onClick={() => setStatusFilter("expiring_soon")}
                className={`px-2.5 py-1 text-[11px] font-bold transition cursor-pointer border flex items-center gap-1 ${
                  statusFilter === "expiring_soon"
                    ? "bg-purple-600 text-white border-purple-600"
                    : "bg-purple-50 text-purple-800 border-purple-200 hover:bg-purple-100"
                }`}
              >
                <Clock size={11} />
                Expiring Soon ({summary.expiringSoonCount})
              </button>
            )}

            <div className="ml-auto text-[11px] text-slate-400">
              Showing <span className="font-bold text-slate-700">{filteredAndSortedItems.length}</span> of {items.length} items
            </div>
          </div>
        </div>

        {/* Content Body: Loading / Empty / Data */}
        {isLoading ? (
          <div className="bg-white border border-slate-200 p-12 text-center shadow-2xs">
            <RefreshCw size={24} className="animate-spin text-blue-600 mx-auto mb-3" />
            <p className="text-sm font-bold text-slate-700">Loading stock inventory and real-time levels...</p>
            <p className="text-xs text-slate-400 mt-1">Cross-referencing billing items and branch stock ledgers</p>
          </div>
        ) : filteredAndSortedItems.length === 0 ? (
          <div className="bg-white border border-slate-200 p-12 text-center shadow-2xs">
            <Package size={36} className="text-slate-300 mx-auto mb-3" />
            <h3 className="text-sm font-bold text-slate-700 uppercase">No Stock Items Found</h3>
            <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
              No inventory records match your current search or filter criteria. Try clearing search or status filters.
            </p>
            <button
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("all");
                setCategoryFilter("all");
              }}
              className="mt-4 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold border border-slate-300 cursor-pointer"
            >
              Clear All Filters
            </button>
          </div>
        ) : viewMode === "table" ? (
          /* TABLE VIEW */
          <div className="bg-white border border-slate-200 shadow-2xs overflow-hidden">
            <div ref={tableContainerRef} className={`overflow-x-auto ${isVirtualized ? 'max-h-[72vh] overflow-y-auto' : ''}`}>
              <table className="w-full text-left border-collapse text-xs">
                <thead className={isVirtualized ? "sticky top-0 z-10" : undefined}>
                  <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 text-[11px] uppercase tracking-wider font-extrabold">
                    <th className="py-2.5 px-3">Item Code</th>
                    <th className="py-2.5 px-3">Item & Formulation</th>
                    <th className="py-2.5 px-3 text-center">Unit</th>
                    <th className="py-2.5 px-3">Stock Level & Gauge</th>
                    <th className="py-2.5 px-3 text-right">Current Stock</th>
                    <th className="py-2.5 px-3 text-right">Min / Reorder</th>
                    <th className="py-2.5 px-3 text-right">Sale Price / MRP</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {topSpacerHeight > 0 && (
                    <tr aria-hidden="true">
                      <td colSpan={9} style={{ height: topSpacerHeight, padding: 0, border: 0 }} />
                    </tr>
                  )}
                  {visibleTableItems.map((item) => {
                    const isZeroOrNegative = item.currentStock <= 0;
                    const isBelowReorder =
                      !isZeroOrNegative &&
                      ((item.reorderLevel > 0 && item.currentStock <= item.reorderLevel) ||
                        (item.minimumStockLevel > 0 && item.currentStock <= item.minimumStockLevel));

                    return (
                      <tr
                        key={item.id}
                        className={`hover:bg-blue-50/50 transition-colors ${
                          isZeroOrNegative ? "bg-rose-50/30" : isBelowReorder ? "bg-amber-50/20" : ""
                        }`}
                      >
                        {/* Item Code */}
                        <td className="py-2.5 px-3 shrink-0">
                          <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 bg-slate-100 text-slate-800 border border-slate-200">
                            {item.itemCode}
                          </span>
                        </td>

                        {/* Item Name & Generic */}
                        <td className="py-2.5 px-3 min-w-[220px]">
                          <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                            <span>{item.itemName}</span>
                            {item.isExpiringSoon && (
                              <span className="text-[10px] bg-purple-100 text-purple-800 font-bold px-1 py-0.2 border border-purple-200">
                                Exp in {item.daysUntilExpiry}d
                              </span>
                            )}
                          </div>
                          {item.genericName && (
                            <div className="text-[11px] text-slate-500 truncate max-w-xs">{item.genericName}</div>
                          )}
                          <div className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-2">
                            <span>Category: {item.categoryName}</span>
                            {item.brand && <span>• Brand: {item.brand}</span>}
                          </div>
                        </td>

                        {/* Unit */}
                        <td className="py-2.5 px-3 text-center">
                          <span className="text-[11px] text-slate-600 bg-slate-100 px-1.5 py-0.5 border border-slate-200 font-bold">
                            {item.unitName}
                          </span>
                        </td>

                        {/* Stock Level & Visual Gauge */}
                        <td className="py-2.5 px-3 min-w-[180px]">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[10px] font-bold">
                              <span
                                className={
                                  isZeroOrNegative
                                    ? "text-rose-700"
                                    : isBelowReorder
                                    ? "text-amber-700"
                                    : "text-emerald-700"
                                }
                              >
                                {item.currentStock} {item.unitName}
                              </span>
                              <span className="text-slate-400">
                                Max: {item.maximumStockLevel > 0 ? item.maximumStockLevel : "100"}
                              </span>
                            </div>

                            {/* Visual Progress Bar */}
                            <div className="w-full bg-slate-200 h-2 rounded-none overflow-hidden relative">
                              <div
                                className={`h-full transition-all duration-300 ${
                                  isZeroOrNegative
                                    ? "bg-rose-500 w-0"
                                    : isBelowReorder
                                    ? "bg-amber-500"
                                    : "bg-emerald-500"
                                }`}
                                style={{ width: `${Math.max(item.currentStock > 0 ? 5 : 0, item.stockPercentage)}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        {/* Current Stock Number */}
                        <td className="py-2.5 px-3 text-right">
                          <div
                            className={`font-mono text-sm font-black ${
                              isZeroOrNegative
                                ? "text-rose-600"
                                : isBelowReorder
                                ? "text-amber-600"
                                : "text-emerald-700"
                            }`}
                          >
                            {item.currentStock}
                          </div>
                          <div className="text-[10px] text-slate-400">Branch: {item.branchStock}</div>
                        </td>

                        {/* Min / Reorder Thresholds */}
                        <td className="py-2.5 px-3 text-right">
                          <div className="text-[11px] font-bold text-slate-700">
                            Min: {item.minimumStockLevel}
                          </div>
                          <div className="text-[10px] text-amber-600 font-semibold">
                            Reorder: {item.reorderLevel}
                          </div>
                        </td>

                        {/* Sale Price / MRP */}
                        <td className="py-2.5 px-3 text-right">
                          <div className="font-mono text-xs font-bold text-slate-900">
                            ₹{item.saleRate}
                          </div>
                          <div className="text-[10px] text-slate-400 line-through">MRP: ₹{item.mrp}</div>
                        </td>

                        {/* Status Chip */}
                        <td className="py-2.5 px-3 text-center">
                          {item.stockStatus === "OUT_OF_STOCK" && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2 py-0.5 bg-rose-100 text-rose-800 border border-rose-300">
                              <XCircle size={11} /> Out of Stock
                            </span>
                          )}
                          {item.stockStatus === "LOW_STOCK" && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2 py-0.5 bg-amber-100 text-amber-800 border border-amber-300">
                              <AlertTriangle size={11} /> Low Stock
                            </span>
                          )}
                          {item.stockStatus === "IN_STOCK" && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2 py-0.5 bg-emerald-100 text-emerald-800 border border-emerald-300">
                              <CheckCircle2 size={11} /> In Stock
                            </span>
                          )}
                        </td>

                        {/* Action: Quick Adjust */}
                        <td className="py-2.5 px-3 text-right">
                          <button
                            onClick={() => handleOpenAdjust(item)}
                            className="px-2.5 py-1 bg-white hover:bg-blue-50 text-blue-700 hover:text-blue-800 border border-blue-300 font-bold text-[11px] transition cursor-pointer"
                          >
                            Adjust Level
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {bottomSpacerHeight > 0 && (
                    <tr aria-hidden="true">
                      <td colSpan={9} style={{ height: bottomSpacerHeight, padding: 0, border: 0 }} />
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          /* CARDS VIEW */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {filteredAndSortedItems.map((item) => {
              const isZeroOrNegative = item.currentStock <= 0;
              const isBelowReorder =
                !isZeroOrNegative &&
                ((item.reorderLevel > 0 && item.currentStock <= item.reorderLevel) ||
                  (item.minimumStockLevel > 0 && item.currentStock <= item.minimumStockLevel));

              return (
                <div
                  key={item.id}
                  className={`bg-white border p-4 shadow-2xs flex flex-col justify-between transition-all ${
                    isZeroOrNegative
                      ? "border-rose-300 hover:border-rose-400 bg-rose-50/15"
                      : isBelowReorder
                      ? "border-amber-300 hover:border-amber-400 bg-amber-50/15"
                      : "border-slate-200 hover:border-blue-400"
                  }`}
                >
                  <div>
                    {/* Top Tag & Status */}
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 bg-slate-100 text-slate-800 border border-slate-200">
                        {item.itemCode}
                      </span>
                      {item.stockStatus === "OUT_OF_STOCK" && (
                        <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 bg-rose-100 text-rose-800 border border-rose-300 flex items-center gap-1">
                          <XCircle size={10} /> Out of Stock
                        </span>
                      )}
                      {item.stockStatus === "LOW_STOCK" && (
                        <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1">
                          <AlertTriangle size={10} /> Low Stock
                        </span>
                      )}
                      {item.stockStatus === "IN_STOCK" && (
                        <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                          <CheckCircle2 size={10} /> In Stock
                        </span>
                      )}
                    </div>

                    {/* Title */}
                    <h3 className="font-black text-slate-900 text-sm leading-tight mb-1">{item.itemName}</h3>
                    {item.genericName && (
                      <p className="text-[11px] text-slate-500 line-clamp-1 mb-2">{item.genericName}</p>
                    )}

                    {/* Stock Meter */}
                    <div className="p-2.5 bg-slate-50 border border-slate-200 mb-3 space-y-1.5">
                      <div className="flex items-baseline justify-between">
                        <span className="text-[10px] font-bold uppercase text-slate-500">Live Quantity</span>
                        <div className="flex items-baseline gap-1">
                          <span
                            className={`text-xl font-black font-mono ${
                              isZeroOrNegative
                                ? "text-rose-600"
                                : isBelowReorder
                                ? "text-amber-600"
                                : "text-emerald-700"
                            }`}
                          >
                            {item.currentStock}
                          </span>
                          <span className="text-xs font-bold text-slate-500">{item.unitName}</span>
                        </div>
                      </div>

                      {/* Gauge Bar */}
                      <div className="w-full bg-slate-200 h-2 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            isZeroOrNegative
                              ? "bg-rose-500 w-0"
                              : isBelowReorder
                              ? "bg-amber-500"
                              : "bg-emerald-500"
                          }`}
                          style={{ width: `${Math.max(item.currentStock > 0 ? 5 : 0, item.stockPercentage)}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-slate-400 font-semibold">
                        <span>Min: {item.minimumStockLevel}</span>
                        <span>Reorder: {item.reorderLevel}</span>
                        <span>Max: {item.maximumStockLevel > 0 ? item.maximumStockLevel : "100"}</span>
                      </div>
                    </div>

                    {/* Details Grid */}
                    <div className="grid grid-cols-2 gap-1.5 text-[11px] mb-3 text-slate-600">
                      <div>
                        <span className="text-slate-400">Sale Rate:</span>{" "}
                        <span className="font-bold text-slate-900">₹{item.saleRate}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">MRP:</span>{" "}
                        <span className="font-bold text-slate-900">₹{item.mrp}</span>
                      </div>
                      {item.batchNo && (
                        <div className="col-span-2 text-[10px] text-slate-500 truncate">
                          Batch: <span className="font-mono font-bold text-slate-700">{item.batchNo}</span>
                          {item.expiryDate && <span> • Exp: {item.expiryDate.split("T")[0]}</span>}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Card Bottom Button */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[10px] text-slate-400">Cat: {item.categoryName}</span>
                    <button
                      onClick={() => handleOpenAdjust(item)}
                      className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-2xs transition cursor-pointer"
                    >
                      Adjust Stock
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* MODAL 1: Adjust Stock & Thresholds */}
      {selectedItemForAdjust && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-300 shadow-2xl w-full max-w-lg rounded-none animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="bg-slate-100 px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-blue-600" />
                <h3 className="font-bold text-sm text-slate-900 uppercase tracking-wider">
                  Adjust Stock & Thresholds
                </h3>
              </div>
              <button
                onClick={() => setSelectedItemForAdjust(null)}
                className="text-slate-400 hover:text-slate-700 font-bold text-base px-2 py-0.5 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Body */}
            <div className="p-4 space-y-4 max-h-[75vh] overflow-y-auto">
              {/* Item Info Banner */}
              <div className="p-3 bg-blue-50 border border-blue-200">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold px-1.5 py-0.2 bg-white text-blue-800 border border-blue-200">
                    {selectedItemForAdjust.itemCode}
                  </span>
                  <span className="text-[11px] font-bold text-slate-600">
                    Current:{" "}
                    <strong className="text-slate-900 font-mono text-sm">
                      {selectedItemForAdjust.currentStock} {selectedItemForAdjust.unitName}
                    </strong>
                  </span>
                </div>
                <h4 className="text-sm font-extrabold text-slate-900 mt-1">{selectedItemForAdjust.itemName}</h4>
                {selectedItemForAdjust.genericName && (
                  <p className="text-[11px] text-slate-600">{selectedItemForAdjust.genericName}</p>
                )}
              </div>

              {/* Quantities Form */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    New Current Stock ({selectedItemForAdjust.unitName}) *
                  </label>
                  <input
                    type="number"
                    value={adjustForm.currentStock}
                    onChange={(e) => setAdjustForm({ ...adjustForm, currentStock: parseFloat(e.target.value) || 0 })}
                    className="w-full p-2 bg-white border border-slate-300 font-mono text-sm font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                    required
                  />
                  <span className="text-[10px] text-slate-400">Difference: {adjustForm.currentStock - selectedItemForAdjust.currentStock} units</span>
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Reorder Trigger Level
                  </label>
                  <input
                    type="number"
                    value={adjustForm.reorderLevel}
                    onChange={(e) => setAdjustForm({ ...adjustForm, reorderLevel: parseFloat(e.target.value) || 0 })}
                    className="w-full p-2 bg-white border border-slate-300 font-mono text-sm font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                  <span className="text-[10px] text-slate-400">Alert triggered below this</span>
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Minimum Stock Level
                  </label>
                  <input
                    type="number"
                    value={adjustForm.minimumStockLevel}
                    onChange={(e) => setAdjustForm({ ...adjustForm, minimumStockLevel: parseFloat(e.target.value) || 0 })}
                    className="w-full p-2 bg-white border border-slate-300 font-mono text-sm font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Maximum Capacity
                  </label>
                  <input
                    type="number"
                    value={adjustForm.maximumStockLevel}
                    onChange={(e) => setAdjustForm({ ...adjustForm, maximumStockLevel: parseFloat(e.target.value) || 0 })}
                    className="w-full p-2 bg-white border border-slate-300 font-mono text-sm font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              {/* Pricing Form */}
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Sale Rate (₹)
                  </label>
                  <input
                    type="number"
                    value={adjustForm.saleRate}
                    onChange={(e) => setAdjustForm({ ...adjustForm, saleRate: parseFloat(e.target.value) || 0 })}
                    className="w-full p-2 bg-white border border-slate-300 font-mono text-sm font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    MRP (₹)
                  </label>
                  <input
                    type="number"
                    value={adjustForm.mrp}
                    onChange={(e) => setAdjustForm({ ...adjustForm, mrp: parseFloat(e.target.value) || 0 })}
                    className="w-full p-2 bg-white border border-slate-300 font-mono text-sm font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              {/* Reason & Audit Note */}
              <div className="space-y-2 pt-2 border-t border-slate-200">
                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Adjustment Reason *
                  </label>
                  <select
                    value={adjustForm.reason}
                    onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
                    className="w-full p-2 bg-white border border-slate-300 text-xs font-bold text-slate-800 rounded-none focus:outline-none focus:border-blue-600"
                  >
                    <option value="Physical Stock Audit">Physical Stock Count / Audit</option>
                    <option value="Goods Receipt Inward">Goods Receipt Inward / Purchase</option>
                    <option value="Damaged / Expired Write-off">Damaged / Expired Write-off</option>
                    <option value="Inter-ward Transfer">Inter-ward / Department Transfer</option>
                    <option value="Data Correction">Data Entry Correction</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Audit Notes / Remarks
                  </label>
                  <textarea
                    rows={2}
                    value={adjustForm.notes}
                    onChange={(e) => setAdjustForm({ ...adjustForm, notes: e.target.value })}
                    placeholder="Enter audit notes or batch reference..."
                    className="w-full p-2 bg-white border border-slate-300 text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-600 rounded-none"
                  />
                </div>
              </div>

              {/* Preview of resulting state */}
              <div className="p-2.5 bg-slate-100 border border-slate-200 flex items-center justify-between text-xs">
                <span className="font-bold text-slate-600">Calculated Health Status:</span>
                {adjustForm.currentStock <= 0 ? (
                  <span className="text-rose-700 font-extrabold uppercase">Out of Stock</span>
                ) : adjustForm.currentStock <= adjustForm.reorderLevel ? (
                  <span className="text-amber-700 font-extrabold uppercase">Low Stock (Reorder Alert)</span>
                ) : (
                  <span className="text-emerald-700 font-extrabold uppercase">In Stock (Healthy)</span>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="bg-slate-50 px-4 py-3 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedItemForAdjust(null)}
                className="px-3 py-1.5 bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveAdjustment}
                disabled={isAdjusting}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-2xs transition cursor-pointer flex items-center gap-1.5"
              >
                {isAdjusting ? <RefreshCw size={13} className="animate-spin" /> : null}
                <span>Save Stock Changes</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Add New Stock Item */}
      {isNewItemModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-300 shadow-2xl w-full max-w-lg rounded-none animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="bg-slate-100 px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Plus className="w-4 h-4 text-blue-600" />
                <h3 className="font-bold text-sm text-slate-900 uppercase tracking-wider">
                  Register New Stock Item
                </h3>
              </div>
              <button
                onClick={() => setIsNewItemModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 font-bold text-base px-2 py-0.5 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Body */}
            <form onSubmit={handleCreateNewItem} className="p-4 space-y-3 max-h-[75vh] overflow-y-auto">
              <div>
                <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                  Item / Medicine Name *
                </label>
                <input
                  type="text"
                  value={newItemForm.itemName}
                  onChange={(e) => setNewItemForm({ ...newItemForm, itemName: e.target.value })}
                  placeholder="e.g. Amikacin 500mg Injection"
                  className="w-full p-2 bg-white border border-slate-300 text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                  Generic Formulation / Scientific Name
                </label>
                <input
                  type="text"
                  value={newItemForm.genericName}
                  onChange={(e) => setNewItemForm({ ...newItemForm, genericName: e.target.value })}
                  placeholder="e.g. Amikacin Sulphate 500mg"
                  className="w-full p-2 bg-white border border-slate-300 text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Item Code (Optional)
                  </label>
                  <input
                    type="text"
                    value={newItemForm.itemCode}
                    onChange={(e) => setNewItemForm({ ...newItemForm, itemCode: e.target.value })}
                    placeholder="Auto: MED-012"
                    className="w-full p-2 bg-white border border-slate-300 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Unit of Measurement
                  </label>
                  <select
                    value={newItemForm.unitName}
                    onChange={(e) => setNewItemForm({ ...newItemForm, unitName: e.target.value })}
                    className="w-full p-2 bg-white border border-slate-300 text-xs font-bold text-slate-800 rounded-none focus:outline-none focus:border-blue-600"
                  >
                    <option value="Nos">Nos</option>
                    <option value="Strip">Strip</option>
                    <option value="Bottle">Bottle</option>
                    <option value="Box">Box</option>
                    <option value="Vial">Vial</option>
                    <option value="Ampoule">Ampoule</option>
                    <option value="Pack">Pack</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Initial Stock *
                  </label>
                  <input
                    type="number"
                    value={newItemForm.initialStock}
                    onChange={(e) => setNewItemForm({ ...newItemForm, initialStock: parseFloat(e.target.value) || 0 })}
                    className="w-full p-2 bg-white border border-slate-300 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Min Stock
                  </label>
                  <input
                    type="number"
                    value={newItemForm.minimumStockLevel}
                    onChange={(e) => setNewItemForm({ ...newItemForm, minimumStockLevel: parseFloat(e.target.value) || 0 })}
                    className="w-full p-2 bg-white border border-slate-300 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Reorder Level
                  </label>
                  <input
                    type="number"
                    value={newItemForm.reorderLevel}
                    onChange={(e) => setNewItemForm({ ...newItemForm, reorderLevel: parseFloat(e.target.value) || 0 })}
                    className="w-full p-2 bg-white border border-slate-300 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Sale Rate (₹)
                  </label>
                  <input
                    type="number"
                    value={newItemForm.saleRate}
                    onChange={(e) => setNewItemForm({ ...newItemForm, saleRate: parseFloat(e.target.value) || 0 })}
                    className="w-full p-2 bg-white border border-slate-300 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    MRP (₹)
                  </label>
                  <input
                    type="number"
                    value={newItemForm.mrp}
                    onChange={(e) => setNewItemForm({ ...newItemForm, mrp: parseFloat(e.target.value) || 0 })}
                    className="w-full p-2 bg-white border border-slate-300 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Purchase Rate (₹)
                  </label>
                  <input
                    type="number"
                    value={newItemForm.purchaseRate}
                    onChange={(e) => setNewItemForm({ ...newItemForm, purchaseRate: parseFloat(e.target.value) || 0 })}
                    className="w-full p-2 bg-white border border-slate-300 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Batch Number
                  </label>
                  <input
                    type="text"
                    value={newItemForm.batchNo}
                    onChange={(e) => setNewItemForm({ ...newItemForm, batchNo: e.target.value })}
                    placeholder="e.g. B26-09"
                    className="w-full p-2 bg-white border border-slate-300 text-xs font-mono font-semibold text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Manufacturer / Brand
                  </label>
                  <input
                    type="text"
                    value={newItemForm.manufacturer}
                    onChange={(e) => setNewItemForm({ ...newItemForm, manufacturer: e.target.value })}
                    placeholder="e.g. Cipla / Sun Pharma"
                    className="w-full p-2 bg-white border border-slate-300 text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              {/* Footer */}
              <div className="bg-slate-50 -mx-4 -mb-3 p-3 border-t border-slate-200 flex items-center justify-end gap-2 mt-4">
                <button
                  type="button"
                  onClick={() => setIsNewItemModalOpen(false)}
                  className="px-3 py-1.5 bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingNew}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-2xs transition cursor-pointer flex items-center gap-1.5"
                >
                  {isSubmittingNew ? <RefreshCw size={13} className="animate-spin" /> : null}
                  <span>Save Item & Initialize Stock</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
