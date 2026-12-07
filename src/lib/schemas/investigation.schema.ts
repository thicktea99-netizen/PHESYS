// src/lib/schemas/investigation.schema.ts
import { z } from 'zod';

const requiredString = (msg: string) => z.string().trim().min(1, msg);

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v === '' ? undefined : v));

const methodEnum = z.enum(
  ['5 Whys', 'Fishbone (Ishikawa)', 'ICAM', 'TapRooT', 'Other'],
  { message: 'Select investigation method' }
);

const statusEnum = z.enum(['Open', 'Closed'], {
  message: 'Select status',
});

export const investigationSchema = z.object({
  methodUsed: methodEnum,
  investigatorName: requiredString('Investigator name is required'),
  investigatorRole: optionalString,
  investigationDate: requiredString('Investigation date is required'),

  immediateCause: optionalString,
  rootCause: requiredString('Root cause is required'),
  contributingFactors: optionalString,

  correctiveActions: optionalString,
  findingsSummary: optionalString,

  status: statusEnum,
});

export type InvestigationFormInput = z.input<typeof investigationSchema>;
export type InvestigationFormValues = z.output<typeof investigationSchema>;