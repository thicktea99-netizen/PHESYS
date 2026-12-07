// src/components/incidents/details/VehicleDetails.tsx
import type { UseFormRegister, UseFormWatch, UseFormSetValue } from 'react-hook-form';
import type { IncidentFormInput } from '../../../lib/schemas/incident.schema';

interface VehicleDetailsProps {
  register: UseFormRegister<IncidentFormInput>;
  watch: UseFormWatch<IncidentFormInput>;
  setValue: UseFormSetValue<IncidentFormInput>;
}

export default function VehicleDetails({ register, watch, setValue }: VehicleDetailsProps) {
  const affiliation = watch('vehicle.vehicleAffiliation') || 'company';

  return (
    <div className="dynamic-section bg-blue">
      <div className="radio-group mb-16">
        <label className="radio-label">
          <input
            type="radio"
            value="company"
            checked={affiliation === 'company'}
            onChange={() => setValue('vehicle.vehicleAffiliation', 'company')}
          />
          Company Vehicle
        </label>
        <label className="radio-label">
          <input
            type="radio"
            value="non-company"
            checked={affiliation === 'non-company'}
            onChange={() => setValue('vehicle.vehicleAffiliation', 'non-company')}
          />
          Non-Company Vehicle
        </label>
      </div>

      <div className="form-grid">
        <div className="form-group">
          <label>Vehicle Type</label>
          <select className="form-input" {...register('vehicle.vehicleType')}>
            <option value="">Select...</option>
            <option value="Car">Car</option>
            <option value="Pickup">Pickup</option>
            <option value="Truck">Truck</option>
            <option value="Crane">Crane</option>
            <option value="Forklift">Forklift</option>
          </select>
        </div>

        <div className="form-group">
          <label>License Plate Number</label>
          <input
            type="text"
            className="form-input"
            placeholder="e.g., GT 1234-24"
            {...register('vehicle.vehicleLicensePlate')}
          />
        </div>

        <div className="form-group">
          <label>Vehicle Motion</label>
          <select className="form-input" {...register('vehicle.vehicleMotion')}>
            <option value="">Select...</option>
            <option value="Forward">Forward</option>
            <option value="Reversing">Reversing</option>
            <option value="Stationary">Stationary</option>
            <option value="Turning">Turning</option>
          </select>
        </div>

        <div className="form-group">
          <label>Incident Type</label>
          <select className="form-input" {...register('vehicle.vehicleIncidentType')}>
            <option value="">Select...</option>
            <option value="Ran off roadway">Ran off roadway</option>
            <option value="Struck other vehicle">Struck other vehicle</option>
            <option value="Other vehicle struck ours">Other vehicle struck ours</option>
          </select>
        </div>

        <div className="form-group">
          <label>Driver Name</label>
          <input type="text" className="form-input" {...register('vehicle.driverName')} />
        </div>

        <div className="form-group">
          <label>Driver License No.</label>
          <input type="text" className="form-input" {...register('vehicle.driverLicenseNo')} />
        </div>
      </div>
    </div>
  );
}