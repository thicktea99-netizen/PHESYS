// src/pages/LogTrainingSession.tsx
import { useState, useEffect } from 'react';
import { ArrowLeft, Paperclip } from 'lucide-react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '../lib/supabase';
import { trainingSessionSchema, type TrainingSessionFormInput, type TrainingSessionFormValues } from '../lib/schemas/trainingSession.schema';
import '../styles/Forms.css';
import '../styles/LogInspection.css';

import LoadingState from '../components/LoadingState';

export default function LogTrainingSession() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [existingFile, setExistingFile] = useState('');
  const [sitesList, setSitesList] = useState<{ id: string, name: string }[]>([]);
  const [trainingTypes, setTrainingTypes] = useState<{ id: string, option_value: string }[]>([]);
  const [loading, setLoading] = useState(!!id);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TrainingSessionFormInput, unknown, TrainingSessionFormValues>({
    resolver: zodResolver(trainingSessionSchema),
    defaultValues: {
      title: '',
      trainingType: '',
      site: '',
      date: new Date().toISOString().split('T')[0],
      durationHours: '',
      trainerName: '',
      trainerContact: '',
      attendeeCount: '',
      certificateIssued: false,
      topicsCovered: '',
    },
  });

  useEffect(() => {
    const fetchData = async () => {
      const { data: sitesData } = await supabase.from('sites').select('id, name').eq('status', 'active');
      if (sitesData) setSitesList(sitesData);

      const { data: typeData } = await supabase
        .from('dropdown_options')
        .select('id, option_value')
        .eq('category', 'training_type')
        .order('option_value');
      if (typeData) setTrainingTypes(typeData);
    };
    fetchData();
    if (id) fetchSession();
  }, [id]);

  const fetchSession = async () => {
    try {
      const { data, error } = await supabase.from('training_sessions').select('*').eq('id', id).single();
      if (error) throw error;

      reset({
        title: data.title || '',
        trainingType: data.training_type || '',
        site: data.site || '',
        date: data.date || '',
        durationHours: data.duration_hours?.toString() || '',
        trainerName: data.trainer_name || '',
        trainerContact: data.trainer_contact || '',
        attendeeCount: data.attendee_count?.toString() || '',
        certificateIssued: data.certificate_issued || false,
        topicsCovered: data.topics_covered || '',
      });
      setExistingFile(data.evidence_url || '');
    } catch (error: any) {
      alert('Error loading session: ' + error.message);
      navigate('/training-sessions');
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (values: TrainingSessionFormValues) => {
    try {
      let evidenceUrl = existingFile;
      if (selectedFile) {
        const fileExt = selectedFile.name.split('.').pop();
        const fileName = `training-${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage.from('inspection-photos').upload(fileName, selectedFile);
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage.from('inspection-photos').getPublicUrl(fileName);
        evidenceUrl = urlData.publicUrl;
      }

      const payload = {
        title: values.title,
        training_type: values.trainingType ?? null,
        site: values.site ?? null,
        trainer_name: values.trainerName ?? null,
        trainer_contact: values.trainerContact ?? null,
        date: values.date,
        duration_hours: values.durationHours ?? null,
        attendee_count: values.attendeeCount ?? 0,
        topics_covered: values.topicsCovered ?? null,
        certificate_issued: values.certificateIssued,
        evidence_url: evidenceUrl || null,
      };

      if (!id) {
        const { error } = await supabase.from('training_sessions').insert([payload]);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('training_sessions').update(payload).eq('id', id);
        if (error) throw error;
      }

      alert('Training session saved successfully!');
      navigate('/training-sessions');
    } catch (error: any) {
      alert('Error saving session: ' + error.message);
    }
  };

  if (loading) return <LoadingState message="Loading training session..." />;

  return (
    <div>
      <div className="page-header">
        <div className="header-left">
          <Link to="/training-sessions" className="back-link"><ArrowLeft size={24} /></Link>
          <div>
            <h1>{id ? 'Edit Training Session' : 'Log Training Session'}</h1>
            <p className="page-subtitle">Record a formal training event.</p>
          </div>
        </div>
      </div>

      <form className="form-card" onSubmit={handleSubmit(onSubmit)} noValidate>
        <h3 className="form-section-title">1. Session Details</h3>
        <div className="form-grid">
          <div className="form-group span-2">
            <label>Title *</label>
            <input
              type="text"
              className={`form-input ${errors.title ? 'input-error' : ''}`}
              placeholder="e.g., First Aid Training"
              {...register('title')}
            />
            {errors.title && <p className="error-message">{errors.title.message}</p>}
          </div>

          <div className="form-group">
            <label>Training Type</label>
            <select className="form-input" {...register('trainingType')}>
              <option value="">Select Type...</option>
              {trainingTypes.map((type) => (
                <option key={type.id} value={type.option_value}>{type.option_value}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Site</label>
            <select className="form-input" {...register('site')}>
              <option value="">Select Site...</option>
              {sitesList.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
            </select>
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
            <label>Duration (hours)</label>
            <input
              type="number"
              step="0.5"
              className={`form-input ${errors.durationHours ? 'input-error' : ''}`}
              {...register('durationHours')}
            />
            {errors.durationHours && <p className="error-message">{errors.durationHours.message}</p>}
          </div>
        </div>

        <h3 className="form-section-title mt-32">2. Trainer & Attendees</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Trainer Name</label>
            <input type="text" className="form-input" {...register('trainerName')} />
          </div>

          <div className="form-group">
            <label>Trainer Contact</label>
            <input
              type="tel"
              className={`form-input ${errors.trainerContact ? 'input-error' : ''}`}
              placeholder="10-digit Contact"
              {...register('trainerContact')}
            />
            {errors.trainerContact && <p className="error-message">{errors.trainerContact.message}</p>}
          </div>

          <div className="form-group">
            <label>Number of Attendees</label>
            <input
              type="number"
              className={`form-input ${errors.attendeeCount ? 'input-error' : ''}`}
              {...register('attendeeCount')}
            />
            {errors.attendeeCount && <p className="error-message">{errors.attendeeCount.message}</p>}
          </div>

          <div className="form-group checkbox-field">
            <label className="inline-checkbox-label">
              <input type="checkbox" {...register('certificateIssued')} /> Certificate Issued
            </label>
          </div>
        </div>

        <div className="form-group mt-16">
          <label>Topics Covered</label>
          <textarea className="form-input" rows={3} {...register('topicsCovered')}></textarea>
        </div>

        <h3 className="form-section-title mt-32">3. Evidence</h3>
        {existingFile && (
          <div className="mb-12">
            <a href={existingFile} target="_blank" rel="noreferrer" className="evidence-link">View Current Evidence</a>
          </div>
        )}
        <div className="upload-container">
          <input
            type="file"
            id="training-file"
            className="hidden-input"
            onChange={(e) => setSelectedFile(e.target.files ? e.target.files[0] : null)}
          />
          <label htmlFor="training-file" className="upload-label">
            <Paperclip size={24} color="var(--text-muted)" />
            <span className="upload-text">{selectedFile ? selectedFile.name : 'Upload Attendance Sheet / Photos'}</span>
          </label>
        </div>

        <div className="sticky-action-bar">
          <Link to="/training-sessions" className="btn-secondary">Cancel</Link>
          <button type="submit" className="btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save Session'}
          </button>
        </div>
      </form>
    </div>
  );
}