// src/pages/Incidents.tsx
import { useState, useEffect } from 'react';
import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import IncidentStats from '../components/incidents/IncidentStats';
import IncidentFilters from '../components/incidents/IncidentFilters';
import IncidentTable from '../components/incidents/IncidentTable';
import Pagination from '../components/Pagination';
import { useDebounce } from '../lib/useDebounce';
import '../styles/Incidents.css';

interface Incident {
  id: string;
  incident_number: number;
  incident_type: string;
  date_of_occurrence: string;
  severity: string;
  area: string;
  site: string;
  status: string;
}

export default function Incidents() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [sitesList, setSitesList] = useState<{ id: string, name: string, project_id: string }[]>([]);
  const [filteredSites, setFilteredSites] = useState<{ id: string, name: string, project_id: string }[]>([]);
  const [projectsList, setProjectsList] = useState<{ id: string, project_name: string }[]>([]);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 20;
  
  const [statusFilter, setStatusFilter] = useState('All');
  const [siteFilter, setSiteFilter] = useState('All');
  const [projectFilter, setProjectFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 300);

  useEffect(() => {
    fetchIncidents();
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

  const fetchIncidents = async () => {
    try {
      setLoading(true);
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;
      
      const { data, error, count } = await supabase
        .from('incidents')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(from, to);
      
      if (error) throw error;
      setIncidents(data || []);
      setTotalCount(count || 0);
    } catch (error: any) {
      alert("Error fetching incidents: " + error.message);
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

  const handleStatusChange = async (id: string, newStatus: string) => {
    setIncidents(incidents.map(i => i.id === id ? { ...i, status: newStatus } : i));
    await supabase.from('incidents').update({ status: newStatus }).eq('id', id);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this incident?")) return;
    
    const originalIncidents = [...incidents];
    setIncidents(incidents.filter(i => i.id !== id));
    
    try {
      const { error } = await supabase.from('incidents').delete().eq('id', id);
      if (error) throw error;
    } catch (error: any) {
      setIncidents(originalIncidents);
      alert("Failed to delete: " + error.message);
    }
  };

  // Filter logic
  const filteredIncidents = incidents.filter(inc => {
    const matchesStatus = statusFilter === 'All' || inc.status === statusFilter;
    const matchesSite = siteFilter === 'All' || (inc.site && inc.site === siteFilter);
    
    let matchesProject = true;
    if (projectFilter !== 'All') {
      const site = sitesList.find(s => s.name === inc.site);
      matchesProject = site?.project_id === projectFilter;
    }
    
    const matchesSearch = debouncedSearch === '' || 
      inc.incident_type.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
      (inc.area && inc.area.toLowerCase().includes(debouncedSearch.toLowerCase()));
    return matchesStatus && matchesSite && matchesProject && matchesSearch;
  });

  // Stats
  const total = incidents.length;
  const open = incidents.filter(i => i.status !== 'closed').length;
  const closed = incidents.filter(i => i.status === 'closed').length;
  const ltis = incidents.filter(i => i.incident_type === 'lti').length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Incidents</h1>
          <p className="page-subtitle">Track, investigate, and close all site incidents.</p>
        </div>
        <Link to="/incidents/new" className="btn-primary"><Plus size={18} /> Log Incident</Link>
      </div>

      <IncidentStats total={total} open={open} closed={closed} ltis={ltis} />

      <IncidentFilters 
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        siteFilter={siteFilter}
        onSiteChange={setSiteFilter}
        projectFilter={projectFilter}
        onProjectChange={(value) => {
          setProjectFilter(value);
          setSiteFilter('All');
        }}
        sitesList={filteredSites}
        projectsList={projectsList}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      <IncidentTable 
        incidents={filteredIncidents}
        loading={loading}
        onStatusChange={handleStatusChange}
        onDelete={handleDelete}
      />

      <Pagination 
        currentPage={page}
        totalCount={totalCount}
        pageSize={pageSize}
        onPageChange={setPage}
      />
    </div>
  );
}