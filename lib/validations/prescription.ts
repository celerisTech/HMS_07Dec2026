import { z } from 'zod';

export const prescriptionRouteSchema = z.enum([
  'ORAL',
  'IV',
  'IM',
  'SC',
  'TOPICAL',
  'INHALATION',
  'OTHER',
]);

export const prescriptionItemSchema = z.object({
  medicineName: z.string().max(200, 'Medicine name is too long').optional(), // Made optional for initial check
  dosage: z.string().max(100, 'Dosage is too long').optional(),
  route: prescriptionRouteSchema.optional().or(z.literal('')),
  frequency: z.string().max(100, 'Frequency is too long').optional(),
  duration: z.string().max(100, 'Duration is too long').optional(),
  quantity: z.number().or(z.nan()).optional(), // Handle NaN from valueAsNumber
  beforeAfterFood: z.string().max(50, 'Before/After food value is too long').optional().or(z.literal('')),
  instructions: z.string().max(1000, 'Instructions are too long').optional(),
});

export const opPrescriptionSchema = z.object({
  items: z.array(prescriptionItemSchema),
  imageUrl: z.string().optional(),
  generalInstructions: z.string().max(2000, 'General instructions are too long').optional(),
}).superRefine((data, ctx) => {
  // Filter out completely empty items (rows where user didn't type anything)
  const nonEmptyItems = data.items.filter(item => {
    return (item.medicineName && item.medicineName.trim() !== '') ||
      (item.dosage && item.dosage.trim() !== '') ||
      (item.frequency && item.frequency.trim() !== '') ||
      (item.duration && item.duration.trim() !== '') ||
      (item.quantity && !isNaN(item.quantity));
  });

  const hasImage = !!data.imageUrl;

  // Requirement: Either have valid items OR an image
  if (nonEmptyItems.length === 0 && !hasImage) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Please either add medicines or upload a prescription image",
      path: ["items"],
    });
  }

  // Validate individual items
  data.items.forEach((item, index) => {
    const name = item.medicineName?.trim();
    const hasDetails = (item.dosage && item.dosage.trim() !== '') ||
      (item.frequency && item.frequency.trim() !== '') ||
      (item.duration && item.duration.trim() !== '') ||
      (item.quantity && !isNaN(item.quantity) && item.quantity > 0);

    // If item has details but no name, it's invalid
    if (hasDetails && !name) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Medicine name is required",
        path: ["items", index, "medicineName"],
      });
    }

    // If it has a name, it's considered a valid intended entry, so we check if it's empty string (already covered by optional but good to be explicit if we want)
    // Actually if they typed a name, it's fine.
  });
});


export type PrescriptionItemInput = z.infer<typeof prescriptionItemSchema>;
export type OPPrescriptionInput = z.infer<typeof opPrescriptionSchema>;
