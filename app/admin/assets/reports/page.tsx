"use client";

import { useState, useEffect } from "react";
import { ArrowLeft, Download, Building2, BarChart3, Activity, Clock } from "lucide-react";
import AssetSidebar from "../components/AssetSidebar";

export default function AssetReportsPage() {
  const [reports, setReports] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [departments, setDepartments] = useState<any[]>([]);
  const [selectedDept, setSelectedDept] = useState("");

  useEffect(() => {
    // Fetch departments for filter
    fetch("/api/admin/departments")
      .then(res => res.json())
      .then(data => setDepartments(data))
      .catch(console.error);
  }, []);

  useEffect(() => {
    setIsLoading(true);
    fetch(`/api/admin/assets/reports${selectedDept ? `?departmentId=${selectedDept}` : ''}`)
      .then(res => res.json())
      .then(data => setReports(data))
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [selectedDept]);

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center p-6 bg-slate-200">
        <div className="bg-white p-6 shadow-md border border-slate-300 text-slate-700 font-bold flex items-center gap-2">
          <Clock className="w-5 h-5 animate-spin text-blue-600" />
          Generating Reports...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-200 text-slate-900 flex">
      <AssetSidebar
        currentModule="reports"
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(prev => !prev)}
      />

      <main className="flex-1 min-w-0 p-3 sm:p-5 space-y-4 overflow-x-hidden">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-white p-4 rounded-none shadow-[0_2px_10px_rgba(0,0,0,0.04)] border border-slate-200 gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Department Asset Report</h1>
            <p className="text-slate-500 text-xs font-medium">Summary and valuation of assets across departments</p>
          </div>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <select
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            className="px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50 flex-1 sm:flex-none"
          >
            <option value="">All Departments</option>
            {departments.map(d => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
          <button className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium transition-colors shadow-sm">
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Export CSV</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {reports.map((report, idx) => (
          <div key={idx} className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 hover:shadow-md transition-shadow">
            <div className="flex items-center gap-3 mb-4 pb-4 border-b border-slate-100">
              <div className="p-2.5 bg-blue-50 rounded-lg">
                <Building2 className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-800">{report.departmentName}</h3>
                <p className="text-sm text-slate-500">{report.totalAssets} Total Assets</p>
              </div>
            </div>
            
            <div className="space-y-4">
              <div className="flex justify-between items-center bg-slate-50 p-3 rounded-lg">
                <span className="flex items-center gap-2 text-slate-600 text-sm font-medium">
                  <BarChart3 className="w-4 h-4 text-emerald-500" />
                  Total Value
                </span>
                <span className="font-bold text-slate-800">${report.totalValue.toFixed(2)}</span>
              </div>
              
              <div className="flex justify-between items-center text-sm">
                <span className="flex items-center gap-2 text-slate-600">
                  <Activity className="w-4 h-4 text-blue-500" />
                  Active Assets
                </span>
                <span className="font-semibold text-slate-800">{report.activeAssets}</span>
              </div>
              
              <div className="flex justify-between items-center text-sm">
                <span className="flex items-center gap-2 text-slate-600">
                  <Clock className="w-4 h-4 text-amber-500" />
                  In Maintenance
                </span>
                <span className="font-semibold text-slate-800">{report.maintenanceAssets}</span>
              </div>
            </div>
          </div>
        ))}

        {reports.length === 0 && (
          <div className="col-span-full py-12 text-center bg-white rounded-xl border border-slate-200 border-dashed">
            <BarChart3 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="text-lg font-medium text-slate-900">No Asset Data</h3>
            <p className="text-slate-500">No assets found for the selected criteria.</p>
          </div>
        )}
      </div>
      </main>
    </div>
  );
}
