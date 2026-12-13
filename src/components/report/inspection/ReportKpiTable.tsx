// src/components/report/inspection/ReportKpiTable.tsx
import { ArrowUp, ArrowDown, Minus } from 'lucide-react';
import type { KpiRow } from '../../../lib/reportData';

interface ReportKpiTableProps {
  kpis: KpiRow[];
}

function statusIcon(status: 'up' | 'down' | 'flat') {
  if (status === 'up') return <ArrowUp size={14} />;
  if (status === 'down') return <ArrowDown size={14} />;
  return <Minus size={14} />;
}

function statusClass(row: KpiRow): string {
  if (row.status === 'flat') return 'trend-flat';
  const isUp = row.status === 'up';
  const isGood = row.betterWhen === 'higher' ? isUp : !isUp;
  return isGood ? 'trend-good' : 'trend-bad';
}

export default function ReportKpiTable({ kpis }: ReportKpiTableProps) {
  return (
    <div className="report-section">
      <h2 className="report-section-title">Key Performance Indicators</h2>
      <table className="report-table">
        <thead>
          <tr>
            <th>Indicator</th>
            <th className="report-table-num">This Week</th>
            <th className="report-table-num">Previous Week</th>
            <th className="report-table-num">Status</th>
            <th className="report-table-num">Compliance</th>
          </tr>
        </thead>
        <tbody>
          {kpis.map((row, i) => (
            <tr key={i}>
              <td>{row.indicator}</td>
              <td className="report-table-num">{row.thisWeek}</td>
              <td className="report-table-num">{row.prevWeek}</td>
              <td className={`report-table-num ${statusClass(row)}`}>
                <span className="report-trend-icon">{statusIcon(row.status)}</span>
              </td>
              <td className="report-table-num">{row.compliance}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}