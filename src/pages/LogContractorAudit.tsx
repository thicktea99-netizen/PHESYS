// src/pages/LogContractorAudit.tsx
import { useState, useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '../lib/supabase';
import { contractorAuditSchema, type ContractorAuditFormInput, type ContractorAuditFormValues } from '../lib/schemas/contractor.schema';
import '../styles/Forms.css';
import '../styles/LogInspection.css';

export default function LogContractorAudit() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [contractor, setContractor] = useState<{ id: string, company_name: string } | null>(null);
  const [loading, setLoading] = useState(true);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ContractorAuditFormInput, unknown, ContractorAuditFormValues>({
    resolver: zodResolver(contractorAuditSchema),
    defaultValues: {
      auditDate: new Date().toISOString().split('T')[0],
      score: '',
      remarks: '',
    },
  });

  useEffect(() => {
    const fetchContractor = async () => {
      const { data } = await supabase.from('contractors').select('id, company_name').eq('id', id).single();
      if (data) setContractor(data);
      setLoading(false);
    };
    fetchContractor();
  }, [id]);

  const onSubmit = async (values: ContractorAuditFormValues) => {
    try {
      const { error } = await supabase.from('contractor_audits').insert([{
        contractor_id: id,
        audit_date: values.auditDate,
        score: values.score ?? null,
        remarks: values.remarks ?? null,
      }]);

      if (error) throw error;

      alert('Audit logged successfully!');
      navigate(`/contractors/${id}`);
    } catch (error: any) {
      alert('Error logging audit: ' + error.message);
    }
  };

  if (loading) return <div className="loading-state">Loading...</div>;
  if (!contractor) return <div className="loading-state">Contractor not found.</div>;

  return (
    <div>
      <div className="page-header">
        <div className="header-left">
          <Link to={`/contractors/${id}`} className="back-link"><ArrowLeft size={24} /></Link>
          <div>
            <h1>Log Contractor Audit</h1>
            <p className="page-subtitle">Recording audit for {contractor.company_name}</p>
          </div>
        </div>
      </div>

      <form className="form-card" onSubmit={handleSubmit(onSubmit)} noValidate>
        <h3 className="form-section-title">Audit Details</h3>
        <div className="form-grid">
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
            <label>Score (%)</label>
            <input
              type="number"
              step="0.1"
              className={`form-input ${errors.score ? 'input-error' : ''}`}
              placeholder="e.g., 87.5"
              {...register('score')}
            />
            {errors.score && <p className="error-message">{errors.score.message}</p>}
          </div>

          <div className="form-group span-2">
            <label>Remarks</label>
            <textarea
              className="form-input"
              rows={3}
              placeholder="e.g., Minor housekeeping issues noted"
              {...register('remarks')}
            ></textarea>
          </div>
        </div>

        <div className="sticky-action-bar">
          <Link to={`/contractors/${id}`} className="btn-secondary">Cancel</Link>
          <button type="submit" className="btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save Audit'}
          </button>
        </div>
      </form>
    </div>
  );
}