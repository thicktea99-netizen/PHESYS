// src/lib/schemas/compliance.schema.ts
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

const optionalInt = z
  .string()
  .optional()
  .transform((v) => (v === undefined || v.trim() === '' ? undefined : Number(v)))
  .refine((v) => v === undefined || Number.isFinite(v), { message: 'Must be a number' })
  .refine((v) => v === undefined || Number.isInteger(v), { message: 'Must be a whole number' })
  .refine((v) => v === undefined || v >= 0, { message: 'Cannot be negative' });

export const complianceSchema = z
  .object({
    obligationName: requiredString('Obligation name is required'),
    type: requiredString('Type is required'),
    category: requiredString('Category is required'),
    authority: optionalString,
    authorityContact: contactSchema,
    referenceNumber: optionalString,

    site: optionalString,
    responsiblePerson: optionalString,
    responsiblePersonRole: optionalString,
    responsiblePersonContact: contactSchema,

    issueDate: optionalString,
    expiryDate: optionalString,
    renewalLeadDays: optionalInt,

    notes: optionalString,
  })
  .superRefine((val, ctx) => {
    if (val.issueDate && val.expiryDate) {
      const issue = new Date(val.issueDate).getTime();
      const expiry = new Date(val.expiryDate).getTime();
      if (!Number.isNaN(issue) && !Number.isNaN(expiry) && expiry <= issue) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['expiryDate'],
          message: 'Expiry date must be after issue date',
        });
      }
    }
  });

export type ComplianceFormInput = z.input<typeof complianceSchema>;
export type ComplianceFormValues = z.output<typeof complianceSchema>;