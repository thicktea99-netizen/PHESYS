// src/lib/schemas/trainingSession.schema.ts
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

const optionalNumber = z
  .string()
  .optional()
  .transform((v) => (v === undefined || v.trim() === '' ? undefined : Number(v)))
  .refine((v) => v === undefined || Number.isFinite(v), { message: 'Must be a number' })
  .refine((v) => v === undefined || v >= 0, { message: 'Cannot be negative' });

export const trainingSessionSchema = z.object({
  title: requiredString('Title is required'),
  trainingType: optionalString,
  site: optionalString,
  date: requiredString('Date is required'),
  durationHours: optionalNumber,
  trainerName: optionalString,
  trainerContact: contactSchema,
  attendeeCount: optionalInt,
  certificateIssued: z.boolean(),
  topicsCovered: optionalString,
});

export type TrainingSessionFormInput = z.input<typeof trainingSessionSchema>;
export type TrainingSessionFormValues = z.output<typeof trainingSessionSchema>;