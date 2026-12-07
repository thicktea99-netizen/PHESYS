// src/components/incidents/WitnessList.tsx
import { Plus, Trash2 } from 'lucide-react';
import { useFieldArray, type UseFormRegister, type Control, type FieldErrors } from 'react-hook-form';
import type { IncidentFormInput } from '../../lib/schemas/incident.schema';

interface WitnessListProps {
  register: UseFormRegister<IncidentFormInput>;
  control: Control<IncidentFormInput>;
  errors: FieldErrors<IncidentFormInput>;
}

export default function WitnessList({ register, control, errors }: WitnessListProps) {
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'witnesses',
  });

  const handleAdd = () => {
    append({ id: Date.now(), name: '', contact: '', statement: '' });
  };

  return (
    <div className="witness-container">
      <div className="witness-header">
        <h4>Witnesses</h4>
        <button type="button" onClick={handleAdd} className="btn-secondary btn-small">
          <Plus size={14} /> Add Witness
        </button>
      </div>

      {fields.length === 0 && <p className="no-witnesses">No witnesses added yet.</p>}

      {fields.map((field, index) => (
        <div key={field.id} className="witness-row">
          <input
            type="text"
            className="form-input"
            placeholder="Name"
            {...register(`witnesses.${index}.name`)}
          />
          <div className="witness-row-contact">
            <input
              type="tel"
              className={`form-input ${errors.witnesses?.[index]?.contact ? 'input-error' : ''}`}
              placeholder="10-digit Contact"
              {...register(`witnesses.${index}.contact`)}
            />
            {errors.witnesses?.[index]?.contact && (
              <p className="error-message">{errors.witnesses[index]?.contact?.message}</p>
            )}
          </div>
          <input
            type="text"
            className="form-input"
            placeholder="Brief statement"
            {...register(`witnesses.${index}.statement`)}
          />
          <button type="button" onClick={() => remove(index)} className="btn-icon danger">
            <Trash2 size={18} />
          </button>
        </div>
      ))}
    </div>
  );
}