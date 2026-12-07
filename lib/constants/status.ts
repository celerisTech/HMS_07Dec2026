/**
 * Centralized Visit / Patient Status and Row-Tint Definitions
 * Phase UI-A Foundation (Section 8 of Spec)
 */

export interface StatusMeta {
  key: string;
  label: string;
  chipColor: {
    bg: string;
    text: string;
    border: string;
    dot: string;
  };
  rowTint: string; // Queue table row tint
}

export const VISIT_STATUSES: Record<string, StatusMeta> = {
  REGISTERED: {
    key: 'REGISTERED',
    label: 'Registered / Waiting',
    chipColor: {
      bg: 'bg-slate-100',
      text: 'text-slate-800',
      border: 'border-slate-300',
      dot: 'bg-slate-500'
    },
    rowTint: 'bg-transparent'
  },
  IN_PROGRESS: {
    key: 'IN_PROGRESS',
    label: 'With Doctor / In Progress',
    chipColor: {
      bg: 'bg-blue-50',
      text: 'text-blue-800',
      border: 'border-blue-300',
      dot: 'bg-blue-600'
    },
    rowTint: 'bg-blue-50/40'
  },
  DIAGNOSTICS_PENDING: {
    key: 'DIAGNOSTICS_PENDING',
    label: 'Diagnostics Pending',
    chipColor: {
      bg: 'bg-amber-50',
      text: 'text-amber-800',
      border: 'border-amber-300',
      dot: 'bg-amber-500'
    },
    rowTint: 'bg-amber-50/40'
  },
  PAYMENT_PENDING: {
    key: 'PAYMENT_PENDING',
    label: 'Payment Pending',
    chipColor: {
      bg: 'bg-orange-50',
      text: 'text-orange-800',
      border: 'border-orange-300',
      dot: 'bg-orange-500'
    },
    rowTint: 'bg-orange-50/40'
  },
  COMPLETED: {
    key: 'COMPLETED',
    label: 'Completed / Billed',
    chipColor: {
      bg: 'bg-emerald-50',
      text: 'text-emerald-800',
      border: 'border-emerald-300',
      dot: 'bg-emerald-600'
    },
    rowTint: 'bg-emerald-50/30'
  },
  CANCELLED: {
    key: 'CANCELLED',
    label: 'Cancelled / No-show',
    chipColor: {
      bg: 'bg-rose-50',
      text: 'text-rose-800',
      border: 'border-rose-300',
      dot: 'bg-rose-500'
    },
    rowTint: 'bg-transparent'
  }
};

/**
 * Returns canonical status metadata based on OPVisit status and optional station
 */
export function getVisitStatusMeta(status?: string | null, currentStation?: string | null): StatusMeta {
  if (!status) return VISIT_STATUSES.REGISTERED;

  const st = status.toUpperCase().trim();
  const station = currentStation?.toUpperCase().trim();

  // Station-derived status nuances
  if (st === 'REGISTERED' && station === 'BILLING') {
    return VISIT_STATUSES.PAYMENT_PENDING;
  }
  if (st === 'REGISTERED' && station === 'INVESTIGATION') {
    return VISIT_STATUSES.DIAGNOSTICS_PENDING;
  }
  if (st === 'IN_PROGRESS' || st === 'CONSULTATION' || station === 'CONSULTATION') {
    return VISIT_STATUSES.IN_PROGRESS;
  }
  if (st === 'COMPLETED' || st === 'BILLED') {
    return VISIT_STATUSES.COMPLETED;
  }
  if (st === 'CANCELLED' || st === 'NO_SHOW') {
    return VISIT_STATUSES.CANCELLED;
  }
  if (st === 'PENDING' || st === 'WAITING') {
    return VISIT_STATUSES.REGISTERED;
  }

  return VISIT_STATUSES[st] || {
    key: st,
    label: status,
    chipColor: {
      bg: 'bg-slate-100',
      text: 'text-slate-700',
      border: 'border-slate-300',
      dot: 'bg-slate-400'
    },
    rowTint: 'bg-transparent'
  };
}
