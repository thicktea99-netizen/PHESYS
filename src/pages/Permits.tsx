// src/pages/Permits.tsx
import { useState, useEffect } from 'react';
import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import PermitStats from '../components/permits/PermitStats';
import PermitFilters from '../components/permits/PermitFilters';
import PermitTable from '../components/permits/PermitTable';
import Pagination from '../components/Pagination';
import '../styles/Incidents.css';

import { useDebounce } from '../lib/useDebounce';

interface Permit {
  id: string;
  permit_number: number;
  permit_type: string;
  site: string;
  work_description: string;
  receiver_name: string;
  valid_to: string;
  status: string;
}

export default function Permits() {
  const [permits, setPermits] = useState<Permit[]>([]);
  const [loading, setLoading] = useState(true);

  const [sitesList, setSitesList] = useState<{ id: string, name: string, project_id: string }[]>([]);
  const [filteredSites, setFilteredSites] = useState<{ id: string, name: string }[]>([]);

  const [projectsList, setProjectsList] = useState<{ id: string, project_name: string }[]>([]);
  

  
  const [statusFilter, setStatusFilter] = useState('All');
  const [siteFilter, setSiteFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [projectFilter, setProjectFilter] = useState('All');

  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 20;

  const debouncedSearch = useDebounce(searchQuery, 300);

  useEffect(() => {
    fetchPermits();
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



  const fetchPermits = async () => {
    try {
      setLoading(true);
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;
      
      const { data, error, count } = await supabase
        .from('permits')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(from, to);
      
      if (error) throw error;
      setPermits(data || []);
      setTotalCount(count || 0);
    } catch (error: any) {
      alert("Error fetching permits: " + error.message);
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
    setPermits(permits.map(p => p.id === id ? { ...p, status: newStatus } : p));
    await supabase.from('permits').update({ status: newStatus }).eq('id', id);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this permit?")) return;
    
    const originalPermits = [...permits];
    setPermits(permits.filter(p => p.id !== id));
    
    try {
      const { error } = await supabase.from('permits').delete().eq('id', id);
      if (error) throw error;
    } catch (error: any) {
      setPermits(originalPermits);
      alert("Failed to delete: " + error.message);
    }
  };

  // Filter logic
  const filteredPermits = permits.filter(permit => {
    const matchesStatus = statusFilter === 'All' || permit.status === statusFilter;
    const matchesSite = siteFilter === 'All' || permit.site === siteFilter;
    
    // Project filter via site
    let matchesProject = true;
    if (projectFilter !== 'All') {
      const site = sitesList.find(s => s.name === permit.site);
      matchesProject = site?.project_id === projectFilter;
    }
    
    const matchesSearch = debouncedSearch === '' || 
      permit.work_description.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
      permit.receiver_name.toLowerCase().includes(debouncedSearch.toLowerCase());
    return matchesStatus && matchesSite && matchesProject && matchesSearch;
  });

  

  // Stats
  const total = permits.length;
  const active = permits.filter(p => p.status === 'Active').length;
  const closed = permits.filter(p => p.status === 'Closed').length;
  const expired = permits.filter(p => p.valid_to && new Date(p.valid_to) < new Date() && p.status === 'Active').length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Permit to Work Register</h1>
          <p className="page-subtitle">Track high-risk work authorizations.</p>
        </div>
        <Link to="/permits/new" className="btn-primary"><Plus size={18} /> Issue Permit</Link>
      </div>

      <PermitStats total={total} active={active} closed={closed} expired={expired} />

      <PermitFilters 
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

      <PermitTable 
        permits={filteredPermits}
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