// src/lib/schemas/hazard.schema.ts
import { z } from 'zod';

const requiredString = (msg: string) => z.string().trim().min(1, msg);

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v === '' ? undefined : v));

// Photo entry — file blob excluded (lives in Record<number, File> in the component)
export const hazardPhotoSchema = z.object({
  id: z.number(),
  caption: optionalString,
});

export const hazardSchema = z
  .object({
    observerName: requiredString('Observer name is required'),
    observerRole: optionalString,

    entryType: z.enum(
      ['Hazard', 'Unsafe Act', 'Unsafe Condition', 'Positive Observation'],
      { message: 'Select an entry type' }
    ),
    dateObserved: requiredString('Date observed is required'),
    site: requiredString('Site is required'),
    area: optionalString,
    description: requiredString('Description is required'),

    likelihood: z.number().int().min(1).max(5),
    consequence: z.number().int().min(1).max(5),

    immediateAction: optionalString,
    requiresCapa: z.boolean(),

    photos: z.array(hazardPhotoSchema).default([]),
  })
  .superRefine((val, ctx) => {
    // Risk fields only required when NOT a positive observation
    if (val.entryType !== 'Positive Observation') {
      if (!val.likelihood || val.likelihood < 1 || val.likelihood > 5) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['likelihood'],
          message: 'Likelihood must be between 1 and 5',
        });
      }
      if (!val.consequence || val.consequence < 1 || val.consequence > 5) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['consequence'],
          message: 'Consequence must be between 1 and 5',
        });
      }
    }
  });

export type HazardFormInput = z.input<typeof hazardSchema>;
export type HazardFormValues = z.output<typeof hazardSchema>;
export type HazardPhotoValues = z.infer<typeof hazardPhotoSchema>;