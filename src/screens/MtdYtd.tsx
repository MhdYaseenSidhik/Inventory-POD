import { useMemo } from 'react';
import { useApp } from '../data/context';
import { Load } from '../components/Load';
import { DataTable } from '../components/DataTable';
import { Note, Panel, Screen } from '../components/ui';
import { mtdYtd } from '../data/selectors';
import { dateLabel } from '../data/format';
import type { Row } from '../data/types';

const delta = (a: number, b: number) => (b ? `${(((a - b) / b) * 100).toFixed(1)}%` : 'n/a');

function Body({ cons }: { cons: Row[] }) {
  const { ids, manifest } = useApp();
  const rows = useMemo(() => [...mtdYtd(cons, ids, manifest.asOf).entries()].sort(([a], [b]) => a.localeCompare(b)).map(([uom, v]) => ({ uom, ...v })), [cons, ids, manifest.asOf]);
  const f = (v: number) => Math.round(v).toLocaleString('en-IN');
  return (
    <>
      <Note>Net consumption = movement 261 issues minus 262 reversals, per unit of measure (UoM). Quantities in different UoM are never added. Month, calendar year and fiscal year (Apr-Mar) to {dateLabel(manifest.asOf)}; comparison is the same days one year earlier. Quantities are as published; the unit* basis (UoM) is assumed - HZL to confirm.</Note>
      <Panel title="Net consumption MTD and YTD by UoM" note="Follows every filter.">
        <DataTable name="mtd_ytd_by_uom" rows={rows} cols={[
          { key: 'uom', label: 'UoM' },
          { key: 'mtd', label: 'MTD qty', num: true, fmt: f }, { key: 'pmtd', label: 'MTD prior year', num: true, fmt: f }, { key: 'mtd_d', label: 'MTD change', num: true, fmt: (_v, r) => delta(r.mtd, r.pmtd) },
          { key: 'ytd', label: 'YTD qty (calendar)', num: true, fmt: f }, { key: 'pytd', label: 'YTD prior year', num: true, fmt: f }, { key: 'ytd_d', label: 'YTD change', num: true, fmt: (_v, r) => delta(r.ytd, r.pytd) },
          { key: 'fytd', label: 'FYTD qty (Apr-Mar)', num: true, fmt: f }, { key: 'pfytd', label: 'FYTD prior year', num: true, fmt: f }, { key: 'fytd_d', label: 'FYTD change', num: true, fmt: (_v, r) => delta(r.fytd, r.pfytd) }]} />
      </Panel>
    </>
  );
}

export default function MtdYtd() {
  return (
    <Screen title="MTD / YTD" lead="Month-to-date and year-to-date consumption, quantity per unit of measure*.">
      <Load files={['consumption_daily']}>{(d) => <Body cons={d.consumption_daily} />}</Load>
    </Screen>
  );
}
