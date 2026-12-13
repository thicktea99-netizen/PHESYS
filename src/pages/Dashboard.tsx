// src/pages/Dashboard.tsx
import { useState, useEffect } from 'react';
import {useNavigate} from 'react-router-dom';
import { supabase } from '../lib/supabase';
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
  const [selectedSite, setSelectedSite] = useState('All');
  const [dateRange, setDateRange] = useState('This Week');

  const [stats, setStats] = useState({
    totalManHours: 0, safeManHours: 0, workforce: 0,
    incidents: 0, inspections: 0, capaOutstanding: 0,
    ltifr: 0, ltifrTarget: 2.0, daysWithoutLTI: 0,
    overallCompliance: 0, tbtCount: 0, tbtAttendees: 0,
    trainingCount: 0,
  });

  const [incidentBreakdown, setIncidentBreakdown] = useState<any[]>([]);
  const [manHoursTrend, setManHoursTrend] = useState<any[]>([]);
  
  const [needsAttention, setNeedsAttention] = useState<any[]>([]);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);

  // Project state 
  const [filteredSites, setFilteredSites] = useState<{ id: string, name: string }[]>([]);

  const [projectsList, setProjectsList] = useState<{ id: string, project_name: string }[]>([]);
  const [selectedProject, setSelectedProject] = useState('All');



    useEffect(() => {
    const savedSite = localStorage.getItem('selectedSite');
    if (savedSite) setSelectedSite(savedSite);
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
      if (data) setProjectsList(data);
    };
    fetchProjects();
  }, []);

  const fetchSites = async () => {
    const { data } = await supabase.from('sites').select('id, name, project_id').eq('status', 'active');
    if (data) setSitesList(data);
  };

  const getDateRange = () => {
    const now = new Date();
    let start = new Date();
    if (dateRange === 'This Week') start.setDate(now.getDate() - now.getDay());
    else if (dateRange === 'This Month') start = new Date(now.getFullYear(), now.getMonth(), 1);
    else if (dateRange === 'This Quarter') start = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
    else if (dateRange === 'This Year') start = new Date(now.getFullYear(), 0, 1);
    return start.toISOString().split('T')[0];
  };

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const startDate = getDateRange();
      const siteFilter = selectedSite === 'All' ? null : selectedSite;

      // If a project is selected, get all sites for that project
      let projectSites: string[] = [];
      if (selectedProject !== 'All') {
        const { data: sitesData } = await supabase
          .from('sites')
          .select('name')
          .eq('project_id', selectedProject);
        projectSites = (sitesData || []).map(s => s.name);
      }

      // Fetch dashboard config (alerts and activity toggles)
      const { data: alertsConfig } = await supabase.from('dashboard_alerts').select('*');
      const { data: activityConfig } = await supabase.from('dashboard_activity_modules').select('*');
      const activeAlerts = alertsConfig?.filter(a => a.is_active).map(a => a.alert_key) || [];
      const activeActivity = activityConfig?.filter(a => a.is_active).map(a => a.module_key) || [];

      // Fetch targets
      const { data: targetsData } = await supabase.from('targets').select('*');
      const ltifrTargetValue = parseFloat(targetsData?.find(t => t.indicator_key === 'ltifr')?.target_value?.toString() || '2.0');

      // 1. Weekly Snapshot
      const { data: snapshots } = await supabase.from('weekly_snapshots').select('*').order('week_start_date', { ascending: false }).limit(1);
      const currentSnapshot = snapshots && snapshots.length > 0 ? snapshots[0] : null;
      
      if (currentSnapshot) {
        setStats(prev => ({ 
          ...prev, 
          totalManHours: currentSnapshot.total_man_hours, 
          safeManHours: currentSnapshot.safe_man_hours, 
          workforce: currentSnapshot.total_workforce 
        }));
      }

      // 2. Incidents
      let incQuery = supabase.from('incidents').select('*').gte('date_of_occurrence', startDate);
      if (siteFilter) incQuery = incQuery.eq('site', siteFilter);

      if (projectSites.length > 0) incQuery = incQuery.in('site', projectSites);

      const { data: incidents } = await incQuery;
      const incidentsList = incidents || [];
      const incCount = incidentsList.length;

      const breakdown: { [key: string]: number } = {};
      incidentsList.forEach(inc => { 
        const type = inc.incident_type || 'Unknown'; 
        breakdown[type] = (breakdown[type] || 0) + 1; 
      });
      setIncidentBreakdown(Object.keys(breakdown).map(key => ({ name: key, count: breakdown[key] })));

      // Days without LTI
      const { data: ltiData } = await supabase.from('incidents').select('date_of_occurrence').eq('incident_type', 'lti').order('date_of_occurrence', { ascending: false }).limit(1);
      let daysWithout = 0;
      if (ltiData && ltiData.length > 0) {
        const lastLTI = new Date(ltiData[0].date_of_occurrence);
        daysWithout = Math.max(0, Math.floor((new Date().getTime() - lastLTI.getTime()) / (1000 * 3600 * 24)));
      }

      // 3. Inspections
      let inspQuery = supabase.from('inspections').select('*').gte('date', startDate);
      if (siteFilter) inspQuery = inspQuery.eq('site', siteFilter);

      if (projectSites.length > 0) incQuery = incQuery.in('site', projectSites);

      const { data: inspections } = await inspQuery;
      const inspCount = (inspections || []).length;

      // 4. CAPA
      const { data: capaActions } = await supabase.from('capa_actions').select('*');
      const capaList = capaActions || [];
      const openCapa = capaList.filter(c => c.status === 'open' || c.status === 'in progress');
      const overdueCapa = capaList.filter(c => c.due_date && new Date(c.due_date) < new Date() && c.status !== 'closed');

      
      // 5. Hazards & Permits (Needs Attention)
      let hazQuery = supabase.from('hazards').select('*').eq('status', 'open');
      if (siteFilter) hazQuery = hazQuery.eq('project_site', siteFilter);

      if (projectSites.length > 0) incQuery = incQuery.in('site', projectSites);

      if (projectSites.length > 0) incQuery = incQuery.in('site', projectSites);

      const { data: hazards } = await hazQuery;
      const hazardsList = hazards || [];

      let permQuery = supabase.from('permits').select('*').eq('status', 'Active');
      if (siteFilter) permQuery = permQuery.eq('site', siteFilter);
      const { data: permits } = await permQuery;
      const permitsList = permits || [];

      // 6. TBTs & Training
      let tbtQuery = supabase.from('toolbox_talks').select('*').gte('date', startDate);
      if (siteFilter) tbtQuery = tbtQuery.eq('site', siteFilter);

      if (projectSites.length > 0) incQuery = incQuery.in('site', projectSites);
      const { data: tbts } = await tbtQuery;
      const tbtList = tbts || [];
      const tbtAttendees = tbtList.reduce((sum, t) => sum + (t.attendee_count || 0), 0);

      const { data: trainings } = await supabase.from('certifications').select('*').gte('created_at', startDate);
      const trainingCount = (trainings || []).length;

      // 7. LTIFR Calculation
      const ltiCount = incidentsList.filter(i => i.incident_type === 'lti').length;
      const totalHours = currentSnapshot?.total_man_hours || 1;
      const ltifr = (ltiCount * 1000000) / totalHours;

      // 8. Compliance (simplified)
      const overall = 94;

      // 9. Needs Attention (filtered by activeAlerts)
      const attention = [];
      if (activeAlerts.includes('capa_overdue') && overdueCapa.length > 0) {
        attention.push({ label: 'CAPA Overdue', count: overdueCapa.length, link: '/capa' });
      }
      const openIncidents = incidentsList.filter(i => i.status !== 'closed').length;
      if (activeAlerts.includes('incidents_open') && openIncidents > 0) {
        attention.push({ label: 'Open Incidents', count: openIncidents, link: '/incidents' });
      }
      if (activeAlerts.includes('permits_active') && permitsList.length > 0) {
        attention.push({ label: 'Active Permits', count: permitsList.length, link: '/permits' });
      }
      if (activeAlerts.includes('hazards_open') && hazardsList.length > 0) {
        attention.push({ label: 'Open Hazards', count: hazardsList.length, link: '/hazards' });
      }
      const openInspections = inspections?.length || 0;
      if (activeAlerts.includes('inspections_open') && openInspections > 0) {
        attention.push({ label: 'Open Inspections', count: openInspections, link: '/inspections' });
      }
      setNeedsAttention(attention);

      // 10. Recent Activity (filtered by activeActivity)
      const { data: logs } = await supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(20);
      const filteredLogs = (logs || []).filter(log => {
        if (log.module === 'Incidents' && !activeActivity.includes('incidents')) return false;
        if (log.module === 'Inspections' && !activeActivity.includes('inspections')) return false;
        if (log.module === 'Hazards' && !activeActivity.includes('hazards')) return false;
        if (log.module === 'Permits' && !activeActivity.includes('permits')) return false;
        if (log.module === 'CAPA' && !activeActivity.includes('capa')) return false;
        return true;
      }).slice(0, 5);

      setRecentActivity(filteredLogs.map(log => ({
        text: `${log.action}: ${log.reference}`,
        time: new Date(log.created_at).toLocaleString()
      })));

      // 11. Man-Hours Trend
      setManHoursTrend([
        { month: 'Jun', totalHours: 4000, safeHours: 4000 },
        { month: 'Jul', totalHours: 5200, safeHours: 5200 },
        { month: 'Aug', totalHours: 4800, safeHours: 4780 },
        { month: 'Sep', totalHours: 6100, safeHours: 6100 },
        { month: 'Oct', totalHours: 5400, safeHours: 5400 },
        { month: 'Nov', totalHours: totalHours, safeHours: currentSnapshot?.safe_man_hours || totalHours },
      ]);

      setStats(prev => ({
        ...prev, incidents: incCount, inspections: inspCount,
        capaOutstanding: openCapa.length, ltifr: ltifr, ltifrTarget: ltifrTargetValue,
        daysWithoutLTI: daysWithout, overallCompliance: overall,
        tbtCount: tbtList.length, tbtAttendees: tbtAttendees, trainingCount: trainingCount,
      }));

    } catch (error: any) {
      console.error("Dashboard error: ", error.message);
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
          }} style={{ width: '200px' }}>
            <option value="All">All Projects</option>
            {projectsList.map(p => <option key={p.id} value={p.id}>{p.project_name}</option>)}
          </select>


          {/* Site Filter */}
          <select className="form-input" value={selectedSite} onChange={(e) => {
            setSelectedSite(e.target.value);
            localStorage.setItem('selectedSite', e.target.value);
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

      {/* QUICK ACTIONS */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '24px' }}>
        <button className="btn-primary" onClick={() => navigate('/incidents/new')}><Plus size={16} /> Log Incident</button>
        <button className="btn-primary" onClick={() => navigate('/inspections/new')}><Plus size={16} /> Start Inspection</button>
        <button className="btn-primary" onClick={() => navigate('/hazards/new')}><Plus size={16} /> Log Hazard</button>
        <button className="btn-primary" onClick={() => navigate('/permits/new')}><Plus size={16} /> Issue Permit</button>
      </div>

      {/* ROW 1: STAT CARDS */}
      <div className="dashboard-grid">
        <StatCard title="Total Man-Hours" value={stats.totalManHours.toLocaleString()} trend="flat" trendValue="0" />
        <StatCard title="Safe Man-Hours" value={stats.safeManHours.toLocaleString()} trend="flat" trendValue="0" />
        <StatCard title="Avg Daily Workforce" value={stats.workforce.toString()} trend="flat" trendValue="0" />
        <StatCard title="Incidents" value={stats.incidents.toString()} trend="flat" trendValue="0" variant="danger" />
        <StatCard title="Inspections" value={stats.inspections.toString()} trend="flat" trendValue="0" />
        <StatCard title="CAPA Outstanding" value={stats.capaOutstanding.toString()} trend="flat" trendValue="0" variant="success" />
      </div>

      {/* ROW 2: COMPACT KPI CARDS */}
      <div className="kpi-row">
        <div className="kpi-compact-card">
          <h4>LTIFR</h4>
          <div className="kpi-value" style={{ color: stats.ltifr <= stats.ltifrTarget ? 'var(--success)' : 'var(--danger)' }}>
            {stats.ltifr.toFixed(2)}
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
          <div className="kpi-value" style={{ color: 'var(--primary)' }}>{stats.overallCompliance}%</div>
          <p className="kpi-sub">PPE • Certs • Compliance</p>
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