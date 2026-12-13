// src/components/report/inspection/ReportHeader.tsx
import type { ReportData } from '../../../lib/reportData';
import { formatPeriodLabel } from '../../../lib/reportData';

interface ReportHeaderProps {
  data: ReportData;
  preparedBy: string;
}

export default function ReportHeader({ data, preparedBy }: ReportHeaderProps) {
  return (
    <div className="report-header">
      <div className="report-brand">
        <h1>{data.companyName || 'Company Name'}</h1>
      </div>
      <div className="report-meta">
        <h2>Weekly HSE Inspection Report</h2>
        <p><strong>Period:</strong> {formatPeriodLabel(data.period)}</p>
        <p><strong>Site:</strong> All Sites</p>
        <p><strong>Prepared By:</strong> {preparedBy || '—'}</p>
        <p><strong>Role:</strong> {data.companyOfficerRole || 'HSE Manager'}</p>
      </div>
    </div>
  );
}