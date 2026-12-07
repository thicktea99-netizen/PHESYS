// src/lib/schemas/incident.schema.ts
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

// --- Child list schemas ---
export const victimSchema = z.object({
  id: z.number(),
  name: optionalString,
  role: optionalString,
  contact: contactSchema,
});

export const witnessSchema = z.object({
  id: z.number(),
  name: optionalString,
  contact: contactSchema,
  statement: optionalString,
});

export const incidentPhotoSchema = z.object({
  id: z.number(),
  caption: optionalString,
});

// --- Type-specific detail schemas (all optional; populated only for relevant incident types) ---
export const firstAidLtiSchema = z.object({
  injuryClassification: optionalString,
  bodyPartAffected: optionalString,
  treatmentGiven: optionalString,
  lostTimeDays: z
    .number()
    .int()
    .min(0, 'Cannot be negative')
    .optional(),
});

export const fatalitySchema = z.object({
  nextOfKinNotified: optionalString,
  authorityNotified: optionalString,
  causeOfDeath: optionalString,
});

export const vehicleSchema = z.object({
  vehicleAffiliation: optionalString,
  vehicleType: optionalString,
  vehicleLicensePlate: optionalString,
  vehicleMotion: optionalString,
  vehicleIncidentType: optionalString,
  driverName: optionalString,
  driverLicenseNo: optionalString,
});

export const propertySchema = z.object({
  equipmentType: optionalString,
  equipmentOwner: optionalString,
  damageType: optionalString,
  damageDescription: optionalString,
});

export const environmentalSchema = z.object({
  substanceReleased: optionalString,
  estimatedQuantity: z
    .number()
    .min(0, 'Cannot be negative')
    .optional(),
  quantityUnit: optionalString,
  containmentStatus: optionalString,
});

export const occupationalIllnessSchema = z.object({
  illnessCategory: optionalString,
  suspectedCause: optionalString,
  diagnosedBy: optionalString,
  reportableToRegulator: optionalString,
});

// --- Main schema ---
const incidentTypeEnum = z.enum([
  'near-miss',
  'first-aid',
  'lti',
  'fatality',
  'vehicle',
  'property',
  'environmental',
  'occupational-illness',
], {message: 'Select from the dropdown'});

const severityEnum = z.enum(['low', 'medium', 'high', 'critical', 'catastrophic'], {message: 'Select severity level'});

export const incidentSchema = z
  .object({
    // Core
    reporterName: requiredString('Reporter name is required'),
    reporterRole: optionalString,
    incidentType: incidentTypeEnum,
    severity: severityEnum,
    date: requiredString('Date of occurrence is required'),
    time: requiredString('Time of occurrence is required'),
    description: requiredString('Description is required'),

    // Location & people
    site: requiredString('Site is required'),
    area: requiredString('Area / location is required'),
    involvedItem: optionalString,
    activity: optionalString,

    // Actions
    immediateAction: requiredString('Immediate action is required'),
    reportedToRegulator: z.enum(['no', 'yes', 'pending']),
    regulatorTime: optionalString,
    regulatorRef: optionalString,

    // Dynamic lists
    victims: z.array(victimSchema).default([]),
    witnesses: z.array(witnessSchema).default([]),
    photos: z.array(incidentPhotoSchema).default([]),

    // Type-specific detail blocks (all optional — used conditionally)
    firstAidLti: firstAidLtiSchema.optional(),
    fatality: fatalitySchema.optional(),
    vehicle: vehicleSchema.optional(),
    property: propertySchema.optional(),
    environmental: environmentalSchema.optional(),
    occupationalIllness: occupationalIllnessSchema.optional(),
  })
  .superRefine((val, ctx) => {
    // Fatality → severity must be catastrophic
    if (val.incidentType === 'fatality' && val.severity !== 'catastrophic') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['severity'],
        message: 'Fatality incidents must be Catastrophic severity',
      });
    }

    // If reported to regulator = yes, regulatorTime must be present
    if (val.reportedToRegulator === 'yes' && !val.regulatorTime) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['regulatorTime'],
        message: 'Regulator notified time is required when reported',
      });
    }
  });

export type IncidentFormInput = z.input<typeof incidentSchema>;
export type IncidentFormValues = z.output<typeof incidentSchema>;

export type VictimValues = z.infer<typeof victimSchema>;
export type WitnessValues = z.infer<typeof witnessSchema>;
export type IncidentPhotoValues = z.infer<typeof incidentPhotoSchema>;