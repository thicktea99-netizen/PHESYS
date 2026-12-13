// src/components/inspections/InspectionCharts.tsx
import { memo } from 'react';
import {
  BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell,
} from 'recharts';
import '../../styles/Charts.css';

export type TimeRange = '30d' | '90d' | '6m' | '12m' | 'all';

interface InspectionChartsProps {
  timeRange: TimeRange;
  onTimeRangeChange: (v: TimeRange) => void;
  statusDistribution: { name: string; value: number; color: string }[];
  severityDistribution: { name: string; value: number; color: string }[];
  inspectionsPerMonth: { month: string; count: number }[];
  passRateTrend: { month: string; passRate: number }[];
}

const SEVERITY_COLORS: Record<string, string> = {
  Low: '#93c5fd',
  Medium: '#fcd34d',
  High: '#fb923c',
  Critical: '#ef4444',
  Catastrophic: '#7f1d1d',
};

const STATUS_COLORS: Record<string, string> = {
  Open: '#fcd34d',
  Closed: '#10b981',
};

export function severityColor(name: string): string {
  return SEVERITY_COLORS[name] || '#9ca3af';
}

export function statusColor(name: string): string {
  return STATUS_COLORS[name] || '#9ca3af';
}

const TIME_RANGE_LABELS: Record<TimeRange, string> = {
  '30d': 'Last 30 Days',
  '90d': 'Last 90 Days',
  '6m': 'Last 6 Months',
  '12m': 'Last 12 Months',
  all: 'All Time',
};

function InspectionCharts({
  timeRange,
  onTimeRangeChange,
  statusDistribution,
  severityDistribution,
  inspectionsPerMonth,
  passRateTrend,
}: InspectionChartsProps) {
  return (
    <div className="inspection-charts-wrapper">
      {/* Time range selector */}
      <div className="chart-time-selector">
        <span className="chart-time-label">Time range:</span>
        <div className="chart-time-buttons">
          {(Object.keys(TIME_RANGE_LABELS) as TimeRange[]).map((r) => (
            <button
              key={r}
              type="button"
              className={`chart-time-btn ${timeRange === r ? 'active' : ''}`}
              onClick={() => onTimeRangeChange(r)}
            >
              {TIME_RANGE_LABELS[r]}
            </button>
          ))}
        </div>
      </div>

      {/* Row 1: doughnuts */}
      <div className="charts-row">
        <div className="chart-card">
          <div className="chart-header">
            <h3>Inspection Status</h3>
            <span className="chart-subtitle">All Time</span>
          </div>
          <div className="chart-body">
            {statusDistribution.every(d => d.value === 0) ? (
              <p className="chart-empty">No inspections yet.</p>
            ) : (
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={statusDistribution.filter(d => d.value > 0)}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={95}
                    paddingAngle={2}
                    label={(entry: any) => `${entry.name}: ${entry.value}`}
                    labelLine={false}
                  >
                    {statusDistribution.filter(d => d.value > 0).map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="chart-card">
          <div className="chart-header">
            <h3>Findings by Severity</h3>
            <span className="chart-subtitle">All Time</span>
          </div>
          <div className="chart-body">
            {severityDistribution.every(d => d.value === 0) ? (
              <p className="chart-empty">No findings recorded.</p>
            ) : (
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={severityDistribution.filter(d => d.value > 0)}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={95}
                    paddingAngle={2}
                    label={(entry: any) => `${entry.name}: ${entry.value}`}
                    labelLine={false}
                  >
                    {severityDistribution.filter(d => d.value > 0).map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Row 2: bar + line */}
      <div className="charts-row">
        <div className="chart-card">
          <div className="chart-header">
            <h3>Inspections per Month</h3>
            <span className="chart-subtitle">{TIME_RANGE_LABELS[timeRange]}</span>
          </div>
          <div className="chart-body">
            {inspectionsPerMonth.length === 0 || inspectionsPerMonth.every(d => d.count === 0) ? (
              <p className="chart-empty">No inspections in this period.</p>
            ) : (
              <ResponsiveContainer>
                <BarChart data={inspectionsPerMonth} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                  <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280' }} allowDecimals={false} />
                  <Tooltip cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }} />
                  <Bar dataKey="count" name="Inspections" fill="#2563eb" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="chart-card">
          <div className="chart-header">
            <h3>Pass Rate Trend</h3>
            <span className="chart-subtitle">{TIME_RANGE_LABELS[timeRange]}</span>
          </div>
          <div className="chart-body">
            {passRateTrend.length === 0 || passRateTrend.every(d => d.passRate === 0) ? (
              <p className="chart-empty">No data in this period.</p>
            ) : (
              <ResponsiveContainer>
                <LineChart data={passRateTrend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                  <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280' }} />
                  <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280' }} tickFormatter={(v) => `${v}%`} />
                  <Tooltip formatter={(v: any) => `${Number(v).toFixed(1)}%`} cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }} />
                  <Line type="monotone" dataKey="passRate" name="Pass Rate" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default memo(InspectionCharts);