// src/components/contractors/ContractorStats.tsx
import { Building2, CheckCircle2, Clock, AlertTriangle, ShieldAlert, ShieldX } from 'lucide-react';

interface ContractorStatsProps {
  total: number;
  approved: number;
  pending: number;
  auditsOverdue: number;
  insuranceExpiring: number;
  insuranceExpired: number;
}

export default function ContractorStats({
  total,
  approved,
  pending,
  auditsOverdue,
  insuranceExpiring,
  insuranceExpired,
}: ContractorStatsProps) {
  return (
    <div className="mini-stats-grid">
      <div className="mini-stat-card">
        <div className="mini-stat-icon stat-icon-blue">
          <Building2 size={20} />
        </div>
        <div className="mini-stat-content">
          <span className="mini-stat-value">{total}</span>
          <span className="mini-stat-label">Total Contractors</span>
        </div>
      </div>

      <div className="mini-stat-card">
        <div className="mini-stat-icon stat-icon-green">
          <CheckCircle2 size={20} />
        </div>
        <div className="mini-stat-content">
          <span className="mini-stat-value">{approved}</span>
          <span className="mini-stat-label">Approved</span>
        </div>
      </div>

      <div className="mini-stat-card">
        <div className="mini-stat-icon stat-icon-amber">
          <Clock size={20} />
        </div>
        <div className="mini-stat-content">
          <span className="mini-stat-value">{pending}</span>
          <span className="mini-stat-label">Pending</span>
        </div>
      </div>

      <div className="mini-stat-card">
        <div className="mini-stat-icon stat-icon-orange">
          <AlertTriangle size={20} />
        </div>
        <div className="mini-stat-content">
          <span className="mini-stat-value">{auditsOverdue}</span>
          <span className="mini-stat-label">Audits Overdue</span>
        </div>
      </div>

      <div className="mini-stat-card">
        <div className="mini-stat-icon stat-icon-amber">
          <ShieldAlert size={20} />
        </div>
        <div className="mini-stat-content">
          <span className="mini-stat-value">{insuranceExpiring}</span>
          <span className="mini-stat-label">Insurance Expiring</span>
        </div>
      </div>

      <div className="mini-stat-card">
        <div className="mini-stat-icon stat-icon-red">
          <ShieldX size={20} />
        </div>
        <div className="mini-stat-content">
          <span className="mini-stat-value">{insuranceExpired}</span>
          <span className="mini-stat-label">Insurance Expired</span>
        </div>
      </div>
    </div>
  );
}