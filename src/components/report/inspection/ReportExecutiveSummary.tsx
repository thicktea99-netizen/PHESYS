// src/components/reports/ReportExecutiveSummary.tsx
interface ReportExecutiveSummaryProps {
  value: string;
  onChange: (v: string) => void;
}

export default function ReportExecutiveSummary({ value, onChange }: ReportExecutiveSummaryProps) {
  return (
    <div className="report-section">
      <h2 className="report-section-title">Executive Summary</h2>
      <textarea
        className="report-textarea"
        rows={6}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}