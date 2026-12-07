'use client';

import React from 'react';
import {
  FileText,
  HeartPulse,
  FlaskConical,
  Pill,
  Bed,
  CalendarClock,
  FolderOpen,
  Clock,
  ExternalLink,
  ShieldAlert
} from 'lucide-react';
import { PatientSummary } from '@/lib/services/patient-hub.service';
import PatientAlerts from '../PatientAlerts';

interface PlaceholderTabProps {
  patientId: string;
  summary: PatientSummary;
}

export function ClinicalTab({ summary }: PlaceholderTabProps) {
  return (
    <div className="space-y-4">
      <PatientAlerts alerts={summary.alerts} variant="card" />

      <div className="bg-white border border-slate-200 rounded-lg p-6 text-center space-y-2">
        <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 mx-auto flex items-center justify-center">
          <FileText className="w-5 h-5" />
        </div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
          Casesheets & Doctor Notes
        </h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          Comprehensive clinical histories, physical examinations, and consultation notes are consolidated in the visit records under the Visits tab.
        </p>
      </div>
    </div>
  );
}

export function VitalsTab({ summary }: PlaceholderTabProps) {
  const vitals = summary.lastVitals;
  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-lg p-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5 mb-3">
          <HeartPulse className="w-4 h-4 text-rose-500" />
          Vitals Profile
        </h3>

        {vitals ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded bg-slate-50 border border-slate-200 text-center">
              <div className="text-[10px] text-slate-500 font-bold uppercase">Blood Pressure</div>
              <div className="text-lg font-bold text-slate-900 mt-1">{vitals.bloodPressure || '—'}</div>
            </div>
            <div className="p-3 rounded bg-slate-50 border border-slate-200 text-center">
              <div className="text-[10px] text-slate-500 font-bold uppercase">Pulse Rate</div>
              <div className="text-lg font-bold text-slate-900 mt-1">{vitals.pulseRate ? `${vitals.pulseRate} bpm` : '—'}</div>
            </div>
            <div className="p-3 rounded bg-slate-50 border border-slate-200 text-center">
              <div className="text-[10px] text-slate-500 font-bold uppercase">Oxygen Saturation</div>
              <div className="text-lg font-bold text-slate-900 mt-1">{vitals.saturation ? `${vitals.saturation}%` : '—'}</div>
            </div>
            <div className="p-3 rounded bg-slate-50 border border-slate-200 text-center">
              <div className="text-[10px] text-slate-500 font-bold uppercase">Weight / Height</div>
              <div className="text-lg font-bold text-slate-900 mt-1">
                {[vitals.weight ? `${vitals.weight}kg` : null, vitals.height ? `${vitals.height}cm` : null].filter(Boolean).join(' / ') || '—'}
              </div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-400 italic">No vitals on record.</p>
        )}
      </div>
    </div>
  );
}

export function InvestigationsTab({ patientId }: PlaceholderTabProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-3">
      <div className="w-12 h-12 rounded-full bg-purple-50 text-purple-600 mx-auto flex items-center justify-center">
        <FlaskConical className="w-6 h-6" />
      </div>
      <h3 className="text-sm font-bold text-slate-800">Diagnostics & Investigation Records</h3>
      <p className="text-xs text-slate-500 max-w-sm mx-auto">
        Diagnostic lab orders and imaging records are automatically linked to OP consultations and IP admission charts.
      </p>
      <a
        href={`/diagnostics?patientId=${patientId}`}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white rounded text-xs font-semibold shadow-2xs"
      >
        <ExternalLink className="w-3.5 h-3.5" />
        <span>Open Diagnostic Orders Desk</span>
      </a>
    </div>
  );
}

export function PharmacyTab() {
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-3">
      <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 mx-auto flex items-center justify-center">
        <Pill className="w-6 h-6" />
      </div>
      <h3 className="text-sm font-bold text-slate-800">Pharmacy & Prescriptions</h3>
      <p className="text-xs text-slate-500 max-w-sm mx-auto">
        Prescription history and medications dispensed across hospital visits.
      </p>
    </div>
  );
}


export function FollowUpsTab({ patientId }: PlaceholderTabProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-3">
      <div className="w-12 h-12 rounded-full bg-sky-50 text-sky-600 mx-auto flex items-center justify-center">
        <CalendarClock className="w-6 h-6" />
      </div>
      <h3 className="text-sm font-bold text-slate-800">Follow-up Appointments</h3>
      <p className="text-xs text-slate-500 max-w-sm mx-auto">
        Scheduled return visits, reminder statuses, and follow-up clinical advice.
      </p>
      <a
        href={`/followup?patientId=${patientId}`}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white rounded text-xs font-semibold shadow-2xs"
      >
        <span>Open Follow-up Manager</span>
      </a>
    </div>
  );
}

export function DocumentsTab() {
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-3">
      <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-500 mx-auto flex items-center justify-center">
        <FolderOpen className="w-6 h-6" />
      </div>
      <h3 className="text-sm font-bold text-slate-800">Patient Documents & Scans</h3>
      <p className="text-xs text-slate-500 max-w-sm mx-auto">
        Clinical attachments, consent forms, external lab reports, and generated printable documents.
      </p>
    </div>
  );
}

export function TimelineTab({ summary }: PlaceholderTabProps) {
  const today = summary.today;
  const vitals = summary.lastVitals;
  return (
    <div className="space-y-3">
      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
        Patient Activity Timeline
      </h3>
      <div className="border-l-2 border-slate-200 ml-4 space-y-4 pl-4 text-xs">
        {today && (
          <div className="relative">
            <span className="absolute -left-[23px] top-0.5 w-3 h-3 rounded-full bg-primary-600 ring-4 ring-white" />
            <div className="font-semibold text-slate-900">Today&apos;s Encounter #{today.visitNumber}</div>
            <div className="text-slate-500 mt-0.5">Station: {today.stationMeta.label} ({today.status})</div>
          </div>
        )}
        {vitals && (
          <div className="relative">
            <span className="absolute -left-[23px] top-0.5 w-3 h-3 rounded-full bg-rose-500 ring-4 ring-white" />
            <div className="font-semibold text-slate-900">Vitals Recorded</div>
            <div className="text-slate-500 mt-0.5">BP: {vitals.bloodPressure || '—'}, Pulse: {vitals.pulseRate || '—'} bpm</div>
          </div>
        )}
        <div className="relative">
          <span className="absolute -left-[23px] top-0.5 w-3 h-3 rounded-full bg-slate-400 ring-4 ring-white" />
          <div className="font-semibold text-slate-700">Patient Registered in HMS</div>
          <div className="text-slate-400 mt-0.5">Profile record initialized</div>
        </div>
      </div>
    </div>
  );
}
