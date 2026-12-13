// App-wide data: manifest, materials, categories and the filter state. Screens load their own extra files.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useFiles, useManifest } from './useData';
import { useRoute } from '../lib/route';
import { categoryOfGroup, filterMaterials, hasFilter } from './selectors';
import { loadRows } from './loader';
import type { Filters, Manifest, Row } from './types';

export interface AppData {
  manifest: Manifest; materials: Row[]; categories: Row[]; dims: Row[]; shutdowns: Row[];
  filters: Filters; filtered: Row[]; ids: Set<string>; active: boolean;
  setFilters: (n: Partial<Filters>) => void; screen: string; go: (s: string) => void;
}

const Ctx = createContext<AppData | null>(null);
export const useApp = (): AppData => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useApp outside provider');
  return c;
};

function usePrTypeMats(prt: string): Map<string, Set<string>> | undefined {
  const [m, setM] = useState<Map<string, Set<string>> | undefined>();
  useEffect(() => {
    if (!prt) { setM(undefined); return; }
    loadRows('prs').then((rows) => {
      const g = new Map<string, Set<string>>();
      rows.forEach((r) => { const s = g.get(r.pr_type) ?? new Set<string>(); s.add(r.material_id); g.set(r.pr_type, s); });
      setM(g);
    });
  }, [prt]);
  return m;
}

export function Provider({ children }: { children: ReactNode }) {
  const man = useManifest();
  const f = useFiles(['materials', 'categories', 'dims', 'shutdowns']);
  const { route, go, setFilters, filters } = useRoute();
  const prMap = usePrTypeMats(filters.prt);
  const value = useMemo<AppData | null>(() => {
    if (!man.data || !f.data) return null;
    const catOf = categoryOfGroup(f.data.categories);
    const filtered = filterMaterials(f.data.materials, filters, { catOf, prTypeMats: filters.prt ? prMap ?? new Map() : undefined });
    return {
      manifest: man.data, materials: f.data.materials, categories: f.data.categories, dims: f.data.dims, shutdowns: f.data.shutdowns,
      filters, filtered, ids: new Set(filtered.map((m) => m.material_id)), active: hasFilter(filters),
      setFilters, screen: route.screen, go: (s) => go(s),
    };
  }, [man.data, f.data, filters, prMap, route.screen]);
  const err = man.error || f.error;
  if (err) return <div role="alert" className="p-6 text-danger">Data could not be loaded: {err}. Check that public/data is published next to the app.</div>;
  if (!value) return <div className="p-6"><div className="skeleton" style={{ height: 'var(--space-12)' }} /></div>;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
