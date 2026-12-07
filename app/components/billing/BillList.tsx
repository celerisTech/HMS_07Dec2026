'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Search, Eye, Printer, RefreshCw, X, ArrowLeft, Plus, Receipt } from 'lucide-react';
import { toast } from 'sonner';
import { formatCurrency, formatDate } from '@/lib/utils/format';

import { hmsStore } from '@/lib/services/store.service';

export default function BillList() {
  const router = useRouter();
  const [bills, setBills] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    type: '',
    status: '',
    from: '',
    to: '',
    search: '',
  });

  useEffect(() => {
    const cacheKey = `bills_${JSON.stringify(filters)}`;
    const cached = hmsStore.get<any[]>(cacheKey);
    if (cached) {
      setBills(cached);
      setLoading(false);
      fetchBills(false);
    } else {
      fetchBills(true);
    }
  }, [filters]);

  const fetchBills = async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.type) params.append('type', filters.type);
      if (filters.status) params.append('status', filters.status);
      if (filters.from) params.append('from', filters.from);
      if (filters.to) params.append('to', filters.to);
      if (filters.search) params.append('search', filters.search);

      const response = await fetch(`/api/bills?${params.toString()}`);
      const result = await response.json();

      if (result.success) {
        setBills(result.data || []);
        hmsStore.set(`bills_${JSON.stringify(filters)}`, result.data || [], 60000);
      } else {
        if (showSpinner) toast.error(result.error || 'Failed to fetch bills');
        if (showSpinner) setBills([]);
      }
    } catch (error: any) {
      console.error('Error fetching bills:', error);
      if (showSpinner) toast.error('Failed to fetch bills');
      if (showSpinner) setBills([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 p-4 sm:p-6 space-y-4">
      {/* Header & Action Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-200/90 p-4 rounded-2xl border border-slate-300 shadow-sm">
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="p-2 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-300 border border-slate-300 rounded-xl transition-all shadow-2xs">
            <ArrowLeft size={18} />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">Invoices & Patient Billing</h1>
              <span className="bg-blue-100 text-blue-800 border border-blue-300 px-2 py-0.5 rounded-full text-xs font-bold shadow-2xs">
                {bills.length} Invoices
              </span>
            </div>
            <p className="text-slate-600 text-xs font-medium">Outpatient, Inpatient & Diagnostic Billing Ledger</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => fetchBills()}
            className="p-2.5 bg-slate-100 hover:bg-slate-300 text-slate-700 rounded-xl border border-slate-300 transition-colors shadow-2xs cursor-pointer"
            title="Refresh records"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin text-blue-600' : ''} />
          </button>
          <Link
            href="/billing/advance"
            className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 hover:scale-[1.01] transition-all cursor-pointer"
          >
            <Receipt size={16} />
            <span>New Bill Receipt</span>
          </Link>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-slate-200/90 p-3 rounded-xl border border-slate-300 shadow-2xs">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 text-xs">
          <div>
            <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">Bill Type</label>
            <select
              value={filters.type}
              onChange={(e) => setFilters({ ...filters, type: e.target.value })}
              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-blue-500 shadow-2xs"
            >
              <option value="">All Types (OP/IP)</option>
              <option value="OP">OP Consultation</option>
              <option value="IP">IP Admission</option>
              <option value="DIAGNOSTIC">Diagnostic Test</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">Payment Status</label>
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-blue-500 shadow-2xs"
            >
              <option value="">All Statuses</option>
              <option value="paid">Paid Full</option>
              <option value="partial">Partial</option>
              <option value="pending">Pending</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">From Date</label>
            <input
              type="date"
              value={filters.from}
              onChange={(e) => setFilters({ ...filters, from: e.target.value })}
              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-900 focus:ring-2 focus:ring-blue-500 shadow-2xs"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">To Date</label>
            <input
              type="date"
              value={filters.to}
              onChange={(e) => setFilters({ ...filters, to: e.target.value })}
              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-900 focus:ring-2 focus:ring-blue-500 shadow-2xs"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">Search</label>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Bill # or Patient name..."
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                className="w-full pl-8 pr-7 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-900 focus:ring-2 focus:ring-blue-500 shadow-2xs placeholder:text-slate-400"
              />
              {filters.search && (
                <button
                  onClick={() => setFilters({ ...filters, search: '' })}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 text-xs font-bold cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Excel-Style Structured Bills Table Container */}
      <div className="bg-slate-200/90 rounded-2xl shadow-xl border border-slate-300 overflow-hidden">
        {/* Top Accent Line */}
        <div className="h-1 w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-sky-500" />

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            {/* Standard Excel Header */}
            <thead className="bg-slate-200 border-b border-slate-300">
              <tr className="divide-x divide-slate-300 text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                <th className="px-3 py-2.5 text-center w-12 bg-slate-300/60">#</th>
                <th className="px-3.5 py-2.5 min-w-[130px]">Bill Number</th>
                <th className="px-3.5 py-2.5 min-w-[110px]">Date</th>
                <th className="px-4 py-2.5 min-w-[200px]">Patient Name</th>
                <th className="px-3.5 py-2.5 text-center min-w-[90px]">Type</th>
                <th className="px-3.5 py-2.5 text-right min-w-[120px]">Total Amount</th>
                <th className="px-3.5 py-2.5 text-center min-w-[100px]">Status</th>
                <th className="px-3.5 py-2.5 text-center min-w-[140px] bg-slate-300/40">Actions</th>
              </tr>
            </thead>

            {/* Excel Grid Body */}
            <tbody className="divide-y divide-slate-200 bg-white text-xs">
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} className="divide-x divide-slate-200 animate-pulse">
                    <td className="px-3 py-2.5 text-center bg-slate-50"><div className="h-3 bg-slate-200 rounded w-4 mx-auto" /></td>
                    <td className="px-3.5 py-2.5"><div className="h-3 bg-slate-200 rounded w-20" /></td>
                    <td className="px-3.5 py-2.5"><div className="h-3 bg-slate-200 rounded w-16" /></td>
                    <td className="px-4 py-2.5"><div className="h-3 bg-slate-200 rounded w-32" /></td>
                    <td className="px-3.5 py-2.5 text-center"><div className="h-4 bg-slate-200 rounded w-10 mx-auto" /></td>
                    <td className="px-3.5 py-2.5 text-right"><div className="h-3 bg-slate-200 rounded w-16 ml-auto" /></td>
                    <td className="px-3.5 py-2.5 text-center"><div className="h-4 bg-slate-200 rounded w-16 mx-auto" /></td>
                    <td className="px-3.5 py-2.5 text-center"><div className="h-5 bg-slate-200 rounded w-20 mx-auto" /></td>
                  </tr>
                ))
              ) : bills.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-slate-500 font-medium bg-slate-50">
                    <div className="max-w-xs mx-auto space-y-2">
                      <p className="text-sm font-bold text-slate-700">No Bills Found</p>
                      <p className="text-xs text-slate-500">
                        {filters.search ? `No bills matched "${filters.search}".` : 'No invoices generated yet.'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                bills.map((bill, index) => {
                  const isEven = index % 2 === 1;

                  return (
                    <tr
                      key={bill.id}
                      className={`divide-x divide-slate-200 transition-colors ${
                        isEven ? 'bg-slate-50/70' : 'bg-white'
                      } hover:bg-blue-50/80`}
                    >
                      {/* SL # */}
                      <td className="px-3 py-2 text-center font-mono text-[11px] font-bold text-slate-500 bg-slate-100/60">
                        {index + 1}
                      </td>

                      {/* Bill Number */}
                      <td className="px-3.5 py-2 whitespace-nowrap">
                        <span className="font-mono font-bold text-blue-900 bg-blue-100 border border-blue-300 px-2 py-0.5 rounded text-xs">
                          {bill.billNumber}
                        </span>
                      </td>

                      {/* Date */}
                      <td className="px-3.5 py-2 whitespace-nowrap text-slate-600 font-medium text-[11px]">
                        {formatDate(bill.billDate)}
                      </td>

                      {/* Patient Name */}
                      <td className="px-4 py-2 whitespace-nowrap">
                        <span className="font-bold text-slate-900 block">
                          {bill.patient?.firstName} {bill.patient?.lastName}
                        </span>
                        {bill.patient?.patientId && (
                          <span className="text-[10px] text-slate-500 font-mono">
                            {bill.patient.patientId}
                          </span>
                        )}
                      </td>

                      {/* Type */}
                      <td className="px-3.5 py-2 text-center whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                            bill.billType === 'OP'
                              ? 'bg-sky-100 text-sky-800 border border-sky-300'
                              : 'bg-indigo-100 text-indigo-800 border border-indigo-300'
                          }`}
                        >
                          {bill.billType}
                        </span>
                      </td>

                      {/* Total Amount */}
                      <td className="px-3.5 py-2 text-right whitespace-nowrap font-mono font-bold text-slate-900">
                        {formatCurrency(bill.totalAmount)}
                      </td>

                      {/* Status */}
                      <td className="px-3.5 py-2 text-center whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                            bill.paymentStatus === 'paid'
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                              : bill.paymentStatus === 'partial'
                              ? 'bg-amber-100 text-amber-800 border-amber-300'
                              : 'bg-rose-100 text-rose-800 border-rose-300'
                          }`}
                        >
                          {bill.paymentStatus}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-3.5 py-2 whitespace-nowrap text-center bg-slate-50/40">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => router.push(`/billing/bills/${bill.id}`)}
                            className="px-2 py-1 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white rounded-md text-[11px] font-bold border border-blue-200 transition shadow-2xs flex items-center gap-1 cursor-pointer"
                            title="View Invoice"
                          >
                            <Eye size={12} />
                            <span>View</span>
                          </button>
                          <button
                            onClick={() => window.open(`/billing/bills/${bill.id}`, '_blank')}
                            className="px-2 py-1 bg-slate-100 hover:bg-slate-700 text-slate-700 hover:text-white rounded-md text-[11px] font-bold border border-slate-300 transition shadow-2xs flex items-center gap-1 cursor-pointer"
                            title="Print Invoice"
                          >
                            <Printer size={12} />
                            <span>Print</span>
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

        {/* Standard Excel Grid Footer */}
        <div className="bg-slate-200/95 border-t border-slate-300 px-4 py-2.5 flex items-center justify-between text-xs">
          <div className="text-slate-600 font-medium">
            Total Invoices: <span className="font-bold text-slate-900">{bills.length}</span> Records
          </div>
          <div className="text-xs font-bold text-slate-600">
            Billing & Accounts Ledger
          </div>
        </div>
      </div>
    </div>
  );
}
