// src/components/inspectionFindings/FindingCard.tsx
import { Plus, Trash2, Paperclip } from 'lucide-react';

export interface PhotoFile {
  id: number;
  file: File | null;
  caption: string;
}

export interface Finding {
  id: number;
  findingType: string;
  description: string;
  severity: string;
  immediateAction: string;
  requiresCapa: boolean;
  photos: PhotoFile[];
}

interface FindingCardProps {
  finding: Finding;
  index: number;
  onUpdate: (id: number, field: keyof Finding, value: any) => void;
  onRemove: (id: number) => void;
  onAddPhoto: (findingId: number) => void;
  onRemovePhoto: (findingId: number, photoId: number) => void;
  onUpdatePhoto: (findingId: number, photoId: number, field: keyof PhotoFile, value: any) => void;
}

export default function FindingCard({ finding, index, onUpdate, onRemove, onAddPhoto, onRemovePhoto, onUpdatePhoto }: FindingCardProps) {
  return (
    <div className="finding-card">
      <div className="finding-card-header">
        <h4>Finding #{index + 1}</h4>
        <button type="button" onClick={() => onRemove(finding.id)} className="btn-icon danger">
          <Trash2 size={16} />
        </button>
      </div>

      <div className="form-grid">
        <div className="form-group">
          <label>Finding Type</label>
          <select className="form-input" value={finding.findingType} onChange={(e) => onUpdate(finding.id, 'findingType', e.target.value)}>
            <option value="">Select...</option>
            <option value="Scaffold">Scaffold</option>
            <option value="PPE">PPE</option>
            <option value="Housekeeping">Housekeeping</option>
            <option value="Fire">Fire</option>
            <option value="Electrical">Electrical</option>
            <option value="Excavation">Excavation</option>
            <option value="Access / Egress">Access / Egress</option>
            <option value="Plant & Equipment">Plant & Equipment</option>
            <option value="Environment">Environment</option>
          </select>
        </div>
        <div className="form-group">
          <label>Severity</label>
          <select className="form-input" value={finding.severity} onChange={(e) => onUpdate(finding.id, 'severity', e.target.value)}>
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
            <option value="Critical">Critical</option>
            <option value="Catastrophic">Catastrophic</option>
          </select>
        </div>
        <div className="form-group span-2">
          <label>Description</label>
          <input type="text" className="form-input" placeholder="What did you find?" value={finding.description} onChange={(e) => onUpdate(finding.id, 'description', e.target.value)} />
        </div>
        <div className="form-group span-2">
          <label>Immediate Action Taken</label>
          <input type="text" className="form-input" placeholder="e.g., Stopped work, informed foreman" value={finding.immediateAction} onChange={(e) => onUpdate(finding.id, 'immediateAction', e.target.value)} />
        </div>
      </div>

      <div className="finding-footer">
        <div className="checkbox-group">
          <input type="checkbox" id={`capa-${finding.id}`} checked={finding.requiresCapa} onChange={(e) => onUpdate(finding.id, 'requiresCapa', e.target.checked)} />
          <label htmlFor={`capa-${finding.id}`} className={finding.requiresCapa ? 'text-danger' : ''}>Requires CAPA Action</label>
        </div>
      </div>

      {/* Photos for this finding */}
      <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
          <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>Photos ({finding.photos.length})</span>
          <button type="button" onClick={() => onAddPhoto(finding.id)} className="btn-secondary btn-small" style={{ padding: '4px 8px', fontSize: '0.7rem' }}>
            <Plus size={12} /> Add Photo
          </button>
        </div>
        
        {finding.photos.map((photo) => (
          <div key={photo.id} style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '8px' }}>
            <input
              type="file"
              id={`photo-${finding.id}-${photo.id}`}
              className="hidden-input"
              onChange={(e) => {
                const file = e.target.files ? e.target.files[0] : null;
                onUpdatePhoto(finding.id, photo.id, 'file', file);
              }}
            />
            <label htmlFor={`photo-${finding.id}-${photo.id}`} className="file-upload-label" style={{ flex: 1 }}>
              <Paperclip size={14} /> {photo.file ? photo.file.name : "Select Photo"}
            </label>
            <input
              type="text"
              className="form-input"
              placeholder="Caption"
              value={photo.caption}
              onChange={(e) => onUpdatePhoto(finding.id, photo.id, 'caption', e.target.value)}
              style={{ flex: 1, fontSize: '0.75rem' }}
            />
            <button type="button" onClick={() => onRemovePhoto(finding.id, photo.id)} className="btn-icon danger">
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}