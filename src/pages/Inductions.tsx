// src/pages/Inductions.tsx
import { useState, useEffect } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import Pagination from '../components/Pagination';
import { useDebounce } from '../lib/useDebounce';
import '../styles/Incidents.css';

interface Induction {
  id: string;
  induction_number: number;
  site: string;
  induction_date: string;
  inducted_by: string;
  attendee_count: number;
  evidence_url: string;
}

export default function Inductions() {
  const [inductions, setInductions] = useState<Induction[]>([]);
  const [loading, setLoading] = useState(true);
  const [sitesList, setSitesList] = useState<{ id: string, name: string, project_id: string }[]>([]);
  const [filteredSites, setFilteredSites] = useState<{ id: string, name: string, project_id: string }[]>([]);
  const [projectsList, setProjectsList] = useState<{ id: string, project_name: string }[]>([]);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 20;
  
  const [siteFilter, setSiteFilter] = useState('All');
  const [projectFilter, setProjectFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 300);

  useEffect(() => {
    fetchInductions();
    fetchSites();
    fetchProjects();
  }, [page]);

  useEffect(() => {
    if (projectFilter === 'All') {
      setFilteredSites(sitesList);
    } else {
      setFilteredSites(sitesList.filter(s => s.project_id === projectFilter));
    }
  }, [projectFilter, sitesList]);

  const fetchInductions = async () => {
    try {
      setLoading(true);
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;
      
      const { data, error, count } = await supabase
        .from('inductions')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(from, to);
      
      if (error) throw error;
      setInductions(data || []);
      setTotalCount(count || 0);
    } catch (error: any) {
      alert("Error fetching inductions: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchSites = async () => {
    const { data } = await supabase.from('sites').select('id, name, project_id').eq('status', 'active');
    if (data) setSitesList(data);
  };

  const fetchProjects = async () => {
    const { data } = await supabase.from('projects').select('id, project_name').eq('status', 'active');
    if (data) setProjectsList(data);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this induction session?")) return;
    
    const originalInductions = [...inductions];
    setInductions(inductions.filter(i => i.id !== id));
    
    try {
      const { error } = await supabase.from('inductions').delete().eq('id', id);
      if (error) throw error;
    } catch (error: any) {
      setInductions(originalInductions);
      alert("Failed to delete: " + error.message);
    }
  };

  const filteredInductions = inductions.filter(induction => {
    const matchesSite = siteFilter === 'All' || induction.site === siteFilter;
    
    let matchesProject = true;
    if (projectFilter !== 'All') {
      const site = sitesList.find(s => s.name === induction.site);
      matchesProject = site?.project_id === projectFilter;
    }
    
    const matchesSearch = debouncedSearch === '' || 
      (induction.inducted_by && induction.inducted_by.toLowerCase().includes(debouncedSearch.toLowerCase()));
    return matchesSite && matchesProject && matchesSearch;
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Site Inductions</h1>
          <p className="page-subtitle">Track site induction sessions and attendance.</p>
        </div>
        <Link to="/inductions/new" className="btn-primary"><Plus size={18} /> Log Session</Link>
      </div>

      <div className="filter-bar">
        <div className="search-box" style={{ flex: 1 }}>
          <input
            type="text"
            className="form-input"
            placeholder="Search inductions by inducted by..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <select className="form-input" value={projectFilter} onChange={(e) => {
          setProjectFilter(e.target.value);
          setSiteFilter('All');
        }} style={{ width: '180px' }}>
          <option value="All">All Projects</option>
          {projectsList.map(p => <option key={p.id} value={p.id}>{p.project_name}</option>)}
        </select>
        <select className="form-input" value={siteFilter} onChange={(e) => setSiteFilter(e.target.value)} style={{ width: '180px' }}>
          <option value="All">All Sites</option>
          {filteredSites.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
        </select>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Site</th>
              <th>Date</th>
              <th>Inducted By</th>
              <th>Attendees</th>
              <th>Attendance Sheet</th>
              <th style={{ width: '50px' }}></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="table-message">Loading inductions...</td></tr>
            ) : filteredInductions.length === 0 ? (
              <tr><td colSpan={7} className="table-message">No induction sessions found.</td></tr>
            ) : (
              filteredInductions.map((induction) => (
                <tr key={induction.id} className="clickable-row" onClick={() => window.location.href = `/inductions/${induction.id}`}>
                  <td className="font-medium">IND-{String(induction.induction_number).padStart(4, '0')}</td>
                  <td>{induction.site}</td>
                  <td>{new Date(induction.induction_date).toLocaleDateString()}</td>
                  <td>{induction.inducted_by || '-'}</td>
                  <td>{induction.attendee_count || 0}</td>
                  <td>
                    {induction.evidence_url ? (
                      <a href={induction.evidence_url} target="_blank" rel="noreferrer" style={{ color: 'var(--primary)', textDecoration: 'underline' }}>View</a>
                    ) : '-'}
                  </td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <button className="btn-icon danger" onClick={() => handleDelete(induction.id)}><Trash2 size={16} /></button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <Pagination 
        currentPage={page}
        totalCount={totalCount}
        pageSize={pageSize}
        onPageChange={setPage}
      />
    </div>
  );
}