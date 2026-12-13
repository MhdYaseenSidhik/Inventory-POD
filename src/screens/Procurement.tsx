import { useMemo, useState } from 'react';
import { useApp } from '../data/context';
import { Load } from '../components/Load';
import { DataTable } from '../components/DataTable';
import { Badge, Grid, Note, Panel, Screen, Sim, Tile } from '../components/ui';
import { STAGES, stageOf, type Stage } from '../lib/workflow';
import { usePrWorkflow } from '../lib/useWorkflow';
import { downloadCsv } from '../lib/csv';
import { dateLabel, inr, inrFull, qty } from '../data/format';
import { pipelineCovered, sum } from '../data/selectors';
import type { Row } from '../data/types';

function Body({ reorder, timing, openPos, prs }: { reorder: Row[]; timing: Row[]; openPos: Row[]; prs: Row[] }) {
  const { ids, manifest } = useApp();
  const wf = usePrWorkflow();
  const [sel, setSel] = useState<string | null>(null);
  const [comment, setComment] = useState('');
  const advice = useMemo<Row[]>(() => reorder.filter((r) => ids.has(r.material_id)).map((r) => {
    const overdue = r.recommended_pr_date && r.recommended_pr_date <= manifest.asOf ? Math.max(0, Math.round((Date.parse(manifest.asOf) - Date.parse(r.recommended_pr_date)) / 864e5)) : null;
    return { ...r, when: r.available_qty <= r.reorder_point_qty ? 'Raise now' : 'Planned', days_overdue: overdue, covered: pipelineCovered(r) ? 'Pipeline covered' : '', stage: stageOf(wf.map, r.recommendation_id) };
  }), [reorder, ids, wf.map, manifest.asOf]);
  const cur = advice.find((a) => a.recommendation_id === sel);
  const counts = STAGES.map((s) => advice.filter((a) => a.stage === s).length);
  const act = (to: Stage) => { if (!cur) return; wf.move(cur.recommendation_id, to, comment || '(no comment)'); setComment(''); };
  const exportApproved = () => downloadCsv('approved_prs_simulated', advice.filter((a) => a.stage === 'Approved'), ['recommendation_id', 'material_id', 'uom', 'recommended_qty', 'recommended_pr_date', 'estimated_value_inr', 'priority', 'stage']);
  const od = openPos.filter((p) => ids.has(p.material_id) && p.promised_overdue_days > 0);
  const tim = timing.filter((t) => ids.has(t.material_id));
  const shutPrs = prs.filter((p) => ids.has(p.material_id) && p.shutdown_pr === 1);
  return (
    <>
      <Grid>
        <Tile label="PR advice lines" value={String(advice.length)} sub="rule-based, as of the data date" />
        <Tile label="Raise now" value={String(advice.filter((a) => a.when === 'Raise now').length)} tone="danger" sub="at or below reorder point" />
        <Tile label="Advised value" value={inr(sum(advice, 'estimated_value_inr'))} title={inrFull(sum(advice, 'estimated_value_inr'))} />
        <Tile label="Overdue open POs" value={String(od.length)} tone={od.length ? 'warning' : 'success'} sub="promised date passed" />
      </Grid>
      <Panel title="Requisition workflow" actions={<><Sim /><button className="btn btn-sm" onClick={exportApproved}>Export approved (CSV)</button></>}
        note="Suggested > Under review > Approved or Rejected, with comments and history. Kept in this browser only; nothing is sent.">
        <div className="flex flex-wrap gap-2 mb-3">{STAGES.map((s, i) => <Badge key={s} tone={s === 'Approved' ? 'success' : s === 'Rejected' ? 'danger' : s === 'Under review' ? 'warning' : 'info'}>{s}: {counts[i]}</Badge>)}</div>
        <DataTable name="pr_advice" rows={advice} max={15} cols={[
          { key: 'stage', label: 'Stage' }, { key: 'priority', label: 'Priority' }, { key: 'when', label: 'Timing' }, { key: 'days_overdue', label: 'Days overdue', num: true, fmt: (v) => (v == null ? '' : String(v)) },
          { key: 'covered', label: 'Pipeline' }, { key: 'material_id', label: 'Material' }, { key: 'recommended_pr_date', label: 'PR date', fmt: (v) => dateLabel(v) },
          { key: 'recommended_qty', label: 'Qty to max (MOQ, multiple)', num: true, fmt: (v, r) => qty(v, r.uom) }, { key: 'min_order_qty', label: 'MOQ', num: true }, { key: 'order_multiple', label: 'Multiple', num: true },
          { key: 'shutdown_id', label: 'Shutdown', fmt: (v) => v ?? '' }, { key: 'estimated_value_inr', label: 'Value', num: true, fmt: inr, title: (v) => inrFull(v) },
          { key: 'recommendation_id', label: 'Open', fmt: (v) => v }]} />
        <label className="label mt-3 block" htmlFor="pr-pick">Select a requisition</label>
        <select id="pr-pick" className="field mb-3" value={sel ?? ''} onChange={(e) => setSel(e.target.value || null)}>
          <option value="">Choose...</option>{advice.map((a) => <option key={a.recommendation_id} value={a.recommendation_id}>{a.recommendation_id} {a.material_id} - {a.stage}</option>)}
        </select>
        {cur ? (
          <div className="panel p-3 flex flex-col gap-2">
            <p><strong>{cur.recommendation_id}</strong> {cur.material_id}: {qty(cur.recommended_qty, cur.uom)} by {dateLabel(cur.recommended_pr_date)} - now <Badge>{cur.stage}</Badge></p>
            <p className="text-xs text-muted">{cur.recommendation_reason}</p>
            <label className="label" htmlFor="pr-comment">Comment</label>
            <textarea id="pr-comment" className="field" rows={2} value={comment} onChange={(e) => setComment(e.target.value)} />
            <div className="flex flex-wrap gap-2">
              <button className="btn" onClick={() => act('Under review')} disabled={cur.stage === 'Under review'}>Send to review</button>
              <button className="btn btn-primary" onClick={() => act('Approved')} disabled={cur.stage === 'Approved'}>Approve</button>
              <button className="btn" onClick={() => act('Rejected')} disabled={cur.stage === 'Rejected'}>Reject</button>
              <button className="btn" onClick={() => act('Suggested')} disabled={cur.stage === 'Suggested'}>Back to suggested</button>
            </div>
            <h3 className="mt-2">History</h3>
            {(wf.map[cur.recommendation_id]?.history ?? []).length === 0 ? <p className="text-muted">No actions yet.</p> :
              <ul className="text-xs">{wf.map[cur.recommendation_id].history.map((h, i) => <li key={i}>{new Date(h.at).toLocaleString('en-IN')} - {h.from} to {h.to} by {h.by}: {h.comment}</li>)}</ul>}
          </div>) : <p className="text-muted">Select a requisition to review, approve or reject it.</p>}
      </Panel>
      <Panel title="PR timing from lead times" note="Prediction: dates at which stock plus pipeline reaches the reorder point, using PO-to-GR lead time mean and spread. Service levels assumed*.">
        <DataTable name="requirement_timing" rows={tim} max={12} cols={[{ key: 'material_id', label: 'Material' }, { key: 'lead_time_mean_days', label: 'Lead time mean (d)', num: true }, { key: 'lead_time_std_days', label: 'Spread (d)', num: true },
          { key: 'first_below_reorder_date', label: 'First below ROP', fmt: (v) => dateLabel(v) }, { key: 'pr_date_by_mean_lt', label: 'PR date (mean LT)', fmt: (v) => dateLabel(v) }, { key: 'pr_date_conservative', label: 'PR date (conservative)', fmt: (v) => dateLabel(v) },
          { key: 'projected_stockout_date', label: 'Projected stock-out', fmt: (v) => dateLabel(v) }]} />
      </Panel>
      <Panel title="Overdue open POs" note="Promised delivery date passed."><DataTable name="overdue_pos" rows={od} cols={[{ key: 'po_number', label: 'PO' }, { key: 'material_id', label: 'Material' }, { key: 'promised_delivery_date', label: 'Promised' },
        { key: 'promised_overdue_days', label: 'Overdue (d)', num: true }, { key: 'open_qty', label: 'Open qty', num: true, fmt: (v, r) => qty(v, r.uom) }, { key: 'open_value_inr', label: 'Open value', num: true, fmt: inr, title: (v) => inrFull(v) }]} /></Panel>
      <Note>Historic PR lines: {prs.filter((p) => ids.has(p.material_id)).length.toLocaleString('en-IN')}, of which shutdown-linked {shutPrs.length.toLocaleString('en-IN')}. No open PRs exist in the source, so no overdue-PR items are shown.</Note>
    </>
  );
}

export default function Procurement() {
  return (
    <Screen title="PR advice" lead="Reorder advice, timing, and a simulated requisition workflow.">
      <Load files={['reorder', 'requirement_timing', 'open_pos', 'prs']}>{(d) => <Body reorder={d.reorder} timing={d.requirement_timing} openPos={d.open_pos} prs={d.prs} />}</Load>
    </Screen>
  );
}
