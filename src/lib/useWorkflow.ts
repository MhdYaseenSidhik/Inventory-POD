import { useCallback, useEffect, useState } from 'react';
import { KEY, transition, type PrMap, type Stage } from './workflow';

export function usePrWorkflow() {
  const [map, setMap] = useState<PrMap>(() => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; } });
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(map)); }, [map]);
  const move = useCallback((id: string, to: Stage, comment: string) => setMap((m) => transition(m, id, to, comment)), []);
  const reset = useCallback(() => setMap({}), []);
  return { map, move, reset };
}
