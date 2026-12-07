/**
 * Centralized Patient Journey Station Definitions
 * Phase UI-A Foundation
 */

export interface StationMeta {
  id: string;
  key: string;
  label: string;
  shortLabel: string;
  order: number;
  description: string;
  route?: string;
  badgeColor: {
    bg: string;
    text: string;
    border: string;
  };
}

export const JOURNEY_STATIONS: Record<string, StationMeta> = {
  REGISTRATION: {
    id: 'REGISTRATION',
    key: 'REGISTRATION',
    label: 'Registration & Triage',
    shortLabel: 'Registration',
    order: 1,
    description: 'Patient check-in, token allocation and vitals intake',
    route: '/op/register',
    badgeColor: {
      bg: 'bg-slate-100',
      text: 'text-slate-800',
      border: 'border-slate-300'
    }
  },
  REFRACTION: {
    id: 'REFRACTION',
    key: 'REFRACTION',
    label: 'Refraction & Vision',
    shortLabel: 'Refraction',
    order: 2,
    description: 'Optometric refraction, visual acuity and preliminary check',
    route: '/op/visits',
    badgeColor: {
      bg: 'bg-sky-50',
      text: 'text-sky-800',
      border: 'border-sky-300'
    }
  },
  CONSULTATION: {
    id: 'CONSULTATION',
    key: 'CONSULTATION',
    label: 'Doctor Consultation',
    shortLabel: 'Doctor',
    order: 3,
    description: 'Clinical evaluation, diagnosis and clinical orders',
    route: '/op/visits',
    badgeColor: {
      bg: 'bg-blue-50',
      text: 'text-blue-800',
      border: 'border-blue-300'
    }
  },
  INVESTIGATION: {
    id: 'INVESTIGATION',
    key: 'INVESTIGATION',
    label: 'Diagnostics & Labs',
    shortLabel: 'Diagnostics',
    order: 4,
    description: 'Pathology, imaging scans and diagnostic test orders',
    route: '/diagnostics',
    badgeColor: {
      bg: 'bg-purple-50',
      text: 'text-purple-800',
      border: 'border-purple-300'
    }
  },
  PROCEDURE: {
    id: 'PROCEDURE',
    key: 'PROCEDURE',
    label: 'Procedure / Day Care',
    shortLabel: 'Procedure',
    order: 5,
    description: 'Clinical procedures, minor OT interventions and wound care',
    route: '/ip/dashboard',
    badgeColor: {
      bg: 'bg-indigo-50',
      text: 'text-indigo-800',
      border: 'border-indigo-300'
    }
  },
  BILLING: {
    id: 'BILLING',
    key: 'BILLING',
    label: 'Cashier & Billing',
    shortLabel: 'Billing',
    order: 6,
    description: 'Invoice settlement, cashier receipts and billing clearance',
    route: '/cashier',
    badgeColor: {
      bg: 'bg-amber-50',
      text: 'text-amber-800',
      border: 'border-amber-300'
    }
  },
  PHARMACY: {
    id: 'PHARMACY',
    key: 'PHARMACY',
    label: 'Pharmacy Dispensation',
    shortLabel: 'Pharmacy',
    order: 7,
    description: 'Prescription dispensing and medication counseling',
    route: '/inventory/stock',
    badgeColor: {
      bg: 'bg-teal-50',
      text: 'text-teal-800',
      border: 'border-teal-300'
    }
  },
  COMPLETED: {
    id: 'COMPLETED',
    key: 'COMPLETED',
    label: 'Visit Completed',
    shortLabel: 'Completed',
    order: 8,
    description: 'Patient discharge and follow-up scheduling complete',
    badgeColor: {
      bg: 'bg-emerald-50',
      text: 'text-emerald-800',
      border: 'border-emerald-300'
    }
  }
};

/**
 * Normalizes free-form station strings to a canonical StationMeta
 * Never crashes on stray values (e.g. 'DOCTOR', 'LAB', 'CHECKIN')
 */
export function normalizeStation(rawStation?: string | null): StationMeta {
  if (!rawStation || typeof rawStation !== 'string') {
    return JOURNEY_STATIONS.REGISTRATION;
  }

  const s = rawStation.toUpperCase().trim();

  if (JOURNEY_STATIONS[s]) {
    return JOURNEY_STATIONS[s];
  }

  // Legacy & synonym mappings
  if (s.includes('DOCTOR') || s.includes('CONSULT')) {
    return JOURNEY_STATIONS.CONSULTATION;
  }
  if (s.includes('LAB') || s.includes('SCAN') || s.includes('XRAY') || s.includes('TEST')) {
    return JOURNEY_STATIONS.INVESTIGATION;
  }
  if (s.includes('PAY') || s.includes('BILL') || s.includes('CASH')) {
    return JOURNEY_STATIONS.BILLING;
  }
  if (s.includes('VISION') || s.includes('REFRACT') || s.includes('OPTIC')) {
    return JOURNEY_STATIONS.REFRACTION;
  }
  if (s.includes('PHARM') || s.includes('MEDICINE') || s.includes('DRUG')) {
    return JOURNEY_STATIONS.PHARMACY;
  }
  if (s.includes('PROCEDUR') || s.includes('SURG') || s.includes('OT')) {
    return JOURNEY_STATIONS.PROCEDURE;
  }
  if (s.includes('DONE') || s.includes('FINISH') || s.includes('COMPLETE')) {
    return JOURNEY_STATIONS.COMPLETED;
  }
  if (s.includes('REG') || s.includes('CHECK') || s.includes('INTAKE')) {
    return JOURNEY_STATIONS.REGISTRATION;
  }

  // Fallback neutral station
  return {
    id: s,
    key: s,
    label: rawStation,
    shortLabel: rawStation.substring(0, 12),
    order: 99,
    description: 'Station status in hospital flow',
    badgeColor: {
      bg: 'bg-slate-100',
      text: 'text-slate-700',
      border: 'border-slate-300'
    }
  };
}

export function getAllJourneyStations(): StationMeta[] {
  return Object.values(JOURNEY_STATIONS).sort((a, b) => a.order - b.order);
}
