import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { useApp } from '../data/context';
import { Load } from '../components/Load';
import { DataTable } from '../components/DataTable';
import { Note, Panel, Screen } from '../components/ui';
import { downloadCsv } from '../lib/csv';
import { inventoryTotals, sum } from '../data/selectors';
import { dateLabel, inr, inrFull } from '../data/format';
import type { Row } from '../data/types';

const REPORTS = [
  { id: 'summary', label: 'Overall summary' }, { id: 'inventory', label: 'Inventory and classes' }, { id: 'procurement', label: 'PR advice' },
  { id: 'forecast', label: 'Forecast requirements' }, { id: 'alerts', label: 'Alerts' }, { id: 'budget', label: 'Budget vs actual' },
] as const;

function Body({ d }: { d: Record<string, Row[]> }) {
  const { materials, manifest } = useApp();
  const [id, setId] = useState<(typeof REPORTS)[number]['id']>('summary');
  const t = useMemo(() => inventoryTotals(materials), [materials]);
  const data = useMemo(() => {
    const b = d.plan_vs_actual.filter((r) => r.calendar_month.startsWith('2025'));
    const summary = [
      { measure: 'Stocked materials', value: String(t.items) }, { measure: 'Gross inventory value', value: inr(t.value) }, { measure: 'Slow-moving value', value: inr(t.smValue) },
      { measure: 'Non-moving value', value: inr(t.nmValue) }, { measure: 'Obsolete value', value: inr(t.obsValue) }, { measure: 'Overstock items / excess', value: `${t.overstockItems} / ${inr(t.excessValue)}` },
      { measure: 'Understock / critical shortage', value: `${t.understock} / ${t.critShortage}` }, { measure: 'Alerts', value: String(d.alerts.length) }, { measure: 'PR advice lines', value: String(d.reorder.length) },
      { measure: 'CY2025 plan - PO (Variance = Plan - PO)', value: inr(sum(b, 'plan_value_inr') - sum(b, 'actual_po_value_inr')) },
    ];
    return {
      summary, inventory: d.inventory_summary, procurement: d.reorder, forecast: d.requirement_forecast, alerts: d.alerts,
      budget: d.plan_vs_actual.filter((r) => r.calendar_month.startsWith('2025')),
    } as Record<string, Row[]>;
  }, [d, t]);
  const rows = data[id];
  const keys = rows[0] ? Object.keys(rows[0]).filter((k) => !['plant_id', 'disclaimer'].includes(k)).slice(0, 10) : [];
  const label = REPORTS.find((r) => r.id === id)!.label;
  return (
    <>
      <div className="flex flex-wrap gap-2 items-end no-print">
        <div className="flex flex-col gap-1"><label className="label" htmlFor="r-pick">Report</label>
          <select id="r-pick" className="field" value={id} onChange={(e) => setId(e.target.value as typeof id)}>{REPORTS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select></div>
        <button className="btn" onClick={() => downloadCsv(`report_${id}`, rows, Object.keys(rows[0] ?? {}))}><Download size={16} aria-hidden /> CSV</button>
        <button className="btn btn-primary" onClick={() => window.print()}><Printer size={16} aria-hidden /> Print / save as PDF</button>
      </div>
      <Panel title={label} note={`HZL_DEMO_01, data as of ${dateLabel(manifest.asOf)}; last refresh ${dateLabel(manifest.lastRefresh)}, next ${dateLabel(manifest.nextRefresh)}. Plant-wide report, ignores the filters. ${manifest.disclaimer}`}>
        {id === 'summary'
          ? <DataTable name="summary" rows={rows} cols={[{ key: 'measure', label: 'Measure' }, { key: 'value', label: 'Value', num: true }]} />
          : <DataTable name={`report_${id}`} rows={rows} max={40} cols={keys.map((k) => ({ key: k, label: k.replace(/_/g, ' '), num: typeof rows[0][k] === 'number',
              fmt: (v: any) => (typeof v === 'number' ? (k.endsWith('_inr') ? inr(v) : v.toLocaleString('en-IN', { maximumFractionDigits: 2 })) : v ?? ''), title: k.endsWith('_inr') ? (v: any) => inrFull(v) : undefined }))} />}
      </Panel>
      <Note>Variance = Plan - PO (+ means under plan). Reports contain published figures only; the printed page keeps the as-of date and the Simulated - not connected labels.</Note>
    </>
  );
}

export default function Reports() {
  return (
    <Screen title="Reports" lead="Printable report per process and an overall summary, each with CSV.">
      <Load files={['inventory_summary', 'reorder', 'requirement_forecast', 'alerts', 'plan_vs_actual']}>{(d) => <Body d={d} />}</Load>
    </Screen>
  );
}
