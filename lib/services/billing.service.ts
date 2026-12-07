import apiClient from './api-client';

// ============================================================================
// TYPES
// ============================================================================

export interface BillingItem {
    id: string;
    opVisitId: string;
    description: string;
    amount: number;
    paymentMode: 'CASH' | 'UPI' | 'CARD';
    createdAt: string;
    updatedAt: string;
}

export interface CreateBillingItemData {
    description: string;
    amount: string | number;
    paymentMode: 'CASH' | 'UPI' | 'CARD';
}

interface ApiResponse<T> {
    success: boolean;
    data?: T;
    error?: string;
    message?: string;
}

// ============================================================================
// BILLING SERVICE
// ============================================================================

export const billingService = {
    /**
     * Create or update billing items for an OP visit
     */
    async createBilling(opVisitId: string, items: CreateBillingItemData[], doctorId?: string): Promise<ApiResponse<{ items: BillingItem[]; count: number }>> {
        try {
            const response = await apiClient.post<ApiResponse<{ items: BillingItem[]; count: number }>>('/op/bills', {
                opVisitId,
                items,
                doctorId
            });

            return response;
        } catch (error: any) {
            console.error('Failed to create billing:', error);

            return {
                success: false,
                error: error.message || 'Failed to create billing. Please try again.',
            };
        }
    },

    /**
     * Get billing items for an OP visit
     */
    async getBillingByVisit(visitId: string): Promise<ApiResponse<{ items: BillingItem[] }>> {
        try {
            const response = await apiClient.get<ApiResponse<{ items: BillingItem[] }>>(`/op/bills/visit/${visitId}`);
            return response;
        } catch (error: any) {
            console.error(`Failed to fetch billing for visit ${visitId}:`, error);
            return {
                success: false,
                data: { items: [] },
                error: error.message || 'Failed to fetch billing.',
            };
        }
    },
};
