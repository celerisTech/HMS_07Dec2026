import apiClient from './api-client';

// ============================================================================
// TYPES
// ============================================================================

export interface DashboardAnalytics {
    totalPatients: number;
    totalVisitsToday: number;
    totalRevenue: number;
    recentVisits: any[];
}

export interface DashboardStats {
    patients: {
        total: number;
        newThisMonth: number;
    };
    visits: {
        today: number;
        thisWeek: number;
        thisMonth: number;
    };
    revenue: {
        today: number;
        thisWeek: number;
        thisMonth: number;
    };
}

interface ApiResponse<T> {
    success: boolean;
    data?: T;
    error?: string;
    message?: string;
}

// ============================================================================
// DASHBOARD SERVICE
// ============================================================================

export const dashboardService = {
    /**
     * Get dashboard analytics
     */
    async getAnalytics(
        dateOrRange?: string | { date?: string; startDate?: string; endDate?: string; fresh?: boolean }
    ): Promise<DashboardAnalytics | null> {
        try {
            const params = new URLSearchParams();
            if (typeof dateOrRange === 'string') {
                if (dateOrRange) params.set('date', dateOrRange);
            } else if (dateOrRange) {
                if (dateOrRange.startDate && dateOrRange.endDate) {
                    params.set('startDate', dateOrRange.startDate);
                    params.set('endDate', dateOrRange.endDate);
                } else if (dateOrRange.date) {
                    params.set('date', dateOrRange.date);
                }
                if (dateOrRange.fresh) {
                    params.set('fresh', 'true');
                }
            }
            const qs = params.toString();
            const url = qs ? `/dashboard/analytics?${qs}` : '/dashboard/analytics';
            const response = await apiClient.get<ApiResponse<DashboardAnalytics>>(url);
            console.log('[Dashboard Service] Full response:', response);

            if (response) {
                // If the backend returns the object directly (e.g. has revenue property)
                if ('revenue' in response && 'patientFlow' in response) {
                    console.log('[Dashboard Service] Returning analytics data directly:', response);
                    return response as any;
                }

                // If it's wrapped in a data property
                if (response.data) {
                    console.log('[Dashboard Service] Returning nested analytics data:', response.data);
                    return response.data;
                }
            }

            console.warn('[Dashboard Service] No data in response');
            return null;
        } catch (error: any) {
            console.error('Failed to fetch dashboard analytics:', error);
            return null;
        }
    },

    /**
     * Get dashboard stats
     */
    async getStats(): Promise<DashboardStats | null> {
        try {
            const response = await apiClient.get<ApiResponse<DashboardStats>>('/dashboard/stats');

            if (response) {
                // Return directly if it has patients property
                if ('patients' in response) {
                    return response as any;
                }
                // Or if it's nested
                if (response.data) {
                    return response.data;
                }
            }

            return null;
        } catch (error: any) {
            console.error('Failed to fetch dashboard stats:', error);
            return null;
        }
    },
};
