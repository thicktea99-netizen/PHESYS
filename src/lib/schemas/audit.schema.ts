// src/lib/schemas/audit.schema.ts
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

// --- Auditor row ---
export const auditTeamSchema = z.object({
  id: z.number(),
  name: requiredString('Auditor name is required'),
  role: optionalString,
  contact: contactSchema,
});

// --- Finding row ---
const findingTypeEnum = z.enum(
  ['Non-Conformance', 'Observation', 'Positive Practice'],
  { message: 'Select finding type' }
);

const findingSeverityEnum = z.enum(
  ['Low', 'Medium', 'High', 'Critical'],
  { message: 'Select severity' }
);

const findingStatusEnum = z.enum(
  ['Open', 'In Progress', 'Closed'],
  { message: 'Select status' }
);

export const auditFindingSchema = z.object({
  id: z.number(),
  dbId: z.union([z.string(), z.number()]).optional(), // set once the row exists in the database
  findingType: findingTypeEnum,
  severity: findingSeverityEnum,
  description: requiredString('Description is required'),
  responsiblePerson: optionalString,
  dueDate: optionalString,
  status: findingStatusEnum,
  requiresCapa: z.boolean(),
});

// --- Audit status enum ---
const auditStatusEnum = z.enum(
  ['Open', 'Actions Pending', 'Closed'],
  { message: 'Select status' }
);

// --- Main schema ---
export const auditSchema = z
  .object({
    title: requiredString('Audit title is required'),
    auditType: requiredString('Audit type is required'),
    site: requiredString('Site is required'),
    auditDate: requiredString('Audit date is required'),
    status: auditStatusEnum,
    score: optionalString,
    summary: optionalString,

    auditors: z.array(auditTeamSchema).default([]),
    findings: z.array(auditFindingSchema).default([]),
  })
  .superRefine((val, ctx) => {
    if (val.auditors.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['auditors'],
        message: 'Add at least one auditor',
      });
    }
  });

export type AuditFormInput = z.input<typeof auditSchema>;
export type AuditFormValues = z.output<typeof auditSchema>;
export type AuditTeamValues = z.infer<typeof auditTeamSchema>;
export type AuditFindingValues = z.infer<typeof auditFindingSchema>;