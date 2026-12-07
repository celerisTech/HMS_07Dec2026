import apiClient from '@/lib/api-client';
import { hmsStore } from './store.service';
import { StationMeta } from '@/lib/constants/stations';
import { StatusMeta } from '@/lib/constants/status';

export interface PatientDemographics {
  id: string;
  patientId: string;
  name: string;
  firstName: string;
  lastName: string | null;
  title: string | null;
  age: number | null;
  gender: string;
  dateOfBirth: string | null;
  bloodGroup: string | null;
  phone: string;
  phoneMasked: string;
  alternatePhone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  district: string | null;
  state: string | null;
  pincode: string | null;
  height: number | null;
  weight: number | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  patientType?: string | null;
  referredBy?: string | null;
}

export interface PatientAllergySummary {
  id: string;
  type: string;
  allergenName: string;
  severity: string;
  reaction: string | null;
}

export interface RegularMedicationSummary {
  id: string;
  medicationName: string;
  dosage: string | null;
  frequency: string | null;
  prescribedFor: string | null;
  startDate: string | null;
  isActive: boolean;
}

export interface PatientAlertsData {
  hasKnownAllergies: boolean;
  allergies: PatientAllergySummary[];
  conditions: string[];
  regularMedications: RegularMedicationSummary[];
}

export interface PatientTodayVisit {
  visitId: string;
  visitNumber: string;
  visitDate: string;
  status: string;
  currentStation: string;
  stationMeta: StationMeta;
  statusMeta: StatusMeta;
  tokenNumber: number | null;
  chiefComplaint: string | null;
  diagnosis: string | null;
  doctorId: string | null;
  doctor: {
    id: string | null;
    name: string;
    specialization: string;
  } | null;
}

export interface PatientActiveAdmission {
  admissionId: string;
  admissionNumber: string;
  admissionDate: string;
  ward: string;
  room: string | null;
  bed: string | null;
  doctor: {
    id?: string;
    name: string;
    specialization: string;
  } | null;
}

export interface PatientPendingSummary {
  outstandingAmount: number;
  unpaidRequests: number;
  testsPending: number;
  followUpDue: {
    id: string;
    scheduledDate: string;
    isOverdue: boolean;
    notes: string | null;
    doctor: string | null;
  } | null;
}

export interface PatientVitalsSummary {
  bloodPressure: string | null;
  pulseRate: number | null;
  temperature: number | null;
  saturation: number | null;
  weight: number | null;
  height: number | null;
  recordedAt: string | Date;
}

export interface PatientSummary {
  patient: PatientDemographics;
  alerts: PatientAlertsData;
  today: PatientTodayVisit | null;
  activeAdmission: PatientActiveAdmission | null;
  pending: PatientPendingSummary;
  lastVitals: PatientVitalsSummary | null;
  nextAppointment: {
    id: string;
    appointmentDate: string;
    timeSlot: string | null;
    type: string;
    status: string;
    doctor: string | null;
  } | null;
  counts: {
    visits: number;
    admissions: number;
    bills: number;
    diagnosticOrders: number;
    followUps: number;
    prescriptions?: number;
  };
}

const SUMMARY_TTL = 60000; // 60s cache per spec

class PatientHubService {
  private static instance: PatientHubService;

  private constructor() {}

  public static getInstance(): PatientHubService {
    if (!PatientHubService.instance) {
      PatientHubService.instance = new PatientHubService();
    }
    return PatientHubService.instance;
  }

  private getCacheKey(patientId: string): string {
    return `patient_summary_${patientId}`;
  }

  /**
   * Fetches the lightweight patient summary, using hmsStore 60s cache
   */
  public async getPatientSummary(patientId: string, forceFresh = false): Promise<PatientSummary> {
    const cacheKey = this.getCacheKey(patientId);

    if (!forceFresh) {
      const cached = hmsStore.get<PatientSummary>(cacheKey);
      if (cached && !hmsStore.isStale(cacheKey)) {
        return cached;
      }
    }

    try {
      const response = await apiClient.get<{ success: boolean; data: PatientSummary }>(
        `/patients/${encodeURIComponent(patientId)}/summary`
      );

      if (response.data && response.data.success && response.data.data) {
        const data = response.data.data;
        hmsStore.set(cacheKey, data, SUMMARY_TTL);
        // Also cache by alternative key if available
        if (data.patient?.id && data.patient.id !== patientId) {
          hmsStore.set(this.getCacheKey(data.patient.id), data, SUMMARY_TTL);
        }
        if (data.patient?.patientId && data.patient.patientId !== patientId) {
          hmsStore.set(this.getCacheKey(data.patient.patientId), data, SUMMARY_TTL);
        }
        return data;
      }
      throw new Error('Invalid response structure from summary endpoint');
    } catch (error: any) {
      // If network fails but stale cache exists, return stale cache gracefully
      const stale = hmsStore.get<PatientSummary>(cacheKey);
      if (stale) {
        console.warn('Returning stale summary data due to network error:', error);
        return stale;
      }
      throw error;
    }
  }

  /**
   * Invalidates cached summary data when a patient action occurs
   */
  public invalidatePatientSummary(patientId: string): void {
    hmsStore.clear(this.getCacheKey(patientId));
  }

  /**
   * Recent Patients Management (Stored locally in localStorage - up to 8 patients)
   */
  public getRecentPatients(): Array<{ id: string; patientId: string; name: string; ageGender: string; lastSeen: number }> {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem('hms_recent_patients');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.slice(0, 8) : [];
    } catch {
      return [];
    }
  }

  public recordRecentPatient(patient: { id: string; patientId: string; name: string; ageGender: string }): void {
    if (typeof window === 'undefined') return;
    try {
      const recents = this.getRecentPatients().filter(p => p.id !== patient.id && p.patientId !== patient.patientId);
      const updated = [{ ...patient, lastSeen: Date.now() }, ...recents].slice(0, 8);
      localStorage.setItem('hms_recent_patients', JSON.stringify(updated));
    } catch {}
  }
}

export const patientHubService = PatientHubService.getInstance();
