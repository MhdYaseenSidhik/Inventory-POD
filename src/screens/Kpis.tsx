import { useMemo } from 'react';
import { useApp } from '../data/context';
import { Load } from '../components/Load';
import { Chart } from '../components/Chart';
import { DataTable } from '../components/DataTable';
import { Badge, Note, Panel, Screen } from '../components/ui';
import { kpiSeries, periodEnd, sum } from '../data/selectors';
import { baselineLowest, priorFy, priorFyAverage, prCountByHalf, reviewedShare, vitalAtSs, type KpiRow } from '../data/kpi';
import { fiscalHalf, fiscalYear, inr, inrFull } from '../data/format';
import type { Row } from '../data/types';

const WAPE = (cmp: Row[], h: string) => cmp.find((r) => r.section === 'wape_horizon' && r.method === 'model' && r.value === 'headline' && r.dimension.endsWith(h));

function Body({ d }: { d: Record<string, Row[]> }) {
  const { materials, manifest, filtered } = useApp();
  const anchor = kpiSeries(d.kpis, 'GROSS_INVENTORY_VALUE_INR').at(-1)!.month;
  const rows = useMemo<KpiRow[]>(() => {
    const out: KpiRow[] = [];
    const per = `Month ${anchor}`;
    const vk = (code: string, no: number, name: string, cut: number, mode: 'lower') => {
      const s = kpiSeries(d.kpis, code); const base = baselineLowest(s, anchor); const act = s.at(-1)?.value ?? null;
      const target = base == null ? null : base * (1 - cut / 100);
      void mode;
      out.push({ no, name, baseline: base == null ? 'n/a' : `${inr(base)} (lowest ${priorFy(anchor)} month-end)`, target: target == null ? 'n/a' : `${inr(target)} (-${cut}%)`, actual: act == null ? 'n/a' : inr(act),
        status: act == null || target == null ? 'No data' : act <= target ? 'On target' : 'Off target', period: per, filters: 'Plant total (published monthly); warehouse, type, group, criticality splits use current stock only' });
    };
    vk('GROSS_INVENTORY_VALUE_INR', 1, 'Gross inventory value', 10, 'lower');
    vk('NON_MOVING_VALUE_INR', 2, 'Non-moving inventory (NMI)', 10, 'lower');
    vk('SLOW_MOVING_VALUE_INR', 3, 'Slow-moving inventory (SMI)', 20, 'lower');
    const obs = d.obsolete_since.filter((r) => r.obsolete_since_fy);
    const fyv = (fy: string) => sum(obs.filter((r) => r.obsolete_since_fy === fy), 'inventory_value_inr');
    const cur = fiscalYear(`${anchor}-01`); const pr = priorFy(anchor);
    out.push({ no: 4, name: 'Obsolescence conversion (newly obsolete value)*', baseline: `${inr(fyv(pr))} (${pr})`, target: `${inr(fyv(pr) * 0.95)} (-5%)`, actual: `${inr(fyv(cur))} (${cur} to date)`,
      status: fyv(cur) <= fyv(pr) * 0.95 ? 'On target' : 'Off target', period: cur, filters: 'Rows with an obsolete-since date only (HZL to confirm date*)', assumed: true });
    const w = WAPE(d.model_comparison, 'first 365 days');
    out.push({ no: 5, name: 'Demand forecast accuracy (1 - WAPE)', baseline: 'N/A', target: '100%', actual: w ? `${((1 - w.wape) * 100).toFixed(1)}%` : 'n/a', status: 'Off target', period: 'Backtest 2025, headline series, 365 d', filters: 'Backtest, not live; all headline materials', note: 'Backtest' });
    out.push({ no: 6, name: 'Inventory forecast accuracy (1 - WAPE) > 90%*', baseline: 'N/A', target: '> 90%*', actual: 'Not published', status: 'Not published', period: 'n/a', filters: 'n/a', assumed: true, note: 'Inventory forecast (insights part 1) is not in the published data' });
    out.push({ no: 7, name: 'SM/NM recall and precision*', baseline: 'N/A', target: '100%*', actual: 'Scored outside the dashboard', status: 'Not published', period: 'n/a', filters: 'n/a', assumed: true, note: 'Test-case labels are for scoring only and are never published' });
    const v = vitalAtSs(materials);
    out.push({ no: 8, name: 'Vital + insurance stock at or above safety stock*', baseline: 'N/A', target: '> 95%*', actual: v.pct == null ? 'n/a' : `${v.pct.toFixed(1)}% of ${v.n}`, status: v.pct != null && v.pct > 95 ? 'On target' : 'Off target', period: `As of ${manifest.asOf}`, filters: 'Plant, stocked materials', assumed: true });
    const rv = reviewedShare(d.rop_review);
    out.push({ no: 9, name: 'ROP reviewed*', baseline: 'N/A', target: '100%*', actual: rv == null ? 'n/a' : `${rv.toFixed(1)}%`, status: rv === 100 ? 'On target' : 'Off target', period: `As of ${manifest.asOf}`, filters: 'Stocked materials; "Needs review" counts as not yet reviewed', assumed: true });
    out.push({ no: 10, name: 'Duplicates found', baseline: 'N/A', target: '100% (H/Y)', actual: `${d.duplicates.length} candidate pairs listed`, status: 'Not published', period: 'n/a', filters: 'n/a', note: 'Share found needs the labels, scored outside the dashboard' });
    const cov = d.reorder.length ? (d.reorder.filter((r) => r.recommended_pr_date).length / d.reorder.length) * 100 : null;
    out.push({ no: 11, name: 'PR date coverage*', baseline: 'N/A', target: '100%*', actual: cov == null ? 'n/a' : `${cov.toFixed(1)}% of ${d.reorder.length} advice lines`, status: cov === 100 ? 'On target' : 'Off target', period: `As of ${manifest.asOf}`, filters: 'Advice lines', assumed: true });
    const hc = prCountByHalf(d.prs, fiscalHalf); const hk = [...hc.keys()].sort(); const lastComplete = hk.filter((k) => k < fiscalHalf(`${manifest.asOf}`)).at(-1) ?? '';
    const same = lastComplete ? lastComplete.replace(/FY(\d{4})-\d{2}/, (_m: string, y: string) => `FY${Number(y) - 1}-${String(Number(y)).slice(2)}`) : '';
    const a = hc.get(lastComplete) ?? 0; const b = hc.get(same) ?? 0;
    out.push({ no: 12, name: 'PR count vs same fiscal half', baseline: `${b} PRs (${same})`, target: `${Math.floor(b * 0.9)} (-10%)`, actual: `${a} PRs (${lastComplete})`, status: b && a <= b * 0.9 ? 'On target' : 'Off target', period: lastComplete, filters: 'Plant; all PR types' });
    const doh = kpiSeries(d.kpis, 'DAYS_ON_HAND'); const avg = priorFyAverage(doh, anchor); const q = doh.at(-1)?.value ?? null;
    out.push({ no: 13, name: 'NOM days (DOH*) cut vs prior-FY average', baseline: avg == null ? 'n/a' : `${avg.toFixed(1)} d (average ${priorFy(anchor)})`, target: '>= 1 day lower', actual: q == null || avg == null ? 'n/a' : `${q.toFixed(1)} d (cut ${(avg - q).toFixed(1)} d)`, status: q != null && avg != null && avg - q >= 1 ? 'On target' : 'Off target', period: per, filters: 'Plant', assumed: true });
    return out;
  }, [d, materials, manifest.asOf, anchor]);
  const gross = kpiSeries(d.kpis, 'GROSS_INVENTORY_VALUE_INR');
  const base = baselineLowest(gross, anchor);
  const qEnd = periodEnd(gross, 'quarter');
  const opt = useMemo(() => () => ({
    xAxis: { type: 'category' as const, data: gross.map((s) => s.month) }, yAxis: { type: 'value' as const, name: 'INR', axisLabel: { formatter: (v: number) => `${(v / 1e7).toFixed(0)} Cr` } },
    tooltip: { trigger: 'axis' as const, valueFormatter: (v: any) => inrFull(Number(v)) },
    series: [{ name: 'Gross inventory value (actual)', type: 'line' as const, showSymbol: false, data: gross.map((s) => s.value) },
      { name: 'Target (-10% on baseline)', type: 'line' as const, showSymbol: false, lineStyle: { type: 'dashed' as const }, data: gross.map(() => (base ?? 0) * 0.9) }],
  }), [gross, base]);
  return (
    <>
      <Note>Baselines for KPI 1-3 are the lowest month-end of the prior fiscal year; KPI 5-11 have no baseline (N/A). Values marked * are assumed - HZL to confirm. Small-base percentages are shown beside INR. Current figures are the plant HZL_DEMO_01 totals, so the dashboard filters do not change them ({filtered.length} materials currently selected).</Note>
      <Panel title="KPI scorecard" note={`Latest published month ${anchor}. Simulated baseline data.`}>
        <DataTable name="kpi_scorecard" rows={rows} cols={[{ key: 'no', label: '#', num: true }, { key: 'name', label: 'KPI' }, { key: 'baseline', label: 'Baseline' }, { key: 'target', label: 'Target' }, { key: 'actual', label: 'Actual' },
          { key: 'status', label: 'Status' }, { key: 'period', label: 'Period' }, { key: 'filters', label: 'Filters supported' }, { key: 'note', label: 'Note', fmt: (v) => v ?? '' }]} />
        <div className="mt-2 flex gap-2"><Badge tone="success">On target</Badge><Badge tone="danger">Off target</Badge><Badge>Not published</Badge></div>
      </Panel>
      <Panel title="KPI 1 history against target" note={`Monthly gross inventory value FY2023-24 onward; target = baseline x 0.9 (baseline ${inr(base)}). Quarter-ends: ${qEnd.slice(-4).map((q) => `${q.label} ${inr(q.value)}`).join('; ')}.`}>
        <Chart label="Gross inventory value against target" option={opt} />
      </Panel>
    </>
  );
}

export default function Kpis() {
  return (
    <Screen title="KPIs" lead="Baseline, target, actual, status and period for each KPI.">
      <Load files={['kpis', 'obsolete_since', 'model_comparison', 'rop_review', 'duplicates', 'reorder', 'prs']}>{(d) => <Body d={d} />}</Load>
    </Screen>
  );
}
