// src/lib/schemas/riskAssessment.schema.ts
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

export const jsaHazardSchema = z.object({
  id: z.number(),
  hazard_description: requiredString('Hazard description is required'),
  consequence: optionalString,
  initial_controls: optionalString,
});

export const jsaStepSchema = z.object({
  id: z.number(),
  dbId: z.union([z.string(), z.number()]).optional(), // set once the row exists in the database
  step_number: z.number().int(),
  step_description: requiredString('Step description is required'),
  hazards: z.array(jsaHazardSchema).default([]),
});

const riskScore = z.number().int().min(1).max(5);

export const ramsHazardSchema = z.object({
  id: z.number(),
  hazard_description: requiredString('Hazard description is required'),
  who_harmed: optionalString,
  consequence: optionalString,
  initial_likelihood: riskScore,
  initial_consequence: riskScore,
  initial_controls: optionalString,
  residual_likelihood: riskScore,
  residual_consequence: riskScore,
  additional_controls: optionalString,
  responsible_person: optionalString,
  target_date: optionalString,
});

const assessmentTypeEnum = z.enum(['JSA', 'RAMS'], {
  message: 'Select assessment type',
});

const assessmentStatusEnum = z.enum(['Draft', 'Approved', 'Expired'], {
  message: 'Select status',
});

export const riskAssessmentSchema = z
  .object({
    assessmentType: assessmentTypeEnum,
    taskName: requiredString('Task name is required'),
    site: requiredString('Site is required'),
    locationDetail: optionalString,
    assessorName: requiredString('Assessor name is required'),
    assessorRole: optionalString,
    assessorContact: contactSchema,
    dateOfAssessment: requiredString('Date of assessment is required'),
    reviewDate: optionalString,
    status: assessmentStatusEnum,
    steps: z.array(jsaStepSchema).default([]),
    hazards: z.array(ramsHazardSchema).default([]),
  })
  .superRefine((val, ctx) => {
    if (val.dateOfAssessment && val.reviewDate) {
      const assessment = new Date(val.dateOfAssessment).getTime();
      const review = new Date(val.reviewDate).getTime();
      if (!Number.isNaN(assessment) && !Number.isNaN(review) && review <= assessment) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['reviewDate'],
          message: 'Review date must be after assessment date',
        });
      }
    }
  });

export type RiskAssessmentFormInput = z.input<typeof riskAssessmentSchema>;
export type RiskAssessmentFormValues = z.output<typeof riskAssessmentSchema>;
export type JsaHazardValues = z.infer<typeof jsaHazardSchema>;
export type JsaStepValues = z.infer<typeof jsaStepSchema>;
export type RamsHazardValues = z.infer<typeof ramsHazardSchema>;