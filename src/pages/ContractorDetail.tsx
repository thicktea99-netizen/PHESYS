// src/pages/ContractorDetail.tsx
import { useState, useEffect } from 'react';
import { ArrowLeft, Plus, Pencil } from 'lucide-react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import '../styles/InspectionDetail.css';

interface Contractor {
  id: string;
  company_name: string;
  company_type: string | null;
  scope_of_work: string | null;
  hse_contact_person: string | null;
  hse_contact: string | null;
  hse_contact_email: string | null;
  prequalification_status: string | null;
  registration_date: string | null;
  hse_plan_submitted: boolean | null;
  insurance_details: string | null;
  insurance_expiry: string | null;
  workers_on_site: number | null;
  remarks: string | null;
}

interface Audit {
  id: string;
  audit_date: string;
  score: number | null;
  remarks: string | null;
}

const AUDIT_INTERVAL_DAYS = 90;
const DUE_SOON_DAYS = 30;
const INSURANCE_WARN_DAYS = 30;

function computeAuditStatus(lastAuditDate: string | null): { nextAudit: string | null; status: 'Current' | 'Due Soon' | 'Overdue' | 'Never Audited' } {
  if (!lastAuditDate) return { nextAudit: null, status: 'Never Audited' };
  const last = new Date(lastAuditDate);
  const next = new Date(last);
  next.setDate(next.getDate() + AUDIT_INTERVAL_DAYS);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  let status: 'Current' | 'Due Soon' | 'Overdue' = 'Current';
  if (diffDays < 0) status = 'Overdue';
  else if (diffDays <= DUE_SOON_DAYS) status = 'Due Soon';
  return { nextAudit: next.toISOString().split('T')[0], status };
}

function computeInsuranceStatus(expiry: string | null): 'Valid' | 'Expiring Soon' | 'Expired' | 'No Insurance' {
  if (!expiry) return 'No Insurance';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(expiry);
  const diffDays = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'Expired';
  if (diffDays <= INSURANCE_WARN_DAYS) return 'Expiring Soon';
  return 'Valid';
}

function auditStatusClass(status: string): string {
  switch (status) {
    case 'Current': return 'severity-low';
    case 'Due Soon': return 'severity-medium';
    case 'Overdue': return 'severity-critical';
    case 'Never Audited': return 'severity-high';
    default: return '';
  }
}

function insuranceStatusClass(status: string): string {
  switch (status) {
    case 'Valid': return 'severity-low';
    case 'Expiring Soon': return 'severity-medium';
    case 'Expired': return 'severity-critical';
    case 'No Insurance': return 'severity-high';
    default: return '';
  }
}

export default function ContractorDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [contractor, setContractor] = useState<Contractor | null>(null);
  const [audits, setAudits] = useState<Audit[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchContractorDetails();
  }, [id]);

  const fetchContractorDetails = async () => {
    try {
      setLoading(true);
      const { data: cData, error: cError } = await supabase
        .from('contractors')
        .select('*')
        .eq('id', id)
        .single();

      if (cError) throw cError;

      const { data: aData } = await supabase
        .from('contractor_audits')
        .select('*')
        .eq('contractor_id', id)
        .order('audit_date', { ascending: false });

      setContractor(cData);
      setAudits(aData || []);
    } catch (error: any) {
      alert('Error fetching contractor: ' + error.message);
      navigate('/contractors');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="loading-state">Loading contractor details...</div>;
  if (!contractor) return <div className="loading-state">Contractor not found.</div>;

  const latestAudit = audits[0] || null;
  const { nextAudit, status: auditStatus } = computeAuditStatus(latestAudit?.audit_date || null);
  const insuranceStatus = computeInsuranceStatus(contractor.insurance_expiry);

  return (
    <div>
      <div className="page-header">
        <div className="header-left">
          <Link to="/contractors" className="back-link"><ArrowLeft size={24} /></Link>
          <div>
            <h1>{contractor.company_name}</h1>
            <p className="page-subtitle">
              {contractor.company_type || 'Contractor'} {contractor.scope_of_work ? `• ${contractor.scope_of_work}` : ''}
            </p>
          </div>
        </div>
        <Link to={`/contractors/${id}/edit`} className="btn-secondary">
          <Pencil size={18} /> Edit
        </Link>
      </div>

      <div className="form-card mb-24">
        <h3 className="form-section-title">Company & HSE Contact</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Company Type</label>
            <input type="text" className="form-input" value={contractor.company_type || 'N/A'} disabled />
          </div>
          <div className="form-group">
            <label>HSE Contact Person</label>
            <input type="text" className="form-input" value={contractor.hse_contact_person || 'N/A'} disabled />
          </div>
          <div className="form-group">
            <label>HSE Contact Phone</label>
            <input type="text" className="form-input" value={contractor.hse_contact || 'N/A'} disabled />
          </div>
          <div className="form-group">
            <label>HSE Contact Email</label>
            <input type="text" className="form-input" value={contractor.hse_contact_email || 'N/A'} disabled />
          </div>
          <div className="form-group span-2">
            <label>Scope of Work</label>
            <textarea className="form-input" rows={2} value={contractor.scope_of_work || 'N/A'} disabled></textarea>
          </div>
        </div>
      </div>

      <div className="form-card mb-24">
        <h3 className="form-section-title">Compliance Status</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Prequalification</label>
            <div>
              {contractor.prequalification_status ? (
                <span className="badge severity-medium">{contractor.prequalification_status}</span>
              ) : <span>N/A</span>}
            </div>
          </div>
          <div className="form-group">
            <label>HSE Plan Submitted</label>
            <input type="text" className="form-input" value={contractor.hse_plan_submitted ? 'Yes' : 'No'} disabled />
          </div>
          <div className="form-group">
            <label>Registration Date</label>
            <input type="text" className="form-input" value={contractor.registration_date || 'N/A'} disabled />
          </div>
          <div className="form-group">
            <label>Workers on Site</label>
            <input type="text" className="form-input" value={contractor.workers_on_site ?? 'N/A'} disabled />
          </div>
        </div>
      </div>

      <div className="form-card mb-24">
        <h3 className="form-section-title">Insurance</h3>
        <div className="form-grid">
          <div className="form-group span-2">
            <label>Insurance Details</label>
            <input type="text" className="form-input" value={contractor.insurance_details || 'N/A'} disabled />
          </div>
          <div className="form-group">
            <label>Expiry Date</label>
            <input type="text" className="form-input" value={contractor.insurance_expiry || 'N/A'} disabled />
          </div>
          <div className="form-group">
            <label>Status</label>
            <div>
              <span className={`badge ${insuranceStatusClass(insuranceStatus)}`}>{insuranceStatus}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="form-card mb-24">
        <div className="header-with-action">
          <h3 className="form-section-title">Audit History ({audits.length})</h3>
          <Link to={`/contractors/${id}/audit`} className="btn-primary btn-small">
            <Plus size={16} /> Log Audit
          </Link>
        </div>

        <div className="form-grid mb-16">
          <div className="form-group">
            <label>Last Audit</label>
            <input type="text" className="form-input" value={latestAudit?.audit_date || 'Never'} disabled />
          </div>
          <div className="form-group">
            <label>Last Score</label>
            <input type="text" className="form-input" value={latestAudit?.score !== null && latestAudit?.score !== undefined ? `${latestAudit.score}%` : 'N/A'} disabled />
          </div>
          <div className="form-group">
            <label>Next Audit Due</label>
            <input type="text" className="form-input" value={nextAudit || 'N/A'} disabled />
          </div>
          <div className="form-group">
            <label>Audit Status</label>
            <div>
              <span className={`badge ${auditStatusClass(auditStatus)}`}>{auditStatus}</span>
            </div>
          </div>
        </div>

        {audits.length === 0 ? (
          <p className="no-findings">No audits recorded yet.</p>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Score</th>
                  <th>Remarks</th>
                </tr>
              </thead>
              <tbody>
                {audits.map(a => (
                  <tr key={a.id}>
                    <td className="font-medium">{a.audit_date}</td>
                    <td>{a.score !== null ? `${a.score}%` : '—'}</td>
                    <td>{a.remarks || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {contractor.remarks && (
        <div className="form-card">
          <h3 className="form-section-title">Remarks</h3>
          <p className="detail-text">{contractor.remarks}</p>
        </div>
      )}
    </div>
  );
}