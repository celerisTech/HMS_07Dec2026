'use client';

import { hmsStore } from '@/lib/services/store.service';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  CreditCard,
  Receipt,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Printer,
  Plus,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Wallet
} from 'lucide-react';
import apiClient from '@/lib/api-client';

interface BillingTabProps {
  patientId: string;
}

export default function BillingTab({ patientId }: BillingTabProps) {
  const router = useRouter();
  const cached = hmsStore.get<any>(`patient_billing_${patientId}`);
  const [billingData, setBillingData] = useState<{
    bills: any[];
    cashierRequests: any[];
    financials: {
      totalBilled: number;
      totalPaid: number;
      outstandingAmount: number;
      pendingCashierTotal: number;
    };
  } | null>(cached || null);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState<string | null>(null);
  const [expandedBillId, setExpandedBillId] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    async function loadBilling() {
      try {
        if (!cached) setLoading(true);
        setError(null);
        const res = await apiClient.get(`/patients/${encodeURIComponent(patientId)}/bills`);
        if (isMounted) {
          if (res.data?.success) {
            setBillingData(res.data.data);
            hmsStore.set(`patient_billing_${patientId}`, res.data.data, 180000);
            if (res.data.data.bills?.length > 0) {
              setExpandedBillId(res.data.data.bills[0].id);
            }
          } else {
            setError(res.data?.error || 'Failed to load billing history');
          }
        }
      } catch (err: any) {
        if (isMounted) {
          setError(err?.response?.data?.error || err.message || 'Network error');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadBilling();
    return () => { isMounted = false; };
  }, [patientId]);

  const toggleExpand = (id: string) => {
    setExpandedBillId(prev => (prev === id ? null : id));
  };

  if (loading) {
    return (
      <div className="space-y-3 py-6">
        <div className="grid grid-cols-3 gap-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-20 bg-slate-100 rounded-lg animate-pulse" />
          ))}
        </div>
        <div className="h-40 bg-slate-100 rounded-lg animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-rose-50 border border-rose-200 text-rose-800 p-4 rounded-lg text-xs">
        <p className="font-semibold">Unable to load billing data</p>
        <p className="mt-1">{error}</p>
      </div>
    );
  }

  const { bills = [], cashierRequests = [], financials } = billingData || {
    bills: [],
    cashierRequests: [],
    financials: { totalBilled: 0, totalPaid: 0, outstandingAmount: 0, pendingCashierTotal: 0 }
  };

  const pendingRequests = cashierRequests.filter(r => r.status === 'PENDING');
  const returnUrl = encodeURIComponent(`/patients/${patientId}?tab=billing`);

  return (
    <div className="space-y-4">
      {/* Financial Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Total Billed */}
        <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs">
          <div className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
            Total Billed
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1">
            ₹{financials.totalBilled.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Across {bills.length} invoice{bills.length === 1 ? '' : 's'}
          </div>
        </div>

        {/* Total Paid */}
        <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs">
          <div className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
            Total Settled
          </div>
          <div className="text-xl font-bold text-emerald-700 mt-1">
            ₹{financials.totalPaid.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Confirmed cashier receipts
          </div>
        </div>

        {/* Outstanding Balance */}
        <div className={`rounded-lg p-3.5 border shadow-2xs ${
          financials.outstandingAmount > 0
            ? 'bg-amber-50/80 border-amber-300 text-amber-900'
            : 'bg-white border-slate-200 text-slate-900'
        }`}>
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500">
              Outstanding Due
            </span>
            {financials.outstandingAmount > 0 && (
              <span className="px-1.5 py-0.2 rounded bg-amber-200 text-amber-900 text-[10px] font-bold">
                Pending
              </span>
            )}
          </div>
          <div className="text-xl font-bold mt-1">
            ₹{financials.outstandingAmount.toLocaleString('en-IN')}
          </div>
          <div className="mt-1">
            <button
              type="button"
              onClick={() => router.push(`/cashier?patientId=${patientId}&returnUrl=${returnUrl}`)}
              className="text-xs font-semibold text-primary-700 hover:text-primary-900 hover:underline"
            >
              Open Cashier Desk →
            </button>
          </div>
        </div>
      </div>

      {/* Pending Cashier Requests Banner if any */}
      {pendingRequests.length > 0 && (
        <div className="bg-amber-50/80 border border-amber-300 rounded-lg p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600" />
              <span className="text-xs font-bold text-amber-900 uppercase tracking-wider">
                {pendingRequests.length} Pending Cashier Payment Request{pendingRequests.length > 1 ? 's' : ''}
              </span>
            </div>
            <button
              type="button"
              onClick={() => router.push(`/cashier?patientId=${patientId}&returnUrl=${returnUrl}`)}
              className="px-3 py-1 bg-primary-600 hover:bg-primary-700 text-white rounded text-xs font-semibold shadow-2xs"
            >
              Collect at Cashier
            </button>
          </div>

          <div className="divide-y divide-amber-200/60 bg-white/70 rounded border border-amber-200 text-xs">
            {pendingRequests.map(r => (
              <div key={r.id} className="p-2.5 flex items-center justify-between">
                <div>
                  <span className="font-semibold text-slate-900">{r.requestNumber}</span>
                  <span className="text-slate-500 ml-2">Type: {r.requestType}</span>
                </div>
                <div className="font-bold text-slate-900">
                  ₹{r.amount.toLocaleString('en-IN')}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Invoices List */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Invoice History ({bills.length})
          </h3>
          <button
            type="button"
            onClick={() => router.push(`/cashier?patientId=${patientId}&returnUrl=${returnUrl}`)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary-700 hover:underline"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Counter Bill</span>
          </button>
        </div>

        {bills.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-6 text-center text-xs text-slate-500">
            No invoices generated yet for this patient.
          </div>
        ) : (
          <div className="space-y-2.5">
            {bills.map(bill => {
              const isExpanded = expandedBillId === bill.id;
              const bDate = new Date(bill.billDate);
              const isPaid = bill.paymentStatus === 'PAID' || bill.paymentStatus === 'paid';

              return (
                <div
                  key={bill.id}
                  className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-2xs"
                >
                  <div
                    onClick={() => toggleExpand(bill.id)}
                    className="p-3 bg-slate-50/70 hover:bg-slate-100/60 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 transition-colors text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="p-1.5 rounded bg-primary-50 text-primary-700 border border-primary-200">
                        <Receipt className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900">{bill.billNumber}</span>
                          <span className={`px-1.5 py-0.2 rounded text-[10px] font-bold uppercase ${
                            isPaid
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}>
                            {bill.paymentStatus}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {bDate.toLocaleDateString()} · {bill.itemsCount} item{bill.itemsCount > 1 ? 's' : ''}
                          {bill.doctor && ` · ${bill.doctor}`}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-center">
                      <div className="text-right">
                        <div className="font-bold text-slate-900 text-sm">
                          ₹{bill.totalAmount.toLocaleString('en-IN')}
                        </div>
                        {!isPaid && bill.balanceAmount > 0 ? (
                          <div className="text-[11px] text-amber-700 font-semibold">
                            Due: ₹{bill.balanceAmount.toLocaleString('en-IN')}
                          </div>
                        ) : isPaid ? (
                          <div className="text-[10px] text-emerald-700 font-medium">
                            Paid in Full
                          </div>
                        ) : null}
                      </div>
                      <div className="text-slate-400">
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </div>
                    </div>
                  </div>

                  {/* Expanded Bill Items and Payments */}
                  {isExpanded && (
                    <div className="p-3.5 space-y-3 bg-white text-xs">
                      {/* Line items table */}
                      <div className="border border-slate-200 rounded overflow-hidden">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 text-slate-500 font-semibold uppercase text-[10px] border-b border-slate-200">
                            <tr>
                              <th className="p-2">Item Description</th>
                              <th className="p-2 text-center">Qty</th>
                              <th className="p-2 text-right">Rate</th>
                              <th className="p-2 text-right">Total</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {bill.items.map((item: any) => (
                              <tr key={item.id}>
                                <td className="p-2 font-medium text-slate-900">{item.description}</td>
                                <td className="p-2 text-center text-slate-600">{item.quantity}</td>
                                <td className="p-2 text-right text-slate-600">₹{item.unitPrice.toLocaleString('en-IN')}</td>
                                <td className="p-2 text-right font-semibold text-slate-900">₹{item.totalPrice.toLocaleString('en-IN')}</td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot className="bg-slate-50/70 border-t border-slate-200 font-semibold text-xs">
                            <tr>
                              <td colSpan={3} className="p-2 text-right text-slate-600">Total Billed:</td>
                              <td className="p-2 text-right font-bold text-slate-900">₹{bill.totalAmount.toLocaleString('en-IN')}</td>
                            </tr>
                            <tr>
                              <td colSpan={3} className="p-2 text-right text-slate-600">Amount Paid:</td>
                              <td className="p-2 text-right font-bold text-emerald-700">₹{bill.paidAmount.toLocaleString('en-IN')}</td>
                            </tr>
                            {bill.balanceAmount > 0 && (
                              <tr className="text-amber-800">
                                <td colSpan={3} className="p-2 text-right font-bold">Balance Remaining:</td>
                                <td className="p-2 text-right font-bold">₹{bill.balanceAmount.toLocaleString('en-IN')}</td>
                              </tr>
                            )}
                          </tfoot>
                        </table>
                      </div>

                      {/* Print and Receipt Actions */}
                      <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 rounded text-xs font-semibold shadow-2xs transition-colors"
                        >
                          <Printer className="w-3.5 h-3.5 text-slate-500" />
                          <span>Print Invoice</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
