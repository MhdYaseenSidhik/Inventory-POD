import { useEffect, useState } from 'react';
import { loadJson } from '../data/loader';
import { DataTable } from './DataTable';
import { Backtest, Panel } from './ui';

interface Cov { native_coverage: number; native_by_type: Record<string, number>; recalibrated_coverage_in_sample: number; recalibrated_by_type: Record<string, number>; recalibrated_out_of_sample_h2: number }
interface Choice { method: string; metric: string; model_wins: boolean }
const p = (v: number) => `${(v * 100).toFixed(1)}%`;

/** P10-P90 coverage before and after recalibration, and the method chosen per demand type (from model_comparison.json). */
export function IntervalCoverage() {
  const [d, setD] = useState<{ interval: Cov; methodChoice: Record<string, Choice> } | null>(null);
  useEffect(() => { loadJson('model_comparison.json').then(setD).catch(() => setD(null)); }, []);
  if (!d) return null;
  const types = Object.keys(d.interval.native_by_type);
  const cov = [{ scope: 'All series', before: d.interval.native_coverage, after: d.interval.recalibrated_coverage_in_sample }]
    .concat(types.map((t) => ({ scope: t, before: d.interval.native_by_type[t], after: d.interval.recalibrated_by_type[t] })));
  const choice = Object.entries(d.methodChoice).map(([t, c]) => ({ type: t, method: c.method, metric: c.metric, model_wins: c.model_wins ? 'Model wins' : 'Baseline used' }));
  return (
    <>
      <Panel title="P10-P90 coverage, before and after recalibration" note={<><Backtest /> Target band 75-85%. Recalibration was needed; out-of-sample (second half of 2025) coverage after recalibration is {p(d.interval.recalibrated_out_of_sample_h2)}. Bounds are never summed.</>}>
        <DataTable name="interval_coverage" rows={cov} cols={[{ key: 'scope', label: 'Demand type' }, { key: 'before', label: 'Before', num: true, fmt: p }, { key: 'after', label: 'After (in sample)', num: true, fmt: p }]} />
      </Panel>
      <Panel title="Method chosen per demand type" note="Where the model loses to a baseline in the backtest, the best baseline is used. Metric differs by type (intermittent is judged monthly, never 0).">
        <DataTable name="method_choice" rows={choice} cols={[{ key: 'type', label: 'Demand type' }, { key: 'method', label: 'Method used' }, { key: 'metric', label: 'Judged on' }, { key: 'model_wins', label: 'Result' }]} />
      </Panel>
    </>
  );
}
