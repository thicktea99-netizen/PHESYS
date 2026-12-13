// src/components/settings/ChecklistTemplateManager.tsx
import { useState, useEffect, useRef } from 'react';
import { Plus, Trash2, ArrowUp, ArrowDown, Check, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface Template {
  id: string;
  inspection_type: string;
  template_name: string;
  description: string | null;
  is_active: boolean;
}

interface TemplateItem {
  id: string;         // local-only for new items (Date.now()), DB uuid for existing
  db_id: string | null;
  item_order: number;
  question_text: string;
  question_type: string;
  is_required: boolean;
}

const QUESTION_TYPES = [
  { value: 'yes_no', label: 'Yes / No' },
  { value: 'pass_fail', label: 'Pass / Fail / N/A' },
  { value: 'rating', label: 'Rating (1-5)' },
  { value: 'numeric', label: 'Numeric' },
  { value: 'text', label: 'Text' },
];

export default function ChecklistTemplateManager() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [inspectionTypes, setInspectionTypes] = useState<{ id: string, option_value: string }[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);

  // Editing state
  const [editingMeta, setEditingMeta] = useState(false);
  const [metaForm, setMetaForm] = useState({ inspection_type: '', template_name: '', description: '' });

  // Items state for selected template
  const [items, setItems] = useState<TemplateItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [dirtyItems, setDirtyItems] = useState(false);
  const [savingItems, setSavingItems] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    fetchTemplates();
    fetchInspectionTypes();
  }, []);

  useEffect(() => {
    if (selectedTemplateId) {
      fetchItems(selectedTemplateId);
      const t = templates.find(t => t.id === selectedTemplateId);
      if (t) setMetaForm({ inspection_type: t.inspection_type, template_name: t.template_name, description: t.description || '' });
    } else {
      setItems([]);
    }
  }, [selectedTemplateId, templates]);

  const fetchTemplates = async () => {
    setLoadingTemplates(true);
    const { data } = await supabase
      .from('checklist_templates')
      .select('*')
      .order('inspection_type')
      .order('template_name');
    setTemplates(data || []);
    setLoadingTemplates(false);
  };

  const fetchInspectionTypes = async () => {
    const { data } = await supabase
      .from('dropdown_options')
      .select('id, option_value')
      .eq('category', 'inspection_type')
      .order('option_value');
    if (data) setInspectionTypes(data);
  };

  const fetchItems = async (templateId: string) => {
    setLoadingItems(true);
    const { data } = await supabase
      .from('checklist_template_items')
      .select('*')
      .eq('template_id', templateId)
      .order('item_order');
    const mapped: TemplateItem[] = (data || []).map(d => ({
      id: d.id,
      db_id: d.id,
      item_order: d.item_order,
      question_text: d.question_text,
      question_type: d.question_type,
      is_required: d.is_required || false,
    }));
    setItems(mapped);
    setDirtyItems(false);
    setLoadingItems(false);
  };

  const handleAddTemplate = async () => {
    if (!metaForm.inspection_type || !metaForm.template_name) {
      alert('Select inspection type and enter a template name.');
      return;
    }
    const { data, error } = await supabase
      .from('checklist_templates')
      .insert([{
        inspection_type: metaForm.inspection_type,
        template_name: metaForm.template_name,
        description: metaForm.description || null,
        is_active: true,
      }])
      .select()
      .single();
    if (error) { alert('Error: ' + error.message); return; }
    await fetchTemplates();
    setSelectedTemplateId(data.id);
    setEditingMeta(false);
    setMetaForm({ inspection_type: '', template_name: '', description: '' });
  };

  const handleUpdateTemplateMeta = async () => {
    if (!selectedTemplateId) return;
    const { error } = await supabase
      .from('checklist_templates')
      .update({
        inspection_type: metaForm.inspection_type,
        template_name: metaForm.template_name,
        description: metaForm.description || null,
      })
      .eq('id', selectedTemplateId);
    if (error) { alert('Error: ' + error.message); return; }
    await fetchTemplates();
    setEditingMeta(false);
  };

  const handleToggleActive = async (template: Template) => {
    await supabase.from('checklist_templates').update({ is_active: !template.is_active }).eq('id', template.id);
    fetchTemplates();
  };

  const handleDeleteTemplate = async (template: Template) => {
    if (!window.confirm(`Delete "${template.template_name}"? This will remove all its checklist items. Past inspections are unaffected (they keep their snapshot).`)) return;
    const { error } = await supabase.from('checklist_templates').delete().eq('id', template.id);
    if (error) { alert('Error: ' + error.message); return; }
    if (selectedTemplateId === template.id) setSelectedTemplateId(null);
    fetchTemplates();
  };

  // --- Item handlers ---
  const addItem = () => {
    const newItem: TemplateItem = {
      id: `new-${Date.now()}`,
      db_id: null,
      item_order: items.length + 1,
      question_text: '',
      question_type: 'yes_no',
      is_required: true,
    };
    const newIndex = items.length;
    setItems([...items, newItem]);
    setDirtyItems(true);
    setTimeout(() => {
      const el = inputRefs.current[newIndex];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus();
      }
    }, 50);
  };
  


  const updateItem = (index: number, field: keyof TemplateItem, value: any) => {
    setItems(items.map((it, i) => i === index ? { ...it, [field]: value } : it));
    setDirtyItems(true);
  };

  const removeItem = (index: number) => {
    const reordered = items.filter((_, i) => i !== index).map((it, i) => ({ ...it, item_order: i + 1 }));
    setItems(reordered);
    setDirtyItems(true);
  };

  const moveItem = (index: number, dir: 'up' | 'down') => {
    const target = dir === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setItems(copy.map((it, i) => ({ ...it, item_order: i + 1 })));
    setDirtyItems(true);
  };

  const saveItems = async () => {
    if (!selectedTemplateId) return;
    if (items.some(it => !it.question_text.trim())) {
      alert('Every question must have text.');
      return;
    }
    setSavingItems(true);
    try {
      // Delete all existing items for this template, then re-insert
      // (Simplest approach; IDs change but snapshots on inspections protect history)
      const { error: delErr } = await supabase
        .from('checklist_template_items')
        .delete()
        .eq('template_id', selectedTemplateId);
      if (delErr) throw delErr;

      if (items.length > 0) {
        const payload = items.map((it, i) => ({
          template_id: selectedTemplateId,
          item_order: i + 1,
          question_text: it.question_text.trim(),
          question_type: it.question_type,
          is_required: it.is_required,
        }));
        const { error: insErr } = await supabase.from('checklist_template_items').insert(payload);
        if (insErr) throw insErr;
      }

      await fetchItems(selectedTemplateId);
      setDirtyItems(false);
    } catch (err: any) {
      alert('Error saving items: ' + err.message);
    } finally {
      setSavingItems(false);
    }
  };

  return (
    <div className="checklist-manager-layout">
      {/* Left: templates list */}
      <div className="checklist-templates-list">
        <h3 className="form-section-title">Templates</h3>

        <div className="checklist-new-template">
          <select
            className="form-input"
            value={metaForm.inspection_type}
            onChange={(e) => setMetaForm({ ...metaForm, inspection_type: e.target.value })}
          >
            <option value="">Inspection Type...</option>
            {inspectionTypes.map(t => (
              <option key={t.id} value={t.option_value}>{t.option_value}</option>
            ))}
          </select>
          <input
            type="text"
            className="form-input"
            placeholder="Template name (e.g., Weekly)"
            value={metaForm.template_name}
            onChange={(e) => setMetaForm({ ...metaForm, template_name: e.target.value })}
          />
          <button className="btn-primary btn-small" onClick={handleAddTemplate}>
            <Plus size={14} /> Add Template
          </button>
        </div>

        {loadingTemplates ? (
          <p className="loading-state">Loading templates...</p>
        ) : templates.length === 0 ? (
          <p className="no-findings">No templates yet. Add one above.</p>
        ) : (
          <div className="checklist-template-items">
            {templates.map(t => (
              <div
                key={t.id}
                className={`checklist-template-row ${selectedTemplateId === t.id ? 'active' : ''} ${!t.is_active ? 'inactive' : ''}`}
                onClick={() => setSelectedTemplateId(t.id)}
              >
                <div className="checklist-template-row-content">
                  <div className="checklist-template-name">{t.template_name}</div>
                  <div className="checklist-template-type">{t.inspection_type}</div>
                </div>
                <div className="checklist-template-actions" onClick={(e) => e.stopPropagation()}>
                  <button
                    className="btn-icon"
                    title={t.is_active ? 'Deactivate' : 'Activate'}
                    onClick={() => handleToggleActive(t)}
                  >
                    {t.is_active ? <Check size={14} /> : <X size={14} />}
                  </button>
                  <button className="btn-icon danger" onClick={() => handleDeleteTemplate(t)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Right: items editor */}
      <div className="checklist-items-panel">
        {!selectedTemplateId ? (
          <p className="no-findings">Select a template to edit its questions.</p>
        ) : (
          <>
            <div className="checklist-items-header">
              <h3 className="form-section-title">
                {editingMeta ? 'Edit Template' : (templates.find(t => t.id === selectedTemplateId)?.template_name || '')}
              </h3>
              {!editingMeta ? (
                <button className="btn-secondary btn-small" onClick={() => setEditingMeta(true)}>Edit Metadata</button>
              ) : (
                <div className="checklist-meta-edit-actions">
                  <button className="btn-secondary btn-small" onClick={() => setEditingMeta(false)}>Cancel</button>
                  <button className="btn-primary btn-small" onClick={handleUpdateTemplateMeta}>Save</button>
                </div>
              )}
            </div>

            {editingMeta && (
              <div className="form-grid mb-16">
                <div className="form-group">
                  <label>Inspection Type</label>
                  <select
                    className="form-input"
                    value={metaForm.inspection_type}
                    onChange={(e) => setMetaForm({ ...metaForm, inspection_type: e.target.value })}
                  >
                    {inspectionTypes.map(t => (
                      <option key={t.id} value={t.option_value}>{t.option_value}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Template Name</label>
                  <input
                    type="text"
                    className="form-input"
                    value={metaForm.template_name}
                    onChange={(e) => setMetaForm({ ...metaForm, template_name: e.target.value })}
                  />
                </div>
                <div className="form-group span-2">
                  <label>Description</label>
                  <input
                    type="text"
                    className="form-input"
                    value={metaForm.description}
                    onChange={(e) => setMetaForm({ ...metaForm, description: e.target.value })}
                  />
                </div>
              </div>
            )}

            <div className="checklist-items-toolbar">
              <button className="btn-primary btn-small" onClick={addItem}>
                <Plus size={14} /> Add Question
              </button>
              {dirtyItems && (
                <button
                  className="btn-primary btn-small"
                  onClick={saveItems}
                  disabled={savingItems}
                >
                  {savingItems ? 'Saving...' : 'Save Changes'}
                </button>
              )}
            </div>

            {loadingItems ? (
              <p className="loading-state">Loading questions...</p>
            ) : items.length === 0 ? (
              <p className="no-findings">No questions yet. Add one above.</p>
            ) : (
              <div className="checklist-questions-list">
                {items.map((item, idx) => (
                  <div key={item.id} className="checklist-question-row">
                    <div className="checklist-question-order">{idx + 1}</div>
                    <div className="checklist-question-body">
                      <input

                        ref={(el) => { inputRefs.current[idx] = el; }}
                        type="text"
                        className="form-input"
                        placeholder="Question text..."
                        value={item.question_text}
                        onChange={(e) => updateItem(idx, 'question_text', e.target.value)}
                      />
                      

                      <div className="checklist-question-meta">
                        <select
                          className="form-input"
                          value={item.question_type}
                          onChange={(e) => updateItem(idx, 'question_type', e.target.value)}
                        >
                          {QUESTION_TYPES.map(qt => (
                            <option key={qt.value} value={qt.value}>{qt.label}</option>
                          ))}
                        </select>
                        <label className="checklist-required-label">
                          <input
                            type="checkbox"
                            checked={item.is_required}
                            onChange={(e) => updateItem(idx, 'is_required', e.target.checked)}
                          />
                          Required
                        </label>
                      </div>
                    </div>
                    <div className="checklist-question-actions">
                      <button className="btn-icon" onClick={() => moveItem(idx, 'up')} disabled={idx === 0}>
                        <ArrowUp size={14} />
                      </button>
                      <button className="btn-icon" onClick={() => moveItem(idx, 'down')} disabled={idx === items.length - 1}>
                        <ArrowDown size={14} />
                      </button>
                      <button className="btn-icon danger" onClick={() => removeItem(idx)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}


            {!loadingItems && items.length > 0 && (
              <div className="checklist-items-toolbar checklist-items-toolbar-bottom">
                <button className="btn-primary btn-small" onClick={addItem}>
                  <Plus size={14} /> Add Question
                </button>
                {dirtyItems && (
                  <button
                    className="btn-primary btn-small"
                    onClick={saveItems}
                    disabled={savingItems}
                  >
                    {savingItems ? 'Saving...' : 'Save Changes'}
                  </button>
                )}
              </div>
            )}


          </>
        )}
      </div>
    </div>
  );
}