import { useMemo } from 'react';
import { useApp } from '../data/context';
import { Load } from '../components/Load';
import { Chart } from '../components/Chart';
import { DataTable } from '../components/DataTable';
import { Backtest, Note, Panel, Screen } from '../components/ui';
import { inr, inrFull } from '../data/format';
import type { Row } from '../data/types';

// Milestone windows. POC = Oct-Dec 2025 (the part 17 window); later windows are 2026 and have predictions only.
const MS = [
  { id: 'POC (3 months)', from: '2025-10-01', to: '2025-12-31', kind: 'backtest' },
  { id: 'Integration (1 month)', from: '2026-01-01', to: '2026-01-31', kind: 'forecast' },
  { id: 'Q1', from: '2026-01-01', to: '2026-03-31', kind: 'forecast' },
  { id: 'Q2', from: '2026-04-01', to: '2026-06-30', kind: 'forecast' },
  { id: 'Q3', from: '2026-07-01', to: '2026-09-30', kind: 'forecast' },
  { id: 'Q4', from: '2026-10-01', to: '2026-12-31', kind: 'forecast' },
  { id: 'Year 1', from: '2026-01-01', to: '2026-12-31', kind: 'forecast' },
];

function Body({ hold, fc, mats }: { hold: Row[]; fc: Row[]; mats: Row[] }) {
  const { ids, manifest } = useApp();
  const cost = useMemo(() => new Map(mats.map((m) => [m.material_id, Number(m.unit_cost_inr) || 0])), [mats]);
  const calc = useMemo(() => {
    const pm = new Map<string, number>(); const am = new Map<string, number>(); const fm = new Map<string, number>();
    hold.forEach((r) => { if (!ids.has(r.material_id) || r.ds < '2025-10-01') return; const c = cost.get(r.material_id) ?? 0; pm.set(r.ds, (pm.get(r.ds) ?? 0) + Number(r.selected ?? 0) * c); am.set(r.ds, (am.get(r.ds) ?? 0) + Number(r.actual ?? 0) * c); });
    fc.forEach((r) => { if (!ids.has(r.material_id)) return; fm.set(r.ds, (fm.get(r.ds) ?? 0) + Number(r.forecast_adjusted ?? 0) * (cost.get(r.material_id) ?? 0)); });
    return { pm, am, fm };
  }, [hold, fc, ids, cost]);
  const dayList = (from: string, to: string) => { const o: string[] = []; for (let t = Date.parse(from); t <= Date.parse(to); t += 864e5) o.push(new Date(t).toISOString().slice(0, 10)); return o; };
  const poc = dayList('2025-10-01', '2025-12-31');
  const cum = (m: Map<string, number>, ds: string[]) => { let s = 0; return ds.map((d) => (s += m.get(d) ?? 0)); };
  const pCum = cum(calc.pm, poc); const aCum = cum(calc.am, poc);
  const y1 = dayList('2026-01-01', '2026-12-31'); const fCum = cum(calc.fm, y1);
  const rows = MS.map((m) => {
    const ds = dayList(m.from, m.to);
    const pred = ds.reduce((s, d) => s + ((m.kind === 'backtest' ? calc.pm : calc.fm).get(d) ?? 0), 0);
    const act = m.kind === 'backtest' ? ds.reduce((s, d) => s + (calc.am.get(d) ?? 0), 0) : null;
    return { milestone: m.id, window: `${m.from} to ${m.to}`, basis: m.kind === 'backtest' ? 'Backtest (prior data only)' : 'Prediction (adjusted forecast)', predicted: pred, actual: act, status: act == null ? `Actuals pending (data ends ${manifest.asOf})` : 'Complete' };
  });
  const o1 = useMemo(() => () => ({ xAxis: { type: 'category' as const, data: poc }, yAxis: { type: 'value' as const, name: 'INR, cumulative', axisLabel: { formatter: (v: number) => `${(v / 1e7).toFixed(0)} Cr` } },
    tooltip: { trigger: 'axis' as const, valueFormatter: (v: any) => inrFull(Number(v)) },
    series: [{ name: 'Predicted (backtest)', type: 'line' as const, showSymbol: false, data: pCum }, { name: 'Actual', type: 'line' as const, showSymbol: false, data: aCum }] }), [pCum, aCum]);
  const o2 = useMemo(() => () => ({ xAxis: { type: 'category' as const, data: y1 }, yAxis: { type: 'value' as const, name: 'INR, cumulative', axisLabel: { formatter: (v: number) => `${(v / 1e7).toFixed(0)} Cr` } },
    tooltip: { trigger: 'axis' as const, valueFormatter: (v: any) => inrFull(Number(v)) },
    series: [{ name: 'Predicted (adjusted forecast)', type: 'line' as const, showSymbol: false, data: fCum }, { name: 'Actual (not yet available)', type: 'line' as const, data: [] }] }), [fCum]);
  return (
    <>
      <Note>Cumulative predicted vs actual demand value (quantity x unit cost, INR). POC covers Oct-Dec 2025, the only window with actuals in the data; Integration, Q1-Q4 and Year 1 are 2026 predictions awaiting actuals. Follows the filters.</Note>
      <Panel title="Milestones" note="POC 3 months, Integration 1 month, Q1-Q4, Year 1."><DataTable name="milestones" rows={rows} cols={[{ key: 'milestone', label: 'Milestone' }, { key: 'window', label: 'Window' }, { key: 'basis', label: 'Basis' },
        { key: 'predicted', label: 'Predicted', num: true, fmt: inr, title: (v) => inrFull(v) }, { key: 'actual', label: 'Actual', num: true, fmt: (v) => (v == null ? 'pending' : inr(v)), title: (v) => inrFull(v) }, { key: 'status', label: 'Status' }]} /></Panel>
      <Panel title="POC: cumulative predicted vs actual" note={<><Backtest /> Oct-Dec 2025 predicted using prior data only.</>}><Chart label="POC cumulative predicted versus actual" option={o1} /></Panel>
      <Panel title="Year 1 (2026): cumulative predicted" note="Prediction only. Actuals appear here once the daily refresh brings 2026 consumption."><Chart label="Year 1 cumulative predicted" option={o2} /></Panel>
    </>
  );
}

export default function Milestones() {
  return (
    <Screen title="Milestones" lead="POC, integration, quarters and year 1 - cumulative predicted against actual.">
      <Load files={['forecast_holdout', 'forecast', 'materials']}>{(d) => <Body hold={d.forecast_holdout} fc={d.forecast} mats={d.materials} />}</Load>
    </Screen>
  );
}
