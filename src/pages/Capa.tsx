// src/pages/Capa.tsx
import { useState, useEffect } from 'react';
import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import CapaStats from '../components/capa/CapaStats';
import CapaFilters from '../components/capa/CapaFilters';
import CapaTable from '../components/capa/CapaTable';
import Pagination from '../components/Pagination';
import { useDebounce } from '../lib/useDebounce';
import '../styles/Incidents.css';

interface CapaAction {
  id: string;
  capa_number: number;
  action_title: string;
  source_type: string;
  priority: string;
  owner: string;
  due_date: string;
  status: string;
  site: string;
}

export default function Capa() {
  const [actions, setActions] = useState<CapaAction[]>([]);
  const [loading, setLoading] = useState(true);
  const [sitesList, setSitesList] = useState<{ id: string, name: string, project_id: string }[]>([]);
  const [filteredSites, setFilteredSites] = useState<{ id: string, name: string, project_id: string }[]>([]);
  const [projectsList, setProjectsList] = useState<{ id: string, project_name: string }[]>([]);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 20;
  
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [siteFilter, setSiteFilter] = useState('All');
  const [projectFilter, setProjectFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 300);

  useEffect(() => {
    fetchActions();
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

  const fetchActions = async () => {
    try {
      setLoading(true);
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;
      
      const { data, error, count } = await supabase
        .from('capa_actions')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(from, to);
      
      if (error) throw error;
      setActions(data || []);
      setTotalCount(count || 0);
    } catch (error: any) {
      alert("Error fetching CAPA actions: " + error.message);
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
    setActions(actions.map(a => a.id === id ? { ...a, status: newStatus } : a));
    await supabase.from('capa_actions').update({ status: newStatus }).eq('id', id);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this CAPA action?")) return;
    
    const originalActions = [...actions];
    setActions(actions.filter(a => a.id !== id));
    
    try {
      const { error } = await supabase.from('capa_actions').delete().eq('id', id);
      if (error) throw error;
    } catch (error: any) {
      setActions(originalActions);
      alert("Failed to delete: " + error.message);
    }
  };

  const filteredActions = actions.filter(action => {
    const matchesStatus = statusFilter === 'All' || action.status === statusFilter;
    const matchesPriority = priorityFilter === 'All' || action.priority === priorityFilter;
    const matchesSite = siteFilter === 'All' || action.site === siteFilter;
    
    let matchesProject = true;
    if (projectFilter !== 'All') {
      const site = sitesList.find(s => s.name === action.site);
      matchesProject = site?.project_id === projectFilter;
    }
    
    const matchesSearch = debouncedSearch === '' || 
      action.action_title.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
      action.owner.toLowerCase().includes(debouncedSearch.toLowerCase());
    return matchesStatus && matchesPriority && matchesSite && matchesProject && matchesSearch;
  });

  const total = actions.length;
  const open = actions.filter(a => a.status === 'open').length;
  const inProgress = actions.filter(a => a.status === 'in progress').length;
  const overdue = actions.filter(a => a.due_date && new Date(a.due_date) < new Date() && a.status !== 'closed').length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>CAPA Tracker</h1>
          <p className="page-subtitle">Track corrective and preventive actions to closure.</p>
        </div>
        <Link to="/capa/new" className="btn-primary"><Plus size={18} /> Raise Action</Link>
      </div>

      <CapaStats total={total} open={open} inProgress={inProgress} overdue={overdue} />

      <CapaFilters 
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        priorityFilter={priorityFilter}
        onPriorityChange={setPriorityFilter}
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

      <CapaTable 
        actions={filteredActions}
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