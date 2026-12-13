// src/pages/LogInspection.tsx
import { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Plus, Trash2, Paperclip, Check } from 'lucide-react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '../lib/supabase';
import {
  inspectionNewSchema,
  type InspectionNewFormInput,
  type InspectionNewFormValues,
} from '../lib/schemas/inspectionNew.schema';
import '../styles/Forms.css';
import '../styles/LogInspection.css';

// ============================================================
// Types
// ============================================================
interface SiteOption { id: string; name: string; }
interface DropdownOption { id: string; option_value: string; }
interface TemplateOption { id: string; template_name: string; inspection_type: string; }
interface TemplateItem {
  id: string;
  item_order: number;
  question_text: string;
  question_type: string;
  is_required: boolean;
}


// ============================================================
// Helpers
// ============================================================
const today = () => new Date().toISOString().split('T')[0];
const nowTime = () => new Date().toTimeString().slice(0, 5);
const plusDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().split('T')[0];
};

// ============================================================
// Component
// ============================================================
export default function LogInspection() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const prefillEquipment = searchParams.get('equipment');
  const prefillSite = searchParams.get('site');

  // Stable inspection ID generated up-front (Q5=A — client-generated UUID)
  const inspectionIdRef = useRef<string>(crypto.randomUUID());
  const inspectionId = inspectionIdRef.current;

  // ---- Lookup data ----
  const [sitesList, setSitesList] = useState<SiteOption[]>([]);
  const [inspectionTypes, setInspectionTypes] = useState<DropdownOption[]>([]);
  const [findingTypes, setFindingTypes] = useState<DropdownOption[]>([]);
  const [priorityOptions, setPriorityOptions] = useState<DropdownOption[]>([]);
  const [templates, setTemplates] = useState<TemplateOption[]>([]);

  // ---- Loading of template items ----
  const [loadingItems, setLoadingItems] = useState(false);

  // ---- File side-state ----
  // responsePhotos: responseLocalId -> { photoLocalId -> File }
  const [responseFiles, setResponseFiles] = useState<Record<number, Record<number, File | null>>>({});
  // findingPhotos: findingLocalId -> { photoLocalId -> File }
  const [findingFiles, setFindingFiles] = useState<Record<number, Record<number, File | null>>>({});

  // ---- Immediate CAPA state ----
  const [capaCreatingFor, setCapaCreatingFor] = useState<number | 'finding' | 'level' | null>(null);
  // We track which CAPA UI panels are open (per response index, per finding index, and inspection-level)
  const [openCapaPanel, setOpenCapaPanel] = useState<string | null>(null); // "response:<localId>" | "finding:<localId>" | "level"

  // ============================================================
  // Form
  // ============================================================
  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<InspectionNewFormInput, unknown, InspectionNewFormValues>({
    resolver: zodResolver(inspectionNewSchema),
    defaultValues: {
      inspectorName: '',
      inspectorRole: '',
      inspectorContact: '',
      inspectionType: prefillEquipment ? 'Plant & Equipment' : '',
      templateId: '',
      site: prefillSite || '',
      area: '',
      date: today(),
      time: nowTime(),
      weather: '',
      responses: [],
      findings: [],
      overallNotes: prefillEquipment ? `Inspection for: ${prefillEquipment}` : '',
      inspectionLevelCapaId: '',
    },
  });

  const {
    fields: findingFields,
    append: appendFinding,
    remove: removeFinding,
  } = useFieldArray({ control, name: 'findings' });

  const inspectionType = watch('inspectionType');
  const templateId = watch('templateId');

  // ============================================================
  // Fetch lookups
  // ============================================================
  useEffect(() => {
    const fetchLookups = async () => {
      const [{ data: sites }, { data: types }, { data: ftypes }, { data: priorities }] = await Promise.all([
        supabase.from('sites').select('id, name').eq('status', 'active').order('name'),
        supabase.from('dropdown_options').select('id, option_value').eq('category', 'inspection_type').order('option_value'),
        supabase.from('dropdown_options').select('id, option_value').eq('category', 'finding_type').order('option_value'),
        supabase.from('dropdown_options').select('id, option_value').eq('category', 'capa_priority').order('option_value'),
      ]);
      if (sites) setSitesList(sites);
      if (types) setInspectionTypes(types);
      if (ftypes) setFindingTypes(ftypes);
      if (priorities) setPriorityOptions(priorities);
    };
    fetchLookups();
  }, []);

  // Fetch templates when inspection type changes
  useEffect(() => {
    if (!inspectionType) { setTemplates([]); setValue('templateId', ''); return; }
    const fetchTemplates = async () => {
      const { data } = await supabase
        .from('checklist_templates')
        .select('id, template_name, inspection_type')
        .eq('inspection_type', inspectionType)
        .eq('is_active', true)
        .order('template_name');
      const list = data || [];
      setTemplates(list);
      // Q2=A: auto-pick if exactly one
      if (list.length === 1) {
        setValue('templateId', list[0].id);
      } else {
        setValue('templateId', '');
        setValue('responses', []);
      }
    };
    fetchTemplates();
  }, [inspectionType, setValue]);

  // Load template items when templateId changes
  useEffect(() => {
    if (!templateId) { setValue('responses', []); return; }
    const fetchItems = async () => {
      setLoadingItems(true);
      const { data } = await supabase
        .from('checklist_template_items')
        .select('*')
        .eq('template_id', templateId)
        .order('item_order');
      const items = (data || []) as TemplateItem[];
      const responses = items.map((it) => ({
        id: Date.now() + Math.floor(Math.random() * 100000),
        item_order: it.item_order,
        question_text: it.question_text,
        question_type: it.question_type as any,
        is_required: it.is_required || false,
        answer: '',
        notes: '',
        capa_id: '',
        photos: [],
      }));
      setValue('responses', responses);
      setResponseFiles({});
      setLoadingItems(false);
    };
    fetchItems();
  }, [templateId, setValue]);

  const responses = watch('responses') || [];

  // ============================================================
  // Immediate CAPA creation
  // ============================================================
  const createCapa = async (payload: {
    title: string;
    description: string;
    priority: string;
    sourceItemKey?: string | null;
    sourceId: string;
  }): Promise<string | null> => {
    const { data, error } = await supabase
      .from('capa_actions')
      .insert([{
        action_title: payload.title,
        description: payload.description,
        source_type: 'Inspection',
        source_module: 'Inspections',
        source_id: inspectionId,
        source_item_key: payload.sourceItemKey || null,
        source_reference: null,               // will be null until inspection is saved
        action_type: 'Corrective',
        priority: payload.priority,
        owner: 'Unassigned',
        due_date: plusDays(7),
        date_raised: today(),
        status: 'open',
      }])
      .select()
      .single();
    if (error) {
      alert('Failed to create CAPA: ' + error.message);
      return null;
    }
    return data.id;
  };

  const handleCreateResponseCapa = async (idx: number, priority: string) => {
    const r = responses[idx];
    setCapaCreatingFor(idx);
    const id = await createCapa({
      title: `Inspection Failed: ${r.question_text}`,
      description: `Inspection checklist item failed.\n\nQuestion: ${r.question_text}\nAnswer: ${r.answer}`,
      priority,
      sourceItemKey: String(r.item_order),
      sourceId: inspectionId,
    });
    setCapaCreatingFor(null);
    if (id) {
      setValue(`responses.${idx}.capa_id`, id);
      setOpenCapaPanel(null);
    }
  };

  const handleCreateFindingCapa = async (idx: number, priority: string) => {
    setCapaCreatingFor('finding');
    const findingValue = (watch('findings') || [])[idx];
    const id = await createCapa({
      title: `Inspection Finding: ${findingValue?.findingType || 'General'}`,
      description: findingValue?.description || 'Inspection finding requires corrective action.',
      priority,
      sourceItemKey: null,
      sourceId: inspectionId,
    });
    setCapaCreatingFor(null);
    if (id) {
      setValue(`findings.${idx}.capa_id`, id);
      setOpenCapaPanel(null);
    }
  };

  const handleCreateInspectionCapa = async (priority: string) => {
    setCapaCreatingFor('level');
    const id = await createCapa({
      title: 'Inspection-level CAPA',
      description: `CAPA raised at inspection level.`,
      priority,
      sourceItemKey: null,
      sourceId: inspectionId,
    });
    setCapaCreatingFor(null);
    if (id) {
      setValue('inspectionLevelCapaId', id);
      setOpenCapaPanel(null);
    }
  };

  // ============================================================
  // Submit
  // ============================================================
  const onSubmit = async (values: InspectionNewFormValues) => {
    try {
      // 1. Insert inspection with the pre-generated ID
      const { error: inspError } = await supabase.from('inspections').insert([{
        id: inspectionId,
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
        template_id: values.templateId || null,
        checklist_snapshot: null,   // Q: keep null per Flag 2 decision
        inspection_level_capa_id: values.inspectionLevelCapaId || null,
      }]);
      if (inspError) throw inspError;

      // 2. Insert checklist responses + photos
      if (values.responses.length > 0) {
        const responseRows = values.responses.map((r) => ({
          inspection_id: inspectionId,
          item_order: r.item_order,
          question_text: r.question_text,
          question_type: r.question_type,
          answer: r.answer ?? null,
          notes: r.notes ?? null,
          is_required: r.is_required,
          capa_id: r.capa_id || null,
        }));
        const { data: savedResponses, error: respError } = await supabase
          .from('inspection_checklist_responses')
          .insert(responseRows)
          .select();
        if (respError) throw respError;

        // Insert photos per response (match saved responses by item_order since order preserved)
        if (savedResponses) {
          for (let i = 0; i < values.responses.length; i++) {
            const localResponse = values.responses[i];
            const savedRow = savedResponses[i]; // same order as insert array
            const filesForResponse = responseFiles[localResponse.id] || {};
            const photoRows = [];
            for (const photo of localResponse.photos) {
              const file = filesForResponse[photo.id];
              if (!file) continue;
              const fileName = `insp-response-${savedRow.id}-${Date.now()}-${Math.random()}.${file.name.split('.').pop()}`;
              const { error: upErr } = await supabase.storage.from('inspection-photos').upload(fileName, file);
              if (upErr) throw upErr;
              const { data: pub } = supabase.storage.from('inspection-photos').getPublicUrl(fileName);
              photoRows.push({
                response_id: savedRow.id,
                photo_url: pub.publicUrl,
                caption: photo.caption || null,
              });
            }
            if (photoRows.length > 0) {
              const { error: phErr } = await supabase.from('inspection_response_photos').insert(photoRows);
              if (phErr) throw phErr;
            }
          }
        }
      }

      // 3. Insert findings + photos
      for (let i = 0; i < values.findings.length; i++) {
        const f = values.findings[i];
        const { data: savedFinding, error: findErr } = await supabase
          .from('inspection_findings')
          .insert([{
            inspection_id: inspectionId,
            finding_type: f.findingType,
            description: f.description,
            severity: f.severity,
            immediate_action: f.immediateAction ?? null,
            requires_capa: f.requiresCapa,
            capa_id: f.capa_id || null,
          }])
          .select()
          .single();
        if (findErr) throw findErr;

        const filesForFinding = findingFiles[f.id] || {};
        for (const photo of f.photos) {
          const file = filesForFinding[photo.id];
          if (!file) continue;
          const fileName = `finding-${savedFinding.id}-${Date.now()}-${Math.random()}.${file.name.split('.').pop()}`;
          const { error: upErr } = await supabase.storage.from('inspection-photos').upload(fileName, file);
          if (upErr) throw upErr;
          const { data: pub } = supabase.storage.from('inspection-photos').getPublicUrl(fileName);
          await supabase.from('inspection_finding_photos').insert([{
            finding_id: savedFinding.id,
            photo_url: pub.publicUrl,
            caption: photo.caption || null,
          }]);
        }
      }

      alert('Inspection saved successfully!');
      navigate(`/inspections/${inspectionId}`);
    } catch (err: any) {
      alert('Error saving inspection: ' + err.message);
    }
  };

  // ============================================================
  // Photo helpers
  // ============================================================
  const addResponsePhoto = (responseLocalId: number, responseIdx: number) => {
    const newId = Date.now() + Math.floor(Math.random() * 100000);
    const currentPhotos = (watch(`responses.${responseIdx}.photos`) || []) as any[];
    setValue(`responses.${responseIdx}.photos`, [...currentPhotos, { id: newId, caption: '' }]);
    setResponseFiles((prev) => ({
      ...prev,
      [responseLocalId]: { ...(prev[responseLocalId] || {}), [newId]: null },
    }));
  };

  const removeResponsePhoto = (responseLocalId: number, responseIdx: number, photoIdx: number) => {
    const currentPhotos = (watch(`responses.${responseIdx}.photos`) || []) as any[];
    const removed = currentPhotos[photoIdx];
    setValue(`responses.${responseIdx}.photos`, currentPhotos.filter((_, i) => i !== photoIdx));
    if (removed) {
      setResponseFiles((prev) => {
        const next = { ...prev };
        if (next[responseLocalId]) {
          delete next[responseLocalId][removed.id];
        }
        return next;
      });
    }
  };

  const setResponsePhotoFile = (responseLocalId: number, photoId: number, file: File | null) => {
    setResponseFiles((prev) => ({
      ...prev,
      [responseLocalId]: { ...(prev[responseLocalId] || {}), [photoId]: file },
    }));
  };

  const addFindingPhoto = (findingLocalId: number, findingIdx: number) => {
    const newId = Date.now() + Math.floor(Math.random() * 100000);
    const currentPhotos = (watch(`findings.${findingIdx}.photos`) || []) as any[];
    setValue(`findings.${findingIdx}.photos`, [...currentPhotos, { id: newId, caption: '' }]);
    setFindingFiles((prev) => ({
      ...prev,
      [findingLocalId]: { ...(prev[findingLocalId] || {}), [newId]: null },
    }));
  };

  const removeFindingPhoto = (findingLocalId: number, findingIdx: number, photoIdx: number) => {
    const currentPhotos = (watch(`findings.${findingIdx}.photos`) || []) as any[];
    const removed = currentPhotos[photoIdx];
    setValue(`findings.${findingIdx}.photos`, currentPhotos.filter((_, i) => i !== photoIdx));
    if (removed) {
      setFindingFiles((prev) => {
        const next = { ...prev };
        if (next[findingLocalId]) {
          delete next[findingLocalId][removed.id];
        }
        return next;
      });
    }
  };

  const setFindingPhotoFile = (findingLocalId: number, photoId: number, file: File | null) => {
    setFindingFiles((prev) => ({
      ...prev,
      [findingLocalId]: { ...(prev[findingLocalId] || {}), [photoId]: file },
    }));
  };

  // ============================================================
  // Render helpers
  // ============================================================
  const openCapa = (key: string) => setOpenCapaPanel(key);
  const closeCapa = () => setOpenCapaPanel(null);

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

      <form onSubmit={handleSubmit(onSubmit)} noValidate>

        {/* ---------- SECTION 1: Inspector + Details ---------- */}
        <div className="form-card mb-24">
          <h3 className="form-section-title">1. Inspector Details</h3>
          <div className="form-grid">
            <div className="form-group">
              <label>Inspector Name *</label>
              <input
                type="text"
                className={`form-input ${errors.inspectorName ? 'input-error' : ''}`}
                {...register('inspectorName')}
              />
              {errors.inspectorName && <p className="error-message">{errors.inspectorName.message}</p>}
            </div>
            <div className="form-group">
              <label>Inspector Role / Company</label>
              <input type="text" className="form-input" {...register('inspectorRole')} />
            </div>
            <div className="form-group">
              <label>Inspector Contact</label>
              <input
                type="tel"
                className={`form-input ${errors.inspectorContact ? 'input-error' : ''}`}
                {...register('inspectorContact')}
              />
              {errors.inspectorContact && <p className="error-message">{errors.inspectorContact.message}</p>}
            </div>
            <div className="form-group">
              <label>Date *</label>
              <input type="date" className={`form-input ${errors.date ? 'input-error' : ''}`} {...register('date')} />
              {errors.date && <p className="error-message">{errors.date.message}</p>}
            </div>
            <div className="form-group">
              <label>Time *</label>
              <input type="time" className={`form-input ${errors.time ? 'input-error' : ''}`} {...register('time')} />
              {errors.time && <p className="error-message">{errors.time.message}</p>}
            </div>
          </div>

          <h3 className="form-section-title mt-32">2. Inspection Details</h3>
          <div className="form-grid">
            <div className="form-group">
              <label>Inspection Type *</label>
              <select className={`form-input ${errors.inspectionType ? 'input-error' : ''}`} {...register('inspectionType')}>
                <option value="">Select Type...</option>
                {inspectionTypes.map((t) => <option key={t.id} value={t.option_value}>{t.option_value}</option>)}
              </select>
              {errors.inspectionType && <p className="error-message">{errors.inspectionType.message}</p>}
            </div>
            <div className="form-group">
              <label>Checklist Template {templates.length > 1 && '*'}</label>
              <select className="form-input" {...register('templateId')}>
                <option value="">{templates.length === 0 ? 'No templates available — free-form inspection' : 'Select Template...'}</option>
                {templates.map((t) => <option key={t.id} value={t.id}>{t.template_name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Site *</label>
              <select className={`form-input ${errors.site ? 'input-error' : ''}`} {...register('site')}>
                <option value="">Select Site...</option>
                {sitesList.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
              </select>
              {errors.site && <p className="error-message">{errors.site.message}</p>}
            </div>
            <div className="form-group">
              <label>Area / Location</label>
              <input type="text" className="form-input" {...register('area')} />
            </div>
            <div className="form-group">
              <label>Weather</label>
              <input type="text" className="form-input" {...register('weather')} />
            </div>
          </div>
        </div>

        {/* ---------- SECTION 2: Checklist ---------- */}
        {templateId && (
          <div className="form-card mb-24">
            <h3 className="form-section-title">3. Checklist ({responses.length} questions)</h3>

            {loadingItems ? (
              <p className="loading-state">Loading questions...</p>
            ) : responses.length === 0 ? (
              <p className="no-findings">This template has no questions yet.</p>
            ) : (
              <div className="checklist-responses">
                {responses.map((r, idx) => {
                  const capaKey = `response:${r.id}`;
                  const isCapaOpen = openCapaPanel === capaKey;
                  const hasCapa = !!r.capa_id;
                  const answerError = errors.responses?.[idx]?.answer;
                  const isNegative = (r.question_type === 'yes_no' && r.answer === 'No') || (r.question_type === 'pass_fail' && r.answer === 'Fail');

                  return (
                    <div key={r.id} className="checklist-response-row">
                      <div className="checklist-response-header">
                        <div className="checklist-response-question">
                          <span className="checklist-response-num">{idx + 1}.</span>
                          <span>{r.question_text}</span>
                          {r.is_required && <span className="checklist-required-star">*</span>}
                        </div>
                      </div>

                      <div className="checklist-response-answer">
                        {/* Yes/No */}
                        {r.question_type === 'yes_no' && (
                          <div className="answer-radio-group">
                            <label><input type="radio" value="Yes" {...register(`responses.${idx}.answer`)} /> Yes</label>
                            <label><input type="radio" value="No" {...register(`responses.${idx}.answer`)} /> No</label>
                          </div>
                        )}
                        {/* Pass/Fail/N/A */}
                        {r.question_type === 'pass_fail' && (
                          <div className="answer-radio-group">
                            <label><input type="radio" value="Pass" {...register(`responses.${idx}.answer`)} /> Pass</label>
                            <label><input type="radio" value="Fail" {...register(`responses.${idx}.answer`)} /> Fail</label>
                            <label><input type="radio" value="N/A" {...register(`responses.${idx}.answer`)} /> N/A</label>
                          </div>
                        )}
                        {/* Rating 1–5 */}
                        {r.question_type === 'rating' && (
                          <select className="form-input" {...register(`responses.${idx}.answer`)}>
                            <option value="">Select rating...</option>
                            <option value="1">1</option>
                            <option value="2">2</option>
                            <option value="3">3</option>
                            <option value="4">4</option>
                            <option value="5">5</option>
                          </select>
                        )}
                        {/* Numeric */}
                        {r.question_type === 'numeric' && (
                          <input type="number" className="form-input" {...register(`responses.${idx}.answer`)} />
                        )}
                        {/* Text */}
                        {r.question_type === 'text' && (
                          <input type="text" className="form-input" {...register(`responses.${idx}.answer`)} />
                        )}
                      </div>
                      {answerError && <p className="error-message">{answerError.message}</p>}

                      <div className="checklist-response-notes">
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Notes (optional)"
                          {...register(`responses.${idx}.notes`)}
                        />
                      </div>

                      {/* Photos per response */}
                      <div className="checklist-response-photos">
                        {(r.photos || []).map((photo: any, pIdx: number) => (
                          <div key={photo.id} className="checklist-photo-row">
                            <input
                              type="file"
                              id={`resp-photo-${r.id}-${photo.id}`}
                              className="hidden-input"
                              onChange={(e) => setResponsePhotoFile(r.id, photo.id, e.target.files?.[0] || null)}
                            />
                            <label htmlFor={`resp-photo-${r.id}-${photo.id}`} className="file-upload-label checklist-photo-label">
                              <Paperclip size={14} /> {responseFiles[r.id]?.[photo.id]?.name || 'Select Photo'}
                            </label>
                            <input
                              type="text"
                              className="form-input checklist-photo-caption"
                              placeholder="Caption"
                              {...register(`responses.${idx}.photos.${pIdx}.caption`)}
                            />
                            <button type="button" onClick={() => removeResponsePhoto(r.id, idx, pIdx)} className="btn-icon danger">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        ))}
                        <button type="button" onClick={() => addResponsePhoto(r.id, idx)} className="btn-secondary btn-small">
                          <Plus size={14} /> Add Photo
                        </button>
                      </div>

                      {/* CAPA prompt for failed yes_no/pass_fail */}
                      {isNegative && (
                        <div className="checklist-capa-prompt">
                          {!hasCapa && !isCapaOpen && (
                            <button type="button" className="btn-secondary btn-small" onClick={() => openCapa(capaKey)}>
                              Raise CAPA for this item
                            </button>
                          )}
                          {!hasCapa && isCapaOpen && (
                            <CapaInlineForm
                              defaultTitle={`Inspection Failed: ${r.question_text}`}
                              defaultDescription={`Question: ${r.question_text}\nAnswer: ${r.answer}`}
                              priorityOptions={priorityOptions}
                              loading={capaCreatingFor === idx}
                              onCancel={closeCapa}
                              onSubmit={(priority) => handleCreateResponseCapa(idx, priority)}
                            />
                          )}
                          {hasCapa && (
                            <span className="capa-created-badge"><Check size={14} /> CAPA created</span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ---------- SECTION 3: Findings ---------- */}
        <div className="form-card mb-24">
          <div className="findings-header">
            <div>
              <h3 className="form-section-title">4. Findings (Free-Form)</h3>
              <p>Record any observations, defects, or issues not covered by the checklist.</p>
            </div>
            <button
              type="button"
              onClick={() => appendFinding({
                id: Date.now(),
                findingType: '',
                description: '',
                severity: 'Medium',
                immediateAction: '',
                requiresCapa: false,
                capa_id: '',
                photos: [],
              })}
              className="btn-primary btn-small"
            >
              <Plus size={16} /> Add Finding
            </button>
          </div>

          {findingFields.length === 0 && <p className="no-findings">No findings added.</p>}

          {findingFields.map((field, idx) => {
            const capaKey = `finding:${field.id}`;
            const isCapaOpen = openCapaPanel === capaKey;
            const f = (watch('findings') || [])[idx];
            const hasCapa = !!f?.capa_id;

            return (
              <div key={field.id} className="finding-card">
                <div className="finding-card-header">
                  <h4>Finding #{idx + 1}</h4>
                  <button type="button" onClick={() => removeFinding(idx)} className="btn-icon danger">
                    <Trash2 size={16} />
                  </button>
                </div>

                <div className="form-grid">
                  <div className="form-group">
                    <label>Finding Type *</label>
                    <select className={`form-input ${errors.findings?.[idx]?.findingType ? 'input-error' : ''}`} {...register(`findings.${idx}.findingType`)}>
                      <option value="">Select...</option>
                      {findingTypes.map((t) => <option key={t.id} value={t.option_value}>{t.option_value}</option>)}
                    </select>
                    {errors.findings?.[idx]?.findingType && <p className="error-message">{errors.findings[idx]?.findingType?.message}</p>}
                  </div>
                  <div className="form-group">
                    <label>Severity</label>
                    <select className="form-input" {...register(`findings.${idx}.severity`)}>
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                      <option value="Critical">Critical</option>
                      <option value="Catastrophic">Catastrophic</option>
                    </select>
                  </div>
                  <div className="form-group span-2">
                    <label>Description *</label>
                    <input
                      type="text"
                      className={`form-input ${errors.findings?.[idx]?.description ? 'input-error' : ''}`}
                      {...register(`findings.${idx}.description`)}
                    />
                    {errors.findings?.[idx]?.description && <p className="error-message">{errors.findings[idx]?.description?.message}</p>}
                  </div>
                  <div className="form-group span-2">
                    <label>Immediate Action</label>
                    <input type="text" className="form-input" {...register(`findings.${idx}.immediateAction`)} />
                  </div>
                </div>

                <div className="finding-footer">
                  <div className="checkbox-group">
                    <input type="checkbox" id={`req-capa-${field.id}`} {...register(`findings.${idx}.requiresCapa`)} />
                    <label htmlFor={`req-capa-${field.id}`}>Requires CAPA</label>
                  </div>
                </div>

                {/* Photos per finding */}
                <div className="finding-photos-section">
                  {(f?.photos || []).map((photo: any, pIdx: number) => (
                    <div key={photo.id} className="checklist-photo-row">
                      <input
                        type="file"
                        id={`finding-photo-${field.id}-${photo.id}`}
                        className="hidden-input"
                        onChange={(e) => setFindingPhotoFile(field.id, photo.id, e.target.files?.[0] || null)}
                      />
                      <label htmlFor={`finding-photo-${field.id}-${photo.id}`} className="file-upload-label checklist-photo-label">
                        <Paperclip size={14} /> {findingFiles[field.id]?.[photo.id]?.name || 'Select Photo'}
                      </label>
                      <input
                        type="text"
                        className="form-input checklist-photo-caption"
                        placeholder="Caption"
                        {...register(`findings.${idx}.photos.${pIdx}.caption`)}
                      />
                      <button type="button" onClick={() => removeFindingPhoto(field.id, idx, pIdx)} className="btn-icon danger">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                  <button type="button" onClick={() => addFindingPhoto(field.id, idx)} className="btn-secondary btn-small">
                    <Plus size={14} /> Add Photo
                  </button>
                </div>

                {/* CAPA prompt for findings */}
                {f?.requiresCapa && (
                  <div className="checklist-capa-prompt">
                    {!hasCapa && !isCapaOpen && (
                      <button type="button" className="btn-secondary btn-small" onClick={() => openCapa(capaKey)}>
                        Raise CAPA for this finding
                      </button>
                    )}
                    {!hasCapa && isCapaOpen && (
                      <CapaInlineForm
                        defaultTitle={`Inspection Finding: ${f.findingType}`}
                        defaultDescription={f.description || ''}
                        priorityOptions={priorityOptions}
                        loading={capaCreatingFor === 'finding'}
                        onCancel={closeCapa}
                        onSubmit={(priority) => handleCreateFindingCapa(idx, priority)}
                      />
                    )}
                    {hasCapa && <span className="capa-created-badge"><Check size={14} /> CAPA created</span>}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* ---------- SECTION 4: Wrap-up ---------- */}
        <div className="form-card">
          <h3 className="form-section-title">5. Overall Notes</h3>
          <div className="form-group">
            <textarea className="form-input" rows={3} {...register('overallNotes')}></textarea>
          </div>

          <h3 className="form-section-title mt-32">6. Inspection-level CAPA</h3>
          <div className="checklist-capa-prompt">
            {!watch('inspectionLevelCapaId') && openCapaPanel !== 'level' && (
              <button type="button" className="btn-secondary btn-small" onClick={() => openCapa('level')}>
                Raise inspection-level CAPA
              </button>
            )}
            {!watch('inspectionLevelCapaId') && openCapaPanel === 'level' && (
              <CapaInlineForm
                defaultTitle="Inspection-level CAPA"
                defaultDescription="CAPA raised at inspection level."
                priorityOptions={priorityOptions}
                loading={capaCreatingFor === 'level'}
                onCancel={closeCapa}
                onSubmit={handleCreateInspectionCapa}
              />
            )}
            {watch('inspectionLevelCapaId') && (
              <span className="capa-created-badge"><Check size={14} /> Inspection-level CAPA created</span>
            )}
          </div>

          <div className="sticky-action-bar">
            <Link to="/inspections" className="btn-secondary">Cancel</Link>
            <button type="submit" className="btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Inspection'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

// ============================================================
// Sub-component: Inline CAPA form
// ============================================================
function CapaInlineForm({
  defaultTitle,
  defaultDescription,
  priorityOptions,
  loading,
  onCancel,
  onSubmit,
}: {
  defaultTitle: string;
  defaultDescription: string;
  priorityOptions: DropdownOption[];
  loading: boolean;
  onCancel: () => void;
  onSubmit: (priority: string) => void;
}) {
  const [priority, setPriority] = useState('Medium');
  return (
    <div className="capa-inline-form">
      <div className="capa-inline-title">{defaultTitle}</div>
      <div className="capa-inline-description">{defaultDescription}</div>
      <div className="capa-inline-fields">
        <div className="form-group">
          <label>Priority</label>
          <select className="form-input" value={priority} onChange={(e) => setPriority(e.target.value)}>
            {priorityOptions.length === 0 ? (
              <>
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </>
            ) : (
              priorityOptions.map(p => <option key={p.id} value={p.option_value}>{p.option_value}</option>)
            )}
          </select>
        </div>
      </div>
      <div className="capa-inline-actions">
        <button type="button" className="btn-secondary btn-small" onClick={onCancel} disabled={loading}>Cancel</button>
        <button type="button" className="btn-primary btn-small" onClick={() => onSubmit(priority)} disabled={loading}>
          {loading ? 'Creating...' : 'Create CAPA'}
        </button>
      </div>
    </div>
  );
}
