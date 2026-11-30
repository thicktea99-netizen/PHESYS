// src/components/projects/ProjectSiteCard.tsx
import { Trash2 } from 'lucide-react';

export interface SiteData {
  id: number;
  name: string;
  location: string;
  assemblyPoint: string;
  hospitalName: string;
  hospitalPhone: string;
  firstAiderPresent: boolean;
  firstAiderName: string;
  firstAiderContact: string;
}

interface ProjectSiteCardProps {
  site: SiteData;
  index: number;
  onUpdate: (id: number, field: keyof SiteData, value: any) => void;
  onRemove: (id: number) => void;
}

export default function ProjectSiteCard({ site, index, onUpdate, onRemove }: ProjectSiteCardProps) {
  return (
    <div className="finding-card">
      <div className="finding-card-header">
        <h4>Site #{index + 1}</h4>
        <button type="button" onClick={() => onRemove(site.id)} className="btn-icon danger">
          <Trash2 size={16} />
        </button>
      </div>

      <div className="form-grid">
        <div className="form-group">
          <label>Site Name *</label>
          <input type="text" className="form-input" placeholder="e.g., Podium Zone" value={site.name} onChange={(e) => onUpdate(site.id, 'name', e.target.value)} />
        </div>
        <div className="form-group">
          <label>Location</label>
          <input type="text" className="form-input" placeholder="e.g., Airport Road" value={site.location} onChange={(e) => onUpdate(site.id, 'location', e.target.value)} />
        </div>
        <div className="form-group">
          <label>Assembly Point</label>
          <input type="text" className="form-input" placeholder="e.g., Main Gate" value={site.assemblyPoint} onChange={(e) => onUpdate(site.id, 'assemblyPoint', e.target.value)} />
        </div>
        <div className="form-group">
          <label>Nearest Hospital</label>
          <input type="text" className="form-input" placeholder="e.g., Ridge Hospital" value={site.hospitalName} onChange={(e) => onUpdate(site.id, 'hospitalName', e.target.value)} />
        </div>
        <div className="form-group">
          <label>Hospital Phone</label>
          <input type="tel" className="form-input" placeholder="e.g., 0302123456" value={site.hospitalPhone} onChange={(e) => onUpdate(site.id, 'hospitalPhone', e.target.value.replace(/\D/g, ''))} />
        </div>
        <div className="form-group" style={{ justifyContent: 'center' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '24px' }}>
            <input type="checkbox" checked={site.firstAiderPresent} onChange={(e) => onUpdate(site.id, 'firstAiderPresent', e.target.checked)} />
            First Aider on Site
          </label>
        </div>
      </div>

      {site.firstAiderPresent && (
        <div className="form-grid mt-16" style={{ padding: '12px', backgroundColor: '#f0fdf4', borderRadius: '6px', border: '1px solid #bbf7d0' }}>
          <div className="form-group">
            <label>First Aider Name</label>
            <input type="text" className="form-input" placeholder="Full name" value={site.firstAiderName} onChange={(e) => onUpdate(site.id, 'firstAiderName', e.target.value)} />
          </div>
          <div className="form-group">
            <label>First Aider Contact</label>
            <input type="tel" className="form-input" placeholder="10-digit Contact" value={site.firstAiderContact} onChange={(e) => {
              const val = e.target.value.replace(/\D/g, '');
              if (val.length <= 10) onUpdate(site.id, 'firstAiderContact', val);
            }} />
          </div>
        </div>
      )}
    </div>
  );
}