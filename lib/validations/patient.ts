import { z } from 'zod';

// Medication schema
export const medicationSchema = z.object({
    medicationName: z.string().min(1, 'Medication name is required'),
    dosage: z.string().optional(),
    frequency: z.string().optional(),
    reason: z.string().optional(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    isActive: z.boolean().optional().default(true),
});

// Allergy schema
export const allergySchema = z.object({
    allergyType: z.string().min(1, 'Allergy type is required'),
    allergenName: z.string().min(1, 'Allergen name is required'),
    reaction: z.string().optional(),
    severity: z.string().optional(),
});

// Medical history schema
export const medicalHistorySchema = z.object({
    preExistingDiseases: z.string().optional(),
    chronicConditions: z.string().optional(),
    hasPastSurgeries: z.boolean().optional().default(false),
    pastSurgeries: z.string().optional(),
    familyMedicalHistory: z.string().optional(),
});

// Main patient registration schema
export const patientRegistrationSchema = z.object({
    // Personal Details
    title: z.string().optional(),
    firstName: z.string().min(1, 'First name is required').regex(/^[a-zA-Z\s-]+$/, 'First name should only contain letters'),
    lastName: z.string().min(1, 'Last name is required').regex(/^[a-zA-Z\s-]+$/, 'Last name should only contain letters'),
    dateOfBirth: z.string().optional().refine((val) => {
        if (!val) return true;
        const dob = new Date(val);
        const today = new Date();
        return dob <= today;
    }, {
        message: 'Date of birth cannot be in the future'
    }),
    age: z.union([z.string(), z.number()]).optional().refine((val) => {
        if (!val) return true;
        const num = Number(val);
        return !isNaN(num) && num >= 0;
    }, {
        message: 'Age must be 0 or above'
    }), // Accept string or number for age, ensure non-negative
    gender: z.string().min(1, 'Gender is required'),
    bloodGroup: z.string().optional(),
    height: z.string().optional(),
    weight: z.string().optional(),
    patientType: z.string().optional().default('Walk-in'),
    referredBy: z.string().optional(),
    idProofType: z.string().optional(),
    idProofNumber: z.string().optional().refine((val) => !val || /^[a-zA-Z0-9\s-]+$/.test(val), {
        message: 'ID Proof number should contain only letters, numbers, hyphens or spaces'
    }),

    // Contact & Address
    phone: z.string().min(1, 'Phone number is required').regex(/^\d{10}$/, 'Phone number must be exactly 10 digits'),
    alternatePhone: z.string().optional().refine((val) => !val || /^\d{10}$/.test(val), {
        message: 'Alternate phone must be exactly 10 digits'
    }),
    email: z.union([z.string().email('Invalid email address'), z.literal('')]).optional(),
    address: z.string().min(1, 'Address is required'),
    city: z.string().min(1, 'City is required').regex(/^[a-zA-Z\s]+$/, 'City should only contain letters'),
    district: z.string().optional().refine((val) => !val || /^[a-zA-Z0-9\s().\-]+$/.test(val), {
        message: 'District should contain valid characters'
    }),
    state: z.string().min(1, 'State is required').regex(/^[a-zA-Z\s()\-]+$/, 'State should only contain letters'),
    pincode: z.string().optional().refine((val) => !val || /^\d{6}$/.test(val), {
        message: 'Pincode must be exactly 6 digits'
    }),

    // Emergency Contact
    emergencyContactName: z.string().optional(),
    emergencyContactPhone: z.string().optional().refine((val) => !val || /^\d{10}$/.test(val), {
        message: 'Emergency contact phone must be exactly 10 digits'
    }),
    emergencyContactRelation: z.string().optional(),

    // Medical History
    medicalHistory: medicalHistorySchema.optional(),

    // Medications
    medications: z.array(medicationSchema).optional().default([]),

    // Allergies
    allergies: z.array(allergySchema).optional().default([]),

    // Cashier Registration Fee
    registrationFee: z.number().min(0, 'Registration fee cannot be negative').optional(),
});

export type PatientRegistrationFormData = z.infer<typeof patientRegistrationSchema>;
export type MedicationFormData = z.infer<typeof medicationSchema>;
export type AllergyFormData = z.infer<typeof allergySchema>;
export type MedicalHistoryFormData = z.infer<typeof medicalHistorySchema>;
