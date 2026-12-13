import { useMemo } from 'react';
import { useApp } from '../data/context';
import { Load } from '../components/Load';
import { Chart } from '../components/Chart';
import { DataTable } from '../components/DataTable';
import { Badge, Grid, Note, Panel, Screen, Tile } from '../components/ui';
import { inventoryTotals, sum, valueBy, groupBy } from '../data/selectors';
import { days, inr, inrFull, qty } from '../data/format';
import type { Row } from '../data/types';

function Body({ pipeline, stockWh }: { pipeline: Row[]; stockWh: Row[] }) {
  const { filtered, filters } = useApp();
  const pipe = useMemo(() => new Map(pipeline.map((p) => [p.material_id, p])), [pipeline]);
  const t = useMemo(() => inventoryTotals(filtered), [filtered]);
  const rows = useMemo(() => filtered.map((m) => {
    const p = pipe.get(m.material_id);
    const below = m.has_stock === 1 && m.available_qty <= m.reorder_point_qty;
    const covered = below && !!p && m.available_qty + (p.pipeline_qty || 0) >= m.reorder_point_qty;
    return { ...m, open_po_qty: p?.open_po_qty ?? 0, open_pr_qty: p?.open_pr_qty ?? 0, next_promised_date: p?.next_promised_date ?? null,
      rop_flag: !m.has_stock ? 'No stock row' : below ? (covered ? 'Below ROP - pipeline covered' : 'Below ROP') : 'OK' };
  }), [filtered, pipe]);
  const covered = rows.filter((r) => r.rop_flag === 'Below ROP - pipeline covered').length;
  const below = rows.filter((r) => r.rop_flag === 'Below ROP').length;
  const whRows = useMemo(() => valueBy(filtered, (m) => String(m.storage_location_id ?? 'n/a').replace('HZL_DEMO_01_', '')), [filtered]);
  const byUom = useMemo(() => [...groupBy(filtered.filter((m) => m.in_totals === 1), (m) => m.uom).entries()].map(([u, v]) => ({ uom: u, qty: sum(v, 'available_qty'), items: v.length })), [filtered]);
  const whFiltered = stockWh.filter((r) => (!filters.wh || r.warehouse_id === filters.wh) && (!filters.type || r.material_type === filters.type) && (!filters.grp || r.material_group === filters.grp) && (!filters.cls || r.movement_class_rule === filters.cls));
  const whOpt = useMemo(() => () => ({
    grid: { left: 80, right: 24, top: 16, bottom: 24 },
    xAxis: { type: 'value' as const, axisLabel: { formatter: (v: number) => `${(v / 1e7).toFixed(0)} Cr` } },
    yAxis: { type: 'category' as const, data: whRows.map((r) => r.key).reverse() },
    tooltip: { trigger: 'item' as const, formatter: (p: any) => `${p.name}<br/>${inrFull(p.value)}` },
    series: [{ type: 'bar' as const, name: 'Value', data: whRows.map((r) => r.value).reverse() }],
  }), [whRows]);
  return (
    <>
      <Grid>
        <Tile label="Stocked materials" value={String(t.items)} sub="no-stock codes are listed but not in totals" />
        <Tile label="Stock value" value={inr(t.value)} title={inrFull(t.value)} />
        <Tile label="Below ROP, not covered" value={String(below)} tone={below ? 'danger' : 'success'} sub="available <= reorder point, pipeline does not reach it" />
        <Tile label="Below ROP, pipeline covered" value={String(covered)} tone="warning" sub="open POs and PRs bring stock + pipeline to ROP" />
      </Grid>
      <Note>Quantities are per unit of measure and never added across units: {byUom.map((u) => `${qty(u.qty, u.uom)} (${u.items} items)`).join('; ') || 'none'}.</Note>
      <Grid cols={2}>
        <Panel title="Stock value by warehouse" note="Warehouse = storage location. Follows the filters."><Chart label="Stock value by warehouse" height={240} option={whOpt} /></Panel>
        <Panel title="Stock by warehouse, type and group" note="Published stock_wh; follows warehouse, type, group and class filters (ignores criticality, material, shutdown, PR type).">
          <DataTable name="stock_wh" rows={whFiltered} cols={[
            { key: 'warehouse_id', label: 'Warehouse', fmt: (v) => String(v).replace('HZL_DEMO_01_', '') }, { key: 'material_type', label: 'Type' }, { key: 'material_group', label: 'Group' },
            { key: 'movement_class_rule', label: 'Class' }, { key: 'uom', label: 'UoM' }, { key: 'available_qty', label: 'Qty (per UoM)', num: true, fmt: (v) => Math.round(v).toLocaleString('en-IN') },
            { key: 'value_inr', label: 'Value', num: true, fmt: inr, title: (v) => inrFull(v) }]} max={8} />
        </Panel>
      </Grid>
      <Panel title="Material visibility" note="Rule-based status. Below-ROP items covered by open POs/PRs are flagged, not hidden.">
        <DataTable name="material_visibility" rows={rows} max={25} cols={[
          { key: 'material_id', label: 'Material' }, { key: 'material_description', label: 'Description' }, { key: 'storage_location_id', label: 'Warehouse', fmt: (v) => String(v ?? 'n/a').replace('HZL_DEMO_01_', '') },
          { key: 'material_group', label: 'Group' }, { key: 'material_type', label: 'Type' }, { key: 'criticality', label: 'Criticality' },
          { key: 'movement_class_rule', label: 'Class', fmt: (v) => v ?? 'No stock row' },
          { key: 'available_qty', label: 'Available', num: true, fmt: (v, r) => qty(v, r.uom) }, { key: 'reorder_point_qty', label: 'ROP', num: true, fmt: (v, r) => qty(v, r.uom) },
          { key: 'open_po_qty', label: 'Open PO', num: true, fmt: (v, r) => qty(v, r.uom) }, { key: 'next_promised_date', label: 'Next promised' },
          { key: 'days_on_hand', label: 'Days on hand', num: true, fmt: days }, { key: 'inventory_value_inr', label: 'Value', num: true, fmt: inr, title: (v) => inrFull(v) },
          { key: 'rop_flag', label: 'ROP flag', fmt: (v) => v }]} />
        <div className="mt-2 flex gap-2 no-print"><Badge tone="warning">Below ROP - pipeline covered</Badge><Badge tone="danger">Below ROP</Badge></div>
      </Panel>
    </>
  );
}

export default function Visibility() {
  return (
    <Screen title="Visibility" lead="Where stock sits and what is on its way.">
      <Load files={['pipeline', 'stock_wh']}>{(d) => <Body pipeline={d.pipeline} stockWh={d.stock_wh} />}</Load>
    </Screen>
  );
}
