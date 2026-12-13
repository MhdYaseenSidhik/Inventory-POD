import { useMemo, useState } from 'react';
import { useApp } from '../data/context';
import { Load } from '../components/Load';
import { DataTable, type Col } from '../components/DataTable';
import { Badge, Grid, Note, Panel, Screen, Tile, tone } from '../components/ui';
import { inr, inrFull, qty } from '../data/format';
import { inventoryTotals, sum } from '../data/selectors';
import type { Row } from '../data/types';

const TABS = ['Stock health', 'Obsolescence', 'Criticality', 'MRP eligibility', 'ROP review', 'Duplicates', 'Initiatives'] as const;
type Tab = (typeof TABS)[number];
const sev = (v: string) => v;
const m1 = (v: any) => (v == null ? 'n/a' : String(v));

function Body({ d }: { d: Record<string, Row[]> }) {
  const { ids, filtered } = useApp();
  const [tab, setTab] = useState<Tab>('Stock health');
  const t = useMemo(() => inventoryTotals(filtered), [filtered]);
  const mine = (rows: Row[]) => rows.filter((r) => ids.has(r.material_id));
  const lvl = (k: string) => mine(d.criticality).filter((r) => r.criticality_level === k).length;
  const view = (() => {
    switch (tab) {
      case 'Stock health': return (
        <>
          <Grid>
            <Tile label="Understock" value={String(t.understock)} tone="warning" sub="rule-based" />
            <Tile label="Critical shortage" value={String(t.critShortage)} tone="danger" sub="rule-based" />
            <Tile label="Overstock items" value={String(t.overstockItems)} sub="> 1.5 x max stock" />
            <Tile label="Days on hand > 180" value={String(t.doh180)} sub="materials" />
          </Grid>
          <Panel title="Alerts" note="Severity, owner, action and basis (Rule or Prediction). Owners and recipients: Simulated - not connected.">
            <DataTable name="alerts" rows={mine(d.alerts)} max={20} cols={[
              { key: 'severity', label: 'Severity', fmt: sev }, { key: 'alert_type', label: 'Alert' }, { key: 'basis', label: 'Basis' }, { key: 'material_id', label: 'Material' },
              { key: 'material_description', label: 'Description' }, { key: 'qty', label: 'Qty', num: true, fmt: (v, r) => qty(v, r.uom) }, { key: 'value_inr', label: 'Value', num: true, fmt: inr, title: (v) => inrFull(v) },
              { key: 'owner_role', label: 'Owner (role)' }, { key: 'action', label: 'Action' }, { key: 'reason', label: 'Reason' }]} />
          </Panel>
        </>);
      case 'Obsolescence': return (
        <>
          <Grid cols={3}>
            <Tile label="Slow-moving value" value={inr(t.smValue)} title={inrFull(t.smValue)} sub="91-180 idle days" />
            <Tile label="Non-moving value" value={inr(t.nmValue)} title={inrFull(t.nmValue)} sub="181-365 idle days" />
            <Tile label="Obsolete value" value={inr(t.obsValue)} title={inrFull(t.obsValue)} sub=">365 idle days" tone="danger" />
          </Grid>
          <Panel title="Materials obsolete by source date or rule" note="Obsolete-since fiscal year is blank where only the idle-day rule applies (HZL to confirm obsolete-since date*).">
            <DataTable name="obsolete_since" rows={mine(d.obsolete_since)} cols={[{ key: 'material_id', label: 'Material' }, { key: 'material_group', label: 'Group' }, { key: 'obsolete_since_date', label: 'Obsolete since', fmt: m1 }, { key: 'obsolete_since_fy', label: 'FY', fmt: m1 },
              { key: 'days_since_last_consumption', label: 'Idle days', num: true }, { key: 'movement_class_rule', label: 'Class' }, { key: 'inventory_value_inr', label: 'Value', num: true, fmt: inr, title: (v) => inrFull(v) }]} />
          </Panel>
        </>);
      case 'Criticality': return (
        <>
          <Grid cols={3}><Tile label="High" value={String(lvl('H'))} tone="danger" /><Tile label="Medium" value={String(lvl('M'))} tone="warning" /><Tile label="Low" value={String(lvl('L'))} /></Grid>
          <Panel title="Criticality score" note="Prediction/rule score from material and equipment criticality, stock-out risk, cover vs lead time, shutdown. Weights and cut-offs assumed* - HZL to confirm.">
            <DataTable name="criticality" rows={mine(d.criticality)} max={20} cols={[{ key: 'material_id', label: 'Material' }, { key: 'material_description', label: 'Description' }, { key: 'criticality_level', label: 'Level' },
              { key: 'criticality_score', label: 'Score', num: true }, { key: 'material_criticality', label: 'Material crit.' }, { key: 'equipment_criticality', label: 'Equipment crit.' }, { key: 'cover_days', label: 'Cover (d)', num: true }, { key: 'lead_time_mean_days', label: 'Lead time (d)', num: true }, { key: 'days_to_stockout', label: 'Days to stock-out', num: true, fmt: m1 }]} />
          </Panel>
        </>);
      case 'MRP eligibility': return (
        <Panel title="MRP eligibility" note="Eligible if used in at least 9 of the last 12 months and active; otherwise Manual. Rule-based.">
          <DataTable name="mrp_eligibility" rows={mine(d.mrp_eligibility)} max={20} cols={[{ key: 'material_id', label: 'Material' }, { key: 'material_description', label: 'Description' }, { key: 'mrp_recommendation', label: 'MRP' }, { key: 'months_used_12m', label: 'Months used', num: true },
            { key: 'qty_h1_2025', label: 'H1 2025', num: true, fmt: (v, r) => qty(v, r.uom) }, { key: 'qty_h2_2025', label: 'H2 2025', num: true, fmt: (v, r) => qty(v, r.uom) }, { key: 'trend', label: 'Trend' }, { key: 'reason', label: 'Reason' }]} />
        </Panel>);
      case 'ROP review': return (
        <Panel title="ROP and safety stock review" note="Suggested values are predictions from the 2026 forecast; differences above 10% are flagged. Needs review.">
          <DataTable name="rop_review" rows={mine(d.rop_review)} max={20} cols={[{ key: 'material_id', label: 'Material' }, { key: 'current_rop_qty', label: 'Current ROP', num: true, fmt: (v) => qty(v) }, { key: 'suggested_rop_qty', label: 'Suggested ROP', num: true, fmt: (v) => qty(v) },
            { key: 'rop_diff_pct', label: 'ROP diff %', num: true, fmt: (v) => (v == null ? 'n/a' : `${Number(v).toFixed(1)}%`) }, { key: 'rop_flag_gt10pct', label: '>10%', fmt: (v) => (v ? 'Flag' : '') },
            { key: 'current_ss_qty', label: 'Current SS', num: true, fmt: (v) => qty(v) }, { key: 'suggested_ss_qty', label: 'Suggested SS', num: true, fmt: (v) => qty(v) }, { key: 'ss_flag_gt10pct', label: 'SS >10%', fmt: (v) => (v ? 'Flag' : '') }, { key: 'review_status', label: 'Status' }]} />
        </Panel>);
      case 'Duplicates': return (
        <Panel title="Possible duplicates inside a material group" note="Text similarity ignoring case, word order and typos. All pairs are Needs review - never merged automatically.">
          <DataTable name="duplicates" rows={d.duplicates.filter((r) => ids.has(r.material_id_a) || ids.has(r.material_id_b))} cols={[{ key: 'material_group', label: 'Group' }, { key: 'material_id_a', label: 'Material A' }, { key: 'description_a', label: 'Description A' }, { key: 'material_id_b', label: 'Material B' }, { key: 'description_b', label: 'Description B' },
            { key: 'duplicate_score', label: 'Score', num: true }, { key: 'status', label: 'Status' }, { key: 'combined_value_inr', label: 'Combined value', num: true, fmt: inr, title: (v) => inrFull(v) }]} />
        </Panel>);
      default: return (
        <Panel title="HZL initiatives" note="Listed initiatives that moved inventory; KPI and incentive figures are net of these where the data supports it.">
          <DataTable name="initiatives" rows={d.initiatives} cols={[{ key: 'initiative_id', label: 'Id' }, { key: 'initiative_name', label: 'Initiative' }, { key: 'material_id', label: 'Material' }, { key: 'effective_date', label: 'Effective' }, { key: 'effect', label: 'Effect' },
            { key: 'inventory_value_impact_inr', label: 'Inventory impact', num: true, fmt: inr, title: (v) => inrFull(v) }]} />
        </Panel>);
    }
  })();
  const sumVal = sum(filtered, 'inventory_value_inr');
  void sumVal;
  return (
    <>
      <div role="tablist" aria-label="Insight views" className="flex gap-1 overflow-x-auto no-print">
        {TABS.map((x) => <button key={x} role="tab" aria-selected={tab === x} onClick={() => setTab(x)} className={`btn ${tab === x ? 'btn-primary' : ''}`}>{x}</button>)}
      </div>
      {view}
      <Note><Badge tone={tone('Medium')}>Rule</Badge> results follow fixed rules; <Badge tone="info">Prediction</Badge> results come from the forecast. Gaps: insights parts 1-5 and 11-17 are not in the published data on this branch (see docs/DASHBOARD_PLAN.md).</Note>
    </>
  );
}

export default function Insights() {
  return (
    <Screen title="Insights" lead="Stock health, obsolescence, criticality, MRP, ROP review and duplicates.">
      <Load files={['alerts', 'obsolete_since', 'criticality', 'mrp_eligibility', 'rop_review', 'duplicates', 'initiatives']}>{(d) => <Body d={d} />}</Load>
    </Screen>
  );
}
export type { Col };
