// src/lib/schemas/drill.schema.ts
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

// Number from <input type="number"> as string → parsed, non-negative integer
const optionalInt = z
  .string()
  .optional()
  .transform((v) => (v === undefined || v.trim() === '' ? undefined : Number(v)))
  .refine((v) => v === undefined || Number.isFinite(v), { message: 'Must be a number' })
  .refine((v) => v === undefined || Number.isInteger(v), { message: 'Must be a whole number' })
  .refine((v) => v === undefined || v >= 0, { message: 'Cannot be negative' });

// --- Personnel row ---
export const drillPersonnelSchema = z.object({
  id: z.number(),
  role: requiredString('Role is required'),
  name: requiredString('Name is required'),
  contact: contactSchema,
});

// --- Enums ---
const drillStatusEnum = z.enum(['Planned', 'Completed', 'Cancelled'], {
  message: 'Select status',
});

// --- Main schema ---
export const drillSchema = z.object({
  drillType: requiredString('Drill type is required'),
  site: requiredString('Site is required'),
  area: optionalString,
  date: requiredString('Date is required'),
  time: requiredString('Time is required'),
  duration: optionalInt,

  totalParticipants: optionalInt,
  status: drillStatusEnum,
  participantsNotes: optionalString,
  scenarioDescription: optionalString,

  personnel: z.array(drillPersonnelSchema).default([]),

  findings: optionalString,
  correctiveActions: optionalString,
  requiresCapa: z.boolean(),
});

export type DrillFormInput = z.input<typeof drillSchema>;
export type DrillFormValues = z.output<typeof drillSchema>;
export type DrillPersonnelValues = z.infer<typeof drillPersonnelSchema>;