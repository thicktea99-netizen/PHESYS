// src/pages/PpeCheckDetail.tsx
import { useState, useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import '../styles/InspectionDetail.css';

export default function PpeCheckDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [check, setCheck] = useState<any>(null);
  const [lines, setLines] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCheckDetails();
  }, [id]);

  const fetchCheckDetails = async () => {
    try {
      setLoading(true);
      const { data: checkData, error: checkError } = await supabase
        .from('ppe_checks')
        .select('*, ppe_check_lines(*)')
        .eq('id', id)
        .single();

      if (checkError) throw checkError;

      setCheck(checkData);
      setLines(checkData.ppe_check_lines || []);
    } catch (error: any) {
      alert('Error fetching details: ' + error.message);
      navigate('/ppe-checks');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="loading-state">Loading PPE check details...</div>;
  if (!check) return <div className="loading-state">PPE check not found.</div>;

  return (
    <div>
      <div className="page-header">
        <div className="header-left">
          <Link to="/ppe-checks" className="back-link"><ArrowLeft size={24} /></Link>
          <div>
            <h1>PPE-{String(check.check_number).padStart(4, '0')} - {check.check_type}</h1>
            <p className="page-subtitle">
              {check.site} {check.area ? `(${check.area})` : ''} • {check.date}
            </p>
          </div>
        </div>
      </div>

      <div className="form-card mb-24">
        <h3 className="form-section-title">Inspector Details</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Checked By</label>
            <input type="text" className="form-input" value={check.checked_by || 'N/A'} disabled />
          </div>
          <div className="form-group">
            <label>Inspector Role</label>
            <input type="text" className="form-input" value={check.inspector_role || 'N/A'} disabled />
          </div>
          <div className="form-group">
            <label>Inspector Contact</label>
            <input type="text" className="form-input" value={check.inspector_contact || 'N/A'} disabled />
          </div>
        </div>
        <div className="form-group mt-16">
          <label>Overall Notes</label>
          <textarea
            className="form-input"
            rows={2}
            value={check.overall_notes || 'No notes provided.'}
            disabled
          ></textarea>
        </div>
      </div>

      <div className="form-card">
        <h3 className="form-section-title">Items Checked ({lines.length})</h3>

        {lines.length === 0 ? (
          <p className="no-findings-success">✅ No items recorded for this check.</p>
        ) : (
          <div className="findings-list">
            {lines.map((line, index) => (
              <div key={line.id} className="finding-detail-card">
                <div className="finding-detail-header">
                  <h4>Item #{index + 1} - {line.category || 'Unspecified'}</h4>
                  <span className={`badge severity-${(line.condition || 'compliant').toLowerCase()}`}>
                    {line.condition || 'Compliant'}
                  </span>
                </div>

                <p className="finding-text">
                  <strong>Quantity Checked:</strong> {line.quantity_checked ?? 0}
                </p>
                <p className="finding-text">
                  <strong>Qty Non-Compliant:</strong> {line.quantity_non_compliant ?? 0}
                </p>
                <p className="finding-text">
                  <strong>Action Taken:</strong> {line.action_taken || 'None recorded'}
                </p>
                <p className="finding-text">
                  <strong>Notes:</strong> {line.notes || 'None recorded'}
                </p>

                {line.photo_url && (
                  <div className="finding-photos-grid mt-16">
                    <div className="finding-photo-item">
                      <img src={line.photo_url} alt="PPE Evidence" />
                    </div>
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