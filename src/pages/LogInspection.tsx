// src/pages/LogInspection.tsx
import { useState, useEffect } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '../lib/supabase';
import FindingCard from '../components/inspectionFindings/FindingCard';
import { inspectionSchema, type InspectionFormInput, type InspectionFormValues } from '../lib/schemas/inspection.schema';
import '../styles/Forms.css';
import '../styles/LogInspection.css';

const emptyFinding = () => ({
  id: Date.now(),
  findingType: '',
  severity: 'Medium' as const,
  description: '',
  immediateAction: '',
  requiresCapa: false,
  photos: [],
});

export default function LogInspection() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const prefillEquipment = searchParams.get('equipment');
  const prefillSite = searchParams.get('site');

  const [sitesList, setSitesList] = useState<{ id: string, name: string }[]>([]);
  const [inspectionTypes, setInspectionTypes] = useState<{ id: string, option_value: string }[]>([]);
  const [findingTypes, setFindingTypes] = useState<{ id: string, option_value: string }[]>([]);
  const [files, setFiles] = useState<Record<number, File | null>>({});

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<InspectionFormInput, unknown, InspectionFormValues>({
    resolver: zodResolver(inspectionSchema),
    defaultValues: {
      inspectorName: '',
      inspectorRole: '',
      inspectorContact: '',
      date: new Date().toISOString().split('T')[0],
      time: new Date().toTimeString().slice(0, 5),
      inspectionType: prefillEquipment ? 'Plant & Equipment' : '',
      site: prefillSite || '',
      area: '',
      weather: '',
      overallNotes: prefillEquipment ? `Inspection for: ${prefillEquipment}` : '',
      findings: [],
    },
  });

  const {
    fields: findingFields,
    append: appendFinding,
    remove: removeFinding,
  } = useFieldArray({ control, name: 'findings' });

  useEffect(() => {
    const fetchData = async () => {
      const { data: sitesData } = await supabase.from('sites').select('id, name').eq('status', 'active');
      if (sitesData) setSitesList(sitesData);

      const { data: typeData } = await supabase
        .from('dropdown_options')
        .select('id, option_value')
        .eq('category', 'inspection_type')
        .order('option_value');
      if (typeData) setInspectionTypes(typeData);

      const { data: fTypeData } = await supabase
        .from('dropdown_options')
        .select('id, option_value')
        .eq('category', 'finding_type')
        .order('option_value');
      if (fTypeData) setFindingTypes(fTypeData);
    };
    fetchData();
  }, []);

  const onSubmit = async (values: InspectionFormValues) => {
    try {
      const { data: inspectionData, error: inspectionError } = await supabase
        .from('inspections')
        .insert([{
          inspection_type: values.inspectionType,
          site: values.site,
          area: values.area ?? null,
          date: values.date,
          time: values.time,
          weather: values.weather ?? null,
          overall_notes: values.overallNotes ?? null,
          inspector_name: values.inspectorName,
          inspector_role: values.inspectorRole ?? null,
          inspector_contact: values.inspectorContact ?? null,
        }])
        .select()
        .single();

      if (inspectionError) throw inspectionError;

      // Save findings + photos + CAPA
      for (const finding of values.findings) {
        const { data: savedFinding, error: findingError } = await supabase
          .from('inspection_findings')
          .insert([{
            inspection_id: inspectionData.id,
            finding_type: finding.findingType,
            description: finding.description,
            severity: finding.severity,
            immediate_action: finding.immediateAction ?? null,
            requires_capa: finding.requiresCapa,
          }])
          .select()
          .single();

        if (findingError) throw findingError;

        // Save photos for this finding
        if (finding.photos.length > 0) {
          for (const photo of finding.photos) {
            const file = files[photo.id];
            if (file) {
              const fileExt = file.name.split('.').pop();
              const fileName = `finding-${savedFinding.id}-${Date.now()}-${Math.random()}.${fileExt}`;
              const { error: uploadError } = await supabase.storage.from('inspection-photos').upload(fileName, file);
              if (uploadError) throw uploadError;
              const { data: urlData } = supabase.storage.from('inspection-photos').getPublicUrl(fileName);

              await supabase.from('inspection_finding_photos').insert([{
                finding_id: savedFinding.id,
                photo_url: urlData.publicUrl,
                caption: photo.caption ?? '',
              }]);
            }
          }
        }

        // Auto-generate CAPA if required
        if (finding.requiresCapa) {
          const { error: capaError } = await supabase.from('capa_actions').insert([{
            action_title: `Inspection Finding: ${finding.findingType}`,
            description: finding.description,
            source_type: 'Inspection Finding',
            source_reference: `INS-${String(inspectionData.inspection_number).padStart(4, '0')}`,
            action_type: 'Corrective',
            priority: finding.severity,
            owner: 'Unassigned',
            due_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
            status: 'open',
          }]);

          if (capaError) {
            console.error('CAPA creation failed:', capaError);
            alert('Inspection saved, but CAPA creation failed: ' + capaError.message);
          }
        }
      }

      alert('Inspection saved successfully!');
      navigate('/inspections');
    } catch (error: any) {
      alert('Error saving inspection: ' + error.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div className="header-left">
          <Link to="/inspections" className="back-link"><ArrowLeft size={24} /></Link>
          <div>
            <h1>Log New Inspection</h1>
            <p className="page-subtitle">Record a site walk or specific inspection.</p>
          </div>
        </div>
      </div>

      <form className="form-card" onSubmit={handleSubmit(onSubmit)} noValidate>
        <h3 className="form-section-title">1. Inspector Details</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Inspector Name *</label>
            <input
              type="text"
              className={`form-input ${errors.inspectorName ? 'input-error' : ''}`}
              placeholder="Who is doing the inspection?"
              {...register('inspectorName')}
            />
            {errors.inspectorName && <p className="error-message">{errors.inspectorName.message}</p>}
          </div>

          <div className="form-group">
            <label>Inspector Role / Company</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g., HSE Manager - BuildCorp"
              {...register('inspectorRole')}
            />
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

          <div className="form-group">
            <label>Time *</label>
            <input
              type="time"
              className={`form-input ${errors.time ? 'input-error' : ''}`}
              {...register('time')}
            />
            {errors.time && <p className="error-message">{errors.time.message}</p>}
          </div>
        </div>

        <h3 className="form-section-title mt-32">2. Inspection Details</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Inspection Type *</label>
            <select
              className={`form-input ${errors.inspectionType ? 'input-error' : ''}`}
              {...register('inspectionType')}
            >
              <option value="">Select Type...</option>
              {inspectionTypes.map((t) => (
                <option key={t.id} value={t.option_value}>{t.option_value}</option>
              ))}
            </select>
            {errors.inspectionType && <p className="error-message">{errors.inspectionType.message}</p>}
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
            <label>Area / Location Detail</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g., Level 3 - East wing"
              {...register('area')}
            />
          </div>

          <div className="form-group">
            <label>Weather</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g., Sunny, Rainy"
              {...register('weather')}
            />
          </div>
        </div>

        <div className="findings-container mt-32">
          <div className="findings-header">
            <div>
              <h3>3. Findings</h3>
              <p>Add any hazards, defects, or issues found during the inspection.</p>
            </div>
            <button
              type="button"
              onClick={() => appendFinding(emptyFinding())}
              className="btn-primary btn-small"
            >
              <Plus size={16} /> Add Finding
            </button>
          </div>

          {findingFields.length === 0 && (
            <p className="no-findings">No findings added. This means a clean inspection!</p>
          )}

          {findingFields.map((field, index) => (
            <FindingCard
              key={field.id}
              index={index}
              control={control}
              register={register}
              errors={errors}
              findingTypes={findingTypes}
              files={files}
              setFiles={setFiles}
              onRemove={removeFinding}
            />
          ))}
        </div>

        <h3 className="form-section-title mt-32">4. Overall Notes</h3>
        <div className="form-group">
          <textarea
            className="form-input"
            rows={3}
            placeholder="Summary of the walk..."
            {...register('overallNotes')}
          ></textarea>
        </div>

        <div className="sticky-action-bar">
          <Link to="/inspections" className="btn-secondary">Cancel</Link>
          <button type="submit" className="btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save Inspection'}
          </button>
        </div>
      </form>
    </div>
  );
}