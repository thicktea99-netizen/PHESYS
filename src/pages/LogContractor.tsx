// src/pages/LogContractor.tsx
import { useState, useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '../lib/supabase';
import { contractorSchema, type ContractorFormInput, type ContractorFormValues } from '../lib/schemas/contractor.schema';
import '../styles/Forms.css';
import '../styles/LogInspection.css';

export default function LogContractor() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [companyTypes, setCompanyTypes] = useState<{ id: string, option_value: string }[]>([]);
  const [prequalStatuses, setPrequalStatuses] = useState<{ id: string, option_value: string }[]>([]);
  const [loading, setLoading] = useState(!!id);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContractorFormInput, unknown, ContractorFormValues>({
    resolver: zodResolver(contractorSchema),
    defaultValues: {
      companyName: '',
      companyType: '',
      scopeOfWork: '',
      hseContactPerson: '',
      hseContact: '',
      hseContactEmail: '',
      prequalificationStatus: '',
      registrationDate: new Date().toISOString().split('T')[0],
      hsePlanSubmitted: false,
      insuranceDetails: '',
      insuranceExpiry: '',
      workersOnSite: '',
      remarks: '',
    },
  });

  useEffect(() => {
    const fetchData = async () => {
      const { data: typeData } = await supabase
        .from('dropdown_options')
        .select('id, option_value')
        .eq('category', 'contractor_type')
        .order('option_value');
      if (typeData) setCompanyTypes(typeData);

      const { data: statusData } = await supabase
        .from('dropdown_options')
        .select('id, option_value')
        .eq('category', 'prequalification_status')
        .order('option_value');
      if (statusData) setPrequalStatuses(statusData);
    };
    fetchData();
    if (id) fetchContractor();
  }, [id]);

  const fetchContractor = async () => {
    try {
      const { data, error } = await supabase.from('contractors').select('*').eq('id', id).single();
      if (error) throw error;

      reset({
        companyName: data.company_name || '',
        companyType: data.company_type || '',
        scopeOfWork: data.scope_of_work || '',
        hseContactPerson: data.hse_contact_person || '',
        hseContact: data.hse_contact || '',
        hseContactEmail: data.hse_contact_email || '',
        prequalificationStatus: data.prequalification_status || '',
        registrationDate: data.registration_date || '',
        hsePlanSubmitted: data.hse_plan_submitted || false,
        insuranceDetails: data.insurance_details || '',
        insuranceExpiry: data.insurance_expiry || '',
        workersOnSite: data.workers_on_site?.toString() || '',
        remarks: data.remarks || '',
      });
    } catch (error: any) {
      alert('Error loading contractor: ' + error.message);
      navigate('/contractors');
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (values: ContractorFormValues) => {
    try {
      const payload = {
        company_name: values.companyName,
        company_type: values.companyType,
        scope_of_work: values.scopeOfWork ?? null,
        hse_contact_person: values.hseContactPerson ?? null,
        hse_contact: values.hseContact ?? null,
        hse_contact_email: values.hseContactEmail ?? null,
        prequalification_status: values.prequalificationStatus ?? null,
        registration_date: values.registrationDate ?? null,
        hse_plan_submitted: values.hsePlanSubmitted,
        insurance_details: values.insuranceDetails ?? null,
        insurance_expiry: values.insuranceExpiry ?? null,
        workers_on_site: values.workersOnSite ?? null,
        remarks: values.remarks ?? null,
      };

      if (!id) {
        const { error } = await supabase.from('contractors').insert([payload]);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('contractors').update(payload).eq('id', id);
        if (error) throw error;
      }

      alert(`Contractor ${id ? 'updated' : 'registered'} successfully!`);
      navigate(id ? `/contractors/${id}` : '/contractors');
    } catch (error: any) {
      alert('Error saving contractor: ' + error.message);
    }
  };

  if (loading) return <div className="loading-state">Loading contractor...</div>;

  return (
    <div>
      <div className="page-header">
        <div className="header-left">
          <Link to="/contractors" className="back-link"><ArrowLeft size={24} /></Link>
          <div>
            <h1>{id ? 'Edit Contractor' : 'Register Contractor'}</h1>
            <p className="page-subtitle">Manage contractor details, HSE compliance, and audits.</p>
          </div>
        </div>
      </div>

      <form className="form-card" onSubmit={handleSubmit(onSubmit)} noValidate>
        <h3 className="form-section-title">1. Company Details</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Company Name *</label>
            <input
              type="text"
              className={`form-input ${errors.companyName ? 'input-error' : ''}`}
              placeholder="e.g., ABC Scaffolding Ltd"
              {...register('companyName')}
            />
            {errors.companyName && <p className="error-message">{errors.companyName.message}</p>}
          </div>

          <div className="form-group">
            <label>Company Type *</label>
            <select
              className={`form-input ${errors.companyType ? 'input-error' : ''}`}
              {...register('companyType')}
            >
              <option value="">Select Type...</option>
              {companyTypes.map((t) => (
                <option key={t.id} value={t.option_value}>{t.option_value}</option>
              ))}
            </select>
            {errors.companyType && <p className="error-message">{errors.companyType.message}</p>}
          </div>

          <div className="form-group span-2">
            <label>Scope of Work</label>
            <textarea
              className="form-input"
              rows={2}
              placeholder="e.g., Scaffolding erection and dismantling"
              {...register('scopeOfWork')}
            ></textarea>
          </div>
        </div>

        <h3 className="form-section-title mt-32">2. HSE Contact</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>HSE Contact Person</label>
            <input type="text" className="form-input" {...register('hseContactPerson')} />
          </div>

          <div className="form-group">
            <label>HSE Contact Phone</label>
            <input
              type="tel"
              className={`form-input ${errors.hseContact ? 'input-error' : ''}`}
              placeholder="10-digit phone"
              {...register('hseContact')}
            />
            {errors.hseContact && <p className="error-message">{errors.hseContact.message}</p>}
          </div>

          <div className="form-group">
            <label>HSE Contact Email</label>
            <input
              type="email"
              className={`form-input ${errors.hseContactEmail ? 'input-error' : ''}`}
              placeholder="e.g., hse@abscaffolding.com"
              {...register('hseContactEmail')}
            />
            {errors.hseContactEmail && <p className="error-message">{errors.hseContactEmail.message}</p>}
          </div>
        </div>

        <h3 className="form-section-title mt-32">3. Prequalification</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Prequalification Status</label>
            <select className="form-input" {...register('prequalificationStatus')}>
              <option value="">Select Status...</option>
              {prequalStatuses.map((s) => (
                <option key={s.id} value={s.option_value}>{s.option_value}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Registration Date</label>
            <input type="date" className="form-input" {...register('registrationDate')} />
          </div>

          <div className="form-group checkbox-field">
            <label className="inline-checkbox-label">
              <input type="checkbox" {...register('hsePlanSubmitted')} /> HSE Plan Submitted
            </label>
          </div>
        </div>

        <h3 className="form-section-title mt-32">4. Insurance</h3>
        <div className="form-grid">
          <div className="form-group span-2">
            <label>Insurance Details</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g., Policy #INS-2025-0412, Ghana Insurers"
              {...register('insuranceDetails')}
            />
          </div>

          <div className="form-group">
            <label>Insurance Expiry</label>
            <input type="date" className="form-input" {...register('insuranceExpiry')} />
          </div>
        </div>

        <h3 className="form-section-title mt-32">5. Site Presence & Notes</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Workers on Site</label>
            <input
              type="number"
              className={`form-input ${errors.workersOnSite ? 'input-error' : ''}`}
              placeholder="e.g., 15"
              {...register('workersOnSite')}
            />
            {errors.workersOnSite && <p className="error-message">{errors.workersOnSite.message}</p>}
          </div>

          <div className="form-group span-2">
            <label>Remarks</label>
            <textarea className="form-input" rows={3} {...register('remarks')}></textarea>
          </div>
        </div>

        <div className="sticky-action-bar">
          <Link to="/contractors" className="btn-secondary">Cancel</Link>
          <button type="submit" className="btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : (id ? 'Update Contractor' : 'Register Contractor')}
          </button>
        </div>
      </form>
    </div>
  );
}