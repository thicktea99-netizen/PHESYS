// src/lib/excelExport.ts
import * as XLSX from 'xlsx';
import type { ReportData } from './reportData';
import { formatPeriodLabel } from './reportData';

interface ExportParams {
  data: ReportData;
  summary: string;
  recommendations: string;
  preparedBy: string;
  approvedName: string;
  approvedRole: string;
  approvedDate: string;
  toggles: {
    summary: boolean;
    kpis: boolean;
    charts: boolean;
    closedLoop: boolean;
    evidence: boolean;
    recommendations: boolean;
    approvedBy: boolean;
  };
}

export async function exportInspectionReportToExcel(params: ExportParams): Promise<void> {
  const { data, summary, recommendations, preparedBy, approvedName, approvedRole, approvedDate, toggles } = params;

  const wb = XLSX.utils.book_new();

  // ============================================================
  // Sheet 1: Header + Executive Summary
  // ============================================================
  const headerRows: any[][] = [
    ['HSE Inspection Summary Report'],
    [],
    ['Company', data.companyName || ''],
    ['Project', 'All Projects'],
    ['Sites Covered', data.counts.uniqueSites],
    ['Reporting Period', formatPeriodLabel(data.period)],
    ['Previous Period', formatPeriodLabel(data.prevPeriod)],
    ['Prepared By', preparedBy || '—'],
    ['Generated', new Date().toLocaleString()],
  ];

  if (toggles.summary) {
    headerRows.push([], ['EXECUTIVE SUMMARY'], [summary]);
  }

  if (toggles.approvedBy) {
    headerRows.push(
      [],
      ['APPROVED BY'],
      ['Name', approvedName || '—'],
      ['Role', approvedRole || '—'],
      ['Date', approvedDate || '—'],
      ['Signature', '__________________________']
    );
  }

  const wsHeader = XLSX.utils.aoa_to_sheet(headerRows);
  wsHeader['!cols'] = [{ wch: 20 }, { wch: 50 }];
  XLSX.utils.book_append_sheet(wb, wsHeader, 'Header');

  // ============================================================
  // Sheet 2: KPIs
  // ============================================================
  if (toggles.kpis) {
    const kpiRows: any[][] = [
      ['Indicator', 'This Week', 'Previous Week', 'Status', 'Compliance'],
    ];
    data.kpis.forEach(k => {
      const statusText =
        k.status === 'up' ? '↑ Improved'
        : k.status === 'down' ? '↓ Declined'
        : '→ Stable';
      kpiRows.push([k.indicator, k.thisWeek, k.prevWeek, statusText, k.compliance]);
    });

    const wsKpi = XLSX.utils.aoa_to_sheet(kpiRows);
    wsKpi['!cols'] = [{ wch: 28 }, { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 15 }];
    XLSX.utils.book_append_sheet(wb, wsKpi, 'KPIs');
  }

  // ============================================================
  // Sheet 3: Closed Loop
  // ============================================================
  if (toggles.closedLoop) {
    const clRows: any[][] = [
      ['Inspection', 'Key Issue / Finding', 'Action Required', 'Owner', 'Status', 'Due Date', 'Remarks'],
    ];
    data.closedLoop.forEach(r => {
      clRows.push([
        `INS-${String(r.inspection_number).padStart(4, '0')}`,
        r.key_issue,
        r.action_required,
        r.owner,
        r.status,
        r.due_date,
        r.remarks,
      ]);
    });
    if (data.closedLoop.length === 0) {
      clRows.push(['—', 'No open items in this period', '—', '—', '—', '—', '—']);
    }
    const wsCL = XLSX.utils.aoa_to_sheet(clRows);
    wsCL['!cols'] = [
      { wch: 12 }, { wch: 40 }, { wch: 30 }, { wch: 18 }, { wch: 15 }, { wch: 12 }, { wch: 30 },
    ];
    XLSX.utils.book_append_sheet(wb, wsCL, 'Closed Loop');
  }

  // ============================================================
  // Sheet 4: Recommendations
  // ============================================================
  if (toggles.recommendations) {
    const recRows: any[][] = [
      ['RECOMMENDATIONS'],
      [],
      [recommendations || 'No recommendations provided.'],
    ];
    const wsRec = XLSX.utils.aoa_to_sheet(recRows);
    wsRec['!cols'] = [{ wch: 80 }];
    XLSX.utils.book_append_sheet(wb, wsRec, 'Recommendations');
  }

  // ============================================================
  // Sheet 5: Raw Data (KPIs detail + severity + monthly)
  // ============================================================
  const rawRows: any[][] = [
    ['RAW DATA'],
    [],
    ['Severity Distribution (This Week)'],
    ['Severity', 'Count'],
  ];
  data.severityDistribution.forEach(s => rawRows.push([s.name, s.value]));

  rawRows.push([], ['Inspections per Month (Last 6 Months)'], ['Month', 'Count']);
  data.inspectionsPerMonth.forEach(m => rawRows.push([m.month, m.count]));

  rawRows.push(
    [],
    ['Key Metrics'],
    ['Metric', 'Value'],
    ['Inspections This Week', data.counts.thisWeekInspections],
    ['Inspections Previous Week', data.counts.prevWeekInspections],
    ['Pass Rate This Week', `${data.counts.thisWeekPassRate.toFixed(1)}%`],
    ['Pass Rate Previous Week', `${data.counts.prevWeekPassRate.toFixed(1)}%`],
    ['Failed Items This Week', data.counts.thisWeekFailedItems],
    ['Failed Items Previous Week', data.counts.prevWeekFailedItems],
    ['Findings Logged This Week', data.counts.thisWeekFindings],
    ['Findings Logged Previous Week', data.counts.prevWeekFindings],
    ['Open Findings', data.counts.thisWeekOpenFindings],
    ['CAPAs Raised', data.counts.thisWeekCapas],
    ['Unique Sites', data.counts.uniqueSites]
  );

  const wsRaw = XLSX.utils.aoa_to_sheet(rawRows);
  wsRaw['!cols'] = [{ wch: 35 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, wsRaw, 'Raw Data');

  // ============================================================
  // Save
  // ============================================================
  const periodStr = data.period.from.replace(/-/g, '');
  const filename = `Inspection_Report_${periodStr}.xlsx`;
  XLSX.writeFile(wb, filename);
}