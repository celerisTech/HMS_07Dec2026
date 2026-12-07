'use client';

import { hmsStore } from '@/lib/services/store.service';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  FlaskConical,
  Calendar,
  Clock,
  User,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Plus,
  CheckCircle2,
  AlertCircle,
  FileCheck,
  Bed,
  Stethoscope
} from 'lucide-react';
import apiClient from '@/lib/api-client';

interface InvestigationsTabProps {
  patientId: string;
  activeVisitId?: string | null;
  activeAdmissionId?: string | null;
}

export default function InvestigationsTab({ patientId, activeVisitId, activeAdmissionId }: InvestigationsTabProps) {
  const router = useRouter();
  const cached = hmsStore.get<any[]>(`patient_investigations_${patientId}`);
  const [orders, setOrders] = useState<any[]>(cached || []);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState<string | null>(null);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'ALL' | 'OP' | 'IP'>('ALL');

  const returnUrl = encodeURIComponent(`/patients/${patientId}?tab=investigations`);

  const handleOrderTests = () => {
    if (activeVisitId) {
      router.push(`/op/visits/${activeVisitId}?returnUrl=${returnUrl}`);
    } else if (activeAdmissionId) {
      router.push(`/ip/admissions/${activeAdmissionId}?returnUrl=${returnUrl}`);
    } else {
      router.push(`/op/register?patientId=${patientId}&returnUrl=${returnUrl}`);
    }
  };

  useEffect(() => {
    let isMounted = true;
    async function loadInvestigations() {
      try {
        if (!cached) setLoading(true);
        setError(null);
        const res = await apiClient.get(`/patients/${encodeURIComponent(patientId)}/investigations`);
        if (isMounted) {
          if (res.data?.success) {
            const list = res.data.data || [];
            setOrders(list);
            hmsStore.set(`patient_investigations_${patientId}`, list, 180000);
            if (res.data.data?.length > 0) {
              setExpandedOrderId(res.data.data[0].id);
            }
          } else {
            setError(res.data?.error || 'Failed to load diagnostic orders');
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
    loadInvestigations();
    return () => { isMounted = false; };
  }, [patientId]);

  const opCount = orders.filter(o => o.source === 'OP').length;
  const ipCount = orders.filter(o => o.source === 'IP').length;

  const filteredOrders = orders.filter(o => {
    if (filter === 'OP') return o.source === 'OP';
    if (filter === 'IP') return o.source === 'IP';
    return true;
  });

  if (loading) {
    return (
      <div className="space-y-3 py-4">
        {[1, 2, 3].map(i => (
          <div key={i} className="bg-white border border-slate-200 rounded-lg p-4 animate-pulse space-y-2">
            <div className="h-4 bg-slate-200 rounded w-1/4" />
            <div className="h-3 bg-slate-100 rounded w-1/2" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-rose-50 border border-rose-200 text-rose-800 p-4 rounded-lg text-xs">
        <p className="font-semibold">Unable to load investigations</p>
        <p className="mt-1">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
            <FlaskConical className="w-4 h-4 text-purple-600" />
            Diagnostics & Investigations ({orders.length})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Diagnostic lab orders, pathology investigations, and imaging results across OP & IP stays
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleOrderTests}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white rounded text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Order Diagnostic Tests</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs for OP vs IP */}
      {orders.length > 0 && (
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs w-fit">
          <button
            type="button"
            onClick={() => setFilter('ALL')}
            className={`px-3 py-1 rounded font-bold transition-all ${
              filter === 'ALL'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Investigations ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('OP')}
            className={`px-3 py-1 rounded font-bold transition-all flex items-center gap-1.5 ${
              filter === 'OP'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Stethoscope className="w-3.5 h-3.5" />
            <span>OP Consultations ({opCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setFilter('IP')}
            className={`px-3 py-1 rounded font-bold transition-all flex items-center gap-1.5 ${
              filter === 'IP'
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Bed className="w-3.5 h-3.5" />
            <span>IP Inpatient ({ipCount})</span>
          </button>
        </div>
      )}

      {filteredOrders.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-3">
          <FlaskConical className="w-10 h-10 text-slate-300 mx-auto" />
          <h4 className="text-sm font-bold text-slate-800">
            {filter === 'ALL'
              ? 'No Diagnostic Orders Found'
              : filter === 'OP'
              ? 'No OP Consultation Orders Found'
              : 'No IP Inpatient Orders Found'}
          </h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {filter === 'ALL'
              ? 'This patient does not have any recorded diagnostic laboratory or imaging tests yet.'
              : filter === 'OP'
              ? 'No diagnostic tests were ordered during outpatient visits for this patient.'
              : 'No diagnostic tests were ordered during inpatient admissions for this patient.'}
          </p>
          <button
            type="button"
            onClick={handleOrderTests}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white rounded text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Order Diagnostic Tests</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredOrders.map(order => {
            const isExpanded = expandedOrderId === order.id;
            const itemsCount = order.items?.length || 0;
            const completedCount = order.items?.filter((i: any) => i.status === 'COMPLETED').length || 0;
            const isIP = order.source === 'IP';

            return (
              <div key={order.id} className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
                <div
                  onClick={() => setExpandedOrderId(isExpanded ? null : order.id)}
                  className="p-3.5 flex items-center justify-between cursor-pointer hover:bg-slate-50 transition-colors border-b border-slate-100"
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold ${
                      isIP ? 'bg-indigo-50 text-indigo-700' : 'bg-emerald-50 text-emerald-700'
                    }`}>
                      {isIP ? <Bed className="w-4 h-4" /> : <FlaskConical className="w-4 h-4" />}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          {order.doctorName || 'Consulting Physician'}
                        </span>

                        {/* Distinct OP vs IP Badge */}
                        {isIP ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-100 text-indigo-900 border border-indigo-200">
                            <Bed className="w-3 h-3 text-indigo-600" />
                            <span>IP Inpatient {order.roomNumber ? `· Room ${order.roomNumber}` : ''}{order.bedNumber ? ` · Bed ${order.bedNumber}` : ''}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-200">
                            <Stethoscope className="w-3 h-3 text-emerald-600" />
                            <span>OP Visit {order.visitToken ? `· Token #${order.visitToken}` : ''}</span>
                          </span>
                        )}

                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          order.status === 'COMPLETED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : order.status === 'PAID'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {order.status}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {new Date(order.orderDate).toLocaleDateString()}
                        </span>
                        <span>·</span>
                        <span>{completedCount}/{itemsCount} Tests Completed</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {isIP && order.admissionId ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          router.push(`/ip/admissions/${order.admissionId}?returnUrl=${returnUrl}`);
                        }}
                        className="px-2.5 py-1 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded border border-indigo-200 transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
                        title="Open IP Inpatient Stay & Chart"
                      >
                        <Bed className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Go to IP Stay →</span>
                      </button>
                    ) : order.opVisitId ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          router.push(`/op/visits/${order.opVisitId}?returnUrl=${returnUrl}`);
                        }}
                        className="px-2.5 py-1 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded border border-emerald-200 transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
                        title="Open Outpatient Consultation Sheet & Orders"
                      >
                        <Stethoscope className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Go to OP Visit →</span>
                      </button>
                    ) : null}
                    {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                  </div>
                </div>

                {isExpanded && (
                  <div className="p-4 bg-slate-50/50 space-y-3">
                    {order.notes && (
                      <div className="bg-slate-100 text-slate-700 px-3 py-2 rounded text-xs">
                        <span className="font-semibold">Doctor Clinical Notes: </span>
                        <span>{order.notes}</span>
                      </div>
                    )}

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border border-slate-200 bg-white rounded">
                        <thead className="bg-slate-100 text-slate-700 uppercase font-bold text-[10px] border-b border-slate-200">
                          <tr>
                            <th className="p-2.5">#</th>
                            <th className="p-2.5">Investigation / Test Name</th>
                            <th className="p-2.5">Department</th>
                            <th className="p-2.5">Cost</th>
                            <th className="p-2.5">Status</th>
                            <th className="p-2.5">Results / Findings</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {order.items?.map((item: any, idx: number) => (
                            <tr key={item.id || idx} className="hover:bg-slate-50">
                              <td className="p-2.5 font-bold text-slate-400">{idx + 1}</td>
                              <td className="p-2.5 font-bold text-slate-900">{item.testName}</td>
                              <td className="p-2.5 text-slate-600">{item.department || 'General'}</td>
                              <td className="p-2.5 font-mono text-slate-800">₹{item.price?.toFixed(2) || '0.00'}</td>
                              <td className="p-2.5">
                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  item.status === 'COMPLETED'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                                }`}>
                                  {item.status}
                                </span>
                              </td>
                              <td className="p-2.5 text-slate-700">
                                {item.results ? (
                                  <span className="font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                    {item.results}
                                  </span>
                                ) : (
                                  <span className="text-slate-400 italic">Pending report</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
