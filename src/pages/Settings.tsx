// src/pages/Settings.tsx
import { useState, useEffect } from 'react';
import { Plus, Trash2, Settings as SettingsIcon } from 'lucide-react';
import { supabase } from '../lib/supabase';
import ProjectStats from '../components/projects/ProjectStats';
import ProjectForm from '../components/projects/ProjectForm';
import ProjectTable from '../components/projects/ProjectTable';
import ProjectFilters from '../components/projects/ProjectFilters';
import type { SiteData } from '../components/projects/ProjectSiteCard';
import type { ContractorData } from '../components/projects/ProjectContractorCard';

import ChecklistTemplateManager from '../components/settings/ChecklistTemplateManager';

import '../styles/Forms.css';
import '../styles/Settings.css';

interface Option { id: string; option_value: string; }
interface Target { id: string; indicator_key: string; indicator_label: string; target_value: number; unit: string; }
interface AlertConfig { id: string; alert_key: string; alert_label: string; is_active: boolean; }
interface ActivityConfig { id: string; module_key: string; module_label: string; is_active: boolean; }
interface Project { 
  id: string; 
  project_name: string; 
  client: string; 
  main_contractor: string; 
  project_manager: string;
  location: string;
  start_date: string;
  end_date: string;
  status: string;
  notes: string;
  site_count?: number;
  contractor_count?: number;
}

const CATEGORIES = [
  { key: 'incident_type', label: 'Incident Types' },
  { key: 'inspection_type', label: 'Inspection Types' },
  { key: 'finding_type', label: 'Finding Types' },
  { key: 'ppe_category', label: 'PPE Categories' },
  { key: 'ppe_check_type', label: 'PPE Check Types' },
  { key: 'hazard_entry_type', label: 'Hazard Entry Types' },
  { key: 'certification_type', label: 'Certification Types' },
  { key: 'permit_type', label: 'Permit Types' },
  { key: 'audit_type', label: 'Audit Types' },
  { key: 'drill_type', label: 'Drill Types' },
  { key: 'training_type', label: 'Training Types' },
  { key: 'compliance_type', label: 'Compliance Types' },
  { key: 'quantity_unit', label: 'Quantity Units' },
  { key: 'compliance_category', label: 'Compliance Categories' },
  { key: 'document_category', label: 'Document Categories' },
  { key: 'contractor_type', label: 'Contractor Types' },
  { key: 'prequalification_status', label: 'Prequalification Statuses' },
];

export default function Settings() {
  const [activeTab, setActiveTab] = useState<'projects' | 'dropdowns' | 'checklists' | 'dashboard' | 'company' | 'targets'>('projects');
  
  // --- PROJECTS STATE ---
  const [projects, setProjects] = useState<Project[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [projectSearchQuery, setProjectSearchQuery] = useState('');
  const [projectStatusFilter, setProjectStatusFilter] = useState('All');
  
  // Project form state
  const [projectName, setProjectName] = useState('');
  const [client, setClient] = useState('');
  const [mainContractor, setMainContractor] = useState('');
  const [projectManager, setProjectManager] = useState('');
  const [location, setLocation] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [notes, setNotes] = useState('');
  const [sites, setSites] = useState<SiteData[]>([]);
  const [contractors, setContractors] = useState<ContractorData[]>([]);
  const [contractorsList, setContractorsList] = useState<{ id: string, company_name: string }[]>([]);

  // --- DROPDOWN STATE ---
  const [activeCategory, setActiveCategory] = useState('incident_type');
  const [options, setOptions] = useState<Option[]>([]);
  const [newOption, setNewOption] = useState('');
  const [loadingOptions, setLoadingOptions] = useState(true);

  // --- DASHBOARD CONFIG STATE ---
  const [alerts, setAlerts] = useState<AlertConfig[]>([]);
  const [activityModules, setActivityModules] = useState<ActivityConfig[]>([]);
  const [newAlertKey, setNewAlertKey] = useState('');
  const [newAlertLabel, setNewAlertLabel] = useState('');
  const [newActivityKey, setNewActivityKey] = useState('');
  const [newActivityLabel, setNewActivityLabel] = useState('');

  // --- COMPANY PROFILE STATE ---
  const [companyProfile, setCompanyProfile] = useState<any>({});
  const [profileName, setProfileName] = useState('');
  const [profileOfficer, setProfileOfficer] = useState('');
  const [profileOfficerRole, setProfileOfficerRole] = useState('');
  const [profileAddress, setProfileAddress] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileEmail, setProfileEmail] = useState('');
  const [profileLogo, setProfileLogo] = useState<File | null>(null);
  const [existingLogo, setExistingLogo] = useState('');

  // --- TARGETS STATE ---
  const [targets, setTargets] = useState<Target[]>([]);
  const [newTargetKey, setNewTargetKey] = useState('');
  const [newTargetLabel, setNewTargetLabel] = useState('');
  const [newTargetValue, setNewTargetValue] = useState('');
  const [newTargetUnit, setNewTargetUnit] = useState('');

  useEffect(() => {
    if (activeTab === 'projects') { fetchProjects(); fetchContractorsList(); }
    if (activeTab === 'dropdowns') fetchOptions();
    if (activeTab === 'dashboard') { fetchAlerts(); fetchActivityModules(); }
    if (activeTab === 'company') fetchCompanyProfile();
    if (activeTab === 'targets') fetchTargets();
  }, [activeTab, activeCategory]);

  // --- PROJECT HANDLERS ---
    const fetchProjects = async () => {
    setLoadingProjects(true);
    const { data } = await supabase
      .from('projects')
      .select('*, sites(count), project_contractors(count)')
      .order('created_at', { ascending: false });
    
    const projectsWithCounts = (data || []).map((project: any) => ({
      ...project,
      site_count: project.sites?.[0]?.count || 0,
      contractor_count: project.project_contractors?.[0]?.count || 0
    }));

    setProjects(projectsWithCounts);
    setLoadingProjects(false);
  };

  const fetchContractorsList = async () => {
    const { data } = await supabase.from('contractors').select('id, company_name').order('company_name');
    if (data) setContractorsList(data);
  };

  const resetProjectForm = () => {
    setEditingProjectId(null);
    setProjectName(''); setClient(''); setMainContractor(''); setProjectManager('');
    setLocation(''); setStartDate(''); setEndDate(''); setNotes('');
    setSites([]); setContractors([]);
  };

  const addSite = () => setSites([...sites, { 
    id: Date.now(), name: '', location: '', assemblyPoint: '', 
    hospitalName: '', hospitalPhone: '', firstAiderPresent: false, 
    firstAiderName: '', firstAiderContact: '' 
  }]);
  const removeSite = (id: number) => setSites(sites.filter(s => s.id !== id));
  const updateSite = (id: number, field: keyof SiteData, value: any) => {
    setSites(sites.map(s => s.id === id ? { ...s, [field]: value } : s));
  };

  const addContractor = () => setContractors([...contractors, { 
    id: Date.now(), contractorId: '', scopeOfWork: '', status: 'active' 
  }]);
  const removeContractor = (id: number) => setContractors(contractors.filter(c => c.id !== id));
  const updateContractor = (id: number, field: keyof ContractorData, value: any) => {
    setContractors(contractors.map(c => c.id === id ? { ...c, [field]: value } : c));
  };

  const handleSaveProject = async () => {
    if (sites.some(s => !s.name.trim())) {
      alert("Every site needs a name.");
      return;
    }

    if (!projectName) {
      alert("Please enter a project name.");
      return;
    }

    try {
      const projectPayload = {
        project_name: projectName, client, main_contractor: mainContractor,
        project_manager: projectManager, location,
        start_date: startDate || null, end_date: endDate || null, notes
      };

      let projectId = editingProjectId;

      if (!projectId) {
        const { data, error } = await supabase.from('projects').insert([projectPayload]).select().single();
        if (error) throw error;
        projectId = data.id;
        setEditingProjectId(data.id); // a retry must not create the project twice
      } else {
        const { error } = await supabase.from('projects').update(projectPayload).eq('id', projectId);
        if (error) throw error;
      }

      // Save sites
      for (const site of sites) {
        const sitePayload = {
          project_id: projectId,
          name: site.name,
          location: site.location,
          assembly_point: site.assemblyPoint,
          hospital_name: site.hospitalName,
          hospital_phone: site.hospitalPhone,
          first_aider_present: site.firstAiderPresent,
          first_aider_name: site.firstAiderName,
          first_aider_contact: site.firstAiderContact,
          status: 'active'
        };

        // Every site in this form is new: saved sites are never loaded into it
        const { error: siteError } = await supabase.from('sites').insert([sitePayload]);
        if (siteError) throw siteError;
        setSites(current => current.filter(s => s.id !== site.id));
      }

      // Save contractors
      for (const contractor of contractors) {
        if (contractor.contractorId) {
          const { error: contractorError } = await supabase.from('project_contractors').insert([{
            project_id: projectId,
            contractor_id: contractor.contractorId,
            scope_of_work: contractor.scopeOfWork,
            status: contractor.status
          }]);
          if (contractorError) throw contractorError;
          setContractors(current => current.filter(c => c.id !== contractor.id));
        }
      }

      window.dispatchEvent(new Event('siteChanged'));
      alert("Project saved successfully!");
      resetProjectForm();
      fetchProjects();
    } catch (error: any) {
      alert("Error saving project: " + error.message);
    }
  };

  const handleDeleteProject = async (id: string) => {
    if (!window.confirm("Delete this project? This will unlink sites and contractors.")) return;
    await supabase.from('projects').delete().eq('id', id);
    window.dispatchEvent(new Event('siteChanged'));
    fetchProjects();
  };

  const filteredProjects = projects.filter(p => {
    const matchesStatus = projectStatusFilter === 'All' || p.status === projectStatusFilter;
    const matchesSearch = projectSearchQuery === '' || 
      p.project_name.toLowerCase().includes(projectSearchQuery.toLowerCase()) ||
      (p.client && p.client.toLowerCase().includes(projectSearchQuery.toLowerCase()));
    return matchesStatus && matchesSearch;
  });

  // --- DROPDOWN HANDLERS ---
  const fetchOptions = async () => {
    setLoadingOptions(true);
    const { data } = await supabase.from('dropdown_options').select('*').eq('category', activeCategory).order('option_value');
    setOptions(data || []);
    setLoadingOptions(false);
  };

  const addOption = async () => {
    if (!newOption) return;
    await supabase.from('dropdown_options').insert([{ category: activeCategory, option_value: newOption }]);
    setNewOption(''); fetchOptions();
  };

  const deleteOption = async (id: string) => {
    if (!window.confirm("Delete this option?")) return;
    await supabase.from('dropdown_options').delete().eq('id', id);
    fetchOptions();
  };

  // --- DASHBOARD CONFIG HANDLERS ---
  const fetchAlerts = async () => {
    const { data } = await supabase.from('dashboard_alerts').select('*').order('alert_label');
    setAlerts(data || []);
  };

  const fetchActivityModules = async () => {
    const { data } = await supabase.from('dashboard_activity_modules').select('*').order('module_label');
    setActivityModules(data || []);
  };

  const toggleAlert = async (id: string, current: boolean) => {
    await supabase.from('dashboard_alerts').update({ is_active: !current }).eq('id', id);
    fetchAlerts();
  };

  const toggleActivity = async (id: string, current: boolean) => {
    await supabase.from('dashboard_activity_modules').update({ is_active: !current }).eq('id', id);
    fetchActivityModules();
  };

  const addAlert = async () => {
    if (!newAlertKey || !newAlertLabel) return;
    await supabase.from('dashboard_alerts').insert([{ alert_key: newAlertKey.toLowerCase().replace(/\s+/g, '_'), alert_label: newAlertLabel }]);
    setNewAlertKey(''); setNewAlertLabel('');
    fetchAlerts();
  };

  const deleteAlert = async (id: string) => {
    if (!window.confirm("Delete this alert?")) return;
    await supabase.from('dashboard_alerts').delete().eq('id', id);
    fetchAlerts();
  };

  const addActivity = async () => {
    if (!newActivityKey || !newActivityLabel) return;
    await supabase.from('dashboard_activity_modules').insert([{ module_key: newActivityKey.toLowerCase().replace(/\s+/g, '_'), module_label: newActivityLabel }]);
    setNewActivityKey(''); setNewActivityLabel('');
    fetchActivityModules();
  };

  const deleteActivity = async (id: string) => {
    if (!window.confirm("Delete this activity module?")) return;
    await supabase.from('dashboard_activity_modules').delete().eq('id', id);
    fetchActivityModules();
  };

  // --- COMPANY PROFILE HANDLERS ---
  const fetchCompanyProfile = async () => {
    const { data } = await supabase.from('company_profile').select('*').limit(1).single();
    if (data) {
      setCompanyProfile(data);
      setProfileName(data.company_name || '');
      setProfileOfficer(data.officer_name || '');
      setProfileOfficerRole(data.officer_role || '');
      setProfileAddress(data.address || '');
      setProfilePhone(data.phone || '');
      setProfileEmail(data.email || '');
      setExistingLogo(data.logo_url || '');
    }
  };

  const saveCompanyProfile = async () => {
    try {
      let logoUrl = existingLogo;
      if (profileLogo) {
        const fileExt = profileLogo.name.split('.').pop();
        const fileName = `logo-${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage.from('inspection-photos').upload(fileName, profileLogo);
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage.from('inspection-photos').getPublicUrl(fileName);
        logoUrl = urlData.publicUrl;
      }

      const payload = {
        company_name: profileName, officer_name: profileOfficer, officer_role: profileOfficerRole,
        address: profileAddress, phone: profilePhone, email: profileEmail, logo_url: logoUrl
      };

      if (companyProfile.id) {
        await supabase.from('company_profile').update(payload).eq('id', companyProfile.id);
      } else {
        await supabase.from('company_profile').insert([payload]);
      }
      alert("Company profile saved!");
      fetchCompanyProfile();
    } catch (error: any) {
      alert("Error saving profile: " + error.message);
    }
  };

  // --- TARGETS HANDLERS ---
  const fetchTargets = async () => {
    const { data } = await supabase.from('targets').select('*').order('indicator_label');
    setTargets(data || []);
  };

  const addTarget = async () => {
    if (!newTargetKey || !newTargetLabel) return;
    await supabase.from('targets').insert([{
      indicator_key: newTargetKey.toLowerCase().replace(/\s+/g, '_'),
      indicator_label: newTargetLabel,
      target_value: newTargetValue ? parseFloat(newTargetValue) : null,
      unit: newTargetUnit
    }]);
    setNewTargetKey(''); setNewTargetLabel(''); setNewTargetValue(''); setNewTargetUnit('');
    fetchTargets();
  };

  const deleteTarget = async (id: string) => {
    if (!window.confirm("Delete this target?")) return;
    await supabase.from('targets').delete().eq('id', id);
    fetchTargets();
  };

  const updateTargetValue = async (id: string, value: string) => {
    await supabase.from('targets').update({ target_value: value ? parseFloat(value) : null }).eq('id', id);
    fetchTargets();
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Settings</h1>
          <p className="page-subtitle">Manage projects, dropdowns, dashboard preferences, and more.</p>
        </div>
      </div>

      {/* TABS */}
      <div className="tabs">
        <button className={`tab ${activeTab === 'projects' ? 'active' : ''}`} onClick={() => setActiveTab('projects')}>
          <SettingsIcon size={16} /> Projects
        </button>

        <button className={`tab ${activeTab === 'dropdowns' ? 'active' : ''}`} onClick={() => setActiveTab('dropdowns')}>
          <SettingsIcon size={16} /> Dropdown Manager
        </button>
        <button className={`tab ${activeTab === 'checklists' ? 'active' : ''}`} onClick={() => setActiveTab('checklists')}>
          <SettingsIcon size={16} /> Checklist Templates
        </button>

        <button className={`tab ${activeTab === 'dashboard' ? 'active' : ''}`} onClick={() => setActiveTab('dashboard')}>
          <SettingsIcon size={16} /> Dashboard Config
        </button>
        <button className={`tab ${activeTab === 'company' ? 'active' : ''}`} onClick={() => setActiveTab('company')}>
          <SettingsIcon size={16} /> Company Profile
        </button>
        <button className={`tab ${activeTab === 'targets' ? 'active' : ''}`} onClick={() => setActiveTab('targets')}>
          <SettingsIcon size={16} /> Targets
        </button>
      </div>

      {/* PROJECTS TAB */}
      {activeTab === 'projects' && (
        <div>
          <ProjectStats 
            total={projects.length}
            active={projects.filter(p => p.status === 'active').length}
            completed={projects.filter(p => p.status === 'completed').length}
            onHold={projects.filter(p => p.status === 'on-hold').length}
          />

          <ProjectFilters 
            statusFilter={projectStatusFilter}
            onStatusChange={setProjectStatusFilter}
            searchQuery={projectSearchQuery}
            onSearchChange={setProjectSearchQuery}
          />

          <ProjectForm 
            projectName={projectName} setProjectName={setProjectName}
            client={client} setClient={setClient}
            mainContractor={mainContractor} setMainContractor={setMainContractor}
            projectManager={projectManager} setProjectManager={setProjectManager}
            location={location} setLocation={setLocation}
            startDate={startDate} setStartDate={setStartDate}
            endDate={endDate} setEndDate={setEndDate}
            notes={notes} setNotes={setNotes}
            sites={sites} addSite={addSite} removeSite={removeSite} updateSite={updateSite}
            contractors={contractors} contractorsList={contractorsList}
            addContractor={addContractor} removeContractor={removeContractor} updateContractor={updateContractor}
            onSave={handleSaveProject}
            isEditing={!!editingProjectId}
          />

          <ProjectTable 
            projects={filteredProjects}
            loading={loadingProjects}
            onDelete={handleDeleteProject}
          />
        </div>
      )}

      {/* DROPDOWN MANAGER TAB */}
      {activeTab === 'dropdowns' && (
        <div className="dropdown-manager-layout">
          <div className="category-list">
            <h3 className="form-section-title">Categories</h3>
            {CATEGORIES.map(cat => (
              <button key={cat.key} className={`category-btn ${activeCategory === cat.key ? 'active' : ''}`} onClick={() => setActiveCategory(cat.key)}>
                {cat.label}
              </button>
            ))}
          </div>
          <div className="options-panel">
            <div className="form-card mb-24">
              <h3 className="form-section-title">Add Option to {CATEGORIES.find(c => c.key === activeCategory)?.label}</h3>
              <div className="form-grid" style={{ alignItems: 'flex-end' }}>
                <div className="form-group"><label>New Option</label><input type="text" className="form-input" value={newOption} onChange={(e) => setNewOption(e.target.value)} /></div>
                <div className="form-group"><button className="btn-primary" onClick={addOption}><Plus size={18} /> Add</button></div>
              </div>
            </div>
            <div className="table-container">
              <table className="data-table">
                <thead><tr><th>Option Value</th><th style={{ width: '50px' }}></th></tr></thead>
                <tbody>
                  {loadingOptions ? <tr><td colSpan={2} className="table-message">Loading...</td></tr> :
                    options.map(opt => (
                      <tr key={opt.id}><td>{opt.option_value}</td><td><button className="btn-icon danger" onClick={() => deleteOption(opt.id)}><Trash2 size={16} /></button></td></tr>
                    ))
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}


      {/* CHECKLIST TEMPLATES TAB */}
      {activeTab === 'checklists' && (
        <ChecklistTemplateManager />
      )}




      {/* DASHBOARD CONFIG TAB */}
      {activeTab === 'dashboard' && (
        <div>
          <div className="form-card mb-24">
            <h3 className="form-section-title">Needs Attention Items</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '16px' }}>Toggle which alerts appear on the dashboard.</p>
            <div className="form-grid mb-16" style={{ alignItems: 'flex-end' }}>
              <div className="form-group"><label>Key (e.g., capa_overdue)</label><input type="text" className="form-input" value={newAlertKey} onChange={(e) => setNewAlertKey(e.target.value)} /></div>
              <div className="form-group"><label>Label (e.g., CAPA Overdue)</label><input type="text" className="form-input" value={newAlertLabel} onChange={(e) => setNewAlertLabel(e.target.value)} /></div>
              <div className="form-group" style={{ justifyContent: 'flex-end' }}>
                <button className="btn-primary" onClick={addAlert} style={{ width: 'auto', alignSelf: 'flex-start' }}><Plus size={18} /> Add Alert</button>
              </div>
            </div>
            <div className="checkbox-row">
              {alerts.map(item => (
                <div key={item.id} className="checkbox-label" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input type="checkbox" checked={item.is_active} onChange={() => toggleAlert(item.id, item.is_active)} />
                  <span>{item.alert_label}</span>
                  <button className="btn-icon danger" onClick={() => deleteAlert(item.id)}><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
          </div>

          <div className="form-card mb-24">
            <h3 className="form-section-title">Recent Activity Modules</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '16px' }}>Toggle which modules appear in the recent activity feed.</p>
            <div className="form-grid mb-16" style={{ alignItems: 'flex-end' }}>
              <div className="form-group"><label>Key (e.g., incidents)</label><input type="text" className="form-input" value={newActivityKey} onChange={(e) => setNewActivityKey(e.target.value)} /></div>
              <div className="form-group"><label>Label (e.g., Incidents)</label><input type="text" className="form-input" value={newActivityLabel} onChange={(e) => setNewActivityLabel(e.target.value)} /></div>
              <div className="form-group" style={{ justifyContent: 'flex-end' }}>
                <button className="btn-primary" onClick={addActivity} style={{ width: 'auto', alignSelf: 'flex-start' }}><Plus size={18} /> Add Module</button>
              </div>
            </div>
            <div className="checkbox-row">
              {activityModules.map(item => (
                <div key={item.id} className="checkbox-label" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input type="checkbox" checked={item.is_active} onChange={() => toggleActivity(item.id, item.is_active)} />
                  <span>{item.module_label}</span>
                  <button className="btn-icon danger" onClick={() => deleteActivity(item.id)}><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* COMPANY PROFILE TAB */}
      {activeTab === 'company' && (
        <div>
          <div className="form-card mb-24">
            <h3 className="form-section-title">Company Details</h3>
            <div className="form-grid">
              <div className="form-group span-2"><label>Company Name</label><input type="text" className="form-input" value={profileName} onChange={(e) => setProfileName(e.target.value)} /></div>
              <div className="form-group"><label>Officer Name</label><input type="text" className="form-input" value={profileOfficer} onChange={(e) => setProfileOfficer(e.target.value)} /></div>
              <div className="form-group"><label>Officer Role</label><input type="text" className="form-input" value={profileOfficerRole} onChange={(e) => setProfileOfficerRole(e.target.value)} /></div>
              <div className="form-group span-2"><label>Address</label><input type="text" className="form-input" value={profileAddress} onChange={(e) => setProfileAddress(e.target.value)} /></div>
              <div className="form-group"><label>Phone</label><input type="tel" className="form-input" value={profilePhone} onChange={(e) => setProfilePhone(e.target.value.replace(/\D/g, ''))} /></div>
              <div className="form-group"><label>Email</label><input type="email" className="form-input" value={profileEmail} onChange={(e) => setProfileEmail(e.target.value)} /></div>
            </div>
            <div className="upload-container mt-16">
              <input type="file" id="logo-file" className="hidden-input" onChange={(e) => setProfileLogo(e.target.files ? e.target.files[0] : null)} />
              <label htmlFor="logo-file" className="upload-label">
                <span className="upload-text">{profileLogo ? profileLogo.name : "Upload Company Logo"}</span>
              </label>
            </div>
            {existingLogo && <div className="mt-16"><img src={existingLogo} alt="Logo" style={{ maxHeight: '60px' }} /></div>}
            <button className="btn-primary mt-16" onClick={saveCompanyProfile}>Save Profile</button>
          </div>
        </div>
      )}

      {/* TARGETS TAB */}
      {activeTab === 'targets' && (
        <div>
          <div className="form-card mb-24">
            <h3 className="form-section-title">Add New Target</h3>
            <div className="form-grid">
              <div className="form-group"><label>Key (e.g., ltifr)</label><input type="text" className="form-input" value={newTargetKey} onChange={(e) => setNewTargetKey(e.target.value)} /></div>
              <div className="form-group"><label>Label (e.g., LTIFR)</label><input type="text" className="form-input" value={newTargetLabel} onChange={(e) => setNewTargetLabel(e.target.value)} /></div>
              <div className="form-group"><label>Target Value</label><input type="number" className="form-input" value={newTargetValue} onChange={(e) => setNewTargetValue(e.target.value)} /></div>
              <div className="form-group"><label>Unit (e.g., rate, count)</label><input type="text" className="form-input" value={newTargetUnit} onChange={(e) => setNewTargetUnit(e.target.value)} /></div>
              <div className="form-group"><button className="btn-primary" onClick={addTarget}><Plus size={18} /> Add Target</button></div>
            </div>
          </div>
          <div className="table-container">
            <table className="data-table">
              <thead><tr><th>Indicator</th><th>Target Value</th><th>Unit</th><th style={{ width: '50px' }}></th></tr></thead>
              <tbody>
                {targets.map(t => (
                  <tr key={t.id}>
                    <td className="font-medium">{t.indicator_label}</td>
                    <td>
                      <input type="number" className="form-input" style={{ width: '120px' }} defaultValue={t.target_value || ''} onBlur={(e) => updateTargetValue(t.id, e.target.value)} />
                    </td>
                    <td>{t.unit || '-'}</td>
                    <td><button className="btn-icon danger" onClick={() => deleteTarget(t.id)}><Trash2 size={16} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}