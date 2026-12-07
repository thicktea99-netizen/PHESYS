// src/components/incidents/PhotoUploadList.tsx
import { Plus, Trash2, Paperclip } from 'lucide-react';
import { useFieldArray, type UseFormRegister, type Control } from 'react-hook-form';
import type { IncidentFormInput } from '../../lib/schemas/incident.schema';

interface PhotoUploadListProps {
  register: UseFormRegister<IncidentFormInput>;
  control: Control<IncidentFormInput>;
  files: Record<number, File | null>;
  setFiles: React.Dispatch<React.SetStateAction<Record<number, File | null>>>;
}

export default function PhotoUploadList({ register, control, files, setFiles }: PhotoUploadListProps) {
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'photos',
  });

  const handleAdd = () => {
    const photo = { id: Date.now(), caption: '' };
    append(photo);
    setFiles((prev) => ({ ...prev, [photo.id]: null }));
  };

  const handleRemove = (index: number) => {
    const photoId = fields[index]?.id;
    remove(index);
    if (photoId !== undefined) {
      setFiles((prev) => {
        const next = { ...prev };
        delete next[photoId];
        return next;
      });
    }
  };

  return (
    <div className="findings-container mt-16">
      <div className="findings-header">
        <div>
          <h3>Photos / Evidence</h3>
          <p>You can upload multiple photos to support this incident.</p>
        </div>
        <button type="button" onClick={handleAdd} className="btn-secondary btn-small">
          <Plus size={14} /> Add Photo
        </button>
      </div>

      {fields.length === 0 && <p className="no-findings">No photos added yet.</p>}

      {fields.map((field, index) => (
        <div key={field.id} className="photo-upload-row">
          <div className="form-group photo-upload-file">
            <input
              type="file"
              id={`photo-${field.id}`}
              className="hidden-input"
              onChange={(e) => {
                const file = e.target.files ? e.target.files[0] : null;
                setFiles((prev) => ({ ...prev, [field.id]: file }));
              }}
            />
            <label htmlFor={`photo-${field.id}`} className="file-upload-label">
              <Paperclip size={14} /> {files[field.id]?.name || 'Select Photo'}
            </label>
          </div>
          <div className="form-group photo-upload-caption">
            <input
              type="text"
              className="form-input"
              placeholder="Caption (optional)"
              {...register(`photos.${index}.caption`)}
            />
          </div>
          <button type="button" onClick={() => handleRemove(index)} className="btn-icon danger">
            <Trash2 size={18} />
          </button>
        </div>
      ))}
    </div>
  );
}