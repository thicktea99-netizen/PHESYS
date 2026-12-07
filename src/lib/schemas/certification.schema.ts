// src/lib/schemas/certification.schema.ts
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

export const certificationSchema = z
  .object({
    personName: requiredString('Person name is required'),
    personRole: optionalString,
    personContact: contactSchema,
    company: optionalString,
    certType: requiredString('Certification type is required'),
    issuingBody: optionalString,
    certificateNo: optionalString,
    issueDate: optionalString,
    expiryDate: optionalString,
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

export type CertificationFormInput = z.input<typeof certificationSchema>;
export type CertificationFormValues = z.output<typeof certificationSchema>;