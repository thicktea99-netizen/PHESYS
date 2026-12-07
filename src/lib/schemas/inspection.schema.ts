// src/lib/schemas/inspection.schema.ts
import { z } from 'zod';

const requiredString = (msg: string) => z.string().trim().min(1, msg);

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v === '' ? undefined : v));

const contactSchema = z
  .string()
  .optional()
  .refine((v) => !v || /^\d{10}$/.test(v), { message: 'Contact must be exactly 10 digits' });

// --- Finding photo (file blob excluded; caption only) ---
export const findingPhotoSchema = z.object({
  id: z.number(),
  caption: optionalString,
});

// --- Finding ---
const severityEnum = z.enum(
  ['Low', 'Medium', 'High', 'Critical', 'Catastrophic'],
  { message: 'Select severity' }
);

export const findingSchema = z.object({
  id: z.number(),
  findingType: requiredString('Finding type is required'),
  severity: severityEnum,
  description: requiredString('Description is required'),
  immediateAction: optionalString,
  requiresCapa: z.boolean(),
  photos: z.array(findingPhotoSchema).default([]),
});

// --- Main inspection schema ---
export const inspectionSchema = z.object({
  inspectorName: requiredString('Inspector name is required'),
  inspectorRole: optionalString,
  inspectorContact: contactSchema,

  date: requiredString('Date is required'),
  time: requiredString('Time is required'),

  inspectionType: requiredString('Inspection type is required'),
  site: requiredString('Site is required'),
  area: optionalString,
  weather: optionalString,
  overallNotes: optionalString,

  findings: z.array(findingSchema).default([]),
});

export type InspectionFormInput = z.input<typeof inspectionSchema>;
export type InspectionFormValues = z.output<typeof inspectionSchema>;
export type FindingValues = z.infer<typeof findingSchema>;
export type FindingPhotoValues = z.infer<typeof findingPhotoSchema>;