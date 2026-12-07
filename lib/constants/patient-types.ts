// lib/constants/patient-types.ts

export const PATIENT_TYPES = [
    'Walk-in',
    'Referral',
    'Emergency',
    'Corporate / Insurance',
    'Camp',
    'Other'
] as const;

export type PatientType = typeof PATIENT_TYPES[number];

