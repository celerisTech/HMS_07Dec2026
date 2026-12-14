'use client';

import React, { useEffect, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import {
  X,
  ExternalLink,
  Stethoscope,
  Activity,
  CreditCard,
  AlertTriangle,
  Clock,
  Calendar,
  Bed,
  CheckCircle2,
  ChevronRight,
  Phone,
  Eye,
  EyeOff,
  User,
  HeartPulse
} from 'lucide-react';
import { usePatientSummary } from './hooks/usePatientSummary';
import PatientAlerts from './PatientAlerts';
import PatientJourneyStepper from './PatientJourneyStepper';
import PatientQuickActions from './PatientQuickActions';

interface PatientQuickViewProps {
  patientId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenWorkspace?: (patientId: string) => void;
}

export default function PatientQuickView({
  patientId,
  isOpen,
  onClose,
  onOpenWorkspace
}: PatientQuickViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const drawerRef = useRef<HTMLDivElement>(null);

  const {
    summary,
    loading,
    error,
    refresh,
    isPhoneMasked,
    togglePhoneMask,
    displayedPhone
  } = usePatientSummary(isOpen ? patientId : null);

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    }
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  if (!isOpen || !patientId) return null;

  const patient = summary?.patient;
  const today = summary?.today;
  const activeAdmission = summary?.activeAdmission;
  const pending = summary?.pending;
  const vitals = summary?.lastVitals;

  const handleOpenWorkspace = () => {
    onClose();
    if (onOpenWorkspace) {
      onOpenWorkspace(patientId);
    } else {
      const returnParam = pathname && !pathname.startsWith(`/patients/${patientId}`) 
        ? `?returnUrl=${encodeURIComponent(pathname)}` 
        : '';
      router.push(`/patients/${patientId}${returnParam}`);
    }
  };

  const initials = patient?.name
    ? patient.name
        .split(' ')
        .map(n => n.charAt(0))
        .filter(Boolean)
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'PT';

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-200 animate-in fade-in"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer panel */}
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        className="fixed inset-y-0 right-0 w-full sm:w-[440px] max-w-full bg-white shadow-2xl flex flex-col z-50 transform transition ease-in-out duration-300 animate-in slide-in-from-right"
      >
        {/* Top Header Strip */}
        <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Patient Quick View
            </span>
            {patient && (
              <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-mono font-bold">
                {patient.patientId}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleOpenWorkspace}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-primary-700 bg-primary-50 hover:bg-primary-100 rounded border border-primary-200 transition-colors"
              title="Open full workspace (/patients/[id])"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Workspace</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-200/80 transition-colors"
              aria-label="Close drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Drawer Body - Scrollable */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {loading && !summary && (
            <div className="flex flex-col items-center justify-center py-16 space-y-3">
              <div className="w-8 h-8 border-3 border-primary-500 border-t-transparent rounded-full animate-spin" />
              <p className="text-xs font-medium text-slate-500">Loading patient summary...</p>
            </div>
          )}

          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
              <p className="font-semibold">Unable to load summary</p>
              <p className="mt-1">{error}</p>
              <button
                type="button"
                onClick={() => refresh(true)}
                className="mt-2 text-primary-600 hover:underline font-semibold"
              >
                Retry
              </button>
            </div>
          )}

          {patient && (
            <>
              {/* Profile Card Header */}
              <div className="flex items-start gap-3 bg-slate-50/80 border border-slate-200 p-3 rounded-lg">
                <div className="w-11 h-11 rounded bg-primary-700 text-white flex items-center justify-center font-bold text-base shadow-xs flex-shrink-0">
                  {initials}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-slate-900 truncate">
                      {patient.name}
                    </h2>
                    {patient.bloodGroup && (
                      <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-rose-100 text-rose-800 border border-rose-200">
                        {patient.bloodGroup}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span>
                      {[patient.age ? `${patient.age} Y` : null, patient.gender].filter(Boolean).join(' • ')}
                    </span>
                    {displayedPhone && (
                      <span className="inline-flex items-center gap-1 font-mono text-slate-600">
                        <Phone className="w-3 h-3 text-slate-400" />
                        <span>{displayedPhone}</span>
                        <button
                          type="button"
                          onClick={togglePhoneMask}
                          className="text-slate-400 hover:text-slate-700 ml-0.5"
                          title={isPhoneMasked ? 'Reveal full phone number' : 'Mask phone number'}
                        >
                          {isPhoneMasked ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        </button>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Today / Current Journey Status */}
              {today ? (
                <div className="bg-blue-50/60 border border-blue-200 rounded-lg p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
                      <span className="text-xs font-bold text-blue-900">
                        Today&apos;s Visit: {today.visitNumber}
                      </span>
                    </div>
                    {today.tokenNumber && (
                      <span className="px-2 py-0.5 bg-blue-600 text-white rounded text-xs font-bold">
                        Token #{today.tokenNumber}
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-slate-700 space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Current Station:</span>
                      <span className="font-semibold text-slate-800">
                        {today.stationMeta.label}
                      </span>
                    </div>
                    {today.doctor && (
                      <div className="flex justify-between">
                        <span className="text-slate-500">Doctor:</span>
                        <span className="font-medium text-slate-800">{today.doctor.name}</span>
                      </div>
                    )}
                    {today.chiefComplaint && (
                      <div className="flex justify-between">
                        <span className="text-slate-500">Complaint:</span>
                        <span className="font-medium text-slate-800 truncate max-w-[200px]">
                          {today.chiefComplaint}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-blue-200/60 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        router.push(`/op/visits/${today.visitId}`);
                      }}
                      className="flex-1 py-1.5 px-3 bg-primary-600 hover:bg-primary-700 text-white rounded text-xs font-semibold text-center transition-colors shadow-xs"
                    >
                      Continue Visit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        router.push(`/cashier?patientId=${patient.patientId || patient.id}`);
                      }}
                      className="py-1.5 px-3 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 rounded text-xs font-semibold transition-colors"
                    >
                      Quick Bill
                    </button>
                  </div>
                </div>
              ) : activeAdmission ? (
                <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                      <Bed className="w-3.5 h-3.5 text-indigo-600" />
                      Active Inpatient (IP)
                    </span>
                    <span className="text-[11px] font-mono text-indigo-700 font-semibold">
                      {activeAdmission.admissionNumber}
                    </span>
                  </div>
                  <div className="text-xs text-slate-700 flex justify-between">
                    <span>Location:</span>
                    <span className="font-semibold">
                      {[activeAdmission.ward, activeAdmission.room, activeAdmission.bed].filter(Boolean).join(' • ')}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-600 flex items-center justify-between">
                  <span>No active visit or admission today.</span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      router.push(`/op/register?patientId=${patient.id}`);
                    }}
                    className="text-xs font-semibold text-primary-700 hover:text-primary-900 hover:underline"
                  >
                    Check-in now →
                  </button>
                </div>
              )}

              {/* Clinical Alerts Card */}
              {summary.alerts && (
                <PatientAlerts alerts={summary.alerts} variant="card" />
              )}

              {/* Pending Items & Outstanding Balance */}
              <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Pending Actions & Financials
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className={`p-2 rounded border ${
                    pending && pending.outstandingAmount > 0
                      ? 'bg-amber-50/70 border-amber-200 text-amber-900'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}>
                    <div className="text-[10px] uppercase font-semibold text-slate-500">Outstanding Due</div>
                    <div className="text-sm font-bold mt-0.5">
                      ₹{pending?.outstandingAmount.toLocaleString('en-IN') || '0'}
                    </div>
                  </div>

                  <div className="p-2 rounded border bg-slate-50 border-slate-200 text-slate-700">
                    <div className="text-[10px] uppercase font-semibold text-slate-500">Diagnostic Tests</div>
                    <div className="text-sm font-bold mt-0.5">
                      {pending?.testsPending || 0} Pending
                    </div>
                  </div>
                </div>

                {pending?.followUpDue && (
                  <div className="text-xs p-2 rounded bg-sky-50 border border-sky-200 text-sky-900 flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-sky-600 flex-shrink-0" />
                      <span>
                        Follow-up due: {new Date(pending.followUpDue.scheduledDate).toLocaleDateString()}
                      </span>
                    </div>
                    {pending.followUpDue.isOverdue && (
                      <span className="text-[10px] font-bold text-rose-700 bg-rose-100 px-1.5 py-0.2 rounded">
                        Overdue
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Last Recorded Vitals */}
              {vitals && (
                <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                      <HeartPulse className="w-3.5 h-3.5 text-rose-500" />
                      Last Recorded Vitals
                    </div>
                    <span className="text-[10px] text-slate-400">
                      {new Date(vitals.recordedAt).toLocaleDateString()}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="bg-slate-50 p-1.5 rounded border border-slate-200">
                      <div className="text-[10px] text-slate-500 font-semibold">BP</div>
                      <div className="font-bold text-slate-800">{vitals.bloodPressure || '—'}</div>
                    </div>
                    <div className="bg-slate-50 p-1.5 rounded border border-slate-200">
                      <div className="text-[10px] text-slate-500 font-semibold">Pulse</div>
                      <div className="font-bold text-slate-800">{vitals.pulseRate ? `${vitals.pulseRate} bpm` : '—'}</div>
                    </div>
                    <div className="bg-slate-50 p-1.5 rounded border border-slate-200">
                      <div className="text-[10px] text-slate-500 font-semibold">SpO2</div>
                      <div className="font-bold text-slate-800">{vitals.saturation ? `${vitals.saturation}%` : '—'}</div>
                    </div>
                  </div>
                </div>
              )}

              {/* Stepper overview */}
              {today && (
                <PatientJourneyStepper
                  currentStation={today.currentStation}
                  visitStatus={today.status}
                  visitId={today.visitId}
                  patientId={patient.id}
                  compact={true}
                />
              )}
            </>
          )}
        </div>

        {/* Sticky Action Footer */}
        {patient && (
          <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center gap-2">
            <button
              type="button"
              onClick={handleOpenWorkspace}
              className="flex-1 py-2 px-3 bg-primary-600 hover:bg-primary-700 text-white rounded text-xs font-bold shadow-xs transition-colors text-center flex items-center justify-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open Patient Workspace</span>
            </button>
            {summary && (
              <PatientQuickActions
                summary={summary}
                variant="dropdown"
                onOpenWorkspace={handleOpenWorkspace}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
