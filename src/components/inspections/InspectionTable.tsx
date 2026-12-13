// src/components/inspections/InspectionTable.tsx
import { Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { InspectionRow } from '../../pages/Inspections';

interface InspectionTableProps {
  inspections: InspectionRow[];
  loading: boolean;
  onStatusChange: (id: string, status: string) => void;
  onDelete: (id: string) => void;
}

export default function InspectionTable({ inspections, loading, onStatusChange, onDelete }: InspectionTableProps) {
  const navigate = useNavigate();

  return (
    <div className="table-container">
      <table className="data-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Type</th>
            <th>Site</th>
            <th>Date</th>
            <th>Pass Rate</th>
            <th>CAPAs</th>
            <th>Status</th>
            <th className="col-actions"></th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr><td colSpan={8} className="table-message">Loading inspections...</td></tr>
          ) : inspections.length === 0 ? (
            <tr><td colSpan={8} className="table-message">No inspections found.</td></tr>
          ) : (
            inspections.map((insp) => (
              <tr key={insp.id} className="clickable-row" onClick={() => navigate(`/inspections/${insp.id}`)}>
                <td className="font-medium">INS-{String(insp.inspection_number).padStart(4, '0')}</td>
                <td>{insp.inspection_type}</td>
                <td>{insp.site}</td>
                <td>{insp.date}</td>
                <td>
                  {insp.passRate < 0 ? (
                    <span className="text-muted">—</span>
                  ) : (
                    <span className={`badge ${insp.passRate >= 90 ? 'severity-low' : insp.passRate >= 70 ? 'severity-medium' : 'severity-critical'}`}>
                      {insp.passRate.toFixed(0)}%
                    </span>
                  )}
                </td>
                <td>
                  {insp.capaCount > 0 ? (
                    <span className="badge severity-medium">{insp.capaCount}</span>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </td>
                <td onClick={(e) => e.stopPropagation()}>
                  <select
                    value={insp.status || 'open'}
                    onChange={(e) => onStatusChange(insp.id, e.target.value)}
                    className={`table-select status-${(insp.status || 'open').replace(' ', '-')}`}
                  >
                    <option value="open">Open</option>
                    <option value="closed">Closed</option>
                  </select>
                </td>
                <td onClick={(e) => e.stopPropagation()}>
                  <button className="btn-icon danger" onClick={() => onDelete(insp.id)}><Trash2 size={16} /></button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}