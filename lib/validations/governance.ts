import { z } from 'zod';

export const grievanceFilterSchema = z.object({
    status: z.string().trim().max(50).optional(),
    category: z.string().trim().max(100).optional(),
    severity: z.string().trim().max(50).optional(),
});

export const grievanceCreateSchema = z.object({
    patientId: z.string().trim().max(100).optional().nullable(),
    patientName: z.string().trim().max(100).optional().nullable(),
    contactNumber: z.string().trim().max(20).optional().default(''),
    department: z.string().trim().min(1, 'Department is required').max(100),
    category: z.string().trim().min(1, 'Category is required').max(100),
    severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional().default('MEDIUM'),
    isAnonymous: z.boolean().optional().default(false),
    incidentDetails: z.string().trim().min(1, 'Incident details are required').max(5000),
    assignedOfficer: z.string().trim().max(100).optional().default('Patient Relations Officer'),
});

export const grievancePatchSchema = z.object({
    id: z.string().min(1, 'Ticket ID is required'),
    status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']),
    resolutionSummary: z.string().trim().max(5000).optional().default(''),
    patientFeedback: z.string().trim().max(5000).optional().default(''),
});

export const policyFilterSchema = z.object({
    chapter: z.string().trim().max(100).optional(),
    department: z.string().trim().max(100).optional(),
    search: z.string().trim().max(200).optional(),
});

export const committeeMinutesFilterSchema = z.object({
    committee: z.string().trim().max(100).optional(),
});
