// src/pages/People.tsx
import { useState, useEffect } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import PeopleStats from '../components/people/PeopleStats';
import PeopleFilters from '../components/people/PeopleFilters';
import PeopleTable from '../components/people/PeopleTable';
import '../styles/Incidents.css';
import Pagination from '../components/Pagination';

import { useDebounce } from '../lib/useDebounce';

export default function People() {
  const [contractors, setContractors] = useState<any[]>([]);
  const [people, setPeople] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [statusFilter, setStatusFilter] = useState('All');
  const [contractorFilter, setContractorFilter] = useState('All');
  const [contractorTypeFilter, setContractorTypeFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Contractor form
  const [newCompany, setNewCompany] = useState('');
  const [newHseContact, setNewHseContact] = useState('');
  const [newCompanyType, setNewCompanyType] = useState('Subcontractor');

  // Person form
  const [newPersonName, setNewPersonName] = useState('');
  const [newPersonContractorId, setNewPersonContractorId] = useState('');
  const [newPersonRole, setNewPersonRole] = useState('');
  const [newPersonTrade, setNewPersonTrade] = useState('');
  const [newPersonContact, setNewPersonContact] = useState('');

  // Pagination
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 20;

  useEffect(() => { fetchData(); }, [page]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const from = (page -1) * pageSize;
      const to = from + pageSize - 1;

      const { data: cData, count } = await supabase
        .from('contractors')
        .select('*', {count: 'exact'})
        .order('company_name')
        .range(from, to);

      const { data: pData } = await supabase.from('people').select('*, contractors(company_name)').order('full_name');
      setContractors(cData || []);

      setPeople(pData || []);
      setTotalCount(count || 0);
    } catch (error: any) {
      alert("Error fetching data: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAddContractor = async () => {
    if (!newCompany) { alert("Enter a company name."); return; }
    if (newHseContact && newHseContact.length !== 10) { alert("HSE Contact must be 10 digits."); return; }
    await supabase.from('contractors').insert([{ 
      company_name: newCompany, 
      hse_contact: newHseContact,
      company_type: newCompanyType
    }]);
    setNewCompany(''); setNewHseContact(''); setNewCompanyType('Subcontractor');
    fetchData();
  };

  const debouncedSearch = useDebounce(searchQuery, 300);

  const handleAddPerson = async () => {
    if (!newPersonName) { alert("Enter a person's name."); return; }
    await supabase.from('people').insert([{
      full_name: newPersonName,
      contractor_id: newPersonContractorId || null,
      role: newPersonRole,
      trade: newPersonTrade,
      contact: newPersonContact
    }]);
    setNewPersonName(''); setNewPersonContractorId(''); setNewPersonRole(''); setNewPersonTrade(''); setNewPersonContact('');
    fetchData();
  };

  const handleDeleteContractor = async (id: string) => {
    if (!window.confirm("Delete this contractor? This will unlink any people assigned to them.")) return;
    
    const originalContractors = [...contractors];
    setContractors(contractors.filter(c => c.id !== id));
    
    try {
      const { error } = await supabase.from('contractors').delete().eq('id', id);
      if (error) throw error;
    } catch (error: any) {
      setContractors(originalContractors);
      alert("Failed to delete: " + error.message);
    }
  };

  const handleDeletePerson = async (id: string) => {
    if (!window.confirm("Delete this person?")) return;
    
    const originalPeople = [...people];
    setPeople(people.filter(p => p.id !== id));
    
    try {
      const { error } = await supabase.from('people').delete().eq('id', id);
      if (error) throw error;
    } catch (error: any) {
      setPeople(originalPeople);
      alert("Failed to delete: " + error.message);
    }
  };

  // Filter logic for people
  const filteredPeople = people.filter(person => {
    const matchesStatus = statusFilter === 'All' || person.status === statusFilter;
    const matchesContractor = contractorFilter === 'All' || person.contractor_id === contractorFilter;
    const matchesSearch = debouncedSearch === '' || 
      person.full_name.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
      (person.role && person.role.toLowerCase().includes(debouncedSearch.toLowerCase()));
    return matchesStatus && matchesContractor && matchesSearch;
  });

  // Filter logic for contractors
  const filteredContractors = contractors.filter(c => {
    const matchesType = contractorTypeFilter === 'All' || c.company_type === contractorTypeFilter;
    const matchesSearch = debouncedSearch === '' || 
      c.company_name.toLowerCase().includes(debouncedSearch.toLowerCase());
    return matchesType && matchesSearch;
  });

  // Stats (filtered)
  const totalPeople = filteredPeople.length;
  const totalContractors = filteredContractors.length;
  const activeWorkers = filteredPeople.filter(p => p.status === 'active').length;
  const inactiveWorkers = filteredPeople.filter(p => p.status === 'inactive').length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>People & Contractors</h1>
          <p className="page-subtitle">Manage the companies and workers on your site.</p>
        </div>
      </div>

      <PeopleStats 
        totalPeople={totalPeople} 
        totalContractors={totalContractors} 
        activeWorkers={activeWorkers} 
        inactiveWorkers={inactiveWorkers} 
      />

      <PeopleFilters 
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        contractorFilter={contractorFilter}
        onContractorChange={setContractorFilter}
        contractorTypeFilter={contractorTypeFilter}
        onContractorTypeChange={setContractorTypeFilter}
        contractorsList={contractors}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      {/* Add Contractor Form */}
      <div className="form-card mb-24">
        <h3 className="form-section-title">Add Contractor</h3>
        <div className="form-grid" style={{ alignItems: 'flex-end' }}>
          <div className="form-group"><label>Company Name *</label><input type="text" className="form-input" value={newCompany} onChange={(e) => setNewCompany(e.target.value)} /></div>
          <div className="form-group">
            <label>Company Type</label>
            <select className="form-input" value={newCompanyType} onChange={(e) => setNewCompanyType(e.target.value)}>
              <option value="Subcontractor">Subcontractor</option>
              <option value="Client">Client</option>
              <option value="Consultant">Consultant</option>
              <option value="Supplier">Supplier</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div className="form-group">
            <label>HSE Contact (10 digits)</label>
            <input type="tel" className="form-input" placeholder="10-digit Contact" value={newHseContact} onChange={(e) => {
              const val = e.target.value.replace(/\D/g, '');
              if (val.length <= 10) setNewHseContact(val);
            }} />
          </div>
          <div className="form-group"><button className="btn-primary" onClick={handleAddContractor}><Plus size={18} /> Add Contractor</button></div>
        </div>
      </div>

      {/* Add Person Form */}
      <div className="form-card mb-24">
        <h3 className="form-section-title">Add Person</h3>
        <div className="form-grid">
          <div className="form-group"><label>Full Name *</label><input type="text" className="form-input" value={newPersonName} onChange={(e) => setNewPersonName(e.target.value)} /></div>
          <div className="form-group">
            <label>Contractor</label>
            <select className="form-input" value={newPersonContractorId} onChange={(e) => setNewPersonContractorId(e.target.value)}>
              <option value="">Select...</option>
              {contractors.map(c => <option key={c.id} value={c.id}>{c.company_name}</option>)}
            </select>
          </div>
          <div className="form-group"><label>Role</label><input type="text" className="form-input" value={newPersonRole} onChange={(e) => setNewPersonRole(e.target.value)} /></div>
          <div className="form-group"><label>Trade</label><input type="text" className="form-input" value={newPersonTrade} onChange={(e) => setNewPersonTrade(e.target.value)} /></div>
          <div className="form-group"><label>Contact (10 digits)</label><input type="tel" className="form-input" value={newPersonContact} onChange={(e) => setNewPersonContact(e.target.value.replace(/\D/g, '').slice(0, 10))} /></div>
          <div className="form-group"><button className="btn-primary" onClick={handleAddPerson}><Plus size={18} /> Add Person</button></div>
        </div>
      </div>

      {/* Contractors Table */}
      <h3 className="form-section-title mt-32">Contractors ({filteredContractors.length})</h3>
      <div className="table-container mb-24">
        <table className="data-table">
          <thead>
            <tr>
              <th>Company</th>
              <th>Type</th>
              <th>HSE Contact</th>
              <th style={{ width: '50px' }}></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={4} className="table-message">Loading contractors...</td></tr>
            ) : filteredContractors.length === 0 ? (
              <tr><td colSpan={4} className="table-message">No contractors found.</td></tr>
            ) : (
              filteredContractors.map(c => (
                <tr key={c.id}>
                  <td className="font-medium">{c.company_name}</td>
                  <td><span className="badge severity-low">{c.company_type || 'Subcontractor'}</span></td>
                  <td>{c.hse_contact || '-'}</td>
                  <td><button className="btn-icon danger" onClick={() => handleDeleteContractor(c.id)}><Trash2 size={16} /></button></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* People Table */}
      <h3 className="form-section-title mt-32">People ({filteredPeople.length})</h3>
      <PeopleTable people={filteredPeople} loading={loading} onDelete={handleDeletePerson} 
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