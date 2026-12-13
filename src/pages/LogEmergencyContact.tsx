// src/pages/LogEmergencyContact.tsx
import { useState, useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '../lib/supabase';
import {
  emergencyContactSchema,
  type EmergencyContactFormInput,
  type EmergencyContactFormValues,
} from '../lib/schemas/emergencyContact.schema';
import '../styles/Forms.css';
import '../styles/LogInspection.css';

import LoadingState from '../components/LoadingState';

export default function LogEmergencyContact() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [sitesList, setSitesList] = useState<{ id: string, name: string }[]>([]);
  const [loading, setLoading] = useState(!!id);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EmergencyContactFormInput, unknown, EmergencyContactFormValues>({
    resolver: zodResolver(emergencyContactSchema),
    defaultValues: {
      name: '',
      role: '',
      company: '',
      serviceType: undefined,
      category: undefined,
      site: '',
      primaryContact: '',
      alternativeContact: '',
      notes: '',
    },
  });

  useEffect(() => {
    const fetchSites = async () => {
      const { data } = await supabase.from('sites').select('id, name').eq('status', 'active');
      if (data) setSitesList(data);
    };
    fetchSites();
    if (id) fetchContact();
  }, [id]);

  const fetchContact = async () => {
    try {
      const { data, error } = await supabase.from('emergency_contacts').select('*').eq('id', id).single();
      if (error) throw error;

      reset({
        name: data.name || '',
        role: data.role || '',
        company: data.company || '',
        serviceType: (data.service_type || undefined) as EmergencyContactFormInput['serviceType'],
        category: (data.category || undefined) as EmergencyContactFormInput['category'],
        site: data.site || '',
        primaryContact: data.primary_contact || '',
        alternativeContact: data.alternative_contact || '',
        notes: data.notes || '',
      });
    } catch (error: any) {
      alert('Error loading contact: ' + error.message);
      navigate('/emergency-contacts');
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (values: EmergencyContactFormValues) => {
    try {
      const payload = {
        name: values.name,
        role: values.role ?? null,
        company: values.company ?? null,
        primary_contact: values.primaryContact,
        alternative_contact: values.alternativeContact ?? null,
        service_type: values.serviceType,
        category: values.category,
        site: values.site ?? null,
        notes: values.notes ?? null,
      };

      if (!id) {
        const { error } = await supabase.from('emergency_contacts').insert([payload]);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('emergency_contacts').update(payload).eq('id', id);
        if (error) throw error;
      }

      alert('Contact saved successfully!');
      navigate('/emergency-contacts');
    } catch (error: any) {
      alert('Error saving contact: ' + error.message);
    }
  };

  if (loading) return <LoadingState message="Loading contacts..." />;

  return (
    <div>
      <div className="page-header">
        <div className="header-left">
          <Link to="/emergency-contacts" className="back-link">
            <ArrowLeft size={24} />
          </Link>
          <div>
            <h1>{id ? 'Edit Contact' : 'Add Emergency Contact'}</h1>
            <p className="page-subtitle">Add a key emergency contact.</p>
          </div>
        </div>
      </div>

      <form className="form-card" onSubmit={handleSubmit(onSubmit)} noValidate>
        <h3 className="form-section-title">1. Contact Details</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Name / Service *</label>
            <input
              type="text"
              className={`form-input ${errors.name ? 'input-error' : ''}`}
              placeholder="e.g., Ghana Fire Service"
              {...register('name')}
            />
            {errors.name && <p className="error-message">{errors.name.message}</p>}
          </div>

          <div className="form-group">
            <label>Role / Position</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g., Duty Officer (optional)"
              {...register('role')}
            />
          </div>

          <div className="form-group">
            <label>Company / Organization</label>
            <input type="text" className="form-input" {...register('company')} />
          </div>

          <div className="form-group">
            <label>Service Type *</label>
            <select
              className={`form-input ${errors.serviceType ? 'input-error' : ''}`}
              {...register('serviceType')}
            >
              <option value="">Select Service Type...</option>
              <option value="General Emergency">General Emergency</option>
              <option value="Fire Service">Fire Service</option>
              <option value="Police">Police</option>
              <option value="Ambulance / Medical">Ambulance / Medical</option>
              <option value="Hospital">Hospital</option>
              <option value="Internal Contact">Internal Contact</option>
              <option value="External Authority">External Authority</option>
            </select>
            {errors.serviceType && <p className="error-message">{errors.serviceType.message}</p>}
          </div>

          <div className="form-group">
            <label>Category *</label>
            <select
              className={`form-input ${errors.category ? 'input-error' : ''}`}
              {...register('category')}
            >
              <option value="">Select Category...</option>
              <option value="Site Management">Site Management</option>
              <option value="HSE Team">HSE Team</option>
              <option value="First Aid">First Aid</option>
              <option value="Fire Warden">Fire Warden</option>
              <option value="Client Representative">Client Representative</option>
              <option value="External Authority">External Authority</option>
              <option value="Hospital">Hospital / Clinic</option>
              <option value="General Emergency">General Emergency</option>
              <option value="Other">Other</option>
            </select>
            {errors.category && <p className="error-message">{errors.category.message}</p>}
          </div>

          <div className="form-group">
            <label>Site</label>
            <select className="form-input" {...register('site')}>
              <option value="">All Sites</option>
              {sitesList.map((s) => (<option key={s.id} value={s.name}>{s.name}</option>))}
            </select>
          </div>
        </div>

        <h3 className="form-section-title mt-32">2. Contact Numbers</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Primary Contact *</label>
            <input
              type="tel"
              className={`form-input ${errors.primaryContact ? 'input-error' : ''}`}
              placeholder="e.g., 112, 999, or 0244123456"
              {...register('primaryContact')}
            />
            {errors.primaryContact && <p className="error-message">{errors.primaryContact.message}</p>}
          </div>

          <div className="form-group">
            <label>Alternative Contact</label>
            <input
              type="tel"
              className={`form-input ${errors.alternativeContact ? 'input-error' : ''}`}
              placeholder="Optional"
              {...register('alternativeContact')}
            />
            {errors.alternativeContact && <p className="error-message">{errors.alternativeContact.message}</p>}
          </div>
        </div>

        <div className="form-group mt-16">
          <label>Notes</label>
          <textarea className="form-input" rows={2} {...register('notes')}></textarea>
        </div>

        <div className="sticky-action-bar">
          <Link to="/emergency-contacts" className="btn-secondary">Cancel</Link>
          <button type="submit" className="btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save Contact'}
          </button>
        </div>
      </form>
    </div>
  );
}