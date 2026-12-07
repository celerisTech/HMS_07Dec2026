'use client';

import React from 'react';
import { AlertTriangle, ShieldCheck, Pill, HeartPulse } from 'lucide-react';
import { PatientAlertsData } from '@/lib/services/patient-hub.service';

interface PatientAlertsProps {
  alerts: PatientAlertsData;
  variant?: 'compact' | 'full' | 'card';
  className?: string;
  onEdit?: () => void;
}

export default function PatientAlerts({
  alerts,
  variant = 'card',
  className = '',
  onEdit
}: PatientAlertsProps) {
  const { hasKnownAllergies, allergies, conditions, regularMedications } = alerts;

  if (variant === 'compact') {
    return (
      <div className={`flex flex-wrap items-center gap-1.5 ${className}`}>
        {/* Allergy Chip */}
        {hasKnownAllergies ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <AlertTriangle className="w-3 h-3 text-rose-600 flex-shrink-0" />
            <span>
              Allergy: {allergies.map(a => a.allergenName).filter(Boolean).join(', ')}
            </span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
            <ShieldCheck className="w-3 h-3 text-slate-400 flex-shrink-0" />
            <span>No known allergies</span>
          </span>
        )}

        {/* Chronic Conditions */}
        {conditions && conditions.length > 0 && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200">
            <HeartPulse className="w-3 h-3 text-amber-600 flex-shrink-0" />
            <span>{conditions.slice(0, 2).join(', ')}{conditions.length > 2 ? ` +${conditions.length - 2}` : ''}</span>
          </span>
        )}

        {/* Regular Meds */}
        {regularMedications && regularMedications.length > 0 && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-blue-50 text-blue-800 border border-blue-200">
            <Pill className="w-3 h-3 text-blue-600 flex-shrink-0" />
            <span>{regularMedications.length} Regular Med{regularMedications.length > 1 ? 's' : ''}</span>
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={`bg-white border border-slate-200 rounded-lg p-3.5 space-y-3 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
          Clinical Alerts & Pre-conditions
        </h3>
        {onEdit && (
          <button
            onClick={onEdit}
            className="text-xs text-primary-600 hover:text-primary-800 font-medium hover:underline"
          >
            Edit
          </button>
        )}
      </div>

      {/* Allergies Section */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
          Allergies
        </div>
        {hasKnownAllergies && allergies.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {allergies.map((allergy) => (
              <div
                key={allergy.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-medium bg-rose-50 text-rose-800 border-rose-300 shadow-sm"
              >
                <AlertTriangle className="w-3 h-3 text-rose-600 flex-shrink-0" />
                <span className="font-semibold">{allergy.allergenName}</span>
                {allergy.severity && (
                  <span className="text-[10px] px-1 py-0.2 bg-rose-200/70 text-rose-900 rounded font-bold uppercase">
                    {allergy.severity}
                  </span>
                )}
                {allergy.reaction && (
                  <span className="text-[11px] text-rose-600 font-normal">
                    ({allergy.reaction})
                  </span>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-medium bg-slate-50 text-slate-600 border-slate-200">
            <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
            <span>No known allergies recorded (NKDA)</span>
          </div>
        )}
      </div>

      {/* Chronic Conditions Section */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
          Chronic Conditions / Medical History
        </div>
        {conditions && conditions.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {conditions.map((condition, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-medium bg-amber-50 text-amber-900 border border-amber-200"
              >
                <HeartPulse className="w-3 h-3 text-amber-600" />
                {condition}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500 italic">No pre-existing diseases or chronic conditions recorded.</p>
        )}
      </div>

      {/* Regular Medications */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
          Regular Medications
        </div>
        {regularMedications && regularMedications.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {regularMedications.map((med) => (
              <div
                key={med.id}
                className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded bg-slate-50 border border-slate-200"
              >
                <div className="flex items-center gap-1.5 truncate">
                  <Pill className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                  <span className="font-semibold text-slate-800 truncate">{med.medicationName}</span>
                </div>
                {(med.dosage || med.frequency) && (
                  <span className="text-[11px] text-slate-500 font-mono flex-shrink-0 ml-2">
                    {[med.dosage, med.frequency].filter(Boolean).join(' • ')}
                  </span>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500 italic">No regular daily medications listed.</p>
        )}
      </div>
    </div>
  );
}
