// src/pages/Certifications.tsx
import { useState, useEffect } from 'react';
import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import TrainingStats from '../components/training/TrainingStats';
import TrainingFilters from '../components/training/TrainingFilters';
import TrainingTable from '../components/training/TrainingTable';
import Pagination from '../components/Pagination';
import '../styles/Incidents.css';

import { useDebounce } from '../lib/useDebounce';

interface Certification {
  id: string;
  cert_number: number;
  person_name: string;
  company: string;
  cert_type: string;
  expiry_date: string;
  file_url: string;
}

export default function Certifications() {
  const [certs, setCerts] = useState<Certification[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 20;
  
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const debouncedSearch = useDebounce(searchQuery, 300);

  useEffect(() => {
    fetchCerts();
  }, [page]);

  const fetchCerts = async () => {
    try {
      setLoading(true);
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;
      
      const { data, error, count } = await supabase
        .from('certifications')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(from, to);
      
      if (error) throw error;
      setCerts(data || []);
      setTotalCount(count || 0);
    } catch (error: any) {
      alert("Error fetching certifications: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this certification?")) return;
    
    const originalCerts = [...certs];
    setCerts(certs.filter(c => c.id !== id));
    
    try {
      const { error } = await supabase.from('certifications').delete().eq('id', id);
      if (error) throw error;
    } catch (error: any) {
      setCerts(originalCerts);
      alert("Failed to delete: " + error.message);
    }
  };

  // Filter logic
  const filteredCerts = certs.filter(cert => {
    const today = new Date();
    const expiry = cert.expiry_date ? new Date(cert.expiry_date) : null;
    const diffDays = expiry ? Math.ceil((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)) : null;

    let matchesStatus = true;
    if (statusFilter === 'valid') matchesStatus = !expiry || diffDays! > 60;
    else if (statusFilter === 'expiring') matchesStatus = expiry !== null && diffDays! > 0 && diffDays! <= 60;
    else if (statusFilter === 'expired') matchesStatus = expiry !== null && diffDays! < 0;

    const matchesSearch = debouncedSearch === '' || 
      cert.person_name.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
      cert.cert_type.toLowerCase().includes(debouncedSearch.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  


  // Stats
  const total = certs.length;
  const today = new Date();
  const valid = certs.filter(c => !c.expiry_date || new Date(c.expiry_date) > new Date(today.getTime() + 60 * 24 * 60 * 60 * 1000)).length;
  const expiringSoon = certs.filter(c => c.expiry_date && new Date(c.expiry_date) > today && new Date(c.expiry_date) <= new Date(today.getTime() + 60 * 24 * 60 * 60 * 1000)).length;
  const expired = certs.filter(c => c.expiry_date && new Date(c.expiry_date) < today).length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Certifications</h1>
          <p className="page-subtitle">Track worker competencies and expiry dates.</p>
        </div>
        <Link to="/certifications/new" className="btn-primary"><Plus size={18} /> Add Certification</Link>
      </div>

      <TrainingStats total={total} valid={valid} expiringSoon={expiringSoon} expired={expired} />

      <TrainingFilters 
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      <TrainingTable 
        certs={filteredCerts}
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