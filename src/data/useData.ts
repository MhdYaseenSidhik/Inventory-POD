import { useEffect, useState } from 'react';
import { loadJson, loadRows } from './loader';
import type { Manifest, Row } from './types';

export interface Loaded<T> { data: T | null; error: string | null; loading: boolean }

/** Loads record or columnar files by name (without .json). */
export function useFiles(names: string[]): Loaded<Record<string, Row[]>> {
  const key = names.join(',');
  const [s, setS] = useState<Loaded<Record<string, Row[]>>>({ data: null, error: null, loading: true });
  useEffect(() => {
    let live = true;
    setS({ data: null, error: null, loading: true });
    Promise.all(names.map((n) => loadRows(n)))
      .then((all) => {
        if (!live) return;
        const o: Record<string, Row[]> = {};
        names.forEach((n, i) => { o[n] = all[i]; });
        setS({ data: o, error: null, loading: false });
      })
      .catch((e) => live && setS({ data: null, error: String(e.message ?? e), loading: false }));
    return () => { live = false; };
  }, [key]);
  return s;
}

export function useManifest(): Loaded<Manifest> {
  const [s, setS] = useState<Loaded<Manifest>>({ data: null, error: null, loading: true });
  useEffect(() => {
    loadJson<Manifest>('manifest.json')
      .then((m) => setS({ data: m, error: null, loading: false }))
      .catch((e) => setS({ data: null, error: String(e.message ?? e), loading: false }));
  }, []);
  return s;
}

export async function loadObject<T = any>(name: string): Promise<T> {
  return loadJson<T>(`${name}.json`);
}
