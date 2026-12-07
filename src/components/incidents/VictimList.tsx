// src/components/incidents/VictimList.tsx
import { Plus, Trash2 } from 'lucide-react';
import { useFieldArray, type UseFormRegister, type Control, type FieldErrors } from 'react-hook-form';
import type { IncidentFormInput } from '../../lib/schemas/incident.schema';

interface VictimListProps {
  register: UseFormRegister<IncidentFormInput>;
  control: Control<IncidentFormInput>;
  errors: FieldErrors<IncidentFormInput>;
}

export default function VictimList({ register, control, errors }: VictimListProps) {
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'victims',
  });

  const handleAdd = () => {
    append({ id: Date.now(), name: '', role: '', contact: '' });
  };

  return (
    <div className="findings-container mt-16">
      <div className="findings-header">
        <div>
          <h3>Victim Details</h3>
          <p>Record each person involved in the incident.</p>
        </div>
        <button type="button" onClick={handleAdd} className="btn-secondary btn-small">
          <Plus size={14} /> Add Victim
        </button>
      </div>

      {fields.length === 0 && <p className="no-findings">No victims added yet.</p>}

      {fields.map((field, index) => (
        <div key={field.id} className="victim-row">
          <input
            type="text"
            className="form-input"
            placeholder="Name"
            {...register(`victims.${index}.name`)}
          />
          <input
            type="text"
            className="form-input"
            placeholder="Role / Company"
            {...register(`victims.${index}.role`)}
          />
          <div className="victim-row-contact">
            <input
              type="tel"
              className={`form-input ${errors.victims?.[index]?.contact ? 'input-error' : ''}`}
              placeholder="10-digit Contact"
              {...register(`victims.${index}.contact`)}
            />
            {errors.victims?.[index]?.contact && (
              <p className="error-message">{errors.victims[index]?.contact?.message}</p>
            )}
          </div>
          <button type="button" onClick={() => remove(index)} className="btn-icon danger">
            <Trash2 size={18} />
          </button>
        </div>
      ))}
    </div>
  );
}