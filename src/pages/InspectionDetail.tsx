// src/pages/InspectionDetail.tsx
import { useState, useEffect } from 'react';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import '../styles/InspectionDetail.css';

import LoadingState from '../components/LoadingState';

interface CapaRef {
  id: string;
  capa_number: number;
}

export default function InspectionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [inspection, setInspection] = useState<any>(null);
  const [findings, setFindings] = useState<any[]>([]);
  const [responses, setResponses] = useState<any[]>([]);
  const [capaMap, setCapaMap] = useState<Record<string, CapaRef>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchInspectionDetails();
  }, [id]);

  const fetchInspectionDetails = async () => {
    try {
      setLoading(true);

      // Query 1: inspection + findings + responses (with photos)
      const { data: inspData, error: inspError } = await supabase
        .from('inspections')
        .select(`
          *,
          inspection_findings(*, inspection_finding_photos(*)),
          inspection_checklist_responses(*, inspection_response_photos(*))
        `)
        .eq('id', id)
        .single();

      if (inspError) throw inspError;

      const inspFindings = inspData.inspection_findings || [];
      const inspResponses = (inspData.inspection_checklist_responses || [])
        .sort((a: any, b: any) => a.item_order - b.item_order);

      // Collect all CAPA ids
      const capaIds = new Set<string>();
      if (inspData.inspection_level_capa_id) capaIds.add(inspData.inspection_level_capa_id);
      inspResponses.forEach((r: any) => { if (r.capa_id) capaIds.add(r.capa_id); });
      inspFindings.forEach((f: any) => { if (f.capa_id) capaIds.add(f.capa_id); });

      // Query 2: fetch CAPA numbers for all linked CAPAs
      let capaLookup: Record<string, CapaRef> = {};
      if (capaIds.size > 0) {
        const { data: capaData } = await supabase
          .from('capa_actions')
          .select('id, capa_number')
          .in('id', Array.from(capaIds));
        (capaData || []).forEach((c: any) => {
          capaLookup[c.id] = { id: c.id, capa_number: c.capa_number };
        });
      }

      setInspection(inspData);
      setFindings(inspFindings);
      setResponses(inspResponses);
      setCapaMap(capaLookup);
    } catch (error: any) {
      alert('Error fetching details: ' + error.message);
      navigate('/inspections');
    } finally {
      setLoading(false);
    }
  };

  // ---------- Helper: badge for answer ----------
  const answerBadge = (questionType: string, answer: string | null) => {
    if (!answer) return <span className="badge answer-badge-neutral">No Answer</span>;

    if (questionType === 'yes_no') {
      return answer === 'Yes'
        ? <span className="badge severity-low">{answer}</span>
        : <span className="badge severity-critical">{answer}</span>;
    }
    if (questionType === 'pass_fail') {
      if (answer === 'Pass') return <span className="badge severity-low">{answer}</span>;
      if (answer === 'Fail') return <span className="badge severity-critical">{answer}</span>;
      return <span className="badge answer-badge-neutral">{answer}</span>;
    }
    if (questionType === 'rating') {
      const n = Number(answer);
      if (n <= 2) return <span className="badge severity-critical">{answer}</span>;
      if (n === 3) return <span className="badge severity-medium">{answer}</span>;
      return <span className="badge severity-low">{answer}</span>;
    }
    // numeric, text
    return <span className="badge answer-badge-neutral">{answer}</span>;
  };

  // ---------- Helper: CAPA link ----------
  const capaLink = (capaId: string | null) => {
    if (!capaId) return null;
    const capa = capaMap[capaId];
    if (!capa) return <span className="checklist-capa-link missing">CAPA (loading...)</span>;
    return (
      <Link to={`/capa/${capa.id}`} className="checklist-capa-link">
        CAPA-{String(capa.capa_number).padStart(4, '0')} <ExternalLink size={12} />
      </Link>
    );
  };

  if (loading) return <LoadingState message="Loading inspection details..." />;
  if (!inspection) return <div className="loading-state">Inspection not found.</div>;

  const inspectionLevelCapa = inspection.inspection_level_capa_id
    ? capaMap[inspection.inspection_level_capa_id]
    : null;

  return (
    <div>
      <div className="page-header">
        <div className="header-left">
          <Link to="/inspections" className="back-link"><ArrowLeft size={24} /></Link>
          <div>
            <h1>INS-{String(inspection.inspection_number).padStart(4, '0')} - {inspection.inspection_type}</h1>
            <p className="page-subtitle">
              {inspection.site} {inspection.area ? `(${inspection.area})` : ''} • {inspection.date}
            </p>
          </div>
        </div>
        {inspection.status && (
          <span className={`badge status-badge-header ${inspection.status === 'closed' ? 'severity-low' : 'severity-medium'}`}>
            {inspection.status}
          </span>
        )}
      </div>

      {/* ---------- Inspection details ---------- */}
      <div className="form-card mb-24">
        <h3 className="form-section-title">Inspection Details</h3>
        <div className="form-grid">
          <div className="form-group"><label>Inspector Name</label><input type="text" className="form-input" value={inspection.inspector_name || 'N/A'} disabled /></div>
          <div className="form-group"><label>Inspector Role</label><input type="text" className="form-input" value={inspection.inspector_role || 'N/A'} disabled /></div>
          <div className="form-group"><label>Weather</label><input type="text" className="form-input" value={inspection.weather || 'N/A'} disabled /></div>
        </div>
        <div className="form-group mt-16">
          <label>Overall Notes</label>
          <textarea className="form-input" rows={2} value={inspection.overall_notes || 'No notes provided.'} disabled></textarea>
        </div>
      </div>

      {/* ---------- Checklist responses ---------- */}
      <div className="form-card mb-24">
        <h3 className="form-section-title">Checklist Responses ({responses.length})</h3>

        {responses.length === 0 ? (
          <p className="no-findings-success">No checklist was used for this inspection.</p>
        ) : (
          <div className="checklist-detail-list">
            {responses.map((r: any, idx: number) => (
              <div key={r.id} className="checklist-detail-item">
                <div className="checklist-detail-question">
                  <span className="checklist-detail-num">{idx + 1}.</span>
                  <span>{r.question_text}</span>
                  {r.is_required && <span className="checklist-required-star">*</span>}
                </div>
                <div className="checklist-detail-answer">
                  <span className="checklist-detail-label">Answer:</span>
                  {answerBadge(r.question_type, r.answer)}
                  {r.capa_id && <span className="ml-8">{capaLink(r.capa_id)}</span>}
                </div>
                {r.notes && (
                  <div className="checklist-detail-notes">
                    <span className="checklist-detail-label">Notes:</span> {r.notes}
                  </div>
                )}
                {r.inspection_response_photos && r.inspection_response_photos.length > 0 && (
                  <div className="finding-photos-grid mt-16">
                    {r.inspection_response_photos.map((photo: any) => (
                      <div key={photo.id} className="finding-photo-item">
                        <img src={photo.photo_url} alt="Response Evidence" />
                        {photo.caption && <p>{photo.caption}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ---------- Inspection-level CAPA ---------- */}
      {inspectionLevelCapa && (
        <div className="form-card mb-24 inspection-capa-card">
          <h3 className="form-section-title">Inspection-level CAPA</h3>
          <div className="inspection-capa-row">
            <span className="checklist-detail-label">Linked CAPA:</span>
            {capaLink(inspection.inspection_level_capa_id)}
          </div>
        </div>
      )}

      {/* ---------- Findings ---------- */}
      <div className="form-card">
        <h3 className="form-section-title">Findings ({findings.length})</h3>

        {findings.length === 0 ? (
          <p className="no-findings-success">✅ No findings. Clean inspection!</p>
        ) : (
          <div className="findings-list">
            {findings.map((finding: any, index: number) => (
              <div key={finding.id} className="finding-detail-card">
                <div className="finding-detail-header">
                  <h4>Finding #{index + 1} - {finding.finding_type}</h4>
                  <span className={`badge severity-${finding.severity.toLowerCase()}`}>{finding.severity}</span>
                </div>
                <p className="finding-text"><strong>Description:</strong> {finding.description}</p>
                <p className="finding-text"><strong>Action Taken:</strong> {finding.immediate_action || 'None recorded'}</p>

                {/* CAPA display: link if capa_id exists, badge if requires_capa but no id */}
                {finding.capa_id ? (
                  <div className="mt-8">{capaLink(finding.capa_id)}</div>
                ) : finding.requires_capa ? (
                  <span className="badge status-investigating mt-8">CAPA Required (not raised)</span>
                ) : null}

                {finding.inspection_finding_photos && finding.inspection_finding_photos.length > 0 && (
                  <div className="finding-photos-grid mt-16">
                    {finding.inspection_finding_photos.map((photo: any) => (
                      <div key={photo.id} className="finding-photo-item">
                        <img src={photo.photo_url} alt="Finding Evidence" />
                        {photo.caption && <p>{photo.caption}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}