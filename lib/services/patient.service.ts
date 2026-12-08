import apiClient from './api-client';

// ============================================================================
// TYPES (temporary - will move to types/patient.ts)
// ============================================================================

export interface Patient {
    id: string;
    patientId: string;
    title?: string;
    firstName: string;
    lastName: string;
    dateOfBirth?: Date | string;
    age?: number;
    gender: string;
    bloodGroup?: string;
    phone: string;
    email?: string;
    address?: string;
    city?: string;
    district?: string;
    state?: string;
    pincode?: string;
    alternatePhone?: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    emergencyContactRelation?: string;
    height?: number;
    weight?: number;
    patientType?: string;
    referredBy?: string;
    idProofType?: string;
    idProofNumber?: string;
    createdAt: Date | string;
    updatedAt: Date | string;
}

export interface CreatePatientData {
    firstName: string;
    lastName: string;
    title?: string;
    dateOfBirth?: string;
    age?: number;
    gender: string;
    bloodGroup?: string;
    phone: string;
    email?: string;
    address?: string;
    city?: string;
    district?: string;
    state?: string;
    pincode?: string;
    alternatePhone?: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    emergencyContactRelation?: string;
    height?: number;
    weight?: number;
    patientType?: string;
    referredBy?: string;
    idProofType?: string;
    idProofNumber?: string;
}

export interface UpdatePatientData extends Partial<CreatePatientData> { }

// ============================================================================
// RESPONSE TYPES
// ============================================================================

interface ApiResponse<T> {
    success: boolean;
    data?: T;
    error?: string;
    message?: string;
}

interface PaginatedResponse<T> {
    success: boolean;
    cancelled?: boolean;
    data: T[];
    pagination: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    };
}

// ============================================================================
// PATIENT SERVICE
// ============================================================================

export const patientService = {
    /**
     * Get all patients with pagination and search
     */
    async getPatients(params: {
        search?: string;
        page?: number;
        limit?: number;
        signal?: AbortSignal;
    }): Promise<PaginatedResponse<Patient>> {
        try {
            // Build query string manually
            const queryParams = new URLSearchParams({
                search: params.search || '',
                page: String(params.page || 1),
                limit: String(params.limit || 10),
            });

            const response = await apiClient.get<PaginatedResponse<Patient>>(
                `/patients?${queryParams.toString()}`,
                params.signal ? { signal: params.signal } : undefined
            );

            // apiClient.get returns the parsed JSON directly, which is the full response
            return response;
        } catch (error: any) {
            if (error?.name === 'AbortError' || params.signal?.aborted) {
                return {
                    success: false,
                    cancelled: true,
                    data: [],
                    pagination: { total: 0, page: 1, limit: 10, totalPages: 0 },
                };
            }
            console.error('Failed to fetch patients:', error);

            // Return safe fallback
            return {
                success: false,
                data: [],
                pagination: {
                    total: 0,
                    page: 1,
                    limit: 10,
                    totalPages: 0,
                },
            };
        }
    },

    /**
     * Get patient by ID
     */
    async getPatientById(id: string): Promise<Patient | null> {
        try {
            const response = await apiClient.get<ApiResponse<Patient>>(`/patients/${id}`);
            return response.data || null;
        } catch (error: any) {
            console.error(`Failed to fetch patient ${id}:`, error);
            return null;
        }
    },

    /**
     * Create new patient
     */
    async createPatient(patientData: CreatePatientData): Promise<ApiResponse<Patient>> {
        try {
            const response = await apiClient.post<ApiResponse<Patient>>('/patients', patientData);
            return response;
        } catch (error: any) {
            console.error('Failed to create patient:', error);

            return {
                success: false,
                error: error.message || 'Failed to create patient. Please try again.',
            };
        }
    },

    /**
     * Update patient
     */
    async updatePatient(id: string, updates: UpdatePatientData): Promise<ApiResponse<Patient>> {
        try {
            const response = await apiClient.put<ApiResponse<Patient>>(`/patients/${id}`, updates);
            return response;
        } catch (error: any) {
            console.error(`Failed to update patient ${id}:`, error);

            return {
                success: false,
                error: error.message || 'Failed to update patient. Please try again.',
            };
        }
    },

    /**
     * Quick patient search (autocomplete)
     */
    async searchPatients(query: string): Promise<Patient[]> {
        try {
            const queryParams = new URLSearchParams({
                search: query,
                limit: '10',
            });

            const response = await apiClient.get<PaginatedResponse<Patient>>(`/patients?${queryParams.toString()}`);

            return response.data || [];
        } catch (error: any) {
            console.error('Patient search failed:', error);
            return [];
        }
    },

    /**
     * Delete patient
     */
    async deletePatient(id: string): Promise<ApiResponse<any>> {
        try {
            const response = await apiClient.delete<ApiResponse<any>>(`/patients/${id}`);
            return response;
        } catch (error: any) {
            console.error(`Failed to delete patient ${id}:`, error);

            return {
                success: false,
                error: error.message || 'Failed to delete patient. Please try again.',
            };
        }
    },

    /**
     * Get aggregated patient activity history
     */
    async getPatientHistory(id: string): Promise<ApiResponse<any>> {
        try {
            const response = await apiClient.get<ApiResponse<any>>(`/patients/${id}/history`);
            return response;
        } catch (error: any) {
            console.error(`Failed to fetch history for patient ${id}:`, error);
            return {
                success: false,
                error: error.message || 'Failed to fetch patient history',
            };
        }
    },
};
