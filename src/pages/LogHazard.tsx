// src/pages/LogHazard.tsx
import { useState, useEffect } from 'react';
import { ArrowLeft, Plus, Trash2, Paperclip } from 'lucide-react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import '../styles/Forms.css';
import '../styles/LogInspection.css';

interface PhotoFile {
  id: number;
  file: File | null;
  caption: string;
}

export default function LogHazard() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [observerName, setObserverName] = useState('');
  const [observerRole, setObserverRole] = useState('');
  const [entryType, setEntryType] = useState('');
  const [site, setSite] = useState('');
  const [area, setArea] = useState('');
  const [description, setDescription] = useState('');
  const [immediateAction, setImmediateAction] = useState('');
  const [requiresCapa, setRequiresCapa] = useState(false);
  const [dateObserved, setDateObserved] = useState(new Date().toISOString().split('T')[0]);

  const [likelihood, setLikelihood] = useState(3);
  const [consequence, setConsequence] = useState(3);
  const riskScore = likelihood * consequence;

  const [photos, setPhotos] = useState<PhotoFile[]>([]);

  const [sitesList, setSitesList] = useState<{ id: string, name: string }[]>([]);
  const [loading, setLoading] = useState(!!id);

  useEffect(() => {
    const fetchSites = async () => {
      const { data } = await supabase.from('sites').select('id, name').eq('status', 'active');
      if (data) setSitesList(data);
    };
    fetchSites();
    if (id) fetchHazard();
  }, [id]);

  const fetchHazard = async () => {
    try {
      const { data, error } = await supabase.from('hazards').select('*').eq('id', id).single();
      if (error) throw error;
      
      setObserverName(data.observer_name || '');
      setObserverRole(data.observer_role || '');
      setEntryType(data.entry_type || '');
      setSite(data.project_site || '');
      setArea(data.area || '');
      setDescription(data.description || '');
      setImmediateAction(data.immediate_action || '');
      setRequiresCapa(data.requires_capa || false);
      setDateObserved(data.date_observed || '');
      setLikelihood(data.likelihood || 3);
      setConsequence(data.consequence || 3);

      // Fetch photos
      const { data: photoData } = await supabase.from('hazard_photos').select('*').eq('hazard_id', id);
      if (photoData) {
        setPhotos(photoData.map((p, index) => ({
          id: Date.now() + index,
          file: null,
          caption: p.caption || ''
        })));
      }
    } catch (error: any) {
      alert("Error loading hazard: " + error.message);
      navigate('/hazards');
    } finally {
      setLoading(false);
    }
  };

  const addPhoto = () => setPhotos([...photos, { id: Date.now(), file: null, caption: '' }]);
  const removePhoto = (id: number) => setPhotos(photos.filter(p => p.id !== id));
  const updatePhoto = (id: number, field: keyof PhotoFile, value: any) => {
    setPhotos(photos.map(p => p.id === id ? { ...p, [field]: value } : p));
  };

  const getRiskColor = (score: number) => {
    if (score <= 4) return 'severity-low';
    if (score <= 9) return 'severity-medium';
    if (score <= 15) return 'severity-high';
    return 'severity-critical';
  };

  const handleSave = async () => {
    if (!observerName || !entryType || !site || !description) {
      alert("Please fill in required fields: Observer Name, Type, Site, and Description.");
      return;
    }

    try {
      const payload = {
        observer_name: observerName, observer_role: observerRole,
        entry_type: entryType, project_site: site, area: area, description: description,
        likelihood: entryType === 'Positive Observation' ? null : likelihood,
        consequence: entryType === 'Positive Observation' ? null : consequence,
        risk_score: entryType === 'Positive Observation' ? null : riskScore,
        immediate_action: immediateAction, requires_capa: requiresCapa,
        date_observed: dateObserved
      };

      let hazardId = id;
      let hazardNumber = null;

      if (!hazardId) {
        const { data, error } = await supabase.from('hazards').insert([payload]).select().single();
        if (error) throw error;
        hazardId = data.id;
        hazardNumber = data.hazard_number;

        await supabase.from('audit_logs').insert([{
          module: 'Hazards',
          action: 'Logged Hazard',
          reference: `HAZ-${String(data.hazard_number).padStart(4, '0')}`
        }]);
      } else {
        const { error } = await supabase.from('hazards').update(payload).eq('id', hazardId);
        if (error) throw error;

        await supabase.from('hazard_photos').delete().eq('hazard_id', hazardId);
      }

      // Save photos
      for (const photo of photos) {
        if (photo.file) {
          const fileExt = photo.file.name.split('.').pop();
          const fileName = `hazard-${hazardId}-${Date.now()}.${fileExt}`;
          const { error: uploadError } = await supabase.storage.from('inspection-photos').upload(fileName, photo.file);
          if (uploadError) throw uploadError;
          const { data: urlData } = supabase.storage.from('inspection-photos').getPublicUrl(fileName);
          
          await supabase.from('hazard_photos').insert([{
            hazard_id: hazardId,
            photo_url: urlData.publicUrl,
            caption: photo.caption
          }]);
        }
      }

      // Auto-generate CAPA if required
      if (requiresCapa && hazardNumber) {
        await supabase.from('capa_actions').insert([{
          action_title: `Hazard: ${entryType}`, description: description,
          source_type: 'Hazard / Observation',
          source_reference: `HAZ-${String(hazardNumber).padStart(4, '0')}`,
          action_type: 'Corrective', 
          priority: riskScore >= 16 ? 'Critical' : riskScore >= 10 ? 'High' : riskScore >= 5 ? 'Medium' : 'Low',
          owner: 'Unassigned', 
          due_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], 
          status: 'open'
        }]);
      }

      alert("Hazard saved successfully!");
      navigate('/hazards');
    } catch (error: any) {
      alert("Error saving hazard: " + error.message);
    }
  };

  if (loading) return <div style={{ padding: '40px' }}>Loading...</div>;

  return (
    <div>
      <div className="page-header">
        <div className="header-left">
          <Link to="/hazards" className="back-link"><ArrowLeft size={24} /></Link>
          <div><h1>{id ? 'Edit Hazard' : 'Log Hazard / Observation'}</h1><p className="page-subtitle">Record a hazard, unsafe act, or positive observation.</p></div>
        </div>
      </div>

      <div className="form-card">
        <h3 className="form-section-title">1. Observer Details</h3>
        <div className="form-grid">
          <div className="form-group"><label>Observer Name *</label><input type="text" className="form-input" value={observerName} onChange={(e) => setObserverName(e.target.value)} /></div>
          <div className="form-group"><label>Observer Role / Company</label><input type="text" className="form-input" value={observerRole} onChange={(e) => setObserverRole(e.target.value)} /></div>
        </div>

        <h3 className="form-section-title mt-32">2. Observation Details</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Entry Type *</label>
            <select className="form-input" value={entryType} onChange={(e) => setEntryType(e.target.value)}>
              <option value="">Select Type...</option>
              <option value="Hazard">Hazard</option>
              <option value="Unsafe Act">Unsafe Act</option>
              <option value="Unsafe Condition">Unsafe Condition</option>
              <option value="Positive Observation">Positive Observation</option>
            </select>
          </div>
          <div className="form-group"><label>Date Observed *</label><input type="date" className="form-input" value={dateObserved} onChange={(e) => setDateObserved(e.target.value)} /></div>
          <div className="form-group">
            <label>Site *</label>
            <select className="form-input" value={site} onChange={(e) => setSite(e.target.value)}>
              <option value="">Select Site...</option>
              {sitesList.map((s) => (<option key={s.id} value={s.name}>{s.name}</option>))}
            </select>
          </div>
          <div className="form-group"><label>Area / Location Detail</label><input type="text" className="form-input" value={area} onChange={(e) => setArea(e.target.value)} /></div>
        </div>

        <div className="form-group mt-16">
          <label>Description *</label>
          <textarea className="form-input" rows={3} value={description} onChange={(e) => setDescription(e.target.value)}></textarea>
        </div>

        {entryType && entryType !== 'Positive Observation' && (
          <>
            <h3 className="form-section-title mt-32">3. Risk Assessment</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Likelihood (1-5)</label>
                <select className="form-input" value={likelihood} onChange={(e) => setLikelihood(parseInt(e.target.value))}>
                  <option value={1}>1 - Rare</option>
                  <option value={2}>2 - Unlikely</option>
                  <option value={3}>3 - Possible</option>
                  <option value={4}>4 - Likely</option>
                  <option value={5}>5 - Almost Certain</option>
                </select>
              </div>
              <div className="form-group">
                <label>Consequence (1-5)</label>
                <select className="form-input" value={consequence} onChange={(e) => setConsequence(parseInt(e.target.value))}>
                  <option value={1}>1 - Insignificant</option>
                  <option value={2}>2 - Minor</option>
                  <option value={3}>3 - Moderate</option>
                  <option value={4}>4 - Major</option>
                  <option value={5}>5 - Catastrophic</option>
                </select>
              </div>
              <div className="form-group">
                <label>Risk Score (Auto)</label>
                <div className={`form-input ${getRiskColor(riskScore)}`} style={{ fontWeight: 600, textAlign: 'center' }}>{riskScore} / 25</div>
              </div>
            </div>
          </>
        )}

        <h3 className="form-section-title mt-32">4. Actions</h3>
        <div className="form-group">
          <label>Immediate Action Taken</label>
          <textarea className="form-input" rows={2} value={immediateAction} onChange={(e) => setImmediateAction(e.target.value)}></textarea>
        </div>

        <div className="checkbox-group mt-16">
          <input type="checkbox" id="requiresCapa" checked={requiresCapa} onChange={(e) => setRequiresCapa(e.target.checked)} />
          <label htmlFor="requiresCapa" className={requiresCapa ? 'text-danger' : ''}>Requires CAPA Action</label>
        </div>

        <h3 className="form-section-title mt-32">5. Photos</h3>
        
        <div style={{ marginBottom: '12px' }}>
          <button type="button" onClick={addPhoto} className="btn-secondary btn-small">
            <Plus size={14} /> Add Photo
          </button>
        </div>

        {photos.length === 0 && <p className="no-findings">No photos added yet.</p>}

        {photos.map((photo) => (
          <div key={photo.id} style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '8px' }}>
            <input
              type="file"
              id={`photo-${photo.id}`}
              className="hidden-input"
              onChange={(e) => {
                const file = e.target.files ? e.target.files[0] : null;
                updatePhoto(photo.id, 'file', file);
              }}
            />
            <label htmlFor={`photo-${photo.id}`} className="file-upload-label" style={{ flex: 1 }}>
              <Paperclip size={14} /> {photo.file ? photo.file.name : "Select Photo"}
            </label>
            <input
              type="text"
              className="form-input"
              placeholder="Caption"
              value={photo.caption}
              onChange={(e) => updatePhoto(photo.id, 'caption', e.target.value)}
              style={{ flex: 1, fontSize: '0.75rem' }}
            />
            <button type="button" onClick={() => removePhoto(photo.id)} className="btn-icon danger">
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>

      <div className="sticky-action-bar">
        <Link to="/hazards" className="btn-secondary">Cancel</Link>
        <button className="btn-primary" onClick={handleSave}>Save Hazard</button>
      </div>
    </div>
  );
}