// KPI calculations from published files only. Baselines for KPI 1-3 = lowest month-end value of the prior fiscal year.
import { fiscalYear } from './format';
import type { Row } from './types';

export interface Pt { month: string; value: number }
export interface KpiRow { no: number; name: string; baseline: string; target: string; actual: string; status: 'On target' | 'Off target' | 'No data' | 'Not published'; period: string; filters: string; note?: string; assumed?: boolean }

/** Prior fiscal year of an anchor month (yyyy-mm). */
export function priorFy(month: string): string {
  const fy = fiscalYear(`${month}-01`);
  const s = Number(fy.slice(2, 6)) - 1;
  return `FY${s}-${String(s + 1).slice(2)}`;
}

export function baselineLowest(series: Pt[], anchor: string): number | null {
  const p = priorFy(anchor);
  const v = series.filter((s) => fiscalYear(`${s.month}-01`) === p).map((s) => s.value);
  return v.length ? Math.min(...v) : null;
}

export function priorFyAverage(series: Pt[], anchor: string): number | null {
  const p = priorFy(anchor);
  const v = series.filter((s) => fiscalYear(`${s.month}-01`) === p).map((s) => s.value);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

/** Average of the months of the fiscal quarter that contains the anchor month. */
export function quarterAverage(series: Pt[], anchor: string): number | null {
  const m = Number(anchor.slice(5, 7));
  const first = m >= 10 ? 10 : m >= 7 ? 7 : m >= 4 ? 4 : 1;
  const y = anchor.slice(0, 4);
  const v = series.filter((s) => s.month.slice(0, 4) === y && Number(s.month.slice(5, 7)) >= first && s.month <= anchor && Number(s.month.slice(5, 7)) < first + 3).map((s) => s.value);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

/** Share of vital or insurance stocked materials whose available qty is at or above safety stock (percent). */
export function vitalAtSs(mats: Row[]): { pct: number | null; n: number } {
  const t = mats.filter((m) => m.in_totals === 1 && (m.criticality === 'VITAL' || m.insurance_spare_flag === 'Y'));
  if (!t.length) return { pct: null, n: 0 };
  return { pct: (t.filter((m) => m.available_qty >= (m.safety_stock_qty ?? 0)).length / t.length) * 100, n: t.length };
}

export const reviewedShare = (rop: Row[]): number | null => {
  const t = rop.filter((r) => r.in_totals === 1);
  return t.length ? (t.filter((r) => r.review_status === 'Reviewed').length / t.length) * 100 : null;
};

/** PR lines per fiscal half, keyed "FY2025-26 H1". */
export function prCountByHalf(prs: Row[], half: (iso: string) => string): Map<string, number> {
  const m = new Map<string, number>();
  prs.forEach((p) => { if (p.request_date) { const k = half(p.request_date); m.set(k, (m.get(k) ?? 0) + 1); } });
  return m;
}
