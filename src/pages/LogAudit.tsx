// src/pages/LogAudit.tsx
import { useState, useEffect } from 'react';
import { ArrowLeft, Plus, Trash2, Paperclip } from 'lucide-react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '../lib/supabase';

import LoadingState from '../components/LoadingState';

import { auditSchema, type AuditFormInput, type AuditFormValues, type AuditFindingValues } from '../lib/schemas/audit.schema';

import '../styles/Forms.css';
import '../styles/LogInspection.css';

const emptyAuditor = () => ({ id: Date.now(), name: '', role: '', contact: '' });
const emptyFinding = () => ({
  id: Date.now(),
  findingType: 'Non-Conformance' as const,
  severity: 'Medium' as const,
  description: '',
  responsiblePerson: '',
  dueDate: '',
  status: 'Open' as const,
  requiresCapa: false,
});

export default function LogAudit() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [existingFile, setExistingFile] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [sitesList, setSitesList] = useState<{ id: string, name: string }[]>([]);
  const [auditTypes, setAuditTypes] = useState<{ id: string, option_value: string }[]>([]);
  const [loading, setLoading] = useState(!!id);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AuditFormInput, unknown, AuditFormValues>({
    resolver: zodResolver(auditSchema),
    defaultValues: {
      title: '',
      auditType: '',
      site: '',
      auditDate: new Date().toISOString().split('T')[0],
      status: 'Open',
      score: '',
      summary: '',
      auditors: [],
      findings: [],
    },
  });

  const {
    fields: auditorFields,
    append: appendAuditor,
    remove: removeAuditor,
  } = useFieldArray({ control, name: 'auditors' });

  const {
    fields: findingFields,
    append: appendFinding,
    remove: removeFinding,
  } = useFieldArray({ control, name: 'findings' });

  useEffect(() => {
    const fetchData = async () => {
      const { data: sitesData } = await supabase.from('sites').select('id, name').eq('status', 'active');
      if (sitesData) setSitesList(sitesData);
      const { data: typeData } = await supabase.from('dropdown_options').select('id, option_value').eq('category', 'audit_type').order('option_value');
      if (typeData) setAuditTypes(typeData);
    };
    fetchData();
    if (id) fetchAuditData();
  }, [id]);

  const fetchAuditData = async () => {
    try {
      const { data: auditData, error } = await supabase.from('audits').select('*').eq('id', id).single();
      if (error) throw error;

      const { data: teamData } = await supabase.from('audit_team').select('*').eq('audit_id', id);
      const { data: findingsData } = await supabase.from('audit_findings').select('*').eq('audit_id', id);

      reset({
        title: auditData.title || '',
        auditType: auditData.audit_type || '',
        site: auditData.site || '',
        auditDate: auditData.audit_date || '',
        status: (auditData.status || 'Open') as AuditFormInput['status'],
        score: auditData.score || '',
        summary: auditData.summary || '',
        auditors: (teamData || []).map((t, index) => ({
          id: Date.now() + index,
          name: t.auditor_name || '',
          role: t.auditor_role || '',
          contact: t.auditor_contact || '',
        })),
        findings: (findingsData || []).map((f, index) => ({
          id: Date.now() + index + 100,
          findingType: (f.finding_type || 'Non-Conformance') as AuditFindingValues['findingType'],
          severity: (f.severity || 'Medium') as AuditFindingValues['severity'],
          description: f.description || '',
          responsiblePerson: f.responsible_person || '',
          dueDate: f.due_date || '',
          status: (f.status || 'Open') as AuditFindingValues['status'],
          requiresCapa: f.requires_capa || false,
        })),
      });
      setExistingFile(auditData.report_url || '');
    } catch (error: any) {
      alert('Error loading audit: ' + error.message);
      navigate('/audits');
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (values: AuditFormValues) => {
    try {
      let reportUrl = existingFile;
      if (selectedFile) {
        const fileExt = selectedFile.name.split('.').pop();
        const fileName = `audit-${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage.from('inspection-photos').upload(fileName, selectedFile);
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage.from('inspection-photos').getPublicUrl(fileName);
        reportUrl = urlData.publicUrl;
      }

      let auditId = id;
      let auditNumber: number | null = null;

      if (!auditId) {
        const { data, error } = await supabase.from('audits').insert([{
          title: values.title,
          audit_type: values.auditType,
          site: values.site,
          audit_date: values.auditDate,
          status: values.status,
          score: values.score ?? null,
          summary: values.summary ?? null,
          report_url: reportUrl || null,
        }]).select().single();
        if (error) throw error;
        auditId = data.id;
        auditNumber = data.audit_number;

        await supabase.from('audit_logs').insert([{
          module: 'Audits',
          action: 'Logged Audit',
          reference: `AUD-${String(data.audit_number).padStart(4, '0')}`,
        }]);
      } else {
        const { error } = await supabase.from('audits').update({
          title: values.title,
          audit_type: values.auditType,
          site: values.site,
          audit_date: values.auditDate,
          status: values.status,
          score: values.score ?? null,
          summary: values.summary ?? null,
          report_url: reportUrl || null,
        }).eq('id', auditId);
        if (error) throw error;
        await supabase.from('audit_team').delete().eq('audit_id', auditId);
        await supabase.from('audit_findings').delete().eq('audit_id', auditId);

        const { data: existing } = await supabase.from('audits').select('audit_number').eq('id', auditId).single();
        auditNumber = existing?.audit_number ?? null;
      }

      // Save auditors
      const auditorData = values.auditors.map(a => ({
        audit_id: auditId,
        auditor_name: a.name,
        auditor_role: a.role ?? null,
        auditor_contact: a.contact ?? null,
      }));
      const { error: audError } = await supabase.from('audit_team').insert(auditorData);
      if (audError) throw audError;

      // Save findings + optional CAPA
      if (values.findings.length > 0) {
        const findingsData = values.findings.map(f => ({
          audit_id: auditId,
          finding_type: f.findingType,
          description: f.description,
          severity: f.severity,
          responsible_person: f.responsiblePerson ?? null,
          due_date: f.dueDate ?? null,
          status: f.status,
          requires_capa: f.requiresCapa,
        }));
        const { error: findError } = await supabase.from('audit_findings').insert(findingsData);
        if (findError) throw findError;

        const capaFindings = values.findings.filter(f => f.requiresCapa);
        if (capaFindings.length > 0) {
          const capaData = capaFindings.map(f => ({
            action_title: `Audit Finding: ${f.findingType}`,
            description: f.description,
            source_type: 'Audit',
            source_reference: `AUD-${auditNumber ? String(auditNumber).padStart(4, '0') : (id ? 'EDIT' : 'NEW')}`,
            action_type: 'Corrective',
            priority: f.severity,
            owner: f.responsiblePerson || 'Unassigned',
            due_date: f.dueDate || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
            status: 'open',
          }));
          await supabase.from('capa_actions').insert(capaData);
        }
      }

      alert('Audit saved successfully!');
      navigate('/audits');
    } catch (error: any) {
      alert('Error saving: ' + error.message);
    }
  };

  if (loading) return <LoadingState message="Loading audit..." />;

  return (
    <div>
      <div className="page-header">
        <div className="header-left">
          <Link to="/audits" className="back-link"><ArrowLeft size={24} /></Link>
          <div>
            <h1>{id ? 'Edit Audit' : 'Log Audit'}</h1>
            <p className="page-subtitle">Record an internal or external audit.</p>
          </div>
        </div>
      </div>

      <form className="form-card" onSubmit={handleSubmit(onSubmit)} noValidate>
        <h3 className="form-section-title">1. Audit Details</h3>
        <div className="form-grid">
          <div className="form-group span-2">
            <label>Audit Title *</label>
            <input
              type="text"
              className={`form-input ${errors.title ? 'input-error' : ''}`}
              {...register('title')}
            />
            {errors.title && <p className="error-message">{errors.title.message}</p>}
          </div>

          <div className="form-group">
            <label>Audit Type *</label>
            <select
              className={`form-input ${errors.auditType ? 'input-error' : ''}`}
              {...register('auditType')}
            >
              <option value="">Select Type...</option>
              {auditTypes.map((type) => (<option key={type.id} value={type.option_value}>{type.option_value}</option>))}
            </select>
            {errors.auditType && <p className="error-message">{errors.auditType.message}</p>}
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
            <label>Audit Date *</label>
            <input
              type="date"
              className={`form-input ${errors.auditDate ? 'input-error' : ''}`}
              {...register('auditDate')}
            />
            {errors.auditDate && <p className="error-message">{errors.auditDate.message}</p>}
          </div>

          <div className="form-group">
            <label>Status</label>
            <select className="form-input" {...register('status')}>
              <option value="Open">Open</option>
              <option value="Actions Pending">Actions Pending</option>
              <option value="Closed">Closed</option>
            </select>
          </div>

          <div className="form-group">
            <label>Score / Rating</label>
            <input type="text" className="form-input" {...register('score')} />
          </div>

          <div className="form-group span-2">
            <label>Summary</label>
            <textarea className="form-input" rows={2} {...register('summary')}></textarea>
          </div>
        </div>

        <div className="findings-container mt-32">
          <div className="findings-header">
            <div><h3>2. Audit Team</h3></div>
            <button type="button" onClick={() => appendAuditor(emptyAuditor())} className="btn-secondary btn-small">
              <Plus size={16} /> Add Auditor
            </button>
          </div>

          {auditorFields.length === 0 && (
            <p className="no-findings">No auditors added yet. Add at least one.</p>
          )}
          {errors.auditors?.message && (
            <p className="error-message">{errors.auditors.message}</p>
          )}

          {auditorFields.map((field, index) => (
            <div key={field.id} className="witness-row auditor-row">
              <div className="auditor-row-name">
                <input
                  type="text"
                  className={`form-input ${errors.auditors?.[index]?.name ? 'input-error' : ''}`}
                  placeholder="Name"
                  {...register(`auditors.${index}.name`)}
                />
                {errors.auditors?.[index]?.name && (
                  <p className="error-message">{errors.auditors[index]?.name?.message}</p>
                )}
              </div>

              <input type="text" className="form-input" placeholder="Role" {...register(`auditors.${index}.role`)} />

              <div className="auditor-row-contact">
                <input
                  type="tel"
                  className={`form-input ${errors.auditors?.[index]?.contact ? 'input-error' : ''}`}
                  placeholder="10-digit Contact"
                  {...register(`auditors.${index}.contact`)}
                />
                {errors.auditors?.[index]?.contact && (
                  <p className="error-message">{errors.auditors[index]?.contact?.message}</p>
                )}
              </div>

              <button type="button" onClick={() => removeAuditor(index)} className="btn-icon danger">
                <Trash2 size={18} />
              </button>
            </div>
          ))}
        </div>

        <div className="findings-container mt-32">
          <div className="findings-header">
            <div><h3>3. Audit Findings</h3></div>
            <button type="button" onClick={() => appendFinding(emptyFinding())} className="btn-primary btn-small">
              <Plus size={16} /> Add Finding
            </button>
          </div>

          {findingFields.map((field, index) => (
            <div key={field.id} className="finding-card">
              <div className="finding-card-header">
                <h4>Finding #{index + 1}</h4>
                <button type="button" onClick={() => removeFinding(index)} className="btn-icon danger">
                  <Trash2 size={16} />
                </button>
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label>Type</label>
                  <select className="form-input" {...register(`findings.${index}.findingType`)}>
                    <option value="Non-Conformance">Non-Conformance</option>
                    <option value="Observation">Observation</option>
                    <option value="Positive Practice">Positive Practice</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Severity</label>
                  <select className="form-input" {...register(`findings.${index}.severity`)}>
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>

                <div className="form-group span-2">
                  <label>Description *</label>
                  <input
                    type="text"
                    className={`form-input ${errors.findings?.[index]?.description ? 'input-error' : ''}`}
                    {...register(`findings.${index}.description`)}
                  />
                  {errors.findings?.[index]?.description && (
                    <p className="error-message">{errors.findings[index]?.description?.message}</p>
                  )}
                </div>

                <div className="form-group">
                  <label>Responsible Person</label>
                  <input type="text" className="form-input" {...register(`findings.${index}.responsiblePerson`)} />
                </div>

                <div className="form-group">
                  <label>Due Date</label>
                  <input type="date" className="form-input" {...register(`findings.${index}.dueDate`)} />
                </div>

                <div className="form-group">
                  <label>Status</label>
                  <select className="form-input" {...register(`findings.${index}.status`)}>
                    <option value="Open">Open</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Closed">Closed</option>
                  </select>
                </div>
              </div>

              <div className="finding-footer">
                <div className="checkbox-group">
                  <input
                    type="checkbox"
                    id={`capa-${field.id}`}
                    {...register(`findings.${index}.requiresCapa`)}
                  />
                  <label htmlFor={`capa-${field.id}`}>Requires CAPA Action</label>
                </div>
              </div>
            </div>
          ))}
        </div>

        <h3 className="form-section-title mt-32">4. Attachments</h3>
        {existingFile && (
          <div className="mb-12">
            <a href={existingFile} target="_blank" rel="noreferrer" className="evidence-link">View Current Report</a>
          </div>
        )}
        <div className="upload-container">
          <input
            type="file"
            id="audit-file"
            className="hidden-input"
            onChange={(e) => setSelectedFile(e.target.files ? e.target.files[0] : null)}
          />
          <label htmlFor="audit-file" className="upload-label">
            <Paperclip size={24} color="var(--text-muted)" />
            <span className="upload-text">{selectedFile ? selectedFile.name : 'Upload New Report (Replaces Old)'}</span>
          </label>
        </div>

        <div className="sticky-action-bar">
          <Link to="/audits" className="btn-secondary">Cancel</Link>
          <button type="submit" className="btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save Audit'}
          </button>
        </div>
      </form>
    </div>
  );
}