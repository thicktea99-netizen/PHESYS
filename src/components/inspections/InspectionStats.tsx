// src/components/inspections/InspectionStats.tsx
import { ClipboardList, FolderOpen, CheckCircle2, TrendingUp, AlertTriangle, FileWarning } from 'lucide-react';

interface InspectionStatsProps {
  total: number;
  open: number;
  closed: number;
  passRate: number;          // 0–100
  failedItems: number;
  openFindings: number;
  totalFindings: number;     // for subtitle
}

export default function InspectionStats({
  total,
  open,
  closed,
  passRate,
  failedItems,
  openFindings,
  totalFindings,
}: InspectionStatsProps) {
  return (
    <div className="mini-stats-grid inspection-stats-grid">
      <div className="mini-stat-card">
        <div className="mini-stat-icon stat-icon-blue">
          <ClipboardList size={20} />
        </div>
        <div className="mini-stat-content">
          <span className="mini-stat-value">{total}</span>
          <span className="mini-stat-label">Total Inspections</span>
        </div>
      </div>

      <div className="mini-stat-card">
        <div className="mini-stat-icon stat-icon-amber">
          <FolderOpen size={20} />
        </div>
        <div className="mini-stat-content">
          <span className="mini-stat-value">{open}</span>
          <span className="mini-stat-label">Open</span>
        </div>
      </div>

      <div className="mini-stat-card">
        <div className="mini-stat-icon stat-icon-green">
          <CheckCircle2 size={20} />
        </div>
        <div className="mini-stat-content">
          <span className="mini-stat-value">{closed}</span>
          <span className="mini-stat-label">Closed</span>
        </div>
      </div>

      <div className="mini-stat-card">
        <div className="mini-stat-icon stat-icon-green">
          <TrendingUp size={20} />
        </div>
        <div className="mini-stat-content">
          <span className="mini-stat-value">{passRate.toFixed(1)}%</span>
          <span className="mini-stat-label">Pass Rate</span>
        </div>
      </div>

      <div className="mini-stat-card">
        <div className="mini-stat-icon stat-icon-red">
          <AlertTriangle size={20} />
        </div>
        <div className="mini-stat-content">
          <span className="mini-stat-value">{failedItems}</span>
          <span className="mini-stat-label">Failed Items</span>
        </div>
      </div>

      <div className="mini-stat-card">
        <div className="mini-stat-icon stat-icon-orange">
          <FileWarning size={20} />
        </div>
        <div className="mini-stat-content">
          <span className="mini-stat-value">{openFindings}</span>
          <span className="mini-stat-label">Open Findings</span>
          <span className="mini-stat-subtitle">{totalFindings} total</span>
        </div>
      </div>
    </div>
  );
}