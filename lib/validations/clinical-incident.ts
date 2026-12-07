import { z } from 'zod';

export const incidentFilterSchema = z.object({
    department: z.string().trim().max(100).optional(),
    status: z.string().trim().max(50).optional(),
    severity: z.string().trim().max(50).optional(),
});

export const incidentCreateSchema = z.object({
    incidentDate: z.string().optional(),
    incidentTime: z.string().optional(),
    department: z.string().trim().min(1, 'Department is required').max(100),
    location: z.string().trim().max(100).optional(),
    incidentType: z.string().trim().min(1, 'Incident type is required').max(100),
    severity: z.string().trim().min(1, 'Severity is required').max(50),
    isAnonymous: z.boolean().optional().default(false),
    reporterName: z.string().trim().max(100).optional().nullable(),
    reporterRole: z.string().trim().max(100).optional().nullable(),
    patientId: z.string().trim().max(100).optional().nullable(),
    patientName: z.string().trim().max(100).optional().nullable(),
    description: z.string().trim().min(1, 'Description is required').max(5000),
    immediateActionTaken: z.string().trim().max(5000).optional().default('None recorded'),
});

export const incidentPatchSchema = z.object({
    id: z.string().min(1, 'Incident ID is required'),
    fiveWhys: z.union([z.string(), z.record(z.any()), z.array(z.any())]).optional().nullable(),
    rootCause: z.string().trim().max(5000).optional().nullable(),
    correctiveAction: z.string().trim().max(5000).optional().nullable(),
    preventiveAction: z.string().trim().max(5000).optional().nullable(),
    status: z.string().trim().max(50).optional().nullable(),
    investigatedBy: z.string().trim().max(100).optional().nullable(),
});
