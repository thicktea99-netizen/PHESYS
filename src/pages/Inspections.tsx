// src/pages/Inspections.tsx
import { useState, useEffect } from 'react';
import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import InspectionStats from '../components/inspections/InspectionStats';
import InspectionFilters from '../components/inspections/InspectionFilters';
import InspectionTable from '../components/inspections/InspectionTable';
import Pagination from '../components/Pagination';
import { useDebounce } from '../lib/useDebounce';
import '../styles/Incidents.css';

interface Inspection {
  id: string;
  inspection_number: number;
  inspection_type: string;
  site: string;
  area: string;
  date: string;
  status: string;
}

export default function Inspections() {
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [loading, setLoading] = useState(true);
  const [sitesList, setSitesList] = useState<{ id: string, name: string, project_id: string }[]>([]);
  const [filteredSites, setFilteredSites] = useState<{ id: string, name: string, project_id: string }[]>([]);
  const [projectsList, setProjectsList] = useState<{ id: string, project_name: string }[]>([]);
  const [totalFindings, setTotalFindings] = useState(0);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 20;
  
  const [statusFilter, setStatusFilter] = useState('All');
  const [siteFilter, setSiteFilter] = useState('All');
  const [projectFilter, setProjectFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 300);

  useEffect(() => {
    fetchInspections();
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

  const fetchInspections = async () => {
    try {
      setLoading(true);
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;
      
      const { data, error, count } = await supabase
        .from('inspections')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(from, to);
      
      if (error) throw error;
      setInspections(data || []);
      setTotalCount(count || 0);
    } catch (error: any) {
      alert("Error fetching inspections: " + error.message);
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
    const { count } = await supabase.from('inspection_findings').select('*', { count: 'exact', head: true });
    setTotalFindings(count || 0);
  };

  const handleStatusChange = async (id: string, newStatus: string) => {
    setInspections(inspections.map(i => i.id === id ? { ...i, status: newStatus } : i));
    await supabase.from('inspections').update({ status: newStatus }).eq('id', id);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this inspection? This will also delete all findings.")) return;
    
    const originalInspections = [...inspections];
    setInspections(inspections.filter(i => i.id !== id));
    
    try {
      const { error } = await supabase.from('inspections').delete().eq('id', id);
      if (error) throw error;
    } catch (error: any) {
      setInspections(originalInspections);
      alert("Failed to delete: " + error.message);
    }
  };

  // Filter logic
  const filteredInspections = inspections.filter(insp => {
    const matchesStatus = statusFilter === 'All' || insp.status === statusFilter;
    const matchesSite = siteFilter === 'All' || insp.site === siteFilter;
    
    let matchesProject = true;
    if (projectFilter !== 'All') {
      const site = sitesList.find(s => s.name === insp.site);
      matchesProject = site?.project_id === projectFilter;
    }
    
    const matchesSearch = debouncedSearch === '' || 
      insp.inspection_type.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
      (insp.area && insp.area.toLowerCase().includes(debouncedSearch.toLowerCase()));
    return matchesStatus && matchesSite && matchesProject && matchesSearch;
  });

  // Stats
  const total = inspections.length;
  const open = inspections.filter(i => i.status !== 'closed').length;
  const closed = inspections.filter(i => i.status === 'closed').length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Inspections</h1>
          <p className="page-subtitle">Track all site inspections and findings.</p>
        </div>
        <Link to="/inspections/new" className="btn-primary"><Plus size={18} /> Log Inspection</Link>
      </div>

      <InspectionStats total={total} open={open} closed={closed} totalFindings={totalFindings} />

      <InspectionFilters 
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

      <InspectionTable 
        inspections={filteredInspections}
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