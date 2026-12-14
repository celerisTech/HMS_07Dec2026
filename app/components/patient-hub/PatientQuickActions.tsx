'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  ChevronDown,
  UserCheck,
  Stethoscope,
  Activity,
  CreditCard,
  FlaskConical,
  Pill,
  Bed,
  CalendarClock,
  Printer,
  Edit,
  ExternalLink,
  Plus
} from 'lucide-react';
import { PatientSummary } from '@/lib/services/patient-hub.service';
import { authService } from '@/lib/services/auth.service';

interface PatientQuickActionsProps {
  summary: PatientSummary;
  variant?: 'dropdown' | 'buttons' | 'toolbar';
  className?: string;
  onOpenWorkspace?: () => void;
  onActionTriggered?: (actionKey: string) => void;
}

export default function PatientQuickActions({
  summary,
  variant = 'dropdown',
  className = '',
  onOpenWorkspace,
  onActionTriggered
}: PatientQuickActionsProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentUser = authService.getCurrentUser();
  const role = currentUser?.role?.toUpperCase();
  const priv = currentUser?.privilege?.toUpperCase();
  const isAdmin = role === 'ADMIN' || priv === 'ADMIN';
  const isDoctor = role === 'DOCTOR' || priv === 'DOCTOR' || priv === 'CONSULTANT';
  const isNurse = role === 'NURSE' || priv === 'NURSE';

  const patientId = summary.patient.id;
  const patientCode = summary.patient.patientId;
  const returnUrl = encodeURIComponent(`/patients/${patientId}`);
  const hasActiveVisit = !!summary.today && summary.today.status !== 'COMPLETED' && summary.today.status !== 'CANCELLED';
  const activeVisitId = summary.today?.visitId;
  const hasActiveAdmission = !!summary.activeAdmission;
  const hasOutstanding = summary.pending.outstandingAmount > 0;

  // Close dropdown on click outside or ESC
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setIsOpen(false);
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleAction = (key: string, callback: () => void) => {
    setIsOpen(false);
    if (onActionTriggered) onActionTriggered(key);
    callback();
  };

  const actionList = [
    // 1. Visit Continuation or New Registration
    hasActiveVisit ? {
      key: 'continue_visit',
      label: 'Continue Visit (In Progress)',
      icon: Stethoscope,
      highlight: true,
      onClick: () => router.push(`/op/visits/${activeVisitId}?returnUrl=${returnUrl}`)
    } : {
      key: 'new_visit',
      label: 'Check-in / New OP Visit',
      icon: UserCheck,
      highlight: true,
      onClick: () => router.push(`/op/register?patientId=${patientId}&returnUrl=${returnUrl}`)
    },

    // 2. Quick Bill
    (hasActiveVisit || hasOutstanding) ? {
      key: 'quick_bill',
      label: hasOutstanding ? `Clear Due (₹${summary.pending.outstandingAmount.toLocaleString('en-IN')})` : 'Quick Bill',
      icon: CreditCard,
      badge: hasOutstanding ? `₹${summary.pending.outstandingAmount.toLocaleString('en-IN')}` : undefined,
      onClick: () => router.push(`/cashier?patientId=${patientCode || patientId}&returnUrl=${returnUrl}`)
    } : null,

    // 3. Clinical Orders (Doctor/Admin or active visit)
    (hasActiveVisit && (isDoctor || isAdmin)) ? {
      key: 'prescribe',
      label: 'Prescribe Medications',
      icon: Pill,
      onClick: () => router.push(`/op/visits/${activeVisitId}?returnUrl=${returnUrl}`)
    } : null,

    // 4. Diagnostic Orders
    (hasActiveVisit || hasActiveAdmission) ? {
      key: 'order_test',
      label: 'Order Diagnostic Tests',
      icon: FlaskConical,
      onClick: () => {
        if (hasActiveVisit && activeVisitId) {
          router.push(`/op/visits/${activeVisitId}?returnUrl=${returnUrl}`);
        } else if (hasActiveAdmission && summary.activeAdmission?.admissionId) {
          router.push(`/ip/admissions/${summary.activeAdmission.admissionId}?returnUrl=${returnUrl}`);
        } else {
          router.push(`/op/register?patientId=${patientId}&returnUrl=${returnUrl}`);
        }
      }
    } : null,

    // 5. IP Admission
    !hasActiveAdmission ? {
      key: 'admit_patient',
      label: 'Admit to Inpatient (IP)',
      icon: Bed,
      onClick: () => router.push(`/ip/admissions/new?patientId=${patientId}&returnUrl=${returnUrl}`)
    } : {
      key: 'view_admission',
      label: `Active IP: ${summary.activeAdmission?.ward || 'Admitted'}`,
      icon: Bed,
      onClick: () => router.push(`/ip/admissions/${summary.activeAdmission?.admissionId}?returnUrl=${returnUrl}`)
    },

    // 6. Follow-up
    {
      key: 'schedule_followup',
      label: 'Schedule Follow-up',
      icon: CalendarClock,
      onClick: () => router.push(`/followup?patientId=${patientId}&returnUrl=${returnUrl}`)
    },

    // 7. Edit Patient Details
    {
      key: 'edit_patient',
      label: 'Edit Patient Details',
      icon: Edit,
      onClick: () => router.push(`/patients/new?edit=${patientId}&returnUrl=${returnUrl}`)
    },

    // 8. Print Summary / Record
    {
      key: 'print_summary',
      label: 'Print Patient Card / Summary',
      icon: Printer,
      onClick: () => window.print()
    }
  ].filter(Boolean) as Array<{
    key: string;
    label: string;
    icon: any;
    highlight?: boolean;
    badge?: string;
    onClick: () => void;
  }>;

  if (variant === 'buttons') {
    return (
      <div className={`flex flex-wrap items-center gap-2 ${className}`}>
        {actionList.slice(0, 4).map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.key}
              type="button"
              onClick={() => handleAction(action.key, action.onClick)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold shadow-xs transition-all ${
                action.highlight
                  ? 'bg-primary-600 text-white hover:bg-primary-700'
                  : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{action.label}</span>
              {action.badge && (
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 font-bold">
                  {action.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className={`relative inline-block text-left ${className}`} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white rounded text-xs font-semibold shadow-xs transition-colors"
      >
        <span>Quick actions</span>
        <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-1 w-56 rounded-md shadow-lg bg-white ring-1 ring-black/10 divide-y divide-slate-100 focus:outline-none z-50 animate-in fade-in zoom-in-95 duration-100">
          <div className="p-1">
            {actionList.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.key}
                  type="button"
                  onClick={() => handleAction(action.key, action.onClick)}
                  className={`group flex items-center justify-between w-full px-2.5 py-2 text-xs font-medium rounded transition-colors text-left ${
                    action.highlight
                      ? 'bg-primary-50 text-primary-900 hover:bg-primary-100 font-semibold'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <Icon className={`w-4 h-4 flex-shrink-0 ${action.highlight ? 'text-primary-700' : 'text-slate-500'}`} />
                    <span className="truncate">{action.label}</span>
                  </div>
                  {action.badge && (
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 font-bold ml-1 flex-shrink-0">
                      {action.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {onOpenWorkspace && (
            <div className="p-1 bg-slate-50">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onOpenWorkspace();
                }}
                className="flex items-center gap-2 w-full px-2.5 py-1.5 text-xs font-semibold text-primary-700 hover:text-primary-900 hover:bg-primary-50 rounded"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Patient Workspace</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
