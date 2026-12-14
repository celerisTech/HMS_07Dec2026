'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import {
  AlertTriangle,
  ShieldCheck,
  CreditCard,
  Calendar,
  ExternalLink,
  Phone,
  Eye,
  EyeOff,
  User,
  HeartPulse,
  Activity
} from 'lucide-react';
import { usePatientSummary } from './hooks/usePatientSummary';
import PatientQuickActions from './PatientQuickActions';
import PatientQuickView from './PatientQuickView';

interface PatientContextBarProps {
  patientId: string;
  variant?: 'full' | 'compact';
  showActions?: boolean;
  showWorkspaceButton?: boolean;
  disablePatientClick?: boolean;
  showDueAmount?: boolean;
  className?: string;
  onOpenWorkspace?: () => void;
  onOpenQuickView?: () => void;
}

export default function PatientContextBar({
  patientId,
  variant = 'full',
  showActions = true,
  showWorkspaceButton = true,
  disablePatientClick = false,
  showDueAmount = true,
  className = '',
  onOpenWorkspace,
  onOpenQuickView
}: PatientContextBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  const {
    summary,
    loading,
    error,
    isPhoneMasked,
    togglePhoneMask,
    displayedPhone
  } = usePatientSummary(patientId);

  // Collapse height slightly on scroll if in full mode
  useEffect(() => {
    function handleScroll() {
      if (window.scrollY > 40) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    }
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handlePatientNameClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (onOpenQuickView) {
      onOpenQuickView();
    } else {
      setQuickViewOpen(true);
    }
  };

  const handleOpenWorkspace = () => {
    if (onOpenWorkspace) {
      onOpenWorkspace();
    } else {
      const returnParam = pathname && !pathname.startsWith(`/patients/${patientId}`) 
        ? `?returnUrl=${encodeURIComponent(pathname)}` 
        : '';
      router.push(`/patients/${patientId}${returnParam}`);
    }
  };

  if (!summary && loading) {
    return (
      <div className={`w-full bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex items-center justify-between text-xs text-slate-500 animate-pulse ${className}`}>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-slate-200" />
          <div className="space-y-1.5">
            <div className="h-3.5 w-40 bg-slate-200 rounded" />
            <div className="h-2.5 w-60 bg-slate-200 rounded" />
          </div>
        </div>
        <div className="h-6 w-24 bg-slate-200 rounded" />
      </div>
    );
  }

  if (!summary) return null;

  const { patient, alerts, today, pending } = summary;
  const isCompact = variant === 'compact' || isScrolled;

  const initials = patient?.name
    ? patient.name
        .split(' ')
        .map(n => n.charAt(0))
        .filter(Boolean)
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'PT';

  const ageGenderStr = [
    patient.age ? `${patient.age} Y` : null,
    patient.gender ? patient.gender.charAt(0).toUpperCase() : null
  ].filter(Boolean).join(' / ');

  const allergyNames = alerts.allergies.map(a => a.allergenName).filter(Boolean).join(', ');

  return (
    <>
      <aside
        aria-label="Patient Context Bar"
        className={`w-full bg-white border-b border-slate-200 sticky top-0 z-30 transition-all duration-200 shadow-2xs ${
          isCompact ? 'py-1.5 px-4 text-xs' : 'py-2 px-4 text-xs'
        } ${className}`}
      >
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          {/* Left Column / Details */}
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {/* Initials Avatar */}
            <div
              onClick={disablePatientClick ? undefined : handlePatientNameClick}
              className={`rounded bg-primary-700 text-white font-bold flex items-center justify-center flex-shrink-0 transition-colors ${
                disablePatientClick ? '' : 'cursor-pointer hover:bg-primary-800'
              } ${
                isCompact ? 'w-7 h-7 text-[11px]' : 'w-8 h-8 text-xs'
              }`}
              title={disablePatientClick ? undefined : 'Click to peek patient quick view'}
            >
              {initials}
            </div>

            {/* Patient Info Lines */}
            <div className="min-w-0 flex-1">
              {/* Line 1: Name, demographics, ID, phone */}
              <div className="flex items-center gap-2 flex-wrap">
                {disablePatientClick ? (
                  <span className="font-bold text-slate-900 text-xs sm:text-sm flex items-center gap-1 truncate text-left">
                    <span className="truncate">{patient.name}</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handlePatientNameClick}
                    className="font-bold text-slate-900 hover:text-primary-700 text-xs sm:text-sm hover:underline flex items-center gap-1 truncate text-left"
                    title="Click to peek patient quick view"
                  >
                    <span className="truncate">{patient.name}</span>
                  </button>
                )}

                {ageGenderStr && (
                  <span className="text-slate-500 font-medium hidden sm:inline">
                    · {ageGenderStr}
                  </span>
                )}

                <span className="text-slate-400 font-mono text-[11px]">
                  · ID: <span className="text-slate-700 font-semibold">{patient.patientId}</span>
                </span>

                {displayedPhone && (
                  <span className="inline-flex items-center gap-1 font-mono text-slate-600 text-[11px] hidden md:inline-flex">
                    · <Phone className="w-3 h-3 text-slate-400" />
                    <span>{displayedPhone}</span>
                    <button
                      type="button"
                      onClick={togglePhoneMask}
                      className="text-slate-400 hover:text-slate-600 transition-colors"
                      title={isPhoneMasked ? 'Reveal full phone number' : 'Mask phone number'}
                    >
                      {isPhoneMasked ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    </button>
                  </span>
                )}

                {patient.bloodGroup && (
                  <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-rose-50 text-rose-700 border border-rose-200">
                    {patient.bloodGroup}
                  </span>
                )}
              </div>

              {/* Line 2: Chips (Allergy, Today Station, Outstanding, Follow-up) */}
              <div className="flex items-center gap-2 flex-wrap mt-0.5 text-[11px]">
                {/* Allergy Chip */}
                {alerts.hasKnownAllergies ? (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                    <AlertTriangle className="w-3 h-3 text-rose-600" />
                    <span>Allergy: {allergyNames || 'Known allergies'}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded font-medium bg-slate-100 text-slate-500 border border-slate-200">
                    <ShieldCheck className="w-3 h-3 text-slate-400" />
                    <span>No known allergies</span>
                  </span>
                )}

                {/* Today Station Chip */}
                {today && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded font-semibold bg-blue-50 text-blue-800 border border-blue-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" />
                    <span>
                      Today: {today.stationMeta.shortLabel}
                      {today.tokenNumber ? ` (Token ${today.tokenNumber})` : ''}
                    </span>
                  </span>
                )}

                {/* Outstanding Chip */}
                {showDueAmount && pending && pending.outstandingAmount > 0 && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded font-bold bg-amber-50 text-amber-800 border border-amber-300">
                    <CreditCard className="w-3 h-3 text-amber-600" />
                    <span>₹{pending.outstandingAmount.toLocaleString('en-IN')} due</span>
                  </span>
                )}

                {/* Follow-up Chip */}
                {pending?.followUpDue && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded font-medium bg-sky-50 text-sky-800 border border-sky-200 hidden lg:inline-flex">
                    <Calendar className="w-3 h-3 text-sky-600" />
                    <span>Follow-up {new Date(pending.followUpDue.scheduledDate).toLocaleDateString()}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right Column / Actions */}
          {showActions && (
            <div className="flex items-center gap-2 flex-shrink-0 self-end sm:self-center">
              {showWorkspaceButton && (
                <button
                  type="button"
                  onClick={handleOpenWorkspace}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded text-xs font-semibold shadow-2xs transition-colors"
                  title="Open full Patient Workspace"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
                  <span className="hidden sm:inline">Open workspace</span>
                  <span className="sm:hidden">Workspace</span>
                </button>
              )}

              <PatientQuickActions
                summary={summary}
                variant="dropdown"
                onOpenWorkspace={handleOpenWorkspace}
              />
            </div>
          )}
        </div>
      </aside>

      {/* Embedded Quick View Drawer */}
      <PatientQuickView
        patientId={patientId}
        isOpen={quickViewOpen}
        onClose={() => setQuickViewOpen(false)}
        onOpenWorkspace={handleOpenWorkspace}
      />
    </>
  );
}
