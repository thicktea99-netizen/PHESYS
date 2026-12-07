// src/components/incidents/details/FirstAidLtiDetails.tsx
import type { UseFormRegister, FieldErrors } from 'react-hook-form';
import type { IncidentFormInput } from '../../../lib/schemas/incident.schema';

interface FirstAidLtiDetailsProps {
  register: UseFormRegister<IncidentFormInput>;
  errors: FieldErrors<IncidentFormInput>;
}

export default function FirstAidLtiDetails({ register, errors }: FirstAidLtiDetailsProps) {
  return (
    <div className="form-grid dynamic-section bg-red">
      <div className="form-group">
        <label>Injury Classification</label>
        <select className="form-input" {...register('firstAidLti.injuryClassification')}>
          <option value="">Select...</option>
          <option value="Laceration">Laceration</option>
          <option value="Sprain/Strain">Sprain/Strain</option>
          <option value="Fracture">Fracture</option>
          <option value="Burn">Burn</option>
        </select>
      </div>

      <div className="form-group">
        <label>Body Part Affected</label>
        <select className="form-input" {...register('firstAidLti.bodyPartAffected')}>
          <option value="">Select...</option>
          <option value="Head">Head</option>
          <option value="Back">Back</option>
          <option value="Left Arm">Left Arm</option>
          <option value="Right Arm">Right Arm</option>
          <option value="Left Hand">Left Hand</option>
          <option value="Right Hand">Right Hand</option>
          <option value="Legs">Legs</option>
        </select>
      </div>

      <div className="form-group">
        <label>Treatment Given</label>
        <input
          type="text"
          className="form-input"
          placeholder="e.g., Referred to clinic"
          {...register('firstAidLti.treatmentGiven')}
        />
      </div>

      <div className="form-group">
        <label>Lost Time Days</label>
        <input
          type="number"
          className={`form-input ${errors.firstAidLti?.lostTimeDays ? 'input-error' : ''}`}
          placeholder="0"
          {...register('firstAidLti.lostTimeDays', { valueAsNumber: true })}
        />
        {errors.firstAidLti?.lostTimeDays && (
          <p className="error-message">{errors.firstAidLti.lostTimeDays.message}</p>
        )}
      </div>
    </div>
  );
}