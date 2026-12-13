import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { downloadCsv } from '../lib/csv';
import type { Row } from '../data/types';

export interface Col { key: string; label: string; num?: boolean; fmt?: (v: any, r: Row) => string; title?: (v: any, r: Row) => string }

/** Sortable table with CSV export of exactly the rows shown. Every table in the app uses it. */
export function DataTable({ rows, cols, name, max = 100, empty = 'No rows match the current filters.' }: { rows: Row[]; cols: Col[]; name: string; max?: number; empty?: string }) {
  const [sort, setSort] = useState<{ k: string; dir: 1 | -1 } | null>(null);
  const [all, setAll] = useState(false);
  const sorted = useMemo(() => {
    if (!sort) return rows;
    return [...rows].sort((a, b) => {
      const x = a[sort.k]; const y = b[sort.k];
      if (x == null) return 1; if (y == null) return -1;
      return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * sort.dir;
    });
  }, [rows, sort]);
  const shown = all ? sorted : sorted.slice(0, max);
  return (
    <div>
      <div className="flex items-center justify-between gap-2 px-3 py-2 no-print">
        <span className="label">{rows.length.toLocaleString('en-IN')} rows</span>
        <button className="btn btn-sm" onClick={() => downloadCsv(name, sorted, cols.map((c) => c.key))}><Download size={14} aria-hidden /> CSV</button>
      </div>
      {rows.length === 0 ? <p className="px-3 pb-4 text-muted">{empty}</p> : (
        <div className="overflow-auto" style={{ maxHeight: 'calc(var(--space-12) * 10)' }}>
          <table className="tbl">
            <thead><tr>{cols.map((c) => (
              <th key={c.key} className={c.num ? 'num' : ''} onClick={() => setSort((s) => ({ k: c.key, dir: s && s.k === c.key && s.dir === 1 ? -1 : 1 }))}
                aria-sort={sort?.k === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>{c.label}{sort?.k === c.key ? (sort.dir === 1 ? ' ▲' : ' ▼') : ''}</th>))}</tr></thead>
            <tbody>{shown.map((r, i) => (
              <tr key={i}>{cols.map((c) => {
                const v = r[c.key];
                return <td key={c.key} className={c.num ? 'num' : ''} title={c.title ? c.title(v, r) : undefined}>{c.fmt ? c.fmt(v, r) : v ?? 'n/a'}</td>;
              })}</tr>))}</tbody>
          </table>
        </div>
      )}
      {!all && rows.length > max && <div className="p-2 no-print"><button className="btn btn-sm" onClick={() => setAll(true)}>Show all {rows.length.toLocaleString('en-IN')} rows</button></div>}
    </div>
  );
}
