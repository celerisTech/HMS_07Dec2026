import { z } from 'zod';

// Employee type enum values
export const employeeTypeEnum = z.enum([
    'ADMIN',
    'DOCTOR',
    'NURSE',
    'CASHIER',
    'LAB_SERVICE',
    'LAB_BLOOD_TEST',
    'LAB_CT_SCAN',
    'LAB_MRI',
    'LAB_ULTRASOUND',
    'LAB_URINE_TEST',
    'LAB_XRAY',
    'ASSET_MANAGEMENT',
    'WARD_MANAGEMENT',
    'FRONT_DESK',
    'ATTENDANT',
    'LAB_TECHNICIAN',
    'PHARMACIST',
    'CONSULTANT',
    'PHYSIOTHERAPIST',
    'SERVANT_MAID',
    'RECEPTIONIST',
    'BILLING_CLERK',
    'ACCOUNTANT',
]);

export const employmentStatusEnum = z.enum([
    'ACTIVE',
    'INACTIVE',
    'ON_LEAVE',
    'TERMINATED',
]);

export const dayOfWeekEnum = z.enum([
    'MONDAY',
    'TUESDAY',
    'WEDNESDAY',
    'THURSDAY',
    'FRIDAY',
    'SATURDAY',
    'SUNDAY',
]);

// Doctor availability schema
export const doctorAvailabilitySchema = z.object({
    dayOfWeek: dayOfWeekEnum,
    startTime: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, 'Time must be in HH:mm format'),
    endTime: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, 'Time must be in HH:mm format'),
    maxTokens: z.number().int().min(1).max(100).default(30),
    isAvailable: z.boolean().default(true),
}).refine((data) => {
    // End time must be after start time
    const [startHour, startMin] = data.startTime.split(':').map(Number);
    const [endHour, endMin] = data.endTime.split(':').map(Number);
    const startMinutes = startHour * 60 + startMin;
    const endMinutes = endHour * 60 + endMin;
    return endMinutes > startMinutes;
}, {
    message: 'End time must be after start time',
    path: ['endTime'],
});

// Base employee schema
const baseEmployeeSchema = z.object({
    employeeCode: z.string().optional().or(z.literal('')),
    firstName: z.string().min(1, 'First name is required').regex(/^[a-zA-Z\s-]+$/, 'First name should only contain letters'),
    lastName: z.string().min(1, 'Last name is required').regex(/^[a-zA-Z\s-]+$/, 'Last name should only contain letters'),
    employeeType: z.string().min(1, 'Employee role is required'),
    dateOfBirth: z.string().optional().refine((val) => {
        if (!val) return true;
        const dob = new Date(val);
        const today = new Date();
        return dob <= today;
    }, {
        message: 'Date of birth cannot be in the future'
    }),
    gender: z.string().optional(),
    password: z.string().optional().or(z.literal('')),
    phone: z.string().min(1, 'Mobile number is required').regex(/^\d{10}$/, 'Mobile number must be exactly 10 digits'),
    email: z.union([z.string().email('Invalid email address'), z.literal('')]).optional(),
    address: z.string().optional(),
    city: z.string().optional().refine((val) => !val || /^[a-zA-Z\s]+$/.test(val), {
        message: 'City should only contain letters'
    }),
    state: z.string().optional().refine((val) => !val || /^[a-zA-Z\s]+$/.test(val), {
        message: 'State should only contain letters'
    }),
    pincode: z.string().optional().refine((val) => !val || /^\d{6}$/.test(val), {
        message: 'Pincode must be exactly 6 digits'
    }),
    dateOfJoining: z.string().min(1, 'Date of joining is required'),
    dateOfLeaving: z.string().optional(),
    employmentStatus: employmentStatusEnum.optional().default('ACTIVE'),
    salary: z.string().optional(),
    photoUrl: z.string().optional(),
});

// Conditional employee schema based on type
export const employeeSchema = baseEmployeeSchema
    .extend({
        specialization: z.string().optional(),
        qualification: z.string().optional(),
        licenseNumber: z.string().optional(),
        consultationFee: z.union([z.number(), z.string()]).optional().transform((val) => {
            if (val === '' || val === undefined || val === null) return undefined;
            return Number(val);
        }).pipe(z.number().min(0, 'Consultation fee cannot be negative').optional()),
    })
    .superRefine((data, ctx) => {
        // Doctor-specific validations
        if (data.employeeType === 'DOCTOR') {
            if (!data.specialization || data.specialization.trim() === '') {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: 'Specialization is required for doctors',
                    path: ['specialization'],
                });
            }
            if (!data.licenseNumber || data.licenseNumber.trim() === '') {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: 'License number is required for doctors',
                    path: ['licenseNumber'],
                });
            }
        }

        // Nurse-specific validations
        if (data.employeeType === 'NURSE') {
            if (!data.licenseNumber || data.licenseNumber.trim() === '') {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: 'License number is required for nurses',
                    path: ['licenseNumber'],
                });
            }
        }
    });

// Doctor availability array schema
export const doctorAvailabilityArraySchema = z.object({
    availability: z.array(doctorAvailabilitySchema).min(0).max(7),
});

export type EmployeeFormData = z.infer<typeof employeeSchema>;
export type DoctorAvailabilityFormData = z.infer<typeof doctorAvailabilitySchema>;
export type DoctorAvailabilityArrayFormData = z.infer<typeof doctorAvailabilityArraySchema>;

