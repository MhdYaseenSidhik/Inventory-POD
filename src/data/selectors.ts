// Selectors: filter and aggregate. Ratios, percentages and days are never summed; they come from published files.
import type { Filters, Row } from './types';
import { fiscalHalf, fiscalQuarter, fiscalYear } from './format';

export const sum = (rows: Row[], k: string): number => rows.reduce((a, r) => a + (Number(r[k]) || 0), 0);

export function groupBy<T extends Row>(rows: T[], key: (r: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  rows.forEach((r) => { const k = key(r); const a = m.get(k); if (a) a.push(r); else m.set(k, [r]); });
  return m;
}

/** group -> proposed category (categories.json). */
export function categoryOfGroup(categories: Row[]): Map<string, string> {
  const m = new Map<string, string>();
  categories.forEach((c) => m.set(c.material_group, c.category));
  return m;
}

export interface FilterCtx { catOf: Map<string, string>; shutdownIds?: Set<string>; prTypeMats?: Map<string, Set<string>> }

/** Material-level filter. Warehouse = storage location; category is the proposed category of the group. */
export function filterMaterials(mats: Row[], f: Filters, ctx: FilterCtx): Row[] {
  return mats.filter((m) =>
    (!f.wh || m.storage_location_id === f.wh) &&
    (!f.cat || ctx.catOf.get(m.material_group) === f.cat) &&
    (!f.grp || m.material_group === f.grp) &&
    (!f.mat || m.material_id === f.mat) &&
    (!f.type || m.material_type === f.type) &&
    (!f.crit || m.criticality === f.crit) &&
    (!f.cls || m.movement_class_rule === f.cls) &&
    (!f.shut || (f.shut === 'Y' ? m.shutdown_material_flag === 'Y' : m.shutdown_material_flag !== 'Y')) &&
    (!f.prt || !ctx.prTypeMats || ctx.prTypeMats.get(f.prt)?.has(m.material_id)),
  );
}

export const inTotals = (mats: Row[]): Row[] => mats.filter((m) => m.in_totals === 1 || m.in_totals === true);

export function hasFilter(f: Filters): boolean {
  return Object.values(f).some(Boolean);
}

export function distinct(rows: Row[], k: string): string[] {
  return [...new Set(rows.map((r) => r[k]).filter((v) => v !== null && v !== undefined && v !== ''))].map(String).sort();
}

/** Inventory tiles from filtered materials (rule results). Days on hand is value-weighted, never summed. */
export function inventoryTotals(mats: Row[]) {
  const t = inTotals(mats);
  const value = sum(t, 'inventory_value_inr');
  const byClass = (c: string) => t.filter((m) => m.movement_class_rule === c);
  const over = t.filter((m) => m.rule_overstock === 1);
  return {
    items: t.length,
    value,
    smValue: sum(byClass('SLOW_MOVING'), 'inventory_value_inr'),
    nmValue: sum(byClass('NON_MOVING'), 'inventory_value_inr'),
    obsValue: sum(byClass('OBSOLETE'), 'inventory_value_inr'),
    activeValue: sum(byClass('ACTIVE'), 'inventory_value_inr'),
    overstockItems: over.length,
    excessValue: sum(over, 'excess_value_inr'),
    understock: t.filter((m) => m.rule_status === 'UNDERSTOCK').length,
    critShortage: t.filter((m) => m.rule_status === 'CRITICAL_SHORTAGE').length,
    doh180: t.filter((m) => (m.days_on_hand ?? 0) > 180).length,
  };
}

export function valueBy(mats: Row[], key: (m: Row) => string, valueKey = 'inventory_value_inr') {
  const g = groupBy(inTotals(mats), key);
  return [...g.entries()].map(([k, v]) => ({ key: k, value: sum(v, valueKey), items: v.length })).sort((a, b) => b.value - a.value);
}

/** KPI series from kpis.json (published monthly figures; All = plant HZL_DEMO_01). */
export function kpiSeries(kpis: Row[], code: string): { month: string; value: number }[] {
  return kpis.filter((r) => r.kpi_code === code).map((r) => ({ month: r.posting_month as string, value: Number(r.kpi_value) })).sort((a, b) => a.month.localeCompare(b.month));
}

/** Month-end value of a published monthly KPI per fiscal period (last month inside the period). */
export function periodEnd(series: { month: string; value: number }[], by: 'month' | 'quarter' | 'fy') {
  const key = (m: string) => (by === 'month' ? m : by === 'quarter' ? fiscalQuarter(`${m}-01`) : fiscalYear(`${m}-01`));
  const map = new Map<string, { month: string; value: number }>();
  series.forEach((s) => map.set(key(s.month), s));
  return [...map.entries()].map(([label, s]) => ({ label, month: s.month, value: s.value }));
}

/** Monthly sums of a daily series for a set of materials (units are never mixed: one uom per call). */
export function monthlyNet(rows: Row[], ids: Set<string>, uom?: string): Map<string, number> {
  const m = new Map<string, number>();
  rows.forEach((r) => {
    if (!ids.has(r.material_id) || (uom && r.uom !== uom)) return;
    const k = (r.posting_date as string).slice(0, 7);
    m.set(k, (m.get(k) ?? 0) + Number(r.net_qty));
  });
  return m;
}

/** MTD / YTD (calendar and fiscal) quantity per UoM at an as-of date. */
export function mtdYtd(rows: Row[], ids: Set<string>, asOf: string) {
  const ym = asOf.slice(0, 7);
  const cy = asOf.slice(0, 4);
  const fy = fiscalYear(asOf);
  const out = new Map<string, { mtd: number; ytd: number; fytd: number; pmtd: number; pytd: number; pfytd: number }>();
  const prevYear = String(Number(cy) - 1);
  const asOfPrev = `${prevYear}${asOf.slice(4)}`;
  const prevFy = fiscalYear(`${prevYear}${asOf.slice(4)}`);
  const dayOf = asOf.slice(8, 10);
  rows.forEach((r) => {
    if (!ids.has(r.material_id)) return;
    const d = r.posting_date as string;
    const a = out.get(r.uom) ?? { mtd: 0, ytd: 0, fytd: 0, pmtd: 0, pytd: 0, pfytd: 0 };
    const q = Number(r.net_qty);
    if (d.slice(0, 7) === ym) a.mtd += q;
    if (d.slice(0, 4) === cy && d <= asOf) a.ytd += q;
    if (fiscalYear(d) === fy && d <= asOf) a.fytd += q;
    if (d.slice(0, 7) === `${prevYear}${ym.slice(4)}` && d.slice(8, 10) <= dayOf) a.pmtd += q;
    if (d.slice(0, 4) === prevYear && d <= asOfPrev) a.pytd += q;
    if (fiscalYear(d) === prevFy && d <= asOfPrev) a.pfytd += q;
    out.set(r.uom, a);
  });
  return out;
}

/** Variance = Plan - PO (+ means under plan), recomputed from plan and PO values. */
export const variance = (plan: number, po: number): number => plan - po;

export interface BudgetAgg { key: string; plan: number; actual: number; variance: number }

/** Budget vs actual per period; ratios are recomputed from sums, never summed. */
export function budgetByPeriod(rows: Row[], by: 'month' | 'quarter' | 'fy', planK: string, actK: string): BudgetAgg[] {
  const key = (m: string) => (by === 'month' ? m : by === 'quarter' ? fiscalQuarter(`${m}-01`) : fiscalYear(`${m}-01`));
  const g = groupBy(rows, (r) => key(r.calendar_month));
  return [...g.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => {
    const plan = sum(v, planK); const actual = sum(v, actK);
    return { key: k, plan, actual, variance: plan - actual };
  });
}

/** FYTD months of the fiscal year containing asOf. */
export function fytdRows(rows: Row[], asOf: string, monthKey = 'calendar_month'): Row[] {
  const fy = fiscalYear(asOf);
  return rows.filter((r) => fiscalYear(`${r[monthKey]}-01`) === fy && r[monthKey] <= asOf.slice(0, 7));
}

export { fiscalHalf, fiscalQuarter, fiscalYear };

/** Pipeline-covered below-ROP: available <= ROP but available + open PO + open PR >= ROP. */
export function pipelineCovered(r: Row): boolean {
  return r.available_qty <= r.reorder_point_qty && r.available_qty + (r.open_po_qty || 0) + (r.open_pr_qty || 0) >= r.reorder_point_qty;
}

/** Shutdown windows as ISO ranges, for chart shading. */
export function shutdownRanges(shutdowns: Row[]): { start: string; end: string; id: string; status: string }[] {
  return shutdowns.map((s) => ({ start: s.planned_start_date, end: s.planned_end_date, id: s.shutdown_id, status: s.status }));
}

/** Weighted-by-value share helper used for tiles: share = part / whole, whole > 0. */
export const share = (part: number, whole: number): number | null => (whole > 0 ? (part / whole) * 100 : null);
