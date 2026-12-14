'use client';

import { hmsStore } from '@/lib/services/store.service';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Calendar,
  Clock,
  User,
  Stethoscope,
  ChevronDown,
  ChevronUp,
  FileText,
  Pill,
  FlaskConical,
  CreditCard,
  Printer,
  ExternalLink,
  RotateCcw,
  Eye,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import apiClient from '@/lib/api-client';

interface VisitsTabProps {
  patientId: string;
}

export default function VisitsTab({ patientId }: VisitsTabProps) {
  const router = useRouter();
  const cached = hmsStore.get<any[]>(`patient_visits_${patientId}`);
  const [visits, setVisits] = useState<any[]>(cached || []);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState<string | null>(null);
  const [expandedVisitId, setExpandedVisitId] = useState<string | null>(() => (cached && cached.length > 0 ? cached[0].id : null));

  const returnUrl = encodeURIComponent(`/patients/${patientId}?tab=visits`);

  useEffect(() => {
    let isMounted = true;
    async function loadVisits() {
      try {
        if (!cached) setLoading(true);
        setError(null);
        const res = await apiClient.get(`/patients/${encodeURIComponent(patientId)}/visits?limit=25`);
        if (isMounted) {
          if (res.data?.success) {
            const list = res.data.data || [];
            setVisits(list);
            hmsStore.set(`patient_visits_${patientId}`, list, 180000);
            // Automatically expand the first visit if available
            if (res.data.data && res.data.data.length > 0) {
              setExpandedVisitId(res.data.data[0].id);
            }
          } else {
            setError(res.data?.error || 'Failed to load visits');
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
    loadVisits();
    return () => { isMounted = false; };
  }, [patientId]);

  const toggleExpand = (id: string) => {
    setExpandedVisitId(prev => (prev === id ? null : id));
  };

  if (loading) {
    return (
      <div className="space-y-3 py-6">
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
        <p className="font-semibold">Unable to load visits</p>
        <p className="mt-1">{error}</p>
      </div>
    );
  }

  if (visits.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-3">
        <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
          <Stethoscope className="w-6 h-6" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-800">No Outpatient Visits Found</h3>
          <p className="text-xs text-slate-500 mt-1">This patient does not have any recorded OP visits yet.</p>
        </div>
        <button
          type="button"
          onClick={() => router.push(`/op/register?patientId=${patientId}&returnUrl=${returnUrl}`)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white rounded text-xs font-semibold shadow-2xs transition-colors"
        >
          <span>Start First OP Visit</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {visits.map((visit) => {
        const isExpanded = expandedVisitId === visit.id;
        const vDate = new Date(visit.visitDate);

        return (
          <div
            key={visit.id}
            className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-2xs transition-all"
          >
            {/* Header / Summary Row */}
            <div
              onClick={() => toggleExpand(visit.id)}
              className="p-3.5 bg-slate-50/70 hover:bg-slate-100/60 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded bg-primary-50 text-primary-700 border border-primary-200 flex flex-col items-center justify-center font-bold text-xs flex-shrink-0">
                  <span>{vDate.getDate()}</span>
                  <span className="text-[9px] uppercase font-normal -mt-0.5">
                    {vDate.toLocaleString('default', { month: 'short' })}
                  </span>
                </div>

                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-slate-900">
                      {visit.visitNumber}
                    </span>
                    <span className="text-xs text-slate-500 font-medium">
                      · {visit.doctor?.name}
                    </span>
                    <span className={`text-[10px] font-semibold px-2 py-0.2 rounded uppercase ${
                      visit.status === 'COMPLETED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : visit.status === 'CANCELLED'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-blue-100 text-blue-800'
                    }`}>
                      {visit.status}
                    </span>
                  </div>

                  <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
                    <span>Station: <strong className="text-slate-700">{visit.currentStation}</strong></span>
                    {visit.chiefComplaint && (
                      <span className="truncate max-w-[300px]">
                        · Complaint: <em>{visit.chiefComplaint}</em>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Badges & Expand Trigger */}
              <div className="flex items-center gap-2 self-end sm:self-center">
                {visit.prescriptionsCount > 0 && (
                  <span className="text-[11px] px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 flex items-center gap-1">
                    <Pill className="w-3 h-3" />
                    <span>{visit.prescriptionsCount} Med{visit.prescriptionsCount > 1 ? 's' : ''}</span>
                  </span>
                )}
                {visit.diagnosticOrdersCount > 0 && (
                  <span className="text-[11px] px-2 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200 flex items-center gap-1">
                    <FlaskConical className="w-3 h-3" />
                    <span>{visit.diagnosticOrdersCount} Test{visit.diagnosticOrdersCount > 1 ? 's' : ''}</span>
                  </span>
                )}
                {visit.bills?.length > 0 && (
                  <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                    <CreditCard className="w-3 h-3" />
                    <span>₹{visit.bills[0].totalAmount.toLocaleString('en-IN')}</span>
                  </span>
                )}
                <div className="p-1 text-slate-400">
                  {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </div>
              </div>
            </div>

            {/* Expanded Details */}
            {isExpanded && (
              <div className="p-4 space-y-3.5 bg-white text-xs">
                {/* Clinical Notes & Diagnosis */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3 rounded bg-slate-50 border border-slate-200 space-y-1">
                    <span className="font-semibold text-slate-800 uppercase tracking-wider text-[10px]">
                      Chief Complaint & Findings
                    </span>
                    <p className="text-slate-700">
                      {visit.chiefComplaint || 'No specific complaint recorded.'}
                    </p>
                  </div>
                  <div className="p-3 rounded bg-slate-50 border border-slate-200 space-y-1">
                    <span className="font-semibold text-slate-800 uppercase tracking-wider text-[10px]">
                      Clinical Diagnosis
                    </span>
                    <p className="text-slate-700 font-medium">
                      {visit.diagnosis || 'Diagnosis pending or not finalized.'}
                    </p>
                  </div>
                </div>

                {/* Vitals row if recorded */}
                {(visit.vitals.bloodPressure || visit.vitals.pulseRate || visit.vitals.saturation || visit.vitals.weight) && (
                  <div className="p-2.5 rounded bg-slate-50/70 border border-slate-200">
                    <div className="font-semibold text-slate-600 uppercase tracking-wider text-[10px] mb-1.5">
                      Vitals Recorded on Encounter
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-xs">
                      {visit.vitals.bloodPressure && <span>BP: <strong>{visit.vitals.bloodPressure}</strong></span>}
                      {visit.vitals.pulseRate && <span>Pulse: <strong>{visit.vitals.pulseRate} bpm</strong></span>}
                      {visit.vitals.saturation && <span>SpO2: <strong>{visit.vitals.saturation}%</strong></span>}
                      {visit.vitals.temperature && <span>Temp: <strong>{visit.vitals.temperature} °F</strong></span>}
                      {visit.vitals.weight && <span>Weight: <strong>{visit.vitals.weight} kg</strong></span>}
                      {visit.vitals.height && <span>Height: <strong>{visit.vitals.height} cm</strong></span>}
                    </div>
                  </div>
                )}

                {/* Prescriptions List */}
                {visit.prescriptions?.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="font-semibold text-slate-700 uppercase tracking-wider text-[10px] flex items-center gap-1">
                      <Pill className="w-3 h-3 text-blue-600" />
                      Prescriptions
                    </div>
                    <div className="border border-slate-200 rounded divide-y divide-slate-100 overflow-hidden">
                      {visit.prescriptions.flatMap((p: any) => p.items || []).map((item: any, i: number) => (
                        <div key={i} className="p-2 flex items-center justify-between bg-white text-xs">
                          <div className="font-semibold text-slate-900">{item.medicineName || item.itemName}</div>
                          <div className="text-slate-500 font-mono text-[11px]">
                            {[item.dosage, item.frequency, item.duration ? `${item.duration} days` : null].filter(Boolean).join(' • ')}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Diagnostic Tests Ordered */}
                {visit.diagnosticOrders?.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="font-semibold text-slate-700 uppercase tracking-wider text-[10px] flex items-center gap-1">
                      <FlaskConical className="w-3 h-3 text-purple-600" />
                      Diagnostic Orders
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {visit.diagnosticOrders.flatMap((d: any) => d.items || []).map((t: any, i: number) => (
                        <span key={i} className="px-2 py-0.5 rounded bg-purple-50 text-purple-800 border border-purple-200 text-xs">
                          {t.scanType || t.testName || 'Diagnostic Test'} ({t.status})
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                  <div className="text-slate-400 text-[11px]">
                    Token desk check-in: {vDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => router.push(`/op/visits/${visit.id}?returnUrl=${returnUrl}`)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white rounded text-xs font-semibold shadow-2xs transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open Consultation</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 rounded text-xs font-semibold transition-colors"
                    >
                      <Printer className="w-3.5 h-3.5 text-slate-500" />
                      <span>Print Summary</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
