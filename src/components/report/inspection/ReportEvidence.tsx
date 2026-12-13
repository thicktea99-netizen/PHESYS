// src/components/reports/ReportEvidence.tsx
import type { EvidencePhoto } from '../../../lib/reportData';

interface ReportEvidenceProps {
  photos: EvidencePhoto[];
}

export default function ReportEvidence({ photos }: ReportEvidenceProps) {
  return (
    <div className="report-section">
      <h2 className="report-section-title">Evidence & Attachments ({photos.length})</h2>
      {photos.length === 0 ? (
        <p className="report-section-empty">No evidence photos in this period.</p>
      ) : (
        <div className="report-evidence-grid">
          {photos.map(p => (
            <div key={`${p.source}-${p.id}`} className="report-evidence-item">
              <img src={p.url} alt={p.caption || 'Evidence'} />
              {p.caption && <p className="report-evidence-caption">{p.caption}</p>}
              <p className="report-evidence-meta">INS-{String(p.inspection_number).padStart(4, '0')}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}