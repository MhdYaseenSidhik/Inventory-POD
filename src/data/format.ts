// Number, INR (lakh / crore) and date formatting. Every figure is shown with its unit.
const IN = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const IN2 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

export const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Indian grouping, full value (used in tooltips). */
export function inrFull(v: number | null | undefined): string {
  return isNum(v) ? `INR ${IN.format(Math.round(v))}` : 'n/a';
}

/** INR in lakh / crore, e.g. INR 12.34 Cr. */
export function inr(v: number | null | undefined): string {
  if (!isNum(v)) return 'n/a';
  const a = Math.abs(v);
  const s = v < 0 ? '-' : '';
  if (a >= 1e7) return `${s}INR ${IN2.format(a / 1e7)} Cr`;
  if (a >= 1e5) return `${s}INR ${IN2.format(a / 1e5)} L`;
  return `${s}INR ${IN.format(a)}`;
}

export function qty(v: number | null | undefined, uom?: string | null): string {
  if (!isNum(v)) return 'n/a';
  const n = Math.abs(v) < 100 && !Number.isInteger(v) ? IN2.format(v) : IN.format(Math.round(v));
  return uom ? `${n} ${uom}` : n;
}

export function pct(v: number | null | undefined, digits = 1, isFraction = false): string {
  if (!isNum(v)) return 'n/a';
  const x = isFraction ? v * 100 : v;
  return `${x.toFixed(digits)}%`;
}

export function days(v: number | null | undefined): string {
  return isNum(v) ? `${v.toFixed(Math.abs(v) < 10 ? 1 : 0)} d` : 'n/a';
}

export function dateLabel(iso: string | null | undefined): string {
  if (!iso) return 'n/a';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
}

export function dateTimeLabel(iso: string | null | undefined): string {
  if (!iso) return 'n/a';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) + ' IST';
}

/** Fiscal year label (Apr-Mar) for an ISO date or yyyy-mm: FY2025-26. */
export function fiscalYear(iso: string): string {
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7));
  const s = m >= 4 ? y : y - 1;
  return `FY${s}-${String(s + 1).slice(2)}`;
}
export const fiscalHalf = (iso: string): string => `${fiscalYear(iso)} ${Number(iso.slice(5, 7)) >= 4 && Number(iso.slice(5, 7)) <= 9 ? 'H1' : 'H2'}`;
export function fiscalQuarter(iso: string): string {
  const m = Number(iso.slice(5, 7));
  const q = m >= 4 && m <= 6 ? 1 : m >= 7 && m <= 9 ? 2 : m >= 10 ? 3 : 4;
  return `${fiscalYear(iso)} Q${q}`;
}
