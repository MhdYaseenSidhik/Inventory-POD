// One loader for every published file, relative to the base URL (works under a GitHub Pages sub-path).
import type { Columnar, Row } from './types';

const cache = new Map<string, Promise<any>>();
const base = (): string => (import.meta.env?.BASE_URL ?? './');

export function loadJson<T = any>(file: string): Promise<T> {
  let p = cache.get(file);
  if (!p) {
    p = fetch(`${base()}data/${file}`).then((r) => {
      if (!r.ok) throw new Error(`Could not load ${file} (${r.status})`);
      return r.json();
    });
    p.catch(() => cache.delete(file));
    cache.set(file, p);
  }
  return p;
}

/** Columnar file -> array of records. */
export function toRecords(c: Columnar): Row[] {
  return c.rows.map((r) => {
    const o: Row = {};
    c.columns.forEach((k, i) => { o[k] = r[i]; });
    return o;
  });
}

/** Loads rows of a record file or records of a columnar file. */
export async function loadRows(name: string): Promise<Row[]> {
  const d = await loadJson(`${name}.json`);
  return d.columns ? toRecords(d) : (d.rows as Row[]);
}

export const clearCache = (): void => cache.clear();
