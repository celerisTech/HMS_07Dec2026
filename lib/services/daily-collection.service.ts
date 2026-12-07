import apiClient from './api-client';

export interface DailyCollectionParams {
    date?: string;
    startDate?: string;
    endDate?: string;
}

export interface BillingItem {
    id: string;
    description: string;
    amount: number;
    paymentMode: string;
    createdAt: Date;
}

export interface Visit {
    opVisitId: string;
    tokenNumber: number;
    visitDate: Date;
    serialId: string;
    patient: {
        id: string;
        patientId: string;
        firstName: string;
        lastName: string;
    };
    items: BillingItem[];
}

export interface DailyCollectionData {
    visits: Visit[];
    summary: {
        grandTotal: number;
        medicineFeesBreakdown: {
            cash: number;
            upi: number;
            total: number;
        };
        consultationFeesBreakdown: {
            cash: number;
            upi: number;
            total: number;
        };
        othersBreakdown: {
            cash: number;
            upi: number;
            total: number;
        };
        totalVisits: number;
        totalItems: number;
    };
}

export const dailyCollectionService = {
    /**
     * Get daily collection data
     */
    async getDailyCollection(params: DailyCollectionParams): Promise<DailyCollectionData> {
        const queryParams = new URLSearchParams();

        if (params.date) {
            queryParams.append('date', params.date);
        } else if (params.startDate && params.endDate) {
            queryParams.append('startDate', params.startDate);
            queryParams.append('endDate', params.endDate);
        }

        const response: any = await apiClient.get(
            `/op/daily-collection?${queryParams.toString()}`
        );

        // Railway API returns {success: true, data: {...}}
        if (response && response.data) {
            return response.data;
        }
        return response;
    },

    /**
     * Delete a billing item
     */
    async deleteBillingItem(itemId: string): Promise<void> {
        await apiClient.delete(`/op/daily-collection/items/${itemId}`);
    },

    /**
     * Update billing amounts for a visit
     */
    async updateBillingAmounts(opVisitId: string, amounts: {
        consultationDigital: number;
        consultationCash: number;
        medicineDigital: number;
        medicineCash: number;
        othersDigital: number;
        othersCash: number;
    }): Promise<void> {
        // This will use the existing createBilling endpoint
        // which deletes and recreates billing items
        const items = [];

        if (amounts.consultationDigital > 0) {
            items.push({
                description: 'Consultation Fees - Digital',
                amount: amounts.consultationDigital,
                paymentMode: 'UPI'
            });
        }

        if (amounts.consultationCash > 0) {
            items.push({
                description: 'Consultation Fees - Cash',
                amount: amounts.consultationCash,
                paymentMode: 'CASH'
            });
        }

        if (amounts.medicineDigital > 0) {
            items.push({
                description: 'Medicine Fees - Digital',
                amount: amounts.medicineDigital,
                paymentMode: 'UPI'
            });
        }

        if (amounts.medicineCash > 0) {
            items.push({
                description: 'Medicine Fees - Cash',
                amount: amounts.medicineCash,
                paymentMode: 'CASH'
            });
        }

        if (amounts.othersDigital > 0) {
            items.push({
                description: 'Others Fees - Digital',
                amount: amounts.othersDigital,
                paymentMode: 'UPI'
            });
        }

        if (amounts.othersCash > 0) {
            items.push({
                description: 'Others Fees - Cash',
                amount: amounts.othersCash,
                paymentMode: 'CASH'
            });
        }

        await apiClient.post('/op/bills', {
            opVisitId,
            items
        });
    }
};
