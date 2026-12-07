import { z } from 'zod';

// Date format regex (YYYY-MM-DD)
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

// ---------------------------------------------------------------------------
// HAI (Hospital-Acquired Infection) Schemas
// ---------------------------------------------------------------------------

export const haiFilterSchema = z.object({
    ward: z.string().trim().max(100).optional(),
});

export const haiCreateSchema = z.object({
    surveillanceDate: z.string().regex(dateRegex, 'Invalid date format (expected YYYY-MM-DD)'),
    ward: z.string().trim().min(1, 'Ward is required').max(100),
    catheterDays: z.coerce.number().int().nonnegative().optional().default(0),
    cautiInfections: z.coerce.number().int().nonnegative().optional().default(0),
    centralLineDays: z.coerce.number().int().nonnegative().optional().default(0),
    clabsiInfections: z.coerce.number().int().nonnegative().optional().default(0),
    ventilatorDays: z.coerce.number().int().nonnegative().optional().default(0),
    vapInfections: z.coerce.number().int().nonnegative().optional().default(0),
    surgicalCases: z.coerce.number().int().nonnegative().optional().default(0),
    ssiInfections: z.coerce.number().int().nonnegative().optional().default(0),
    handHygieneAudits: z.coerce.number().int().nonnegative().optional().default(0),
    handHygieneComplied: z.coerce.number().int().nonnegative().optional().default(0),
    pathogenIsolated: z.string().trim().max(255).optional().default(''),
    antibioticResistantStrain: z.string().trim().max(255).optional().default(''),
    auditorName: z.string().trim().max(100).optional().default('Infection Control Nurse'),
    remarks: z.string().trim().max(1000).optional().default(''),
});

// ---------------------------------------------------------------------------
// CSSD (Central Sterile Services Department) Schemas
// ---------------------------------------------------------------------------

export const cssdFilterSchema = z.object({
    machine: z.string().trim().max(100).optional(),
    status: z.string().trim().max(50).optional(),
});

export const cssdCreateSchema = z.object({
    machineName: z.string().trim().min(1, 'Machine name is required').max(100),
    sterilizationDate: z.string().regex(dateRegex, 'Invalid date format (expected YYYY-MM-DD)'),
    cycleStartTime: z.string().trim().max(20).optional().default(''),
    cycleEndTime: z.string().trim().max(20).optional().default(''),
    loadType: z.string().trim().max(100).optional().default('General Instruments'),
    temperatureCelsius: z.coerce.number().optional().default(134),
    pressurePsi: z.coerce.number().optional().default(30),
    holdTimeMinutes: z.coerce.number().int().nonnegative().optional().default(20),
    physicalIndicator: z.string().trim().max(50).optional().default('PASS'),
    chemicalIndicator: z.string().trim().max(50).optional().default('PASS'),
    biologicalIndicator: z.string().trim().max(50).optional().default('NEGATIVE'),
    releaseStatus: z.enum(['APPROVED', 'REJECTED', 'PENDING', 'QUARANTINE']).optional().default('APPROVED'),
    packExpiryDays: z.coerce.number().int().positive().optional().default(7),
    operatorName: z.string().trim().max(100).optional().default('CSSD Technician'),
    supervisorName: z.string().trim().max(100).optional().default(''),
    batchNumber: z.string().trim().max(100).optional().default(''),
    remarks: z.string().trim().max(1000).optional().default(''),
});

// ---------------------------------------------------------------------------
// BMW (Biomedical Waste Management) Schemas
// ---------------------------------------------------------------------------

export const bmwFilterSchema = z.object({
    date: z.string().regex(dateRegex, 'Invalid date format (expected YYYY-MM-DD)').optional().or(z.literal('')),
    department: z.string().trim().max(100).optional(),
    status: z.string().trim().max(50).optional(),
});

export const bmwCreateSchema = z.object({
    logDate: z.string().regex(dateRegex, 'Invalid date format (expected YYYY-MM-DD)'),
    department: z.string().trim().min(1, 'Department is required').max(100),
    yellowWeightKg: z.coerce.number().nonnegative().optional().default(0),
    redWeightKg: z.coerce.number().nonnegative().optional().default(0),
    whiteWeightKg: z.coerce.number().nonnegative().optional().default(0),
    blueWeightKg: z.coerce.number().nonnegative().optional().default(0),
    handoverAgency: z.string().trim().max(100).optional().default('Authorized CBMWTF Operator'),
    manifestNumber: z.string().trim().max(100).optional().default(''),
    handoverStatus: z.enum(['HANDED_OVER', 'PENDING_PICKUP', 'STORED_CENTRAL']).optional().default('HANDED_OVER'),
    operatorName: z.string().trim().max(100).optional().default('Housekeeping Supervisor'),
    remarks: z.string().trim().max(1000).optional().default(''),
});
