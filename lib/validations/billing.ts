import { z } from 'zod';

// Bill Item Schema
export const billItemSchema = z.object({
  description: z.string().min(1, 'Description is required'),
  quantity: z.number().int().positive('Quantity must be positive'),
  unitPrice: z.number().nonnegative('Unit price must be non-negative'),
  amount: z.number().nonnegative('Amount must be non-negative'),
});

// OP Bill Schema
export const opBillSchema = z.object({
  visitId: z.string().uuid('Invalid visit ID'),
  items: z.array(billItemSchema).min(1, 'At least one item is required'),
  discountAmount: z.number().nonnegative('Discount cannot be negative').default(0),
  discountPercent: z.number().min(0).max(100).optional(),
  paymentMode: z.enum(['CASH', 'CARD', 'UPI', 'NET_BANKING', 'CHEQUE', 'INSURANCE']).optional(),
});

export type CreateOPBillInput = z.infer<typeof opBillSchema>;

// IP Bill Schema
export const ipBillSchema = z.object({
  admissionId: z.string().uuid('Invalid admission ID'),
  items: z.array(billItemSchema).min(1, 'At least one item is required'),
  discountAmount: z.number().nonnegative('Discount cannot be negative').default(0),
  discountPercent: z.number().min(0).max(100).optional(),
  advancePaid: z.number().nonnegative('Advance cannot be negative').default(0),
  paymentMode: z.enum(['CASH', 'CARD', 'UPI', 'NET_BANKING', 'CHEQUE', 'INSURANCE']).optional(),
});

export type CreateIPBillInput = z.infer<typeof ipBillSchema>;

// Payment Schema
export const paymentSchema = z.object({
  billId: z.string().uuid('Invalid bill ID'),
  billType: z.enum(['OP', 'IP']),
  paymentMode: z.enum(['CASH', 'CARD', 'UPI', 'NET_BANKING', 'CHEQUE', 'INSURANCE']),
  amount: z.number().positive('Amount must be positive'),
  transactionReference: z.string().optional(),
  notes: z.string().optional(),
});

export type CreatePaymentInput = z.infer<typeof paymentSchema>;

// Bill Query Schema
export const billQuerySchema = z.object({
  page: z.string().default('1'),
  limit: z.string().default('20'),
  type: z.enum(['OP', 'IP']).optional(),
  status: z.string().optional(),
  patientId: z.string().uuid().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  search: z.string().optional(),
});

export type BillQueryInput = z.infer<typeof billQuerySchema>;

// Payment Query Schema
export const paymentQuerySchema = z.object({
  page: z.string().default('1'),
  limit: z.string().default('20'),
  from: z.string().optional(),
  to: z.string().optional(),
  mode: z.enum(['CASH', 'CARD', 'UPI', 'NET_BANKING', 'CHEQUE', 'INSURANCE']).optional(),
  type: z.enum(['OP', 'IP']).optional(),
  billId: z.string().uuid().optional(),
});

export type PaymentQueryInput = z.infer<typeof paymentQuerySchema>;

