// src/lib/schemas/contractor.schema.ts
import { z } from 'zod';

const requiredString = (msg: string) => z.string().trim().min(1, msg);

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v === '' ? undefined : v));

// 10-digit phone (optional)
const optionalPhone = z
  .string()
  .optional()
  .refine((v) => !v || /^\d{10}$/.test(v), { message: 'Phone must be exactly 10 digits' });

// Email (optional, basic validation)
const optionalEmail = z
  .string()
  .optional()
  .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
    message: 'Enter a valid email address',
  });

// Number from input type="number" — optional, non-negative
const optionalNumber = z
  .string()
  .optional()
  .transform((v) => (v === undefined || v.trim() === '' ? undefined : Number(v)))
  .refine((v) => v === undefined || Number.isFinite(v), { message: 'Must be a number' })
  .refine((v) => v === undefined || v >= 0, { message: 'Cannot be negative' });

const optionalInt = z
  .string()
  .optional()
  .transform((v) => (v === undefined || v.trim() === '' ? undefined : Number(v)))
  .refine((v) => v === undefined || Number.isFinite(v), { message: 'Must be a number' })
  .refine((v) => v === undefined || Number.isInteger(v), { message: 'Must be a whole number' })
  .refine((v) => v === undefined || v >= 0, { message: 'Cannot be negative' });

// --- Contractor audit (one row in contractor_audits) ---
export const contractorAuditSchema = z.object({
  auditDate: requiredString('Audit date is required'),
  score: optionalNumber,
  remarks: optionalString,
});

// --- Main contractor schema ---
export const contractorSchema = z.object({
  // Identity
  companyName: requiredString('Company name is required'),
  companyType: requiredString('Company type is required'),
  scopeOfWork: optionalString,

  // HSE contact
  hseContactPerson: optionalString,
  hseContact: optionalPhone,
  hseContactEmail: optionalEmail,

  // Prequalification
  prequalificationStatus: optionalString,
  registrationDate: optionalString,
  hsePlanSubmitted: z.boolean(),

  // Insurance
  insuranceDetails: optionalString,
  insuranceExpiry: optionalString,

  // Site presence
  workersOnSite: optionalInt,

  // Notes
  remarks: optionalString,
});

export type ContractorFormInput = z.input<typeof contractorSchema>;
export type ContractorFormValues = z.output<typeof contractorSchema>;

export type ContractorAuditFormInput = z.input<typeof contractorAuditSchema>;
export type ContractorAuditFormValues = z.output<typeof contractorAuditSchema>;