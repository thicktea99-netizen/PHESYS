import { replaceRows, unwrap, type RowId } from './dbHelpers';
import type { RiskAssessmentFormValues } from './schemas/riskAssessment.schema';

export async function saveJsaSteps(
  db: any,
  assessmentId: RowId,
  steps: NonNullable<RiskAssessmentFormValues['steps']>,
  onStepSaved: (index: number, dbId: RowId) => void,
) {
  const existing: { id: RowId }[] =
    unwrap(await db.from('ra_steps').select('id').eq('assessment_id', assessmentId)) ?? [];
  const kept = new Set<RowId>();

  for (const [index, step] of steps.entries()) {
    const row = { step_number: index + 1, step_description: step.step_description };
    let stepId = step.dbId;

    if (stepId !== undefined) {
      unwrap(await db.from('ra_steps').update(row).eq('id', stepId));
    } else {
      const created: any = unwrap(
        await db.from('ra_steps').insert([{ ...row, assessment_id: assessmentId }]).select().single(),
      );
      stepId = created.id as RowId;
      onStepSaved(index, stepId); // a retry updates this step instead of adding it again
    }
    kept.add(stepId);

    await replaceRows(db, 'ra_hazards', 'step_id', stepId, step.hazards.map((h) => ({
      step_id: stepId,
      hazard_description: h.hazard_description,
      consequence: h.consequence ?? null,
      initial_controls: h.initial_controls ?? null,
    })));
  }

  // Only now remove the steps the user deleted
  const removed = existing.map((s) => s.id).filter((id) => !kept.has(id));
  if (removed.length > 0) {
    unwrap(await db.from('ra_hazards').delete().in('step_id', removed));
    unwrap(await db.from('ra_steps').delete().in('id', removed));
  }
}

export async function saveRamsHazards(
  db: any,
  assessmentId: RowId,
  hazards: NonNullable<RiskAssessmentFormValues['hazards']>,
) {
  const existing: { id: RowId }[] =
    unwrap(await db.from('ra_steps').select('id').eq('assessment_id', assessmentId).limit(1)) ?? [];
  let stepId = existing[0]?.id;

  if (stepId === undefined) {
    const created: any = unwrap(await db.from('ra_steps')
      .insert([{ assessment_id: assessmentId, step_number: 1, step_description: 'Overall Task Hazards' }])
      .select().single());
    stepId = created.id as RowId;
  }

  await replaceRows(db, 'ra_hazards', 'step_id', stepId, hazards.map((h) => ({
    step_id: stepId,
    hazard_description: h.hazard_description,
    who_harmed: h.who_harmed ?? null,
    consequence: h.consequence ?? null,
    initial_likelihood: h.initial_likelihood,
    initial_consequence: h.initial_consequence,
    initial_risk: h.initial_likelihood * h.initial_consequence,
    initial_controls: h.initial_controls ?? null,
    residual_likelihood: h.residual_likelihood,
    residual_consequence: h.residual_consequence,
    residual_risk: h.residual_likelihood * h.residual_consequence,
    additional_controls: h.additional_controls ?? null,
    responsible_person: h.responsible_person ?? null,
    target_date: h.target_date ?? null,
  })));
}
