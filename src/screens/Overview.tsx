import { useMemo } from 'react';
import { useApp } from '../data/context';
import { Load } from '../components/Load';
import { Chart } from '../components/Chart';
import { DataTable } from '../components/DataTable';
import { Grid, Note, Panel, Screen, Tile } from '../components/ui';
import { inventoryTotals, kpiSeries, valueBy } from '../data/selectors';
import { inr, inrFull, pct } from '../data/format';
import type { Row } from '../data/types';

function Body({ kpis, summary }: { kpis: Row[]; summary: Row[] }) {
  const { filtered, categories } = useApp();
  const t = useMemo(() => inventoryTotals(filtered), [filtered]);
  const turn = useMemo(() => kpiSeries(kpis, 'INVENTORY_TURNOVER'), [kpis]);
  const doh = useMemo(() => kpiSeries(kpis, 'DAYS_ON_HAND'), [kpis]);
  const latest = turn[turn.length - 1];
  const byClass = useMemo(() => valueBy(filtered, (m) => String(m.movement_class_rule)), [filtered]);
  const byGroup = useMemo(() => valueBy(filtered, (m) => m.material_group), [filtered]);
  const catOf = useMemo(() => new Map(categories.map((c) => [c.material_group, c.category])), [categories]);
  const byCat = useMemo(() => valueBy(filtered, (m) => catOf.get(m.material_group) ?? 'Unmapped'), [filtered, catOf]);
  const trend = useMemo(() => () => ({
    xAxis: { type: 'category' as const, data: turn.map((s) => s.month) },
    yAxis: [{ type: 'value' as const, name: 'turns (ratio)' }, { type: 'value' as const, name: 'days', splitLine: { show: false } }],
    series: [{ name: 'Inventory turnover (ratio)', type: 'line' as const, data: turn.map((s) => s.value), showSymbol: false },
      { name: 'Days on hand', type: 'line' as const, yAxisIndex: 1, data: doh.map((s) => s.value), showSymbol: false }],
  }), [turn, doh]);
  const bar = (rows: { key: string; value: number }[], name: string) => () => ({
    grid: { left: 140, right: 24, top: 16, bottom: 24 },
    xAxis: { type: 'value' as const, axisLabel: { formatter: (v: number) => `${(v / 1e7).toFixed(0)} Cr` } },
    yAxis: { type: 'category' as const, data: rows.map((r) => r.key).reverse() },
    tooltip: { trigger: 'item' as const, formatter: (p: any) => `${p.name}<br/>${inrFull(p.value)}` },
    series: [{ name, type: 'bar' as const, data: rows.map((r) => r.value).reverse() }],
  });
  return (
    <>
      <Grid>
        <Tile label="Gross inventory value" value={inr(t.value)} title={inrFull(t.value)} sub={`${t.items} stocked materials (no-stock codes excluded)`} />
        <Tile label="Inventory turnover (published)" value={latest ? latest.value.toFixed(2) : 'n/a'} sub={`ratio, ${latest?.month ?? ''}; plant figure, ignores the filters`} ignores />
        <Tile label="Days on hand (published)" value={doh.length ? `${doh[doh.length - 1].value.toFixed(0)} d` : 'n/a'} sub="plant figure, ignores the filters" ignores />
        <Tile label="Excess on overstock items" value={inr(t.excessValue)} title={inrFull(t.excessValue)} sub={`${t.overstockItems} overstock items (> 1.5 x max); excess = above max`} tone="warning" />
        <Tile label="Slow-moving (91-180 idle d)" value={inr(t.smValue)} title={inrFull(t.smValue)} />
        <Tile label="Non-moving (181-365 idle d)" value={inr(t.nmValue)} title={inrFull(t.nmValue)} />
        <Tile label="Obsolete (>365 idle d)" value={inr(t.obsValue)} title={inrFull(t.obsValue)} tone="danger" />
        <Tile label="Understock / critical shortage" value={`${t.understock} / ${t.critShortage}`} sub="materials, rule-based" tone={t.critShortage ? 'danger' : 'warning'} />
      </Grid>
      <Note>Tiles follow the filters except those marked "Ignores the filters" (published plant KPIs). Rule results (idle days, overstock) beat source flags; differences are in quality.json.</Note>
      <Panel title="Inventory turnover and days on hand, monthly" note={`Published KPI series for plant HZL_DEMO_01, ${turn[0]?.month} to ${latest?.month}. Simulated baseline figures; ratios are never added.`}>
        <Chart label="Turnover and days on hand by month" option={trend} />
      </Panel>
      <Grid cols={3}>
        <Panel title="Value by movement class"><Chart label="Value by class" height={220} option={bar(byClass, 'Value')} /></Panel>
        <Panel title="Value by category (proposed*)"><Chart label="Value by category" height={220} option={bar(byCat, 'Value')} /></Panel>
        <Panel title="Value by material group"><Chart label="Value by group" height={220} option={bar(byGroup.slice(0, 8), 'Value')} /></Panel>
      </Grid>
      <Panel title="Inventory summary" note="Quantities stay per unit of measure; value is added across rows. Unfiltered published summary.">
        <DataTable name="inventory_summary" rows={summary} cols={[
          { key: 'material_type', label: 'Type' }, { key: 'material_group', label: 'Group' }, { key: 'criticality', label: 'Criticality' },
          { key: 'movement_class_rule', label: 'Class' }, { key: 'inventory_status_rule', label: 'Status' }, { key: 'uom', label: 'UoM' },
          { key: 'materials', label: 'Materials', num: true }, { key: 'available_qty', label: 'Qty (per UoM)', num: true, fmt: (v) => Math.round(v).toLocaleString('en-IN') },
          { key: 'value_inr', label: 'Value', num: true, fmt: inr, title: (v) => inrFull(v) }]} />
      </Panel>
      <Note>Obsolete share of value: {pct(t.value ? (t.obsValue / t.value) * 100 : null)} of filtered stock.</Note>
    </>
  );
}

export default function Overview() {
  return (
    <Screen title="Overview" lead="Inventory turnover, value and health of stores and spares.">
      <Load files={['kpis', 'inventory_summary']}>{(d) => <Body kpis={d.kpis} summary={d.inventory_summary} />}</Load>
    </Screen>
  );
}
