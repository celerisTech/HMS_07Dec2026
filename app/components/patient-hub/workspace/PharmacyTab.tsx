'use client';

import { hmsStore } from '@/lib/services/store.service';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Pill,
  Clock,
  Calendar,
  User,
  Stethoscope,
  Plus,
  Printer,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  CheckCircle2,
  FileText
} from 'lucide-react';
import apiClient from '@/lib/api-client';

interface PharmacyTabProps {
  patientId: string;
  activeVisitId?: string | null;
}

export default function PharmacyTab({ patientId, activeVisitId }: PharmacyTabProps) {
  const router = useRouter();
  const cached = hmsStore.get<any>(`patient_pharmacy_${patientId}`);
  const [data, setData] = useState<{
    opPrescriptions: any[];
    ipMedications: any[];
    regularMedications: any[];
  } | null>(cached || null);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState<string | null>(null);
  const [expandedRxId, setExpandedRxId] = useState<string | null>(null);

  const returnUrl = encodeURIComponent(`/patients/${patientId}?tab=medications`);

  useEffect(() => {
    let isMounted = true;
    async function loadPrescriptions() {
      try {
        if (!cached) setLoading(true);
        setError(null);
        const res = await apiClient.get(`/patients/${encodeURIComponent(patientId)}/prescriptions`);
        if (isMounted) {
          if (res.data?.success) {
            setData(res.data.data);
            hmsStore.set(`patient_pharmacy_${patientId}`, res.data.data, 180000);
            if (res.data.data.opPrescriptions?.length > 0) {
              setExpandedRxId(res.data.data.opPrescriptions[0].id);
            }
          } else {
            setError(res.data?.error || 'Failed to load prescriptions');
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
    loadPrescriptions();
    return () => { isMounted = false; };
  }, [patientId]);

  if (loading) {
    return (
      <div className="space-y-3 py-4">
        {[1, 2, 3].map(i => (
          <div key={i} className="bg-white border border-slate-200 rounded-lg p-4 animate-pulse space-y-2">
            <div className="h-4 bg-slate-200 rounded w-1/3" />
            <div className="h-3 bg-slate-100 rounded w-2/3" />
            <div className="h-16 bg-slate-50 rounded" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-rose-50 border border-rose-200 text-rose-800 p-4 rounded-lg text-xs">
        <p className="font-semibold">Unable to load pharmacy records</p>
        <p className="mt-1">{error}</p>
      </div>
    );
  }

  const { opPrescriptions = [], ipMedications = [], regularMedications = [] } = data || {};
  const totalCount = opPrescriptions.length + ipMedications.length + regularMedications.length;

  return (
    <div className="space-y-4">
      {/* Top Banner with Prescribe Action */}
      <div className="flex items-center justify-between bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
            <Pill className="w-4 h-4 text-primary-600" />
            Pharmacy & Prescriptions ({totalCount})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Consolidated outpatient doctor prescriptions, inpatient medication charts, and daily medications
          </p>
        </div>

        {activeVisitId && (
          <button
            type="button"
            onClick={() => router.push(`/op/visits/${activeVisitId}?returnUrl=${returnUrl}`)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white rounded text-xs font-semibold shadow-2xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Prescribe Medications</span>
          </button>
        )}
      </div>

      {/* 1. OP Doctor Prescriptions */}
      <div className="space-y-3">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1">
          <Stethoscope className="w-3.5 h-3.5 text-blue-600" />
          <span>Outpatient Consultation Prescriptions ({opPrescriptions.length})</span>
        </div>

        {opPrescriptions.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-6 text-center space-y-2">
            <Pill className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs text-slate-500">No OP prescriptions recorded for this patient.</p>
          </div>
        ) : (
          opPrescriptions.map(rx => {
            const isExpanded = expandedRxId === rx.id;
            return (
              <div key={rx.id} className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
                <div
                  onClick={() => setExpandedRxId(isExpanded ? null : rx.id)}
                  className="p-3.5 flex items-center justify-between cursor-pointer hover:bg-slate-50 transition-colors border-b border-slate-100"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-xs">
                      Rx
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          {rx.doctorName || 'Attending Doctor'}
                        </span>
                        {rx.tokenNumber && (
                          <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-blue-100 text-blue-800">
                            Token #{rx.tokenNumber}
                          </span>
                        )}
                        <span className={`px-1.5 py-0.2 rounded text-[10px] font-semibold uppercase ${
                          rx.status === 'SENT' || rx.status === 'COMPLETED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {rx.status || 'Active'}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-0.5">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {rx.visitDate ? new Date(rx.visitDate).toLocaleDateString() : new Date(rx.createdAt).toLocaleDateString()}
                        </span>
                        <span>·</span>
                        <span>{rx.items?.length || 0} Medicine(s)</span>
                        {rx.specialization && (
                          <>
                            <span>·</span>
                            <span>{rx.specialization}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {rx.opVisitId && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          router.push(`/op/visits/${rx.opVisitId}?returnUrl=${returnUrl}`);
                        }}
                        className="px-2.5 py-1 text-[11px] font-semibold text-primary-700 hover:bg-primary-50 rounded border border-primary-200 transition-colors"
                      >
                        View Visit
                      </button>
                    )}
                    {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                  </div>
                </div>

                {isExpanded && (
                  <div className="p-4 bg-slate-50/50 space-y-3">
                    {rx.generalInstructions && (
                      <div className="bg-amber-50/80 border border-amber-200 text-amber-900 px-3 py-2 rounded text-xs">
                        <span className="font-semibold">General Instructions: </span>
                        <span>{rx.generalInstructions}</span>
                      </div>
                    )}

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border border-slate-200 bg-white rounded">
                        <thead className="bg-slate-100 text-slate-700 uppercase font-bold text-[10px] border-b border-slate-200">
                          <tr>
                            <th className="p-2.5">#</th>
                            <th className="p-2.5">Medicine Name</th>
                            <th className="p-2.5">Dosage</th>
                            <th className="p-2.5">Frequency</th>
                            <th className="p-2.5">Duration</th>
                            <th className="p-2.5">Instructions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {rx.items && rx.items.length > 0 ? (
                            rx.items.map((item: any, idx: number) => (
                              <tr key={item.id || idx} className="hover:bg-slate-50">
                                <td className="p-2.5 font-bold text-slate-400">{idx + 1}</td>
                                <td className="p-2.5 font-bold text-slate-900">{item.medicineName}</td>
                                <td className="p-2.5 text-slate-700">{item.dosage || '—'}</td>
                                <td className="p-2.5">
                                  <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-mono text-[10px] font-bold">
                                    {item.frequency || '1-0-1'}
                                  </span>
                                </td>
                                <td className="p-2.5 text-slate-700">{item.duration || '—'}</td>
                                <td className="p-2.5 text-slate-600 italic">{item.instructions || 'After food'}</td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan={6} className="p-4 text-center text-slate-400 italic">No medicine line items recorded.</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* 2. Regular Daily Medications */}
      {regularMedications.length > 0 && (
        <div className="space-y-2 pt-2">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            <span>Regular Daily Medications on File ({regularMedications.length})</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {regularMedications.map(med => (
              <div key={med.id} className="p-3 bg-white border border-slate-200 rounded-lg shadow-2xs text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">{med.medicationName}</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded font-semibold bg-emerald-100 text-emerald-800">
                    Daily
                  </span>
                </div>
                <div className="text-slate-600 text-[11px]">
                  Dosage: <span className="font-semibold text-slate-800">{med.dosage || '—'}</span> · Frequency: {med.frequency || 'Daily'}
                </div>
                {med.reason && (
                  <div className="text-slate-500 text-[10px] italic">Indication: {med.reason}</div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Inpatient Medications (if any) */}
      {ipMedications.length > 0 && (
        <div className="space-y-2 pt-2">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1">
            <FileText className="w-3.5 h-3.5 text-indigo-600" />
            <span>Inpatient (IP) Medication Chart ({ipMedications.length})</span>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-2xs">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-700 uppercase font-bold text-[10px] border-b border-slate-200">
                <tr>
                  <th className="p-2.5">Admission</th>
                  <th className="p-2.5">Medicine</th>
                  <th className="p-2.5">Dosage</th>
                  <th className="p-2.5">Route</th>
                  <th className="p-2.5">Frequency</th>
                  <th className="p-2.5">Duration</th>
                  <th className="p-2.5">Doctor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {ipMedications.map(m => (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="p-2.5 font-mono font-bold text-indigo-700">{m.admissionNumber || 'IP'}</td>
                    <td className="p-2.5 font-bold text-slate-900">{m.medicineName}</td>
                    <td className="p-2.5 text-slate-700">{m.dosage || '—'}</td>
                    <td className="p-2.5 text-slate-700">{m.route || 'Oral'}</td>
                    <td className="p-2.5">
                      <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono text-[10px] font-bold">
                        {m.frequency}
                      </span>
                    </td>
                    <td className="p-2.5 text-slate-700">{m.duration || '—'}</td>
                    <td className="p-2.5 text-slate-600">{m.doctorName || 'Attending'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
