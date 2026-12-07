// src/pages/Hazards.tsx
import { useState, useEffect } from 'react';
import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import HazardStats from '../components/hazards/HazardStats';
import HazardFilters from '../components/hazards/HazardFilters';
import HazardTable from '../components/hazards/HazardTable';
import Pagination from '../components/Pagination';
import { useDebounce } from '../lib/useDebounce';
import '../styles/Incidents.css';

interface Hazard {
  id: string;
  hazard_number: number;
  entry_type: string;
  project_site: string;
  area: string;
  description: string;
  risk_score: number;
  date_observed: string;
  status: string;
  photo_url: string;
  hazard_photos?: { id: string }[];
}

export default function Hazards() {
  const [hazards, setHazards] = useState<Hazard[]>([]);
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
    fetchHazards();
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

  const fetchHazards = async () => {
    try {
      setLoading(true);
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;
      
      const { data, error, count } = await supabase
        .from('hazards')
        .select('*, hazard_photos(id)', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(from, to);
      
      if (error) throw error;
      setHazards(data || []);
      setTotalCount(count || 0);
    } catch (error: any) {
      alert("Error fetching hazards: " + error.message);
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
    setHazards(hazards.map(h => h.id === id ? { ...h, status: newStatus } : h));
    await supabase.from('hazards').update({ status: newStatus }).eq('id', id);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this hazard?")) return;
    
    const originalHazards = [...hazards];
    setHazards(hazards.filter(h => h.id !== id));
    
    try {
      const { error } = await supabase.from('hazards').delete().eq('id', id);
      if (error) throw error;
    } catch (error: any) {
      setHazards(originalHazards);
      alert("Failed to delete: " + error.message);
    }
  };

  const filteredHazards = hazards.filter(hazard => {
    const matchesStatus = statusFilter === 'All' || hazard.status === statusFilter;
    const matchesSite = siteFilter === 'All' || hazard.project_site === siteFilter;
    
    let matchesProject = true;
    if (projectFilter !== 'All') {
      const site = sitesList.find(s => s.name === hazard.project_site);
      matchesProject = site?.project_id === projectFilter;
    }
    
    const matchesSearch = debouncedSearch === '' || 
      hazard.description.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
      hazard.entry_type.toLowerCase().includes(debouncedSearch.toLowerCase());
    return matchesStatus && matchesSite && matchesProject && matchesSearch;
  });

  const total = hazards.length;
  const open = hazards.filter(h => h.status !== 'closed').length;
  const closed = hazards.filter(h => h.status === 'closed').length;
  const highRisk = hazards.filter(h => (h.risk_score || 0) >= 15).length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Hazard & Observation Register</h1>
          <p className="page-subtitle">Track hazards, unsafe acts, and positive observations.</p>
        </div>
        <Link to="/hazards/new" className="btn-primary"><Plus size={18} /> Log Hazard</Link>
      </div>

      <HazardStats total={total} open={open} closed={closed} highRisk={highRisk} />

      <HazardFilters 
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

      <HazardTable 
        hazards={filteredHazards}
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