// src/pages/LogInspection.tsx
import { useState, useEffect } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import FindingCard from '../components/inspectionFindings/FindingCard';
import type { Finding, PhotoFile } from '../components/inspectionFindings/FindingCard';
import '../styles/Forms.css';
import '../styles/LogInspection.css';

export default function LogInspection() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const prefillEquipment = searchParams.get('equipment');
  const prefillSite = searchParams.get('site');

  const [inspectorName, setInspectorName] = useState('');
  const [inspectorRole, setInspectorRole] = useState('');
  const [inspectorContact, setInspectorContact] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState(new Date().toTimeString().slice(0, 5));

  const [inspectionType, setInspectionType] = useState(prefillEquipment ? 'Plant & Equipment' : '');
  const [site, setSite] = useState(prefillSite || '');
  const [area, setArea] = useState('');
  const [weather, setWeather] = useState('');
  const [overallNotes, setOverallNotes] = useState(prefillEquipment ? `Inspection for: ${prefillEquipment}` : '');

  const [findings, setFindings] = useState<Finding[]>([]);
  const [sitesList, setSitesList] = useState<{ id: string, name: string }[]>([]);

  useEffect(() => {
    const fetchSites = async () => {
      const { data } = await supabase.from('sites').select('id, name').eq('status', 'active');
      if (data) setSitesList(data);
    };
    fetchSites();
  }, []);

  const addFinding = () => {
    setFindings([...findings, { 
      id: Date.now(), 
      findingType: '', 
      description: '', 
      severity: 'Medium', 
      immediateAction: '', 
      requiresCapa: false, 
      photos: [] 
    }]);
  };

  const removeFinding = (id: number) => setFindings(findings.filter(f => f.id !== id));

  const updateFinding = (id: number, field: keyof Finding, value: any) => {
    setFindings(findings.map(f => f.id === id ? { ...f, [field]: value } : f));
  };

  const addPhotoToFinding = (findingId: number) => {
    setFindings(findings.map(f => f.id === findingId ? { 
      ...f, 
      photos: [...f.photos, { id: Date.now(), file: null, caption: '' }] 
    } : f));
  };

  const removePhotoFromFinding = (findingId: number, photoId: number) => {
    setFindings(findings.map(f => f.id === findingId ? { 
      ...f, 
      photos: f.photos.filter(p => p.id !== photoId) 
    } : f));
  };

  const updatePhotoInFinding = (findingId: number, photoId: number, field: keyof PhotoFile, value: any) => {
    setFindings(findings.map(f => f.id === findingId ? { 
      ...f, 
      photos: f.photos.map(p => p.id === photoId ? { ...p, [field]: value } : p) 
    } : f));
  };

  const handleSave = async () => {
    if (!inspectorName || !inspectionType || !site || !date || !time) {
      alert("Please fill in required fields: Inspector Name, Type, Site, Date, and Time.");
      return;
    }
    
    if (inspectorContact && inspectorContact.length !== 10) {
      alert("Inspector contact number must be exactly 10 digits.");
      return;
    }

    try {
      const { data: inspectionData, error: inspectionError } = await supabase
        .from('inspections')
        .insert([{
          inspection_type: inspectionType, site: site, area: area, date: date, time: time,
          weather: weather, overall_notes: overallNotes, 
          inspector_name: inspectorName, inspector_role: inspectorRole, inspector_contact: inspectorContact
        }])
        .select()
        .single();

      if (inspectionError) throw inspectionError;

            if (findings.length > 0) {
        // Save findings one by one to get IDs
        for (const finding of findings) {
          const { data: savedFinding, error: findingError } = await supabase
            .from('inspection_findings')
            .insert([{
              inspection_id: inspectionData.id,
              finding_type: finding.findingType,
              description: finding.description,
              severity: finding.severity,
              immediate_action: finding.immediateAction,
              requires_capa: finding.requiresCapa
            }])
            .select()
            .single();

          if (findingError) throw findingError;

          // Save photos for this finding
          if (finding.photos.length > 0) {
            for (const photo of finding.photos) {
              if (photo.file) {
                const fileExt = photo.file.name.split('.').pop();
                const fileName = `finding-${savedFinding.id}-${Date.now()}-${Math.random()}.${fileExt}`;
                const { error: uploadError } = await supabase.storage.from('inspection-photos').upload(fileName, photo.file);
                if (uploadError) throw uploadError;
                const { data: urlData } = supabase.storage.from('inspection-photos').getPublicUrl(fileName);
                
                await supabase.from('inspection_finding_photos').insert([{
                  finding_id: savedFinding.id,
                  photo_url: urlData.publicUrl,
                  caption: photo.caption
                }]);
              }
            }
          }

          // Auto-generate CAPA if required
          if (finding.requiresCapa) {
            await supabase.from('capa_actions').insert([{
              action_title: `Inspection Finding: ${finding.findingType}`,
              description: finding.description,
              source_type: 'Inspection Finding',
              source_reference: `INS-${String(inspectionData.inspection_number).padStart(4, '0')}`,
              action_type: 'Corrective',
              priority: finding.severity,
              owner: 'Unassigned',
              due_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
              status: 'open'
            }]);
          }
        }
      }


      alert("Inspection saved successfully!");
      navigate('/inspections');

    } catch (error: any) {
      alert("Error saving inspection: " + error.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div className="header-left">
          <Link to="/inspections" className="back-link"><ArrowLeft size={24} /></Link>
          <div><h1>Log New Inspection</h1><p className="page-subtitle">Record a site walk or specific inspection.</p></div>
        </div>
      </div>

      <div className="form-card">
        <h3 className="form-section-title">1. Inspector Details</h3>
        <div className="form-grid">
          <div className="form-group"><label>Inspector Name *</label><input type="text" className="form-input" placeholder="Who is doing the inspection?" value={inspectorName} onChange={(e) => setInspectorName(e.target.value)} /></div>
          <div className="form-group"><label>Inspector Role / Company</label><input type="text" className="form-input" placeholder="e.g., HSE Manager - BuildCorp" value={inspectorRole} onChange={(e) => setInspectorRole(e.target.value)} /></div>
          <div className="form-group">
            <label>Inspector Contact</label>
            <input type="tel" className="form-input" placeholder="10-digit Contact" value={inspectorContact} onChange={(e) => {
              const numericValue = e.target.value.replace(/\D/g, '');
              if (numericValue.length <= 10) setInspectorContact(numericValue);
            }} />
          </div>
          <div className="form-group"><label>Date *</label><input type="date" className="form-input" value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <div className="form-group"><label>Time *</label><input type="time" className="form-input" value={time} onChange={(e) => setTime(e.target.value)} /></div>
        </div>

        <h3 className="form-section-title mt-32">2. Inspection Details</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Inspection Type *</label>
            <select className="form-input" value={inspectionType} onChange={(e) => setInspectionType(e.target.value)}>
              <option value="">Select Type...</option>
              <option value="Daily Walk">Daily Walk</option>
              <option value="Scaffold Inspection">Scaffold Inspection</option>
              <option value="Excavation Inspection">Excavation Inspection</option>
              <option value="Fire Extinguisher Check">Fire Extinguisher Check</option>
              <option value="PPE Compliance Check">PPE Compliance Check</option>
              <option value="Housekeeping Inspection">Housekeeping Inspection</option>
              <option value="Electrical Inspection">Electrical Inspection</option>
              <option value="Plant & Equipment">Plant & Equipment</option>
            </select>
          </div>
          <div className="form-group">
            <label>Site *</label>
            <select className="form-input" value={site} onChange={(e) => setSite(e.target.value)}>
              <option value="">Select Site...</option>
              {sitesList.map((s) => (<option key={s.id} value={s.name}>{s.name}</option>))}
            </select>
          </div>
          <div className="form-group"><label>Area / Location Detail</label><input type="text" className="form-input" placeholder="e.g., Level 3 - East wing" value={area} onChange={(e) => setArea(e.target.value)} /></div>
          <div className="form-group"><label>Weather</label><input type="text" className="form-input" placeholder="e.g., Sunny, Rainy" value={weather} onChange={(e) => setWeather(e.target.value)} /></div>
        </div>

        <div className="findings-container mt-32">
          <div className="findings-header">
            <div><h3>3. Findings</h3><p>Add any hazards, defects, or issues found during the inspection.</p></div>
            <button type="button" onClick={addFinding} className="btn-primary btn-small"><Plus size={16} /> Add Finding</button>
          </div>
          
          {findings.length === 0 && <p className="no-findings">No findings added. This means a clean inspection!</p>}

          {findings.map((finding, index) => (
            <FindingCard 
              key={finding.id}
              finding={finding}
              index={index}
              onUpdate={updateFinding}
              onRemove={removeFinding}
              onAddPhoto={addPhotoToFinding}
              onRemovePhoto={removePhotoFromFinding}
              onUpdatePhoto={updatePhotoInFinding}
            />
          ))}
        </div>

        <h3 className="form-section-title mt-32">4. Overall Notes</h3>
        <div className="form-group">
          <textarea className="form-input" rows={3} placeholder="Summary of the walk..." value={overallNotes} onChange={(e) => setOverallNotes(e.target.value)}></textarea>
        </div>
      </div>

      <div className="sticky-action-bar">
        <Link to="/inspections" className="btn-secondary">Cancel</Link>
        <button className="btn-primary" onClick={handleSave}>Save Inspection</button>
      </div>
    </div>
  );
}