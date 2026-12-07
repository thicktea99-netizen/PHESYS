// src/pages/LogToolboxTalk.tsx
import { useState, useEffect } from 'react';
import { ArrowLeft, Plus, Trash2, Paperclip } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm, useFieldArray, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '../lib/supabase';

import { toolboxTalkSchema, type ToolboxTalkFormInput, type ToolboxTalkFormValues } from '../lib/schemas/toolboxTalk.schema';

import '../styles/Forms.css';
import '../styles/LogInspection.css';
import '../styles/LogPermit.css';

const emptyHazard = () => ({ id: Date.now(), hazard: '', control: '', ppe: '' });
const emptyAction = () => ({ id: Date.now(), action: '', responsible: '', dueDate: '', status: 'open' as const });

export default function LogToolboxTalk() {
  const navigate = useNavigate();

  // --- DYNAMIC DATA (sites, categories) ---
  const [sitesList, setSitesList] = useState<{ id: string, name: string }[]>([]);
  const [talkCategories, setTalkCategories] = useState<{ id: string, option_value: string }[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ToolboxTalkFormInput, unknown, ToolboxTalkFormValues>({
    resolver: zodResolver(toolboxTalkSchema),
    defaultValues: {
      topic: '',
      site: '',
      area: '',
      date: new Date().toISOString().split('T')[0],
      time: new Date().toTimeString().slice(0, 5),
      duration: '',
      language: '',
      category: 'Routine',
      specificTask: '',
      siteCondition: '',
      presenterName: '',
      presenterRole: '',
      presenterContact: '',
      workerConcerns: '',
      attendeeCount: '',
      hazards: [],
      actions: [],
    },
  });

  const {
    fields: hazardFields,
    append: appendHazard,
    remove: removeHazard,
  } = useFieldArray({ control, name: 'hazards' });

  const {
    fields: actionFields,
    append: appendAction,
    remove: removeAction,
  } = useFieldArray({ control, name: 'actions' });

  useEffect(() => {
    const fetchData = async () => {
      const { data: sitesData } = await supabase.from('sites').select('id, name').eq('status', 'active');
      if (sitesData) setSitesList(sitesData);

      const { data: catData } = await supabase.from('dropdown_options').select('id, option_value').eq('category', 'talk_category').order('option_value');
      if (catData) setTalkCategories(catData);
    };
    fetchData();
  }, []);

  const onSubmit = async (values: ToolboxTalkFormValues) => {
    try {
      let fileUrl = null;
      if (selectedFile) {
        const fileExt = selectedFile.name.split('.').pop();
        const fileName = `tbt-${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage.from('inspection-photos').upload(fileName, selectedFile);
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage.from('inspection-photos').getPublicUrl(fileName);
        fileUrl = urlData.publicUrl;
      }

      const { data: talkData, error: talkError } = await supabase
        .from('toolbox_talks')
        .insert([{
          topic: values.topic,
          site: values.site,
          area: values.area ?? null,
          date: values.date,
          time: values.time,
          duration_mins: values.duration ?? null,
          language: values.language ?? null,
          category: values.category ?? null,
          specific_task: values.specificTask ?? null,
          site_condition: values.siteCondition ?? null,
          presenter_name: values.presenterName,
          presenter_role: values.presenterRole ?? null,
          presenter_contact: values.presenterContact ?? null,
          worker_concerns: values.workerConcerns ?? null,
          attendee_count: values.attendeeCount ?? 0,
          scanned_doc_url: fileUrl,
        }])
        .select()
        .single();

      if (talkError) throw talkError;

      if (values.hazards.length > 0) {
        const hazardsData = values.hazards.map(h => ({
          talk_id: talkData.id,
          hazard: h.hazard,
          control_measure: h.control,
          ppe_required: h.ppe ?? null,
        }));
        const { error: hazError } = await supabase.from('tbt_hazards').insert(hazardsData);
        if (hazError) throw hazError;
      }

      if (values.actions.length > 0) {
        const actionsData = values.actions.map(a => ({
          talk_id: talkData.id,
          action: a.action,
          responsible_person: a.responsible ?? null,
          due_date: a.dueDate ?? null,
          status: a.status,
        }));
        const { error: actError } = await supabase.from('tbt_actions').insert(actionsData);
        if (actError) throw actError;
      }

      alert('Toolbox Talk saved successfully!');
      navigate('/toolbox-talks');
    } catch (error: any) {
      alert('Error saving talk: ' + error.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div className="header-left">
          <Link to="/toolbox-talks" className="back-link"><ArrowLeft size={24} /></Link>
          <div>
            <h1>Log Toolbox Talk</h1>
            <p className="page-subtitle">Record safety briefings, hazards, and engagement.</p>
          </div>
        </div>
      </div>

      <form className="form-card" onSubmit={handleSubmit(onSubmit)} noValidate>
        <h3 className="form-section-title">1. Talk Details</h3>
        <div className="form-grid">
          <div className="form-group span-2">
            <label>Topic / Title *</label>
            <input
              type="text"
              className={`form-input ${errors.topic ? 'input-error' : ''}`}
              placeholder="e.g., Working at Height - Fall Protection"
              {...register('topic')}
            />
            {errors.topic && <p className="error-message">{errors.topic.message}</p>}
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
            <label>Area / Location</label>
            <input type="text" className="form-input" placeholder="e.g., Level 3 muster point" {...register('area')} />
          </div>

          <div className="form-group">
            <label>Date *</label>
            <input
              type="date"
              className={`form-input ${errors.date ? 'input-error' : ''}`}
              {...register('date')}
            />
            {errors.date && <p className="error-message">{errors.date.message}</p>}
          </div>

          <div className="form-group">
            <label>Time *</label>
            <input
              type="time"
              className={`form-input ${errors.time ? 'input-error' : ''}`}
              {...register('time')}
            />
            {errors.time && <p className="error-message">{errors.time.message}</p>}
          </div>

          <div className="form-group">
            <label>Duration (mins)</label>
            <input
              type="number"
              className={`form-input ${errors.duration ? 'input-error' : ''}`}
              {...register('duration')}
            />
            {errors.duration && <p className="error-message">{errors.duration.message}</p>}
          </div>

          <div className="form-group">
            <label>Language Used</label>
            <input type="text" className="form-input" placeholder="e.g., English / Twi" {...register('language')} />
          </div>

          <div className="form-group">
            <label>Talk Category</label>
            <select className="form-input" {...register('category')}>
              <option value="">Select Category...</option>
              {talkCategories.map((cat) => (
                <option key={cat.id} value={cat.option_value}>{cat.option_value}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Specific Task of the Day</label>
            <input type="text" className="form-input" placeholder="e.g., Pouring concrete L3" {...register('specificTask')} />
          </div>

          <div className="form-group span-2">
            <label>Site Condition</label>
            <input type="text" className="form-input" placeholder="e.g., Sunny, 32°C, windy" {...register('siteCondition')} />
          </div>
        </div>

        <h3 className="form-section-title mt-32">2. Presenter Details</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Presenter Name *</label>
            <input
              type="text"
              className={`form-input ${errors.presenterName ? 'input-error' : ''}`}
              {...register('presenterName')}
            />
            {errors.presenterName && <p className="error-message">{errors.presenterName.message}</p>}
          </div>

          <div className="form-group">
            <label>Role / Company</label>
            <input type="text" className="form-input" {...register('presenterRole')} />
          </div>

          <div className="form-group">
            <label>Contact Number</label>
            <input
              type="tel"
              className={`form-input ${errors.presenterContact ? 'input-error' : ''}`}
              placeholder="10-digit Contact"
              {...register('presenterContact')}
            />
            {errors.presenterContact && <p className="error-message">{errors.presenterContact.message}</p>}
          </div>
        </div>

        <div className="findings-container mt-32">
          <div className="findings-header">
            <div>
              <h3>3. Hazards, Controls & PPE</h3>
              <p>Pair each hazard with its control measure and required PPE.</p>
            </div>
            <button type="button" onClick={() => appendHazard(emptyHazard())} className="btn-primary btn-small">
              <Plus size={16} /> Add Hazard
            </button>
          </div>

          {hazardFields.map((field, index) => (
            <div key={field.id} className="finding-card">
              <div className="finding-card-header">
                <h4>Hazard #{index + 1}</h4>
                <button type="button" onClick={() => removeHazard(index)} className="btn-icon danger">
                  <Trash2 size={16} />
                </button>
              </div>
              <div className="form-grid">
                <div className="form-group span-2">
                  <label>Hazard Identified</label>
                  <input
                    type="text"
                    className={`form-input ${errors.hazards?.[index]?.hazard ? 'input-error' : ''}`}
                    placeholder="e.g., Exposed edges on L3"
                    {...register(`hazards.${index}.hazard`)}
                  />
                  {errors.hazards?.[index]?.hazard && (
                    <p className="error-message">{errors.hazards[index]?.hazard?.message}</p>
                  )}
                </div>
                <div className="form-group">
                  <label>Control Measure</label>
                  <input
                    type="text"
                    className={`form-input ${errors.hazards?.[index]?.control ? 'input-error' : ''}`}
                    placeholder="e.g., Install guardrails before work"
                    {...register(`hazards.${index}.control`)}
                  />
                  {errors.hazards?.[index]?.control && (
                    <p className="error-message">{errors.hazards[index]?.control?.message}</p>
                  )}
                </div>
                <div className="form-group">
                  <label>PPE Required</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g., Harness, hard hat"
                    {...register(`hazards.${index}.ppe`)}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        <h3 className="form-section-title mt-32">4. Worker Engagement & Actions</h3>
        <div className="form-group">
          <label>Worker Questions / Concerns Raised</label>
          <textarea className="form-input" rows={3} placeholder="What did the workers ask or raise?" {...register('workerConcerns')}></textarea>
        </div>

        <div className="findings-container mt-16">
          <div className="findings-header">
            <div>
              <h3>Corrective Actions</h3>
              <p>Actions to address concerns raised during the talk.</p>
            </div>
            <button type="button" onClick={() => appendAction(emptyAction())} className="btn-primary btn-small">
              <Plus size={16} /> Add Action
            </button>
          </div>

          {actionFields.map((field, index) => (
            <div key={field.id} className="finding-card">
              <div className="finding-card-header">
                <h4>Action #{index + 1}</h4>
                <button type="button" onClick={() => removeAction(index)} className="btn-icon danger">
                  <Trash2 size={16} />
                </button>
              </div>
              <div className="form-grid">
                <div className="form-group span-2">
                  <label>Action Required</label>
                  <input
                    type="text"
                    className={`form-input ${errors.actions?.[index]?.action ? 'input-error' : ''}`}
                    placeholder="e.g., Replace damaged harnesses"
                    {...register(`actions.${index}.action`)}
                  />
                  {errors.actions?.[index]?.action && (
                    <p className="error-message">{errors.actions[index]?.action?.message}</p>
                  )}
                </div>
                <div className="form-group">
                  <label>Responsible Person</label>
                  <input type="text" className="form-input" {...register(`actions.${index}.responsible`)} />
                </div>
                <div className="form-group">
                  <label>Target Date</label>
                  <input type="date" className="form-input" {...register(`actions.${index}.dueDate`)} />
                </div>
                <div className="form-group">
                  <label>Status</label>
                  <select className="form-input" {...register(`actions.${index}.status`)}>
                    <option value="open">Open</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
              </div>
            </div>
          ))}
        </div>

        <h3 className="form-section-title mt-32">5. Attendance & Documentation</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Number of Attendees</label>
            <input
              type="number"
              className={`form-input ${errors.attendeeCount ? 'input-error' : ''}`}
              placeholder="e.g., 15"
              {...register('attendeeCount')}
            />
            {errors.attendeeCount && <p className="error-message">{errors.attendeeCount.message}</p>}
          </div>
        </div>

        <div className="upload-container mt-16">
          <input
            type="file"
            id="tbt-file"
            className="hidden-input"
            onChange={(e) => setSelectedFile(e.target.files ? e.target.files[0] : null)}
          />
          <label htmlFor="tbt-file" className="upload-label">
            <Paperclip size={24} color="var(--text-muted)" />
            <span className="upload-text">
              {selectedFile ? selectedFile.name : 'Upload Attendance Sheet / Method Statement'}
            </span>
          </label>
        </div>

        <div className="sticky-action-bar">
          <Link to="/toolbox-talks" className="btn-secondary">Cancel</Link>
          <button type="submit" className="btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save Talk'}
          </button>
        </div>
      </form>
    </div>
  );
}