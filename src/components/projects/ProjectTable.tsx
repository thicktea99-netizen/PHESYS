// src/components/projects/ProjectTable.tsx
import { Trash2, Users, MapPin } from 'lucide-react';
import {useNavigate} from 'react-router-dom';

interface Project {
  id: string;
  project_name: string;
  client: string;
  main_contractor: string;
  location: string;
  status: string;
  site_count?: number;
  contractor_count?: number;
}

interface ProjectTableProps {
  projects: Project[];
  loading: boolean;
  onDelete: (id: string) => void;
}

export default function ProjectTable({ projects, loading, onDelete }: ProjectTableProps) {
  const navigate = useNavigate();
  return (
    <div className="table-container">
      <table className="data-table">
        <thead>
          <tr>
            <th>Project Name</th>
            <th>Client</th>
            <th>Main Contractor</th>
            <th>Location</th>
            <th>Sites</th>
            <th>Subcontractors</th>
            <th>Status</th>
            <th style={{ width: '50px' }}></th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr><td colSpan={8} className="table-message">Loading projects...</td></tr>
          ) : projects.length === 0 ? (
            <tr><td colSpan={8} className="table-message">No projects found.</td></tr>
          ) : (
            projects.map((project) => (
              <tr key={project.id} className="clickable-row" onClick={() => navigate(`/projects/${project.id}`)}>
                <td className="font-medium">{project.project_name}</td>
                <td>{project.client || '-'}</td>
                <td>{project.main_contractor || '-'}</td>
                <td>{project.location || '-'}</td>
                <td><span className="badge severity-low" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><MapPin size={12} /> {project.site_count}</span></td>
                <td><span className="badge severity-low" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><Users size={12} /> {project.contractor_count}</span></td>
                <td><span className={`badge ${project.status === 'active' ? 'severity-low' : project.status === 'completed' ? 'severity-medium' : 'severity-critical'}`}>{project.status}</span></td>
                <td onClick={(e) => e.stopPropagation()}>
                  <button className="btn-icon danger" onClick={() => onDelete(project.id)}><Trash2 size={16} /></button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}