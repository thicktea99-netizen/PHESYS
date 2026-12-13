// src/pages/LogEquipment.tsx
import { useState, useEffect } from 'react';
import { ArrowLeft, Paperclip } from 'lucide-react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '../lib/supabase';
import { equipmentSchema, type EquipmentFormInput, type EquipmentFormValues } from '../lib/schemas/equipment.schema';
import '../styles/Forms.css';
import '../styles/LogInspection.css';

import LoadingState from '../components/LoadingState';

export default function LogEquipment() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [existingFile, setExistingFile] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [sitesList, setSitesList] = useState<{ id: string, name: string }[]>([]);
  const [loading, setLoading] = useState(!!id);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EquipmentFormInput, unknown, EquipmentFormValues>({
    resolver: zodResolver(equipmentSchema),
    defaultValues: {
      name: '',
      type: undefined,
      serialNumber: '',
      site: '',
      status: 'In Service',
      assignedToName: '',
      assignedToRole: '',
      assignedToContact: '',
      lastInspectionDate: '',
      nextInspectionDue: '',
      notes: '',
    },
  });

  useEffect(() => {
    const fetchSites = async () => {
      const { data } = await supabase.from('sites').select('id, name').eq('status', 'active');
      if (data) setSitesList(data);
    };
    fetchSites();
    if (id) fetchEquipment();
  }, [id]);

  const fetchEquipment = async () => {
    try {
      const { data, error } = await supabase.from('equipment').select('*').eq('id', id).single();
      if (error) throw error;

      reset({
        name: data.name || '',
        type: (data.type || undefined) as EquipmentFormInput['type'],
        serialNumber: data.serial_number || '',
        site: data.site || '',
        status: (data.status || 'In Service') as EquipmentFormInput['status'],
        assignedToName: data.assigned_to_name || '',
        assignedToRole: data.assigned_to_role || '',
        assignedToContact: data.assigned_to_contact || '',
        lastInspectionDate: data.last_inspection_date || '',
        nextInspectionDue: data.next_inspection_due || '',
        notes: data.notes || '',
      });
      setExistingFile(data.photo_url || '');
    } catch (error: any) {
      alert('Error loading equipment: ' + error.message);
      navigate('/equipment');
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (values: EquipmentFormValues) => {
    try {
      let photoUrl = existingFile;
      if (selectedFile) {
        const fileExt = selectedFile.name.split('.').pop();
        const fileName = `equip-${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage.from('inspection-photos').upload(fileName, selectedFile);
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage.from('inspection-photos').getPublicUrl(fileName);
        photoUrl = urlData.publicUrl;
      }

      const payload = {
        name: values.name,
        type: values.type,
        serial_number: values.serialNumber ?? null,
        site: values.site ?? null,
        status: values.status,
        assigned_to_name: values.assignedToName ?? null,
        assigned_to_role: values.assignedToRole ?? null,
        assigned_to_contact: values.assignedToContact ?? null,
        last_inspection_date: values.lastInspectionDate ?? null,
        next_inspection_due: values.nextInspectionDue ?? null,
        photo_url: photoUrl || null,
        notes: values.notes ?? null,
      };

      if (!id) {
        const { error } = await supabase.from('equipment').insert([payload]);
        if (error) throw error;
        await supabase.from('audit_logs').insert([{
          module: 'Equipment',
          action: 'Registered Equipment',
          reference: values.name,
        }]);
      } else {
        const { error } = await supabase.from('equipment').update(payload).eq('id', id);
        if (error) throw error;
      }

      alert('Equipment saved successfully!');
      navigate('/equipment');
    } catch (error: any) {
      alert('Error saving equipment: ' + error.message);
    }
  };

  if (loading) return <LoadingState message="Loading equipiment..." />;

  return (
    <div>
      <div className="page-header">
        <div className="header-left">
          <Link to="/equipment" className="back-link"><ArrowLeft size={24} /></Link>
          <div>
            <h1>{id ? 'Edit Equipment' : 'Register Equipment'}</h1>
            <p className="page-subtitle">Add a new tool, plant, or vehicle to the register.</p>
          </div>
        </div>
      </div>

      <form className="form-card" onSubmit={handleSubmit(onSubmit)} noValidate>
        <h3 className="form-section-title">1. Equipment Details</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Equipment Name *</label>
            <input
              type="text"
              className={`form-input ${errors.name ? 'input-error' : ''}`}
              placeholder="e.g., Makita Angle Grinder"
              {...register('name')}
            />
            {errors.name && <p className="error-message">{errors.name.message}</p>}
          </div>

          <div className="form-group">
            <label>Equipment Type *</label>
            <select
              className={`form-input ${errors.type ? 'input-error' : ''}`}
              {...register('type')}
            >
              <option value="">Select Type...</option>
              <option value="Power Tool">Power Tool</option>
              <option value="Hand Tool">Hand Tool</option>
              <option value="Heavy Plant">Heavy Plant</option>
              <option value="Lifting Gear">Lifting Gear</option>
              <option value="Vehicle">Vehicle</option>
            </select>
            {errors.type && <p className="error-message">{errors.type.message}</p>}
          </div>

          <div className="form-group">
            <label>Serial / Asset Number</label>
            <input type="text" className="form-input" {...register('serialNumber')} />
          </div>

          <div className="form-group">
            <label>Site</label>
            <select className="form-input" {...register('site')}>
              <option value="">Select Site...</option>
              {sitesList.map((s) => (<option key={s.id} value={s.name}>{s.name}</option>))}
            </select>
          </div>

          <div className="form-group">
            <label>Status</label>
            <select className="form-input" {...register('status')}>
              <option value="In Service">In Service</option>
              <option value="Damaged">Damaged</option>
              <option value="Under Repair">Under Repair</option>
              <option value="Retired">Retired</option>
            </select>
          </div>
        </div>

        <h3 className="form-section-title mt-32">2. Assigned To (Optional)</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Person Name</label>
            <input type="text" className="form-input" {...register('assignedToName')} />
          </div>

          <div className="form-group">
            <label>Role / Company</label>
            <input type="text" className="form-input" {...register('assignedToRole')} />
          </div>

          <div className="form-group">
            <label>Contact Number</label>
            <input
              type="tel"
              className={`form-input ${errors.assignedToContact ? 'input-error' : ''}`}
              placeholder="10-digit Contact"
              {...register('assignedToContact')}
            />
            {errors.assignedToContact && <p className="error-message">{errors.assignedToContact.message}</p>}
          </div>
        </div>

        <h3 className="form-section-title mt-32">3. Inspection Dates</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Last Inspection Date</label>
            <input
              type="date"
              className={`form-input ${errors.lastInspectionDate ? 'input-error' : ''}`}
              {...register('lastInspectionDate')}
            />
            {errors.lastInspectionDate && <p className="error-message">{errors.lastInspectionDate.message}</p>}
          </div>

          <div className="form-group">
            <label>Next Inspection Due</label>
            <input
              type="date"
              className={`form-input ${errors.nextInspectionDue ? 'input-error' : ''}`}
              {...register('nextInspectionDue')}
            />
            {errors.nextInspectionDue && <p className="error-message">{errors.nextInspectionDue.message}</p>}
          </div>
        </div>

        <h3 className="form-section-title mt-32">4. Photo & Notes</h3>
        {existingFile && (
          <div className="mb-12">
            <a href={existingFile} target="_blank" rel="noreferrer" className="evidence-link">View Current Photo</a>
          </div>
        )}
        <div className="upload-container">
          <input
            type="file"
            id="equip-file"
            className="hidden-input"
            onChange={(e) => setSelectedFile(e.target.files ? e.target.files[0] : null)}
          />
          <label htmlFor="equip-file" className="upload-label">
            <Paperclip size={24} color="var(--text-muted)" />
            <span className="upload-text">{selectedFile ? selectedFile.name : 'Upload New Photo / Certificate'}</span>
          </label>
        </div>
        <div className="form-group mt-16">
          <label>Notes</label>
          <textarea className="form-input" rows={3} {...register('notes')} />
        </div>

        <div className="sticky-action-bar">
          <Link to="/equipment" className="btn-secondary">Cancel</Link>
          <button type="submit" className="btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save Equipment'}
          </button>
        </div>
      </form>
    </div>
  );
}