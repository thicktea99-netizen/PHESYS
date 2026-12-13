// src/components/incidents/details/IncidentTypeSection.tsx
import type {
  UseFormRegister,
  UseFormWatch,
  UseFormSetValue,
  FieldErrors,
} from 'react-hook-form';
import type { IncidentFormInput } from '../../../lib/schemas/incident.schema';
import FirstAidLtiDetails from './FirstAidLtiDetails';
import FatalityDetails from './FatalityDetails';
import VehicleDetails from './VehicleDetails';
import PropertyDetails from './PropertyDetails';
import EnvironmentalDetails from './EnvironmentalDetails';
import OccupationalIllnessDetails from './OccupationalIllnessDetails';

interface IncidentTypeSectionProps {
  incidentType: IncidentFormInput['incidentType'] | undefined;
  register: UseFormRegister<IncidentFormInput>;
  errors: FieldErrors<IncidentFormInput>;
  watch: UseFormWatch<IncidentFormInput>;
  setValue: UseFormSetValue<IncidentFormInput>;
  quantityUnits: { id: string, option_value: string }[];
}

export default function IncidentTypeSection({
  incidentType,
  register,
  errors,
  watch,
  setValue,
  quantityUnits,
}: IncidentTypeSectionProps) {
  if (!incidentType || incidentType === 'near-miss') return null;

  return (
    <>
      <h3 className="form-section-title mt-32">3. Specific Details</h3>
      {incidentType === 'first-aid' || incidentType === 'lti' ? (
        <FirstAidLtiDetails register={register} errors={errors} />
      ) : null}
      {incidentType === 'fatality' ? <FatalityDetails register={register} /> : null}
      {incidentType === 'vehicle' ? (
        <VehicleDetails register={register} watch={watch} setValue={setValue} />
      ) : null}
      {incidentType === 'property' ? <PropertyDetails register={register} /> : null}
      
      {incidentType === 'environmental' ? (
        <EnvironmentalDetails register={register} errors={errors} quantityUnits={quantityUnits} />
      ) : null}

      {incidentType === 'occupational-illness' ? (
        <OccupationalIllnessDetails register={register} />
      ) : null}
    </>
  );
}