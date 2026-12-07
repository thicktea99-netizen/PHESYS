// src/pages/LogCertification.tsx
import { useState, useEffect } from 'react';
import { ArrowLeft, Paperclip } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '../lib/supabase';
import { certificationSchema, type CertificationFormInput, type CertificationFormValues } from '../lib/schemas/certification.schema';
import '../styles/Forms.css';
import '../styles/LogInspection.css';

export default function LogCertification() {
  const navigate = useNavigate();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [certTypes, setCertTypes] = useState<{ id: string, option_value: string }[]>([]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CertificationFormInput, unknown, CertificationFormValues>({
    resolver: zodResolver(certificationSchema),
    defaultValues: {
      personName: '',
      personRole: '',
      personContact: '',
      company: '',
      certType: '',
      issuingBody: '',
      certificateNo: '',
      issueDate: '',
      expiryDate: '',
      notes: '',
    },
  });

  useEffect(() => {
    const fetchCertTypes = async () => {
      const { data } = await supabase
        .from('dropdown_options')
        .select('id, option_value')
        .eq('category', 'certification_type')
        .order('option_value');
      if (data) setCertTypes(data);
    };
    fetchCertTypes();
  }, []);

  const onSubmit = async (values: CertificationFormValues) => {
    try {
      let fileUrl = null;
      if (selectedFile) {
        const fileExt = selectedFile.name.split('.').pop();
        const fileName = `cert-${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage.from('inspection-photos').upload(fileName, selectedFile);
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage.from('inspection-photos').getPublicUrl(fileName);
        fileUrl = urlData.publicUrl;
      }

      const { error } = await supabase
        .from('certifications')
        .insert([{
          person_name: values.personName,
          person_role: values.personRole ?? null,
          person_contact: values.personContact ?? null,
          company: values.company ?? null,
          cert_type: values.certType,
          issuing_body: values.issuingBody ?? null,
          certificate_no: values.certificateNo ?? null,
          issue_date: values.issueDate ?? null,
          expiry_date: values.expiryDate ?? null,
          file_url: fileUrl,
          notes: values.notes ?? null,
        }]);

      if (error) throw error;

      alert('Certification saved successfully!');
      navigate('/certifications');
    } catch (error: any) {
      alert('Error saving certification: ' + error.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div className="header-left">
          <Link to="/certifications" className="back-link"><ArrowLeft size={24} /></Link>
          <div>
            <h1>Add Certification</h1>
            <p className="page-subtitle">Log a worker's training or certification.</p>
          </div>
        </div>
      </div>

      <form className="form-card" onSubmit={handleSubmit(onSubmit)} noValidate>
        <h3 className="form-section-title">1. Person Details</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Full Name *</label>
            <input
              type="text"
              className={`form-input ${errors.personName ? 'input-error' : ''}`}
              placeholder="e.g., John Mensah"
              {...register('personName')}
            />
            {errors.personName && <p className="error-message">{errors.personName.message}</p>}
          </div>

          <div className="form-group">
            <label>Role / Position</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g., Scaffolder"
              {...register('personRole')}
            />
          </div>

          <div className="form-group">
            <label>Contact Number</label>
            <input
              type="tel"
              className={`form-input ${errors.personContact ? 'input-error' : ''}`}
              placeholder="10-digit Contact"
              {...register('personContact')}
            />
            {errors.personContact && <p className="error-message">{errors.personContact.message}</p>}
          </div>

          <div className="form-group">
            <label>Company / Contractor</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g., ABC Scaffolding"
              {...register('company')}
            />
          </div>
        </div>

        <h3 className="form-section-title mt-32">2. Certification Details</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Certification Type *</label>
            <select
              className={`form-input ${errors.certType ? 'input-error' : ''}`}
              {...register('certType')}
            >
              <option value="">Select Type...</option>
              {certTypes.map((type) => (
                <option key={type.id} value={type.option_value}>{type.option_value}</option>
              ))}
            </select>
            {errors.certType && <p className="error-message">{errors.certType.message}</p>}
          </div>

          <div className="form-group">
            <label>Issuing Body</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g., Ghana Safety Institute"
              {...register('issuingBody')}
            />
          </div>

          <div className="form-group">
            <label>Certificate Number</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g., WAH-2025-0412"
              {...register('certificateNo')}
            />
          </div>
        </div>

        <h3 className="form-section-title mt-32">3. Validity</h3>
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
        </div>

        <h3 className="form-section-title mt-32">4. Evidence & Notes</h3>
        <div className="upload-container">
          <input
            type="file"
            id="cert-file"
            className="hidden-input"
            onChange={(e) => setSelectedFile(e.target.files ? e.target.files[0] : null)}
          />
          <label htmlFor="cert-file" className="upload-label">
            <Paperclip size={24} color="var(--text-muted)" />
            <span className="upload-text">{selectedFile ? selectedFile.name : 'Upload Certificate (PDF or Image)'}</span>
          </label>
        </div>

        <div className="form-group mt-16">
          <label>Notes</label>
          <textarea
            className="form-input"
            rows={3}
            placeholder="e.g., Original seen, copy on file"
            {...register('notes')}
          ></textarea>
        </div>

        <div className="sticky-action-bar">
          <Link to="/certifications" className="btn-secondary">Cancel</Link>
          <button type="submit" className="btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save Certification'}
          </button>
        </div>
      </form>
    </div>
  );
}