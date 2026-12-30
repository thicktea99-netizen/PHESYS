export interface HoursRow {
  date: string;
  total_hours: number | string | null;
  personnel_count: number | string | null;
}

export const toDateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Lost-time injuries include fatalities
export const isLti = (type: string) => type === 'lti' || type === 'fatality';

const sum = (rows: HoursRow[], key: 'total_hours' | 'personnel_count') =>
  rows.reduce((total, r) => total + (Number(r[key]) || 0), 0);

export function manHourStats(rows: HoursRow[], ltiCount: number, lastLtiDate: string | null) {
  const total = sum(rows, 'total_hours');
  const days = new Set(rows.map((r) => r.date)).size;
  return {
    totalManHours: total,
    // hours logged since the most recent lost-time injury
    safeManHours: sum(lastLtiDate ? rows.filter((r) => r.date > lastLtiDate) : rows, 'total_hours'),
    workforce: days ? Math.round(sum(rows, 'personnel_count') / days) : 0,
    // null = cannot be calculated without man-hours
    ltifr: total > 0 ? (ltiCount * 1_000_000) / total : null,
  };
}

export function monthlyTrend(rows: HoursRow[], ltiDates: string[], now = new Date()) {
  if (rows.length === 0) return [];
  return Array.from({ length: 6 }, (_, i) => {
    const month = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    const key = toDateKey(month).slice(0, 7);
    const inMonth = rows.filter((r) => r.date.startsWith(key));
    const lastLti = ltiDates.filter((d) => d.startsWith(key)).sort().pop();
    return {
      month: month.toLocaleString('default', { month: 'short' }),
      totalHours: sum(inMonth, 'total_hours'),
      safeHours: sum(lastLti ? inMonth.filter((r) => r.date > lastLti) : inMonth, 'total_hours'),
    };
  });
}
