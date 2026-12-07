// src/pages/LogPermit.tsx
import { useState, useEffect } from 'react';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '../lib/supabase';
import { permitSchema, type PermitFormInput, type PermitFormValues } from '../lib/schemas/permit.schema';
import '../styles/Forms.css';
import '../styles/LogInspection.css';
import '../styles/LogPermit.css';

const emptyHazard = () => ({ id: Date.now(), hazard: '', consequence: '', control: '' });

export default function LogPermit() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [sitesList, setSitesList] = useState<{ id: string, name: string }[]>([]);
  const [permitTypes, setPermitTypes] = useState<{ id: string, option_value: string }[]>([]);
  const [loading, setLoading] = useState(!!id);

  const {
    register,
    control,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PermitFormInput, unknown, PermitFormValues>({
    resolver: zodResolver(permitSchema),
    defaultValues: {
      permitType: '',
      crossReference: '',
      contractor: '',
      supervisorName: '',
      supervisorContact: '',
      totalHeadcount: '',
      site: '',
      area: '',
      workDescription: '',
      hazards: [],
      simopsRequired: false,
      simopsTime: '',
      simopsPhysical: '',
      simopsJoint: '',
      simopsSupervisor: '',
      assemblyPoint: '',
      hospital: '',
      emergencyContact: '',
      rescuePlan: false,
      firstAider: false,
      issuerName: '',
      issuerRole: '',
      issuerCompany: '',
      issuerContact: '',
      receiverName: '',
      receiverRole: '',
      receiverCompany: '',
      receiverContact: '',
      approverName: '',
      approverRole: '',
      approverCompany: '',
      approverContact: '',
      approvalStatus: 'Pending',
      validFrom: '',
      validTo: '',
      status: 'Active',
      statusNotes: '',
      workStatus: '',
      handbackName: '',
      handbackRole: '',
      handbackDate: '',
      acceptedName: '',
      acceptedRole: '',
      acceptedDate: '',
      closureNotes: '',
    },
  });

  const {
    fields: hazardFields,
    append: appendHazard,
    remove: removeHazard,
  } = useFieldArray({ control, name: 'hazards' });

  const simopsRequired = watch('simopsRequired');
  const status = watch('status');

  useEffect(() => {
    const fetchData = async () => {
      const { data: sitesData } = await supabase.from('sites').select('id, name').eq('status', 'active');
      if (sitesData) setSitesList(sitesData);
      const { data: typeData } = await supabase.from('dropdown_options').select('id, option_value').eq('category', 'permit_type').order('option_value');
      if (typeData) setPermitTypes(typeData);
    };
    fetchData();
    if (id) fetchPermit();
  }, [id]);

  const fetchPermit = async () => {
    try {
      const { data: pData, error } = await supabase.from('permits').select('*').eq('id', id).single();
      if (error) throw error;

      const { data: hData } = await supabase.from('permit_hazards').select('*').eq('permit_id', id);

      reset({
        permitType: pData.permit_type || '',
        crossReference: pData.cross_reference || '',
        contractor: pData.contractor || '',
        supervisorName: pData.supervisor_name || '',
        supervisorContact: pData.supervisor_contact || '',
        totalHeadcount: pData.total_headcount?.toString() || '',
        site: pData.site || '',
        area: pData.area || '',
        workDescription: pData.work_description || '',
        hazards: (hData || []).map((h, i) => ({
          id: Date.now() + i,
          hazard: h.hazard || '',
          consequence: h.consequence || '',
          control: h.control_measure || '',
        })),
        simopsRequired: pData.simops_required || false,
        simopsTime: pData.simops_time_separation || '',
        simopsPhysical: pData.simops_physical_separation || '',
        simopsJoint: pData.simops_joint_coordination || '',
        simopsSupervisor: pData.simops_overlapping_supervisor || '',
        assemblyPoint: pData.emergency_assembly_point || '',
        hospital: pData.nearest_hospital || '',
        emergencyContact: pData.emergency_contact || '',
        rescuePlan: pData.rescue_plan_required || false,
        firstAider: pData.first_aider_present || false,
        issuerName: pData.issuer_name || '',
        issuerRole: pData.issuer_role || '',
        issuerCompany: pData.issuer_company || '',
        issuerContact: pData.issuer_contact || '',
        receiverName: pData.receiver_name || '',
        receiverRole: pData.receiver_role || '',
        receiverCompany: pData.receiver_company || '',
        receiverContact: pData.receiver_contact || '',
        approverName: pData.approver_name || '',
        approverRole: pData.approver_role || '',
        approverCompany: pData.approver_company || '',
        approverContact: pData.approver_contact || '',
        approvalStatus: (pData.approval_status || 'Pending') as PermitFormInput['approvalStatus'],
        validFrom: pData.valid_from ? pData.valid_from.slice(0, 16) : '',
        validTo: pData.valid_to ? pData.valid_to.slice(0, 16) : '',
        status: (pData.status || 'Active') as PermitFormInput['status'],
        statusNotes: pData.status_notes || '',
        workStatus: pData.work_status || '',
        handbackName: pData.handback_by_name || '',
        handbackRole: pData.handback_by_role || '',
        handbackDate: pData.handback_datetime ? pData.handback_datetime.slice(0, 16) : '',
        acceptedName: pData.accepted_by_name || '',
        acceptedRole: pData.accepted_by_role || '',
        acceptedDate: pData.accepted_datetime ? pData.accepted_datetime.slice(0, 16) : '',
        closureNotes: pData.closure_notes || '',
      });
    } catch (error: any) {
      alert('Error loading permit: ' + error.message);
      navigate('/permits');
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (values: PermitFormValues) => {
    // Convert datetime-local strings to UTC ISO
    const toUtc = (local: string | undefined) =>
      local ? new Date(local).toISOString() : null;

    try {
      let permitId = id;

      const payload = {
        permit_type: values.permitType,
        cross_reference: values.crossReference ?? null,
        contractor: values.contractor ?? null,
        supervisor_name: values.supervisorName ?? null,
        supervisor_contact: values.supervisorContact ?? null,
        total_headcount: values.totalHeadcount ?? null,
        site: values.site,
        area: values.area ?? null,
        work_description: values.workDescription,
        simops_required: values.simopsRequired,
        simops_time_separation: values.simopsTime ?? null,
        simops_physical_separation: values.simopsPhysical ?? null,
        simops_joint_coordination: values.simopsJoint ?? null,
        simops_overlapping_supervisor: values.simopsSupervisor ?? null,
        emergency_assembly_point: values.assemblyPoint ?? null,
        rescue_plan_required: values.rescuePlan,
        first_aider_present: values.firstAider,
        nearest_hospital: values.hospital ?? null,
        emergency_contact: values.emergencyContact ?? null,
        issuer_name: values.issuerName,
        issuer_role: values.issuerRole ?? null,
        issuer_company: values.issuerCompany ?? null,
        issuer_contact: values.issuerContact ?? null,
        receiver_name: values.receiverName,
        receiver_role: values.receiverRole ?? null,
        receiver_company: values.receiverCompany ?? null,
        receiver_contact: values.receiverContact ?? null,
        approver_name: values.approverName ?? null,
        approver_role: values.approverRole ?? null,
        approver_company: values.approverCompany ?? null,
        approver_contact: values.approverContact ?? null,
        approval_status: values.approvalStatus,
        valid_from: toUtc(values.validFrom),
        valid_to: toUtc(values.validTo),
        status: values.status,
        status_notes: values.statusNotes ?? null,
        work_status: values.workStatus ?? null,
        handback_by_name: values.handbackName ?? null,
        handback_by_role: values.handbackRole ?? null,
        handback_datetime: toUtc(values.handbackDate),
        accepted_by_name: values.acceptedName ?? null,
        accepted_by_role: values.acceptedRole ?? null,
        accepted_datetime: toUtc(values.acceptedDate),
        closure_notes: values.closureNotes ?? null,
      };

      if (!permitId) {
        const { data, error } = await supabase.from('permits').insert([payload]).select().single();
        if (error) throw error;
        permitId = data.id;

        await supabase.from('audit_logs').insert([{
          module: 'Permits',
          action: 'Issued Permit',
          reference: `PTW-${String(data.permit_number).padStart(4, '0')}`,
        }]);
      } else {
        const { error } = await supabase.from('permits').update(payload).eq('id', permitId);
        if (error) throw error;
        await supabase.from('permit_hazards').delete().eq('permit_id', permitId);
      }

      if (values.hazards.length > 0) {
        const hazardData = values.hazards.map(h => ({
          permit_id: permitId,
          hazard: h.hazard ?? '',
          consequence: h.consequence ?? '',
          control_measure: h.control ?? '',
        }));
        const { error: hazError } = await supabase.from('permit_hazards').insert(hazardData);
        if (hazError) throw hazError;
      }

      alert('Permit saved successfully!');
      navigate('/permits');
    } catch (error: any) {
      alert('Error saving permit: ' + error.message);
    }
  };

  if (loading) return <div className="loading-state">Loading permit...</div>;

  return (
    <div>
      <div className="page-header">
        <div className="header-left">
          <Link to="/permits" className="back-link"><ArrowLeft size={24} /></Link>
          <div>
            <h1>{id ? 'Edit Permit' : 'Issue Permit to Work'}</h1>
            <p className="page-subtitle">Authorize and track high-risk work.</p>
          </div>
        </div>
      </div>

      <form className="form-card" onSubmit={handleSubmit(onSubmit)} noValidate>
        <h3 className="form-section-title">1. Permit Administration</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Permit Type *</label>
            <select
              className={`form-input ${errors.permitType ? 'input-error' : ''}`}
              {...register('permitType')}
            >
              <option value="">Select Type...</option>
              {permitTypes.map((type) => (<option key={type.id} value={type.option_value}>{type.option_value}</option>))}
            </select>
            {errors.permitType && <p className="error-message">{errors.permitType.message}</p>}
          </div>
          <div className="form-group">
            <label>Cross-Reference (JSA/RAMS No.)</label>
            <input type="text" className="form-input" {...register('crossReference')} />
          </div>
          <div className="form-group">
            <label>Contractor / Subcontractor</label>
            <input type="text" className="form-input" {...register('contractor')} />
          </div>
          <div className="form-group">
            <label>Supervisor Name</label>
            <input type="text" className="form-input" {...register('supervisorName')} />
          </div>
          <div className="form-group">
            <label>Supervisor Contact</label>
            <input
              type="tel"
              className={`form-input ${errors.supervisorContact ? 'input-error' : ''}`}
              placeholder="10-digit Contact"
              {...register('supervisorContact')}
            />
            {errors.supervisorContact && <p className="error-message">{errors.supervisorContact.message}</p>}
          </div>
          <div className="form-group">
            <label>Total Headcount</label>
            <input
              type="number"
              className={`form-input ${errors.totalHeadcount ? 'input-error' : ''}`}
              {...register('totalHeadcount')}
            />
            {errors.totalHeadcount && <p className="error-message">{errors.totalHeadcount.message}</p>}
          </div>
        </div>

        <h3 className="form-section-title mt-32">2. Task & Location Details</h3>
        <div className="form-grid">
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
            <input type="text" className="form-input" {...register('area')} />
          </div>
          <div className="form-group span-2">
            <label>Work Description *</label>
            <textarea
              className={`form-input ${errors.workDescription ? 'input-error' : ''}`}
              rows={3}
              placeholder="Describe the work to be performed..."
              {...register('workDescription')}
            />
            {errors.workDescription && <p className="error-message">{errors.workDescription.message}</p>}
          </div>
        </div>

        <h3 className="form-section-title mt-32">3. Hazards, Controls & SIMOPs</h3>
        <div className="findings-container">
          <div className="findings-header">
            <div><h5>Hazards & Controls</h5></div>
            <button type="button" onClick={() => appendHazard(emptyHazard())} className="btn-primary btn-small">
              <Plus size={14} /> Add Hazard
            </button>
          </div>

          {hazardFields.map((field, index) => (
            <div key={field.id} className="finding-card">
              <div className="finding-card-header">
                <h6>Hazard #{index + 1}</h6>
                <button type="button" onClick={() => removeHazard(index)} className="btn-icon danger">
                  <Trash2 size={14} />
                </button>
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label>Hazard Identified</label>
                  <input type="text" className="form-input" {...register(`hazards.${index}.hazard`)} />
                </div>
                <div className="form-group">
                  <label>Potential Consequence</label>
                  <input type="text" className="form-input" {...register(`hazards.${index}.consequence`)} />
                </div>
                <div className="form-group span-2">
                  <label>Control Measure</label>
                  <input type="text" className="form-input" {...register(`hazards.${index}.control`)} />
                </div>
              </div>
            </div>
          ))}

          <div className="checkbox-group mt-16">
            <input type="checkbox" id="simops" {...register('simopsRequired')} />
            <label htmlFor="simops">SIMOPs Required (Simultaneous Operations)</label>
          </div>

          {simopsRequired && (
            <div className="form-grid mt-16 simops-section">
              <div className="form-group">
                <label>Time Separation</label>
                <input type="text" className="form-input" {...register('simopsTime')} />
              </div>
              <div className="form-group">
                <label>Physical Separation</label>
                <input type="text" className="form-input" {...register('simopsPhysical')} />
              </div>
              <div className="form-group">
                <label>Joint Coordination</label>
                <input type="text" className="form-input" {...register('simopsJoint')} />
              </div>
              <div className="form-group">
                <label>Overlapping Supervisor</label>
                <input type="text" className="form-input" {...register('simopsSupervisor')} />
              </div>
            </div>
          )}
        </div>

        <h3 className="form-section-title mt-32">4. Emergency Preparedness</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Emergency Assembly Point</label>
            <input type="text" className="form-input" {...register('assemblyPoint')} />
          </div>
          <div className="form-group">
            <label>Nearest Hospital</label>
            <input type="text" className="form-input" {...register('hospital')} />
          </div>
          <div className="form-group">
            <label>Emergency Contact</label>
            <input type="tel" className="form-input" {...register('emergencyContact')} />
          </div>
          <div className="form-group emergency-checkbox-row">
            <label className="inline-checkbox-label">
              <input type="checkbox" {...register('rescuePlan')} /> Rescue Plan Required
            </label>
            <label className="inline-checkbox-label">
              <input type="checkbox" {...register('firstAider')} /> First Aider on Site
            </label>
          </div>
        </div>

        <h3 className="form-section-title mt-32">5. Authorization</h3>
        <h4 className="auth-sub-title">Issuing Officer</h4>
        <div className="form-grid">
          <div className="form-group">
            <label>Name *</label>
            <input
              type="text"
              className={`form-input ${errors.issuerName ? 'input-error' : ''}`}
              {...register('issuerName')}
            />
            {errors.issuerName && <p className="error-message">{errors.issuerName.message}</p>}
          </div>
          <div className="form-group">
            <label>Role</label>
            <input type="text" className="form-input" {...register('issuerRole')} />
          </div>
          <div className="form-group">
            <label>Company</label>
            <input type="text" className="form-input" {...register('issuerCompany')} />
          </div>
          <div className="form-group">
            <label>Contact</label>
            <input
              type="tel"
              className={`form-input ${errors.issuerContact ? 'input-error' : ''}`}
              {...register('issuerContact')}
            />
            {errors.issuerContact && <p className="error-message">{errors.issuerContact.message}</p>}
          </div>
        </div>

        <h4 className="auth-sub-title mt-16">Receiving Party</h4>
        <div className="form-grid">
          <div className="form-group">
            <label>Name *</label>
            <input
              type="text"
              className={`form-input ${errors.receiverName ? 'input-error' : ''}`}
              {...register('receiverName')}
            />
            {errors.receiverName && <p className="error-message">{errors.receiverName.message}</p>}
          </div>
          <div className="form-group">
            <label>Role</label>
            <input type="text" className="form-input" {...register('receiverRole')} />
          </div>
          <div className="form-group">
            <label>Company</label>
            <input type="text" className="form-input" {...register('receiverCompany')} />
          </div>
          <div className="form-group">
            <label>Contact</label>
            <input
              type="tel"
              className={`form-input ${errors.receiverContact ? 'input-error' : ''}`}
              {...register('receiverContact')}
            />
            {errors.receiverContact && <p className="error-message">{errors.receiverContact.message}</p>}
          </div>
        </div>

        <h4 className="auth-sub-title mt-16">Approving Party</h4>
        <div className="form-grid">
          <div className="form-group">
            <label>Name</label>
            <input type="text" className="form-input" {...register('approverName')} />
          </div>
          <div className="form-group">
            <label>Role</label>
            <input type="text" className="form-input" {...register('approverRole')} />
          </div>
          <div className="form-group">
            <label>Company</label>
            <input type="text" className="form-input" {...register('approverCompany')} />
          </div>
          <div className="form-group">
            <label>Contact</label>
            <input
              type="tel"
              className={`form-input ${errors.approverContact ? 'input-error' : ''}`}
              {...register('approverContact')}
            />
            {errors.approverContact && <p className="error-message">{errors.approverContact.message}</p>}
          </div>
          <div className="form-group">
            <label>Approval Status</label>
            <select className="form-input" {...register('approvalStatus')}>
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>
        </div>

        <h3 className="form-section-title mt-32">6. Validity & Status</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Valid From *</label>
            <input
              type="datetime-local"
              className={`form-input ${errors.validFrom ? 'input-error' : ''}`}
              {...register('validFrom')}
            />
            {errors.validFrom && <p className="error-message">{errors.validFrom.message}</p>}
          </div>
          <div className="form-group">
            <label>Valid To *</label>
            <input
              type="datetime-local"
              className={`form-input ${errors.validTo ? 'input-error' : ''}`}
              {...register('validTo')}
            />
            {errors.validTo && <p className="error-message">{errors.validTo.message}</p>}
          </div>
          <div className="form-group">
            <label>Status</label>
            <select className="form-input" {...register('status')}>
              <option value="Active">Active</option>
              <option value="Suspended">Suspended</option>
              <option value="Cancelled">Cancelled</option>
              <option value="Closed">Closed</option>
            </select>
          </div>
          {(status === 'Suspended' || status === 'Cancelled') && (
            <div className="form-group">
              <label>Reason for {status} *</label>
              <input
                type="text"
                className={`form-input ${errors.statusNotes ? 'input-error' : ''}`}
                {...register('statusNotes')}
              />
              {errors.statusNotes && <p className="error-message">{errors.statusNotes.message}</p>}
            </div>
          )}
        </div>

        <h3 className="form-section-title mt-32">7. Closure & Handback</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Work Status</label>
            <select className="form-input" {...register('workStatus')}>
              <option value="">Select...</option>
              <option value="Completed">Completed</option>
              <option value="Incomplete">Incomplete</option>
            </select>
          </div>
          <div className="form-group"></div>
          <div className="form-group">
            <label>Handback By (Name)</label>
            <input type="text" className="form-input" {...register('handbackName')} />
          </div>
          <div className="form-group">
            <label>Handback By (Role)</label>
            <input type="text" className="form-input" {...register('handbackRole')} />
          </div>
          <div className="form-group">
            <label>Handback Date/Time</label>
            <input type="datetime-local" className="form-input" {...register('handbackDate')} />
          </div>
          <div className="form-group"></div>
          <div className="form-group">
            <label>Accepted By (Name)</label>
            <input type="text" className="form-input" {...register('acceptedName')} />
          </div>
          <div className="form-group">
            <label>Accepted By (Role)</label>
            <input type="text" className="form-input" {...register('acceptedRole')} />
          </div>
          <div className="form-group">
            <label>Accepted Date/Time</label>
            <input type="datetime-local" className="form-input" {...register('acceptedDate')} />
          </div>
          <div className="form-group span-2">
            <label>Closure Notes</label>
            <textarea className="form-input" rows={2} {...register('closureNotes')} />
          </div>
        </div>

        <div className="sticky-action-bar">
          <Link to="/permits" className="btn-secondary">Cancel</Link>
          <button type="submit" className="btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save Permit'}
          </button>
        </div>
      </form>
    </div>
  );
}