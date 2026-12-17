export type Level = 'OK' | 'Alert' | 'Action';

export interface Metric {
  key: string;
  label: string;
  unit: string;
  /** 'max': higher is worse (counts, CFU). 'min': lower is worse (recovery %, pressure). */
  direction: 'max' | 'min';
  alert?: number;
  action: number;
}

const RANK: Record<Level, number> = { OK: 0, Alert: 1, Action: 2 };

export function classify(value: unknown, m: Metric): Level {
  if (value === '' || value === null || value === undefined) return 'OK';
  const v = Number(value);
  if (Number.isNaN(v)) return 'OK';
  const breached = (limit?: number) =>
    limit !== undefined && (m.direction === 'max' ? v >= limit : v <= limit);
  if (breached(m.action)) return 'Action';
  if (breached(m.alert)) return 'Alert';
  return 'OK';
}

export function worst(record: Record<string, unknown>, metrics: Metric[]): Level {
  return metrics
    .map(m => classify(record[m.key], m))
    .reduce<Level>((a, b) => (RANK[b] > RANK[a] ? b : a), 'OK');
}

export type ReqStatus = 'Compliant' | 'Partial' | 'Gap' | 'Not assessed' | 'N/A';

/** Compliant = 1, Partial = 0.5, Gap / Not assessed = 0; N/A is left out. */
export function completion(statuses: ReqStatus[]): number {
  const scored = statuses.filter(s => s !== 'N/A');
  if (scored.length === 0) return 0;
  const pts = scored.reduce((a, s) => a + (s === 'Compliant' ? 1 : s === 'Partial' ? 0.5 : 0), 0);
  return Math.round((pts / scored.length) * 100);
}

/** Records whose latest entry per key is older than dueDays are overdue. */
export function overdueKeys(
  records: Record<string, unknown>[],
  dueKey: string,
  dueDays: number,
  today = new Date()
): string[] {
  const latest = new Map<string, number>();
  for (const r of records) {
    const k = String(r[dueKey] ?? '');
    const t = Date.parse(String(r.date));
    if (k && !Number.isNaN(t) && t > (latest.get(k) ?? -Infinity)) latest.set(k, t);
  }
  const cutoff = today.getTime() - dueDays * 864e5;
  return [...latest].filter(([, t]) => t < cutoff).map(([k]) => k);
}

export function toCSV(rows: Record<string, unknown>[], cols: { key: string; label: string }[]): string {
  const cell = (v: unknown) => {
    const s = v === undefined || v === null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.map(c => cell(c.label)).join(','), ...rows.map(r => cols.map(c => cell(r[c.key])).join(','))].join('\n');
}

/** Saves text as a CSV file in the browser. */
export function download(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
}
