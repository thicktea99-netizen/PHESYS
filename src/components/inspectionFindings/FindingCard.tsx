// src/components/inspectionFindings/FindingCard.tsx
import { Plus, Trash2, Paperclip } from 'lucide-react';
import {
  useFieldArray,
  type UseFormRegister,
  type Control,
  type FieldErrors,
} from 'react-hook-form';
import type { InspectionFormInput } from '../../lib/schemas/inspection.schema'; 

interface FindingCardProps {
  index: number;
  control: Control<InspectionFormInput>;
  register: UseFormRegister<InspectionFormInput>;
  errors: FieldErrors<InspectionFormInput>;
  findingTypes: { id: string, option_value: string }[];
  files: Record<number, File | null>;
  setFiles: React.Dispatch<React.SetStateAction<Record<number, File | null>>>;
  onRemove: (index: number) => void;
}

export default function FindingCard({
  index,
  control,
  register,
  errors,
  findingTypes,
  files,
  setFiles,
  onRemove,
}: FindingCardProps) {
  const {
    fields: photoFields,
    append: appendPhoto,
    remove: removePhoto,
  } = useFieldArray({
    control,
    name: `findings.${index}.photos`,
  });

  const handleAddPhoto = () => {
    const photo = { id: Date.now(), caption: '' };
    appendPhoto(photo);
    setFiles((prev) => ({ ...prev, [photo.id]: null }));
  };

  const handleRemovePhoto = (photoIndex: number) => {
    const photoId = photoFields[photoIndex]?.id;
    removePhoto(photoIndex);
    if (photoId !== undefined) {
      setFiles((prev) => {
        const next = { ...prev };
        delete next[photoId];
        return next;
      });
    }
  };

  return (
    <div className="finding-card">
      <div className="finding-card-header">
        <h4>Finding #{index + 1}</h4>
        <button type="button" onClick={() => onRemove(index)} className="btn-icon danger">
          <Trash2 size={16} />
        </button>
      </div>

      <div className="form-grid">
        <div className="form-group">
          <label>Finding Type *</label>
          <select
            className={`form-input ${errors.findings?.[index]?.findingType ? 'input-error' : ''}`}
            {...register(`findings.${index}.findingType`)}
          >
            <option value="">Select...</option>
            {findingTypes.map((t) => (
              <option key={t.id} value={t.option_value}>{t.option_value}</option>
            ))}
          </select>
          {errors.findings?.[index]?.findingType && (
            <p className="error-message">{errors.findings[index]?.findingType?.message}</p>
          )}
        </div>

        <div className="form-group">
          <label>Severity</label>
          <select className="form-input" {...register(`findings.${index}.severity`)}>
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
            <option value="Critical">Critical</option>
            <option value="Catastrophic">Catastrophic</option>
          </select>
        </div>

        <div className="form-group span-2">
          <label>Description *</label>
          <input
            type="text"
            className={`form-input ${errors.findings?.[index]?.description ? 'input-error' : ''}`}
            placeholder="What did you find?"
            {...register(`findings.${index}.description`)}
          />
          {errors.findings?.[index]?.description && (
            <p className="error-message">{errors.findings[index]?.description?.message}</p>
          )}
        </div>

        <div className="form-group span-2">
          <label>Immediate Action Taken</label>
          <input
            type="text"
            className="form-input"
            placeholder="e.g., Stopped work, informed foreman"
            {...register(`findings.${index}.immediateAction`)}
          />
        </div>
      </div>

      <div className="finding-footer">
        <div className="checkbox-group">
          <input
            type="checkbox"
            id={`capa-${index}`}
            {...register(`findings.${index}.requiresCapa`)}
          />
          <label htmlFor={`capa-${index}`}>Requires CAPA Action</label>
        </div>
      </div>

      <div className="finding-photos-section">
        <div className="finding-photos-header">
          <span className="finding-photos-label">Photos ({photoFields.length})</span>
          <button
            type="button"
            onClick={handleAddPhoto}
            className="btn-secondary btn-small finding-add-photo-btn"
          >
            <Plus size={12} /> Add Photo
          </button>
        </div>

        {photoFields.map((photo, photoIndex) => (
          <div key={photo.id} className="finding-photo-row">
            <input
              type="file"
              id={`photo-${index}-${photo.id}`}
              className="hidden-input"
              onChange={(e) => {
                const file = e.target.files ? e.target.files[0] : null;
                setFiles((prev) => ({ ...prev, [photo.id]: file }));
              }}
            />
            <label htmlFor={`photo-${index}-${photo.id}`} className="file-upload-label finding-photo-label">
              <Paperclip size={14} /> {files[photo.id]?.name || 'Select Photo'}
            </label>
            <input
              type="text"
              className="form-input finding-photo-caption"
              placeholder="Caption"
              {...register(`findings.${index}.photos.${photoIndex}.caption`)}
            />
            <button
              type="button"
              onClick={() => handleRemovePhoto(photoIndex)}
              className="btn-icon danger"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}