// src/components/incidents/details/EnvironmentalDetails.tsx
import type { UseFormRegister, FieldErrors } from 'react-hook-form';
import type { IncidentFormInput } from '../../../lib/schemas/incident.schema';

interface EnvironmentalDetailsProps {
  register: UseFormRegister<IncidentFormInput>;
  errors: FieldErrors<IncidentFormInput>;
}

export default function EnvironmentalDetails({ register, errors }: EnvironmentalDetailsProps) {
  return (
    <div className="dynamic-section bg-green">
      <div className="form-grid">
        <div className="form-group">
          <label>Substance Released</label>
          <input
            type="text"
            className="form-input"
            placeholder="e.g., Diesel"
            {...register('environmental.substanceReleased')}
          />
        </div>

        <div className="form-group">
          <label>Estimated Quantity</label>
          <input
            type="number"
            className={`form-input ${errors.environmental?.estimatedQuantity ? 'input-error' : ''}`}
            placeholder="e.g., 50"
            {...register('environmental.estimatedQuantity', { valueAsNumber: true })}
          />
          {errors.environmental?.estimatedQuantity && (
            <p className="error-message">{errors.environmental.estimatedQuantity.message}</p>
          )}
        </div>

        <div className="form-group">
          <label>Unit</label>
          <select className="form-input" {...register('environmental.quantityUnit')}>
            <option value="">Select...</option>
            <option value="Litres">Litres</option>
            <option value="kg">kg</option>
            <option value="m³">m³</option>
            <option value="Units">Units</option>
          </select>
        </div>

        <div className="form-group">
          <label>Containment Status</label>
          <select className="form-input" {...register('environmental.containmentStatus')}>
            <option value="">Select...</option>
            <option value="Contained">Contained</option>
            <option value="Spreading">Spreading</option>
            <option value="Cleaned up">Cleaned up</option>
          </select>
        </div>
      </div>
    </div>
  );
}