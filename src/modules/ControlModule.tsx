import React, { useContext, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BookOpen, CheckCircle2, ClipboardCheck, Download, ExternalLink, PenLine, Plus, ShieldCheck, TrendingUp } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { classify, completion, overdueKeys, toCSV, worst, type Level, type ReqStatus } from './limits';
import type { ModuleConfig } from './registry';
import { api, canSign, canWrite, UserContext } from '../api';

const STATUSES: ReqStatus[] = ['Not assessed', 'Compliant', 'Partial', 'Gap', 'N/A'];
const LEVEL_STYLE: Record<Level, string> = {
  OK: 'bg-green-100 text-green-800',
  Alert: 'bg-amber-100 text-amber-800',
  Action: 'bg-red-100 text-red-800',
};

interface ReqState { status: ReqStatus; evidence: string; owner: string }
type Rec = Record<string, string>;
interface Signature { id: string; signer_name: string; meaning: string; signed_at: string; valid: boolean }
interface ServerRec { id: string; data: Rec; status: 'draft' | 'approved'; created_at: string; created_by_name: string; signatures: Signature[] }
interface AuditEntry { id: string; at: string; user_name: string; action: string; table_name: string; old_data: any; new_data: any; reason: string | null }
type Dialog = { kind: 'reason'; index: number } | { kind: 'sign'; rec: ServerRec };

const BLANK: ReqState = { status: 'Not assessed', evidence: '', owner: '' };
const fmt = (t: string) => new Date(t).toLocaleString();

function download(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
}

/** Human-readable summary of what one audit entry changed. */
function describe(a: AuditEntry) {
  if (a.table_name === 'signatures') return `Signed "${a.new_data.meaning}" by ${a.new_data.signer_name}`;
  const o = a.old_data?.data ?? {}, n = a.new_data?.data ?? {};
  const keys = [...new Set([...Object.keys(o), ...Object.keys(n)])].filter(k => (o[k] ?? '') !== (n[k] ?? ''));
  const what = a.new_data?.kind === 'requirement' ? `Requirement ${Number(a.new_data.key) + 1}` : `Record ${a.new_data?.data?.date ?? ''}`;
  if (a.action === 'INSERT') return `${what} created: ${keys.map(k => `${k}=${n[k]}`).join(', ')}`;
  const status = a.old_data?.status !== a.new_data?.status ? [`status: ${a.old_data?.status} → ${a.new_data?.status}`] : [];
  return `${what}: ${[...keys.map(k => `${k}: "${o[k] ?? ''}" → "${n[k] ?? ''}"`), ...status].join('; ')}`;
}

export default function ControlModule({ module: m }: { module: ModuleConfig }) {
  const user = useContext(UserContext);
  const [tab, setTab] = useState<'overview' | 'requirements' | 'records' | 'trend' | 'audit' | 'references'>('overview');
  const [saved, setSaved] = useState<Record<string, { data: ReqState; version: number }>>({});
  const [edits, setEdits] = useState<Record<number, ReqState>>({});
  const [serverRecords, setServerRecords] = useState<ServerRec[]>([]);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [audit, setAudit] = useState<AuditEntry[] | null>(null);
  const [chain, setChain] = useState<{ ok: boolean; entries: number; firstBadEntry: string | null } | null>(null);
  const [draft, setDraft] = useState<Rec>({});
  const [metricKey, setMetricKey] = useState(m.metrics[0].key);

  const load = () => api('GET', `/modules/${m.id}`).then(r => {
    setSaved(Object.fromEntries(r.requirements.map((x: any) => [x.key, { data: x.data, version: x.version }])));
    setServerRecords(r.records);
  }, e => setError(e.message));
  useEffect(() => { load(); }, [m.id]);
  useEffect(() => {
    if (tab === 'audit') api('GET', `/modules/${m.id}/audit`).then(setAudit, e => setError(e.message));
  }, [tab, m.id]);

  const reqs: ReqState[] = m.requirements.map((_, i) => edits[i] ?? saved[i]?.data ?? BLANK);
  const records = useMemo(() => serverRecords.map(r => r.data), [serverRecords]);

  const pct = completion(reqs.map(r => r.status));
  const levels = records.map(r => worst(r, m.metrics));
  const alerts = levels.filter(l => l === 'Alert').length;
  const actions = levels.filter(l => l === 'Action').length;
  const overdue = m.due ? overdueKeys(records, m.due.key, m.due.days) : [];
  const gaps = reqs.filter(r => r.status === 'Gap').length;

  const sortedRecs = useMemo(() => [...serverRecords].sort((a, b) => b.data.date.localeCompare(a.data.date)), [serverRecords]);
  const sorted = sortedRecs.map(r => r.data);
  const metric = m.metrics.find(x => x.key === metricKey) ?? m.metrics[0];
  const series = useMemo(
    () => [...records].filter(r => r[metric.key] !== '' && r[metric.key] !== undefined)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(r => ({ date: r.date, value: Number(r[metric.key]) })),
    [records, metric.key]
  );

  const updateReq = (i: number, patch: Partial<ReqState>) => setEdits({ ...edits, [i]: { ...reqs[i], ...patch } });

  /** First save needs no reason; changing saved data asks for one (Part 11 §11.10(e)). */
  const saveReq = async (i: number, reason?: string) => {
    const prev = saved[i];
    if (prev && reason === undefined) return setDialog({ kind: 'reason', index: i });
    try {
      const row = await api('PUT', `/modules/${m.id}/requirements/${i}`, { data: reqs[i], version: prev?.version, reason });
      setSaved({ ...saved, [i]: { data: row.data, version: row.version } });
      const { [i]: _, ...rest } = edits;
      setEdits(rest);
      setDialog(null);
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const addRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.date) return;
    try {
      const rec = await api('POST', `/modules/${m.id}/records`, { data: draft });
      setServerRecords([...serverRecords, rec]);
      setDraft({});
      setError('');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const exportAudit = () => {
    const rows = (audit ?? []).map(a => ({ at: a.at, user: a.user_name, action: a.action, change: describe(a), reason: a.reason ?? '' }));
    download(toCSV(rows, ['at', 'user', 'action', 'change', 'reason'].map(k => ({ key: k, label: k }))), `${m.id}-audit-trail.csv`);
  };

  const exportCSV = () => {
    const cols = [...m.fields, { key: '_level', label: 'Level' }];
    const rows = sorted.map(r => ({ ...r, _level: worst(r, m.metrics) }));
    download(toCSV(rows, cols), `${m.id}-records.csv`);
  };

  const tabs = [
    ['overview', 'Overview'],
    ['requirements', 'Requirements'],
    ['records', m.recordLabel],
    ['trend', 'Trend'],
    ['audit', 'Audit trail'],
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
          {error && <p role="alert" className="mb-4 bg-red-50 border border-red-200 rounded p-3 text-sm text-red-800">{error}</p>}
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
                  <th className="py-2 w-36">Reference</th><th>Requirement</th><th className="w-36">Status</th><th className="w-56">Evidence (SOP, report, record)</th><th className="w-36">Owner</th><th className="w-20" />
                </tr>
              </thead>
              <tbody>
                {m.requirements.map((q, i) => (
                  <tr key={i} className="border-b align-top">
                    <td className="py-2 font-medium text-blue-700">{q.ref}</td>
                    <td className="py-2 pr-4">{q.text}</td>
                    <td className="py-2">
                      <select aria-label={`Status for ${q.ref}`} value={reqs[i]?.status ?? 'Not assessed'} disabled={!canWrite(user)} onChange={e => updateReq(i, { status: e.target.value as ReqStatus })} className="border rounded px-2 py-1 w-full">
                        {STATUSES.map(s => <option key={s}>{s}</option>)}
                      </select>
                    </td>
                    <td className="py-2 pr-2"><input aria-label={`Evidence for ${q.ref}`} value={reqs[i]?.evidence ?? ''} disabled={!canWrite(user)} onChange={e => updateReq(i, { evidence: e.target.value })} className="border rounded px-2 py-1 w-full" /></td>
                    <td className="py-2"><input aria-label={`Owner for ${q.ref}`} value={reqs[i]?.owner ?? ''} disabled={!canWrite(user)} onChange={e => updateReq(i, { owner: e.target.value })} className="border rounded px-2 py-1 w-full" /></td>
                    <td className="py-2 pl-2">{edits[i] && <button onClick={() => saveReq(i)} className="bg-blue-600 text-white px-3 py-1 rounded text-xs hover:bg-blue-700">Save</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'records' && (
            <div className="space-y-6">
              {canWrite(user) && <form onSubmit={addRecord} className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-gray-50 p-4 rounded-lg">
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
              </form>}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-gray-500 border-b">{m.fields.map(f => <th key={f.key} className="py-2 pr-3">{f.label}</th>)}<th className="pr-3">Level</th><th>Signatures</th></tr></thead>
                  <tbody>
                    {sortedRecs.map(({ data: r, ...rec }) => {
                      const lvl = worst(r, m.metrics);
                      return (
                        <tr key={rec.id} className="border-b align-top">
                          {m.fields.map(f => {
                            const mt = m.metrics.find(x => x.key === f.key);
                            const cl = mt ? classify(r[f.key], mt) : 'OK';
                            return <td key={f.key} className={`py-2 pr-3 ${cl === 'Action' ? 'text-red-700 font-semibold' : cl === 'Alert' ? 'text-amber-700 font-semibold' : ''}`}>{r[f.key] || '—'}</td>;
                          })}
                          <td className="py-2 pr-3"><span className={`px-2 py-0.5 rounded text-xs font-medium ${LEVEL_STYLE[lvl]}`}>{lvl}</span></td>
                          <td className="py-2 text-xs">
                            {rec.signatures.map(sg => (
                              <p key={sg.id} className={sg.valid ? 'text-green-800' : 'text-red-700 font-semibold'}>
                                {sg.meaning} by {sg.signer_name}, {fmt(sg.signed_at)}{!sg.valid && ' (record changed after signing)'}
                              </p>
                            ))}
                            {rec.status !== 'approved' && canSign(user) && (
                              <button onClick={() => setDialog({ kind: 'sign', rec: { ...rec, data: r } })} className="mt-1 flex items-center gap-1 border border-blue-600 text-blue-700 px-2 py-0.5 rounded hover:bg-blue-50"><PenLine className="w-3 h-3" /> Sign</button>
                            )}
                            <p className="text-gray-400">Entered by {rec.created_by_name}</p>
                          </td>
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

          {tab === 'audit' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <button onClick={() => api('GET', '/audit/verify').then(setChain, e => setError(e.message))} className="flex items-center gap-1 border px-4 py-2 rounded hover:bg-gray-100 text-sm"><ShieldCheck className="w-4 h-4" /> Verify integrity</button>
                <button onClick={exportAudit} className="flex items-center gap-1 border px-4 py-2 rounded hover:bg-gray-100 text-sm"><Download className="w-4 h-4" /> CSV</button>
                {chain && (
                  <span className={`text-sm ${chain.ok ? 'text-green-700' : 'text-red-700 font-semibold'}`}>
                    {chain.ok ? `Hash chain intact (${chain.entries} entries).` : `Hash chain broken at entry ${chain.firstBadEntry}. Report this to QA.`}
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500">Every change is recorded by the database with user, time, old and new values and the reason. Entries cannot be edited or deleted.</p>
              {audit === null ? <p className="text-sm text-gray-500">Loading…</p> : audit.length === 0 ? <p className="text-sm text-gray-500">No changes recorded yet.</p> : (
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-gray-500 border-b"><th className="py-2 w-44">When</th><th className="w-40">Who</th><th>What changed</th><th className="w-56">Reason</th></tr></thead>
                  <tbody>
                    {audit.map(a => (
                      <tr key={a.id} className="border-b align-top">
                        <td className="py-2">{fmt(a.at)}</td><td className="py-2">{a.user_name}</td><td className="py-2 pr-3">{describe(a)}</td><td className="py-2">{a.reason ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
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
      {dialog?.kind === 'reason' && (
        <PromptDialog
          title={`Change requirement ${m.requirements[dialog.index].ref}`}
          text="This item is already saved. Give the reason for the change; it is kept in the audit trail."
          onCancel={() => setDialog(null)}
          onSubmit={async ({ reason }) => saveReq(dialog.index, reason)}
        />
      )}
      {dialog?.kind === 'sign' && (
        <PromptDialog
          title={`Sign ${m.recordLabel.toLowerCase()} entry of ${dialog.rec.data.date}`}
          text={`Signing as ${user?.full_name}. Your electronic signature is the legally binding equivalent of your handwritten signature.`}
          sign
          onCancel={() => setDialog(null)}
          onSubmit={async ({ meaning, password }) => {
            await api('POST', `/records/${dialog.rec.id}/sign`, { meaning, password });
            setDialog(null);
            await load();
          }}
        />
      )}
    </div>
  );
}

/** Asks for a reason, or for the meaning and password of an electronic signature. */
function PromptDialog({ title, text, sign, onSubmit, onCancel }: {
  title: string; text: string; sign?: boolean;
  onSubmit: (v: { reason: string; meaning: string; password: string }) => Promise<unknown>; onCancel: () => void;
}) {
  const [v, setV] = useState({ reason: '', meaning: 'Approved', password: '' });
  const [err, setErr] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await onSubmit(v); } catch (x) { setErr((x as Error).message); }
  };
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" role="dialog" aria-modal="true" aria-label={title}>
      <form onSubmit={submit} className="bg-white rounded-lg shadow-xl p-6 w-full max-w-md space-y-4">
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="text-sm text-gray-600">{text}</p>
        {sign ? (
          <>
            <label className="block text-sm">Meaning of signature
              <select value={v.meaning} onChange={e => setV({ ...v, meaning: e.target.value })} className="mt-1 border rounded px-2 py-1 w-full">
                {['Approved', 'Reviewed', 'Verified'].map(x => <option key={x}>{x}</option>)}
              </select>
            </label>
            <label className="block text-sm">Password
              <input type="password" autoComplete="current-password" required autoFocus value={v.password} onChange={e => setV({ ...v, password: e.target.value })} className="mt-1 border rounded px-2 py-1 w-full" />
            </label>
          </>
        ) : (
          <label className="block text-sm">Reason for change
            <input required autoFocus value={v.reason} onChange={e => setV({ ...v, reason: e.target.value })} className="mt-1 border rounded px-2 py-1 w-full" />
          </label>
        )}
        {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="border px-4 py-2 rounded text-sm hover:bg-gray-100">Cancel</button>
          <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700">{sign ? 'Sign' : 'Save'}</button>
        </div>
      </form>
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
