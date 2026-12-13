// Hash routing with filters kept in the URL: #/screen?wh=..&grp=..
import { useCallback, useEffect, useState } from 'react';
import { EMPTY_FILTERS, type Filters } from '../data/types';

export interface Route { screen: string; params: URLSearchParams }

export function parseHash(h: string): Route {
  const raw = h.replace(/^#\/?/, '');
  const [path, query = ''] = raw.split('?');
  return { screen: path || 'overview', params: new URLSearchParams(query) };
}

export function filtersFrom(params: URLSearchParams): Filters {
  const f = { ...EMPTY_FILTERS };
  (Object.keys(f) as (keyof Filters)[]).forEach((k) => { f[k] = params.get(k) ?? ''; });
  return f;
}

export function buildHash(screen: string, params: URLSearchParams): string {
  const q = params.toString();
  return `#/${screen}${q ? `?${q}` : ''}`;
}

export function useRoute() {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  useEffect(() => {
    const on = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const go = useCallback((screen: string, params?: URLSearchParams) => {
    window.location.hash = buildHash(screen, params ?? new URLSearchParams(window.location.hash.split('?')[1] ?? ''));
  }, []);
  const setFilters = useCallback((next: Partial<Filters>) => {
    const p = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
    Object.entries(next).forEach(([k, v]) => { if (v) p.set(k, v as string); else p.delete(k); });
    const s = parseHash(window.location.hash).screen;
    window.location.hash = buildHash(s, p);
  }, []);
  return { route, go, setFilters, filters: filtersFrom(route.params) };
}
