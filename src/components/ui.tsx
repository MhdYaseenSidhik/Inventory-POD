import type { ReactNode } from 'react';

export const SIM = 'Simulated - not connected';

export function Tile({ label, value, sub, tone, title, ignores }: { label: string; value: string; sub?: string; tone?: 'danger' | 'warning' | 'success'; title?: string; ignores?: boolean }) {
  const c = tone === 'danger' ? 'text-danger' : tone === 'warning' ? 'text-warning' : tone === 'success' ? 'text-success' : 'text-ink';
  return (
    <div className="panel p-4" title={title}>
      <div className="label">{label}</div>
      <div className={`text-xl font-semibold mt-1 ${c}`}>{value}</div>
      {sub && <div className="text-xs text-muted mt-1">{sub}</div>}
      {ignores && <div className="text-xs text-faint mt-1">Ignores the filters</div>}
    </div>
  );
}

export function Panel({ title, note, children, actions }: { title: string; note?: ReactNode; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="panel overflow-hidden">
      <header className="flex flex-wrap items-start justify-between gap-2 p-4 pb-2">
        <div><h2>{title}</h2>{note && <p className="text-xs text-muted mt-1">{note}</p>}</div>
        {actions && <div className="flex gap-2 no-print">{actions}</div>}
      </header>
      <div className="px-4 pb-4">{children}</div>
    </section>
  );
}

export const Badge = ({ tone, children }: { tone?: string; children: ReactNode }) => <span className={`badge ${tone ? `badge-${tone}` : ''}`}>{children}</span>;
export const Sim = () => <Badge tone="warning">{SIM}</Badge>;
export const Backtest = () => <Badge tone="info">Backtest</Badge>;
export const Grid = ({ children, cols = 4 }: { children: ReactNode; cols?: 2 | 3 | 4 }) => (
  <div className={`grid gap-4 grid-cols-1 sm:grid-cols-2 ${cols === 4 ? 'lg:grid-cols-4' : cols === 3 ? 'lg:grid-cols-3' : ''}`}>{children}</div>
);
export const Empty = ({ children }: { children: ReactNode }) => <p className="p-4 text-muted">{children}</p>;

export function Screen({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-6">
      <div><h1>{title}</h1>{lead && <p className="text-muted mt-1">{lead}</p>}</div>
      {children}
    </div>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted">{children}</p>;
}

export function tone(sev: string): string {
  return sev === 'Critical' || sev === 'H' ? 'danger' : sev === 'High' || sev === 'M' || sev === 'Medium' ? 'warning' : 'info';
}
