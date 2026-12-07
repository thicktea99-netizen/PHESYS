// src/pages/ToolboxTalks.tsx
import { useState, useEffect } from 'react';
import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import ToolboxStats from '../components/toolbox/ToolboxStats';
import ToolboxFilters from '../components/toolbox/ToolboxFilters';
import ToolboxTable from '../components/toolbox/ToolboxTable';
import Pagination from '../components/Pagination';
import { useDebounce } from '../lib/useDebounce';
import '../styles/Incidents.css';

interface ToolboxTalk {
  id: string;
  talk_number: number;
  topic: string;
  site: string;
  date: string;
  presenter_name: string;
  attendee_count: number;
  category: string;
}

export default function ToolboxTalks() {
  const [talks, setTalks] = useState<ToolboxTalk[]>([]);
  const [loading, setLoading] = useState(true);
  const [sitesList, setSitesList] = useState<{ id: string, name: string, project_id: string }[]>([]);
  const [filteredSites, setFilteredSites] = useState<{ id: string, name: string, project_id: string }[]>([]);
  const [projectsList, setProjectsList] = useState<{ id: string, project_name: string }[]>([]);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 20;
  
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [siteFilter, setSiteFilter] = useState('All');
  const [projectFilter, setProjectFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 300);

  useEffect(() => {
    fetchTalks();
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

  const fetchTalks = async () => {
    try {
      setLoading(true);
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;
      
      const { data, error, count } = await supabase
        .from('toolbox_talks')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(from, to);
      
      if (error) throw error;
      setTalks(data || []);
      setTotalCount(count || 0);
    } catch (error: any) {
      alert("Error fetching talks: " + error.message);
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
    if (!window.confirm("Delete this toolbox talk?")) return;
    
    const originalTalks = [...talks];
    setTalks(talks.filter(t => t.id !== id));
    
    try {
      const { error } = await supabase.from('toolbox_talks').delete().eq('id', id);
      if (error) throw error;
    } catch (error: any) {
      setTalks(originalTalks);
      alert("Failed to delete: " + error.message);
    }
  };

  // Filter logic
  const filteredTalks = talks.filter(talk => {
    const matchesCategory = categoryFilter === 'All' || talk.category === categoryFilter;
    const matchesSite = siteFilter === 'All' || talk.site === siteFilter;
    
    let matchesProject = true;
    if (projectFilter !== 'All') {
      const site = sitesList.find(s => s.name === talk.site);
      matchesProject = site?.project_id === projectFilter;
    }
    
    const matchesSearch = debouncedSearch === '' || 
      talk.topic.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
      talk.presenter_name.toLowerCase().includes(debouncedSearch.toLowerCase());
    return matchesCategory && matchesSite && matchesProject && matchesSearch;
  });

  // Stats
  const total = talks.length;
  const now = new Date();
  const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const thisMonth = talks.filter(t => new Date(t.date) >= firstOfMonth).length;
  const totalAttendees = talks.reduce((sum, t) => sum + (t.attendee_count || 0), 0);
  const categoriesList = Array.from(new Set(talks.map(t => t.category).filter(Boolean)));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Toolbox Talks</h1>
          <p className="page-subtitle">Track safety briefings and attendee records.</p>
        </div>
        <Link to="/toolbox-talks/new" className="btn-primary"><Plus size={18} /> Log Talk</Link>
      </div>

      <ToolboxStats total={total} thisMonth={thisMonth} totalAttendees={totalAttendees} categoriesCount={categoriesList.length} />

      <ToolboxFilters 
        categoryFilter={categoryFilter}
        onCategoryChange={setCategoryFilter}
        categoriesList={categoriesList}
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

      <ToolboxTable 
        talks={filteredTalks}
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