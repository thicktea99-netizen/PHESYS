// src/pages/TrainingSessions.tsx
import { useState, useEffect } from 'react';
import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import TrainingSessionStats from '../components/trainingSessions/TrainingSessionStats';
import TrainingSessionFilters from '../components/trainingSessions/TrainingSessionFilters';
import TrainingSessionTable from '../components/trainingSessions/TrainingSessionTable';
import Pagination from '../components/Pagination';
import { useDebounce } from '../lib/useDebounce';
import '../styles/Incidents.css';

interface TrainingSession {
  id: string;
  training_number: number;
  title: string;
  training_type: string;
  site: string;
  date: string;
  attendee_count: number;
  certificate_issued: boolean;
}

export default function TrainingSessions() {
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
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
    fetchSessions();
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

  const fetchSessions = async () => {
    try {
      setLoading(true);
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;
      
      const { data, error, count } = await supabase
        .from('training_sessions')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(from, to);
      
      if (error) throw error;
      setSessions(data || []);
      setTotalCount(count || 0);
    } catch (error: any) {
      alert("Error fetching sessions: " + error.message);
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
    if (!window.confirm("Delete this training session?")) return;
    
    const originalSessions = [...sessions];
    setSessions(sessions.filter(s => s.id !== id));
    
    try {
      const { error } = await supabase.from('training_sessions').delete().eq('id', id);
      if (error) throw error;
    } catch (error: any) {
      setSessions(originalSessions);
      alert("Failed to delete: " + error.message);
    }
  };

  const filteredSessions = sessions.filter(session => {
    const matchesSite = siteFilter === 'All' || session.site === siteFilter;
    
    let matchesProject = true;
    if (projectFilter !== 'All') {
      const site = sitesList.find(s => s.name === session.site);
      matchesProject = site?.project_id === projectFilter;
    }
    
    const matchesSearch = debouncedSearch === '' || session.title.toLowerCase().includes(debouncedSearch.toLowerCase());
    return matchesSite && matchesProject && matchesSearch;
  });

  const total = sessions.length;
  const totalAttendees = sessions.reduce((sum, s) => sum + (s.attendee_count || 0), 0);
  const now = new Date();
  const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const thisMonth = sessions.filter(s => new Date(s.date) >= firstOfMonth).length;
  const withCertificate = sessions.filter(s => s.certificate_issued).length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Training Sessions</h1>
          <p className="page-subtitle">Log formal training events and attendees.</p>
        </div>
        <Link to="/training-sessions/new" className="btn-primary"><Plus size={18} /> Log Session</Link>
      </div>

      <TrainingSessionStats total={total} totalAttendees={totalAttendees} thisMonth={thisMonth} withCertificate={withCertificate} />

      <TrainingSessionFilters 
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

      <TrainingSessionTable 
        sessions={filteredSessions}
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