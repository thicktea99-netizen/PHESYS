// src/lib/reportData.ts
import { supabase } from './supabase';

// ============================================================
// Types
// ============================================================
export interface ReportPeriod {
  from: string;   // YYYY-MM-DD
  to: string;     // YYYY-MM-DD
}

export interface KpiRow {
  indicator: string;
  thisWeek: number | string;
  prevWeek: number | string;
  status: 'up' | 'down' | 'flat';
  compliance: string;   // e.g. "87%" or "—"
  betterWhen: 'higher' | 'lower';   // used for coloring
}

export interface ClosedLoopRow {
  inspection_id: string;
  inspection_number: number;
  finding_id: string;
  key_issue: string;
  action_required: string;
  owner: string;
  status: string;
  due_date: string;
  remarks: string;
}

export interface EvidencePhoto {
  id: string;
  url: string;
  caption: string;
  source: 'response' | 'finding';
  inspection_number: number;
}

export interface ReportData {
  period: ReportPeriod;
  prevPeriod: ReportPeriod;

  // Header data
  companyName: string;
  companyOfficer: string;
  companyOfficerRole: string;

  // KPIs
  kpis: KpiRow[];

  // Charts
  severityDistribution: { name: string; value: number; color: string }[];
  inspectionsPerMonth: { month: string; count: number }[];

  // Closed loop
  closedLoop: ClosedLoopRow[];

  // Evidence
  photos: EvidencePhoto[];

  // Counts used in narrative + recommendations
  counts: {
    thisWeekInspections: number;
    prevWeekInspections: number;
    thisWeekPassRate: number;
    prevWeekPassRate: number;
    thisWeekFailedItems: number;
    prevWeekFailedItems: number;
    thisWeekFindings: number;
    prevWeekFindings: number;
    thisWeekOpenFindings: number;
    thisWeekCapas: number;
    uniqueSites: number;
  };
}

// ============================================================
// Period helpers
// ============================================================
export function getRollingPeriods(): { thisWeek: ReportPeriod; prevWeek: ReportPeriod } {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const fmt = (d: Date) => d.toISOString().split('T')[0];

  const sixDaysAgo = new Date(today);
  sixDaysAgo.setDate(today.getDate() - 6);

  const thirteenDaysAgo = new Date(today);
  thirteenDaysAgo.setDate(today.getDate() - 13);

  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(today.getDate() - 7);

  return {
    thisWeek: { from: fmt(sixDaysAgo), to: fmt(today) },
    prevWeek: { from: fmt(thirteenDaysAgo), to: fmt(sevenDaysAgo) },
  };
}

export function formatPeriodLabel(p: ReportPeriod): string {
  const from = new Date(p.from);
  const to = new Date(p.to);
  const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' };
  return `${from.toLocaleDateString('en-US', opts)} – ${to.toLocaleDateString('en-US', opts)}`;
}

// ============================================================
// Favorability
// ============================================================
function isFavorable(questionType: string, answer: string | null): boolean {
  if (!answer) return false;
  if (questionType === 'yes_no') return answer === 'Yes';
  if (questionType === 'pass_fail') return answer === 'Pass';
  if (questionType === 'rating') return Number(answer) >= 3;
  return false;
}

function isFail(questionType: string, answer: string | null): boolean {
  if (!answer) return false;
  if (questionType === 'yes_no') return answer === 'No';
  if (questionType === 'pass_fail') return answer === 'Fail';
  if (questionType === 'rating') return Number(answer) < 3;
  return false;
}

// ============================================================
// Main fetch
// ============================================================
export async function fetchReportData(): Promise<ReportData> {
  const { thisWeek, prevWeek } = getRollingPeriods();

  // ---------- Company profile ----------
  const { data: profile } = await supabase
    .from('company_profile')
    .select('company_name, officer_name, officer_role')
    .limit(1)
    .maybeSingle();

  // ---------- Inspections: this week + prev week ----------
  const { data: twInsp } = await supabase
    .from('inspections')
    .select('id, inspection_number, inspection_type, site, date, status, inspection_level_capa_id')
    .gte('date', thisWeek.from)
    .lte('date', thisWeek.to);

  const { data: pwInsp } = await supabase
    .from('inspections')
    .select('id, inspection_number, inspection_type, site, date, status, inspection_level_capa_id')
    .gte('date', prevWeek.from)
    .lte('date', prevWeek.to);

  const twIds = (twInsp || []).map(i => i.id);
  const pwIds = (pwInsp || []).map(i => i.id);

  // ---------- Responses + findings for both periods ----------
  const twResponses = twIds.length > 0
    ? (await supabase.from('inspection_checklist_responses').select('inspection_id, question_type, answer, capa_id').in('inspection_id', twIds)).data || []
    : [];
  const twFindings = twIds.length > 0
    ? (await supabase.from('inspection_findings').select('id, inspection_id, severity, description, immediate_action, requires_capa, capa_id').in('inspection_id', twIds)).data || []
    : [];
  const pwResponses = pwIds.length > 0
    ? (await supabase.from('inspection_checklist_responses').select('inspection_id, question_type, answer, capa_id').in('inspection_id', pwIds)).data || []
    : [];
  const pwFindings = pwIds.length > 0
    ? (await supabase.from('inspection_findings').select('id, inspection_id, severity, description, requires_capa, capa_id').in('inspection_id', pwIds)).data || []
    : [];

  // ---------- CAPAs linked to this week (for count + closed loop) ----------
  const capaIds = new Set<string>();
  twResponses.forEach((r: any) => { if (r.capa_id) capaIds.add(r.capa_id); });
  twFindings.forEach((f: any) => { if (f.capa_id) capaIds.add(f.capa_id); });
  (twInsp || []).forEach((i: any) => { if (i.inspection_level_capa_id) capaIds.add(i.inspection_level_capa_id); });

  const { data: twCapas } = capaIds.size > 0
    ? await supabase.from('capa_actions').select('id, capa_number, status, owner, due_date, required_action, action_title, description').in('id', Array.from(capaIds))
    : { data: [] };

  const capaMap: Record<string, any> = {};
  (twCapas || []).forEach((c: any) => { capaMap[c.id] = c; });

  // ---------- Derived counts ----------
  const twGradeable = twResponses.filter(r => ['yes_no', 'pass_fail', 'rating'].includes(r.question_type) && r.answer);
  const twFavorable = twGradeable.filter(r => isFavorable(r.question_type, r.answer));
  const twPassRate = twGradeable.length > 0 ? (twFavorable.length / twGradeable.length) * 100 : 0;

  const pwGradeable = pwResponses.filter(r => ['yes_no', 'pass_fail', 'rating'].includes(r.question_type) && r.answer);
  const pwFavorable = pwGradeable.filter(r => isFavorable(r.question_type, r.answer));
  const pwPassRate = pwGradeable.length > 0 ? (pwFavorable.length / pwGradeable.length) * 100 : 0;

  const twFailed = twResponses.filter(r => isFail(r.question_type, r.answer)).length;
  const pwFailed = pwResponses.filter(r => isFail(r.question_type, r.answer)).length;

  const openFindingsList = twFindings.filter((f: any) => {
    if (!f.capa_id) return f.requires_capa;   // flagged, no CAPA raised
    const capa = capaMap[f.capa_id];
    return capa && capa.status !== 'closed';  // CAPA exists but not closed
  });

  const uniqueSites = new Set((twInsp || []).map(i => i.site)).size;

  // ---------- KPI table ----------
  const trend = (curr: number, prev: number, _better: 'higher' | 'lower'): 'up' | 'down' | 'flat' => {
    if (curr === prev) return 'flat';
    const isUp = curr > prev;
    // For 'higher' better: up = good; for 'lower' better: down = good.
    // But the arrow indicates direction of change, not good/bad.
    return isUp ? 'up' : 'down';
  };

  const kpis: KpiRow[] = [
    {
      indicator: 'Inspections Conducted',
      thisWeek: twInsp?.length || 0,
      prevWeek: pwInsp?.length || 0,
      status: trend(twInsp?.length || 0, pwInsp?.length || 0, 'higher'),
      compliance: '—',
      betterWhen: 'higher',
    },
    {
      indicator: 'Checklist Pass Rate',
      thisWeek: `${twPassRate.toFixed(1)}%`,
      prevWeek: `${pwPassRate.toFixed(1)}%`,
      status: trend(twPassRate, pwPassRate, 'higher'),
      compliance: `${twPassRate.toFixed(1)}%`,
      betterWhen: 'higher',
    },
    {
      indicator: 'Failed Items',
      thisWeek: twFailed,
      prevWeek: pwFailed,
      status: trend(twFailed, pwFailed, 'lower'),
      compliance: '—',
      betterWhen: 'lower',
    },
    {
      indicator: 'Findings Logged',
      thisWeek: twFindings.length,
      prevWeek: pwFindings.length,
      status: trend(twFindings.length, pwFindings.length, 'lower'),
      compliance: '—',
      betterWhen: 'lower',
    },
    {
      indicator: 'Open Findings',
      thisWeek: openFindingsList.length,
      prevWeek: pwFindings.filter((f: any) => !f.capa_id && f.requires_capa).length,
      status: trend(openFindingsList.length, pwFindings.filter((f: any) => !f.capa_id && f.requires_capa).length, 'lower'),
      compliance: '—',
      betterWhen: 'lower',
    },
    {
      indicator: 'CAPAs Raised',
      thisWeek: capaIds.size,
      prevWeek: 0, // optional: compute for prev week
      status: capaIds.size > 0 ? 'up' : 'flat',
      compliance: '—',
      betterWhen: 'lower',
    },
  ];

  // ---------- Severity distribution (this week's findings) ----------
  const sevCounts: Record<string, number> = { Low: 0, Medium: 0, High: 0, Critical: 0, Catastrophic: 0 };
  twFindings.forEach((f: any) => {
    if (sevCounts[f.severity] !== undefined) sevCounts[f.severity]++;
  });
  const SEV_COLORS: Record<string, string> = {
    Low: '#93c5fd',
    Medium: '#fcd34d',
    High: '#fb923c',
    Critical: '#ef4444',
    Catastrophic: '#7f1d1d',
  };
  const severityDistribution = Object.entries(sevCounts).map(([name, value]) => ({
    name, value, color: SEV_COLORS[name],
  }));

  // ---------- Inspections per month (last 6 months) ----------
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
  const { data: recentInsp } = await supabase
    .from('inspections')
    .select('date')
    .gte('date', sixMonthsAgo.toISOString().split('T')[0]);

  const monthCounts: Record<string, { count: number; label: string }> = {};
  (recentInsp || []).forEach((i: any) => {
    const d = new Date(i.date);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (!monthCounts[key]) {
      monthCounts[key] = {
        count: 0,
        label: d.toLocaleString('default', { month: 'short', year: '2-digit' }),
      };
    }
    monthCounts[key].count++;
  });
  const inspectionsPerMonth = Object.keys(monthCounts)
    .sort()
    .map(k => ({ month: monthCounts[k].label, count: monthCounts[k].count }));

  // ---------- Closed loop rows ----------
  const closedLoop: ClosedLoopRow[] = openFindingsList.map((f: any) => {
    const insp = (twInsp || []).find((i: any) => i.id === f.inspection_id);
    const capa = f.capa_id ? capaMap[f.capa_id] : null;
    return {
      inspection_id: f.inspection_id,
      inspection_number: insp?.inspection_number || 0,
      finding_id: f.id,
      key_issue: f.description || '—',
      action_required: capa?.required_action || f.immediate_action || '—',
      owner: capa?.owner || '—',
      status: capa?.status || (f.capa_id ? 'open' : 'No CAPA raised'),
      due_date: capa?.due_date || '—',
      remarks: capa?.action_title || '—',
    };
  });

  
  // We don't select `id` on responses above, so re-fetch photo URLs by inspection_id
  const photos: EvidencePhoto[] = [];

  // Response photos: query by inspection_id relationship
  if (twIds.length > 0) {
    const { data: respPhotos } = await supabase
      .from('inspection_response_photos')
      .select('id, photo_url, caption, response_id, inspection_checklist_responses!inner(inspection_id)')
      .in('inspection_checklist_responses.inspection_id', twIds);

    (respPhotos || []).forEach((p: any) => {
      const inspId = p.inspection_checklist_responses?.inspection_id;
      const insp = (twInsp || []).find((i: any) => i.id === inspId);
      photos.push({
        id: p.id,
        url: p.photo_url,
        caption: p.caption || '',
        source: 'response',
        inspection_number: insp?.inspection_number || 0,
      });
    });

    const { data: findPhotos } = await supabase
      .from('inspection_finding_photos')
      .select('id, photo_url, caption, finding_id, inspection_findings!inner(inspection_id)')
      .in('inspection_findings.inspection_id', twIds);

    (findPhotos || []).forEach((p: any) => {
      const inspId = p.inspection_findings?.inspection_id;
      const insp = (twInsp || []).find((i: any) => i.id === inspId);
      photos.push({
        id: p.id,
        url: p.photo_url,
        caption: p.caption || '',
        source: 'finding',
        inspection_number: insp?.inspection_number || 0,
      });
    });
  }

  return {
    period: thisWeek,
    prevPeriod: prevWeek,
    companyName: profile?.company_name || 'Company Name',
    companyOfficer: profile?.officer_name || '',
    companyOfficerRole: profile?.officer_role || '',
    kpis,
    severityDistribution,
    inspectionsPerMonth,
    closedLoop,
    photos,
    counts: {
      thisWeekInspections: twInsp?.length || 0,
      prevWeekInspections: pwInsp?.length || 0,
      thisWeekPassRate: twPassRate,
      prevWeekPassRate: pwPassRate,
      thisWeekFailedItems: twFailed,
      prevWeekFailedItems: pwFailed,
      thisWeekFindings: twFindings.length,
      prevWeekFindings: pwFindings.length,
      thisWeekOpenFindings: openFindingsList.length,
      thisWeekCapas: capaIds.size,
      uniqueSites,
    },
  };
}

// ============================================================
// Narrative generators
// ============================================================
export function generateExecutiveSummary(data: ReportData): string {
  const c = data.counts;
  const trendPhrase =
    c.thisWeekPassRate > c.prevWeekPassRate ? 'up' :
    c.thisWeekPassRate < c.prevWeekPassRate ? 'down' : 'stable';

  const lines: string[] = [];
  lines.push(
    `During the reporting period (${formatPeriodLabel(data.period)}), ${c.thisWeekInspections} inspections were conducted across ${c.uniqueSites} site(s), achieving a checklist pass rate of ${c.thisWeekPassRate.toFixed(1)}% (${trendPhrase} from ${c.prevWeekPassRate.toFixed(1)}% in the previous week).`
  );
  lines.push(
    `${c.thisWeekFailedItems} checklist items failed, and ${c.thisWeekFindings} new findings were logged. ${c.thisWeekOpenFindings} finding(s) remain open and require follow-up action. ${c.thisWeekCapas} CAPA(s) were raised during this period.`
  );
  if (c.thisWeekPassRate < 80) {
    lines.push('');
    lines.push(`Note: The pass rate is below the 80% threshold, indicating areas requiring management attention.`);
  }
  if (c.thisWeekOpenFindings > 0) {
    lines.push('');
    lines.push(`Attention is drawn to the ${c.thisWeekOpenFindings} open finding(s) listed in the closed-loop section below.`);
  }
  return lines.join('\n');
}

export function generateRecommendations(data: ReportData): string {
  const c = data.counts;
  const recs: string[] = [];

  if (c.thisWeekPassRate < 80) {
    recs.push('Consider increasing inspection frequency or providing refresher training on sites with lower compliance.');
  }
  if (c.thisWeekOpenFindings > 0) {
    recs.push('Ensure all open findings are assigned owners and closed within agreed timeframes.');
  }
  if (c.thisWeekFindings > c.prevWeekFindings) {
    recs.push('Investigate the increase in findings compared to the previous week to identify underlying causes.');
  }
  if (c.thisWeekPassRate >= 80 && c.thisWeekOpenFindings === 0) {
    recs.push('Maintain current inspection frequency and HSE performance levels.');
  }
  if (recs.length === 0) {
    recs.push('Continue monitoring inspection performance and address findings as they arise.');
  }

  return recs.map((r, i) => `${i + 1}. ${r}`).join('\n');
}