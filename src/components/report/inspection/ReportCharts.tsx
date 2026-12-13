// src/components/reports/ReportCharts.tsx
import {
  PieChart, Pie, Cell, Legend, Tooltip,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  ResponsiveContainer,
} from 'recharts';
import type { ReportData } from '../../../lib/reportData';

interface ReportChartsProps {
  data: ReportData;
}

export default function ReportCharts({ data }: ReportChartsProps) {
  const hasSeverityData = data.severityDistribution.some(d => d.value > 0);
  const hasMonthlyData = data.inspectionsPerMonth.length > 0 && data.inspectionsPerMonth.some(d => d.count > 0);

  return (
    <div className="report-section">
      <h2 className="report-section-title">Trend Charts</h2>
      <div className="report-charts-row">
        <div className="report-chart">
          <div className="report-chart-title">Findings by Severity (This Week)</div>
          {!hasSeverityData ? (
            <p className="report-chart-empty">No findings recorded.</p>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={data.severityDistribution.filter(d => d.value > 0)}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={75}
                  label={(entry: any) => `${entry.name}: ${entry.value}`}
                  labelLine={false}
                >
                  {data.severityDistribution.filter(d => d.value > 0).map((e, i) => (
                    <Cell key={i} fill={e.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '10px' }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="report-chart">
          <div className="report-chart-title">Inspections per Month (Last 6 Months)</div>
          {!hasMonthlyData ? (
            <p className="report-chart-empty">No inspections recorded.</p>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={data.inspectionsPerMonth} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#6b7280' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#6b7280' }} allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }} />
                <Bar dataKey="count" name="Inspections" fill="#2563eb" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}