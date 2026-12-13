// src/pages/LogIncident.tsx
import { useState, useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '../lib/supabase';
import { incidentSchema, type IncidentFormInput, type IncidentFormValues } from '../lib/schemas/incident.schema';
import VictimList from '../components/incidents/VictimList';
import WitnessList from '../components/incidents/WitnessList';
import PhotoUploadList from '../components/incidents/PhotoUploadList';
import IncidentTypeSection from '../components/incidents/details/IncidentTypeSection';
import '../styles/LogIncident.css';
import '../styles/Forms.css';

export default function LogIncident() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const prefillSite = searchParams.get('site');
  const prefillEquipment = searchParams.get('equipment');

  const [sitesList, setSitesList] = useState<{ id: string, name: string }[]>([]);
  const [files, setFiles] = useState<Record<number, File | null>>({});

  const [quantityUnits, setQuantityUnits] = useState<{ id: string, option_value: string }[]>([]);

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<IncidentFormInput, unknown, IncidentFormValues>({
    resolver: zodResolver(incidentSchema),
    defaultValues: {
      reporterName: '',
      reporterRole: '',
      incidentType: undefined,
      severity: 'low',
      date: '',
      time: '',
      description: '',
      site: prefillSite || '',
      area: '',
      involvedItem: prefillEquipment || '',
      activity: '',
      immediateAction: '',
      reportedToRegulator: 'no',
      regulatorTime: '',
      regulatorRef: '',
      victims: [],
      witnesses: [],
      photos: [],
      vehicle: { vehicleAffiliation: 'company' },
    },
  });

  const incidentType = watch('incidentType');
  // const severity = watch('severity');
  const reportedToRegulator = watch('reportedToRegulator');

  useEffect(() => {
    const fetchData = async () => {
      const { data: sitesData } = await supabase.from('sites').select('id, name').eq('status', 'active');
      if (sitesData) setSitesList(sitesData);

      const { data: unitsData } = await supabase
        .from('dropdown_options')
        .select('id, option_value')
        .eq('category', 'quantity_unit')
        .order('option_value');
      if (unitsData) setQuantityUnits(unitsData);
    };
    fetchData();
  }, []);

  

  // Auto-set severity to catastrophic when fatality is selected
  useEffect(() => {
    if (incidentType === 'fatality') {
      setValue('severity', 'catastrophic');
    }
  }, [incidentType, setValue]);

  const isSpecificDetailsVisible = incidentType && incidentType !== 'near-miss';
  const actionsSectionNumber = isSpecificDetailsVisible ? 4 : 3;
  const attachmentsSectionNumber = isSpecificDetailsVisible ? 5 : 4;

  const onSubmit = async (values: IncidentFormValues) => {
    

    // Convert local datetime-local string to UTC ISO string
    let regulatorNotifiedTime: string | null = null;
    if (values.reportedToRegulator === 'yes' && values.regulatorTime) {
      regulatorNotifiedTime = new Date(values.regulatorTime).toISOString();
    }

    try {
      // Build the type-specific flat payload (only the relevant block is populated)
      const typeSpecificPayload = {
        // First Aid / LTI
        injury_classification: values.firstAidLti?.injuryClassification ?? null,
        body_part_affected: values.firstAidLti?.bodyPartAffected ?? null,
        treatment_given: values.firstAidLti?.treatmentGiven ?? null,
        lost_time_days: values.firstAidLti?.lostTimeDays ?? null,
        // Fatality
        next_of_kin_notified: values.fatality?.nextOfKinNotified ?? null,
        authority_notified: values.fatality?.authorityNotified ?? null,
        cause_of_death: values.fatality?.causeOfDeath ?? null,
        // Vehicle
        vehicle_affiliation: values.vehicle?.vehicleAffiliation ?? null,
        vehicle_type: values.vehicle?.vehicleType ?? null,
        vehicle_license_plate: values.vehicle?.vehicleLicensePlate ?? null,
        vehicle_motion: values.vehicle?.vehicleMotion ?? null,
        vehicle_incident_type: values.vehicle?.vehicleIncidentType ?? null,
        driver_name: values.vehicle?.driverName ?? null,
        driver_license_no: values.vehicle?.driverLicenseNo ?? null,
        // Property
        equipment_type: values.property?.equipmentType ?? null,
        equipment_owner: values.property?.equipmentOwner ?? null,
        damage_type: values.property?.damageType ?? null,
        damage_description: values.property?.damageDescription ?? null,
        // Environmental
        substance_released: values.environmental?.substanceReleased ?? null,
        estimated_quantity: values.environmental?.estimatedQuantity ?? null,
        quantity_unit: values.environmental?.quantityUnit ?? null,
        containment_status: values.environmental?.containmentStatus ?? null,
        // Occupational Illness
        illness_category: values.occupationalIllness?.illnessCategory ?? null,
        suspected_cause: values.occupationalIllness?.suspectedCause ?? null,
        diagnosed_by: values.occupationalIllness?.diagnosedBy ?? null,
        reportable_to_regulator: values.occupationalIllness?.reportableToRegulator ?? null,
      };

      const { data: incidentData, error: incidentError } = await supabase
        .from('incidents')
        .insert([{
          incident_type: values.incidentType,
          date_of_occurrence: values.date,
          time_of_occurrence: values.time,
          severity: values.severity,
          reporter_name: values.reporterName,
          reporter_role: values.reporterRole ?? null,
          description: values.description,
          site: values.site,
          area: values.area,
          activity: values.activity ?? null,
          involved_item: values.involvedItem ?? null,
          immediate_action: values.immediateAction,
          reported_to_regulator: values.reportedToRegulator,
          regulator_notified_time: regulatorNotifiedTime,
          regulator_ref_number: values.regulatorRef ?? null,
          ...typeSpecificPayload,
        }])
        .select()
        .single();

      if (incidentError) throw incidentError;

      // Save victims
      if (values.victims.length > 0) {
        const victimData = values.victims.map(v => ({
          incident_id: incidentData.id,
          victim_name: v.name ?? null,
          victim_role: v.role ?? null,
          victim_contact: v.contact ?? null,
        }));
        const { error: victimError } = await supabase.from('incident_victims').insert(victimData);
        if (victimError) throw victimError;
      }

      // Save witnesses
      if (values.witnesses.length > 0) {
        const witnessData = values.witnesses.map(w => ({
          incident_id: incidentData.id,
          name: w.name ?? null,
          contact: w.contact ?? null,
          statement: w.statement ?? null,
        }));
        const { error: witnessError } = await supabase.from('incident_witnesses').insert(witnessData);
        if (witnessError) throw witnessError;
      }

      // Upload photos
      for (const photo of values.photos) {
        const file = files[photo.id];
        if (file) {
          const fileExt = file.name.split('.').pop();
          const fileName = `incident-${incidentData.id}-${Date.now()}.${fileExt}`;
          const { error: uploadError } = await supabase.storage.from('inspection-photos').upload(fileName, file);
          if (uploadError) throw uploadError;
          const { data: urlData } = await supabase.storage.from('inspection-photos').getPublicUrl(fileName);

          await supabase.from('incident_photos').insert([{
            incident_id: incidentData.id,
            photo_url: urlData.publicUrl,
            caption: photo.caption ?? '',
          }]);
        }
      }

      await supabase.from('audit_logs').insert([{
        module: 'Incidents',
        action: 'Logged Incident',
        reference: `INC-${String(incidentData.incident_number).padStart(4, '0')}`,
      }]);

      alert('Incident saved successfully!');
      navigate('/incidents');
    } catch (error: any) {
      alert('Error saving incident: ' + error.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div className="header-left">
          <Link to="/incidents" className="back-link"><ArrowLeft size={24} /></Link>
          <div>
            <h1>Log New Incident</h1>
            <p className="page-subtitle">Record a new incident.</p>
          </div>
        </div>
      </div>

      <form className="form-card" onSubmit={handleSubmit(onSubmit)} noValidate>
        <h3 className="form-section-title">1. Core Details</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>Reporter Name *</label>
            <input
              type="text"
              className={`form-input ${errors.reporterName ? 'input-error' : ''}`}
              placeholder="Who is reporting this?"
              {...register('reporterName')}
            />
            {errors.reporterName && <p className="error-message">{errors.reporterName.message}</p>}
          </div>

          <div className="form-group">
            <label>Reporter Role / Company</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g., Site Supervisor - ABC Ltd"
              {...register('reporterRole')}
            />
          </div>

          <div className="form-group">
            <label>Incident Type *</label>
            <select
              className={`form-input ${errors.incidentType ? 'input-error' : ''}`}
              {...register('incidentType')}
            >
              <option value="">Select Type...</option>
              <option value="near-miss">Near-Miss</option>
              <option value="first-aid">First Aid Case</option>
              <option value="lti">Lost Time Injury (LTI)</option>
              <option value="fatality">Fatality</option>
              <option value="vehicle">Vehicle Incident</option>
              <option value="property">Property / Equipment Damage</option>
              <option value="environmental">Environmental Incident</option>
              <option value="occupational-illness">Occupational Illness</option>
            </select>
            {errors.incidentType && <p className="error-message">{errors.incidentType.message}</p>}
          </div>

          <div className="form-group">
            <label>Severity *</label>
            <select
              className={`form-input ${errors.severity ? 'input-error' : ''}`}
              disabled={incidentType === 'fatality'}
              {...register('severity')}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
              <option value="catastrophic">Catastrophic</option>
            </select>
            {errors.severity && <p className="error-message">{errors.severity.message}</p>}
          </div>

          <div className="form-group">
            <label>Date of Occurrence *</label>
            <input
              type="date"
              className={`form-input ${errors.date ? 'input-error' : ''}`}
              {...register('date')}
            />
            {errors.date && <p className="error-message">{errors.date.message}</p>}
          </div>

          <div className="form-group">
            <label>Time of Occurrence *</label>
            <input
              type="time"
              className={`form-input ${errors.time ? 'input-error' : ''}`}
              {...register('time')}
            />
            {errors.time && <p className="error-message">{errors.time.message}</p>}
          </div>
        </div>

        <div className="form-group mt-16">
          <label>Description of Event *</label>
          <textarea
            className={`form-input ${errors.description ? 'input-error' : ''}`}
            rows={4}
            placeholder="What happened? Describe the sequence of events..."
            {...register('description')}
          ></textarea>
          {errors.description && <p className="error-message">{errors.description.message}</p>}
        </div>

        <h3 className="form-section-title mt-32">2. Location & People</h3>
        <div className="form-grid">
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
            <label>Area / Location Detail *</label>
            <input
              type="text"
              className={`form-input ${errors.area ? 'input-error' : ''}`}
              placeholder="e.g., Level 3 - Column B4"
              {...register('area')}
            />
            {errors.area && <p className="error-message">{errors.area.message}</p>}
          </div>

          <div className="form-group">
            <label>Equipment / Substance Involved</label>
            <select className="form-input" {...register('involvedItem')}>
              <option value="">Select...</option>
              <option value="None">None</option>
              <option value="Hand Tools">Hand Tools</option>
              <option value="Power Tools">Power Tools</option>
              <option value="Plant / Heavy Equipment">Plant / Heavy Equipment</option>
              <option value="Hazardous Substance">Hazardous Substance</option>
              <option value="Ladder">Ladder</option>
              <option value="Scaffold">Scaffold</option>
              <option value="Vehicle">Vehicle</option>
            </select>
          </div>

          <div className="form-group">
            <label>Activity / Task at Time of Incident</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g., Welding rebar couplers"
              {...register('activity')}
            />
          </div>
        </div>

        <VictimList register={register} control={control} errors={errors} />
        <WitnessList register={register} control={control} errors={errors} />

        <IncidentTypeSection
          incidentType={incidentType}
          register={register}
          errors={errors}
          watch={watch}
          setValue={setValue}
          quantityUnits={quantityUnits}
        />

        <h3 className="form-section-title mt-32">{actionsSectionNumber}. Actions & Regulatory Reporting</h3>
        <div className="form-group">
          <label>Immediate Action Taken *</label>
          <textarea
            className={`form-input ${errors.immediateAction ? 'input-error' : ''}`}
            rows={3}
            placeholder="What was done immediately?"
            {...register('immediateAction')}
          ></textarea>
          {errors.immediateAction && <p className="error-message">{errors.immediateAction.message}</p>}
        </div>

        <div className="form-grid mt-16">
          <div className="form-group">
            <label>Reported to Regulator?</label>
            <select className="form-input" {...register('reportedToRegulator')}>
              <option value="no">No</option>
              <option value="yes">Yes</option>
              <option value="pending">Pending</option>
            </select>
          </div>

          {reportedToRegulator === 'yes' && (
            <>
              <div className="form-group">
                <label>Regulator Notified Time</label>
                <input
                  type="datetime-local"
                  className={`form-input ${errors.regulatorTime ? 'input-error' : ''}`}
                  {...register('regulatorTime')}
                />
                {errors.regulatorTime && <p className="error-message">{errors.regulatorTime.message}</p>}
              </div>

              <div className="form-group">
                <label>Report Reference Number</label>
                <input type="text" className="form-input" {...register('regulatorRef')} />
              </div>
            </>
          )}
        </div>

        <h3 className="form-section-title mt-32">{attachmentsSectionNumber}. Attachments</h3>
        <PhotoUploadList
          register={register}
          control={control}
          files={files}
          setFiles={setFiles}
        />

        <div className="sticky-action-bar">
          <Link to="/incidents" className="btn-secondary">Cancel</Link>
          <button type="submit" className="btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : ' Save Incident'}
          </button>
        </div>
      </form>
    </div>
  );
}