// src/components/reports/ReportApprovedBy.tsx
interface ReportApprovedByProps {
  name: string;
  role: string;
  date: string;
  onNameChange: (v: string) => void;
  onRoleChange: (v: string) => void;
  onDateChange: (v: string) => void;
}

export default function ReportApprovedBy({
  name, role, date,
  onNameChange, onRoleChange, onDateChange,
}: ReportApprovedByProps) {
  return (
    <div className="report-section report-approved-by">
      <h2 className="report-section-title">Approved By</h2>
      <div className="report-approved-grid">
        <div className="report-approved-field">
          <label>Name</label>
          <input type="text" className="form-input" value={name} onChange={(e) => onNameChange(e.target.value)} />
        </div>
        <div className="report-approved-field">
          <label>Role / Position</label>
          <input type="text" className="form-input" value={role} onChange={(e) => onRoleChange(e.target.value)} />
        </div>
        <div className="report-approved-field">
          <label>Date</label>
          <input type="date" className="form-input" value={date} onChange={(e) => onDateChange(e.target.value)} />
        </div>
      </div>
      <div className="report-signature-line">
        <span className="report-signature-label">Signature</span>
        <div className="report-signature-rule"></div>
      </div>
    </div>
  );
}