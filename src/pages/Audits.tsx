// src/pages/Audits.tsx
import { useState, useEffect } from 'react';
import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import AuditStats from '../components/audits/AuditStats';
import AuditFilters from '../components/audits/AuditFilters';
import AuditTable from '../components/audits/AuditTable';
import Pagination from '../components/Pagination';
import { useDebounce } from '../lib/useDebounce';
import '../styles/Incidents.css';

interface Audit {
  id: string;
  audit_number: number;
  title: string;
  audit_type: string;
  site: string;
  audit_date: string;
  status: string;
  score: string;
  report_url: string;
}

export default function Audits() {
  const [audits, setAudits] = useState<Audit[]>([]);
  const [loading, setLoading] = useState(true);
  const [sitesList, setSitesList] = useState<{ id: string, name: string, project_id: string }[]>([]);
  const [filteredSites, setFilteredSites] = useState<{ id: string, name: string, project_id: string }[]>([]);
  const [projectsList, setProjectsList] = useState<{ id: string, project_name: string }[]>([]);
  const [totalFindings, setTotalFindings] = useState(0);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 20;
  
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [siteFilter, setSiteFilter] = useState('All');
  const [projectFilter, setProjectFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 300);

  useEffect(() => {
    fetchAudits();
    fetchSites();
    fetchProjects();
    fetchFindingsCount();
  }, [page]);

  useEffect(() => {
    if (projectFilter === 'All') {
      setFilteredSites(sitesList);
    } else {
      setFilteredSites(sitesList.filter(s => s.project_id === projectFilter));
    }
  }, [projectFilter, sitesList]);

  const fetchAudits = async () => {
    try {
      setLoading(true);
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;
      
      const { data, error, count } = await supabase
        .from('audits')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(from, to);
      
      if (error) throw error;
      setAudits(data || []);
      setTotalCount(count || 0);
    } catch (error: any) {
      alert("Error fetching audits: " + error.message);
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

  const fetchFindingsCount = async () => {
    const { count } = await supabase.from('audit_findings').select('*', { count: 'exact', head: true });
    setTotalFindings(count || 0);
  };

  const handleStatusChange = async (id: string, newStatus: string) => {
    setAudits(audits.map(a => a.id === id ? { ...a, status: newStatus } : a));
    await supabase.from('audits').update({ status: newStatus }).eq('id', id);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this audit? This will also delete all findings.")) return;
    
    const originalAudits = [...audits];
    setAudits(audits.filter(a => a.id !== id));
    
    try {
      const { error } = await supabase.from('audits').delete().eq('id', id);
      if (error) throw error;
    } catch (error: any) {
      setAudits(originalAudits);
      alert("Failed to delete: " + error.message);
    }
  };

  // Filter logic
  const filteredAudits = audits.filter(audit => {
    const matchesStatus = statusFilter === 'All' || audit.status === statusFilter;
    const matchesType = typeFilter === 'All' || audit.audit_type === typeFilter;
    const matchesSite = siteFilter === 'All' || audit.site === siteFilter;
    
    let matchesProject = true;
    if (projectFilter !== 'All') {
      const site = sitesList.find(s => s.name === audit.site);
      matchesProject = site?.project_id === projectFilter;
    }
    
    const matchesSearch = debouncedSearch === '' || 
      audit.title.toLowerCase().includes(debouncedSearch.toLowerCase());
    return matchesStatus && matchesType && matchesSite && matchesProject && matchesSearch;
  });

  // Stats
  const total = audits.length;
  const open = audits.filter(a => a.status !== 'Closed').length;
  const closed = audits.filter(a => a.status === 'Closed').length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Audit Register</h1>
          <p className="page-subtitle">Track internal and external audits.</p>
        </div>
        <Link to="/audits/new" className="btn-primary"><Plus size={18} /> Log Audit</Link>
      </div>

      <AuditStats total={total} open={open} closed={closed} totalFindings={totalFindings} />

      <AuditFilters 
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        typeFilter={typeFilter}
        onTypeChange={setTypeFilter}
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

      <AuditTable 
        audits={filteredAudits}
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