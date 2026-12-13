// src/components/contractors/ContractorTable.tsx
import { Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { ContractorRow } from '../../pages/Contractors';

interface ContractorTableProps {
  contractors: ContractorRow[];
  loading: boolean;
  onDelete: (id: string) => void;
}

function auditStatusClass(status: ContractorRow['audit_status']): string {
  switch (status) {
    case 'Current': return 'severity-low';
    case 'Due Soon': return 'severity-medium';
    case 'Overdue': return 'severity-critical';
    case 'Never Audited': return 'severity-high';
    default: return '';
  }
}

function insuranceStatusClass(status: ContractorRow['insurance_status']): string {
  switch (status) {
    case 'Valid': return 'severity-low';
    case 'Expiring Soon': return 'severity-medium';
    case 'Expired': return 'severity-critical';
    case 'No Insurance': return 'severity-high';
    default: return '';
  }
}

export default function ContractorTable({ contractors, loading, onDelete }: ContractorTableProps) {
  const navigate = useNavigate();

  return (
    <div className="table-container">
      <table className="data-table">
        <thead>
          <tr>
            <th>Company</th>
            <th>Type</th>
            <th>Prequalification</th>
            <th>Last Audit</th>
            <th>Score</th>
            <th>Audit Status</th>
            <th>Insurance</th>
            <th>Workers</th>
            <th className="col-actions"></th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr><td colSpan={9} className="table-message">Loading contractors...</td></tr>
          ) : contractors.length === 0 ? (
            <tr><td colSpan={9} className="table-message">No contractors found.</td></tr>
          ) : (
            contractors.map(c => (
              <tr
                key={c.id}
                className="clickable-row"
                onClick={() => navigate(`/contractors/${c.id}`)}
              >
                <td className="font-medium">{c.company_name}</td>
                <td>{c.company_type || '—'}</td>
                <td>
                  {c.prequalification_status ? (
                    <span className="badge severity-medium">{c.prequalification_status}</span>
                  ) : '—'}
                </td>
                <td>{c.last_audit_date || '—'}</td>
                <td>{c.last_audit_score !== null ? `${c.last_audit_score}%` : '—'}</td>
                <td>
                  <span className={`badge ${auditStatusClass(c.audit_status)}`}>
                    {c.audit_status}
                  </span>
                </td>
                <td>
                  <span className={`badge ${insuranceStatusClass(c.insurance_status)}`}>
                    {c.insurance_status}
                  </span>
                </td>
                <td>{c.workers_on_site ?? '—'}</td>
                <td onClick={(e) => e.stopPropagation()}>
                  <button className="btn-icon danger" onClick={() => onDelete(c.id)}>
                    <Trash2 size={16} />
                  </button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}