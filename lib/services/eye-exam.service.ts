// lib/services/eye-exam.service.ts
import apiClient from './api-client';
import { hmsStore } from './store.service';

// ============================================================================
// TYPES
// ============================================================================

export interface EyeExamination {
    id: string;
    opVisitId: string;
    
    // Right Eye (OD)
    odSph?: string;
    odCyl?: string;
    odAxis?: string;
    odVa?: string;
    odNearVa?: string;
    
    // Left Eye (OS)
    osSph?: string;
    osCyl?: string;
    osAxis?: string;
    osVa?: string;
    osNearVa?: string;
    
    iop?: string;
    slitLamp?: string;
    fundus?: string;
    
    createdAt: string;
    updatedAt: string;
}

export interface OpticalPrescription {
    id: string;
    opVisitId: string;
    prescriptionType: 'SPECTACLE' | 'CONTACT_LENS';
    
    odSph?: string;
    odCyl?: string;
    odAxis?: string;
    odAdd?: string;
    
    osSph?: string;
    osCyl?: string;
    osAxis?: string;
    osAdd?: string;
    
    pdDistance?: string;
    notes?: string;
    issuedById?: string;
    
    createdAt: string;
    updatedAt: string;
    issuedBy?: any;
}

interface ApiResponse<T> {
    success: boolean;
    data?: T;
    error?: string;
}

// ============================================================================
// EYE EXAM SERVICE
// ============================================================================

export const eyeExamService = {
    /**
     * Get eye examination by visit ID.
     */
    async getExam(visitId: string): Promise<EyeExamination | null> {
        try {
            const cacheKey = `eye-exam-${visitId}`;
            const cached = hmsStore.get<EyeExamination>(cacheKey, true);
            if (cached) return cached;

            const response = await apiClient.get<ApiResponse<EyeExamination>>(`/eye-exam?visitId=${visitId}`);
            if (response.success && response.data) {
                hmsStore.set(cacheKey, response.data);
                return response.data;
            }
            return null;
        } catch (error) {
            console.error(`Failed to fetch eye exam for visit ${visitId}:`, error);
            return null;
        }
    },

    /**
     * Create or update eye examination.
     */
    async saveExam(visitId: string, data: Partial<EyeExamination>): Promise<ApiResponse<EyeExamination>> {
        try {
            const response = await apiClient.post<ApiResponse<EyeExamination>>('/eye-exam', {
                opVisitId: visitId,
                ...data
            });
            if (response.success && response.data) {
                hmsStore.set(`eye-exam-${visitId}`, response.data);
            }
            return response;
        } catch (error: any) {
            console.error('Failed to save eye exam:', error);
            return {
                success: false,
                error: error.message || 'Failed to save eye examination.'
            };
        }
    },

    /**
     * Get optical prescription by visit ID.
     */
    async getOpticalPrescription(visitId: string): Promise<OpticalPrescription | null> {
        try {
            const response = await apiClient.get<ApiResponse<OpticalPrescription>>(`/optical-prescription?visitId=${visitId}`);
            return response.data || null;
        } catch (error) {
            console.error(`Failed to fetch optical Rx for visit ${visitId}:`, error);
            return null;
        }
    },

    /**
     * Create or update optical prescription.
     */
    async saveOpticalPrescription(visitId: string, data: Partial<OpticalPrescription>): Promise<ApiResponse<OpticalPrescription>> {
        try {
            const response = await apiClient.post<ApiResponse<OpticalPrescription>>('/optical-prescription', {
                opVisitId: visitId,
                ...data
            });
            return response;
        } catch (error: any) {
            console.error('Failed to save optical Rx:', error);
            return {
                success: false,
                error: error.message || 'Failed to save optical prescription.'
            };
        }
    }
};
