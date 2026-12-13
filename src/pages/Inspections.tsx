// src/pages/Inspections.tsx
import { useState, useEffect } from 'react';
import { Plus,FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import InspectionStats from '../components/inspections/InspectionStats';
import InspectionFilters from '../components/inspections/InspectionFilters';
import InspectionTable from '../components/inspections/InspectionTable';
import InspectionCharts, {
  type TimeRange,
  severityColor,
  statusColor,
} from '../components/inspections/InspectionCharts';
import Pagination from '../components/Pagination';
import { useDebounce } from '../lib/useDebounce';
import '../styles/Incidents.css';
import '../styles/Charts.css';

export interface InspectionRow {
  id: string;
  inspection_number: number;
  inspection_type: string;
  site: string;
  area: string;
  date: string;
  status: string;
  passRate: number;        // 0–100, -1 if no responses
  capaCount: number;
}

interface RawInspection {
  id: string;
  inspection_number: number;
  inspection_type: string;
  site: string;
  area: string | null;
  date: string;
  status: string | null;
  inspection_level_capa_id: string | null;
}

interface RawResponse {
  inspection_id: string;
  question_type: string;
  answer: string | null;
  capa_id: string | null;
}

interface RawFinding {
  inspection_id: string;
  severity: string;
  requires_capa: boolean | null;
  capa_id: string | null;
}

const getRangeStart = (range: TimeRange): Date | null => {
  const now = new Date();
  switch (range) {
    case '30d': return new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30);
    case '90d': return new Date(now.getFullYear(), now.getMonth(), now.getDate() - 90);
    case '6m': return new Date(now.getFullYear(), now.getMonth() - 6, now.getDate());
    case '12m': return new Date(now.getFullYear(), now.getMonth() - 12, now.getDate());
    case 'all': return null;
  }
};

const monthKey = (dateStr: string) => {
  const d = new Date(dateStr);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const monthLabel = (dateStr: string) => {
  const d = new Date(dateStr);
  return d.toLocaleString('default', { month: 'short', year: '2-digit' });
};

const isFavorable = (questionType: string, answer: string | null): boolean => {
  if (!answer) return false;
  if (questionType === 'yes_no') return answer === 'Yes';
  if (questionType === 'pass_fail') return answer === 'Pass';
  if (questionType === 'rating') return Number(answer) >= 3;
  return false;
};

export default function Inspections() {
  const [inspections, setInspections] = useState<InspectionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 20;

  // Lookups
  const [sitesList, setSitesList] = useState<{ id: string, name: string, project_id: string }[]>([]);
  const [filteredSites, setFilteredSites] = useState<{ id: string, name: string, project_id: string }[]>([]);
  const [projectsList, setProjectsList] = useState<{ id: string, project_name: string }[]>([]);

  // Filters
  const [statusFilter, setStatusFilter] = useState('All');
  const [siteFilter, setSiteFilter] = useState('All');
  const [projectFilter, setProjectFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [hasFailuresFilter, setHasFailuresFilter] = useState<'All' | 'Has Failures' | 'Clean'>('All');
  const debouncedSearch = useDebounce(searchQuery, 300);

  // Time range for charts
  const [timeRange, setTimeRange] = useState<TimeRange>('6m');

  // Stats
  const [stats, setStats] = useState({
    total: 0,
    open: 0,
    closed: 0,
    passRate: 0,
    failedItems: 0,
    openFindings: 0,
    totalFindings: 0,
  });

  // Chart data
  const [statusDistribution, setStatusDistribution] = useState<{ name: string; value: number; color: string }[]>([]);
  const [severityDistribution, setSeverityDistribution] = useState<{ name: string; value: number; color: string }[]>([]);
  const [inspectionsPerMonth, setInspectionsPerMonth] = useState<{ month: string; count: number }[]>([]);
  const [passRateTrend, setPassRateTrend] = useState<{ month: string; passRate: number }[]>([]);

  useEffect(() => {
    fetchSites();
    fetchProjects();
  }, []);

  useEffect(() => {
    if (projectFilter === 'All') {
      setFilteredSites(sitesList);
    } else {
      setFilteredSites(sitesList.filter(s => s.project_id === projectFilter));
    }
  }, [projectFilter, sitesList]);

  useEffect(() => {
    fetchInspectionsPage();
  }, [page]);

  useEffect(() => {
    fetchAggregates();
  }, [timeRange]);

  // ============================================================
  // Paginated fetch for the table (20 rows)
  // ============================================================
  const fetchInspectionsPage = async () => {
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

      const rows = (data || []) as RawInspection[];
      const ids = rows.map(r => r.id);

      // Fetch responses + findings + CAPA counts for those 20 inspections
      let responseMap: Record<string, RawResponse[]> = {};
      let findingMap: Record<string, RawFinding[]> = {};

      if (ids.length > 0) {
        const [{ data: respData }, { data: findData }] = await Promise.all([
          supabase.from('inspection_checklist_responses').select('inspection_id, question_type, answer, capa_id').in('inspection_id', ids),
          supabase.from('inspection_findings').select('inspection_id, severity, requires_capa, capa_id').in('inspection_id', ids),
        ]);

        (respData || []).forEach((r: any) => {
          if (!responseMap[r.inspection_id]) responseMap[r.inspection_id] = [];
          responseMap[r.inspection_id].push(r);
        });
        (findData || []).forEach((f: any) => {
          if (!findingMap[f.inspection_id]) findingMap[f.inspection_id] = [];
          findingMap[f.inspection_id].push(f);
        });
      }

      const enriched: InspectionRow[] = rows.map(row => {
        const responses = responseMap[row.id] || [];
        const findings = findingMap[row.id] || [];

        // Pass rate (only yes_no / pass_fail / rating with answers)
        const gradeable = responses.filter(r => ['yes_no', 'pass_fail', 'rating'].includes(r.question_type) && r.answer);
        const favorable = gradeable.filter(r => isFavorable(r.question_type, r.answer));
        const passRate = gradeable.length > 0 ? (favorable.length / gradeable.length) * 100 : -1;

        // CAPA count: per-question + per-finding + inspection-level
        const capaCount =
          responses.filter(r => r.capa_id).length +
          findings.filter(f => f.capa_id).length +
          (row.inspection_level_capa_id ? 1 : 0);

        return {
          id: row.id,
          inspection_number: row.inspection_number,
          inspection_type: row.inspection_type,
          site: row.site,
          area: row.area || '',
          date: row.date,
          status: row.status || 'open',
          passRate,
          capaCount,
        };
      });

      setInspections(enriched);
      setTotalCount(count || 0);
    } catch (error: any) {
      alert('Error fetching inspections: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // ============================================================
  // Aggregated fetch for stats + charts (all inspections in time range)
  // ============================================================
  const fetchAggregates = async () => {
    try {
      const rangeStart = getRangeStart(timeRange);

      // Base inspection query
      let inspQuery = supabase.from('inspections').select('id, inspection_number, inspection_type, site, date, status, inspection_level_capa_id');
      if (rangeStart) inspQuery = inspQuery.gte('date', rangeStart.toISOString().split('T')[0]);
      const { data: inspData, error: inspError } = await inspQuery;
      if (inspError) throw inspError;

      const inspections = (inspData || []) as RawInspection[];
      const ids = inspections.map(i => i.id);

      // Fetch responses + findings for those inspections
      let responses: RawResponse[] = [];
      let findings: RawFinding[] = [];

      if (ids.length > 0) {
        // Chunk ids into batches of 500 to avoid URL length limits on .in()
        for (let i = 0; i < ids.length; i += 500) {
          const chunk = ids.slice(i, i + 500);
          const [{ data: rData }, { data: fData }] = await Promise.all([
            supabase.from('inspection_checklist_responses').select('inspection_id, question_type, answer, capa_id').in('inspection_id', chunk),
            supabase.from('inspection_findings').select('inspection_id, severity, requires_capa, capa_id').in('inspection_id', chunk),
          ]);
          if (rData) responses.push(...(rData as any[]));
          if (fData) findings.push(...(fData as any[]));
        }
      }

      // ---- Stats ----
      const total = inspections.length;
      const open = inspections.filter(i => (i.status || 'open') !== 'closed').length;
      const closed = inspections.filter(i => i.status === 'closed').length;

      const gradeableResponses = responses.filter(r => ['yes_no', 'pass_fail', 'rating'].includes(r.question_type) && r.answer);
      const favorableResponses = gradeableResponses.filter(r => isFavorable(r.question_type, r.answer));
      const passRate = gradeableResponses.length > 0 ? (favorableResponses.length / gradeableResponses.length) * 100 : 0;

      const failedItems = responses.filter(r => {
        if (r.question_type === 'yes_no') return r.answer === 'No';
        if (r.question_type === 'pass_fail') return r.answer === 'Fail';
        if (r.question_type === 'rating' && r.answer) return Number(r.answer) < 3;
        return false;
      }).length;

      const openFindings = findings.filter(f => f.requires_capa && !f.capa_id).length;
      const totalFindings = findings.length;

      setStats({ total, open, closed, passRate, failedItems, openFindings, totalFindings });

      // ---- Status doughnut (all time, not filtered by range) ----
      // For accuracy we need a separate all-time count. Since we're scoped by timeRange,
      // we need to fetch all-time status counts if timeRange !== 'all'
      let statusDistData: { name: string; value: number; color: string }[];
      if (timeRange === 'all') {
        statusDistData = [
          { name: 'Open', value: open, color: statusColor('Open') },
          { name: 'Closed', value: closed, color: statusColor('Closed') },
        ];
      } else {
        const { data: allStatusData } = await supabase.from('inspections').select('status');
        const allInsp = (allStatusData || []) as any[];
        const allOpen = allInsp.filter(i => (i.status || 'open') !== 'closed').length;
        const allClosed = allInsp.filter(i => i.status === 'closed').length;
        statusDistData = [
          { name: 'Open', value: allOpen, color: statusColor('Open') },
          { name: 'Closed', value: allClosed, color: statusColor('Closed') },
        ];
      }
      setStatusDistribution(statusDistData);

      // ---- Severity doughnut (all time) ----
      const { data: allFindingsData } = await supabase.from('inspection_findings').select('severity');
      const allFindings = (allFindingsData || []) as any[];
      const sevCounts: Record<string, number> = { Low: 0, Medium: 0, High: 0, Critical: 0, Catastrophic: 0 };
      allFindings.forEach(f => {
        if (sevCounts[f.severity] !== undefined) sevCounts[f.severity]++;
      });
      setSeverityDistribution(
        Object.entries(sevCounts).map(([name, value]) => ({ name, value, color: severityColor(name) }))
      );

      // ---- Inspections per month ----
      const monthCounts: Record<string, { count: number; label: string }> = {};
      inspections.forEach(i => {
        const key = monthKey(i.date);
        if (!monthCounts[key]) monthCounts[key] = { count: 0, label: monthLabel(i.date) };
        monthCounts[key].count++;
      });
      const perMonth = Object.keys(monthCounts)
        .sort()
        .map(k => ({ month: monthCounts[k].label, count: monthCounts[k].count }));
      setInspectionsPerMonth(perMonth);

      // ---- Pass rate trend by month ----
      // Group responses by inspection date's month
      const inspDateMap: Record<string, string> = {};
      inspections.forEach(i => { inspDateMap[i.id] = i.date; });

      const monthFavorable: Record<string, number> = {};
      const monthTotal: Record<string, number> = {};
      const monthLabels: Record<string, string> = {};

      gradeableResponses.forEach(r => {
        const inspDate = inspDateMap[r.inspection_id];
        if (!inspDate) return;
        const key = monthKey(inspDate);
        if (!monthLabels[key]) monthLabels[key] = monthLabel(inspDate);
        monthTotal[key] = (monthTotal[key] || 0) + 1;
        if (isFavorable(r.question_type, r.answer)) {
          monthFavorable[key] = (monthFavorable[key] || 0) + 1;
        }
      });

      const passRateData = Object.keys(monthTotal)
        .sort()
        .map(k => ({
          month: monthLabels[k],
          passRate: (monthFavorable[k] || 0) / monthTotal[k] * 100,
        }));
      setPassRateTrend(passRateData);

    } catch (error: any) {
      console.error('Error fetching aggregates:', error);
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
    setInspections(inspections.map(i => i.id === id ? { ...i, status: newStatus } : i));
    await supabase.from('inspections').update({ status: newStatus }).eq('id', id);
    fetchAggregates(); // refresh stats/charts
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this inspection? This will also delete all responses and findings.')) return;

    const originalInspections = [...inspections];
    setInspections(inspections.filter(i => i.id !== id));

    try {
      const { error } = await supabase.from('inspections').delete().eq('id', id);
      if (error) throw error;
      fetchAggregates();
    } catch (error: any) {
      setInspections(originalInspections);
      alert('Failed to delete: ' + error.message);
    }
  };

  // Client-side filtering (only current page)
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

    const matchesFailures =
      hasFailuresFilter === 'All' ||
      (hasFailuresFilter === 'Has Failures' && insp.passRate >= 0 && insp.passRate < 100) ||
      (hasFailuresFilter === 'Clean' && insp.passRate === 100);

    return matchesStatus && matchesSite && matchesProject && matchesSearch && matchesFailures;
  });

  return (
    <div>

      <div className="page-header">
        <div>
          <h1>Inspections</h1>
          <p className="page-subtitle">Track all site inspections, checklist compliance, and trends.</p>
        </div>
        <div className="page-header-actions">
          <Link to="/inspections/report" className="btn-secondary">
            <FileText size={18} /> Generate Report
          </Link>
          <Link to="/inspections/new" className="btn-primary">
            <Plus size={18} /> Log Inspection
          </Link>
        </div>
      </div>
            


      <InspectionStats
        total={stats.total}
        open={stats.open}
        closed={stats.closed}
        passRate={stats.passRate}
        failedItems={stats.failedItems}
        openFindings={stats.openFindings}
        totalFindings={stats.totalFindings}
      />

      <InspectionCharts
        timeRange={timeRange}
        onTimeRangeChange={setTimeRange}
        statusDistribution={statusDistribution}
        severityDistribution={severityDistribution}
        inspectionsPerMonth={inspectionsPerMonth}
        passRateTrend={passRateTrend}
      />

      <InspectionFilters
        statusFilter={statusFilter}
        onStatusChange={(v) => { setStatusFilter(v); setPage(1); }}
        siteFilter={siteFilter}
        onSiteChange={(v) => { setSiteFilter(v); setPage(1); }}
        projectFilter={projectFilter}
        onProjectChange={(v) => { setProjectFilter(v); setSiteFilter('All'); setPage(1); }}
        sitesList={filteredSites}
        projectsList={projectsList}
        searchQuery={searchQuery}
        onSearchChange={(v) => { setSearchQuery(v); setPage(1); }}
        hasFailuresFilter={hasFailuresFilter}
        onHasFailuresChange={(v) => { setHasFailuresFilter(v); setPage(1); }}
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