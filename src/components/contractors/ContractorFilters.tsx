// src/components/contractors/ContractorFilters.tsx

interface ContractorFiltersProps {
  companyTypeFilter: string;
  onCompanyTypeChange: (value: string) => void;
  auditStatusFilter: string;
  onAuditStatusChange: (value: string) => void;
  companyTypes: { id: string, option_value: string }[];
  searchQuery: string;
  onSearchChange: (value: string) => void;
}

export default function ContractorFilters({
  companyTypeFilter,
  onCompanyTypeChange,
  auditStatusFilter,
  onAuditStatusChange,
  companyTypes,
  searchQuery,
  onSearchChange,
}: ContractorFiltersProps) {
  return (
    <div className="filter-bar">
      <div className="search-box filter-search-box">
        <input
          type="text"
          className="form-input"
          placeholder="Search by company name..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </div>

      <select
        className="form-input filter-select-md"
        value={companyTypeFilter}
        onChange={(e) => onCompanyTypeChange(e.target.value)}
      >
        <option value="All">All Types</option>
        {companyTypes.map(t => (
          <option key={t.id} value={t.option_value}>{t.option_value}</option>
        ))}
      </select>

      <select
        className="form-input filter-select-md"
        value={auditStatusFilter}
        onChange={(e) => onAuditStatusChange(e.target.value)}
      >
        <option value="All">All Audit Statuses</option>
        <option value="Current">Current</option>
        <option value="Due Soon">Due Soon</option>
        <option value="Overdue">Overdue</option>
        <option value="Never Audited">Never Audited</option>
      </select>
    </div>
  );
}