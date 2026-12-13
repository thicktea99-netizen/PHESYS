// src/pages/Contractors.tsx
import { useState, useEffect } from 'react';
import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import ContractorStats from '../components/contractors/ContractorStats';
import ContractorFilters from '../components/contractors/ContractorFilters';
import ContractorTable from '../components/contractors/ContractorTable';
import Pagination from '../components/Pagination';
import { useDebounce } from '../lib/useDebounce';
import '../styles/Incidents.css';

export interface ContractorRow {
  id: string;
  company_name: string;
  company_type: string | null;
  hse_contact: string | null;
  hse_contact_person: string | null;
  prequalification_status: string | null;
  insurance_expiry: string | null;
  workers_on_site: number | null;
  last_audit_date: string | null;
  last_audit_score: number | null;
  next_audit: string | null;
  audit_status: 'Current' | 'Due Soon' | 'Overdue' | 'Never Audited';
  insurance_status: 'Valid' | 'Expiring Soon' | 'Expired' | 'No Insurance';
}

const AUDIT_INTERVAL_DAYS = 90;
const DUE_SOON_DAYS = 30;
const INSURANCE_WARN_DAYS = 30;

function computeAuditStatus(lastAuditDate: string | null): {
  nextAudit: string | null;
  status: ContractorRow['audit_status'];
} {
  if (!lastAuditDate) return { nextAudit: null, status: 'Never Audited' };
  const last = new Date(lastAuditDate);
  const next = new Date(last);
  next.setDate(next.getDate() + AUDIT_INTERVAL_DAYS);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  let status: ContractorRow['audit_status'] = 'Current';
  if (diffDays < 0) status = 'Overdue';
  else if (diffDays <= DUE_SOON_DAYS) status = 'Due Soon';
  return { nextAudit: next.toISOString().split('T')[0], status };
}

function computeInsuranceStatus(expiry: string | null): ContractorRow['insurance_status'] {
  if (!expiry) return 'No Insurance';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(expiry);
  const diffDays = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'Expired';
  if (diffDays <= INSURANCE_WARN_DAYS) return 'Expiring Soon';
  return 'Valid';
}

export default function Contractors() {
  const [contractors, setContractors] = useState<ContractorRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 20;

  const [companyTypeFilter, setCompanyTypeFilter] = useState('All');
  const [auditStatusFilter, setAuditStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 300);

  const [companyTypes, setCompanyTypes] = useState<{ id: string, option_value: string }[]>([]);

  useEffect(() => {
    fetchCompanyTypes();
    fetchContractors();
  }, [page]);

  const fetchCompanyTypes = async () => {
    const { data } = await supabase
      .from('dropdown_options')
      .select('id, option_value')
      .eq('category', 'contractor_type')
      .order('option_value');
    if (data) setCompanyTypes(data);
  };

  const fetchContractors = async () => {
    try {
      setLoading(true);
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;

      const { data, error, count } = await supabase
        .from('contractors')
        .select('*', { count: 'exact' })
        .order('company_name')
        .range(from, to);

      if (error) throw error;

      const contractorIds = (data || []).map(c => c.id);

      // Fetch all audits for the visible contractors (one query, no N+1)
      let auditsByContractor: Record<string, { audit_date: string, score: number | null }[]> = {};
      if (contractorIds.length > 0) {
        const { data: auditsData } = await supabase
          .from('contractor_audits')
          .select('contractor_id, audit_date, score')
          .in('contractor_id', contractorIds)
          .order('audit_date', { ascending: false });

        (auditsData || []).forEach(a => {
          if (!auditsByContractor[a.contractor_id]) auditsByContractor[a.contractor_id] = [];
          auditsByContractor[a.contractor_id].push({ audit_date: a.audit_date, score: a.score });
        });
      }

      const enriched: ContractorRow[] = (data || []).map(c => {
        const audits = auditsByContractor[c.id] || [];
        const latest = audits[0] || null;
        const { nextAudit, status } = computeAuditStatus(latest?.audit_date || null);

        return {
          id: c.id,
          company_name: c.company_name,
          company_type: c.company_type,
          hse_contact: c.hse_contact,
          hse_contact_person: c.hse_contact_person,
          prequalification_status: c.prequalification_status,
          insurance_expiry: c.insurance_expiry,
          workers_on_site: c.workers_on_site,
          last_audit_date: latest?.audit_date || null,
          last_audit_score: latest?.score ?? null,
          next_audit: nextAudit,
          audit_status: status,
          insurance_status: computeInsuranceStatus(c.insurance_expiry),
        };
      });

      setContractors(enriched);
      setTotalCount(count || 0);
    } catch (error: any) {
      alert('Error fetching contractors: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this contractor? This will also delete their audit history.')) return;

    const original = [...contractors];
    setContractors(contractors.filter(c => c.id !== id));

    try {
      const { error } = await supabase.from('contractors').delete().eq('id', id);
      if (error) throw error;
    } catch (error: any) {
      setContractors(original);
      alert('Failed to delete: ' + error.message);
    }
  };

  // Filtering
  const filtered = contractors.filter(c => {
    const matchesType = companyTypeFilter === 'All' || c.company_type === companyTypeFilter;
    const matchesAudit = auditStatusFilter === 'All' || c.audit_status === auditStatusFilter;
    const matchesSearch = debouncedSearch === '' ||
      c.company_name.toLowerCase().includes(debouncedSearch.toLowerCase());
    return matchesType && matchesAudit && matchesSearch;
  });

  // Stats — computed from ALL contractors in the current page (not just filtered)
  const total = contractors.length;
  const approved = contractors.filter(c => c.prequalification_status === 'Approved').length;
  const pending = contractors.filter(c => c.prequalification_status === 'Pending').length;
  const auditsOverdue = contractors.filter(c => c.audit_status === 'Overdue').length;
  const insuranceExpiring = contractors.filter(c => c.insurance_status === 'Expiring Soon').length;
  const insuranceExpired = contractors.filter(c => c.insurance_status === 'Expired').length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Contractor Management</h1>
          <p className="page-subtitle">Manage contractors, HSE compliance, and audit history.</p>
        </div>
        <Link to="/contractors/new" className="btn-primary"><Plus size={18} /> Register Contractor</Link>
      </div>

      <ContractorStats
        total={total}
        approved={approved}
        pending={pending}
        auditsOverdue={auditsOverdue}
        insuranceExpiring={insuranceExpiring}
        insuranceExpired={insuranceExpired}
      />

      <ContractorFilters
        companyTypeFilter={companyTypeFilter}
        onCompanyTypeChange={(v) => { setCompanyTypeFilter(v); setPage(1); }}
        auditStatusFilter={auditStatusFilter}
        onAuditStatusChange={(v) => { setAuditStatusFilter(v); setPage(1); }}
        companyTypes={companyTypes}
        searchQuery={searchQuery}
        onSearchChange={(v) => { setSearchQuery(v); setPage(1); }}
      />

      <ContractorTable
        contractors={filtered}
        loading={loading}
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