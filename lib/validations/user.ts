import { z } from 'zod';

export const userRoleEnum = z.enum(['DOCTOR', 'EMPLOYEE', 'ADMIN', 'CASHIER']);

export const registerUserSchema = z.object({
    username: z.string().trim().min(3, 'Username must be at least 3 characters').max(50),
    password: z.string().min(6, 'Password must be at least 6 characters').max(100),
    role: userRoleEnum,
    privilege: z.string().optional(),
    fullName: z.string().trim().max(100).optional(),
    email: z.string().trim().email('Invalid email address').optional().or(z.literal('')),
    phone: z.string().trim().max(20).optional(),
    branch: z.string().trim().max(100).optional(),
    permissions: z.union([z.string(), z.record(z.any()), z.array(z.any())]).optional(),
});

export const signupUserSchema = z.object({
    username: z.string().trim().min(3, 'Username must be at least 3 characters').max(50),
    password: z.string().min(6, 'Password must be at least 6 characters').max(100),
    confirmPassword: z.string().min(6),
    email: z.string().trim().email('Invalid email address').optional().or(z.literal('')),
    role: userRoleEnum.optional().default('EMPLOYEE'),
}).refine(data => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword']
});

export const updateUserSchema = z.object({
    username: z.string().trim().min(3).max(50).optional(),
    password: z.string().min(6, 'Password must be at least 6 characters').max(100).optional(),
    role: userRoleEnum.optional(),
    privilege: z.string().optional(),
    fullName: z.string().trim().max(100).optional(),
    email: z.string().trim().email('Invalid email address').optional().or(z.literal('')).nullable(),
    phone: z.string().trim().max(20).optional().nullable(),
    branch: z.string().trim().max(100).optional().nullable(),
    permissions: z.union([z.string(), z.record(z.any()), z.array(z.any())]).optional().nullable(),
    isActive: z.boolean().optional(),
});
