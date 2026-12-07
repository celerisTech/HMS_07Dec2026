'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  UserCheck,
  Stethoscope,
  Activity,
  CheckCircle2,
  ChevronRight,
  Clock,
  FlaskConical,
  Eye,
  CreditCard,
  Wallet,
  ArrowRight,
  ShieldCheck,
  ChevronDown
} from 'lucide-react';
import { toast } from 'sonner';

interface PatientStationNavigatorProps {
  visitId: string;
  currentStation: string;
  visitType?: string;
  visitStatus?: string;
  diagnosticOrders?: any[];
  investigationDepts?: any[];
  onStationUpdate: (newStation: string) => void;
  onInvestigationDeptsUpdate?: (depts: any) => void;
}

export default function PatientStationNavigator({
  visitId,
  currentStation: initialStation,
  visitType,
  visitStatus,
  diagnosticOrders = [],
  investigationDepts = [],
  onStationUpdate,
  onInvestigationDeptsUpdate,
}: PatientStationNavigatorProps) {
  const [currentStation, setCurrentStation] = useState(initialStation || 'REGISTRATION');
  const [updating, setUpdating] = useState<string | null>(null);

  useEffect(() => {
    if (initialStation) setCurrentStation(initialStation);
  }, [initialStation]);

  const handleStationChange = async (stationId: string) => {
    if (stationId === currentStation) return;
    setUpdating(stationId);
    try {
      const res = await fetch(`/api/op/visits/${visitId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentStation: stationId })
      });
      if (res.ok) {
        setCurrentStation(stationId);
        onStationUpdate(stationId);
        toast.success(`Moved to ${stationId.toLowerCase()}`);
      }
    } catch (error) {
      toast.error('Network error');
    } finally {
      setUpdating(null);
    }
  };

  const allDiagnosticItems = useMemo(() =>
    (diagnosticOrders || []).flatMap((order: any) => order.items || []),
    [diagnosticOrders]);

  const allDiagnosticsPaid = useMemo(() =>
    allDiagnosticItems.length > 0 && allDiagnosticItems.every((item: any) => item.status !== 'PENDING_PAYMENT'),
    [allDiagnosticItems]);

  const steps = useMemo(() => {
    const isCompleted = visitStatus === 'COMPLETED';
    const journeySteps: Array<{
      id: string;
      label: string;
      icon: any;
      status: string;
      subItems?: Array<{ label: string; status: string }>;
    }> = [
      { id: 'BILLING', label: 'Payment', icon: Wallet, status: isCompleted ? 'COMPLETED' : (currentStation === 'BILLING' ? 'ACTIVE' : 'COMPLETED') },
      { id: 'REGISTRATION', label: 'Check-in', icon: UserCheck, status: isCompleted ? 'COMPLETED' : (currentStation === 'REGISTRATION' ? 'ACTIVE' : (currentStation === 'BILLING' ? 'PENDING' : 'COMPLETED')) },
      { id: 'CONSULTATION', label: 'Doctor', icon: Stethoscope, status: isCompleted ? 'COMPLETED' : (currentStation === 'CONSULTATION' ? 'ACTIVE' : (['BILLING', 'REGISTRATION'].includes(currentStation) ? 'PENDING' : 'COMPLETED')) }
    ];

    if (allDiagnosticItems.length > 0 || currentStation === 'INVESTIGATION') {
      journeySteps.push({
        id: 'BILLING_DIAG',
        label: 'Lab Fees',
        icon: CreditCard,
        status: isCompleted ? 'COMPLETED' : (allDiagnosticsPaid ? 'COMPLETED' : (currentStation === 'BILLING' && !allDiagnosticsPaid ? 'ACTIVE' : 'PENDING'))
      });
      const testsDone = allDiagnosticItems.length > 0 && allDiagnosticItems.every((item: any) => item.status === 'COMPLETED');
      journeySteps.push({
        id: 'INVESTIGATION',
        label: 'Laboratory',
        icon: FlaskConical,
        status: isCompleted ? 'COMPLETED' : (testsDone ? 'COMPLETED' : (currentStation === 'INVESTIGATION' ? 'ACTIVE' : 'PENDING')),
        subItems: allDiagnosticItems.map((item: any) => ({ label: item.scanType, status: item.status }))
      });
    }

    journeySteps.push({ id: 'COMPLETED', label: 'Finished', icon: ShieldCheck, status: isCompleted ? 'COMPLETED' : 'PENDING' });
    return journeySteps;
  }, [currentStation, visitStatus, allDiagnosticItems, allDiagnosticsPaid]);

  const activeStepIdx = steps.findIndex(s => s.status === 'ACTIVE');
  const activeStep = steps[activeStepIdx] || (visitStatus === 'COMPLETED' ? steps[steps.length - 1] : steps[0]);

  return (
    <div className="bg-slate-200/90 rounded-none shadow-sm overflow-hidden">
      {/* Header & Stepper Row */}
      <div className="p-4 bg-slate-200/90">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-blue-100 text-blue-700 rounded-none">
              <Activity size={16} />
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">OP Clinical Workflow Journey</h3>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-2.5 py-1 bg-white/90 rounded-none text-[10px] font-bold text-slate-700 shadow-2xs">
              <div className={`w-1.5 h-1.5 rounded-none ${visitStatus === 'COMPLETED' ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'}`} />
              <span>{visitStatus || 'IN PROGRESS'}</span>
            </div>
          </div>
        </div>

        {/* Stepper Progress Bar */}
        <div className="relative flex justify-between items-center px-4 py-2">
          <div className="absolute top-1/2 left-8 right-8 h-1 bg-slate-300/80 -translate-y-1/2 -z-0" />
          <div
            className="absolute top-1/2 left-8 h-1 bg-blue-600 -translate-y-1/2 transition-all duration-500 -z-0"
            style={{ width: `${(steps.filter(s => s.status === 'COMPLETED').length / Math.max(1, steps.length - 1)) * 100}%` }}
          />

          {steps.map((step, idx) => {
            const isCompleted = step.status === 'COMPLETED';
            const isActive = step.status === 'ACTIVE';
            return (
              <div key={idx} className="flex flex-col items-center gap-1.5 relative z-10">
                <div className={`w-7 h-7 rounded-none border-2 flex items-center justify-center transition-all ${
                  isCompleted 
                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm' 
                    : isActive 
                    ? 'bg-blue-600 border-blue-600 text-white shadow-md' 
                    : 'bg-white border-slate-300 text-slate-400'
                }`}>
                  {isCompleted ? <CheckCircle2 size={14} /> : <step.icon size={13} />}
                </div>
                <span className={`text-[10px] font-bold uppercase tracking-wider ${
                  isActive ? 'text-blue-700' : isCompleted ? 'text-emerald-700' : 'text-slate-500'
                }`}>
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Current Station Status & Quick Overrides Bar */}
      <div className="px-4 py-2.5 bg-slate-300/40 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">Current Station:</span>
          <span className="px-2 py-0.5 bg-blue-100 text-blue-900 rounded-none text-xs font-bold font-mono">
            {activeStep.label} ({currentStation})
          </span>
        </div>

        {/* Sub-items (Investigations in progress) */}
        {(activeStep as any).subItems && (activeStep as any).subItems.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap">
            {(activeStep as any).subItems.map((sub: any, i: number) => (
              <span key={i} className="inline-flex items-center gap-1 px-2 py-0.5 bg-white rounded-none text-[11px] font-medium text-slate-800 shadow-2xs">
                <span>{sub.label}:</span>
                <span className={`font-bold ${sub.status === 'COMPLETED' ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {sub.status}
                </span>
              </span>
            ))}
          </div>
        )}

        {/* Station Override Pills */}
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-bold text-slate-600 uppercase flex items-center gap-1">
            <ShieldCheck size={12} />
            Route:
          </span>
          {['REGISTRATION', 'CONSULTATION', 'INVESTIGATION', 'BILLING'].map(s => (
            <button
              key={s}
              onClick={() => handleStationChange(s)}
              disabled={currentStation === s || updating === s}
              className={`px-2 py-0.5 rounded-none text-[10px] font-bold uppercase transition-all cursor-pointer ${
                currentStation === s 
                  ? 'bg-blue-600 text-white shadow-2xs' 
                  : 'bg-white hover:bg-slate-100 text-slate-700'
              }`}
            >
              {s.slice(0, 4)}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
