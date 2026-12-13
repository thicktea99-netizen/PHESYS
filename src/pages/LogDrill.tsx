// src/pages/LogDrill.tsx
import { useState, useEffect } from 'react';
import { ArrowLeft, Plus, Trash2, Paperclip } from 'lucide-react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '../lib/supabase';
import { drillSchema, type DrillFormInput, type DrillFormValues } from '../lib/schemas/drill.schema';
import '../styles/Forms.css';
import '../styles/LogInspection.css';

import LoadingState from '../components/LoadingState';





const emptyPersonnel = () => ({
  id: Date.now(),
  role: 'Drill Coordinator',
  name: '',
  contact: '',
});

export default function LogDrill() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [existingFile, setExistingFile] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [sitesList, setSitesList] = useState<{ id: string, name: string }[]>([]);
  const [drillTypes, setDrillTypes] = useState<{ id: string, option_value: string }[]>([]);
  const [loading, setLoading] = useState(!!id);

  const {
    register,
    control,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<DrillFormInput, unknown, DrillFormValues>({
    resolver: zodResolver(drillSchema),
    defaultValues: {
      drillType: '',
      site: '',
      area: '',
      date: new Date().toISOString().split('T')[0],
      time: new Date().toTimeString().slice(0, 5),
      duration: '',
      totalParticipants: '',
      status: 'Completed',
      participantsNotes: '',
      scenarioDescription: '',
      personnel: [],
      findings: '',
      correctiveActions: '',
      requiresCapa: false,
    },
  });

  const {
    fields: personnelFields,
    append: appendPersonnel,
    remove: removePersonnel,
  } = useFieldArray({ control, name: 'personnel' });

  const requiresCapa = watch('requiresCapa');

  useEffect(() => {
    const fetchData = async () => {
      const { data: sitesData } = await supabase.from('sites').select('id, name').eq('status', 'active');
      if (sitesData) setSitesList(sitesData);

      const { data: typeData } = await supabase.from('dropdown_options').select('id, option_value').eq('category', 'drill_type').order('option_value');
      if (typeData) setDrillTypes(typeData);
    };
    fetchData();
    if (id) fetchDrill();
  }, [id]);

  const fetchDrill = async () => {
    try {
      const { data, error } = await supabase.from('drills').select('*').eq('id', id).single();
      if (error) throw error;

      const { data: pData } = await supabase.from('drill_personnel').select('*').eq('drill_id', id);

      reset({
        drillType: data.drill_type || '',
        site: data.site || '',
        area: data.area || '',
        date: data.date || '',
        time: data.time ? data.time.slice(0, 5) : '',
        duration: data.duration_mins?.toString() || '',
        totalParticipants: data.total_participants?.toString() || '',
        status: (data.status || 'Completed') as DrillFormInput['status'],
        participantsNotes: data.participants_notes || '',
        scenarioDescription: data.scenario_description || '',
        personnel: (pData || []).map((p, index) => ({
          id: Date.now() + index,
          role: p.role || 'Drill Coordinator',
          name: p.name || '',
          contact: p.contact || '',
        })),
        findings: data.findings || '',
        correctiveActions: data.corrective_actions || '',
        requiresCapa: data.requires_capa || false,
      });
      setExistingFile(data.evidence_url || '');
    } catch (error: any) {
      alert('Error loading drill: ' + error.message);
      navigate('/drills');
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (values: DrillFormValues) => {
    try {
      let evidenceUrl = existingFile;
      if (selectedFile) {
        const fileExt = selectedFile.name.split('.').pop();
        const fileName = `drill-${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage.from('inspection-photos').upload(fileName, selectedFile);
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage.from('inspection-photos').getPublicUrl(fileName);
        evidenceUrl = urlData.publicUrl;
      }

      const payload = {
        drill_type: values.drillType,
        site: values.site,
        area: values.area ?? null,
        date: values.date,
        time: values.time,
        duration_mins: values.duration ?? null,
        total_participants: values.totalParticipants ?? null,
        participants_notes: values.participantsNotes ?? null,
        scenario_description: values.scenarioDescription ?? null,
        findings: values.findings ?? null,
        corrective_actions: values.correctiveActions ?? null,
        requires_capa: values.requiresCapa,
        status: values.status,
        evidence_url: evidenceUrl || null,
      };

      let drillId = id;
      let drillNumber: number | null = null;

      if (!drillId) {
        const { data, error } = await supabase.from('drills').insert([payload]).select().single();
        if (error) throw error;
        drillId = data.id;
        drillNumber = data.drill_number;

        await supabase.from('audit_logs').insert([{
          module: 'Drills',
          action: 'Logged Drill',
          reference: `DRL-${String(data.drill_number).padStart(4, '0')}`,
        }]);
      } else {
        const { error } = await supabase.from('drills').update(payload).eq('id', drillId);
        if (error) throw error;
        await supabase.from('drill_personnel').delete().eq('drill_id', drillId);

        const { data: existing } = await supabase.from('drills').select('drill_number').eq('id', drillId).single();
        drillNumber = existing?.drill_number ?? null;
      }

      if (values.personnel.length > 0) {
        const personnelData = values.personnel.map(p => ({
          drill_id: drillId,
          role: p.role,
          name: p.name,
          contact: p.contact ?? null,
        }));
        const { error: pError } = await supabase.from('drill_personnel').insert(personnelData);
        if (pError) throw pError;
      }

      // Auto-create CAPA if requested
      if (values.requiresCapa && drillNumber) {
        const capaPayload = {
          action_title: `Drill Finding: ${values.drillType}`,
          description: values.findings || 'Drill findings require corrective action.',
          source_type: 'Drill',
          source_reference: `DRL-${String(drillNumber).padStart(4, '0')}`,
          action_type: 'Corrective',
          priority: 'Medium',
          owner: 'Unassigned',
          due_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          status: 'open',
        };

        const { error: capaError } = await supabase.from('capa_actions').insert([capaPayload]);

        if (capaError) {
          console.error('CAPA creation failed:', capaError);
          alert('Drill saved, but CAPA creation failed: ' + capaError.message);
        } else {
          console.log('CAPA action created successfully');
        }
      }

      alert('Drill saved successfully!');
      navigate('/drills');
    } catch (error: any) {
      alert('Error saving drill: ' + error.message);
    }
  };

  if (loading) return <LoadingState message="Loading drill..." />;

  return (
    <div>
      <div className="page-header">
        <div className="header-left">
          <Link to="/drills" className="back-link"><ArrowLeft size={24} /></Link>
          <div>
            <h1>{id ? 'Edit Drill' : 'Log Drill / Exercise'}</h1>
            <p className="page-subtitle">Record an emergency drill or exercise.</p>
          </div>
        </div>
      </div>

      <form className="form-card" onSubmit={handleSubmit(onSubmit)} noValidate>
        <h3 className="form-section-title">1. Drill Details</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Drill Type *</label>
            <select
              className={`form-input ${errors.drillType ? 'input-error' : ''}`}
              {...register('drillType')}
            >
              <option value="">Select Type...</option>
              {drillTypes.map((type) => (<option key={type.id} value={type.option_value}>{type.option_value}</option>))}
            </select>
            {errors.drillType && <p className="error-message">{errors.drillType.message}</p>}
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
            <input type="text" className="form-input" {...register('area')} />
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
        </div>

        <h3 className="form-section-title mt-32">2. Participants & Scenario</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Total Participants</label>
            <input
              type="number"
              className={`form-input ${errors.totalParticipants ? 'input-error' : ''}`}
              {...register('totalParticipants')}
            />
            {errors.totalParticipants && <p className="error-message">{errors.totalParticipants.message}</p>}
          </div>

          <div className="form-group">
            <label>Status</label>
            <select className="form-input" {...register('status')}>
              <option value="Planned">Planned</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>

          <div className="form-group span-2">
            <label>Participants Names / Departments</label>
            <textarea
              className="form-input"
              rows={2}
              placeholder="e.g., All site crew, 3 subcontractors"
              {...register('participantsNotes')}
            ></textarea>
          </div>

          <div className="form-group span-2">
            <label>Scenario Description</label>
            <textarea
              className="form-input"
              rows={3}
              placeholder="Describe the simulated scenario..."
              {...register('scenarioDescription')}
            ></textarea>
          </div>
        </div>

        <div className="findings-container mt-32">
          <div className="findings-header">
            <div><h3>Key Personnel</h3><p>Add the key personnel involved in this drill.</p></div>
            <button type="button" onClick={() => appendPersonnel(emptyPersonnel())} className="btn-primary btn-small">
              <Plus size={16} /> Add Personnel
            </button>
          </div>

          {personnelFields.map((field, index) => (
            <div key={field.id} className="witness-row personnel-row">
              <select
                className={`form-input ${errors.personnel?.[index]?.role ? 'input-error' : ''}`}
                {...register(`personnel.${index}.role`)}
              >
                <option value="Drill Coordinator">Drill Coordinator</option>
                <option value="Safety Officer">Safety Officer</option>
                <option value="Fire Warden">Fire Warden</option>
                <option value="First Aider">First Aider</option>
                <option value="Other">Other</option>
              </select>

              <div className="personnel-row-name">
                <input
                  type="text"
                  className={`form-input ${errors.personnel?.[index]?.name ? 'input-error' : ''}`}
                  placeholder="Name"
                  {...register(`personnel.${index}.name`)}
                />
                {errors.personnel?.[index]?.name && (
                  <p className="error-message">{errors.personnel[index]?.name?.message}</p>
                )}
              </div>

              <div className="personnel-row-contact">
                <input
                  type="tel"
                  className={`form-input ${errors.personnel?.[index]?.contact ? 'input-error' : ''}`}
                  placeholder="10-digit Contact"
                  {...register(`personnel.${index}.contact`)}
                />
                {errors.personnel?.[index]?.contact && (
                  <p className="error-message">{errors.personnel[index]?.contact?.message}</p>
                )}
              </div>

              <button type="button" onClick={() => removePersonnel(index)} className="btn-icon danger">
                <Trash2 size={18} />
              </button>
            </div>
          ))}
        </div>

        <h3 className="form-section-title mt-32">3. Findings & Actions</h3>
        <div className="form-group mb-16">
          <label>Findings / Observations</label>
          <textarea
            className="form-input"
            rows={3}
            placeholder="What worked? What didn't?"
            {...register('findings')}
          ></textarea>
        </div>

        <div className="form-group mb-16">
          <label>Corrective Actions</label>
          <textarea className="form-input" rows={3} {...register('correctiveActions')}></textarea>
        </div>

        <div className="checkbox-group">
          <input type="checkbox" id="requiresCapa" {...register('requiresCapa')} />
          <label htmlFor="requiresCapa" className={requiresCapa ? 'text-danger' : ''}>
            Requires CAPA Action
          </label>
        </div>

        <h3 className="form-section-title mt-32">4. Evidence</h3>
        {existingFile && (
          <div className="mb-12">
            <a href={existingFile} target="_blank" rel="noreferrer" className="evidence-link">View Current Evidence</a>
          </div>
        )}
        <div className="upload-container">
          <input
            type="file"
            id="drill-file"
            className="hidden-input"
            onChange={(e) => setSelectedFile(e.target.files ? e.target.files[0] : null)}
          />
          <label htmlFor="drill-file" className="upload-label">
            <Paperclip size={24} color="var(--text-muted)" />
            <span className="upload-text">{selectedFile ? selectedFile.name : 'Upload Photos / Scanned Drill Report'}</span>
          </label>
        </div>

        <div className="sticky-action-bar">
          <Link to="/drills" className="btn-secondary">Cancel</Link>
          <button type="submit" className="btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save Drill'}
          </button>
        </div>
      </form>
    </div>
  );
}