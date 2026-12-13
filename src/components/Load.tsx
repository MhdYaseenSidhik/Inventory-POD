import type { ReactNode } from 'react';
import { useFiles } from '../data/useData';
import type { Row } from '../data/types';

/** Loads the named files for a screen; shows a skeleton while loading and an inline recoverable error. */
export function Load({ files, children }: { files: string[]; children: (d: Record<string, Row[]>) => ReactNode }) {
  const s = useFiles(files);
  if (s.error) return <div role="alert" className="panel p-4 text-danger">Could not load {files.join(', ')}: {s.error}. Reload the page; if it persists the data refresh may be running.</div>;
  if (!s.data) return <div className="flex flex-col gap-4" aria-busy="true"><div className="skeleton" style={{ height: 'calc(var(--space-12) * 2)' }} /><div className="skeleton" style={{ height: 'calc(var(--space-12) * 5)' }} /></div>;
  return <>{children(s.data)}</>;
}
