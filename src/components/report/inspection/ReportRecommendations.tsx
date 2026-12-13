// src/components/reports/ReportRecommendations.tsx
interface ReportRecommendationsProps {
  value: string;
  onChange: (v: string) => void;
}

export default function ReportRecommendations({ value, onChange }: ReportRecommendationsProps) {
  return (
    <div className="report-section">
      <h2 className="report-section-title">Recommendations</h2>
      <textarea
        className="report-textarea"
        rows={5}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}