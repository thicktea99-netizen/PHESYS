// src/components/incidents/details/PropertyDetails.tsx
import type { UseFormRegister } from 'react-hook-form';
import type { IncidentFormInput } from '../../../lib/schemas/incident.schema';

interface PropertyDetailsProps {
  register: UseFormRegister<IncidentFormInput>;
}

export default function PropertyDetails({ register }: PropertyDetailsProps) {
  return (
    <div className="form-grid dynamic-section bg-yellow">
      <div className="form-group">
        <label>Equipment Type</label>
        <input
          type="text"
          className="form-input"
          placeholder="e.g., Excavator"
          {...register('property.equipmentType')}
        />
      </div>

      <div className="form-group">
        <label>Equipment Owner</label>
        <select className="form-input" {...register('property.equipmentOwner')}>
          <option value="">Select...</option>
          <option value="Client">Client</option>
          <option value="Contractor">Contractor</option>
          <option value="Employee">Employee</option>
          <option value="Third Party">Third Party</option>
          <option value="Company">Company</option>
        </select>
      </div>

      <div className="form-group">
        <label>Type of Damage</label>
        <select className="form-input" {...register('property.damageType')}>
          <option value="">Select...</option>
          <option value="Structural">Structural</option>
          <option value="Theft">Theft</option>
          <option value="Mechanical">Mechanical</option>
          <option value="Natural Phenomenon">Natural Phenomenon</option>
          <option value="Other">Other</option>
        </select>
      </div>

      <div className="form-group">
        <label>Damage Description</label>
        <input
          type="text"
          className="form-input"
          placeholder="Describe the damage..."
          {...register('property.damageDescription')}
        />
      </div>
    </div>
  );
}