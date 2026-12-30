// src/pages/Dashboard.tsx
import { useState, useEffect } from 'react';
import {useNavigate} from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { readSelection, saveSelection } from '../lib/selection';
import { unwrap } from '../lib/dbHelpers';
import { isLti, manHourStats, monthlyTrend, toDateKey } from '../lib/dashboardMetrics';
import { Plus } from 'lucide-react';
import StatCard from '../components/StatCard';
import IncidentChart from '../components/IncidentChart';
import ManHoursChart from '../components/ManHoursChart';
import NeedsAttention from '../components/NeedsAttention';
import RecentActivity from '../components/RecentActivity';
import '../styles/Dashboard.css';

import LoadingState from '../components/LoadingState';

export default function Dashboard() {
  const navigate = useNavigate();
  // Testing
    // throw new Error("Test error boundary");


  const [loading, setLoading] = useState(true);
  const [sitesList, setSitesList] = useState<{ id: string, name: string }[]>([]);
  const [selectedSite, setSelectedSite] = useState(() => readSelection().site);
  const [dateRange, setDateRange] = useState('This Week');

  const [stats, setStats] = useState({
    totalManHours: 0, safeManHours: 0, workforce: 0,
    incidents: 0, inspections: 0, capaOutstanding: 0,
    ltifr: null as number | null, ltifrTarget: 2.0, daysWithoutLTI: 0,
    tbtCount: 0, tbtAttendees: 0,
    trainingCount: 0,
  });

  const [incidentBreakdown, setIncidentBreakdown] = useState<any[]>([]);
  const [manHoursTrend, setManHoursTrend] = useState<any[]>([]);
  
  const [needsAttention, setNeedsAttention] = useState<any[]>([]);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [loadError, setLoadError] = useState('');

  // Project state 
  const [filteredSites, setFilteredSites] = useState<{ id: string, name: string }[]>([]);

  const [projectsList, setProjectsList] = useState<{ id: string, project_name: string }[]>([]);
  const [selectedProject, setSelectedProject] = useState(() => readSelection().project);



    useEffect(() => {
    fetchSites();
    fetchDashboardData();

    // Re-fetch sites when the window regains focus (user returns to tab)
    const handleFocus = () => {
      fetchSites();
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      window.removeEventListener('focus', handleFocus);
    };
  }, [selectedSite, selectedProject, dateRange]);

  useEffect(() => {
    if (selectedProject === 'All') {
      setFilteredSites(sitesList);
    } else {
      const projectSites = sitesList.filter((s: any) => s.project_id === selectedProject);
      setFilteredSites(projectSites);
    }
  }, [selectedProject, sitesList]);

  // Project 
  useEffect(() => {
    const fetchProjects = async () => {
      const { data } = await supabase.from('projects').select('id, project_name').eq('status', 'active');
      if (data) {
        setProjectsList(data);
        // Forget a remembered project that no longer exists
        const { project } = readSelection();
        if (project !== 'All' && !data.some(p => p.id === project)) {
          setSelectedProject('All');
          setSelectedSite('All');
          saveSelection('All', 'All');
        }
      }
    };
    fetchProjects();
  }, []);

  const fetchSites = async () => {
    const { data } = await supabase.from('sites').select('id, name, project_id').eq('status', 'active');
    if (data) {
      setSitesList(data);
      // Forget a remembered site that no longer exists
      const { project, site } = readSelection();
      if (site !== 'All' && !data.some(s => s.name === site)) {
        setSelectedSite('All');
        saveSelection(project, 'All');
      }
    }
  };

  const getDateRange = () => {
    const now = new Date();
    let start = new Date();
    if (dateRange === 'This Week') start.setDate(now.getDate() - now.getDay());
    else if (dateRange === 'This Month') start = new Date(now.getFullYear(), now.getMonth(), 1);
    else if (dateRange === 'This Quarter') start = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
    else if (dateRange === 'This Year') start = new Date(now.getFullYear(), 0, 1);
    return toDateKey(start);
  };

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setLoadError('');
      const startDate = getDateRange();
      const endDate = toDateKey(new Date());

      // Which sites to count. null means every site.
      let siteNames: string[] | null = null;
      if (selectedSite !== 'All') {
        siteNames = [selectedSite];
      } else if (selectedProject !== 'All') {
        const rows = unwrap(await supabase.from('sites').select('name').eq('project_id', selectedProject)) ?? [];
        siteNames = rows.map(s => s.name);
      }
      const bySite = (query: any, column = 'site') => (siteNames ? query.in(column, siteNames) : query);
      const rowsOf = async (query: PromiseLike<any>): Promise<any[]> => unwrap<any>(await query) ?? [];

      const sixMonthsAgo = new Date();
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5, 1);
      const hoursFrom = [toDateKey(sixMonthsAgo), startDate].sort()[0];

      const [
        alertsConfig, activityConfig, targetsData, hours, incidentsList, ltis,
        inspections, capaList, hazardsList, permitsList, tbtList, trainings, logs,
      ] = await Promise.all([
        rowsOf(supabase.from('dashboard_alerts').select('*')),
        rowsOf(supabase.from('dashboard_activity_modules').select('*')),
        rowsOf(supabase.from('targets').select('*')),
        rowsOf(bySite(supabase.from('man_hours').select('date, total_hours, personnel_count').gte('date', hoursFrom))),
        rowsOf(bySite(supabase.from('incidents').select('*').gte('date_of_occurrence', startDate).lte('date_of_occurrence', endDate))),
        rowsOf(bySite(supabase.from('incidents').select('date_of_occurrence').in('incident_type', ['lti', 'fatality']).order('date_of_occurrence', { ascending: false }))),
        rowsOf(bySite(supabase.from('inspections').select('*').gte('date', startDate).lte('date', endDate))),
        rowsOf(bySite(supabase.from('capa_actions').select('*'))),
        rowsOf(bySite(supabase.from('hazards').select('*').eq('status', 'open'), 'project_site')),
        rowsOf(bySite(supabase.from('permits').select('*').eq('status', 'Active'))),
        rowsOf(bySite(supabase.from('toolbox_talks').select('*').gte('date', startDate).lte('date', endDate))),
        rowsOf(supabase.from('certifications').select('id').gte('created_at', startDate)),
        rowsOf(supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(20)),
      ]);

      const activeAlerts = alertsConfig.filter(a => a.is_active).map(a => a.alert_key);
      const activeActivity = activityConfig.filter(a => a.is_active).map(a => a.module_key);
      const ltifrTargetValue = parseFloat(targetsData.find(t => t.indicator_key === 'ltifr')?.target_value?.toString() || '2.0');

      const breakdown: { [key: string]: number } = {};
      incidentsList.forEach(inc => {
        const type = inc.incident_type || 'Unknown';
        breakdown[type] = (breakdown[type] || 0) + 1;
      });
      setIncidentBreakdown(Object.keys(breakdown).map(key => ({ name: key, count: breakdown[key] })));

      const ltiDates: string[] = ltis.map(l => l.date_of_occurrence.slice(0, 10));
      const lastLti = ltiDates[0] ?? null;
      const daysWithout = lastLti
        ? Math.max(0, Math.floor((Date.now() - new Date(lastLti).getTime()) / (1000 * 3600 * 24)))
        : null;

      const hourStats = manHourStats(
        hours.filter(h => h.date >= startDate && h.date <= endDate),
        incidentsList.filter(i => isLti(i.incident_type)).length,
        lastLti,
      );
      setManHoursTrend(monthlyTrend(hours, ltiDates));

      const openCapa = capaList.filter(c => c.status !== 'closed');
      const overdueCapa = openCapa.filter(c => c.due_date && c.due_date < endDate);
      const openIncidents = incidentsList.filter(i => i.status !== 'closed').length;

      const attention = [
        { key: 'capa_overdue', label: 'CAPA Overdue', count: overdueCapa.length, link: '/capa' },
        { key: 'incidents_open', label: 'Open Incidents', count: openIncidents, link: '/incidents' },
        { key: 'permits_active', label: 'Active Permits', count: permitsList.length, link: '/permits' },
        { key: 'hazards_open', label: 'Open Hazards', count: hazardsList.length, link: '/hazards' },
        { key: 'inspections_open', label: 'Open Inspections', count: inspections.filter(i => i.status !== 'closed').length, link: '/inspections' },
      ].filter(a => activeAlerts.includes(a.key) && a.count > 0);
      setNeedsAttention(attention);

      const moduleKeys: Record<string, string> = { Incidents: 'incidents', Inspections: 'inspections', Hazards: 'hazards', Permits: 'permits', CAPA: 'capa' };
      setRecentActivity(logs
        .filter(log => !moduleKeys[log.module] || activeActivity.includes(moduleKeys[log.module]))
        .slice(0, 5)
        .map(log => ({ text: `${log.action}: ${log.reference}`, time: new Date(log.created_at).toLocaleString() })));

      setStats({
        ...hourStats,
        incidents: incidentsList.length, inspections: inspections.length,
        capaOutstanding: openCapa.length, ltifrTarget: ltifrTargetValue,
        daysWithoutLTI: daysWithout ?? 0,
        tbtCount: tbtList.length,
        tbtAttendees: tbtList.reduce((total, t) => total + (t.attendee_count || 0), 0),
        trainingCount: trainings.length,
      });
    } catch (error: any) {
      console.error('Dashboard error:', error.message);
      setLoadError(error.message);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <LoadingState message="Loading dashboard ..." />;

  return (
    <div>
      {/* HEADER & FILTERS */}
      <div className="dashboard-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h1>Dashboard</h1>
        <div style={{ display: 'flex', gap: '12px' }}>

          {/* Project Filter */}
          <select className="form-input" value={selectedProject} onChange={(e) => {
            setSelectedProject(e.target.value);
            setSelectedSite('All');
            saveSelection(e.target.value, 'All');
          }} style={{ width: '200px' }}>
            <option value="All">All Projects</option>
            {projectsList.map(p => <option key={p.id} value={p.id}>{p.project_name}</option>)}
          </select>


          {/* Site Filter */}
          <select className="form-input" value={selectedSite} onChange={(e) => {
            setSelectedSite(e.target.value);
            saveSelection(selectedProject, e.target.value);
          }} style={{ width: '200px' }}>
            <option value="All">All Sites</option>
            {filteredSites.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
          </select>

          <select className="form-input" value={dateRange} onChange={(e) => setDateRange(e.target.value)} style={{ width: '150px' }}>
            <option value="This Week">This Week</option>
            <option value="This Month">This Month</option>
            <option value="This Quarter">This Quarter</option>
            <option value="This Year">This Year</option>
          </select>
        </div>
      </div>

      {loadError && (
        <p className="error-message">Could not load the dashboard, so these figures may be wrong: {loadError}</p>
      )}

      {/* QUICK ACTIONS */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '24px' }}>
        <button className="btn-primary" onClick={() => navigate('/incidents/new')}><Plus size={16} /> Log Incident</button>
        <button className="btn-primary" onClick={() => navigate('/inspections/new')}><Plus size={16} /> Start Inspection</button>
        <button className="btn-primary" onClick={() => navigate('/hazards/new')}><Plus size={16} /> Log Hazard</button>
        <button className="btn-primary" onClick={() => navigate('/permits/new')}><Plus size={16} /> Issue Permit</button>
      </div>

      {/* ROW 1: STAT CARDS */}
      <div className="dashboard-grid">
        <StatCard title="Total Man-Hours" value={stats.totalManHours.toLocaleString()} />
        <StatCard title="Safe Man-Hours" value={stats.safeManHours.toLocaleString()} />
        <StatCard title="Avg Daily Workforce" value={stats.workforce.toString()} />
        <StatCard title="Incidents" value={stats.incidents.toString()} variant="danger" />
        <StatCard title="Inspections" value={stats.inspections.toString()} />
        <StatCard title="CAPA Outstanding" value={stats.capaOutstanding.toString()} variant="success" />
      </div>

      {/* ROW 2: COMPACT KPI CARDS */}
      <div className="kpi-row">
        <div className="kpi-compact-card">
          <h4>LTIFR</h4>
          <div className="kpi-value" style={{ color: stats.ltifr === null ? 'var(--text-muted)' : stats.ltifr <= stats.ltifrTarget ? 'var(--success)' : 'var(--danger)' }}>
            {stats.ltifr === null ? '—' : stats.ltifr.toFixed(2)}
          </div>
          <p className="kpi-sub">Target: {stats.ltifrTarget}</p>
        </div>
        <div className="kpi-compact-card">
          <h4>Days Without LTI</h4>
          <div className="kpi-value" style={{ color: 'var(--success)' }}>{stats.daysWithoutLTI}</div>
          <p className="kpi-sub">Consecutive days</p>
        </div>
        <div className="kpi-compact-card">
          <h4>Overall Compliance</h4>
          <div className="kpi-value" style={{ color: 'var(--text-muted)' }}>—</div>
          <p className="kpi-sub">Scoring not yet defined</p>
        </div>
        <div className="kpi-compact-card">
          <h4>Safety Activities</h4>
          <div style={{ display: 'flex', justifyContent: 'space-around', marginTop: '8px' }}>
            <div style={{ textAlign: 'center' }}>
              <div className="kpi-value" style={{ fontSize: '1.2rem' }}>{stats.tbtCount}</div>
              <p className="kpi-sub">TBTs</p>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div className="kpi-value" style={{ fontSize: '1.2rem' }}>{stats.trainingCount}</div>
              <p className="kpi-sub">Trainings</p>
            </div>
          </div>
        </div>
      </div>

      {/* ROW 3: CHARTS */}
      <div className="charts-row">
        <IncidentChart data={incidentBreakdown} />
        <ManHoursChart data={manHoursTrend} />
      </div>

      {/* ROW 4: NEEDS ATTENTION & RECENT ACTIVITY */}
      <div className="row-4-grid">
        <NeedsAttention items={needsAttention} />
        <RecentActivity items={recentActivity} />
      </div>
    </div>
  );
}