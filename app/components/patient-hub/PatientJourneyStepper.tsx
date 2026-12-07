'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { Check, Circle, ArrowRight } from 'lucide-react';
import { JOURNEY_STATIONS, normalizeStation, StationMeta } from '@/lib/constants/stations';

interface PatientJourneyStepperProps {
  currentStation?: string | null;
  visitStatus?: string | null;
  visitId?: string | null;
  patientId?: string | null;
  pathwayStage?: { current: number; total: number; name?: string } | null;
  compact?: boolean;
  onStationSelect?: (station: StationMeta) => void;
  className?: string;
}

const STEPPER_STATIONS: StationMeta[] = [
  JOURNEY_STATIONS.REGISTRATION,
  JOURNEY_STATIONS.REFRACTION,
  JOURNEY_STATIONS.CONSULTATION,
  JOURNEY_STATIONS.INVESTIGATION,
  JOURNEY_STATIONS.PROCEDURE,
  JOURNEY_STATIONS.BILLING,
  JOURNEY_STATIONS.COMPLETED,
];

export default function PatientJourneyStepper({
  currentStation,
  visitStatus,
  visitId,
  patientId,
  pathwayStage,
  compact = false,
  onStationSelect,
  className = ''
}: PatientJourneyStepperProps) {
  const router = useRouter();

  const isVisitCompleted = visitStatus === 'COMPLETED' || visitStatus === 'BILLED';
  const isVisitCancelled = visitStatus === 'CANCELLED' || visitStatus === 'NO_SHOW';

  if (!visitId && !visitStatus && !currentStation) {
    return null;
  }

  const normalizedCurrent = normalizeStation(currentStation);
  const currentOrder = isVisitCompleted ? 99 : normalizedCurrent.order;

  const handleStepClick = (station: StationMeta) => {
    if (onStationSelect) {
      onStationSelect(station);
      return;
    }

    const returnUrl = patientId ? encodeURIComponent(`/patients/${patientId}`) : '';

    // Default route navigation if station has a route
    if (station.route) {
      if (station.key === 'CONSULTATION' && visitId) {
        router.push(`/op/visits/${visitId}${returnUrl ? `?returnUrl=${returnUrl}` : ''}`);
      } else if (station.key === 'REGISTRATION' && patientId) {
        router.push(`/op/register?patientId=${patientId}${returnUrl ? `&returnUrl=${returnUrl}` : ''}`);
      } else if (station.key === 'BILLING') {
        router.push(patientId ? `/cashier?patientId=${patientId}&returnUrl=${returnUrl}` : '/cashier');
      } else if (station.key === 'INVESTIGATION') {
        router.push(patientId ? `/diagnostics?patientId=${patientId}&returnUrl=${returnUrl}` : '/diagnostics');
      } else {
        router.push(station.route);
      }
    }
  };

  if (compact) {
    return (
      <div className={`flex items-center gap-1.5 text-xs overflow-x-auto py-1 ${className}`}>
        {STEPPER_STATIONS.map((station, idx) => {
          const isCompleted = isVisitCompleted || currentOrder > station.order;
          const isCurrent = !isVisitCompleted && !isVisitCancelled && normalizedCurrent.key === station.key;
          const isUpcoming = !isCompleted && !isCurrent;

          return (
            <React.Fragment key={station.key}>
              {idx > 0 && (
                <div
                  className={`h-0.5 w-3 sm:w-5 flex-shrink-0 transition-colors ${
                    isCompleted ? 'bg-primary-500' : 'bg-slate-200'
                  }`}
                />
              )}
              <button
                type="button"
                onClick={() => handleStepClick(station)}
                title={`${station.label} - ${station.description}`}
                className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium transition-colors flex-shrink-0 ${
                  isCurrent
                    ? 'bg-primary-100 text-primary-800 font-bold ring-1 ring-primary-500 ring-offset-1'
                    : isCompleted
                    ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                {isCompleted ? (
                  <Check className="w-3 h-3 text-emerald-600 stroke-[3]" />
                ) : isCurrent ? (
                  <span className="w-2 h-2 rounded-full bg-primary-600 animate-pulse" />
                ) : (
                  <Circle className="w-2 h-2 text-slate-300" />
                )}
                <span>{station.shortLabel}</span>
              </button>
            </React.Fragment>
          );
        })}
      </div>
    );
  }

  return (
    <div className={`bg-white border border-slate-200 rounded-lg p-3 ${className}`}>
      {/* Top row: Header & Pathway stage indicator */}
      <div className="flex items-center justify-between gap-3 mb-2.5">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Today&apos;s OP Journey
          </span>
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded uppercase ${
              isVisitCompleted
                ? 'bg-emerald-100 text-emerald-800'
                : isVisitCancelled
                ? 'bg-rose-100 text-rose-800'
                : 'bg-blue-100 text-blue-800'
            }`}
          >
            {visitStatus || (isVisitCompleted ? 'COMPLETED' : 'IN PROGRESS')}
          </span>
        </div>

        {/* Pathway stage indicator if available */}
        {pathwayStage && (
          <div className="flex items-center gap-1.5 text-xs text-slate-600 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded">
            <span className="font-semibold text-primary-700">
              Care Pathway: Stage {pathwayStage.current} of {pathwayStage.total}
            </span>
            {pathwayStage.name && <span className="text-slate-400">({pathwayStage.name})</span>}
          </div>
        )}
      </div>

      {/* Stepper track */}
      <div className="relative flex items-center justify-between w-full overflow-x-auto py-1 px-1">
        {/* Background track line */}
        <div className="absolute top-1/2 left-4 right-4 h-0.5 bg-slate-200 -translate-y-1/2 -z-0" />

        {STEPPER_STATIONS.map((station, idx) => {
          const isCompleted = isVisitCompleted || currentOrder > station.order;
          const isCurrent = !isVisitCompleted && !isVisitCancelled && normalizedCurrent.key === station.key;
          const isUpcoming = !isCompleted && !isCurrent;

          return (
            <div key={station.key} className="flex flex-col items-center relative z-10 group">
              <button
                type="button"
                onClick={() => handleStepClick(station)}
                className={`w-7 h-7 rounded-full flex items-center justify-center transition-all ${
                  isCurrent
                    ? 'bg-primary-600 text-white shadow-md ring-4 ring-primary-100 scale-105'
                    : isCompleted
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-white border-2 border-slate-300 text-slate-400 hover:border-slate-400'
                }`}
                title={`${station.label} - Click to navigate`}
              >
                {isCompleted ? (
                  <Check className="w-4 h-4 stroke-[2.5]" />
                ) : isCurrent ? (
                  <span className="w-2.5 h-2.5 rounded-full bg-white animate-pulse" />
                ) : (
                  <span className="text-[10px] font-bold text-slate-400">{idx + 1}</span>
                )}
              </button>

              <span
                className={`text-[11px] mt-1 font-medium text-center truncate max-w-[80px] transition-colors ${
                  isCurrent
                    ? 'text-primary-700 font-bold'
                    : isCompleted
                    ? 'text-slate-700 font-semibold'
                    : 'text-slate-400'
                }`}
              >
                {station.shortLabel}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
