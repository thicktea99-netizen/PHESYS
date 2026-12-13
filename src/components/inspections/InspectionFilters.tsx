// src/components/inspections/InspectionFilters.tsx

interface InspectionFiltersProps {
  statusFilter: string;
  onStatusChange: (value: string) => void;
  siteFilter: string;
  onSiteChange: (value: string) => void;
  projectFilter: string;
  onProjectChange: (value: string) => void;
  sitesList: { id: string, name: string }[];
  projectsList: { id: string, project_name: string }[];
  searchQuery: string;
  onSearchChange: (value: string) => void;
  hasFailuresFilter: 'All' | 'Has Failures' | 'Clean';
  onHasFailuresChange: (value: 'All' | 'Has Failures' | 'Clean') => void;
}

export default function InspectionFilters({
  statusFilter, onStatusChange,
  siteFilter, onSiteChange,
  projectFilter, onProjectChange,
  sitesList, projectsList,
  searchQuery, onSearchChange,
  hasFailuresFilter, onHasFailuresChange,
}: InspectionFiltersProps) {
  return (
    <div className="filter-bar">
      <div className="search-box filter-search-box">
        <input
          type="text"
          className="form-input"
          placeholder="Search by inspection type or area..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </div>
      <select className="form-input filter-select-md" value={projectFilter} onChange={(e) => onProjectChange(e.target.value)}>
        <option value="All">All Projects</option>
        {projectsList.map(p => <option key={p.id} value={p.id}>{p.project_name}</option>)}
      </select>
      <select className="form-input filter-select-md" value={statusFilter} onChange={(e) => onStatusChange(e.target.value)}>
        <option value="All">All Statuses</option>
        <option value="open">Open</option>
        <option value="closed">Closed</option>
      </select>
      <select className="form-input filter-select-md" value={siteFilter} onChange={(e) => onSiteChange(e.target.value)}>
        <option value="All">All Sites</option>
        {sitesList.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
      </select>
      <select
        className="form-input filter-select-md"
        value={hasFailuresFilter}
        onChange={(e) => onHasFailuresChange(e.target.value as any)}
      >
        <option value="All">All Results</option>
        <option value="Has Failures">Has Failures</option>
        <option value="Clean">Clean Inspections</option>
      </select>
    </div>
  );
}