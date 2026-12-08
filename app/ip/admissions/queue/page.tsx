'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Search, ArrowRight, CheckCircle, RefreshCw, Bed,
  ArrowLeft, Activity, AlertTriangle, Users, Stethoscope,
  Calendar, Clock, Phone
} from 'lucide-react';
import StandardHeader from '@/app/components/StandardHeader';
import { formatDate } from '@/lib/utils/format';
import type { AdmissionOrder } from '@/app/components/ip/DoctorAdmissionOrdersQueue';

const getOrderPathway = (o: AdmissionOrder) => {
  const rawType = (o.admissionType || '').toUpperCase();
  const rawNotes = (o.clinicalNotes || '').toUpperCase();
  if (rawType.includes('ACCIDENT') || rawType.includes('TRAUMA') || rawType.includes('MLC') || rawNotes.includes('PATHWAY:ACCIDENT_MLC')) {
    return { name: 'Accident / MLC', style: 'bg-rose-100 text-rose-800 border-rose-300' };
  } else if (rawType.includes('MATERN') || rawNotes.includes('PATHWAY:MATERNITY')) {
    return { name: 'Maternity', style: 'bg-pink-100 text-pink-800 border-pink-300' };
  } else if (rawType.includes('EMERG') || o.priority === 'ICU' || rawNotes.includes('PATHWAY:EMERGENCY')) {
    return { name: 'Emergency', style: 'bg-red-100 text-red-800 border-red-300' };
  }
  return { name: 'OP Transfer', style: 'bg-blue-100 text-blue-800 border-blue-300' };
};

export default function DoctorAdmissionOrdersQueuePage() {
  const router = useRouter();
  const [orders, setOrders] = useState<AdmissionOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDoctorId, setSelectedDoctorId] = useState('ALL');
  const [selectedPriority, setSelectedPriority] = useState('ALL');

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/ip/admission-orders?status=PENDING&limit=200');
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setOrders(json.data);
      } else {
        setOrders([]);
      }
    } catch (err) {
      console.error('Error fetching admission orders:', err);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
    // Auto-refresh every 20 seconds when tab is visible
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      fetchOrders();
    }, 20000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') fetchOrders();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [fetchOrders]);

  // Statistics counts
  const stats = useMemo(() => {
    let routine = 0;
    let urgent = 0;
    let icu = 0;
    orders.forEach((o) => {
      if (o.priority === 'ICU') icu++;
      else if (o.priority === 'URGENT') urgent++;
      else routine++;
    });
    return {
      total: orders.length,
      routine,
      urgent,
      icu
    };
  }, [orders]);

  // Unique referring doctors
  const uniqueDoctors = useMemo(() => {
    const docMap = new Map<string, { id: string; name: string }>();
    orders.forEach((o) => {
      if (o.doctor && !docMap.has(o.doctor.id)) {
        docMap.set(o.doctor.id, {
          id: o.doctor.id,
          name: `Dr. ${o.doctor.firstName} ${o.doctor.lastName || ''} (${o.doctor.specialization || 'Consultant'})`
        });
      }
    });
    return Array.from(docMap.values());
  }, [orders]);

  // Filtered orders list
  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      if (selectedDoctorId !== 'ALL' && order.doctorId !== selectedDoctorId) {
        return false;
      }
      if (selectedPriority !== 'ALL' && order.priority !== selectedPriority) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const patientName = `${order.patient?.firstName || ''} ${order.patient?.lastName || ''}`.toLowerCase();
        const uhid = (order.patient?.patientId || '').toLowerCase();
        const phone = (order.patient?.phone || '').toLowerCase();
        const diag = (order.diagnosis || '').toLowerCase();
        const orderNo = (order.orderNumber || '').toLowerCase();
        const docName = `${order.doctor?.firstName || ''} ${order.doctor?.lastName || ''}`.toLowerCase();

        return (
          patientName.includes(q) ||
          uhid.includes(q) ||
          phone.includes(q) ||
          diag.includes(q) ||
          orderNo.includes(q) ||
          docName.includes(q)
        );
      }
      return true;
    });
  }, [orders, selectedDoctorId, selectedPriority, searchQuery]);

  const handleAllocateBed = (order: AdmissionOrder) => {
    router.push(`/ip/admissions/new?orderId=${order.id}`);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <StandardHeader />

      {/* Top Breadcrumb & Action Navigation Bar */}
      <div className="bg-white border-b border-slate-200 px-4 py-2 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-2">
          <Link
            href="/ip/dashboard"
            className="px-2.5 py-1 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded flex items-center gap-1.5 transition cursor-pointer"
          >
            <ArrowLeft size={13} />
            <span>IP Dashboard</span>
          </Link>
          <span className="text-slate-300">/</span>
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold text-teal-800 uppercase tracking-wider">
              Doctor IP Admission Orders Queue
            </span>
            <span className="bg-amber-400 text-slate-900 font-black px-2 py-0.5 rounded-full text-[10px] shadow-2xs">
              {stats.total} Pending
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/ip/admissions/new"
            className="px-3 py-1 bg-[#ea580c] hover:bg-[#c2410c] text-white text-xs font-bold rounded shadow-2xs flex items-center gap-1.5 transition cursor-pointer"
          >
            <Bed size={13} />
            <span>Direct Bed Allocation Form</span>
          </Link>
          <button
            type="button"
            onClick={fetchOrders}
            disabled={loading}
            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded flex items-center gap-1 transition cursor-pointer"
            title="Refresh Orders"
          >
            <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* Main Container */}
      <div className="flex-1 max-w-[1700px] w-full mx-auto p-3 sm:p-4 space-y-3">
        {/* Stat Cards Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Total Pending</p>
              <p className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">{stats.total}</p>
            </div>
            <div className="w-9 h-9 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
              <Users size={18} />
            </div>
          </div>

          <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-teal-700 uppercase tracking-wide">Routine Orders</p>
              <p className="text-xl sm:text-2xl font-black text-teal-700 mt-0.5">{stats.routine}</p>
            </div>
            <div className="w-9 h-9 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center">
              <Activity size={18} />
            </div>
          </div>

          <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-amber-700 uppercase tracking-wide">Urgent Orders</p>
              <p className="text-xl sm:text-2xl font-black text-amber-600 mt-0.5">{stats.urgent}</p>
            </div>
            <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock size={18} />
            </div>
          </div>

          <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-red-700 uppercase tracking-wide">ICU Critical</p>
              <p className="text-xl sm:text-2xl font-black text-red-600 mt-0.5">{stats.icu}</p>
            </div>
            <div className="w-9 h-9 rounded-lg bg-red-50 text-red-600 flex items-center justify-center">
              <AlertTriangle size={18} />
            </div>
          </div>
        </div>

        {/* Filters and Search Bar */}
        <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex-1 min-w-[280px] relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by Patient Name, UHID, Phone, Diagnosis, Order #..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 font-medium"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative min-w-[200px]">
              <select
                value={selectedDoctorId}
                onChange={(e) => setSelectedDoctorId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 font-semibold"
              >
                <option value="ALL">All Referring Doctors ({uniqueDoctors.length})</option>
                {uniqueDoctors.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-[140px]">
              <select
                value={selectedPriority}
                onChange={(e) => setSelectedPriority(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 font-semibold"
              >
                <option value="ALL">All Priorities</option>
                <option value="ROUTINE">Routine</option>
                <option value="URGENT">Urgent</option>
                <option value="ICU">ICU Critical</option>
              </select>
            </div>

            {(searchQuery || selectedDoctorId !== 'ALL' || selectedPriority !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedDoctorId('ALL');
                  setSelectedPriority('ALL');
                }}
                className="text-xs font-bold text-teal-700 hover:text-teal-900 hover:underline px-2 cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>

        {/* Dedicated Queue Table */}
        {filteredOrders.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg py-12 px-4 flex flex-col items-center justify-center text-center shadow-2xs">
            <div className="w-12 h-12 rounded-full bg-teal-50 text-teal-600 flex items-center justify-center mb-3">
              <CheckCircle size={28} />
            </div>
            <h3 className="text-sm font-bold text-slate-800">No Pending Admission Orders</h3>
            <p className="text-xs text-slate-500 max-w-md mt-1">
              {orders.length > 0
                ? 'No orders match your filter criteria. Clear your search or change the filters above.'
                : 'All incoming doctor inpatient admission requests have been processed. New admission orders advised by Doctors in OP Consultation will automatically appear here.'}
            </p>
            <div className="mt-4 flex items-center gap-2">
              <Link
                href="/ip/admissions/new"
                className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded shadow-2xs flex items-center gap-1.5 transition"
              >
                <Bed size={14} />
                <span>Admit Walk-in / Emergency Patient</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-2xs">
            {/* Table Count Bar */}
            <div className="px-3.5 py-2 bg-slate-100 border-b border-slate-200 flex items-center justify-between text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-800">Incoming Admission Orders:</span>
                <span className="bg-teal-100 text-teal-800 font-black px-2 py-0.5 rounded text-xs">
                  {filteredOrders.length} {filteredOrders.length === 1 ? 'Patient Waiting' : 'Patients Waiting'}
                </span>
              </div>
              <span className="text-[11px] text-slate-500 hidden sm:inline">
                Click &quot;Allocate Bed &amp; Admit&quot; to open the Bed Allocation form with all clinical details pre-filled
              </span>
            </div>

            {/* Scrollable Rows Table */}
            <div className="overflow-x-auto max-h-[calc(100vh-320px)] overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-100 text-slate-700 font-bold sticky top-0 z-10 border-b border-slate-200 uppercase text-[10px] tracking-wider select-none shadow-2xs">
                  <tr>
                    <th className="py-2.5 px-3.5 whitespace-nowrap">Order # &amp; Date</th>
                    <th className="py-2.5 px-2.5 text-center whitespace-nowrap">Priority</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Patient Details</th>
                    <th className="py-2.5 px-3">Provisional Diagnosis &amp; Notes</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Referring Doctor</th>
                    <th className="py-2.5 px-3.5 text-right whitespace-nowrap pr-5">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOrders.map((order) => {
                    const priorityBadge =
                      order.priority === 'ICU'
                        ? 'bg-red-100 text-red-800 border-red-300'
                        : order.priority === 'URGENT'
                        ? 'bg-amber-100 text-amber-800 border-amber-300'
                        : 'bg-teal-50 text-teal-800 border-teal-200';

                    return (
                      <tr
                        key={order.id}
                        onClick={() => handleAllocateBed(order)}
                        className="hover:bg-teal-50/50 even:bg-slate-50/40 transition-colors cursor-pointer group"
                      >
                        {/* Order # & Date */}
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 block w-fit">
                            {order.orderNumber}
                          </span>
                          <span className="text-[10px] text-slate-400 mt-1 flex items-center gap-1">
                            <Calendar size={10} />
                            {formatDate(order.createdAt)}
                          </span>
                        </td>

                        {/* Priority & Pathway */}
                        <td className="py-3 px-2.5 text-center whitespace-nowrap">
                          <div className="flex flex-col items-center gap-1">
                            <span className={`text-[10px] font-black px-2.5 py-0.5 rounded border uppercase inline-block shadow-2xs ${getOrderPathway(order).style}`}>
                              {getOrderPathway(order).name}
                            </span>
                            <span className={`text-[9px] font-extrabold px-2 py-0.2 rounded border uppercase inline-block shadow-2xs ${priorityBadge}`}>
                              {order.priority}
                            </span>
                          </div>
                        </td>

                        {/* Patient Details */}
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900 group-hover:text-teal-900">
                              {order.patient?.firstName} {order.patient?.lastName}
                            </span>
                            <span className="font-mono text-[10px] font-bold text-teal-700 bg-teal-50 px-1.5 py-0.5 rounded border border-teal-200">
                              {order.patient?.patientId}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-2">
                            <span>{order.patient?.age ? `${order.patient.age} Y` : '—'} · {order.patient?.gender || '—'}</span>
                            {order.patient?.phone && (
                              <span className="text-slate-400 flex items-center gap-0.5">
                                <Phone size={10} />
                                {order.patient.phone}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Provisional Diagnosis & Notes */}
                        <td className="py-3 px-3 max-w-[340px]">
                          <div className="font-bold text-slate-800 text-xs truncate" title={order.diagnosis}>
                            {order.diagnosis}
                          </div>
                          {order.clinicalNotes ? (
                            <div className="text-[11px] text-slate-500 truncate mt-0.5" title={order.clinicalNotes}>
                              Notes: {order.clinicalNotes}
                            </div>
                          ) : (
                            order.opVisit?.chiefComplaint && (
                              <div className="text-[11px] text-slate-400 truncate mt-0.5" title={order.opVisit.chiefComplaint}>
                                Complaints: {order.opVisit.chiefComplaint}
                              </div>
                            )
                          )}
                        </td>

                        {/* Referring Doctor */}
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <Stethoscope size={13} className="text-teal-600 shrink-0" />
                            <span className="font-bold text-slate-800 text-xs">
                              Dr. {order.doctor?.firstName} {order.doctor?.lastName}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 block ml-5">
                            {order.doctor?.specialization || 'Consultant'}
                          </span>
                        </td>

                        {/* Action: Allocate Bed */}
                        <td className="py-3 px-3.5 text-right whitespace-nowrap pr-5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleAllocateBed(order);
                            }}
                            className="px-3.5 py-1.5 bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs rounded-md shadow-2xs hover:shadow-xs inline-flex items-center gap-1.5 transition cursor-pointer group-hover:bg-teal-800"
                            title="Open Bed Allocation for this patient"
                          >
                            <Bed size={13} className="shrink-0" />
                            <span>Allocate Bed &amp; Admit</span>
                            <ArrowRight size={13} className="shrink-0" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
