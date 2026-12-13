import { useMemo, useState } from 'react';
import { useApp } from '../data/context';
import { Load } from '../components/Load';
import { Chart } from '../components/Chart';
import { DataTable } from '../components/DataTable';
import { Backtest, Badge, Grid, Note, Panel, Screen, Tile } from '../components/ui';
import { inr, inrFull, pct, qty } from '../data/format';
import { sum } from '../data/selectors';
import { IntervalCoverage } from '../components/IntervalCoverage';
import type { Row } from '../data/types';

const H = (h: string) => ({ '2026-03-31': '31 Mar 2026', '2026-06-30': '30 Jun 2026', '2026-12-31': '31 Dec 2026' }[h] ?? h);

function Body({ fc, hold, series, cmp, adj, req, shut }: { fc: Row[]; hold: Row[]; series: Row[]; cmp: Row[]; adj: Row[]; req: Row[]; shut: Row[] }) {
  const { ids, filtered, filters } = useApp();
  const pool = useMemo(() => filtered.filter((m) => m.has_stock === 1 && series.some((s) => s.material_id === m.material_id && s.in_model === 1)), [filtered, series]);
  const [pick, setPick] = useState('');
  const mat = filters.mat || pick || pool[0]?.material_id || '';
  const m = pool.find((x) => x.material_id === mat) ?? pool[0];
  const mf = useMemo(() => fc.filter((r) => r.material_id === m?.material_id), [fc, m]);
  const mh = useMemo(() => hold.filter((r) => r.material_id === m?.material_id), [hold, m]);
  const weekly = <T extends Row>(rows: T[], k: string) => { const o = new Map<string, number>(); rows.forEach((r) => { const d = new Date(r.ds); const w = new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10); o.set(w, (o.get(w) ?? 0) + Number(r[k] ?? 0)); }); return o; };
  const f26 = useMemo(() => ({ o: weekly(mf, 'forecast_original'), a: weekly(mf, 'forecast_adjusted') }), [mf]);
  const weeks = [...f26.a.keys()].sort();
  const shade = shut.filter((s) => s.planned_end_date >= '2026-01-01' && s.planned_start_date <= '2026-12-31').map((s) => [{ xAxis: s.planned_start_date, name: s.shutdown_id }, { xAxis: s.planned_end_date }]);
  const opt = useMemo(() => (t: (n: string) => string) => ({
    xAxis: { type: 'category' as const, data: weeks }, yAxis: { type: 'value' as const, name: `weekly qty (${m?.uom ?? ''})` },
    series: [
      { name: 'Forecast, original (prediction)', type: 'line' as const, showSymbol: false, data: weeks.map((w) => f26.o.get(w) ?? 0) },
      { name: 'Forecast, adjusted (prediction)', type: 'line' as const, showSymbol: false, data: weeks.map((w) => f26.a.get(w) ?? 0),
        markArea: { itemStyle: { color: t('shade') }, label: { color: t('text-muted') }, data: shade as any } }],
  }), [weeks, f26, m, shut]);
  const hw = useMemo(() => ({ a: weekly(mh, 'actual'), p: weekly(mh, 'selected') }), [mh]);
  const hweeks = [...hw.a.keys()].sort();
  const hopt = useMemo(() => () => ({
    xAxis: { type: 'category' as const, data: hweeks }, yAxis: { type: 'value' as const, name: `weekly qty (${m?.uom ?? ''})` },
    series: [{ name: 'Actual 2025', type: 'line' as const, showSymbol: false, data: hweeks.map((w) => hw.a.get(w) ?? 0) },
      { name: 'Backtest prediction (train 2022-2024)', type: 'line' as const, showSymbol: false, data: hweeks.map((w) => hw.p.get(w) ?? 0) }],
  }), [hweeks, hw, m]);
  const leader = cmp.find((r) => r.section === 'leaderboard');
  const hz = cmp.filter((r) => r.section === 'wape_horizon');
  const reqF = req.filter((r) => ids.has(r.material_id) && r.in_totals === 1);
  const reqBy = ['2026-03-31', '2026-06-30', '2026-12-31'].map((h) => { const v = reqF.filter((r) => r.horizon_end === h); return { horizon: H(h), items: v.length, gross: sum(v, 'gross_inr'), net: sum(v, 'net_inr') }; });
  const adjRows = adj.filter((r) => ids.has(r.material_id) && r.corrected === 1);
  return (
    <>
      <Grid>
        <Tile label="Model (Context Flow)" value={String(leader?.method ?? 'n/a')} sub={`overall RMSE ${leader?.rmse ?? 'n/a'} - one validation figure, not a headline`} />
        {hz.filter((r) => r.method === 'model').slice(0, 3).map((r) => <Tile key={r.dimension} label={`WAPE ${r.dimension.replace('all series, ', '')}`} value={pct(r.wape, 1, true)} sub="backtest, model" />)}
      </Grid>
      <Panel title="2026 daily forecast, shown weekly" actions={<select aria-label="Material" className="field" value={m?.material_id ?? ''} onChange={(e) => setPick(e.target.value)}>{pool.map((p) => <option key={p.material_id} value={p.material_id}>{p.material_id} {p.material_description}</option>)}</select>}
        note={<>Prediction, horizon 1 Jan - 31 Dec 2026, unit {m?.uom}. Shaded bands are planned shutdowns. Original and adjusted shown; covariates (shutdown day, planned maintenance, season) passed for 2026. P10-P90 band is in forecast.json, not summed.</>}>
        {mf.length ? <Chart label="2026 forecast, original and adjusted" option={opt} /> : <p className="text-muted">No forecast rows for the selected filters.</p>}
      </Panel>
      <Panel title="Holdout 2025 - actual vs backtest prediction" note={<><Backtest /> Model trained on 2022-2024 only, scored on 2025.</>}>
        {mh.length ? <Chart label="2025 holdout backtest" option={hopt} /> : <p className="text-muted">No holdout rows.</p>}
      </Panel>
      <Panel title="Backtest accuracy by horizon" note="All 76 modelled series, 2025 holdout. Backtest, not live performance.">
        <DataTable name="backtest_wape_horizon" rows={cmp.filter((r) => r.section === 'wape_horizon')} cols={[
          { key: 'dimension', label: 'Window' }, { key: 'method', label: 'Method' }, { key: 'wape', label: 'WAPE', num: true, fmt: (v) => pct(v, 1, true) },
          { key: 'bias', label: 'Bias', num: true, fmt: (v) => pct(v, 1, true) }, { key: 'mae', label: 'MAE', num: true, fmt: (v) => (v == null ? 'n/a' : v.toFixed(1)) }, { key: 'n', label: 'Obs', num: true }]} />
      </Panel>
      <Panel title="Backtest by demand type, group and XYZ" note="Per-type results; where the model loses the best baseline is used (see series table).">
        <DataTable name="backtest_by_dimension" rows={cmp.filter((r) => r.section === 'backtest_daily' || r.section === 'shutdown_days')} cols={[
          { key: 'section', label: 'Section' }, { key: 'dimension', label: 'By' }, { key: 'value', label: 'Value' }, { key: 'method', label: 'Method' },
          { key: 'wape', label: 'WAPE', num: true, fmt: (v) => pct(v, 1, true) }, { key: 'bias', label: 'Bias', num: true, fmt: (v) => pct(v, 1, true) }, { key: 'rmse', label: 'RMSE', num: true, fmt: (v) => (v == null ? 'n/a' : v.toFixed(2)) }]} max={12} />
      </Panel>
      <IntervalCoverage />
      <Panel title="Requirement forecast (adjusted forecast + projects)" note="gross = forecast + project; net = max(0, gross + safety stock - stock - open PO due). INR. Follows the filters; no-stock codes excluded.">
        <DataTable name="requirement_totals" rows={reqBy} cols={[{ key: 'horizon', label: 'To' }, { key: 'items', label: 'Materials', num: true },
          { key: 'gross', label: 'Gross', num: true, fmt: inr, title: (v) => inrFull(v) }, { key: 'net', label: 'Net', num: true, fmt: inr, title: (v) => inrFull(v) }]} />
        <DataTable name="requirement_forecast" rows={reqF} max={15} cols={[
          { key: 'material_id', label: 'Material' }, { key: 'horizon', label: 'Horizon' }, { key: 'uom', label: 'UoM' }, { key: 'forecast_qty', label: 'Forecast', num: true, fmt: (v, r) => qty(v, r.uom) },
          { key: 'project_qty', label: 'Project', num: true, fmt: (v) => qty(v) }, { key: 'gross_qty', label: 'Gross', num: true, fmt: (v) => qty(v) }, { key: 'net_qty', label: 'Net', num: true, fmt: (v) => qty(v) },
          { key: 'net_inr', label: 'Net value', num: true, fmt: inr, title: (v) => inrFull(v) }, { key: 'forecast_method', label: 'Method' }, { key: 'reason', label: 'Reason', fmt: (v) => v ?? '' }]} />
      </Panel>
      <Panel title="Oct-Dec 2025 correction and 2026 adjustments" note={<><Backtest /> Months with &gt;20% deviation correct the next month, prior data only. Corrected rows listed.</>}>
        <DataTable name="forecast_adjustment" rows={adjRows} cols={[{ key: 'scope', label: 'Scope' }, { key: 'month', label: 'Month' }, { key: 'material_id', label: 'Material' }, { key: 'uom', label: 'UoM' },
          { key: 'prior_deviation_pct', label: 'Prior-month deviation', num: true, fmt: (v) => (v == null ? 'n/a' : `${Number(v).toFixed(1)}%`) }, { key: 'original_qty', label: 'Original', num: true, fmt: (v) => qty(v) },
          { key: 'actual_qty', label: 'Actual', num: true, fmt: (v) => qty(v) }, { key: 'adjusted_qty', label: 'Adjusted', num: true, fmt: (v) => qty(v) }, { key: 'gain_qty', label: 'Gain', num: true, fmt: (v) => qty(v) }]} max={12} />
      </Panel>
      <Panel title="Series, demand type and method used"><DataTable name="forecast_series" rows={series.filter((s) => ids.has(s.material_id))} max={12} cols={[
        { key: 'material_id', label: 'Material' }, { key: 'demand_type_backtest', label: 'Demand type' }, { key: 'xyz_train', label: 'XYZ' }, { key: 'method_used', label: 'Method used' },
        { key: 'headline', label: 'In headline', fmt: (v) => (v ? 'Yes' : 'No') }, { key: 'reason', label: 'Reason', fmt: (v) => v ?? '' }]} /></Panel>
      <Note>Predictions are labelled as such. <Badge tone="info">Backtest</Badge> = scored on 2025 using prior data only. Forecast bounds are never summed.</Note>
    </>
  );
}

export default function Forecast() {
  return (
    <Screen title="Forecast" lead="Daily demand forecast, backtest, correction and requirement forecast.">
      <Load files={['forecast', 'forecast_holdout', 'forecast_series', 'model_comparison', 'forecast_adjustment', 'requirement_forecast', 'shutdowns']}>
        {(d) => <Body fc={d.forecast} hold={d.forecast_holdout} series={d.forecast_series} cmp={d.model_comparison} adj={d.forecast_adjustment} req={d.requirement_forecast} shut={d.shutdowns} />}
      </Load>
    </Screen>
  );
}
