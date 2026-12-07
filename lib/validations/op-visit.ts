import { z } from 'zod';

export const opVisitStatusSchema = z.enum([
  'REGISTERED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
]);

export const opVisitTypeSchema = z.enum(['NEW', 'FOLLOW_UP', 'REVIEW']).optional();

export const createOPVisitSchema = z.object({
  visitDate: z.string().min(1, 'Visit date is required'),
  patientId: z.string().uuid('Invalid patient ID'),
  doctorId: z.string().uuid('Invalid doctor ID'),
  visitType: opVisitTypeSchema,
  chiefComplaint: z.string().optional(),
  notes: z.string().optional(),
  weight: z.string().optional(),
  height: z.string().optional(),
  bloodPressure: z.string().optional(),
  saturation: z.string().optional(),
  pulseRate: z.string().optional(),
  consultationFee: z.number().min(0, 'Consultation fee cannot be negative').optional(),
  medicalHistory: z.any().optional(),
  medications: z.array(z.any()).optional(),
  allergies: z.array(z.any()).optional(),
});

export const updateOPVisitStatusSchema = z.object({
  status: opVisitStatusSchema,
  notes: z.string().optional(),
});

export const opVisitQuerySchema = z.object({
  page: z.string().optional().default('1'),
  limit: z.string().optional().default('20'),
  date: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  doctorId: z.string().uuid().optional(),
  patientId: z.string().uuid().optional(),
  status: opVisitStatusSchema.optional(),
  station: z.string().optional(),
  search: z.string().optional(),
  includeUnpaid: z.string().optional(),
});

export type CreateOPVisitInput = z.infer<typeof createOPVisitSchema>;
export type UpdateOPVisitStatusInput = z.infer<typeof updateOPVisitStatusSchema>;
export type OPVisitQueryInput = z.infer<typeof opVisitQuerySchema>;

