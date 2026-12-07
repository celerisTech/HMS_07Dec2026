import { z } from 'zod';

// Quick patient registration schema for minimal data entry
export const quickPatientSchema = z.object({
    title: z.string().optional(),
    firstName: z.string().min(1, 'First name is required'),
    lastName: z.string().min(1, 'Last name is required'),
    age: z.union([z.string(), z.number()]).refine((val) => {
        const num = Number(val);
        return !isNaN(num) && num > 0 && num <= 150;
    }, 'Please enter a valid age between 1 and 150'),
    gender: z.enum(['Male', 'Female', 'Other'], {
        required_error: 'Gender is required',
    }),
    phone: z.string().min(1, 'Phone number is required').regex(/^\d{10}$/, 'Phone number must be exactly 10 digits'),
    address: z.string().optional().default(''),
    registrationFee: z.union([z.string(), z.number()]).optional().default('0').refine((val) => {
        if (val === '' || val === undefined || val === null) return true;
        const num = Number(val);
        return !isNaN(num) && num >= 0;
    }, 'Please enter a valid amount'),
});

export type QuickPatientFormData = z.infer<typeof quickPatientSchema>;

