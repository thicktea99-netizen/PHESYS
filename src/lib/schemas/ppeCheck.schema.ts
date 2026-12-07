// src/lib/schemas/ppeCheck.schema.ts
import { z } from 'zod';

const requiredString = (msg: string) => z.string().trim().min(1, msg);

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v === '' ? undefined : v));

// Each dynamic item line (text/number fields only — File stays outside zod)
export const ppeLineSchema = z.object({
  id: z.number(), // local UI key only, stripped before insert
  category: requiredString('PPE category is required'),
  condition: z.enum(['Compliant', 'Damaged', 'Quarantined']),
  quantity: z.number().int().min(0, 'Cannot be negative'),
  nonCompliant: z.number().int().min(0, 'Cannot be negative'),
  action: optionalString,
  notes: optionalString, // kept for DB compat; UI has no input yet
});

export const ppeCheckSchema = z.object({
  // Inspector
  checkedBy: requiredString('Inspector name is required'),
  inspectorRole: optionalString,
  inspectorContact: z
    .string()
    .optional()
    .refine((v) => !v || /^\d{10}$/.test(v), { message: 'Contact must be exactly 10 digits' }),
  date: requiredString('Date is required'),

  // Check details
  checkType: requiredString('Check type is required'),
  site: requiredString('Site is required'),
  area: optionalString,
  overallNotes: optionalString,

  // Dynamic lines
  lines: z.array(ppeLineSchema).default([]),
});

export type PpeCheckFormInput = z.input<typeof ppeCheckSchema>;
export type PpeCheckFormValues = z.output<typeof ppeCheckSchema>;
export type PpeLineValues = z.infer<typeof ppeLineSchema>;