import { Suspense, lazy, type ComponentType } from 'react';
import { Moon, Sun, LayoutDashboard, Eye, CalendarDays, TrendingUp, Lightbulb, ShoppingCart, Wallet, Target, Bell, Flag, FileText } from 'lucide-react';
import { Provider, useApp } from './data/context';
import { useTheme } from './lib/theme';
import { FilterBar } from './components/FilterBar';
import { dateLabel, dateTimeLabel } from './data/format';
import { Sim } from './components/ui';

const screens: { id: string; label: string; icon: ComponentType<{ size?: number }>; C: ReturnType<typeof lazy> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, C: lazy(() => import('./screens/Overview')) },
  { id: 'visibility', label: 'Visibility', icon: Eye, C: lazy(() => import('./screens/Visibility')) },
  { id: 'mtd', label: 'MTD / YTD', icon: CalendarDays, C: lazy(() => import('./screens/MtdYtd')) },
  { id: 'forecast', label: 'Forecast', icon: TrendingUp, C: lazy(() => import('./screens/Forecast')) },
  { id: 'insights', label: 'Insights', icon: Lightbulb, C: lazy(() => import('./screens/Insights')) },
  { id: 'procurement', label: 'PR advice', icon: ShoppingCart, C: lazy(() => import('./screens/Procurement')) },
  { id: 'budget', label: 'Budget', icon: Wallet, C: lazy(() => import('./screens/Budget')) },
  { id: 'kpis', label: 'KPIs', icon: Target, C: lazy(() => import('./screens/Kpis')) },
  { id: 'notifications', label: 'Notifications', icon: Bell, C: lazy(() => import('./screens/Notifications')) },
  { id: 'milestones', label: 'Milestones', icon: Flag, C: lazy(() => import('./screens/Milestones')) },
  { id: 'reports', label: 'Reports', icon: FileText, C: lazy(() => import('./screens/Reports')) },
];

function Shell() {
  const { manifest: m, screen } = useApp();
  const { theme, toggle } = useTheme();
  const cur = screens.find((s) => s.id === screen) ?? screens[0];
  const C = cur.C;
  return (
    <div className="min-h-screen md:flex">
      <nav aria-label="Screens" className="no-print md:w-side md:shrink-0 md:min-h-screen bg-surface border-b md:border-b-0 md:border-r border-line">
        <div className="p-4 hidden md:block"><div className="font-semibold">HZL AI inventory control</div><div className="text-xs text-muted">Stores and spares - HZL_DEMO_01</div></div>
        <ul className="flex md:flex-col gap-1 p-2 overflow-x-auto md:overflow-visible">
          {screens.map((s) => (
            <li key={s.id}><a href={`#/${s.id}${window.location.hash.includes('?') ? `?${window.location.hash.split('?')[1]}` : ''}`}
              aria-current={s.id === cur.id ? 'page' : undefined}
              className={`flex items-center gap-2 px-3 min-h-touch rounded-sm whitespace-nowrap no-underline ${s.id === cur.id ? 'bg-accent-soft text-accent font-medium' : 'text-muted hover:bg-surface-2'}`}>
              <s.icon size={16} />{s.label}</a></li>
          ))}
        </ul>
      </nav>
      <div className="flex-1 min-w-0">
        <header className="no-print sticky top-0 z-10 bg-surface border-b border-line px-4 py-2 flex flex-wrap items-center gap-x-6 gap-y-1">
          <div className="text-xs text-muted flex flex-wrap gap-x-4 gap-y-1">
            <span>Data as of <strong className="text-ink">{dateLabel(m.asOf)}</strong></span>
            <span>Last refresh <strong className="text-ink">{dateTimeLabel(m.lastRefresh)}</strong></span>
            <span>Next refresh <strong className="text-ink">{dateTimeLabel(m.nextRefresh)}</strong></span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span className="badge badge-info hidden sm:inline-flex">{m.dataLabel}</span>
            <button className="btn" onClick={toggle} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}>
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}<span className="hidden sm:inline">{theme === 'light' ? 'Dark' : 'Light'}</span></button>
          </div>
        </header>
        <main className="print-root max-w-content mx-auto p-4 md:p-6 flex flex-col gap-4">
          {cur.id !== 'reports' && cur.id !== 'notifications' && cur.id !== 'milestones' && <FilterBar />}
          <Suspense fallback={<div className="skeleton" style={{ height: 'calc(var(--space-12) * 4)' }} />}><C /></Suspense>
          <footer className="text-xs text-muted flex flex-col gap-1 pt-4 border-t border-line">
            <p>{m.disclaimer}</p>
            <p>Variance = Plan - PO (+ means under plan). Shaded bands mark planned shutdowns. Backtests are labelled as backtests; predictions as predictions. Values marked * are assumed - HZL to confirm. Refresh {m.refreshSchedule}. <Sim /></p>
          </footer>
        </main>
      </div>
    </div>
  );
}

export function App() { return <Provider><Shell /></Provider>; }
