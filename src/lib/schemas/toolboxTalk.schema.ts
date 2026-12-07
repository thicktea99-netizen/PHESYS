// src/lib/schemas/toolboxTalk.schema.ts
import { z } from 'zod';

// --- Reusable field rules ---
const requiredString = (msg: string) => z.string().trim().min(1, msg);

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v === '' ? undefined : v));

// Numeric field that arrives from an <input type="number"> as string
const optionalInt = z
  .string()
  .optional()
  .transform((v) => (v === undefined || v.trim() === '' ? undefined : Number(v)))
  .refine((v) => v === undefined || Number.isFinite(v), { message: 'Must be a number' })
  .refine((v) => v === undefined || v >= 0, { message: 'Cannot be negative' });

// --- Dynamic list item schemas ---
export const hazardSchema = z.object({
  id: z.number(), // local-only UI key (Date.now()), never sent to Supabase
  hazard: requiredString('Hazard description is required'),
  control: requiredString('Control measure is required'),
  ppe: optionalString,
});

export const actionSchema = z.object({
  id: z.number(), // local-only UI key
  action: requiredString('Action is required'),
  responsible: optionalString,
  dueDate: optionalString, // "YYYY-MM-DD" or undefined
  status: z.enum(['open', 'closed']).default('open'),
});

// --- Main form schema ---
export const toolboxTalkSchema = z.object({
  // Core
  topic: requiredString('Topic is required'),
  site: requiredString('Site is required'),
  area: optionalString,
  date: requiredString('Date is required'),
  time: requiredString('Time is required'),
  duration: optionalInt,
  language: optionalString,
  category: optionalString,
  specificTask: optionalString,
  siteCondition: optionalString,

  // Presenter
  presenterName: requiredString('Presenter name is required'),
  presenterRole: optionalString,
  presenterContact: z
    .string()
    .optional()
    .refine((v) => !v || /^\d{10}$/.test(v), { message: 'Contact must be exactly 10 digits' }),

  // Engagement
  workerConcerns: optionalString,
  attendeeCount: optionalInt,

  // Dynamic arrays
  hazards: z.array(hazardSchema).default([]),
  actions: z.array(actionSchema).default([]),
});

// Types exported for the form + insert payload
export type ToolboxTalkFormInput = z.input<typeof toolboxTalkSchema>;

export type ToolboxTalkFormValues = z.output<typeof toolboxTalkSchema>;

export type ToolboxTalkHazard = z.infer<typeof hazardSchema>;
export type ToolboxTalkAction = z.infer<typeof actionSchema>;