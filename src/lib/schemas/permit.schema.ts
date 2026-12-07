// src/lib/schemas/permit.schema.ts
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

// --- Dynamic hazard item ---
export const permitHazardSchema = z.object({
  id: z.number(),
  hazard: optionalString,
  consequence: optionalString,
  control: optionalString,
});

// --- Enums ---
const approvalStatusEnum = z.enum(['Pending', 'Approved', 'Rejected'], {
  message: 'Select approval status',
});

const permitStatusEnum = z.enum(['Active', 'Suspended', 'Cancelled', 'Closed'], {
  message: 'Select permit status',
});

// --- Main schema ---
export const permitSchema = z
  .object({
    // 1. Administration
    permitType: requiredString('Permit type is required'),
    crossReference: optionalString,
    contractor: optionalString,
    supervisorName: optionalString,
    supervisorContact: contactSchema,
    totalHeadcount: optionalInt,

    // 2. Task & Location
    site: requiredString('Site is required'),
    area: optionalString,
    workDescription: requiredString('Work description is required'),

    // 3. Hazards & SIMOPs
    hazards: z.array(permitHazardSchema).default([]),
    simopsRequired: z.boolean(),
    simopsTime: optionalString,
    simopsPhysical: optionalString,
    simopsJoint: optionalString,
    simopsSupervisor: optionalString,

    // 4. Emergency Preparedness
    assemblyPoint: optionalString,
    hospital: optionalString,
    emergencyContact: optionalString,
    rescuePlan: z.boolean(),
    firstAider: z.boolean(),

    // 5. Authorization — Issuing Officer
    issuerName: requiredString('Issuing officer name is required'),
    issuerRole: optionalString,
    issuerCompany: optionalString,
    issuerContact: contactSchema,

    // 5. Authorization — Receiving Party
    receiverName: requiredString('Receiving party name is required'),
    receiverRole: optionalString,
    receiverCompany: optionalString,
    receiverContact: contactSchema,

    // 5. Authorization — Approving Party
    approverName: optionalString,
    approverRole: optionalString,
    approverCompany: optionalString,
    approverContact: contactSchema,
    approvalStatus: approvalStatusEnum,

    // 6. Validity & Status
    validFrom: requiredString('Valid From is required'),
    validTo: requiredString('Valid To is required'),
    status: permitStatusEnum,
    statusNotes: optionalString,

    // 7. Closure & Handback
    workStatus: optionalString,
    handbackName: optionalString,
    handbackRole: optionalString,
    handbackDate: optionalString,
    acceptedName: optionalString,
    acceptedRole: optionalString,
    acceptedDate: optionalString,
    closureNotes: optionalString,
  })
  .superRefine((val, ctx) => {
    // Valid To must be after Valid From
    if (val.validFrom && val.validTo) {
      const from = new Date(val.validFrom).getTime();
      const to = new Date(val.validTo).getTime();
      if (!Number.isNaN(from) && !Number.isNaN(to) && to <= from) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['validTo'],
          message: 'Valid To must be after Valid From',
        });
      }
    }

    // Status notes required when Suspended or Cancelled
    if (
      (val.status === 'Suspended' || val.status === 'Cancelled') &&
      (!val.statusNotes || val.statusNotes.trim() === '')
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['statusNotes'],
        message: `Reason is required when status is ${val.status}`,
      });
    }
  });

export type PermitFormInput = z.input<typeof permitSchema>;
export type PermitFormValues = z.output<typeof permitSchema>;
export type PermitHazardValues = z.infer<typeof permitHazardSchema>;