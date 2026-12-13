// src/pages/LogInvestigation.tsx
import { useState, useEffect } from 'react';
import { ArrowLeft, Paperclip } from 'lucide-react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '../lib/supabase';
import { investigationSchema, type InvestigationFormInput, type InvestigationFormValues } from '../lib/schemas/investigation.schema';
import '../styles/Forms.css';
import '../styles/LogInspection.css';

import LoadingState from '../components/LoadingState';

export default function LogInvestigation() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [existingFile, setExistingFile] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<InvestigationFormInput, unknown, InvestigationFormValues>({
    resolver: zodResolver(investigationSchema),
    defaultValues: {
      methodUsed: '5 Whys',
      investigatorName: '',
      investigatorRole: '',
      investigationDate: new Date().toISOString().split('T')[0],
      immediateCause: '',
      rootCause: '',
      contributingFactors: '',
      correctiveActions: '',
      findingsSummary: '',
      status: 'Open',
    },
  });

  useEffect(() => {
    const fetchInvestigation = async () => {
      const { data } = await supabase.from('investigations').select('*').eq('incident_id', id).maybeSingle();
      if (data) {
        reset({
          methodUsed: (data.method_used || '5 Whys') as InvestigationFormInput['methodUsed'],
          investigatorName: data.investigator_name || '',
          investigatorRole: data.investigator_role || '',
          investigationDate: data.investigation_date || '',
          immediateCause: data.immediate_cause || '',
          rootCause: data.root_cause || '',
          contributingFactors: data.contributing_factors || '',
          correctiveActions: data.corrective_actions || '',
          findingsSummary: data.findings_summary || '',
          status: (data.status || 'Open') as InvestigationFormInput['status'],
        });
        setExistingFile(data.report_url || '');
      }
      setLoading(false);
    };
    fetchInvestigation();
  }, [id]);

  const onSubmit = async (values: InvestigationFormValues) => {
    try {
      let reportUrl = existingFile;
      if (selectedFile) {
        const fileExt = selectedFile.name.split('.').pop();
        const fileName = `inv-${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage.from('inspection-photos').upload(fileName, selectedFile);
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage.from('inspection-photos').getPublicUrl(fileName);
        reportUrl = urlData.publicUrl;
      }

      const { data: existing } = await supabase.from('investigations').select('id').eq('incident_id', id).maybeSingle();

      const payload = {
        incident_id: id,
        method_used: values.methodUsed,
        investigator_name: values.investigatorName,
        investigator_role: values.investigatorRole ?? null,
        investigation_date: values.investigationDate,
        immediate_cause: values.immediateCause ?? null,
        root_cause: values.rootCause,
        contributing_factors: values.contributingFactors ?? null,
        corrective_actions: values.correctiveActions ?? null,
        findings_summary: values.findingsSummary ?? null,
        report_url: reportUrl || null,
        status: values.status,
      };

      if (existing) {
        const { error } = await supabase.from('investigations').update(payload).eq('id', existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('investigations').insert([payload]);
        if (error) throw error;
      }

      alert('Investigation saved successfully!');
      navigate(`/incidents/${id}`);
    } catch (error: any) {
      alert('Error saving investigation: ' + error.message);
    }
  };

  if (loading) return <LoadingState message="Loading investigation..." />;

  return (
    <div>
      <div className="page-header">
        <div className="header-left">
          <Link to={`/incidents/${id}`} className="back-link"><ArrowLeft size={24} /></Link>
          <div>
            <h1>Incident Investigation</h1>
            <p className="page-subtitle">Record the root cause and corrective actions.</p>
          </div>
        </div>
      </div>

      <form className="form-card" onSubmit={handleSubmit(onSubmit)} noValidate>
        <h3 className="form-section-title">1. Investigation Details</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Method Used</label>
            <select className="form-input" {...register('methodUsed')}>
              <option value="5 Whys">5 Whys</option>
              <option value="Fishbone (Ishikawa)">Fishbone (Ishikawa)</option>
              <option value="ICAM">ICAM</option>
              <option value="TapRooT">TapRooT</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className="form-group">
            <label>Investigator Name *</label>
            <input
              type="text"
              className={`form-input ${errors.investigatorName ? 'input-error' : ''}`}
              {...register('investigatorName')}
            />
            {errors.investigatorName && <p className="error-message">{errors.investigatorName.message}</p>}
          </div>

          <div className="form-group">
            <label>Investigator Role</label>
            <input type="text" className="form-input" {...register('investigatorRole')} />
          </div>

          <div className="form-group">
            <label>Investigation Date</label>
            <input
              type="date"
              className={`form-input ${errors.investigationDate ? 'input-error' : ''}`}
              {...register('investigationDate')}
            />
            {errors.investigationDate && <p className="error-message">{errors.investigationDate.message}</p>}
          </div>
        </div>

        <h3 className="form-section-title mt-32">2. Causes</h3>
        <div className="form-group mb-16">
          <label>Immediate Cause</label>
          <textarea className="form-input" rows={2} {...register('immediateCause')}></textarea>
        </div>
        <div className="form-group mb-16">
          <label>Root Cause *</label>
          <textarea
            className={`form-input ${errors.rootCause ? 'input-error' : ''}`}
            rows={3}
            {...register('rootCause')}
          ></textarea>
          {errors.rootCause && <p className="error-message">{errors.rootCause.message}</p>}
        </div>
        <div className="form-group mb-16">
          <label>Contributing Factors</label>
          <textarea className="form-input" rows={2} {...register('contributingFactors')}></textarea>
        </div>

        <h3 className="form-section-title mt-32">3. Actions & Summary</h3>
        <div className="form-group mb-16">
          <label>Corrective Actions</label>
          <textarea className="form-input" rows={3} {...register('correctiveActions')}></textarea>
        </div>
        <div className="form-group mb-16">
          <label>Findings Summary</label>
          <textarea className="form-input" rows={2} {...register('findingsSummary')}></textarea>
        </div>

        <h3 className="form-section-title mt-32">4. Status & Evidence</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Status</label>
            <select className="form-input" {...register('status')}>
              <option value="Open">Open</option>
              <option value="Closed">Closed</option>
            </select>
          </div>
        </div>

        {existingFile && (
          <div className="mb-12 mt-16">
            <a href={existingFile} target="_blank" rel="noreferrer" className="evidence-link">View Current Report</a>
          </div>
        )}
        <div className="upload-container">
          <input
            type="file"
            id="inv-file"
            className="hidden-input"
            onChange={(e) => setSelectedFile(e.target.files ? e.target.files[0] : null)}
          />
          <label htmlFor="inv-file" className="upload-label">
            <Paperclip size={24} color="var(--text-muted)" />
            <span className="upload-text">{selectedFile ? selectedFile.name : 'Upload Investigation Report'}</span>
          </label>
        </div>

        <div className="sticky-action-bar">
          <Link to={`/incidents/${id}`} className="btn-secondary">Cancel</Link>
          <button type="submit" className="btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save Investigation'}
          </button>
        </div>
      </form>
    </div>
  );
}