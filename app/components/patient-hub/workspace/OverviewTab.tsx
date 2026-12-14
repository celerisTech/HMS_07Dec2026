'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import {
  User,
  HeartPulse,
  Activity,
  CreditCard,
  Calendar,
  Clock,
  ArrowRight,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
  Pill,
  Bed,
  Stethoscope,
  FileText
} from 'lucide-react';
import { PatientSummary } from '@/lib/services/patient-hub.service';
import PatientAlerts from '../PatientAlerts';
import PatientQuickActions from '../PatientQuickActions';

interface OverviewTabProps {
  summary: PatientSummary;
  onSwitchTab: (tabKey: string) => void;
}

export default function OverviewTab({ summary, onSwitchTab }: OverviewTabProps) {
  const router = useRouter();
  const { patient, alerts, today, activeAdmission, pending, lastVitals, nextAppointment, counts } = summary;
  const returnUrl = encodeURIComponent(`/patients/${patient.id}?tab=overview`);

  return (
    <div className="space-y-4">
      {/* 2-Column Grid: Today / Active Status & Pending Items */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Today's Encounter Status */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-primary-600" />
              Today&apos;s Encounter
            </h3>
            {today && (
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800">
                Token #{today.tokenNumber || '—'}
              </span>
            )}
          </div>

          {today ? (
            <div className="space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    Visit #{today.visitNumber}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {today.doctor?.name || 'Attending Consultant'}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-primary-50 text-primary-800 border border-primary-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary-600 animate-pulse" />
                  Station: {today.stationMeta.shortLabel}
                </span>
              </div>

              {today.chiefComplaint && (
                <div className="bg-slate-50 p-2.5 rounded text-xs text-slate-700 border border-slate-200/60">
                  <span className="font-semibold text-slate-900">Chief Complaint: </span>
                  {today.chiefComplaint}
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => router.push(`/op/visits/${today.visitId}?returnUrl=${returnUrl}`)}
                  className="flex-1 py-1.5 px-3 bg-primary-600 hover:bg-primary-700 text-white rounded text-xs font-semibold shadow-2xs transition-colors text-center"
                >
                  Continue Consultation
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchTab('billing')}
                  className="py-1.5 px-3 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 rounded text-xs font-semibold transition-colors"
                >
                  View Bill
                </button>
              </div>
            </div>
          ) : activeAdmission ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                  <Bed className="w-3.5 h-3.5 text-indigo-600" />
                  Inpatient (IP) Admission
                </span>
                <span className="text-xs font-mono text-indigo-700 font-bold">
                  {activeAdmission.admissionNumber}
                </span>
              </div>
              <div className="text-xs text-slate-600">
                Location: <span className="font-semibold text-slate-800">{activeAdmission.ward}</span> ·{' '}
                {activeAdmission.room || 'General Room'} · {activeAdmission.bed || 'Bed'}
              </div>
              <button
                type="button"
                onClick={() => router.push(`/ip/admissions/${activeAdmission.admissionId}?returnUrl=${returnUrl}`)}
                className="mt-2 w-full py-1.5 px-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-xs font-semibold transition-colors shadow-2xs"
              >
                Open IP Rounds & Chart
              </button>
            </div>
          ) : (
            <div className="py-4 text-center space-y-2">
              <p className="text-xs text-slate-500">No active appointment or check-in recorded for today.</p>
              <button
                type="button"
                onClick={() => router.push(`/op/register?patientId=${patient.id}&returnUrl=${returnUrl}`)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white rounded text-xs font-semibold shadow-2xs transition-colors"
              >
                <span>Check-in / Start OP Visit</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Pending Items & Outstanding Due */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              Pending Items & Financials
            </h3>
            {pending.outstandingAmount > 0 ? (
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                Action Required
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                Clear
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs mb-3">
            <div className={`p-2.5 rounded border ${
              pending.outstandingAmount > 0
                ? 'bg-amber-50/70 border-amber-200 text-amber-900'
                : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}>
              <div className="text-[10px] uppercase font-semibold text-slate-500">Outstanding Balance</div>
              <div className="text-base font-bold mt-0.5">
                ₹{pending.outstandingAmount.toLocaleString('en-IN')}
              </div>
              <button
                type="button"
                onClick={() => onSwitchTab('billing')}
                className="text-[11px] font-semibold text-primary-700 hover:underline mt-1 block"
              >
                View billing details →
              </button>
            </div>

            <div className="p-2.5 rounded border bg-slate-50 border-slate-200 text-slate-700">
              <div className="text-[10px] uppercase font-semibold text-slate-500">Diagnostic Orders</div>
              <div className="text-base font-bold mt-0.5">
                {pending.testsPending} Pending
              </div>
              <button
                type="button"
                onClick={() => onSwitchTab('investigations')}
                className="text-[11px] font-semibold text-primary-700 hover:underline mt-1 block"
              >
                View test status →
              </button>
            </div>
          </div>

          {pending.followUpDue ? (
            <div className="p-2 rounded bg-sky-50 border border-sky-200 text-xs text-sky-900 flex items-center justify-between">
              <div>
                <span className="font-semibold">Next Follow-up: </span>
                <span>{new Date(pending.followUpDue.scheduledDate).toLocaleDateString()}</span>
                {pending.followUpDue.notes && (
                  <span className="text-slate-500 ml-1">({pending.followUpDue.notes})</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => router.push(`/followup?patientId=${patient.id}&returnUrl=${returnUrl}`)}
                className="text-xs font-semibold text-primary-700 hover:underline"
              >
                Manage
              </button>
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic">No upcoming follow-ups scheduled.</p>
          )}
        </div>
      </div>

      {/* Clinical Alerts Card */}
      <PatientAlerts alerts={alerts} variant="card" />

      {/* 2-Column: Last Recorded Vitals & Patient Demographics Full */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Vitals Summary Card */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <HeartPulse className="w-3.5 h-3.5 text-rose-500" />
              Latest Recorded Vitals
            </h3>
            {lastVitals && (
              <span className="text-[11px] text-slate-400">
                {new Date(lastVitals.recordedAt).toLocaleDateString()}
              </span>
            )}
          </div>

          {lastVitals ? (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2 bg-slate-50 rounded border border-slate-200">
                  <div className="text-[10px] text-slate-500 font-semibold uppercase">BP</div>
                  <div className="text-sm font-bold text-slate-900 mt-0.5">
                    {lastVitals.bloodPressure || '—'}
                  </div>
                </div>
                <div className="p-2 bg-slate-50 rounded border border-slate-200">
                  <div className="text-[10px] text-slate-500 font-semibold uppercase">Pulse</div>
                  <div className="text-sm font-bold text-slate-900 mt-0.5">
                    {lastVitals.pulseRate ? `${lastVitals.pulseRate} bpm` : '—'}
                  </div>
                </div>
                <div className="p-2 bg-slate-50 rounded border border-slate-200">
                  <div className="text-[10px] text-slate-500 font-semibold uppercase">SpO2</div>
                  <div className="text-sm font-bold text-slate-900 mt-0.5">
                    {lastVitals.saturation ? `${lastVitals.saturation}%` : '—'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="p-1.5 bg-slate-50 rounded border border-slate-200">
                  <span className="text-slate-500 text-[10px]">Temp: </span>
                  <span className="font-semibold text-slate-800">
                    {lastVitals.temperature ? `${lastVitals.temperature} °F` : '—'}
                  </span>
                </div>
                <div className="p-1.5 bg-slate-50 rounded border border-slate-200">
                  <span className="text-slate-500 text-[10px]">Weight: </span>
                  <span className="font-semibold text-slate-800">
                    {lastVitals.weight ? `${lastVitals.weight} kg` : '—'}
                  </span>
                </div>
                <div className="p-1.5 bg-slate-50 rounded border border-slate-200">
                  <span className="text-slate-500 text-[10px]">Height: </span>
                  <span className="font-semibold text-slate-800">
                    {lastVitals.height ? `${lastVitals.height} cm` : '—'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSwitchTab('vitals')}
                className="w-full text-center text-xs font-semibold text-primary-700 hover:text-primary-900 hover:underline pt-1"
              >
                View vitals trend & history →
              </button>
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic py-3 text-center">
              No vitals recorded yet.
            </p>
          )}
        </div>

        {/* Lifetime Activity Counts & Profile Summary */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-slate-600" />
              Patient Record Summary
            </h3>
            <span className="text-[10px] text-slate-400 font-mono">
              Registered {patient.dateOfBirth ? '' : ''}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2 text-center mb-3">
            <div
              onClick={() => onSwitchTab('visits')}
              className="p-2 bg-slate-50 rounded border border-slate-200 hover:bg-slate-100 cursor-pointer transition-colors"
            >
              <div className="text-base font-bold text-primary-700">{counts.visits}</div>
              <div className="text-[10px] text-slate-500 font-semibold uppercase">OP Visits</div>
            </div>
            <div
              onClick={() => onSwitchTab('admissions')}
              className="p-2 bg-slate-50 rounded border border-slate-200 hover:bg-slate-100 cursor-pointer transition-colors"
            >
              <div className="text-base font-bold text-indigo-700">{counts.admissions}</div>
              <div className="text-[10px] text-slate-500 font-semibold uppercase">Admissions</div>
            </div>
            <div
              onClick={() => onSwitchTab('billing')}
              className="p-2 bg-slate-50 rounded border border-slate-200 hover:bg-slate-100 cursor-pointer transition-colors"
            >
              <div className="text-base font-bold text-emerald-700">{counts.bills}</div>
              <div className="text-[10px] text-slate-500 font-semibold uppercase">Bills</div>
            </div>
            <div
              onClick={() => onSwitchTab('investigations')}
              className="p-2 bg-slate-50 rounded border border-slate-200 hover:bg-slate-100 cursor-pointer transition-colors"
            >
              <div className="text-base font-bold text-purple-700">{counts.diagnosticOrders}</div>
              <div className="text-[10px] text-slate-500 font-semibold uppercase">Tests</div>
            </div>
          </div>

          <div className="text-xs text-slate-600 space-y-1 bg-slate-50 p-2.5 rounded border border-slate-200/70">
            {patient.address && (
              <div><span className="font-semibold text-slate-700">Address: </span>{[patient.address, patient.city, patient.district, patient.state, patient.pincode].filter(Boolean).join(', ')}</div>
            )}
            {patient.emergencyContactName && (
              <div><span className="font-semibold text-slate-700">Emergency Contact: </span>{patient.emergencyContactName} ({patient.emergencyContactPhone || 'No phone'})</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
