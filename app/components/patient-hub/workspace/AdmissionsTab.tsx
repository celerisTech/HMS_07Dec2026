'use client';

import { hmsStore } from '@/lib/services/store.service';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bed,
  Calendar,
  Clock,
  User,
  CreditCard,
  FileText,
  ExternalLink,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Building,
  Activity,
  FlaskConical,
  Pill,
  ArrowRight
} from 'lucide-react';
import apiClient from '@/lib/api-client';
import { PatientSummary } from '@/lib/services/patient-hub.service';

interface AdmissionsTabProps {
  patientId: string;
  summary: PatientSummary;
}

interface AdmissionItem {
  id: string;
  admissionNumber: string;
  status: string;
  isActive: boolean;
  statusLabel: string;
  admissionDate: string;
  dischargeDate: string | null;
  expectedDischargeDate: string | null;
  stayDuration: string;
  stayDays: number;
  roomNumber: string;
  bedNumber: string;
  wardName: string;
  roomType: string;
  admissionType: string;
  diagnosis: string;
  chiefComplaint: string | null;
  notes: string | null;
  surgeryPackageName: string | null;
  surgeryPackagePrice: number | null;
  doctor: {
    id: string;
    name: string;
    specialization: string;
    code: string | null;
  } | null;
  billing: {
    totalBilled: number;
    totalPaid: number;
    totalDue: number;
    billStatus: string;
    billsCount: number;
    bills: any[];
  };
  counts: {
    observations: number;
    diagnosticOrders: number;
    medications: number;
    procedures: number;
    nursingNotes: number;
    doctorNotes: number;
  };
  dischargeSummary: any | null;
}

export default function AdmissionsTab({ patientId, summary }: AdmissionsTabProps) {
  const router = useRouter();
  const cached = hmsStore.get<AdmissionItem[]>(`patient_admissions_${patientId}`);
  const [admissions, setAdmissions] = useState<AdmissionItem[]>(cached || []);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'ALL' | 'ACTIVE' | 'DISCHARGED'>('ALL');

  const fetchAdmissions = async () => {
    try {
      if (!cached) setLoading(true);
      setError(null);
      const res: any = await apiClient.get(`/patients/${encodeURIComponent(patientId)}/admissions`);
      if (res?.data?.success) {
        const list = res.data.data || [];
        setAdmissions(list);
        hmsStore.set(`patient_admissions_${patientId}`, list, 180000);
      } else {
        setError(res?.data?.error || 'Failed to load inpatient admissions');
      }
    } catch (err: any) {
      console.error('Error fetching admissions:', err);
      setError(err?.response?.data?.error || err.message || 'Network error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdmissions();
  }, [patientId]);

  const returnUrl = encodeURIComponent(`/patients/${patientId}?tab=admissions`);

  const activeAdmissions = admissions.filter(a => a.isActive);
  const dischargedAdmissions = admissions.filter(a => !a.isActive);

  const filteredAdmissions = admissions.filter(a => {
    if (filter === 'ACTIVE') return a.isActive;
    if (filter === 'DISCHARGED') return !a.isActive;
    return true;
  });

  if (loading) {
    return (
      <div className="space-y-4 py-4">
        {[1, 2].map(i => (
          <div key={i} className="bg-white border border-slate-200 rounded-lg p-5 animate-pulse space-y-3">
            <div className="h-5 bg-slate-200 rounded w-1/3" />
            <div className="h-4 bg-slate-100 rounded w-2/3" />
            <div className="grid grid-cols-3 gap-3 pt-2">
              <div className="h-16 bg-slate-50 rounded" />
              <div className="h-16 bg-slate-50 rounded" />
              <div className="h-16 bg-slate-50 rounded" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-rose-50 border border-rose-200 text-rose-800 p-4 rounded-lg text-xs space-y-2">
        <p className="font-semibold">Unable to load inpatient admissions</p>
        <p>{error}</p>
        <button
          type="button"
          onClick={fetchAdmissions}
          className="px-3 py-1 bg-rose-600 text-white rounded text-xs font-bold hover:bg-rose-700"
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Banner Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
            <Bed className="w-4 h-4 text-indigo-600" />
            <span>Inpatient (IP) Admissions & Bed History ({admissions.length})</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Active ward stays, bed allocations, past inpatient admissions, and discharge records
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchAdmissions}
            className="p-1.5 text-slate-500 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded border border-slate-300 transition-colors"
            title="Refresh admissions list"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => router.push(`/ip/admissions/new?patientId=${patientId}&returnUrl=${returnUrl}`)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-xs font-semibold shadow-2xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ New IP Admission</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs for Active vs Discharged */}
      {admissions.length > 0 && (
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
            All Admissions ({admissions.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('ACTIVE')}
            className={`px-3 py-1 rounded font-bold transition-all flex items-center gap-1.5 ${
              filter === 'ACTIVE'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Active Inpatient ({activeAdmissions.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setFilter('DISCHARGED')}
            className={`px-3 py-1 rounded font-bold transition-all ${
              filter === 'DISCHARGED'
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Discharged / Past ({dischargedAdmissions.length})
          </button>
        </div>
      )}

      {/* 1. Active Inpatient Admission Card (if any) */}
      {activeAdmissions.length > 0 && (filter === 'ALL' || filter === 'ACTIVE') && (
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            <span>Currently Active Inpatient Stay</span>
          </div>

          {activeAdmissions.map(adm => (
            <div
              key={adm.id}
              className="bg-emerald-50/60 border-2 border-emerald-300 rounded-lg p-4 sm:p-5 shadow-2xs space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-emerald-200/80 pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-bold">
                    <Bed className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-black text-emerald-950">{adm.admissionNumber}</span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-200 text-emerald-900 border border-emerald-400 uppercase">
                        Active Stay · {adm.stayDuration}
                      </span>
                    </div>
                    <div className="text-xs text-emerald-900 font-medium mt-0.5">
                      {adm.wardName} · Room {adm.roomNumber} ({adm.roomType}) · Bed {adm.bedNumber}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => router.push(`/ip/admissions/${adm.id}?returnUrl=${returnUrl}`)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded text-xs font-bold shadow-2xs transition-all cursor-pointer"
                  >
                    <span>Open IP Chart & Orders</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Grid details */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="bg-white/80 p-2.5 rounded border border-emerald-200">
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Attending Doctor</span>
                  <span className="font-bold text-slate-900 block truncate">{adm.doctor?.name || 'Assigned Staff'}</span>
                  <span className="text-[10px] text-slate-500">{adm.doctor?.specialization || 'Inpatient Care'}</span>
                </div>

                <div className="bg-white/80 p-2.5 rounded border border-emerald-200">
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Admission Date</span>
                  <span className="font-bold text-slate-900 block">
                    {new Date(adm.admissionDate).toLocaleDateString()}
                  </span>
                  <span className="text-[10px] text-slate-500">Day {adm.stayDays} of inpatient stay</span>
                </div>

                <div className="bg-white/80 p-2.5 rounded border border-emerald-200">
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Primary Diagnosis</span>
                  <span className="font-bold text-slate-900 block truncate" title={adm.diagnosis}>
                    {adm.diagnosis}
                  </span>
                  <span className="text-[10px] text-slate-500 truncate block">{adm.admissionType}</span>
                </div>

                <div className="bg-white/80 p-2.5 rounded border border-emerald-200">
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Current Bill Status</span>
                  <span className="font-bold text-slate-900 block">
                    ₹{adm.billing.totalBilled.toLocaleString('en-IN')}
                  </span>
                  <span className={`text-[10px] font-bold ${adm.billing.totalDue > 0 ? 'text-amber-800' : 'text-emerald-700'}`}>
                    {adm.billing.totalDue > 0 ? `₹${adm.billing.totalDue} Balance Due` : 'Fully Settled / No Due'}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Discreet Banner if NO active admission */}
      {activeAdmissions.length === 0 && (
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 flex items-center justify-between text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-slate-400" />
            <span>
              <strong>No current active admission.</strong>
              {dischargedAdmissions.length > 0
                ? ` Patient was discharged from their last inpatient stay on ${new Date(dischargedAdmissions[0].dischargeDate || dischargedAdmissions[0].admissionDate).toLocaleDateString()}.`
                : ' Patient has not been admitted to any ward yet.'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => router.push(`/ip/admissions/new?patientId=${patientId}&returnUrl=${returnUrl}`)}
            className="text-xs font-bold text-indigo-700 hover:text-indigo-900 hover:underline"
          >
            Admit Patient →
          </button>
        </div>
      )}

      {/* 2. Admission History List */}
      {dischargedAdmissions.length > 0 && (filter === 'ALL' || filter === 'DISCHARGED') && (
        <div className="space-y-3 pt-1">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center justify-between">
            <span>Past Inpatient Admissions History ({dischargedAdmissions.length})</span>
            <span className="text-[11px] text-slate-400 font-normal">Complete ward stay records & bills</span>
          </div>

          <div className="space-y-3">
            {dischargedAdmissions.map(adm => {
              const admDateStr = new Date(adm.admissionDate).toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric'
              });
              const disDateStr = adm.dischargeDate
                ? new Date(adm.dischargeDate).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric'
                  })
                : 'Discharged';

              return (
                <div
                  key={adm.id}
                  className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs hover:border-slate-300 transition-all space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center font-bold">
                        <Bed className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">{adm.admissionNumber}</span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200 uppercase">
                            Discharged
                          </span>
                          <span className="text-xs text-slate-500 font-medium">
                            {admDateStr} → {disDateStr} · <strong className="text-slate-800">{adm.stayDuration} stay</strong>
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {adm.wardName} · Room {adm.roomNumber} · Bed {adm.bedNumber} ({adm.roomType})
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => router.push(`/ip/admissions/${adm.id}?returnUrl=${returnUrl}`)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-semibold border border-slate-300 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
                        <span>View Inpatient File</span>
                      </button>
                    </div>
                  </div>

                  {/* Summary row */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs bg-slate-50/70 p-3 rounded-lg border border-slate-100">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-500 block">Attending Doctor</span>
                      <span className="font-semibold text-slate-900 block truncate">{adm.doctor?.name || 'Staff Doctor'}</span>
                      <span className="text-[10px] text-slate-500">{adm.doctor?.specialization || 'Inpatient'}</span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-500 block">Diagnosis</span>
                      <span className="font-semibold text-slate-900 block truncate" title={adm.diagnosis}>
                        {adm.diagnosis}
                      </span>
                      <span className="text-[10px] text-slate-500">{adm.admissionType} Admission</span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-500 block">IP Billing Total</span>
                      <span className="font-bold text-slate-900 block">
                        ₹{adm.billing.totalBilled.toLocaleString('en-IN')}
                      </span>
                      <span className={`text-[10px] font-bold ${
                        adm.billing.billStatus === 'PAID' ? 'text-emerald-700' : 'text-amber-800'
                      }`}>
                        {adm.billing.billStatus} · {adm.billing.billsCount} Invoice{adm.billing.billsCount > 1 ? 's' : ''}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-500 block">IP Orders & Notes</span>
                      <div className="flex items-center gap-2 text-[11px] text-slate-700 mt-0.5">
                        <span className="inline-flex items-center gap-0.5" title="Diagnostic orders">
                          <FlaskConical className="w-3 h-3 text-purple-600" />
                          <strong>{adm.counts.diagnosticOrders}</strong> tests
                        </span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-0.5" title="Medications">
                          <Pill className="w-3 h-3 text-indigo-600" />
                          <strong>{adm.counts.medications}</strong> meds
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Empty state if total admissions = 0 */}
      {admissions.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-3">
          <Bed className="w-10 h-10 text-slate-300 mx-auto" />
          <h4 className="text-sm font-bold text-slate-800">No Inpatient Admissions Found</h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            This patient has never been admitted as an inpatient to any hospital ward or bed.
          </p>
          <button
            type="button"
            onClick={() => router.push(`/ip/admissions/new?patientId=${patientId}&returnUrl=${returnUrl}`)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-xs font-semibold shadow-2xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Admit Patient to Ward</span>
          </button>
        </div>
      )}
    </div>
  );
}
