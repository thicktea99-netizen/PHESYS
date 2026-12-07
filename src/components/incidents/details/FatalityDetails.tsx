// src/components/incidents/details/FatalityDetails.tsx
import type { UseFormRegister } from 'react-hook-form';
import type { IncidentFormInput } from '../../../lib/schemas/incident.schema';

interface FatalityDetailsProps {
  register: UseFormRegister<IncidentFormInput>;
}

export default function FatalityDetails({ register }: FatalityDetailsProps) {
  return (
    <div className="form-grid dynamic-section bg-red">
      <div className="form-group">
        <label>Next of Kin Notified?</label>
        <select className="form-input" {...register('fatality.nextOfKinNotified')}>
          <option value="">Select...</option>
          <option value="Pending">Pending</option>
          <option value="Yes">Yes</option>
          <option value="No">No</option>
        </select>
      </div>

      <div className="form-group">
        <label>Authority Notified</label>
        <select className="form-input" {...register('fatality.authorityNotified')}>
          <option value="">Select...</option>
          <option value="Police">Police</option>
          <option value="Factory Inspectorate">Factory Inspectorate</option>
          <option value="Ambulance">Ambulance</option>
          <option value="Multiple">Multiple</option>
        </select>
      </div>

      <div className="form-group span-2">
        <label>Cause of Death</label>
        <input
          type="text"
          className="form-input"
          placeholder="e.g., Blunt force trauma"
          {...register('fatality.causeOfDeath')}
        />
      </div>
    </div>
  );
}