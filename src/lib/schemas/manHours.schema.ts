// src/lib/schemas/manHours.schema.ts
import { z } from 'zod';

const requiredString = (msg: string) => z.string().trim().min(1, msg);

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v === '' ? undefined : v));

// Numbers come from <input type="number"> as strings — parse in the schema
const requiredPositiveNumber = (msg: string) =>
  z
    .string()
    .min(1, msg)
    .transform((v) => Number(v))
    .refine((n) => Number.isFinite(n) && n > 0, { message: msg });

const requiredPositiveInt = (msg: string) =>
  z
    .string()
    .min(1, msg)
    .transform((v) => Number(v))
    .refine((n) => Number.isFinite(n) && Number.isInteger(n) && n > 0, { message: msg });

export const manHoursSchema = z.object({
  date: requiredString('Date is required'),
  project: optionalString,
  site: requiredString('Site is required'),
  contractor: optionalString,
  personnelCount: requiredPositiveInt('Personnel count must be a whole number greater than 0'),
  hoursWorked: requiredPositiveNumber('Hours worked must be a number greater than 0'),
  activity: optionalString,
  notes: optionalString,
});

export type ManHoursFormInput = z.input<typeof manHoursSchema>;
export type ManHoursFormValues = z.output<typeof manHoursSchema>;