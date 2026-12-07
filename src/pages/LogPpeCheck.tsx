// src/pages/LogPpeCheck.tsx
import { useState, useEffect } from 'react';
import { ArrowLeft, Plus, Trash2, Paperclip } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '../lib/supabase';
import { ppeCheckSchema, type PpeCheckFormInput, type PpeCheckFormValues } from '../lib/schemas/ppeCheck.schema';
import '../styles/Forms.css';
import '../styles/LogInspection.css';

const emptyLine = () => ({
  id: Date.now(),
  category: '',
  condition: 'Compliant' as const,
  quantity: 0,
  nonCompliant: 0,
  action: '',
  notes: '',
});

export default function LogPpeCheck() {
  const navigate = useNavigate();

  // --- DYNAMIC DATA ---
  const [sitesList, setSitesList] = useState<{ id: string, name: string }[]>([]);
  const [checkTypes, setCheckTypes] = useState<{ id: string, option_value: string }[]>([]);
  const [ppeCategories, setPpeCategories] = useState<{ id: string, option_value: string }[]>([]);

  // --- FILE SIDE-STATE (keyed by line id; files stay OUT of RHF/zod) ---
  const [files, setFiles] = useState<Record<number, File | null>>({});

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<PpeCheckFormInput, unknown, PpeCheckFormValues>({
    resolver: zodResolver(ppeCheckSchema),
    defaultValues: {
      checkedBy: '',
      inspectorRole: '',
      inspectorContact: '',
      date: new Date().toISOString().split('T')[0],
      checkType: '',
      site: '',
      area: '',
      overallNotes: '',
      lines: [],
    },
  });

  const {
    fields: lineFields,
    append: appendLine,
    remove: removeLine,
  } = useFieldArray({ control, name: 'lines' });

  useEffect(() => {
    const fetchData = async () => {
      const { data: sitesData } = await supabase.from('sites').select('id, name').eq('status', 'active');
      if (sitesData) setSitesList(sitesData);

      const { data: typeData } = await supabase.from('dropdown_options').select('id, option_value').eq('category', 'ppe_check_type').order('option_value');
      if (typeData) setCheckTypes(typeData);

      const { data: catData } = await supabase.from('dropdown_options').select('id, option_value').eq('category', 'ppe_category').order('option_value');
      if (catData) setPpeCategories(catData);
    };
    fetchData();
  }, []);

  const handleAddLine = () => {
    const line = emptyLine();
    appendLine(line);
    setFiles(prev => ({ ...prev, [line.id]: null }));
  };

  const handleRemoveLine = (index: number) => {
    const id = lineFields[index]?.id;
    removeLine(index);
    if (id !== undefined) {
      setFiles(prev => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  };

  const onSubmit = async (values: PpeCheckFormValues) => {
    try {
      const { data: checkData, error: checkError } = await supabase
        .from('ppe_checks')
        .insert([{
          check_type: values.checkType,
          site: values.site,
          area: values.area ?? null,
          date: values.date,
          checked_by: values.checkedBy,
          inspector_role: values.inspectorRole ?? null,
          inspector_contact: values.inspectorContact ?? null,
          overall_notes: values.overallNotes ?? null,
        }])
        .select()
        .single();

      if (checkError) throw checkError;

      if (values.lines.length > 0) {
        const linesData = [];

        for (const l of values.lines) {
          let photoUrl = null;
          const file = files[l.id];

          if (file) {
            const fileExt = file.name.split('.').pop();
            const fileName = `ppe-${Date.now()}-${Math.random()}.${fileExt}`;
            const { error: uploadError } = await supabase.storage.from('inspection-photos').upload(fileName, file);
            if (uploadError) throw uploadError;
            const { data: urlData } = supabase.storage.from('inspection-photos').getPublicUrl(fileName);
            photoUrl = urlData.publicUrl;
          }

          linesData.push({
            check_id: checkData.id,
            category: l.category,
            quantity_checked: l.quantity,
            condition: l.condition,
            quantity_non_compliant: l.nonCompliant,
            action_taken: l.action ?? null,
            notes: l.notes ?? null,
            photo_url: photoUrl,
          });
        }

        const { error: linesError } = await supabase.from('ppe_check_lines').insert(linesData);
        if (linesError) throw linesError;
      }

      alert('PPE Check saved successfully!');
      navigate('/ppe-checks');
    } catch (error: any) {
      alert('Error saving check: ' + error.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div className="header-left">
          <Link to="/ppe-checks" className="back-link"><ArrowLeft size={24} /></Link>
          <div><h1>Log PPE Check</h1><p className="page-subtitle">Record a PPE inspection round.</p></div>
        </div>
      </div>

      <form className="form-card" onSubmit={handleSubmit(onSubmit)} noValidate>
        <h3 className="form-section-title">1. Inspector Details</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Inspector Name *</label>
            <input
              type="text"
              className={`form-input ${errors.checkedBy ? 'input-error' : ''}`}
              placeholder="Who is doing the check?"
              {...register('checkedBy')}
            />
            {errors.checkedBy && <p className="error-message">{errors.checkedBy.message}</p>}
          </div>

          <div className="form-group">
            <label>Inspector Role / Company</label>
            <input type="text" className="form-input" placeholder="e.g., HSE Manager - BuildCorp" {...register('inspectorRole')} />
          </div>

          <div className="form-group">
            <label>Inspector Contact</label>
            <input
              type="tel"
              className={`form-input ${errors.inspectorContact ? 'input-error' : ''}`}
              placeholder="10-digit Contact"
              {...register('inspectorContact')}
            />
            {errors.inspectorContact && <p className="error-message">{errors.inspectorContact.message}</p>}
          </div>

          <div className="form-group">
            <label>Date *</label>
            <input
              type="date"
              className={`form-input ${errors.date ? 'input-error' : ''}`}
              {...register('date')}
            />
            {errors.date && <p className="error-message">{errors.date.message}</p>}
          </div>
        </div>

        <h3 className="form-section-title mt-32">2. Check Details</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Check Type *</label>
            <select
              className={`form-input ${errors.checkType ? 'input-error' : ''}`}
              {...register('checkType')}
            >
              <option value="">Select Type...</option>
              {checkTypes.map((type) => (
                <option key={type.id} value={type.option_value}>{type.option_value}</option>
              ))}
            </select>
            {errors.checkType && <p className="error-message">{errors.checkType.message}</p>}
          </div>

          <div className="form-group">
            <label>Site *</label>
            <select
              className={`form-input ${errors.site ? 'input-error' : ''}`}
              {...register('site')}
            >
              <option value="">Select Site...</option>
              {sitesList.map((s) => (<option key={s.id} value={s.name}>{s.name}</option>))}
            </select>
            {errors.site && <p className="error-message">{errors.site.message}</p>}
          </div>

          <div className="form-group">
            <label>Area / Location</label>
            <input type="text" className="form-input" placeholder="e.g., PPE Store, Level 1" {...register('area')} />
          </div>
        </div>

        <div className="findings-container mt-32">
          <div className="findings-header">
            <div><h3>3. Items Checked</h3><p>Add the PPE categories you inspected.</p></div>
            <button type="button" onClick={handleAddLine} className="btn-primary btn-small"><Plus size={16} /> Add Category</button>
          </div>

          {lineFields.length === 0 && <p className="no-findings">No items added yet.</p>}

          {lineFields.map((field, index) => (
            <div key={field.id} className="finding-card">
              <div className="finding-card-header">
                <h4>Item #{index + 1}</h4>
                <button type="button" onClick={() => handleRemoveLine(index)} className="btn-icon danger"><Trash2 size={16} /></button>
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label>PPE Category</label>
                  <select
                    className={`form-input ${errors.lines?.[index]?.category ? 'input-error' : ''}`}
                    {...register(`lines.${index}.category`)}
                  >
                    <option value="">Select...</option>
                    {ppeCategories.map((cat) => (
                      <option key={cat.id} value={cat.option_value}>{cat.option_value}</option>
                    ))}
                  </select>
                  {errors.lines?.[index]?.category && (
                    <p className="error-message">{errors.lines[index]?.category?.message}</p>
                  )}
                </div>

                <div className="form-group">
                  <label>Condition</label>
                  <select className="form-input" {...register(`lines.${index}.condition`)}>
                    <option value="Compliant">Compliant</option>
                    <option value="Damaged">Damaged</option>
                    <option value="Quarantined">Quarantined</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Quantity Checked</label>
                  <input
                    type="number"
                    className={`form-input ${errors.lines?.[index]?.quantity ? 'input-error' : ''}`}
                    {...register(`lines.${index}.quantity`, { valueAsNumber: true })}
                  />
                  {errors.lines?.[index]?.quantity && (
                    <p className="error-message">{errors.lines[index]?.quantity?.message}</p>
                  )}
                </div>

                <div className="form-group">
                  <label>Qty Non-Compliant</label>
                  <input
                    type="number"
                    className={`form-input ${errors.lines?.[index]?.nonCompliant ? 'input-error' : ''}`}
                    {...register(`lines.${index}.nonCompliant`, { valueAsNumber: true })}
                  />
                  {errors.lines?.[index]?.nonCompliant && (
                    <p className="error-message">{errors.lines[index]?.nonCompliant?.message}</p>
                  )}
                </div>

                <div className="form-group span-2">
                  <label>Action Taken</label>
                  <input type="text" className="form-input" placeholder="e.g., Removed 2 harnesses from service" {...register(`lines.${index}.action`)} />
                </div>

                <div className="form-group span-2">
                  <label>Notes</label>
                  <input type="text" className="form-input" placeholder="e.g., Stitching torn on left strap" {...register(`lines.${index}.notes`)} />
                </div>
              </div>

              <div className="finding-footer">
                <div></div>
                <div>
                  <input
                    type="file"
                    id={`ppe-photo-${field.id}`}
                    className="hidden-input"
                    onChange={(e) =>
                      setFiles(prev => ({ ...prev, [field.id]: e.target.files ? e.target.files[0] : null }))
                    }
                  />
                  <label htmlFor={`ppe-photo-${field.id}`} className="file-upload-label">
                    <Paperclip size={14} /> {files[field.id]?.name || 'Attach Photo of Damaged PPE'}
                  </label>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="form-group mt-32">
          <label>Overall Notes</label>
          <textarea className="form-input" rows={3} placeholder="Summary of the check..." {...register('overallNotes')}></textarea>
        </div>

        <div className="sticky-action-bar">
          <Link to="/ppe-checks" className="btn-secondary">Cancel</Link>
          <button type="submit" className="btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save Check'}
          </button>
        </div>
      </form>
    </div>
  );
}