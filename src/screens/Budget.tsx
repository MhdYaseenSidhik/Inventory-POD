import { useMemo, useState } from 'react';
import { useApp } from '../data/context';
import { Load } from '../components/Load';
import { Chart } from '../components/Chart';
import { DataTable } from '../components/DataTable';
import { Note, Panel, Screen, Tile, Grid } from '../components/ui';
import { budgetByPeriod, fytdRows, sum } from '../data/selectors';
import { inr, inrFull, pct } from '../data/format';
import type { Row } from '../data/types';

type By = 'month' | 'quarter' | 'fy';
const CY = ['2024', '2025'];

function Body({ budgets, pva }: { budgets: Row[]; pva: Row[] }) {
  const { filtered, categories, filters, manifest } = useApp();
  const [by, setBy] = useState<By>('month');
  const [cy, setCy] = useState('2025');
  const grpOk = useMemo(() => new Set(filtered.map((m) => m.material_group)), [filtered]);
  const typOk = useMemo(() => new Set(filtered.map((m) => m.material_type)), [filtered]);
  const inScope = (r: Row) => grpOk.has(r.material_group) && (!filters.type || r.material_type === filters.type) && typOk.has(r.material_type);
  const b = useMemo(() => budgets.filter((r) => String(r.calendar_year) === cy && inScope(r)), [budgets, cy, grpOk, typOk, filters.type]);
  const p = useMemo(() => pva.filter((r) => r.calendar_month.startsWith(cy) && inScope(r)), [pva, cy, grpOk, typOk, filters.type]);
  const cons = budgetByPeriod(b, by, 'consumption_budget_inr', 'actual_consumption_inr');
  const prb = budgetByPeriod(b, by, 'pr_budget_inr', 'actual_pr_inr');
  const po = budgetByPeriod(p, by, 'plan_value_inr', 'actual_po_value_inr');
  const gr = budgetByPeriod(p, by, 'plan_value_inr', 'actual_gr_value_inr');
  const fy = fytdRows(p, `${cy}-12-31`);
  const poFy = { plan: sum(fy, 'plan_value_inr'), act: sum(fy, 'actual_po_value_inr') };
  const catOf = useMemo(() => new Map(categories.map((c) => [c.material_group, c.category])), [categories]);
  const hier = useMemo(() => {
    const m = new Map<string, { category: string; group: string; type: string; plan: number; po: number; gr: number }>();
    p.forEach((r) => { const k = `${r.material_group}|${r.material_type}`; const a = m.get(k) ?? { category: catOf.get(r.material_group) ?? 'Unmapped', group: r.material_group, type: r.material_type, plan: 0, po: 0, gr: 0 };
      a.plan += r.plan_value_inr; a.po += r.actual_po_value_inr; a.gr += r.actual_gr_value_inr; m.set(k, a); });
    return [...m.values()].map((a) => ({ ...a, variance: a.plan - a.po, variance_pct: a.plan ? ((a.plan - a.po) / a.plan) * 100 : null })).sort((x, y) => Math.abs(y.variance) - Math.abs(x.variance));
  }, [p, catOf]);
  const top = hier.slice(0, 3);
  const opt = useMemo(() => () => ({
    xAxis: { type: 'category' as const, data: po.map((x) => x.key) }, yAxis: { type: 'value' as const, name: 'INR', axisLabel: { formatter: (v: number) => `${(v / 1e7).toFixed(0)} Cr` } },
    tooltip: { trigger: 'axis' as const, valueFormatter: (v: any) => inrFull(Number(v)) },
    series: [{ name: 'Plan', type: 'bar' as const, data: po.map((x) => x.plan) }, { name: 'PO actual', type: 'bar' as const, data: po.map((x) => x.actual) }, { name: 'GR actual', type: 'bar' as const, data: gr.map((x) => x.actual) }],
  }), [po, gr]);
  const cols = [{ key: 'key', label: 'Period' }, { key: 'plan', label: 'Plan / budget', num: true, fmt: inr, title: (v: number) => inrFull(v) }, { key: 'actual', label: 'Actual', num: true, fmt: inr, title: (v: number) => inrFull(v) },
    { key: 'variance', label: 'Variance (Plan - actual)', num: true, fmt: inr, title: (v: number) => inrFull(v) }];
  return (
    <>
      <div className="flex flex-wrap gap-3 items-end no-print">
        <div className="flex flex-col gap-1"><label className="label" htmlFor="b-cy">Calendar year</label><select id="b-cy" className="field" value={cy} onChange={(e) => setCy(e.target.value)}>{CY.map((y) => <option key={y}>{y}</option>)}</select></div>
        <div className="flex flex-col gap-1"><label className="label" htmlFor="b-by">Period</label><select id="b-by" className="field" value={by} onChange={(e) => setBy(e.target.value as By)}><option value="month">Month</option><option value="quarter">Fiscal quarter</option><option value="fy">Fiscal year</option></select></div>
      </div>
      <Grid cols={3}>
        <Tile label={`CY${cy} plan (PO basis)`} value={inr(sum(p, 'plan_value_inr'))} title={inrFull(sum(p, 'plan_value_inr'))} />
        <Tile label={`CY${cy} PO actual`} value={inr(sum(p, 'actual_po_value_inr'))} title={inrFull(sum(p, 'actual_po_value_inr'))} />
        <Tile label="Variance = Plan - PO" value={inr(sum(p, 'plan_value_inr') - sum(p, 'actual_po_value_inr'))} sub="+ means under plan" tone={sum(p, 'plan_value_inr') >= sum(p, 'actual_po_value_inr') ? 'success' : 'danger'} />
      </Grid>
      <Note>Budget filters: group, category and type follow the filters; warehouse and material are not available in budget data (N/A), so those filters are not applied to this screen. Latest fiscal year to date ({fy.length ? fy[0].fiscal_year : 'n/a'} to {manifest.asOf.slice(0, 7)}): plan {inr(poFy.plan)}, PO {inr(poFy.act)}, variance {inr(poFy.plan - poFy.act)}.</Note>
      <Panel title="Plan vs PO and GR" note="Variance = Plan - PO (+ means under plan). Source plan_vs_actual."><Chart label="Plan, PO and GR by period" option={opt} /></Panel>
      <Panel title="PO vs plan"><DataTable name="po_vs_plan" rows={po} cols={cols} /></Panel>
      <Panel title="GR vs plan"><DataTable name="gr_vs_plan" rows={gr} cols={cols} /></Panel>
      <Panel title="Consumption actual vs budget" note="Variance = budget - actual consumption."><DataTable name="consumption_vs_budget" rows={cons} cols={cols} /></Panel>
      <Panel title="PR actual vs PR budget" note="Variance = budget - actual PR value."><DataTable name="pr_vs_budget" rows={prb} cols={cols} /></Panel>
      <Panel title="Category > group > type" note="Sorted by size of variance. Largest variances explained below.">
        <DataTable name="budget_hierarchy" rows={hier} max={15} cols={[{ key: 'category', label: 'Category (proposed*)' }, { key: 'group', label: 'Group' }, { key: 'type', label: 'Type' },
          { key: 'plan', label: 'Plan', num: true, fmt: inr, title: (v) => inrFull(v) }, { key: 'po', label: 'PO', num: true, fmt: inr, title: (v) => inrFull(v) }, { key: 'gr', label: 'GR', num: true, fmt: inr, title: (v) => inrFull(v) },
          { key: 'variance', label: 'Variance = Plan - PO', num: true, fmt: inr, title: (v) => inrFull(v) }, { key: 'variance_pct', label: 'Variance %', num: true, fmt: (v) => pct(v) }]} />
        <ul className="mt-3 text-sm list-disc pl-6">{top.map((t) => <li key={`${t.group}${t.type}`}>{t.group} ({t.type}): PO is {inr(Math.abs(t.variance))} {t.variance >= 0 ? 'under' : 'over'} plan ({pct(t.variance_pct)}); GR is {inr(t.gr)} against PO {inr(t.po)}.</li>)}</ul>
      </Panel>
    </>
  );
}

export default function Budget() {
  return (
    <Screen title="Budget vs actual" lead="Consumption and PR against budgets; PO and GR against plan, calendar 2024 and 2025.">
      <Load files={['budgets', 'plan_vs_actual']}>{(d) => <Body budgets={d.budgets} pva={d.plan_vs_actual} />}</Load>
    </Screen>
  );
}
