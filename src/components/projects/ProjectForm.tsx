// src/components/projects/ProjectForm.tsx
import { Plus } from 'lucide-react';
import ProjectSiteCard from './ProjectSiteCard';
import type { SiteData } from './ProjectSiteCard';
import ProjectContractorCard from './ProjectContractorCard';
import type { ContractorData } from './ProjectContractorCard';

interface ProjectFormProps {
  // Project fields
  projectName: string;
  setProjectName: (v: string) => void;
  client: string;
  setClient: (v: string) => void;
  mainContractor: string;
  setMainContractor: (v: string) => void;
  projectManager: string;
  setProjectManager: (v: string) => void;
  location: string;
  setLocation: (v: string) => void;
  startDate: string;
  setStartDate: (v: string) => void;
  endDate: string;
  setEndDate: (v: string) => void;
  notes: string;
  setNotes: (v: string) => void;

  // Sites
  sites: SiteData[];
  addSite: () => void;
  removeSite: (id: number) => void;
  updateSite: (id: number, field: keyof SiteData, value: any) => void;

  // Contractors
  contractors: ContractorData[];
  contractorsList: { id: string, company_name: string }[];
  addContractor: () => void;
  removeContractor: (id: number) => void;
  updateContractor: (id: number, field: keyof ContractorData, value: any) => void;

  // Submit
  onSave: () => void;
  isEditing: boolean;
}

export default function ProjectForm({
  projectName, setProjectName,
  client, setClient,
  mainContractor, setMainContractor,
  projectManager, setProjectManager,
  location, setLocation,
  startDate, setStartDate,
  endDate, setEndDate,
  notes, setNotes,
  sites, addSite, removeSite, updateSite,
  contractors, contractorsList, addContractor, removeContractor, updateContractor,
  onSave, isEditing
}: ProjectFormProps) {
  return (
    <div className="form-card mb-24">
      <h3 className="form-section-title">1. Project Details</h3>
      <div className="form-grid">
        <div className="form-group span-2">
          <label>Project Name *</label>
          <input type="text" className="form-input" value={projectName} onChange={(e) => setProjectName(e.target.value)} />
        </div>
        <div className="form-group"><label>Client</label><input type="text" className="form-input" value={client} onChange={(e) => setClient(e.target.value)} /></div>
        <div className="form-group"><label>Main Contractor</label><input type="text" className="form-input" value={mainContractor} onChange={(e) => setMainContractor(e.target.value)} /></div>
        <div className="form-group"><label>Project Manager</label><input type="text" className="form-input" value={projectManager} onChange={(e) => setProjectManager(e.target.value)} /></div>
        <div className="form-group"><label>Location</label><input type="text" className="form-input" value={location} onChange={(e) => setLocation(e.target.value)} /></div>
        <div className="form-group"><label>Start Date</label><input type="date" className="form-input" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></div>
        <div className="form-group"><label>End Date</label><input type="date" className="form-input" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></div>
        <div className="form-group span-2"><label>Notes</label><input type="text" className="form-input" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
      </div>

      <h3 className="form-section-title mt-32">2. Sites</h3>
      <div className="findings-header" style={{ marginBottom: '12px' }}>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Add the sites that belong to this project.</p>
        <button type="button" onClick={addSite} className="btn-secondary btn-small"><Plus size={14} /> Add Site</button>
      </div>
      {sites.length === 0 && <p className="no-findings">No sites added yet.</p>}
      {sites.map((site, index) => (
        <ProjectSiteCard 
          key={site.id} 
          site={site} 
          index={index} 
          onUpdate={updateSite} 
          onRemove={removeSite} 
        />
      ))}

      <h3 className="form-section-title mt-32">3. Subcontractors</h3>
      <div className="findings-header" style={{ marginBottom: '12px' }}>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Link subcontractors to this project.</p>
        <button type="button" onClick={addContractor} className="btn-secondary btn-small"><Plus size={14} /> Add Subcontractor</button>
      </div>
      {contractors.length === 0 && <p className="no-findings">No subcontractors added yet.</p>}
      {contractors.map((contractor, index) => (
        <ProjectContractorCard 
          key={contractor.id} 
          contractor={contractor} 
          index={index}
          contractorsList={contractorsList}
          onUpdate={updateContractor} 
          onRemove={removeContractor} 
        />
      ))}

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '24px' }}>
        <button className="btn-primary" onClick={onSave}>
          {isEditing ? 'Update Project' : 'Save Project'}
        </button>
      </div>
    </div>
  );
}