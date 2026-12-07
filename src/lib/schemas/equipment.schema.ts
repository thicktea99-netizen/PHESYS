// src/lib/schemas/equipment.schema.ts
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

const equipmentTypeEnum = z.enum(
  ['Power Tool', 'Hand Tool', 'Heavy Plant', 'Lifting Gear', 'Vehicle'],
  { message: 'Select equipment type' }
);

const equipmentStatusEnum = z.enum(
  ['In Service', 'Damaged', 'Under Repair', 'Retired'],
  { message: 'Select status' }
);

export const equipmentSchema = z
  .object({
    name: requiredString('Equipment name is required'),
    type: equipmentTypeEnum,
    serialNumber: optionalString,
    site: optionalString,
    status: equipmentStatusEnum,

    assignedToName: optionalString,
    assignedToRole: optionalString,
    assignedToContact: contactSchema,

    lastInspectionDate: optionalString,
    nextInspectionDue: optionalString,

    notes: optionalString,
  })
  .superRefine((val, ctx) => {
    // Next inspection must be after last inspection when both are present
    if (val.lastInspectionDate && val.nextInspectionDue) {
      const last = new Date(val.lastInspectionDate).getTime();
      const next = new Date(val.nextInspectionDue).getTime();
      if (!Number.isNaN(last) && !Number.isNaN(next) && next <= last) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['nextInspectionDue'],
          message: 'Next inspection must be after last inspection',
        });
      }
    }
  });

export type EquipmentFormInput = z.input<typeof equipmentSchema>;
export type EquipmentFormValues = z.output<typeof equipmentSchema>;