// src/components/projects/ProjectStats.tsx
import { FolderKanban, CheckCircle, Clock, AlertTriangle } from 'lucide-react';

interface ProjectStatsProps {
  total: number;
  active: number;
  completed: number;
  onHold: number;
}

export default function ProjectStats({ total, active, completed, onHold }: ProjectStatsProps) {
  return (
    <div className="mini-stats-grid">
      <div className="mini-stat-card">
        <div className="mini-stat-icon" style={{ backgroundColor: '#eff6ff', color: '#2563eb' }}>
          <FolderKanban size={20} />
        </div>
        <div className="mini-stat-content">
          <span className="mini-stat-value">{total}</span>
          <span className="mini-stat-label">Total Projects</span>
        </div>
      </div>

      <div className="mini-stat-card">
        <div className="mini-stat-icon" style={{ backgroundColor: '#d1fae5', color: '#059669' }}>
          <CheckCircle size={20} />
        </div>
        <div className="mini-stat-content">
          <span className="mini-stat-value">{active}</span>
          <span className="mini-stat-label">Active</span>
        </div>
      </div>

      <div className="mini-stat-card">
        <div className="mini-stat-icon" style={{ backgroundColor: '#e0e7ff', color: '#3730a3' }}>
          <Clock size={20} />
        </div>
        <div className="mini-stat-content">
          <span className="mini-stat-value">{completed}</span>
          <span className="mini-stat-label">Completed</span>
        </div>
      </div>

      <div className="mini-stat-card">
        <div className="mini-stat-icon" style={{ backgroundColor: '#fef3c7', color: '#d97706' }}>
          <AlertTriangle size={20} />
        </div>
        <div className="mini-stat-content">
          <span className="mini-stat-value">{onHold}</span>
          <span className="mini-stat-label">On Hold</span>
        </div>
      </div>
    </div>
  );
}