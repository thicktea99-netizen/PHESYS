// src/components/incidents/details/OccupationalIllnessDetails.tsx
import type { UseFormRegister } from 'react-hook-form';
import type { IncidentFormInput } from '../../../lib/schemas/incident.schema';

interface OccupationalIllnessDetailsProps {
  register: UseFormRegister<IncidentFormInput>;
}

export default function OccupationalIllnessDetails({ register }: OccupationalIllnessDetailsProps) {
  return (
    <div className="form-grid dynamic-section bg-purple">
      <div className="form-group">
        <label>Illness Category</label>
        <select className="form-input" {...register('occupationalIllness.illnessCategory')}>
          <option value="">Select...</option>
          <option value="Respiratory">Respiratory</option>
          <option value="Hearing Loss">Hearing Loss</option>
          <option value="Skin">Skin</option>
          <option value="Musculoskeletal">Musculoskeletal</option>
          <option value="HAVS">HAVS</option>
          <option value="Chemical">Chemical</option>
        </select>
      </div>

      <div className="form-group">
        <label>Suspected Cause</label>
        <select className="form-input" {...register('occupationalIllness.suspectedCause')}>
          <option value="">Select...</option>
          <option value="Silica Dust">Silica Dust</option>
          <option value="Noise">Noise</option>
          <option value="Chemicals">Chemicals</option>
          <option value="Vibration">Vibration</option>
          <option value="Ergonomics">Ergonomics</option>
        </select>
      </div>

      <div className="form-group">
        <label>Diagnosed By</label>
        <input
          type="text"
          className="form-input"
          placeholder="Medical practitioner name"
          {...register('occupationalIllness.diagnosedBy')}
        />
      </div>

      <div className="form-group">
        <label>Reportable to Regulator?</label>
        <select className="form-input" {...register('occupationalIllness.reportableToRegulator')}>
          <option value="">Select...</option>
          <option value="Yes">Yes</option>
          <option value="No">No</option>
          <option value="Pending">Pending</option>
        </select>
      </div>
    </div>
  );
}