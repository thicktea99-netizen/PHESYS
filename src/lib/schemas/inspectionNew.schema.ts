// src/lib/schemas/inspectionNew.schema.ts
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

// --- Photo (file blobs live in side-state; only id + caption in schema) ---
export const responsePhotoSchema = z.object({
  id: z.number(),
  caption: optionalString,
});

// --- Checklist response ---
const questionTypeEnum = z.enum(['yes_no', 'pass_fail', 'rating', 'numeric', 'text']);

export const checklistResponseSchema = z.object({
  id: z.number(),                     // local UI key
  item_order: z.number().int(),
  question_text: requiredString('Question text is required'),
  question_type: questionTypeEnum,
  is_required: z.boolean(),
  answer: optionalString,
  notes: optionalString,
  capa_id: optionalString,             // set after successful immediate CAPA creation
  photos: z.array(responsePhotoSchema).default([]),
});

// --- Finding photo ---
export const findingPhotoSchema = z.object({
  id: z.number(),
  caption: optionalString,
});

// --- Finding ---
const severityEnum = z.enum(['Low', 'Medium', 'High', 'Critical', 'Catastrophic']);

export const findingSchema = z.object({
  id: z.number(),
  findingType: requiredString('Finding type is required'),
  description: requiredString('Description is required'),
  severity: severityEnum,
  immediateAction: optionalString,
  requiresCapa: z.boolean(),
  capa_id: optionalString,
  photos: z.array(findingPhotoSchema).default([]),
});

// --- Main inspection schema ---
export const inspectionNewSchema = z
  .object({
    // Inspector
    inspectorName: requiredString('Inspector name is required'),
    inspectorRole: optionalString,
    inspectorContact: contactSchema,

    // Details
    inspectionType: requiredString('Inspection type is required'),
    templateId: optionalString,
    site: requiredString('Site is required'),
    area: optionalString,
    date: requiredString('Date is required'),
    time: requiredString('Time is required'),
    weather: optionalString,

    // Checklist responses
    responses: z.array(checklistResponseSchema).default([]),

    // Free-form findings
    findings: z.array(findingSchema).default([]),

    // Wrap-up
    overallNotes: optionalString,
    inspectionLevelCapaId: optionalString,
  })
  .superRefine((val, ctx) => {
    // Every required question must have a non-empty answer
    val.responses.forEach((r, i) => {
      if (r.is_required && (!r.answer || r.answer.trim() === '')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['responses', i, 'answer'],
          message: 'This question is required',
        });
      }
    });

    // Rating answers must be 1–5
    val.responses.forEach((r, i) => {
      if (r.question_type === 'rating' && r.answer) {
        const n = Number(r.answer);
        if (!Number.isInteger(n) || n < 1 || n > 5) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['responses', i, 'answer'],
            message: 'Rating must be 1 to 5',
          });
        }
      }
    });

    // Numeric answers must be numbers
    val.responses.forEach((r, i) => {
      if (r.question_type === 'numeric' && r.answer) {
        if (!Number.isFinite(Number(r.answer))) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['responses', i, 'answer'],
            message: 'Must be a number',
          });
        }
      }
    });
  });

export type InspectionNewFormInput = z.input<typeof inspectionNewSchema>;
export type InspectionNewFormValues = z.output<typeof inspectionNewSchema>;
export type ChecklistResponseValues = z.infer<typeof checklistResponseSchema>;
export type FindingValues = z.infer<typeof findingSchema>;