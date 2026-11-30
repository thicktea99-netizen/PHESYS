// src/components/projects/ProjectContractorCard.tsx
import { Trash2 } from 'lucide-react';

export interface ContractorData {
  id: number;
  contractorId: string;
  scopeOfWork: string;
  status: string;
}

interface ProjectContractorCardProps {
  contractor: ContractorData;
  index: number;
  contractorsList: { id: string, company_name: string }[];
  onUpdate: (id: number, field: keyof ContractorData, value: any) => void;
  onRemove: (id: number) => void;
}

export default function ProjectContractorCard({ contractor, index, contractorsList, onUpdate, onRemove }: ProjectContractorCardProps) {
  return (
    <div className="finding-card">
      <div className="finding-card-header">
        <h4>Subcontractor #{index + 1}</h4>
        <button type="button" onClick={() => onRemove(contractor.id)} className="btn-icon danger">
          <Trash2 size={16} />
        </button>
      </div>

      <div className="form-grid">
        <div className="form-group">
          <label>Subcontractor</label>
          <select className="form-input" value={contractor.contractorId} onChange={(e) => onUpdate(contractor.id, 'contractorId', e.target.value)}>
            <option value="">Select Subcontractor...</option>
            {contractorsList.map(c => <option key={c.id} value={c.id}>{c.company_name}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label>Scope of Work</label>
          <input type="text" className="form-input" placeholder="e.g., Scaffolding" value={contractor.scopeOfWork} onChange={(e) => onUpdate(contractor.id, 'scopeOfWork', e.target.value)} />
        </div>
        <div className="form-group">
          <label>Status</label>
          <select className="form-input" value={contractor.status} onChange={(e) => onUpdate(contractor.id, 'status', e.target.value)}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      </div>
    </div>
  );
}