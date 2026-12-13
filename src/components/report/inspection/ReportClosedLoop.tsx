// src/components/report/inspection/ReportClosedLoop.tsx
import type { ClosedLoopRow } from '../../../lib/reportData';

interface ReportClosedLoopProps {
  rows: ClosedLoopRow[];
}

export default function ReportClosedLoop({ rows }: ReportClosedLoopProps) {
  return (
    <div className="report-section">
      <h2 className="report-section-title">Closed Loop — Open Items</h2>
      {rows.length === 0 ? (
        <p className="report-section-empty">No open findings or in-progress actions in this period.</p>
      ) : (
        <table className="report-table report-table-closed-loop">
          <thead>
            <tr>
              <th>Inspection</th>
              <th>Key Issue / Finding</th>
              <th>Action Required</th>
              <th>Owner</th>
              <th>Status</th>
              <th>Due Date</th>
              <th>Remarks</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td className="font-medium">INS-{String(r.inspection_number).padStart(4, '0')}</td>
                <td>{r.key_issue}</td>
                <td>{r.action_required}</td>
                <td>{r.owner}</td>
                <td>{r.status}</td>
                <td>{r.due_date}</td>
                <td>{r.remarks}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}