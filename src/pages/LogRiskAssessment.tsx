// src/pages/LogRiskAssessment.tsx
import { useState, useEffect } from 'react';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { Link, useSearchParams, useParams, useNavigate } from 'react-router-dom';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '../lib/supabase';
import { riskAssessmentSchema, type RiskAssessmentFormInput, type RiskAssessmentFormValues } from '../lib/schemas/riskAssessment.schema';
import '../styles/Forms.css';
import '../styles/LogInspection.css';
import '../styles/RiskAssessment.css';

import LoadingState from '../components/LoadingState';

const emptyJsaHazard = () => ({ id: Date.now(), hazard_description: '', consequence: '', initial_controls: '' });
const emptyStep = (stepNumber: number) => ({
  id: Date.now(),
  step_number: stepNumber,
  step_description: '',
  hazards: [],
});
const emptyRamsHazard = () => ({
  id: Date.now(),
  hazard_description: '',
  who_harmed: '',
  consequence: '',
  initial_likelihood: 3,
  initial_consequence: 3,
  initial_controls: '',
  residual_likelihood: 1,
  residual_consequence: 3,
  additional_controls: '',
  responsible_person: '',
  target_date: '',
});

export default function LogRiskAssessment() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const urlType = (searchParams.get('type') || 'JSA') as 'JSA' | 'RAMS';
  const [sitesList, setSitesList] = useState<{ id: string, name: string }[]>([]);
  const [loading, setLoading] = useState(!!id);

  const {
    register,
    control,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RiskAssessmentFormInput, unknown, RiskAssessmentFormValues>({
    resolver: zodResolver(riskAssessmentSchema),
    defaultValues: {
      assessmentType: urlType,
      taskName: '',
      site: '',
      locationDetail: '',
      assessorName: '',
      assessorRole: '',
      assessorContact: '',
      dateOfAssessment: new Date().toISOString().split('T')[0],
      reviewDate: '',
      status: 'Draft',
      steps: [],
      hazards: [],
    },
  });

  const {
    fields: stepFields,
    append: appendStep,
    remove: removeStep,
  } = useFieldArray({ control, name: 'steps' });

  const {
    fields: ramsHazardFields,
    append: appendRamsHazard,
    remove: removeRamsHazard,
  } = useFieldArray({ control, name: 'hazards' });

  const assessmentType = watch('assessmentType');

  useEffect(() => {
    const fetchSites = async () => {
      const { data } = await supabase.from('sites').select('id, name').eq('status', 'active');
      if (data) setSitesList(data);
    };
    fetchSites();
    if (id) fetchExistingData();
  }, [id]);

  const fetchExistingData = async () => {
    try {
      const { data: raData, error } = await supabase.from('risk_assessments').select('*').eq('id', id).single();
      if (error) throw error;

      const baseValues = {
        assessmentType: (raData.assessment_type || 'JSA') as 'JSA' | 'RAMS',
        taskName: raData.task_name || '',
        site: raData.site || '',
        locationDetail: raData.location_detail || '',
        assessorName: raData.assessor_name || '',
        assessorRole: raData.assessor_role || '',
        assessorContact: raData.assessor_contact || '',
        dateOfAssessment: raData.date_of_assessment || '',
        reviewDate: raData.review_date || '',
        status: (raData.status || 'Draft') as 'Draft' | 'Approved' | 'Expired',
      };

      if (raData.assessment_type === 'JSA') {
        const { data: stepsData } = await supabase.from('ra_steps').select('*').eq('assessment_id', id).order('step_number');

        // N+1 fix: fetch only hazards for these steps
        const stepIds = (stepsData || []).map(s => s.id);
        const hazardsData = stepIds.length > 0
          ? (await supabase.from('ra_hazards').select('*').in('step_id', stepIds)).data
          : [];

        const formattedSteps = (stepsData || []).map(step => ({
          id: Date.now() + Math.random(), // local UI id
          step_number: step.step_number,
          step_description: step.step_description,
          hazards: (hazardsData || [])
            .filter(h => h.step_id === step.id)
            .map(h => ({
              id: Date.now() + Math.random(),
              hazard_description: h.hazard_description || '',
              consequence: h.consequence || '',
              initial_controls: h.initial_controls || '',
            })),
        }));

        reset({ ...baseValues, steps: formattedSteps, hazards: [] });
      } else {
        // RAMS
        const { data: stepsData } = await supabase.from('ra_steps').select('*').eq('assessment_id', id);
        let flatHazards: any[] = [];
        if (stepsData && stepsData.length > 0) {
          const { data: hz } = await supabase.from('ra_hazards').select('*').eq('step_id', stepsData[0].id);
          flatHazards = hz || [];
        }
        reset({
          ...baseValues,
          steps: [],
          hazards: flatHazards.map(h => ({
            id: Date.now() + Math.random(),
            hazard_description: h.hazard_description || '',
            who_harmed: h.who_harmed || '',
            consequence: h.consequence || '',
            initial_likelihood: h.initial_likelihood ?? 3,
            initial_consequence: h.initial_consequence ?? 3,
            initial_controls: h.initial_controls || '',
            residual_likelihood: h.residual_likelihood ?? 1,
            residual_consequence: h.residual_consequence ?? 3,
            additional_controls: h.additional_controls || '',
            responsible_person: h.responsible_person || '',
            target_date: h.target_date || '',
          })),
        });
      }
    } catch (error: any) {
      alert(error.message);
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (values: RiskAssessmentFormValues) => {
    try {
      let assessmentId = id;

      const parentPayload = {
        task_name: values.taskName,
        assessment_type: values.assessmentType,
        site: values.site,
        location_detail: values.locationDetail ?? null,
        assessor_name: values.assessorName,
        assessor_role: values.assessorRole ?? null,
        assessor_contact: values.assessorContact ?? null,
        date_of_assessment: values.dateOfAssessment,
        review_date: values.reviewDate ?? null,
        status: values.status,
      };

      if (!assessmentId) {
        const { data, error } = await supabase.from('risk_assessments').insert([parentPayload]).select().single();
        if (error) throw error;
        assessmentId = data.id;
      } else {
        const { error } = await supabase.from('risk_assessments').update(parentPayload).eq('id', assessmentId);
        if (error) throw error;
      }

      if (values.assessmentType === 'JSA') {
        // Fetch existing DB steps + hazards for this assessment (for diff-based delete)
        const { data: existingSteps } = await supabase.from('ra_steps').select('id').eq('assessment_id', assessmentId);
        const existingStepIds = (existingSteps || []).map(s => s.id);

        const existingHazards = existingStepIds.length > 0
          ? (await supabase.from('ra_hazards').select('id, step_id').in('step_id', existingStepIds)).data || []
          : [];

        const formStepIds = new Set<number>(); // local ids only; DB ids not tracked separately
        const keptDbStepIds = new Set<string>();
        const keptDbHazardIds = new Set<string>();

        // Save steps
        for (const step of values.steps) {
          if (step.id > 1000000000 && step.id < 2000000000) {
            // brand-new step (Date.now() fallback id) — insert
            const { data: newStep } = await supabase
              .from('ra_steps')
              .insert([{ assessment_id: assessmentId, step_number: step.step_number, step_description: step.step_description }])
              .select()
              .single();
            if (newStep) keptDbStepIds.add(newStep.id);

            // Insert hazards for new step
            for (const h of step.hazards) {
              await supabase.from('ra_hazards').insert([{
                step_id: newStep.id,
                hazard_description: h.hazard_description,
                consequence: h.consequence ?? null,
                initial_controls: h.initial_controls ?? null,
              }]);
            }
          } else {
            // existing step (loaded from DB) — update
            const { data: existingStep } = await supabase
              .from('ra_steps')
              .select('id')
              .eq('assessment_id', assessmentId)
              .eq('step_number', step.step_number)
              .maybeSingle();

            if (existingStep) {
              keptDbStepIds.add(existingStep.id);
              await supabase.from('ra_steps').update({ step_description: step.step_description }).eq('id', existingStep.id);

              // Simple approach: delete existing hazards for this step and re-insert
              await supabase.from('ra_hazards').delete().eq('step_id', existingStep.id);
              for (const h of step.hazards) {
                await supabase.from('ra_hazards').insert([{
                  step_id: existingStep.id,
                  hazard_description: h.hazard_description,
                  consequence: h.consequence ?? null,
                  initial_controls: h.initial_controls ?? null,
                }]);
              }
            }
          }
        }

        // Delete steps removed in the UI (and their hazards)
        for (const dbStep of existingSteps || []) {
          if (!keptDbStepIds.has(dbStep.id)) {
            await supabase.from('ra_hazards').delete().eq('step_id', dbStep.id);
            await supabase.from('ra_steps').delete().eq('id', dbStep.id);
          }
        }

        // Suppress unused-variable warnings (formStepIds kept for future use)
        void formStepIds;
        void keptDbHazardIds;
        void existingHazards;

      } else {
        // RAMS
        let parentStepId: string | null = null;
        const { data: existingSteps } = await supabase.from('ra_steps').select('id').eq('assessment_id', assessmentId).limit(1);
        if (existingSteps && existingSteps.length > 0) {
          parentStepId = existingSteps[0].id;
        } else {
          const { data } = await supabase
            .from('ra_steps')
            .insert([{ assessment_id: assessmentId, step_number: 1, step_description: 'Overall Task Hazards' }])
            .select()
            .single();
          parentStepId = data!.id;
        }

        // Simple approach: delete all RAMS hazards and re-insert (no stable ids tracked)
        await supabase.from('ra_hazards').delete().eq('step_id', parentStepId);

        for (const h of values.hazards) {
          const initialRisk = h.initial_likelihood * h.initial_consequence;
          const residualRisk = h.residual_likelihood * h.residual_consequence;
          await supabase.from('ra_hazards').insert([{
            step_id: parentStepId,
            hazard_description: h.hazard_description,
            who_harmed: h.who_harmed ?? null,
            consequence: h.consequence ?? null,
            initial_likelihood: h.initial_likelihood,
            initial_consequence: h.initial_consequence,
            initial_risk: initialRisk,
            initial_controls: h.initial_controls ?? null,
            residual_likelihood: h.residual_likelihood,
            residual_consequence: h.residual_consequence,
            residual_risk: residualRisk,
            additional_controls: h.additional_controls ?? null,
            responsible_person: h.responsible_person ?? null,
            target_date: h.target_date ?? null,
          }]);
        }
      }

      alert('Risk Assessment saved successfully!');
      navigate('/risk-assessments');
    } catch (error: any) {
      alert('Error saving: ' + error.message);
    }
  };

  const getRiskColor = (score: number) => {
    if (score <= 4) return 'severity-low';
    if (score <= 9) return 'severity-medium';
    if (score <= 15) return 'severity-high';
    return 'severity-critical';
  };

  if (loading) return <LoadingState message="Loading risk assessment..." />;

  return (
    <div>
      <div className="page-header">
        <div className="header-left">
          <Link to="/risk-assessments" className="back-link"><ArrowLeft size={24} /></Link>
          <div>
            <h1>{id ? 'Edit' : 'New'} {assessmentType === 'JSA' ? 'JSA / JHA' : 'Risk Assessment (RAMS)'}</h1>
          </div>
        </div>
      </div>

      <form className="form-card mb-24" onSubmit={handleSubmit(onSubmit)} noValidate>
        <h3 className="form-section-title">1. Assessor Details</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Assessor Name *</label>
            <input
              type="text"
              className={`form-input ${errors.assessorName ? 'input-error' : ''}`}
              {...register('assessorName')}
            />
            {errors.assessorName && <p className="error-message">{errors.assessorName.message}</p>}
          </div>
          <div className="form-group">
            <label>Role / Company</label>
            <input type="text" className="form-input" {...register('assessorRole')} />
          </div>
          <div className="form-group">
            <label>Contact Number</label>
            <input
              type="tel"
              className={`form-input ${errors.assessorContact ? 'input-error' : ''}`}
              placeholder="10-digit Contact"
              {...register('assessorContact')}
            />
            {errors.assessorContact && <p className="error-message">{errors.assessorContact.message}</p>}
          </div>
        </div>

        <h3 className="form-section-title mt-32">2. Task Details</h3>
        <div className="form-grid">
          <div className="form-group span-2">
            <label>Task / Activity Name *</label>
            <input
              type="text"
              className={`form-input ${errors.taskName ? 'input-error' : ''}`}
              placeholder="e.g., Erection of Scaffold - Zone A"
              {...register('taskName')}
            />
            {errors.taskName && <p className="error-message">{errors.taskName.message}</p>}
          </div>
          <div className="form-group">
            <label>Site *</label>
            <select
              className={`form-input ${errors.site ? 'input-error' : ''}`}
              {...register('site')}
            >
              <option value="">Select Site...</option>
              {sitesList.map((s) => (<option key={s.id} value={s.name}>{s.name}</option>))}
            </select>
            {errors.site && <p className="error-message">{errors.site.message}</p>}
          </div>
          <div className="form-group">
            <label>Location Detail</label>
            <input type="text" className="form-input" placeholder="e.g., Level 3 - East Wing" {...register('locationDetail')} />
          </div>
        </div>
      

        <div className="form-card mb-24">
          <h3 className="form-section-title">{assessmentType === 'JSA' ? '3. Task Steps & Hazards' : '3. Hazards & Controls'}</h3>

          {assessmentType === 'JSA' ? (
            <>
              <button type="button" onClick={() => appendStep(emptyStep(stepFields.length + 1))} className="btn-secondary mb-16">
                <Plus size={16} /> Add Task Step
              </button>
              {stepFields.map((step, stepIndex) => (
                <div key={step.id} className="step-card mb-24">
                  <div className="step-header">
                    <h4>Step {stepIndex + 1}</h4>
                    <button type="button" onClick={() => removeStep(stepIndex)} className="btn-icon danger">
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <div className="form-group mb-16">
                    <label>Step Description *</label>
                    <input
                      type="text"
                      className={`form-input ${errors.steps?.[stepIndex]?.step_description ? 'input-error' : ''}`}
                      {...register(`steps.${stepIndex}.step_description`)}
                    />
                    {errors.steps?.[stepIndex]?.step_description && (
                      <p className="error-message">{errors.steps[stepIndex]?.step_description?.message}</p>
                    )}
                  </div>
                  <JsaHazardsField
                    stepIndex={stepIndex}
                    control={control}
                    register={register}
                    errors={errors}
                  />
                </div>
              ))}
            </>
          ) : (
            <>
              <button type="button" onClick={() => appendRamsHazard(emptyRamsHazard())} className="btn-primary mb-16">
                <Plus size={16} /> Add Hazard
              </button>
              {ramsHazardFields.map((hazard, index) => {
                const initScore = (watch(`hazards.${index}.initial_likelihood`) || 0) * (watch(`hazards.${index}.initial_consequence`) || 0);
                const resScore = (watch(`hazards.${index}.residual_likelihood`) || 0) * (watch(`hazards.${index}.residual_consequence`) || 0);
                return (
                  <div key={hazard.id} className="hazard-card mb-16">
                    <div className="finding-card-header">
                      <h6>Hazard #{index + 1}</h6>
                      <button type="button" onClick={() => removeRamsHazard(index)} className="btn-icon danger">
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div className="form-grid">
                      <div className="form-group span-2">
                        <label>Hazard Description *</label>
                        <input
                          type="text"
                          className={`form-input ${errors.hazards?.[index]?.hazard_description ? 'input-error' : ''}`}
                          {...register(`hazards.${index}.hazard_description`)}
                        />
                        {errors.hazards?.[index]?.hazard_description && (
                          <p className="error-message">{errors.hazards[index]?.hazard_description?.message}</p>
                        )}
                      </div>
                      <div className="form-group">
                        <label>Who might be harmed?</label>
                        <input type="text" className="form-input" {...register(`hazards.${index}.who_harmed`)} />
                      </div>
                      <div className="form-group">
                        <label>Consequence</label>
                        <input type="text" className="form-input" {...register(`hazards.${index}.consequence`)} />
                      </div>
                    </div>
                    <div className="risk-row mt-16">
                      <div className="risk-block bg-red">
                        <h5>Initial Risk</h5>
                        <div className="form-grid">
                          <div className="form-group">
                            <label>Likelihood</label>
                            <select className="form-input" {...register(`hazards.${index}.initial_likelihood`, { valueAsNumber: true })}>
                              {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}
                            </select>
                          </div>
                          <div className="form-group">
                            <label>Consequence</label>
                            <select className="form-input" {...register(`hazards.${index}.initial_consequence`, { valueAsNumber: true })}>
                              {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}
                            </select>
                          </div>
                          <div className="form-group">
                            <label>Score</label>
                            <div className={`form-input risk-score-display ${getRiskColor(initScore)}`}>{initScore}</div>
                          </div>
                        </div>
                        <div className="form-group mt-8">
                          <label>Initial Controls</label>
                          <textarea className="form-input" rows={2} {...register(`hazards.${index}.initial_controls`)}></textarea>
                        </div>
                      </div>
                      <div className="risk-block bg-green">
                        <h5>Residual Risk</h5>
                        <div className="form-grid">
                          <div className="form-group">
                            <label>Likelihood</label>
                            <select className="form-input" {...register(`hazards.${index}.residual_likelihood`, { valueAsNumber: true })}>
                              {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}
                            </select>
                          </div>
                          <div className="form-group">
                            <label>Consequence</label>
                            <select className="form-input" {...register(`hazards.${index}.residual_consequence`, { valueAsNumber: true })}>
                              {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}
                            </select>
                          </div>
                          <div className="form-group">
                            <label>Score</label>
                            <div className={`form-input risk-score-display ${getRiskColor(resScore)}`}>{resScore}</div>
                          </div>
                        </div>
                        <div className="form-group mt-8">
                          <label>Additional Controls Required</label>
                          <textarea className="form-input" rows={2} {...register(`hazards.${index}.additional_controls`)}></textarea>
                        </div>
                        <div className="form-grid mt-8">
                          <div className="form-group">
                            <label>Responsible Person</label>
                            <input type="text" className="form-input" {...register(`hazards.${index}.responsible_person`)} />
                          </div>
                          <div className="form-group">
                            <label>Target Date</label>
                            <input type="date" className="form-input" {...register(`hazards.${index}.target_date`)} />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>

        <div className="form-card mb-24">
          <h3 className="form-section-title">4. Validity & Status</h3>
          <div className="form-grid">
            <div className="form-group">
              <label>Date of Assessment *</label>
              <input
                type="date"
                className={`form-input ${errors.dateOfAssessment ? 'input-error' : ''}`}
                {...register('dateOfAssessment')}
              />
              {errors.dateOfAssessment && <p className="error-message">{errors.dateOfAssessment.message}</p>}
            </div>
            <div className="form-group">
              <label>Review Date</label>
              <input
                type="date"
                className={`form-input ${errors.reviewDate ? 'input-error' : ''}`}
                {...register('reviewDate')}
              />
              {errors.reviewDate && <p className="error-message">{errors.reviewDate.message}</p>}
            </div>
            <div className="form-group">
              <label>Status</label>
              <select className="form-input" {...register('status')}>
                <option value="Draft">Draft</option>
                <option value="Approved">Approved</option>
                <option value="Expired">Expired</option>
              </select>
            </div>
          </div>

          <div className="sticky-action-bar"
          >
            <Link to="/risk-assessments" className="btn-secondary">
              Cancel
            </Link>
            <button type="submit" className="btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Assessment'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

// --- Sub-component: JSA hazards for a step ---
function JsaHazardsField({ stepIndex, control, register, errors }: any) {
  const { fields, append, remove } = useFieldArray({
    control,
    name: `steps.${stepIndex}.hazards`,
  });

  return (
    <div className="hazards-container">
      <div className="findings-header">
        <h5>Hazards</h5>
        <button type="button" onClick={() => append(emptyJsaHazard())} className="btn-primary btn-small">
          <Plus size={14} /> Add Hazard
        </button>
      </div>
      {fields.map((hazard: any, hazardIndex: number) => (
        <div key={hazard.id} className="hazard-card">
          <div className="finding-card-header">
            <h6>Hazard #{hazardIndex + 1}</h6>
            <button type="button" onClick={() => remove(hazardIndex)} className="btn-icon danger">
              <Trash2 size={14} />
            </button>
          </div>
          <div className="form-grid">
            <div className="form-group span-2">
              <label>Hazard Description *</label>
              <input
                type="text"
                className={`form-input ${errors.steps?.[stepIndex]?.hazards?.[hazardIndex]?.hazard_description ? 'input-error' : ''}`}
                {...register(`steps.${stepIndex}.hazards.${hazardIndex}.hazard_description`)}
              />
              {errors.steps?.[stepIndex]?.hazards?.[hazardIndex]?.hazard_description && (
                <p className="error-message">
                  {errors.steps[stepIndex]?.hazards?.[hazardIndex]?.hazard_description?.message}
                </p>
              )}
            </div>
            <div className="form-group">
              <label>Consequence</label>
              <input type="text" className="form-input" {...register(`steps.${stepIndex}.hazards.${hazardIndex}.consequence`)} />
            </div>
            <div className="form-group">
              <label>Initial Controls</label>
              <input type="text" className="form-input" {...register(`steps.${stepIndex}.hazards.${hazardIndex}.initial_controls`)} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}