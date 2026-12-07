// src/pages/PpeChecks.tsx
import { useState, useEffect } from 'react';
import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import PpeStats from '../components/ppe/PpeStats';
import PpeFilters from '../components/ppe/PpeFilters';
import PpeTable from '../components/ppe/PpeTable';
import Pagination from '../components/Pagination';
import { useDebounce } from '../lib/useDebounce';
import '../styles/Incidents.css';

interface PpeCheck {
  id: string;
  check_number: number;
  check_type: string;
  site: string;
  date: string;
  checked_by: string;
}

export default function PpeChecks() {
  const [checks, setChecks] = useState<PpeCheck[]>([]);
  const [loading, setLoading] = useState(true);
  const [sitesList, setSitesList] = useState<{ id: string, name: string, project_id: string }[]>([]);
  const [filteredSites, setFilteredSites] = useState<{ id: string, name: string, project_id: string }[]>([]);
  const [projectsList, setProjectsList] = useState<{ id: string, project_name: string }[]>([]);
  const [totalCompliant, setTotalCompliant] = useState(0);
  const [totalNonCompliant, setTotalNonCompliant] = useState(0);
  const [checksThisMonth, setChecksThisMonth] = useState(0);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 20;

  const [siteFilter, setSiteFilter] = useState('All');
  const [projectFilter, setProjectFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 300);

  useEffect(() => {
    fetchChecks();
    fetchSites();
    fetchProjects();
    fetchLinesStats();
  }, [page]);

  useEffect(() => {
    if (projectFilter === 'All') {
      setFilteredSites(sitesList);
    } else {
      setFilteredSites(sitesList.filter(s => s.project_id === projectFilter));
    }
  }, [projectFilter, sitesList]);

  const fetchChecks = async () => {
    try {
      setLoading(true);
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;
      
      const { data, error, count } = await supabase
        .from('ppe_checks')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(from, to);
      
      if (error) throw error;
      setChecks(data || []);
      setTotalCount(count || 0);
    } catch (error: any) {
      alert("Error fetching checks: " + error.message);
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

  const fetchLinesStats = async () => {
    const { data: lines } = await supabase.from('ppe_check_lines').select('*');
    if (lines) {
      const compliant = lines.reduce((sum: number, l: any) => sum + ((l.quantity_checked || 0) - (l.quantity_non_compliant || 0)), 0);
      const nonCompliant = lines.reduce((sum: number, l: any) => sum + (l.quantity_non_compliant || 0), 0);
      setTotalCompliant(compliant);
      setTotalNonCompliant(nonCompliant);
    }

    const now = new Date();
    const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
    const { count } = await supabase.from('ppe_checks').select('*', { count: 'exact', head: true }).gte('date', firstOfMonth);
    setChecksThisMonth(count || 0);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this PPE check?")) return;
    
    const originalChecks = [...checks];
    setChecks(checks.filter(c => c.id !== id));
    
    try {
      const { error } = await supabase.from('ppe_checks').delete().eq('id', id);
      if (error) throw error;
    } catch (error: any) {
      setChecks(originalChecks);
      alert("Failed to delete: " + error.message);
    }
  };

  // Filter logic
  const filteredChecks = checks.filter(check => {
    const matchesSite = siteFilter === 'All' || check.site === siteFilter;
    
    let matchesProject = true;
    if (projectFilter !== 'All') {
      const site = sitesList.find(s => s.name === check.site);
      matchesProject = site?.project_id === projectFilter;
    }
    
    const matchesSearch = debouncedSearch === '' || 
      check.check_type.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
      check.checked_by.toLowerCase().includes(debouncedSearch.toLowerCase());
    return matchesSite && matchesProject && matchesSearch;
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>PPE Checks</h1>
          <p className="page-subtitle">Track PPE inspections and compliance.</p>
        </div>
        <Link to="/ppe-checks/new" className="btn-primary"><Plus size={18} /> Log Check</Link>
      </div>

      <PpeStats 
        totalChecks={checks.length} 
        compliant={totalCompliant} 
        nonCompliant={totalNonCompliant} 
        checksThisMonth={checksThisMonth} 
      />

      <PpeFilters 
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

      <PpeTable 
        checks={filteredChecks}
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