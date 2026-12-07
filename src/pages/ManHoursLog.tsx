// src/pages/ManHoursLog.tsx
import { useState, useEffect } from 'react';
import { Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '../lib/supabase';
import ManHoursChart from '../components/ManHoursChart';
import { manHoursSchema, type ManHoursFormInput, type ManHoursFormValues } from '../lib/schemas/manHours.schema';
import '../styles/Forms.css';
import '../styles/Charts.css';

import '../styles/Dashboard.css';      // for table-container, data-table, font-medium
import '../styles/LogInspection.css';  // for no-findings

interface ManHoursEntry {
  id: string;
  date: string;
  project: string | null;
  site: string;
  contractor: string | null;
  personnel_count: number;
  hours_worked: number;
  total_hours: number;
  activity: string | null;
  notes: string | null;
}

interface ChartPoint {
  month: string;
  totalHours: number;
  safeHours: number;
}

export default function ManHoursLog() {
  const [entries, setEntries] = useState<ManHoursEntry[]>([]);
  const [chartData, setChartData] = useState<ChartPoint[]>([]);
  const [sitesList, setSitesList] = useState<{ id: string, name: string }[]>([]);
  const [loading, setLoading] = useState(true);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ManHoursFormInput, unknown, ManHoursFormValues>({
    resolver: zodResolver(manHoursSchema),
    defaultValues: {
      date: new Date().toISOString().split('T')[0],
      project: '',
      site: '',
      contractor: '',
      personnelCount: '',
      hoursWorked: '',
      activity: '',
      notes: '',
    },
  });

  useEffect(() => {
    fetchSites();
    fetchEntries();
  }, []);

  const fetchSites = async () => {
    const { data } = await supabase.from('sites').select('id, name').eq('status', 'active');
    if (data) setSitesList(data);
  };

  const fetchEntries = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('man_hours')
        .select('*')
        .order('date', { ascending: false })
        .limit(50);

      if (error) throw error;
      setEntries(data || []);
      buildChartData(data || []);
    } catch (error: any) {
      alert('Error fetching man-hours: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const buildChartData = (rows: ManHoursEntry[]) => {
    // Aggregate last 6 months by month
    const now = new Date();
    const buckets: Record<string, ChartPoint> = {};

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      buckets[key] = {
        month: d.toLocaleString('default', { month: 'short' }),
        totalHours: 0,
        safeHours: 0,
      };
    }

    rows.forEach(row => {
      const d = new Date(row.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (buckets[key]) {
        buckets[key].totalHours += Number(row.total_hours) || 0;
        buckets[key].safeHours += Number(row.total_hours) || 0; // safeHours = total for now (no incident link)
      }
    });

    setChartData(Object.values(buckets));
  };

  const onSubmit = async (values: ManHoursFormValues) => {
    try {
      const { error } = await supabase.from('man_hours').insert([{
        date: values.date,
        project: values.project ?? null,
        site: values.site,
        contractor: values.contractor ?? null,
        personnel_count: values.personnelCount,
        hours_worked: values.hoursWorked,
        activity: values.activity ?? null,
        notes: values.notes ?? null,
      }]);

      if (error) throw error;

      reset({
        date: new Date().toISOString().split('T')[0],
        project: '',
        site: '',
        contractor: '',
        personnelCount: '',
        hoursWorked: '',
        activity: '',
        notes: '',
      });
      await fetchEntries();
    } catch (error: any) {
      alert('Error saving man-hours: ' + error.message);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this man-hours entry?')) return;

    const original = [...entries];
    setEntries(entries.filter(e => e.id !== id));

    try {
      const { error } = await supabase.from('man_hours').delete().eq('id', id);
      if (error) throw error;
      await fetchEntries();
    } catch (error: any) {
      setEntries(original);
      alert('Failed to delete: ' + error.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Man-Hours Log</h1>
          <p className="page-subtitle">Record daily personnel hours and track trends.</p>
        </div>
      </div>

      <form className="form-card" onSubmit={handleSubmit(onSubmit)} noValidate>
        <h3 className="form-section-title">Log New Entry</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Date *</label>
            <input
              type="date"
              className={`form-input ${errors.date ? 'input-error' : ''}`}
              {...register('date')}
            />
            {errors.date && <p className="error-message">{errors.date.message}</p>}
          </div>

          <div className="form-group">
            <label>Site *</label>
            <select
              className={`form-input ${errors.site ? 'input-error' : ''}`}
              {...register('site')}
            >
              <option value="">Select Site...</option>
              {sitesList.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
            </select>
            {errors.site && <p className="error-message">{errors.site.message}</p>}
          </div>

          <div className="form-group">
            <label>Project</label>
            <input type="text" className="form-input" {...register('project')} />
          </div>

          <div className="form-group">
            <label>Contractor / Subcontractor</label>
            <input type="text" className="form-input" {...register('contractor')} />
          </div>

          <div className="form-group">
            <label>Personnel Count *</label>
            <input
              type="number"
              className={`form-input ${errors.personnelCount ? 'input-error' : ''}`}
              {...register('personnelCount')}
            />
            {errors.personnelCount && <p className="error-message">{errors.personnelCount.message}</p>}
          </div>

          <div className="form-group">
            <label>Hours Worked *</label>
            <input
              type="number"
              step="0.5"
              className={`form-input ${errors.hoursWorked ? 'input-error' : ''}`}
              {...register('hoursWorked')}
            />
            {errors.hoursWorked && <p className="error-message">{errors.hoursWorked.message}</p>}
          </div>

          <div className="form-group span-2">
            <label>Activity / Task</label>
            <input type="text" className="form-input" {...register('activity')} />
          </div>

          <div className="form-group span-2">
            <label>Notes</label>
            <textarea className="form-input" rows={2} {...register('notes')} />
          </div>
        </div>

        <div className="form-actions">
          <button type="submit" className="btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save Entry'}
          </button>
        </div>
      </form>

      <div className="mt-32">
        <ManHoursChart data={chartData} />
      </div>

      <div className="form-card mt-32">
        <h3 className="form-section-title">Recent Entries ({entries.length})</h3>

        {loading ? (
          <p className="loading-state">Loading entries...</p>
        ) : entries.length === 0 ? (
          <p className="no-findings">No man-hours logged yet.</p>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Site</th>
                  <th>Contractor</th>
                  <th>Personnel</th>
                  <th>Hours</th>
                  <th>Total</th>
                  <th style={{ width: '50px' }}></th>
                </tr>
              </thead>
              <tbody>
                {entries.map(entry => (
                  <tr key={entry.id}>
                    <td>{entry.date}</td>
                    <td>{entry.site}</td>
                    <td>{entry.contractor || '—'}</td>
                    <td>{entry.personnel_count}</td>
                    <td>{entry.hours_worked}</td>
                    <td className="font-medium">{Number(entry.total_hours).toLocaleString()}</td>
                    <td>
                      <button
                        className="btn-icon danger"
                        onClick={() => handleDelete(entry.id)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}