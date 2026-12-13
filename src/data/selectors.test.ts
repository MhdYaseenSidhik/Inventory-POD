import { describe, expect, it } from 'vitest';
import { EMPTY_FILTERS } from './types';
import { budgetByPeriod, filterMaterials, inventoryTotals, kpiSeries, mtdYtd, periodEnd, pipelineCovered, variance } from './selectors';
import { fiscalHalf, fiscalQuarter, fiscalYear, inr, inrFull } from './format';
import { toCsv } from '../lib/csv';

const mats = [
  { material_id: 'A', material_type: 'ZSPR', material_group: 'G1', storage_location_id: 'W1', criticality: 'VITAL', movement_class_rule: 'ACTIVE', shutdown_material_flag: 'Y', in_totals: 1, inventory_value_inr: 100, rule_status: 'UNDERSTOCK', rule_overstock: 0, excess_value_inr: 0, days_on_hand: 10 },
  { material_id: 'B', material_type: 'ZSPN', material_group: 'G2', storage_location_id: 'W2', criticality: 'DESIRABLE', movement_class_rule: 'OBSOLETE', shutdown_material_flag: 'N', in_totals: 1, inventory_value_inr: 50, rule_status: 'OVERSTOCK', rule_overstock: 1, excess_value_inr: 20, days_on_hand: 400 },
  { material_id: 'C', material_type: 'ZSPN', material_group: 'G2', storage_location_id: null, criticality: 'DESIRABLE', movement_class_rule: null, shutdown_material_flag: 'N', in_totals: 0, inventory_value_inr: null, rule_status: 'NO_STOCK_ROW', rule_overstock: null, excess_value_inr: null, days_on_hand: null },
];
const ctx = { catOf: new Map([['G1', 'Cat1'], ['G2', 'Cat2']]) };

describe('filterMaterials', () => {
  it('returns all with empty filters', () => expect(filterMaterials(mats, EMPTY_FILTERS, ctx)).toHaveLength(3));
  it('filters by warehouse, category, group, type, crit, class and shutdown', () => {
    expect(filterMaterials(mats, { ...EMPTY_FILTERS, wh: 'W1' }, ctx).map((m) => m.material_id)).toEqual(['A']);
    expect(filterMaterials(mats, { ...EMPTY_FILTERS, cat: 'Cat2' }, ctx)).toHaveLength(2);
    expect(filterMaterials(mats, { ...EMPTY_FILTERS, grp: 'G2', type: 'ZSPN', cls: 'OBSOLETE' }, ctx).map((m) => m.material_id)).toEqual(['B']);
    expect(filterMaterials(mats, { ...EMPTY_FILTERS, crit: 'VITAL', shut: 'Y' }, ctx).map((m) => m.material_id)).toEqual(['A']);
  });
  it('filters by PR type through the material map', () => {
    const c = { ...ctx, prTypeMats: new Map([['ZSDN', new Set(['B'])]]) };
    expect(filterMaterials(mats, { ...EMPTY_FILTERS, prt: 'ZSDN' }, c).map((m) => m.material_id)).toEqual(['B']);
  });
});

describe('inventoryTotals', () => {
  it('excludes no-stock codes and splits by class', () => {
    const t = inventoryTotals(mats);
    expect(t.items).toBe(2);
    expect(t.value).toBe(150);
    expect(t.obsValue).toBe(50);
    expect(t.excessValue).toBe(20);
    expect(t.overstockItems).toBe(1);
    expect(t.understock).toBe(1);
    expect(t.doh180).toBe(1);
  });
});

describe('periods and variance', () => {
  it('fiscal helpers use Apr-Mar and halves Apr-Sep / Oct-Mar', () => {
    expect(fiscalYear('2025-03-31')).toBe('FY2024-25');
    expect(fiscalYear('2025-04-01')).toBe('FY2025-26');
    expect(fiscalHalf('2025-10-05')).toBe('FY2025-26 H2');
    expect(fiscalHalf('2025-09-30')).toBe('FY2025-26 H1');
    expect(fiscalQuarter('2026-01-15')).toBe('FY2025-26 Q4');
  });
  it('Variance = Plan - PO, positive means under plan', () => {
    expect(variance(100, 80)).toBe(20);
    expect(variance(100, 130)).toBe(-30);
  });
  it('aggregates budgets by quarter from sums', () => {
    const rows = [
      { calendar_month: '2025-04', p: 10, a: 4 }, { calendar_month: '2025-05', p: 10, a: 12 }, { calendar_month: '2025-07', p: 5, a: 5 },
    ];
    const q = budgetByPeriod(rows, 'quarter', 'p', 'a');
    expect(q).toEqual([{ key: 'FY2025-26 Q1', plan: 20, actual: 16, variance: 4 }, { key: 'FY2025-26 Q2', plan: 5, actual: 5, variance: 0 }]);
  });
  it('takes the last month of each period for published monthly KPIs', () => {
    const s = kpiSeries([{ kpi_code: 'X', posting_month: '2025-05', kpi_value: 2 }, { kpi_code: 'X', posting_month: '2025-04', kpi_value: 1 }, { kpi_code: 'Y', posting_month: '2025-04', kpi_value: 9 }], 'X');
    expect(s).toEqual([{ month: '2025-04', value: 1 }, { month: '2025-05', value: 2 }]);
    expect(periodEnd(s, 'quarter')).toEqual([{ label: 'FY2025-26 Q1', month: '2025-05', value: 2 }]);
  });
});

describe('mtdYtd', () => {
  it('keeps quantity per unit of measure', () => {
    const rows = [
      { material_id: 'A', posting_date: '2025-12-05', net_qty: 5, uom: 'EA' }, { material_id: 'A', posting_date: '2025-04-05', net_qty: 7, uom: 'EA' },
      { material_id: 'B', posting_date: '2025-12-10', net_qty: 3, uom: 'L' }, { material_id: 'Z', posting_date: '2025-12-10', net_qty: 99, uom: 'EA' },
      { material_id: 'A', posting_date: '2024-12-05', net_qty: 2, uom: 'EA' },
    ];
    const r = mtdYtd(rows, new Set(['A', 'B']), '2025-12-31');
    expect(r.get('EA')).toMatchObject({ mtd: 5, ytd: 12, fytd: 12, pmtd: 2 });
    expect(r.get('L')).toMatchObject({ mtd: 3, ytd: 3 });
  });
});

describe('pipelineCovered', () => {
  it('flags below-ROP items whose stock plus pipeline reaches ROP', () => {
    expect(pipelineCovered({ available_qty: 5, reorder_point_qty: 10, open_po_qty: 6, open_pr_qty: 0 })).toBe(true);
    expect(pipelineCovered({ available_qty: 5, reorder_point_qty: 10, open_po_qty: 1, open_pr_qty: 0 })).toBe(false);
    expect(pipelineCovered({ available_qty: 15, reorder_point_qty: 10, open_po_qty: 6, open_pr_qty: 0 })).toBe(false);
  });
});

describe('formatting', () => {
  it('formats INR in crore and lakh with the full value available', () => {
    expect(inr(12345678)).toBe('INR 1.23 Cr');
    expect(inr(250000)).toBe('INR 2.50 L');
    expect(inrFull(12345678)).toBe('INR 1,23,45,678');
  });
  it('escapes CSV cells', () => expect(toCsv([{ a: 'x,"y"', b: 1 }])).toBe('a,b\n"x,""y""",1'));
});
