import { z } from 'zod';

export const followUpStationSchema = z.enum(['REFRACTION', 'DOCTOR', 'DIAGNOSTICS', 'PROCEDURE']);
export const followUpStatusSchema = z.enum(['PENDING', 'COMPLETED', 'MISSED', 'RESCHEDULED']);

export const createFollowUpSchema = z.object({
    patientId: z.string().uuid('Invalid patient ID'),
    opVisitId: z.string().uuid('Invalid visit ID').optional(),
    scheduledDate: z.string().min(1, 'Scheduled date is required'),
    followUpReason: z.string().optional(),
    stationToVisit: followUpStationSchema,
    notes: z.string().optional(),
});

export const updateFollowUpSchema = z.object({
    status: followUpStatusSchema.optional(),
    rescheduledDate: z.string().optional(),
    rescheduledReason: z.string().optional(),
    notes: z.string().optional(),
});
