import { useMemo, useState } from 'react';
import { useApp } from '../data/context';
import { Load } from '../components/Load';
import { DataTable } from '../components/DataTable';
import { Badge, Grid, Note, Panel, Screen, Sim, Tile, tone } from '../components/ui';
import { inr } from '../data/format';
import type { Row } from '../data/types';

const SEV = ['Critical', 'High', 'Medium', 'Low'];
// Role recipients are a simulated routing table; nothing is sent.
const RECIPIENTS: Record<string, string[]> = {
  'Procurement Buyer': ['Procurement Buyer (role)', 'Inventory Planner (role, copy)'],
  'Inventory Planner': ['Inventory Planner (role)', 'Plant Inventory Manager (role, copy)'],
  'Plant Inventory Manager': ['Plant Inventory Manager (role)'],
};

function Body({ alerts }: { alerts: Row[] }) {
  const { ids } = useApp();
  const [sev, setSev] = useState('');
  const [type, setType] = useState('');
  const [role, setRole] = useState('');
  const [pick, setPick] = useState('');
  const mine = useMemo(() => alerts.filter((a) => ids.has(a.material_id)), [alerts, ids]);
  const rows = mine.filter((a) => (!sev || a.severity === sev) && (!type || a.alert_type === type) && (!role || a.owner_role === role));
  const cur = rows.find((a) => a.alert_id === pick) ?? rows[0];
  const types = [...new Set(alerts.map((a) => a.alert_type))].sort();
  const roles = [...new Set(alerts.map((a) => a.owner_role))].sort();
  return (
    <>
      <p className="flex gap-2 items-center"><Sim /> <span className="text-sm text-muted">No message is sent. Previews show what a push or mail would contain.</span></p>
      <Grid>{SEV.map((s) => <Tile key={s} label={s} value={String(mine.filter((a) => a.severity === s).length)} tone={s === 'Critical' ? 'danger' : s === 'High' ? 'warning' : undefined} sub="alerts, follow the filters" />)}</Grid>
      <Panel title="Notification centre" note="Severity, owner role, action and basis (Rule or Prediction). Owners and recipients are Simulated - not connected.">
        <div className="flex flex-wrap gap-3 mb-3 no-print">
          {[['Severity', sev, setSev, SEV], ['Alert type', type, setType, types], ['Owner role', role, setRole, roles]].map(([l, v, f, o]: any) => (
            <div key={l} className="flex flex-col gap-1"><label className="label" htmlFor={`n-${l}`}>{l}</label>
              <select id={`n-${l}`} className="field" value={v} onChange={(e) => f(e.target.value)}><option value="">All</option>{o.map((x: string) => <option key={x}>{x}</option>)}</select></div>))}
        </div>
        <DataTable name="notifications" rows={rows} max={15} cols={[{ key: 'severity', label: 'Severity' }, { key: 'alert_type', label: 'Alert' }, { key: 'basis', label: 'Basis' }, { key: 'material_id', label: 'Material' },
          { key: 'owner_role', label: 'Owner (role)' }, { key: 'action', label: 'Action' }, { key: 'due_date', label: 'Due', fmt: (v) => v ?? '' }, { key: 'owner_status', label: 'Status' }]} />
      </Panel>
      <Grid cols={2}>
        <Panel title="Push preview" actions={<Sim />}>
          {cur ? (
            <div className="panel p-3" style={{ maxWidth: 'calc(var(--space-12) * 8)' }}>
              <div className="flex gap-2 items-center"><Badge tone={tone(cur.severity)}>{cur.severity}</Badge><span className="label">HZL AI inventory control - now</span></div>
              <p className="font-semibold mt-1">{cur.alert_type}: {cur.material_id}</p><p className="text-sm">{cur.action}</p>
            </div>) : <p className="text-muted">No alerts match the filters.</p>}
        </Panel>
        <Panel title="Email preview" actions={<Sim />}>
          {cur ? (
            <div className="text-sm flex flex-col gap-1">
              <p><span className="label">To (roles): </span>{(RECIPIENTS[cur.owner_role] ?? [cur.owner_role]).join(', ')}</p>
              <p><span className="label">Subject: </span>[{cur.severity}] {cur.alert_type} - {cur.material_id} {cur.material_description}</p>
              <p className="text-muted">{cur.reason}.</p>
              <p>Action: {cur.action}. {cur.value_inr ? `Value at stake ${inr(cur.value_inr)}.` : ''} Basis: {cur.basis}.</p>
              <p className="text-xs text-faint">Not sent. Simulated - not connected.</p>
            </div>) : <p className="text-muted">No alerts match the filters.</p>}
          <div className="mt-3 no-print"><label className="label" htmlFor="n-pick">Preview another alert</label>
            <select id="n-pick" className="field block" value={cur?.alert_id ?? ''} onChange={(e) => setPick(e.target.value)}>{rows.slice(0, 50).map((a) => <option key={a.alert_id} value={a.alert_id}>{a.alert_id} {a.alert_type} {a.material_id}</option>)}</select></div>
        </Panel>
      </Grid>
      <Panel title="Role recipients" note="Which role receives which alert type. Simulated routing table.">
        <DataTable name="role_recipients" rows={roles.map((r) => ({ role: r, alerts: mine.filter((a) => a.owner_role === r).length, types: [...new Set(mine.filter((a) => a.owner_role === r).map((a) => a.alert_type))].join('; '), recipients: RECIPIENTS[r]?.join(', ') ?? r }))}
          cols={[{ key: 'role', label: 'Owner role' }, { key: 'alerts', label: 'Alerts', num: true }, { key: 'types', label: 'Alert types' }, { key: 'recipients', label: 'Recipients (roles)' }]} />
      </Panel>
      <Note>Rule alerts follow fixed rules; Prediction alerts follow the forecast. Severity escalation is assumed* - HZL to confirm.</Note>
    </>
  );
}

export default function Notifications() {
  return (
    <Screen title="Notifications" lead="Alert centre with push and email previews and role recipients.">
      <Load files={['alerts']}>{(d) => <Body alerts={d.alerts} />}</Load>
    </Screen>
  );
}
