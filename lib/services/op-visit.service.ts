import apiClient from './api-client';

// ============================================================================
// TYPES
// ============================================================================

export interface OPVisit {
    id: string;
    visitDate: string;
    tokenNumber: number;
    patientId: string;
    doctorId: string;
    status: string;
    visitType?: string;
    chiefComplaint?: string;
    diagnosis?: string;
    postDiagnosticSummary?: string;
    notes?: string;
    weight?: string;
    height?: string;
    bloodPressure?: string;
    saturation?: string;
    temperature?: string;
    pulseRate?: string;
    registeredBy?: string;
    createdAt: string;
    updatedAt: string;
    patient?: any;
    doctor?: any;
}

export interface CreateOPVisitData {
    visitDate: string;
    tokenNumber: number;
    patientId: string;
    doctorId: string;
    visitType?: string;
    chiefComplaint?: string;
    diagnosis?: string;
    postDiagnosticSummary?: string;
    notes?: string;
    weight?: string;
    height?: string;
    bloodPressure?: string;
    saturation?: string;
    temperature?: string;
    pulseRate?: string;
}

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
// OP VISIT SERVICE
// ============================================================================

export const opVisitService = {
    /**
     * Get all OP visits with pagination and filters
     */
    async getVisits(params: {
        search?: string;
        page?: number;
        limit?: number;
        doctorId?: string;
        date?: string;
        startDate?: string;
        endDate?: string;
        status?: string;
        station?: string;
        includeUnpaid?: boolean;
        fresh?: boolean;
        signal?: AbortSignal;
    }): Promise<PaginatedResponse<OPVisit>> {
        try {
            // Build query params
            const queryParams = new URLSearchParams();

            if (params.search) queryParams.append('search', params.search);
            if (params.page) queryParams.append('page', String(params.page));
            if (params.limit) queryParams.append('limit', String(params.limit));
            if (params.status) queryParams.append('status', params.status);
            if (params.station) queryParams.append('station', params.station);
            if (params.doctorId) queryParams.append('doctorId', params.doctorId);
            if (params.date) queryParams.append('date', params.date);
            if (params.startDate) queryParams.append('startDate', params.startDate);
            if (params.endDate) queryParams.append('endDate', params.endDate);
            if (params.includeUnpaid) queryParams.append('includeUnpaid', 'true');
            if (params.fresh) queryParams.append('fresh', 'true');

            const queryString = queryParams.toString();
            const endpoint = queryString ? `/op/visits?${queryString}` : '/op/visits';

            const response = await apiClient.get<PaginatedResponse<OPVisit>>(
                endpoint,
                params.signal ? { signal: params.signal } : undefined
            );

            // apiClient.get returns the parsed JSON directly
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
            console.error('Failed to fetch OP visits:', error);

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
     * Get OP visit by ID
     */
    async getVisitById(id: string, options?: { fresh?: boolean }): Promise<OPVisit | null> {
        try {
            const url = options?.fresh ? `/op/visits/${id}?fresh=true` : `/op/visits/${id}`;
            const response = await apiClient.get<ApiResponse<OPVisit>>(url);
            return response.data || null;
        } catch (error: any) {
            console.error(`Failed to fetch OP visit ${id}:`, error);
            return null;
        }
    },

    /**
     * Create new OP visit
     */
    async createVisit(visitData: CreateOPVisitData): Promise<ApiResponse<OPVisit>> {
        try {
            const response = await apiClient.post<ApiResponse<OPVisit>>('/op/visits', visitData);
            return response;
        } catch (error: any) {
            console.error('Failed to create OP visit:', error);

            return {
                success: false,
                error: error.message || 'Failed to create OP visit. Please try again.',
            };
        }
    },

    /**
     * Update OP visit
     */
    async updateVisit(id: string, updates: Partial<CreateOPVisitData>): Promise<ApiResponse<OPVisit>> {
        try {
            const response = await apiClient.patch<ApiResponse<OPVisit>>(`/op/visits/${id}`, updates);
            return response;
        } catch (error: any) {
            console.error(`Failed to update OP visit ${id}:`, error);

            return {
                success: false,
                error: error.message || 'Failed to update OP visit. Please try again.',
            };
        }
    },

    /**
     * Delete OP visit
     */
    async deleteVisit(id: string): Promise<ApiResponse<void>> {
        try {
            const response = await apiClient.delete<ApiResponse<void>>(`/op/visits/${id}`);
            return response;
        } catch (error: any) {
            console.error(`Failed to delete OP visit ${id}:`, error);

            return {
                success: false,
                error: error.message || 'Failed to delete OP visit. Please try again.',
            };
        }
    },
};
