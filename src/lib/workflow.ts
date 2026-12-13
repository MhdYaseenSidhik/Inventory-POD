// Simulated PR workflow kept in the browser (local storage). Never sent anywhere.
import { useCallback, useEffect, useState } from 'react';

export const STAGES = ['Suggested', 'Under review', 'Approved', 'Rejected'] as const;
export type Stage = (typeof STAGES)[number];
export interface Event { at: string; from: Stage | null; to: Stage; by: string; comment: string }
export interface PrState { stage: Stage; history: Event[] }
export type PrMap = Record<string, PrState>;
const KEY = 'hzl-pr-workflow';

export function transition(map: PrMap, id: string, to: Stage, comment: string, by = 'Inventory Planner (simulated)', now = new Date()): PrMap {
  const cur = map[id]?.stage ?? 'Suggested';
  const ev: Event = { at: now.toISOString(), from: cur, to, by, comment };
  return { ...map, [id]: { stage: to, history: [...(map[id]?.history ?? []), ev] } };
}

export const stageOf = (map: PrMap, id: string): Stage => map[id]?.stage ?? 'Suggested';

export function usePrWorkflow() {
  const [map, setMap] = useState<PrMap>(() => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; } });
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(map)); }, [map]);
  const move = useCallback((id: string, to: Stage, comment: string) => setMap((m) => transition(m, id, to, comment)), []);
  const reset = useCallback(() => setMap({}), []);
  return { map, move, reset };
}
