import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BookOpen, CheckCircle2, ClipboardCheck, Download, ExternalLink, Plus, TrendingUp } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { classify, completion, overdueKeys, toCSV, worst, type Level, type ReqStatus } from './limits';
import type { ModuleConfig } from './registry';

const STATUSES: ReqStatus[] = ['Not assessed', 'Compliant', 'Partial', 'Gap', 'N/A'];
const LEVEL_STYLE: Record<Level, string> = {
  OK: 'bg-green-100 text-green-800',
  Alert: 'bg-amber-100 text-amber-800',
  Action: 'bg-red-100 text-red-800',
};

interface ReqState { status: ReqStatus; evidence: string; owner: string }
type Rec = Record<string, string>;

// shortcut: browser localStorage only, per device; move to the server database when the SaaS backend lands.
function useStored<T>(key: string, initial: () => T): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initial();
    } catch {
      return initial();
    }
  });
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked: keep in memory */ }
  }, [key, value]);
  return [value, setValue];
}

export default function ControlModule({ module: m }: { module: ModuleConfig }) {
  const [tab, setTab] = useState<'overview' | 'requirements' | 'records' | 'trend' | 'references'>('overview');
  const [reqs, setReqs] = useStored<ReqState[]>(`ccs:${m.id}:requirements`, () =>
    m.requirements.map(() => ({ status: 'Not assessed', evidence: '', owner: '' }))
  );
  const [records, setRecords] = useStored<Rec[]>(`ccs:${m.id}:records`, () => m.sample);
  const [draft, setDraft] = useState<Rec>({});
  const [metricKey, setMetricKey] = useState(m.metrics[0].key);

  const pct = completion(reqs.map(r => r.status));
  const levels = records.map(r => worst(r, m.metrics));
  const alerts = levels.filter(l => l === 'Alert').length;
  const actions = levels.filter(l => l === 'Action').length;
  const overdue = m.due ? overdueKeys(records, m.due.key, m.due.days) : [];
  const gaps = reqs.filter(r => r.status === 'Gap').length;

  const sorted = useMemo(() => [...records].sort((a, b) => b.date.localeCompare(a.date)), [records]);
  const metric = m.metrics.find(x => x.key === metricKey) ?? m.metrics[0];
  const series = useMemo(
    () => [...records].filter(r => r[metric.key] !== '' && r[metric.key] !== undefined)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(r => ({ date: r.date, value: Number(r[metric.key]) })),
    [records, metric.key]
  );

  const updateReq = (i: number, patch: Partial<ReqState>) =>
    setReqs(reqs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const addRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.date) return;
    const rec = { ...draft, ...(m.compute?.(draft) ?? {}) };
    setRecords([...records, rec]);
    setDraft({});
  };

  const exportCSV = () => {
    const cols = [...m.fields, { key: '_level', label: 'Level' }];
    const rows = sorted.map(r => ({ ...r, _level: worst(r, m.metrics) }));
    const url = URL.createObjectURL(new Blob([toCSV(rows, cols)], { type: 'text/csv' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `${m.id}-records.csv` });
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs = [
    ['overview', 'Overview'],
    ['requirements', 'Requirements'],
    ['records', m.recordLabel],
    ['trend', 'Trend'],
    ['references', 'References'],
  ] as const;

  return (
    <div className="space-y-6">
      <div className={`bg-gradient-to-r ${m.gradient} rounded-xl p-6 text-white shadow-lg`}>
        <p className="text-xs uppercase tracking-wide opacity-80">{m.group}</p>
        <div className="flex items-start justify-between gap-6 mt-1">
          <div>
            <h2 className="text-2xl font-bold">{m.title}</h2>
            <p className="text-sm opacity-90 mt-1 max-w-3xl">{m.purpose}</p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-3xl font-bold">{pct}%</p>
            <p className="text-xs opacity-90">requirements met</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow">
        <div className="border-b flex flex-wrap">
          {tabs.map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-6 py-3 font-medium transition ${tab === id ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-600 hover:text-gray-900'}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="p-6">
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <Stat icon={CheckCircle2} label="Requirements met" value={`${pct}%`} />
                <Stat icon={ClipboardCheck} label="Open gaps" value={gaps} bad={gaps > 0} />
                <Stat icon={TrendingUp} label="Records" value={records.length} />
                <Stat icon={AlertTriangle} label="Alert / Action" value={`${alerts} / ${actions}`} bad={actions > 0} />
                <Stat icon={ClipboardCheck} label={m.due ? m.due.label.replace(' due', ' overdue') : 'Overdue'} value={m.due ? overdue.length : '—'} bad={overdue.length > 0} />
              </div>
              {overdue.length > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-800">
                  <strong>Overdue:</strong> {overdue.join(', ')} (no {m.recordLabel.toLowerCase()} entry in the last {m.due!.days} days)
                </div>
              )}
              <div>
                <h3 className="font-semibold mb-2">Limits in use</h3>
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-gray-500"><th className="py-1">Parameter</th><th>Alert</th><th>Action</th></tr></thead>
                  <tbody>
                    {m.metrics.map(x => (
                      <tr key={x.key} className="border-t">
                        <td className="py-1">{x.label}{x.unit && ` (${x.unit})`}</td>
                        <td>{x.alert === undefined ? '—' : `${x.direction === 'max' ? '≥' : '≤'} ${x.alert}`}</td>
                        <td>{`${x.direction === 'max' ? '≥' : '≤'} ${x.action}`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-xs text-gray-500 mt-2">Default limits. Replace them with your site's validated alert and action limits before GMP use.</p>
              </div>
            </div>
          )}

          {tab === 'requirements' && (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b">
                  <th className="py-2 w-36">Reference</th><th>Requirement</th><th className="w-36">Status</th><th className="w-56">Evidence (SOP, report, record)</th><th className="w-36">Owner</th>
                </tr>
              </thead>
              <tbody>
                {m.requirements.map((q, i) => (
                  <tr key={i} className="border-b align-top">
                    <td className="py-2 font-medium text-blue-700">{q.ref}</td>
                    <td className="py-2 pr-4">{q.text}</td>
                    <td className="py-2">
                      <select aria-label={`Status for ${q.ref}`} value={reqs[i]?.status ?? 'Not assessed'} onChange={e => updateReq(i, { status: e.target.value as ReqStatus })} className="border rounded px-2 py-1 w-full">
                        {STATUSES.map(s => <option key={s}>{s}</option>)}
                      </select>
                    </td>
                    <td className="py-2 pr-2"><input aria-label={`Evidence for ${q.ref}`} value={reqs[i]?.evidence ?? ''} onChange={e => updateReq(i, { evidence: e.target.value })} className="border rounded px-2 py-1 w-full" /></td>
                    <td className="py-2"><input aria-label={`Owner for ${q.ref}`} value={reqs[i]?.owner ?? ''} onChange={e => updateReq(i, { owner: e.target.value })} className="border rounded px-2 py-1 w-full" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'records' && (
            <div className="space-y-6">
              <form onSubmit={addRecord} className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-gray-50 p-4 rounded-lg">
                {m.fields.filter(f => !(m.compute && f.key === 'rpn')).map(f => (
                  <label key={f.key} className="text-xs text-gray-600">
                    {f.label}
                    {f.type === 'select' ? (
                      <select value={draft[f.key] ?? ''} onChange={e => setDraft({ ...draft, [f.key]: e.target.value })} className="mt-1 border rounded px-2 py-1 w-full text-sm text-gray-900">
                        <option value="" />
                        {f.options!.map(o => <option key={o}>{o}</option>)}
                      </select>
                    ) : (
                      <input type={f.type} step="any" required={f.key === 'date'} value={draft[f.key] ?? ''} onChange={e => setDraft({ ...draft, [f.key]: e.target.value })} className="mt-1 border rounded px-2 py-1 w-full text-sm text-gray-900" />
                    )}
                  </label>
                ))}
                <div className="flex items-end gap-2">
                  <button type="submit" className="flex items-center gap-1 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 text-sm"><Plus className="w-4 h-4" /> Add record</button>
                  <button type="button" onClick={exportCSV} className="flex items-center gap-1 border px-4 py-2 rounded hover:bg-gray-100 text-sm"><Download className="w-4 h-4" /> CSV</button>
                </div>
              </form>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-gray-500 border-b">{m.fields.map(f => <th key={f.key} className="py-2 pr-3">{f.label}</th>)}<th>Level</th></tr></thead>
                  <tbody>
                    {sorted.map((r, i) => {
                      const lvl = worst(r, m.metrics);
                      return (
                        <tr key={i} className="border-b">
                          {m.fields.map(f => {
                            const mt = m.metrics.find(x => x.key === f.key);
                            const cl = mt ? classify(r[f.key], mt) : 'OK';
                            return <td key={f.key} className={`py-2 pr-3 ${cl === 'Action' ? 'text-red-700 font-semibold' : cl === 'Alert' ? 'text-amber-700 font-semibold' : ''}`}>{r[f.key] || '—'}</td>;
                          })}
                          <td><span className={`px-2 py-0.5 rounded text-xs font-medium ${LEVEL_STYLE[lvl]}`}>{lvl}</span></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'trend' && (
            <div>
              {m.metrics.length > 1 && (
                <div className="flex gap-2 mb-4">
                  {m.metrics.map(x => (
                    <button key={x.key} onClick={() => setMetricKey(x.key)} className={`px-4 py-2 rounded text-sm ${x.key === metric.key ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700'}`}>{x.label}</button>
                  ))}
                </div>
              )}
              {series.length === 0 ? (
                <p className="text-sm text-gray-500">No {metric.label.toLowerCase()} values recorded yet.</p>
              ) : (
                <ResponsiveContainer width="100%" height={320}>
                  <LineChart data={series} margin={{ top: 10, right: 40, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" fontSize={12} />
                    <YAxis fontSize={12} label={{ value: metric.unit, angle: -90, position: 'insideLeft', fontSize: 12 }} />
                    <Tooltip />
                    {metric.alert !== undefined && <ReferenceLine y={metric.alert} stroke="#f59e0b" strokeDasharray="4 4" label={{ value: 'Alert', fontSize: 11, position: 'right' }} />}
                    <ReferenceLine y={metric.action} stroke="#ef4444" strokeDasharray="4 4" label={{ value: 'Action', fontSize: 11, position: 'right' }} />
                    <Line type="monotone" dataKey="value" name={metric.label} stroke="#3b82f6" strokeWidth={2} dot />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          )}

          {tab === 'references' && (
            <ul className="space-y-3">
              {m.references.map(r => (
                <li key={r.code} className="flex items-start gap-3">
                  <BookOpen className="w-5 h-5 text-blue-600 mt-0.5 shrink-0" />
                  <div>
                    {r.url ? (
                      <a href={r.url} target="_blank" rel="noopener noreferrer" className="font-medium text-blue-700 hover:underline inline-flex items-center gap-1">{r.code}<ExternalLink className="w-3 h-3" /></a>
                    ) : (
                      <p className="font-medium">{r.code}</p>
                    )}
                    <p className="text-sm text-gray-600">{r.title}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ icon: Icon, label, value, bad }: { icon: React.ElementType; label: string; value: React.ReactNode; bad?: boolean }) {
  return (
    <div className={`border rounded-lg p-4 ${bad ? 'border-red-200 bg-red-50' : ''}`}>
      <Icon className={`w-5 h-5 mb-2 ${bad ? 'text-red-600' : 'text-blue-600'}`} />
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-xs text-gray-600">{label}</p>
    </div>
  );
}
