// src/pages/LogCompliance.tsx
import { useState, useEffect } from 'react';
import { ArrowLeft, Paperclip } from 'lucide-react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '../lib/supabase';
import { complianceSchema, type ComplianceFormInput, type ComplianceFormValues } from '../lib/schemas/compliance.schema';
import '../styles/Forms.css';
import '../styles/LogInspection.css';

import LoadingState from '../components/LoadingState';

export default function LogCompliance() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [existingFile, setExistingFile] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [complianceTypes, setComplianceTypes] = useState<{ id: string, option_value: string }[]>([]);
  const [complianceCategories, setComplianceCategories] = useState<{ id: string, option_value: string }[]>([]);
  const [sitesList, setSitesList] = useState<{ id: string, name: string }[]>([]);
  const [loading, setLoading] = useState(!!id);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ComplianceFormInput, unknown, ComplianceFormValues>({
    resolver: zodResolver(complianceSchema),
    defaultValues: {
      obligationName: '',
      type: '',
      category: '',
      authority: '',
      authorityContact: '',
      referenceNumber: '',
      site: '',
      responsiblePerson: '',
      responsiblePersonRole: '',
      responsiblePersonContact: '',
      issueDate: '',
      expiryDate: '',
      renewalLeadDays: '60',
      notes: '',
    },
  });

  useEffect(() => {
    const fetchOptions = async () => {
      const { data: typeData } = await supabase.from('dropdown_options').select('id, option_value').eq('category', 'compliance_type').order('option_value');
      if (typeData) setComplianceTypes(typeData);

      const { data: catData } = await supabase.from('dropdown_options').select('id, option_value').eq('category', 'compliance_category').order('option_value');
      if (catData) setComplianceCategories(catData);

      const { data: sitesData } = await supabase.from('sites').select('id, name').eq('status', 'active');
      if (sitesData) setSitesList(sitesData);
    };
    fetchOptions();
  }, []);

  useEffect(() => {
    if (!id) return;
    const fetchRecord = async () => {
      try {
        const { data, error } = await supabase.from('compliance_register').select('*').eq('id', id).single();
        if (error) throw error;

        reset({
          obligationName: data.obligation_name || '',
          type: data.type || '',
          category: data.category || '',
          authority: data.authority || '',
          authorityContact: data.authority_contact || '',
          referenceNumber: data.reference_number || '',
          site: data.site || '',
          responsiblePerson: data.responsible_person || '',
          responsiblePersonRole: data.responsible_person_role || '',
          responsiblePersonContact: data.responsible_person_contact || '',
          issueDate: data.issue_date || '',
          expiryDate: data.expiry_date || '',
          renewalLeadDays: data.renewal_lead_days?.toString() || '60',
          notes: data.notes || '',
        });
        setExistingFile(data.file_url || '');
      } catch (error: any) {
        alert('Error loading record: ' + error.message);
        navigate('/compliance');
      } finally {
        setLoading(false);
      }
    };
    fetchRecord();
  }, [id]);

  const onSubmit = async (values: ComplianceFormValues) => {
    try {
      let fileUrl = existingFile;
      if (selectedFile) {
        const fileExt = selectedFile.name.split('.').pop();
        const fileName = `compliance-${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage.from('inspection-photos').upload(fileName, selectedFile);
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage.from('inspection-photos').getPublicUrl(fileName);
        fileUrl = urlData.publicUrl;
      }

      const payload = {
        obligation_name: values.obligationName,
        type: values.type,
        category: values.category,
        authority: values.authority ?? null,
        authority_contact: values.authorityContact ?? null,
        reference_number: values.referenceNumber ?? null,
        site: values.site ?? null,
        responsible_person: values.responsiblePerson ?? null,
        responsible_person_role: values.responsiblePersonRole ?? null,
        responsible_person_contact: values.responsiblePersonContact ?? null,
        issue_date: values.issueDate ?? null,
        expiry_date: values.expiryDate ?? null,
        renewal_lead_days: values.renewalLeadDays ?? 60,
        file_url: fileUrl || null,
        notes: values.notes ?? null,
      };

      if (!id) {
        const { error } = await supabase.from('compliance_register').insert([payload]);
        if (error) throw error;
        await supabase.from('audit_logs').insert([{
          module: 'Compliance',
          action: 'Added Compliance Record',
          reference: values.obligationName,
        }]);
      } else {
        const { error } = await supabase.from('compliance_register').update(payload).eq('id', id);
        if (error) throw error;
      }

      alert('Compliance record saved successfully!');
      navigate('/compliance');
    } catch (error: any) {
      alert('Error saving record: ' + error.message);
    }
  };

  if (loading) return <LoadingState message="Loading compliance record..." />;

  return (
    <div>
      <div className="page-header">
        <div className="header-left">
          <Link to="/compliance" className="back-link"><ArrowLeft size={24} /></Link>
          <div>
            <h1>{id ? 'Edit Compliance Record' : 'Add Compliance Record'}</h1>
            <p className="page-subtitle">Track statutory certificates, licenses, and permits.</p>
          </div>
        </div>
      </div>

      <form className="form-card" onSubmit={handleSubmit(onSubmit)} noValidate>
        <h3 className="form-section-title">1. Core Details</h3>
        <div className="form-grid">
          <div className="form-group span-2">
            <label>Obligation Name *</label>
            <input
              type="text"
              className={`form-input ${errors.obligationName ? 'input-error' : ''}`}
              placeholder="e.g., Fire Certificate - Site A"
              {...register('obligationName')}
            />
            {errors.obligationName && <p className="error-message">{errors.obligationName.message}</p>}
          </div>

          <div className="form-group">
            <label>Type *</label>
            <select
              className={`form-input ${errors.type ? 'input-error' : ''}`}
              {...register('type')}
            >
              <option value="">Select Type...</option>
              {complianceTypes.map((t) => (<option key={t.id} value={t.option_value}>{t.option_value}</option>))}
            </select>
            {errors.type && <p className="error-message">{errors.type.message}</p>}
          </div>

          <div className="form-group">
            <label>Category *</label>
            <select
              className={`form-input ${errors.category ? 'input-error' : ''}`}
              {...register('category')}
            >
              <option value="">Select Category...</option>
              {complianceCategories.map((c) => (<option key={c.id} value={c.option_value}>{c.option_value}</option>))}
            </select>
            {errors.category && <p className="error-message">{errors.category.message}</p>}
          </div>

          <div className="form-group">
            <label>Authority / Regulator</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g., Ghana National Fire Service"
              {...register('authority')}
            />
          </div>

          <div className="form-group">
            <label>Authority Contact</label>
            <input
              type="tel"
              className={`form-input ${errors.authorityContact ? 'input-error' : ''}`}
              placeholder="10-digit Contact"
              {...register('authorityContact')}
            />
            {errors.authorityContact && <p className="error-message">{errors.authorityContact.message}</p>}
          </div>

          <div className="form-group">
            <label>Reference Number</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g., FC-2025-0412"
              {...register('referenceNumber')}
            />
          </div>
        </div>

        <h3 className="form-section-title mt-32">2. Location & Ownership</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Site</label>
            <select className="form-input" {...register('site')}>
              <option value="">Select Site...</option>
              {sitesList.map((s) => (<option key={s.id} value={s.name}>{s.name}</option>))}
            </select>
          </div>

          <div className="form-group">
            <label>Responsible Person Name</label>
            <input type="text" className="form-input" {...register('responsiblePerson')} />
          </div>

          <div className="form-group">
            <label>Responsible Person Role</label>
            <input type="text" className="form-input" {...register('responsiblePersonRole')} />
          </div>

          <div className="form-group">
            <label>Responsible Person Contact</label>
            <input
              type="tel"
              className={`form-input ${errors.responsiblePersonContact ? 'input-error' : ''}`}
              placeholder="10-digit Contact"
              {...register('responsiblePersonContact')}
            />
            {errors.responsiblePersonContact && <p className="error-message">{errors.responsiblePersonContact.message}</p>}
          </div>
        </div>

        <h3 className="form-section-title mt-32">3. Validity & Tracking</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Issue Date</label>
            <input
              type="date"
              className={`form-input ${errors.issueDate ? 'input-error' : ''}`}
              {...register('issueDate')}
            />
            {errors.issueDate && <p className="error-message">{errors.issueDate.message}</p>}
          </div>

          <div className="form-group">
            <label>Expiry Date</label>
            <input
              type="date"
              className={`form-input ${errors.expiryDate ? 'input-error' : ''}`}
              {...register('expiryDate')}
            />
            {errors.expiryDate && <p className="error-message">{errors.expiryDate.message}</p>}
          </div>

          <div className="form-group">
            <label>Renewal Lead Time (Days)</label>
            <input
              type="number"
              className={`form-input ${errors.renewalLeadDays ? 'input-error' : ''}`}
              {...register('renewalLeadDays')}
            />
            {errors.renewalLeadDays && <p className="error-message">{errors.renewalLeadDays.message}</p>}
          </div>
        </div>

        <h3 className="form-section-title mt-32">4. Document & Notes</h3>
        {existingFile && (
          <div className="mb-12">
            <a href={existingFile} target="_blank" rel="noreferrer" className="evidence-link">View Current Document</a>
          </div>
        )}
        <div className="upload-container">
          <input
            type="file"
            id="compliance-file"
            className="hidden-input"
            onChange={(e) => setSelectedFile(e.target.files ? e.target.files[0] : null)}
          />
          <label htmlFor="compliance-file" className="upload-label">
            <Paperclip size={24} color="var(--text-muted)" />
            <span className="upload-text">{selectedFile ? selectedFile.name : 'Upload Certificate / License (PDF or Image)'}</span>
          </label>
        </div>

        <div className="form-group mt-16">
          <label>Notes</label>
          <textarea
            className="form-input"
            rows={3}
            placeholder="e.g., Renewal requires an inspection"
            {...register('notes')}
          ></textarea>
        </div>

        <div className="sticky-action-bar">
          <Link to="/compliance" className="btn-secondary">Cancel</Link>
          <button type="submit" className="btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save Record'}
          </button>
        </div>
      </form>
    </div>
  );
}