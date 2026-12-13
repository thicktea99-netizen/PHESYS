// src/pages/LogHazard.tsx
import { useState, useEffect } from 'react';
import { ArrowLeft, Plus, Trash2, Paperclip } from 'lucide-react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '../lib/supabase';
import { hazardSchema, type HazardFormInput, type HazardFormValues } from '../lib/schemas/hazard.schema';
import '../styles/Forms.css';
import '../styles/LogInspection.css';

import LoadingState from '../components/LoadingState';

const emptyPhoto = () => ({ id: Date.now(), caption: '' });

export default function LogHazard() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [sitesList, setSitesList] = useState<{ id: string, name: string }[]>([]);
  const [loading, setLoading] = useState(!!id);

  // File blobs live OUTSIDE zod, keyed by photo id
  const [files, setFiles] = useState<Record<number, File | null>>({});

  const {
    register,
    control,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<HazardFormInput, unknown, HazardFormValues>({
    resolver: zodResolver(hazardSchema),
    defaultValues: {
      observerName: '',
      observerRole: '',
      entryType: undefined,
      dateObserved: new Date().toISOString().split('T')[0],
      site: '',
      area: '',
      description: '',
      likelihood: 3,
      consequence: 3,
      immediateAction: '',
      requiresCapa: false,
      photos: [],
    },
  });

  const {
    fields: photoFields,
    append: appendPhoto,
    remove: removePhoto,
  } = useFieldArray({ control, name: 'photos' });

  const entryType = watch('entryType');
  const likelihood = watch('likelihood');
  const consequence = watch('consequence');
  const requiresCapa = watch('requiresCapa');
  const riskScore = (likelihood || 0) * (consequence || 0);

  useEffect(() => {
    const fetchSites = async () => {
      const { data } = await supabase.from('sites').select('id, name').eq('status', 'active');
      if (data) setSitesList(data);
    };
    fetchSites();
    if (id) fetchHazard();
  }, [id]);

  const fetchHazard = async () => {
    try {
      const { data, error } = await supabase.from('hazards').select('*').eq('id', id).single();
      if (error) throw error;

      const { data: photoData } = await supabase.from('hazard_photos').select('*').eq('hazard_id', id);

      const mappedPhotos = (photoData || []).map((p, index) => ({
        id: Date.now() + index,
        caption: p.caption || '',
      }));

      reset({
        observerName: data.observer_name || '',
        observerRole: data.observer_role || '',
        entryType: (data.entry_type || undefined) as HazardFormInput['entryType'],
        dateObserved: data.date_observed || '',
        site: data.project_site || '',
        area: data.area || '',
        description: data.description || '',
        likelihood: data.likelihood || 3,
        consequence: data.consequence || 3,
        immediateAction: data.immediate_action || '',
        requiresCapa: data.requires_capa || false,
        photos: mappedPhotos,
      });
    } catch (error: any) {
      alert('Error loading hazard: ' + error.message);
      navigate('/hazards');
    } finally {
      setLoading(false);
    }
  };

  const handleAddPhoto = () => {
    const photo = emptyPhoto();
    appendPhoto(photo);
    setFiles((prev) => ({ ...prev, [photo.id]: null }));
  };

  const handleRemovePhoto = (index: number) => {
    const photoId = photoFields[index]?.id;
    removePhoto(index);
    if (photoId !== undefined) {
      setFiles((prev) => {
        const next = { ...prev };
        delete next[photoId];
        return next;
      });
    }
  };

  const getRiskColor = (score: number) => {
    if (score <= 4) return 'severity-low';
    if (score <= 9) return 'severity-medium';
    if (score <= 15) return 'severity-high';
    return 'severity-critical';
  };

  const onSubmit = async (values: HazardFormValues) => {
    const isPositive = values.entryType === 'Positive Observation';
    const computedRisk = values.likelihood * values.consequence;

    try {
      const payload = {
        observer_name: values.observerName,
        observer_role: values.observerRole ?? null,
        entry_type: values.entryType,
        project_site: values.site,
        area: values.area ?? null,
        description: values.description,
        likelihood: isPositive ? null : values.likelihood,
        consequence: isPositive ? null : values.consequence,
        risk_score: isPositive ? null : computedRisk,
        immediate_action: values.immediateAction ?? null,
        requires_capa: values.requiresCapa,
        date_observed: values.dateObserved,
      };

      let hazardId = id;
      let hazardNumber = null;

      if (!hazardId) {
        const { data, error } = await supabase.from('hazards').insert([payload]).select().single();
        if (error) throw error;
        hazardId = data.id;
        hazardNumber = data.hazard_number;

        await supabase.from('audit_logs').insert([{
          module: 'Hazards',
          action: 'Logged Hazard',
          reference: `HAZ-${String(data.hazard_number).padStart(4, '0')}`,
        }]);
      } else {
        const { error } = await supabase.from('hazards').update(payload).eq('id', hazardId);
        if (error) throw error;

        await supabase.from('hazard_photos').delete().eq('hazard_id', hazardId);
      }

      // Save photos
      for (const photo of values.photos) {
        const file = files[photo.id];
        if (file) {
          const fileExt = file.name.split('.').pop();
          const fileName = `hazard-${hazardId}-${Date.now()}.${fileExt}`;
          const { error: uploadError } = await supabase.storage.from('inspection-photos').upload(fileName, file);
          if (uploadError) throw uploadError;
          const { data: urlData } = supabase.storage.from('inspection-photos').getPublicUrl(fileName);

          await supabase.from('hazard_photos').insert([{
            hazard_id: hazardId,
            photo_url: urlData.publicUrl,
            caption: photo.caption ?? '',
          }]);
        }
      }

      // Auto-generate CAPA if required (new hazards only)
      if (values.requiresCapa && hazardNumber) {
        await supabase.from('capa_actions').insert([{
          action_title: `Hazard: ${values.entryType}`,
          description: values.description,
          source_type: 'Hazard / Observation',
          source_reference: `HAZ-${String(hazardNumber).padStart(4, '0')}`,
          action_type: 'Corrective',
          priority: computedRisk >= 16 ? 'Critical' : computedRisk >= 10 ? 'High' : computedRisk >= 5 ? 'Medium' : 'Low',
          owner: 'Unassigned',
          due_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          status: 'open',
        }]);
      }

      alert('Hazard saved successfully!');
      navigate('/hazards');
    } catch (error: any) {
      alert('Error saving hazard: ' + error.message);
    }
  };

  if (loading) return <LoadingState message="Loading hazard..." />;

  return (
    <div>
      <div className="page-header">
        <div className="header-left">
          <Link to="/hazards" className="back-link"><ArrowLeft size={24} /></Link>
          <div>
            <h1>{id ? 'Edit Hazard' : 'Log Hazard / Observation'}</h1>
            <p className="page-subtitle">Record a hazard, unsafe act, or positive observation.</p>
          </div>
        </div>
      </div>

      <form className="form-card" onSubmit={handleSubmit(onSubmit)} noValidate>
        <h3 className="form-section-title">1. Observer Details</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Observer Name *</label>
            <input
              type="text"
              className={`form-input ${errors.observerName ? 'input-error' : ''}`}
              {...register('observerName')}
            />
            {errors.observerName && <p className="error-message">{errors.observerName.message}</p>}
          </div>
          <div className="form-group">
            <label>Observer Role / Company</label>
            <input type="text" className="form-input" {...register('observerRole')} />
          </div>
        </div>

        <h3 className="form-section-title mt-32">2. Observation Details</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Entry Type *</label>
            <select
              className={`form-input ${errors.entryType ? 'input-error' : ''}`}
              {...register('entryType')}
            >
              <option value="">Select Type...</option>
              <option value="Hazard">Hazard</option>
              <option value="Unsafe Act">Unsafe Act</option>
              <option value="Unsafe Condition">Unsafe Condition</option>
              <option value="Positive Observation">Positive Observation</option>
            </select>
            {errors.entryType && <p className="error-message">{errors.entryType.message}</p>}
          </div>
          <div className="form-group">
            <label>Date Observed *</label>
            <input
              type="date"
              className={`form-input ${errors.dateObserved ? 'input-error' : ''}`}
              {...register('dateObserved')}
            />
            {errors.dateObserved && <p className="error-message">{errors.dateObserved.message}</p>}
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
            <label>Area / Location Detail</label>
            <input type="text" className="form-input" {...register('area')} />
          </div>
        </div>

        <div className="form-group mt-16">
          <label>Description *</label>
          <textarea
            className={`form-input ${errors.description ? 'input-error' : ''}`}
            rows={3}
            {...register('description')}
          ></textarea>
          {errors.description && <p className="error-message">{errors.description.message}</p>}
        </div>

        {entryType && entryType !== 'Positive Observation' && (
          <>
            <h3 className="form-section-title mt-32">3. Risk Assessment</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Likelihood (1-5)</label>
                <select
                  className={`form-input ${errors.likelihood ? 'input-error' : ''}`}
                  {...register('likelihood', { valueAsNumber: true })}
                >
                  <option value={1}>1 - Rare</option>
                  <option value={2}>2 - Unlikely</option>
                  <option value={3}>3 - Possible</option>
                  <option value={4}>4 - Likely</option>
                  <option value={5}>5 - Almost Certain</option>
                </select>
                {errors.likelihood && <p className="error-message">{errors.likelihood.message}</p>}
              </div>
              <div className="form-group">
                <label>Consequence (1-5)</label>
                <select
                  className={`form-input ${errors.consequence ? 'input-error' : ''}`}
                  {...register('consequence', { valueAsNumber: true })}
                >
                  <option value={1}>1 - Insignificant</option>
                  <option value={2}>2 - Minor</option>
                  <option value={3}>3 - Moderate</option>
                  <option value={4}>4 - Major</option>
                  <option value={5}>5 - Catastrophic</option>
                </select>
                {errors.consequence && <p className="error-message">{errors.consequence.message}</p>}
              </div>
              <div className="form-group">
                <label>Risk Score (Auto)</label>
                <div className={`form-input risk-score-display ${getRiskColor(riskScore)}`}>
                  {riskScore} / 25
                </div>
              </div>
            </div>
          </>
        )}

        <h3 className="form-section-title mt-32">4. Actions</h3>
        <div className="form-group">
          <label>Immediate Action Taken</label>
          <textarea className="form-input" rows={2} {...register('immediateAction')}></textarea>
        </div>

        <div className="checkbox-group mt-16">
          <input type="checkbox" id="requiresCapa" {...register('requiresCapa')} />
          <label htmlFor="requiresCapa" className={requiresCapa ? 'text-danger' : ''}>
            Requires CAPA Action
          </label>
        </div>

        <h3 className="form-section-title mt-32">5. Photos</h3>

        <div className="photo-actions-row">
          <button type="button" onClick={handleAddPhoto} className="btn-secondary btn-small">
            <Plus size={14} /> Add Photo
          </button>
        </div>

        {photoFields.length === 0 && <p className="no-findings">No photos added yet.</p>}

        {photoFields.map((field, index) => (
          <div key={field.id} className="photo-row">
            <input
              type="file"
              id={`photo-${field.id}`}
              className="hidden-input"
              onChange={(e) => {
                const file = e.target.files ? e.target.files[0] : null;
                setFiles((prev) => ({ ...prev, [field.id]: file }));
              }}
            />
            <label htmlFor={`photo-${field.id}`} className="file-upload-label photo-row-label">
              <Paperclip size={14} /> {files[field.id]?.name || 'Select Photo'}
            </label>
            <input
              type="text"
              className="form-input photo-caption-input"
              placeholder="Caption"
              {...register(`photos.${index}.caption`)}
            />
            <button type="button" onClick={() => handleRemovePhoto(index)} className="btn-icon danger">
              <Trash2 size={14} />
            </button>
          </div>
        ))}

        <div className="sticky-action-bar">
          <Link to="/hazards" className="btn-secondary">Cancel</Link>
          <button type="submit" className="btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save Hazard'}
          </button>
        </div>
      </form>
    </div>
  );
}