import { z } from 'zod';

export const eyeExaminationSchema = z.object({
    opVisitId: z.string().uuid(),
    odSph: z.string().optional(),
    odCyl: z.string().optional(),
    odAxis: z.string().optional(),
    odVa: z.string().optional(),
    odNearVa: z.string().optional(),
    osSph: z.string().optional(),
    osCyl: z.string().optional(),
    osAxis: z.string().optional(),
    osVa: z.string().optional(),
    osNearVa: z.string().optional(),
    iop: z.string().optional(),
    slitLamp: z.string().optional(),
    fundus: z.string().optional(),
});

export const opticalPrescriptionSchema = z.object({
    opVisitId: z.string().uuid(),
    prescriptionType: z.enum(['SPECTACLE', 'CONTACT_LENS']),
    odSph: z.string().optional(),
    odCyl: z.string().optional(),
    odAxis: z.string().optional(),
    odAdd: z.string().optional(),
    osSph: z.string().optional(),
    osCyl: z.string().optional(),
    osAxis: z.string().optional(),
    osAdd: z.string().optional(),
    pdDistance: z.string().optional(),
    notes: z.string().optional(),
    issuedById: z.string().uuid().optional(),
});
