'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import { Search, Printer, RefreshCw, X, ArrowLeft, CreditCard } from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/utils/format';
import { toast } from 'sonner';
import { hmsStore } from '@/lib/services/store.service';

export default function PaymentHistory() {
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    from: format(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), 'yyyy-MM-dd'),
    to: format(new Date(), 'yyyy-MM-dd'),
    mode: '',
    type: '',
  });

  useEffect(() => {
    const cacheKey = `payments_${JSON.stringify(filters)}`;
    const cached = hmsStore.get<any[]>(cacheKey);
    if (cached) {
      setPayments(cached);
      setLoading(false);
      fetchPayments(false);
    } else {
      fetchPayments(true);
    }
  }, [filters]);

  const fetchPayments = async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.from) params.append('from', filters.from);
      if (filters.to) params.append('to', filters.to);
      if (filters.mode) params.append('mode', filters.mode);
      if (filters.type) params.append('type', filters.type);

      const response = await fetch(`/api/payments?${params.toString()}`);
      const result = await response.json();

      if (result.success) {
        setPayments(result.data || []);
        hmsStore.set(`payments_${JSON.stringify(filters)}`, result.data || [], 60000);
      } else {
        if (showSpinner) toast.error(result.error || 'Failed to fetch payments');
        if (showSpinner) setPayments([]);
      }
    } catch (error: any) {
      console.error('Error fetching payments:', error);
      if (showSpinner) toast.error('Failed to fetch payments');
      if (showSpinner) setPayments([]);
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = (payment: any) => {
    window.open(`/billing/payments/${payment.id}`, '_blank');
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
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">Payment Collections Ledger</h1>
              <span className="bg-emerald-100 text-emerald-800 border border-emerald-300 px-2 py-0.5 rounded-full text-xs font-bold shadow-2xs">
                {payments.length} Transactions
              </span>
            </div>
            <p className="text-slate-600 text-xs font-medium">Real-Time Hospital Cashier Collections & Payment Receipts</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => fetchPayments()}
            className="p-2.5 bg-slate-100 hover:bg-slate-300 text-slate-700 rounded-xl border border-slate-300 transition-colors shadow-2xs cursor-pointer"
            title="Refresh records"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin text-blue-600' : ''} />
          </button>
          <Link
            href="/cashier"
            className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 hover:scale-[1.01] transition-all cursor-pointer"
          >
            <CreditCard size={16} />
            <span>Cashier Desk</span>
          </Link>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-slate-200/90 p-3 rounded-xl border border-slate-300 shadow-2xs">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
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
            <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">Payment Mode</label>
            <select
              value={filters.mode}
              onChange={(e) => setFilters({ ...filters, mode: e.target.value })}
              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-blue-500 shadow-2xs"
            >
              <option value="">All Payment Modes</option>
              <option value="CASH">Cash</option>
              <option value="CARD">Card (Debit/Credit)</option>
              <option value="UPI">UPI / QR Code</option>
              <option value="NET_BANKING">Net Banking</option>
              <option value="CHEQUE">Cheque</option>
              <option value="INSURANCE">Insurance / TPA</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">Bill Type</label>
            <select
              value={filters.type}
              onChange={(e) => setFilters({ ...filters, type: e.target.value })}
              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-blue-500 shadow-2xs"
            >
              <option value="">All Bill Types</option>
              <option value="OP">OP Consultation</option>
              <option value="IP">IP Admission</option>
            </select>
          </div>
        </div>
      </div>

      {/* Excel-Style Structured Payments Table Container */}
      <div className="bg-slate-200/90 rounded-2xl shadow-xl border border-slate-300 overflow-hidden">
        {/* Top Accent Line */}
        <div className="h-1 w-full bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-500" />

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            {/* Standard Excel Header */}
            <thead className="bg-slate-200 border-b border-slate-300">
              <tr className="divide-x divide-slate-300 text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                <th className="px-3 py-2.5 text-center w-12 bg-slate-300/60">#</th>
                <th className="px-3.5 py-2.5 min-w-[130px]">Transaction ID</th>
                <th className="px-3.5 py-2.5 min-w-[120px]">Payment Date</th>
                <th className="px-3.5 py-2.5 min-w-[130px]">Bill Number</th>
                <th className="px-4 py-2.5 min-w-[200px]">Patient Name</th>
                <th className="px-3.5 py-2.5 text-center min-w-[110px]">Payment Mode</th>
                <th className="px-3.5 py-2.5 text-right min-w-[130px]">Amount Paid</th>
                <th className="px-3.5 py-2.5 text-center min-w-[120px] bg-slate-300/40">Receipt</th>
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
                    <td className="px-3.5 py-2.5"><div className="h-3 bg-slate-200 rounded w-16" /></td>
                    <td className="px-4 py-2.5"><div className="h-3 bg-slate-200 rounded w-32" /></td>
                    <td className="px-3.5 py-2.5 text-center"><div className="h-4 bg-slate-200 rounded w-14 mx-auto" /></td>
                    <td className="px-3.5 py-2.5 text-right"><div className="h-3 bg-slate-200 rounded w-16 ml-auto" /></td>
                    <td className="px-3.5 py-2.5 text-center"><div className="h-5 bg-slate-200 rounded w-16 mx-auto" /></td>
                  </tr>
                ))
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-slate-500 font-medium bg-slate-50">
                    <div className="max-w-xs mx-auto space-y-2">
                      <p className="text-sm font-bold text-slate-700">No Payment Records Found</p>
                      <p className="text-xs text-slate-500">
                        No transactions registered for the selected date range and mode.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                payments.map((payment, index) => {
                  const isEven = index % 2 === 1;

                  return (
                    <tr
                      key={payment.id}
                      className={`divide-x divide-slate-200 transition-colors ${
                        isEven ? 'bg-slate-50/70' : 'bg-white'
                      } hover:bg-blue-50/80`}
                    >
                      {/* SL # */}
                      <td className="px-3 py-2 text-center font-mono text-[11px] font-bold text-slate-500 bg-slate-100/60">
                        {index + 1}
                      </td>

                      {/* Payment ID */}
                      <td className="px-3.5 py-2 whitespace-nowrap">
                        <span className="font-mono font-bold text-emerald-900 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded text-xs">
                          {payment.paymentId || payment.id.substring(0, 10)}
                        </span>
                      </td>

                      {/* Payment Date */}
                      <td className="px-3.5 py-2 whitespace-nowrap text-slate-600 font-medium text-[11px]">
                        {payment.paymentDate ? formatDate(payment.paymentDate) : '-'}
                      </td>

                      {/* Bill Number */}
                      <td className="px-3.5 py-2 whitespace-nowrap font-mono font-bold text-slate-800">
                        {payment.bill?.billNumber || '-'}
                      </td>

                      {/* Patient Name */}
                      <td className="px-4 py-2 whitespace-nowrap font-bold text-slate-900">
                        {payment.patient ? `${payment.patient.firstName} ${payment.patient.lastName}` : (payment.bill?.patient ? `${payment.bill.patient.firstName} ${payment.bill.patient.lastName}` : '-')}
                      </td>

                      {/* Mode */}
                      <td className="px-3.5 py-2 text-center whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-800 border border-slate-300">
                          {payment.paymentMethod || payment.mode || 'CASH'}
                        </span>
                      </td>

                      {/* Amount Paid */}
                      <td className="px-3.5 py-2 text-right whitespace-nowrap font-mono font-bold text-emerald-700 text-sm">
                        {formatCurrency(payment.amount)}
                      </td>

                      {/* Actions */}
                      <td className="px-3.5 py-2 whitespace-nowrap text-center bg-slate-50/40">
                        <button
                          onClick={() => handlePrint(payment)}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-700 text-slate-700 hover:text-white rounded-md text-[11px] font-bold border border-slate-300 transition shadow-2xs inline-flex items-center gap-1 cursor-pointer"
                          title="Print Official Receipt"
                        >
                          <Printer size={12} />
                          <span>Receipt</span>
                        </button>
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
            Total Collections: <span className="font-bold text-slate-900">{payments.length}</span> Records
          </div>
          <div className="text-xs font-bold text-slate-600">
            Cashier & Payment Gateway Transactions
          </div>
        </div>
      </div>
    </div>
  );
}
