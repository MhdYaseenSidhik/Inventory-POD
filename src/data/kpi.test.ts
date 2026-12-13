import { describe, expect, it } from 'vitest';
import { baselineLowest, priorFy, priorFyAverage, prCountByHalf, quarterAverage, reviewedShare, vitalAtSs } from './kpi';
import { stageOf, transition } from '../lib/workflow';
import { fiscalHalf } from './format';

const s = [
  { month: '2024-04', value: 10 }, { month: '2024-09', value: 6 }, { month: '2025-03', value: 8 },
  { month: '2025-04', value: 9 }, { month: '2025-11', value: 7 }, { month: '2025-12', value: 5 },
];

describe('kpi helpers', () => {
  it('prior fiscal year of an anchor month', () => { expect(priorFy('2025-12')).toBe('FY2024-25'); expect(priorFy('2025-03')).toBe('FY2023-24'); });
  it('baseline is the lowest month-end of the prior fiscal year', () => { expect(baselineLowest(s, '2025-12')).toBe(6); });
  it('prior-FY average', () => { expect(priorFyAverage(s, '2025-12')).toBe(8); });
  it('quarter average uses the fiscal quarter of the anchor', () => { expect(quarterAverage(s, '2025-12')).toBe(6); });
  it('vital and insurance at or above safety stock', () => {
    const m = [{ in_totals: 1, criticality: 'VITAL', available_qty: 5, safety_stock_qty: 4 }, { in_totals: 1, criticality: 'VITAL', available_qty: 1, safety_stock_qty: 4 },
      { in_totals: 1, criticality: 'DESIRABLE', insurance_spare_flag: 'Y', available_qty: 9, safety_stock_qty: 4 }, { in_totals: 1, criticality: 'DESIRABLE', available_qty: 0, safety_stock_qty: 4 }, { in_totals: 0, criticality: 'VITAL', available_qty: 0, safety_stock_qty: 4 }];
    expect(vitalAtSs(m).n).toBe(3);
    expect(Math.round(vitalAtSs(m).pct ?? 0)).toBe(67);
    expect(vitalAtSs([]).pct).toBeNull();
  });
  it('ROP reviewed share counts only stocked rows', () => {
    expect(reviewedShare([{ in_totals: 1, review_status: 'Reviewed' }, { in_totals: 1, review_status: 'Needs review' }, { in_totals: 0, review_status: 'x' }])).toBe(50);
  });
  it('counts PRs per fiscal half', () => {
    const m = prCountByHalf([{ request_date: '2025-05-01' }, { request_date: '2025-06-01' }, { request_date: '2025-11-01' }], fiscalHalf);
    expect(m.get('FY2025-26 H1')).toBe(2); expect(m.get('FY2025-26 H2')).toBe(1);
  });
});

describe('simulated PR workflow', () => {
  it('starts at Suggested and records history with comments', () => {
    let map = {};
    expect(stageOf(map, 'R1')).toBe('Suggested');
    map = transition(map, 'R1', 'Under review', 'checking MOQ');
    map = transition(map, 'R1', 'Approved', 'ok');
    expect(stageOf(map, 'R1')).toBe('Approved');
    expect((map as any).R1.history).toHaveLength(2);
    expect((map as any).R1.history[1]).toMatchObject({ from: 'Under review', to: 'Approved', comment: 'ok' });
  });
});
