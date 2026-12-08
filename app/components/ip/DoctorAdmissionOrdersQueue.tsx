'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowRight, RefreshCw, Bed } from 'lucide-react';

export interface AdmissionOrder {
  id: string;
  orderNumber: string;
  patientId: string;
  opVisitId?: string | null;
  doctorId: string;
  attendingDoctorId?: string | null;
  orderPassedBy?: string | null;
  admissionDate: string;
  expectedDischargeDate?: string | null;
  diagnosis: string;
  admissionType: string;
  priority: 'ROUTINE' | 'URGENT' | 'ICU' | string;
  clinicalNotes?: string | null;
  status: 'PENDING' | 'ADMITTED' | 'CANCELLED' | string;
  createdBy?: string | null;
  createdAt: string;
  patient: {
    id: string;
    patientId: string;
    firstName: string;
    lastName: string;
    age?: number | null;
    gender?: string | null;
    bloodGroup?: string | null;
    phone?: string | null;
  };
  doctor: {
    id: string;
    employeeCode?: string;
    firstName: string;
    lastName: string;
    specialization?: string | null;
  };
  opVisit?: {
    id: string;
    tokenNumber?: number;
    visitDate?: string;
    chiefComplaint?: string | null;
    diagnosis?: string | null;
    bloodPressure?: string | null;
    temperature?: string | null;
    pulseRate?: string | null;
    saturation?: string | null;
    weight?: string | null;
  } | null;
}

interface DoctorAdmissionOrdersQueueProps {
  onSelectOrder?: (order: AdmissionOrder) => void;
  selectedOrderId?: string | null;
  selectedPatientId?: string | null;
  selectedPatientName?: string | null;
  className?: string;
}

export default function DoctorAdmissionOrdersQueue({
  className = ''
}: DoctorAdmissionOrdersQueueProps) {
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/ip/admission-orders?status=PENDING&limit=100');
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setPendingCount(json.data.length);
      } else {
        setPendingCount(0);
      }
    } catch (err) {
      console.error('Error fetching admission orders:', err);
      setPendingCount(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      fetchOrders();
    }, 30000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') fetchOrders();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  return (
    <div className={`bg-white border border-teal-200/90 rounded-xl shadow-xs overflow-hidden ${className}`}>
      <div className="bg-gradient-to-r from-teal-800 via-teal-700 to-cyan-800 text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-teal-200 shrink-0">
            <Bed size={16} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xs sm:text-sm font-bold text-white tracking-tight">
                Doctor IP Admission Queue (Incoming Orders)
              </h2>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shadow-2xs ${
                  pendingCount > 0 ? 'bg-amber-400 text-slate-900 animate-pulse' : 'bg-teal-900/60 text-teal-200'
                }`}
              >
                {pendingCount} Pending
              </span>
            </div>
            <p className="text-[10px] text-teal-100/85">
              Orders placed by Doctors during OP Consultation awaiting Ward &amp; Bed allocation. Click &apos;View All&apos; to open dedicated queue.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/ip/admissions/queue"
            className="flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold bg-amber-400 hover:bg-amber-300 text-slate-900 shadow-2xs transition cursor-pointer"
            title="Open dedicated queue page"
          >
            <span>View All ({pendingCount})</span>
            <ArrowRight size={13} />
          </Link>
          <button
            type="button"
            onClick={fetchOrders}
            disabled={loading}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-white/10 hover:bg-white/20 text-white transition cursor-pointer disabled:opacity-60"
            title="Refresh Orders"
          >
            <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>
    </div>
  );
}
