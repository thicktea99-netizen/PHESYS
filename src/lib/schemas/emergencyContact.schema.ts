// src/lib/schemas/emergencyContact.schema.ts
import { z } from 'zod';

const requiredString = (msg: string) => z.string().trim().min(1, msg);

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v === '' ? undefined : v));

// Emergency numbers: digits only, any length (112, 999, 0244123456, etc.)
const phoneSchema = (msg: string) =>
  z
    .string()
    .trim()
    .min(1, msg)
    .refine((v) => /^\d+$/.test(v), { message: 'Must contain only digits' });

const optionalPhoneSchema = z
  .string()
  .optional()
  .refine((v) => !v || /^\d+$/.test(v), { message: 'Must contain only digits' });

const serviceTypeEnum = z.enum(
  [
    'General Emergency',
    'Fire Service',
    'Police',
    'Ambulance / Medical',
    'Hospital',
    'Internal Contact',
    'External Authority',
  ],
  { message: 'Select service type' }
);

const categoryEnum = z.enum(
  [
    'Site Management',
    'HSE Team',
    'First Aid',
    'Fire Warden',
    'Client Representative',
    'External Authority',
    'Hospital',
    'General Emergency',
    'Other',
  ],
  { message: 'Select category' }
);

export const emergencyContactSchema = z.object({
  name: requiredString('Name / Service is required'),
  role: optionalString,
  company: optionalString,
  serviceType: serviceTypeEnum,
  category: categoryEnum,
  site: optionalString,
  primaryContact: phoneSchema('Primary contact is required'),
  alternativeContact: optionalPhoneSchema,
  notes: optionalString,
});

export type EmergencyContactFormInput = z.input<typeof emergencyContactSchema>;
export type EmergencyContactFormValues = z.output<typeof emergencyContactSchema>;