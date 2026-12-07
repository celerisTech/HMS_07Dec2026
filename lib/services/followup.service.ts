// lib/services/followup.service.ts
import apiClient from './api-client';
import { hmsStore } from './store.service';
import { followupCache } from './followup-cache.service';

// ============================================================================
// TYPES
// ============================================================================

export type FollowUpStation = 'REFRACTION' | 'DOCTOR' | 'DIAGNOSTICS' | 'PROCEDURE';
export type FollowUpStatus = 'PENDING' | 'COMPLETED' | 'MISSED' | 'RESCHEDULED';

export interface PatientFollowUp {
    id: string;
    patientId: string;
    opVisitId?: string;
    scheduledDate: string;
    followUpReason?: string;
    stationToVisit: FollowUpStation;
    status: FollowUpStatus;
    reminderSent: boolean;
    rescheduledDate?: string;
    rescheduledReason?: string;
    notes?: string;
    createdById?: string;
    createdAt: string;
    updatedAt: string;
    patient?: any;
}

export interface CreateFollowUpData {
    patientId: string;
    opVisitId?: string;
    scheduledDate: string;
    followUpReason?: string;
    stationToVisit: FollowUpStation;
    notes?: string;
}

interface ApiResponse<T> {
    success: boolean;
    data?: T;
    error?: string;
}

const FOLLOWUP_TTL = 120000; // 2 minutes

// ============================================================================
// FOLLOW-UP SERVICE
// ============================================================================

export const followupService = {
    /**
     * Get follow-ups by date.
     */
    async getFollowUpsByDate(date: string): Promise<PatientFollowUp[]> {
        try {
            const cacheKey = `followups-date-${date}`;
            const cached = hmsStore.get<PatientFollowUp[]>(cacheKey, true);
            if (cached) return cached;

            const response = await apiClient.get<ApiResponse<PatientFollowUp[]>>(`/followup?date=${date}`);
            if (response.success && response.data) {
                hmsStore.set(cacheKey, response.data, FOLLOWUP_TTL);
                return response.data;
            }
            return [];
        } catch (error) {
            console.error(`Failed to fetch follow-ups for date ${date}:`, error);
            return [];
        }
    },

    /**
     * Get follow-ups by patient ID.
     */
    async getFollowUpsByPatient(patientId: string, status?: string): Promise<PatientFollowUp[]> {
        try {
            const cacheKey = `followups-patient-${patientId}`;
            if (!status) {
                const cached = hmsStore.get<PatientFollowUp[]>(cacheKey, true);
                if (cached) return cached;
            }

            let endpoint = `/followup?patientId=${patientId}`;
            if (status) endpoint += `&status=${status}`;

            const response = await apiClient.get<ApiResponse<PatientFollowUp[]>>(endpoint);
            if (response.success && response.data) {
                if (!status) {
                    hmsStore.set(cacheKey, response.data, FOLLOWUP_TTL);
                }
                return response.data;
            }
            return [];
        } catch (error) {
            console.error(`Failed to fetch follow-ups for patient ${patientId}:`, error);
            return [];
        }
    },

    /**
     * Create new follow-up.
     */
    async createFollowUp(data: CreateFollowUpData): Promise<ApiResponse<PatientFollowUp>> {
        try {
            const response = await apiClient.post<ApiResponse<PatientFollowUp>>('/followup', data);
            if (response.success && response.data) {
                // Invalidate affected caches
                const scheduledDateStr = response.data.scheduledDate.split('T')[0];
                followupCache.clearDateCache(scheduledDateStr);
                followupCache.clearPatientCache(data.patientId);
            }
            return response;
        } catch (error: any) {
            console.error('Failed to create follow-up:', error);
            return {
                success: false,
                error: error.message || 'Failed to schedule follow-up.'
            };
        }
    },

    /**
     * Mark follow-up as complete.
     */
    async markComplete(id: string): Promise<ApiResponse<PatientFollowUp>> {
        return this.updateFollowUpStatus(id, 'COMPLETED');
    },

    /**
     * Mark follow-up as missed.
     */
    async markMissed(id: string): Promise<ApiResponse<PatientFollowUp>> {
        return this.updateFollowUpStatus(id, 'MISSED');
    },

    /**
     * Reschedule follow-up.
     */
    async reschedule(id: string, newDate: string, reason: string): Promise<ApiResponse<PatientFollowUp>> {
        try {
            const response = await apiClient.patch<ApiResponse<PatientFollowUp>>(`/followup/${id}`, {
                status: 'RESCHEDULED',
                rescheduledDate: newDate,
                rescheduledReason: reason
            });
            if (response.success && response.data) {
                // Invalidate caches
                const patientId = response.data.patientId;
                const oldDate = response.data.scheduledDate.split('T')[0];
                const newDateStr = newDate.split('T')[0];
                
                followupCache.clearDateCache(oldDate);
                if (oldDate !== newDateStr) {
                    followupCache.clearDateCache(newDateStr);
                }
                followupCache.clearPatientCache(patientId);
            }
            return response;
        } catch (error: any) {
            console.error(`Failed to reschedule follow-up ${id}:`, error);
            return {
                success: false,
                error: error.message || 'Failed to reschedule follow-up.'
            };
        }
    },

    /**
     * Internally update status.
     */
    async updateFollowUpStatus(id: string, status: FollowUpStatus): Promise<ApiResponse<PatientFollowUp>> {
        try {
            const response = await apiClient.patch<ApiResponse<PatientFollowUp>>(`/followup/${id}`, { status });
            if (response.success && response.data) {
                // Invalidate caches
                const dateStr = response.data.scheduledDate.split('T')[0];
                followupCache.clearDateCache(dateStr);
                followupCache.clearPatientCache(response.data.patientId);
            }
            return response;
        } catch (error: any) {
            console.error(`Failed to update follow-up ${id} to ${status}:`, error);
            return {
                success: false,
                error: error.message || `Failed to update follow-up status to ${status}.`
            };
        }
    }
};
