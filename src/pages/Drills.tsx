// src/pages/Drills.tsx
import { useState, useEffect } from 'react';
import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import DrillStats from '../components/drills/DrillStats';
import DrillFilters from '../components/drills/DrillFilters';
import DrillTable from '../components/drills/DrillTable';
import Pagination from '../components/Pagination';
import { useDebounce } from '../lib/useDebounce';
import '../styles/Incidents.css';

interface Drill {
  id: string;
  drill_number: number;
  drill_type: string;
  site: string;
  date: string;
  total_participants: number;
  status: string;
}

export default function Drills() {
  const [drills, setDrills] = useState<Drill[]>([]);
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
    fetchDrills();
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

  const fetchDrills = async () => {
    try {
      setLoading(true);
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;
      
      const { data, error, count } = await supabase
        .from('drills')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(from, to);
      
      if (error) throw error;
      setDrills(data || []);
      setTotalCount(count || 0);
    } catch (error: any) {
      alert("Error fetching drills: " + error.message);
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
    if (!window.confirm("Delete this drill record?")) return;
    
    const originalDrills = [...drills];
    setDrills(drills.filter(d => d.id !== id));
    
    try {
      const { error } = await supabase.from('drills').delete().eq('id', id);
      if (error) throw error;
    } catch (error: any) {
      setDrills(originalDrills);
      alert("Failed to delete: " + error.message);
    }
  };

  const filteredDrills = drills.filter(drill => {
    const matchesStatus = statusFilter === 'All' || drill.status === statusFilter;
    const matchesSite = siteFilter === 'All' || drill.site === siteFilter;
    
    let matchesProject = true;
    if (projectFilter !== 'All') {
      const site = sitesList.find(s => s.name === drill.site);
      matchesProject = site?.project_id === projectFilter;
    }
    
    const matchesSearch = debouncedSearch === '' || drill.drill_type.toLowerCase().includes(debouncedSearch.toLowerCase());
    return matchesStatus && matchesSite && matchesProject && matchesSearch;
  });

  const total = drills.length;
  const completed = drills.filter(d => d.status === 'Completed').length;
  const planned = drills.filter(d => d.status === 'Planned').length;
  const totalParticipants = drills.reduce((sum, d) => sum + (d.total_participants || 0), 0);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Drills & Exercises</h1>
          <p className="page-subtitle">Track emergency drills and their findings.</p>
        </div>
        <Link to="/drills/new" className="btn-primary"><Plus size={18} /> Log Drill</Link>
      </div>

      <DrillStats total={total} completed={completed} planned={planned} totalParticipants={totalParticipants} />

      <DrillFilters 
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

      <DrillTable 
        drills={filteredDrills}
        loading={loading}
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