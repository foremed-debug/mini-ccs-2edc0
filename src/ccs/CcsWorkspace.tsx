import React, { useContext, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck, Download, FileText, Grid3x3, ListChecks, PenLine, Plus, Send } from 'lucide-react';
import { api, canSign, canWrite, report, useCollection, UserContext, type Item, type Signature } from '../api';
import { AuditButton } from '../AuditTrail';
import { CHECKLISTS } from '../modules/assessments';
import { ELEMENTS, SCORES, SEVERITIES } from './elements';
import { AUDIT_TYPES } from './compute';
import type { UnitStatus } from './summary';

export interface Summary {
  units: Record<string, UnitStatus>;
  tiles: any;
  capas: { open: number; overdue: number };
  findings: { open: number; overdue: number; critical: number; major: number; byElement: Record<string, number> };
  audits: { count: number; latest: { date: string; scorePct: number; type: string } | null };
  document: { current: { id: string; version: number; effectiveDate: string } | null; draft: { id: string; version: number } | null };
}

/** Loads /api/summary whenever `active` turns true (e.g. each return to the main page). */
export function useSummary(active = true) {
  const [summary, setSummary] = useState<Summary | null>(null);
  useEffect(() => { if (active) api('GET', '/summary').then(setSummary, report); }, [active]);
  return summary;
}

type Response = { score: number | ''; evidence: string; comment: string };
interface Audit { date: string; type: string; scope: string; leadAuditor: string; responses: Record<string, Response>; scorePct?: number; scored?: number; weakElements?: string[] }
interface Finding { date: string; auditId: string; element: string; severity: string; description: string; owner: string; dueDate: string; capaId: string; status: 'Open' | 'Closed' }
interface CcsDocument { version: number; title: string; site: string; effectiveDate: string; product: string; dosageForm: string; manufacturer: string; narratives: Record<string, string> }

const today = () => new Date().toISOString().slice(0, 10);
const fmt = (t: string) => new Date(t).toLocaleString();
const input = 'mt-1 border rounded px-2 py-1 w-full text-sm text-gray-900';
const btn = 'inline-flex items-center gap-1 px-4 py-2 rounded text-sm';
const primary = `${btn} bg-blue-600 text-white hover:bg-blue-700`;
const secondary = `${btn} border hover:bg-gray-100`;
const pctColour = (u?: UnitStatus) => !u || u.assessed === 0 ? 'bg-gray-200 text-gray-600' : u.pct >= 80 ? 'bg-green-100 text-green-800' : u.pct >= 50 ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-800';
const elementLabel = (code: string) => `(${code}) ${ELEMENTS.find(e => e.code === code)?.title ?? ''}`;

function Signatures({ sigs }: { sigs: Signature[] }) {
  return (
    <>
      {sigs.map(sg => (
        <p key={sg.id} className={`text-xs ${sg.valid ? 'text-green-800' : 'text-red-700 font-semibold'}`}>
          {sg.meaning} by {sg.signer_name}, {fmt(sg.signed_at)}{!sg.valid && ' (changed after signing)'}
        </p>
      ))}
    </>
  );
}

/** Electronic signature: meaning plus password re-entry each time (21 CFR 11.200). Approved items lock. */
function SignButton({ item, what, onSigned }: { item: Item<object>; what: string; onSigned: () => void }) {
  const user = useContext(UserContext);
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ meaning: 'Approved', password: '' });
  const [err, setErr] = useState('');
  if (item._status === 'approved' || !canSign(user)) return null;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api('POST', `/records/${item._id}/sign`, v);
      setOpen(false);
      onSigned();
    } catch (x) { setErr((x as Error).message); }
  };
  return (
    <>
      <button onClick={() => { setV({ meaning: 'Approved', password: '' }); setErr(''); setOpen(true); }} className="inline-flex items-center gap-1 border border-blue-600 text-blue-700 px-2 py-0.5 rounded text-xs hover:bg-blue-50"><PenLine className="w-3 h-3" /> Sign</button>
      {open && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" role="dialog" aria-modal="true" aria-label={`Sign ${what}`}>
          <form onSubmit={submit} className="bg-white rounded-lg shadow-xl p-6 w-full max-w-md space-y-4">
            <h3 className="text-lg font-semibold">Sign {what}</h3>
            <p className="text-sm text-gray-600">Signing as {user?.full_name}. Your electronic signature is the legally binding equivalent of your handwritten signature. Signing "Approved" locks it.</p>
            <label className="block text-sm">Meaning of signature
              <select value={v.meaning} onChange={e => setV({ ...v, meaning: e.target.value })} className={input}>
                {['Approved', 'Reviewed', 'Verified'].map(x => <option key={x}>{x}</option>)}
              </select>
            </label>
            <label className="block text-sm">Password
              <input type="password" autoComplete="current-password" required autoFocus value={v.password} onChange={e => setV({ ...v, password: e.target.value })} className={input} />
            </label>
            {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className={secondary}>Cancel</button>
              <button type="submit" className={primary}>Sign</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

// ---------- Status (gap heatmap) ----------

export function StatusTab({ summary }: { summary: Summary | null }) {
  if (!summary) return <p className="text-sm text-gray-500">Loading…</p>;
  const counts: [string, number, boolean][] = [
    ['Open findings', summary.findings.open, summary.findings.critical > 0],
    ['Findings past due', summary.findings.overdue, summary.findings.overdue > 0],
    ['Open CAPAs', summary.capas.open, false],
    ['CAPAs past due', summary.capas.overdue, summary.capas.overdue > 0],
  ];
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {counts.map(([label, n, bad]) => (
          <div key={label} className={`border rounded-lg p-4 ${bad ? 'border-red-200 bg-red-50' : ''}`}>
            <p className={`text-2xl font-bold ${bad ? 'text-red-700' : ''}`}>{n}</p>
            <p className="text-xs text-gray-600">{label}</p>
          </div>
        ))}
      </div>
      <div>
        <h3 className="font-semibold mb-1">Gap heatmap by Annex 1 §2.5 element</h3>
        <p className="text-xs text-gray-500 mb-3">Each box is a unit holding evidence for the element: share of its requirements met. Green ≥ 80%, amber ≥ 50%, red below, grey not assessed yet.</p>
        <table className="w-full text-sm">
          <tbody>
            {ELEMENTS.map(e => (
              <tr key={e.code} className="border-b align-top">
                <td className="py-2 pr-4 w-80">{elementLabel(e.code)}</td>
                <td className="py-2">
                  <div className="flex flex-wrap gap-2">
                    {e.units.map(u => (
                      <span key={u} title={`${summary.units[u]?.assessed ?? 0} of ${summary.units[u]?.total ?? 0} assessed, ${summary.units[u]?.gaps ?? 0} gaps`} className={`px-2 py-1 rounded text-xs font-medium ${pctColour(summary.units[u])}`}>
                        {CHECKLISTS[u]?.title}: {summary.units[u]?.assessed ? `${summary.units[u].pct}%` : 'not assessed'}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="py-2 w-28 text-right">
                  {summary.findings.byElement[e.code] > 0 && <span className="px-2 py-1 rounded text-xs font-medium bg-red-100 text-red-800">{summary.findings.byElement[e.code]} open finding{summary.findings.byElement[e.code] > 1 ? 's' : ''}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------- Audits (unit 15) ----------

const blankAudit = (): Audit => ({ date: today(), type: AUDIT_TYPES[0], scope: '', leadAuditor: '', responses: Object.fromEntries(ELEMENTS.map(e => [e.code, { score: '', evidence: '', comment: '' }])) });

export function AuditsTab({ onChanged }: { onChanged: () => void }) {
  const user = useContext(UserContext);
  const [audits, list] = useCollection<Audit>('ccs-audits');
  const [editing, setEditing] = useState<{ item?: Item<Audit>; data: Audit } | null>(null);
  const sorted = [...audits].sort((a, b) => b.date.localeCompare(a.date));

  const save = async () => {
    if (!editing) return;
    const ok = editing.item ? await list.update(editing.item, editing.data) : await list.add(editing.data);
    if (ok) { setEditing(null); onChanged(); }
  };

  if (editing) {
    const d = editing.data, locked = editing.item?._status === 'approved' || !canWrite(user);
    const setResp = (code: string, patch: Partial<Response>) => setEditing({ ...editing, data: { ...d, responses: { ...d.responses, [code]: { ...d.responses[code], ...patch } } } });
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-gray-50 p-4 rounded-lg">
          <label className="text-xs text-gray-600">Date<input type="date" disabled={locked} value={d.date} onChange={e => setEditing({ ...editing, data: { ...d, date: e.target.value } })} className={input} /></label>
          <label className="text-xs text-gray-600">Type<select disabled={locked} value={d.type} onChange={e => setEditing({ ...editing, data: { ...d, type: e.target.value } })} className={input}>{AUDIT_TYPES.map(t => <option key={t}>{t}</option>)}</select></label>
          <label className="text-xs text-gray-600">Scope<input disabled={locked} value={d.scope} onChange={e => setEditing({ ...editing, data: { ...d, scope: e.target.value } })} className={input} /></label>
          <label className="text-xs text-gray-600">Lead auditor<input disabled={locked} value={d.leadAuditor} onChange={e => setEditing({ ...editing, data: { ...d, leadAuditor: e.target.value } })} className={input} /></label>
        </div>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-gray-500 border-b"><th className="py-2">Element (Annex 1 §2.5)</th><th className="w-44">Score</th><th className="w-64">Evidence seen</th><th className="w-64">Comment</th></tr></thead>
          <tbody>
            {ELEMENTS.map(e => (
              <tr key={e.code} className="border-b align-top">
                <td className="py-2 pr-3">{elementLabel(e.code)}</td>
                <td className="py-2 pr-2">
                  <select aria-label={`Score for element ${e.code}`} disabled={locked} value={String(d.responses[e.code]?.score ?? '')} onChange={ev => setResp(e.code, { score: ev.target.value === '' ? '' : Number(ev.target.value) })} className={input}>
                    <option value="">Not audited</option>
                    {SCORES.map(x => <option key={x.value} value={x.value}>{x.value}: {x.label}</option>)}
                  </select>
                </td>
                <td className="py-2 pr-2"><input aria-label={`Evidence for element ${e.code}`} disabled={locked} value={d.responses[e.code]?.evidence ?? ''} onChange={ev => setResp(e.code, { evidence: ev.target.value })} className={input} /></td>
                <td className="py-2"><input aria-label={`Comment for element ${e.code}`} disabled={locked} value={d.responses[e.code]?.comment ?? ''} onChange={ev => setResp(e.code, { comment: ev.target.value })} className={input} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-xs text-gray-500">The score is worked out on the server: total points out of 3 per audited element. Elements scored 0 or 1 are listed as weak; record a finding for each.</p>
        <div className="flex gap-2">
          {!locked && <button onClick={save} className={primary}><CheckCircle2 className="w-4 h-4" /> Save audit</button>}
          <button onClick={() => setEditing(null)} className={secondary}>{locked ? 'Back' : 'Cancel'}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {canWrite(user) && <button onClick={() => setEditing({ data: blankAudit() })} className={primary}><Plus className="w-4 h-4" /> New audit</button>}
        <AuditButton moduleId="ccs-audits" label="Audits" />
      </div>
      {sorted.length === 0 ? <p className="text-sm text-gray-500">No audits recorded yet.</p> : (
        <table className="w-full text-sm">
          <thead><tr className="text-left text-gray-500 border-b"><th className="py-2">Date</th><th>Type</th><th>Scope</th><th>Lead</th><th>Score</th><th>Weak elements</th><th>Signatures</th><th /></tr></thead>
          <tbody>
            {sorted.map(a => (
              <tr key={a._id} className="border-b align-top">
                <td className="py-2">{a.date}</td><td>{a.type}</td><td>{a.scope || '—'}</td><td>{a.leadAuditor || '—'}</td>
                <td className="font-semibold">{a.scorePct}% <span className="font-normal text-xs text-gray-500">({a.scored} of 16 audited)</span></td>
                <td>{a.weakElements?.length ? a.weakElements.join(', ') : '—'}</td>
                <td><Signatures sigs={a._signatures} /><SignButton item={a} what={`audit of ${a.date}`} onSigned={list.reload} /></td>
                <td><button onClick={() => setEditing({ item: a, data: { date: a.date, type: a.type, scope: a.scope, leadAuditor: a.leadAuditor, responses: a.responses } })} className="text-blue-700 hover:underline text-xs">{a._status === 'approved' || !canWrite(user) ? 'View' : 'Open'}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

// ---------- Findings and CAPAs (unit 16) ----------

const PRIORITY: Record<string, string> = { Critical: 'Critical', Major: 'High', Minor: 'Medium', Observation: 'Low' };

export function FindingsTab({ onChanged }: { onChanged: () => void }) {
  const user = useContext(UserContext);
  const [findings, list] = useCollection<Finding>('ccs-findings');
  const [audits] = useCollection<Audit>('ccs-audits');
  const [capas, capaList] = useCollection<any>('capas');
  const blank = { date: today(), auditId: '', element: 'i', severity: 'Major', description: '', owner: '', dueDate: '', capaId: '', status: 'Open' as const, openCapa: true };
  const [draft, setDraft] = useState(blank);
  const capaById = useMemo(() => Object.fromEntries(capas.map(c => [c.id, c])), [capas]);
  const now = today();

  /** Adds a corrective action to the CAPA list on the Validation of Controls page and returns its id. */
  const openCapa = async (f: Finding) => {
    const year = new Date().getFullYear();
    const n = Math.max(0, ...capas.map(c => Number(String(c.id).match(/^CAPA-\d{4}-(\d+)$/)?.[1] ?? 0))) + 1;
    const id = `CAPA-${year}-${String(n).padStart(3, '0')}`;
    const added = await capaList.add({
      id, type: 'Corrective', description: f.description, rootCause: '', actionPlan: '', status: 'Open',
      priority: PRIORITY[f.severity] ?? 'Medium', assignedTo: f.owner, dueDate: f.dueDate, effectiveness: 'Pending',
      relatedValidation: `CCS audit finding, Annex 1 §2.5 (${f.element})`,
    });
    return added ? id : null;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { openCapa: wantCapa, ...f } = draft;
    let capaId = '';
    if (wantCapa) {
      const id = await openCapa(f);
      if (!id) return;
      capaId = id;
    }
    if (await list.add({ ...f, capaId })) { setDraft(blank); onChanged(); }
  };

  const raiseCapa = async (f: Item<Finding>) => {
    const id = await openCapa(f);
    if (id && await list.update(f, { ...f, capaId: id })) onChanged();
  };
  const close = async (f: Item<Finding>) => { if (await list.update(f, { ...f, status: 'Closed' })) onChanged(); };
  const sorted = [...findings].sort((a, b) => (a.status === b.status ? b.date.localeCompare(a.date) : a.status === 'Open' ? -1 : 1));

  return (
    <div className="space-y-6">
      {canWrite(user) && (
        <form onSubmit={submit} className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-gray-50 p-4 rounded-lg">
          <label className="text-xs text-gray-600">Date<input type="date" required value={draft.date} onChange={e => setDraft({ ...draft, date: e.target.value })} className={input} /></label>
          <label className="text-xs text-gray-600">From audit<select value={draft.auditId} onChange={e => setDraft({ ...draft, auditId: e.target.value })} className={input}><option value="">None</option>{audits.map(a => <option key={a._id} value={a._id}>{a.date} {a.type}</option>)}</select></label>
          <label className="text-xs text-gray-600">Element<select value={draft.element} onChange={e => setDraft({ ...draft, element: e.target.value })} className={input}>{ELEMENTS.map(x => <option key={x.code} value={x.code}>{elementLabel(x.code)}</option>)}</select></label>
          <label className="text-xs text-gray-600">Severity<select value={draft.severity} onChange={e => setDraft({ ...draft, severity: e.target.value })} className={input}>{SEVERITIES.map(x => <option key={x}>{x}</option>)}</select></label>
          <label className="text-xs text-gray-600 md:col-span-2">Description<input required value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} className={input} /></label>
          <label className="text-xs text-gray-600">Owner<input value={draft.owner} onChange={e => setDraft({ ...draft, owner: e.target.value })} className={input} /></label>
          <label className="text-xs text-gray-600">Due date<input type="date" value={draft.dueDate} onChange={e => setDraft({ ...draft, dueDate: e.target.value })} className={input} /></label>
          <label className="text-xs text-gray-600 flex items-center gap-2 md:col-span-3"><input type="checkbox" checked={draft.openCapa} onChange={e => setDraft({ ...draft, openCapa: e.target.checked })} /> Open a corrective action (CAPA) for this finding</label>
          <div className="flex items-end"><button type="submit" className={primary}><Plus className="w-4 h-4" /> Add finding</button></div>
        </form>
      )}
      <div className="flex gap-2"><AuditButton moduleId="ccs-findings" label="Findings" /><AuditButton moduleId="capas" label="CAPA" /></div>
      {sorted.length === 0 ? <p className="text-sm text-gray-500">No findings recorded yet.</p> : (
        <table className="w-full text-sm">
          <thead><tr className="text-left text-gray-500 border-b"><th className="py-2">Date</th><th>Element</th><th>Severity</th><th>Finding</th><th>Owner</th><th>Due</th><th>CAPA</th><th>Status</th><th /></tr></thead>
          <tbody>
            {sorted.map(f => {
              const capa = f.capaId ? capaById[f.capaId] : null;
              const late = f.status === 'Open' && f.dueDate && f.dueDate < now;
              return (
                <tr key={f._id} className="border-b align-top">
                  <td className="py-2">{f.date}</td><td>{f.element}</td>
                  <td><span className={`px-2 py-0.5 rounded text-xs font-medium ${f.severity === 'Critical' ? 'bg-red-100 text-red-800' : f.severity === 'Major' ? 'bg-amber-100 text-amber-800' : 'bg-gray-100 text-gray-700'}`}>{f.severity}</span></td>
                  <td className="pr-3">{f.description}</td><td>{f.owner || '—'}</td>
                  <td className={late ? 'text-red-700 font-semibold' : ''}>{f.dueDate || '—'}{late && ' (past due)'}</td>
                  <td>{f.capaId ? <>{f.capaId}<span className="block text-xs text-gray-500">{capa ? `${capa.status}${capa.effectiveness ? `, ${capa.effectiveness}` : ''}` : 'not found'}</span></> : '—'}</td>
                  <td>{f.status}</td>
                  <td className="text-xs space-y-1">
                    {canWrite(user) && f.status === 'Open' && !f.capaId && <button onClick={() => raiseCapa(f)} className="block text-blue-700 hover:underline">Open CAPA</button>}
                    {canWrite(user) && f.status === 'Open' && <button onClick={() => close(f)} className="block text-blue-700 hover:underline">Close</button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <p className="text-xs text-gray-500">CAPAs opened here appear on Validation of Controls, CAPAs tab, where their root cause, action plan and effectiveness check are recorded.</p>
    </div>
  );
}

// ---------- CCS document (unit 17) and eCTD export (unit 18) ----------

const docState = (d: Item<CcsDocument>, all: Item<CcsDocument>[]) =>
  d._status !== 'approved' ? 'Draft' : all.some(x => x._status === 'approved' && x.version > d.version) ? 'Superseded' : 'Approved';

export function DocumentTab({ summary, onChanged }: { summary: Summary | null; onChanged: () => void }) {
  const user = useContext(UserContext);
  const [docs, list] = useCollection<CcsDocument>('ccs-documents');
  const sorted = [...docs].sort((a, b) => b.version - a.version);
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState<CcsDocument | null>(null);
  const doc = sorted.find(d => d._id === selected) ?? sorted[0];
  useEffect(() => { setDraft(null); }, [selected, docs.length]);

  const startVersion = async () => {
    const from = sorted[0];
    const base: CcsDocument = from
      ? { version: from.version + 1, title: from.title, site: from.site, effectiveDate: '', product: from.product, dosageForm: from.dosageForm, manufacturer: from.manufacturer, narratives: { ...from.narratives } }
      : { version: 1, title: 'Contamination Control Strategy', site: '', effectiveDate: '', product: '', dosageForm: '', manufacturer: '', narratives: Object.fromEntries(ELEMENTS.map(e => [e.code, ''])) };
    const added = await list.add(base);
    if (added) { setSelected(added[0]._id); onChanged(); }
  };

  const editable = doc && doc._status !== 'approved' && canWrite(user);
  const shown: CcsDocument | undefined = draft ?? doc;
  const set = (patch: Partial<CcsDocument>) => shown && setDraft({ ...shown, ...patch });
  const save = async () => { if (doc && draft && await list.update(doc, draft)) { setDraft(null); onChanged(); } };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {sorted.map(d => (
          <button key={d._id} onClick={() => setSelected(d._id)} className={`px-3 py-1.5 rounded text-sm border ${doc?._id === d._id ? 'bg-blue-600 text-white border-blue-600' : 'hover:bg-gray-100'}`}>
            v{d.version} · {docState(d, docs)}
          </button>
        ))}
        {canWrite(user) && !sorted.some(d => d._status !== 'approved') && (
          <button onClick={startVersion} className={primary}><Plus className="w-4 h-4" /> {sorted.length ? `Start version ${sorted[0].version + 1}` : 'Start version 1'}</button>
        )}
        <AuditButton moduleId="ccs-documents" label="Document" />
      </div>
      {!doc || !shown ? <p className="text-sm text-gray-500">No CCS document yet. Start version 1; each element's text is written here and the evidence status is filled in from the checklists when the PDF is made.</p> : (
        <>
          <div className="flex flex-wrap items-center gap-3 bg-gray-50 p-3 rounded-lg text-sm">
            <span className="font-semibold">Version {doc.version}: {docState(doc, docs)}</span>
            <div><Signatures sigs={doc._signatures} /></div>
            <SignButton item={doc} what={`CCS document version ${doc.version}`} onSigned={() => { list.reload(); onChanged(); }} />
            <a href={`/api/ccs-documents/${doc._id}/pdf`} className={secondary}><Download className="w-4 h-4" /> PDF</a>
            {editable && draft && <button onClick={save} className={primary}><CheckCircle2 className="w-4 h-4" /> Save changes</button>}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {([['title', 'Title'], ['site', 'Site'], ['effectiveDate', 'Effective date'], ['product', 'Product (eCTD)'], ['dosageForm', 'Dosage form (eCTD)'], ['manufacturer', 'Manufacturer (eCTD)']] as const).map(([k, label]) => (
              <label key={k} className="text-xs text-gray-600">{label}
                <input type={k === 'effectiveDate' ? 'date' : 'text'} disabled={!editable} value={shown[k]} onChange={e => set({ [k]: e.target.value })} className={input} />
              </label>
            ))}
          </div>
          {ELEMENTS.map(e => (
            <div key={e.code} className="border rounded-lg p-4">
              <div className="flex flex-wrap justify-between gap-2 mb-2">
                <h4 className="font-semibold text-sm">{elementLabel(e.code)}</h4>
                <div className="flex flex-wrap gap-1">
                  {e.units.map(u => <span key={u} className={`px-2 py-0.5 rounded text-xs ${pctColour(summary?.units[u])}`}>{CHECKLISTS[u]?.title} {summary?.units[u]?.assessed ? `${summary.units[u].pct}%` : '—'}</span>)}
                </div>
              </div>
              <textarea aria-label={`Text for element ${e.code}`} disabled={!editable} rows={3} value={shown.narratives?.[e.code] ?? ''} onChange={ev => set({ narratives: { ...shown.narratives, [e.code]: ev.target.value } })} className={input} placeholder="How the site controls this element: procedures, design, monitoring and responsibilities." />
            </div>
          ))}
          {editable && draft && <button onClick={save} className={primary}><CheckCircle2 className="w-4 h-4" /> Save changes</button>}
          {doc._status !== 'approved' && <p className="text-xs text-gray-500">An approver signs the version "Approved" to make it effective. It is then locked; later changes go into a new version, and the older one shows as superseded.</p>}
        </>
      )}
    </div>
  );
}

export function ExportTab({ summary }: { summary: Summary | null }) {
  const [docs] = useCollection<CcsDocument>('ccs-documents');
  const [sequence, setSequence] = useState('0000');
  const cur = summary?.document.current;
  const doc = cur ? docs.find(d => d._id === cur.id) : undefined;
  const missing = doc ? (['product', 'dosageForm', 'manufacturer'] as const).filter(k => !doc[k]) : [];
  return (
    <div className="space-y-4 text-sm">
      {!cur ? <p className="text-gray-600">There is no approved CCS document yet. Approve a version on the CCS document tab first.</p> : (
        <>
          <p>Exports CCS version {cur.version} as the Module 3 part of an eCTD sequence (ICH eCTD v3.2.2):</p>
          <ul className="list-disc pl-6 space-y-1 text-gray-700">
            <li>3.2.P.3.5 Process validation and/or evaluation: the full CCS as a PDF</li>
            <li>3.2.A.1 Facilities and equipment: the premises, utilities, maintenance and cleaning sections as a PDF</li>
            <li>index.xml backbone with an MD5 checksum per file, and index-md5.txt</li>
          </ul>
          <p className="text-gray-600">Module 1 (regional), the util/ DTD and stylesheet folders and the agency's technical validation come from your publishing tool. The PDFs are text only, without bookmarks or hyperlinks.</p>
          {missing.length > 0 ? (
            <p className="text-red-700">Add the {missing.map(k => ({ product: 'product', dosageForm: 'dosage form', manufacturer: 'manufacturer' })[k]).join(', ')} to version {cur.version} before export. Because it is approved, that means a new version.</p>
          ) : (
            <div className="flex items-end gap-3">
              <label className="text-xs text-gray-600">Sequence number<input value={sequence} onChange={e => setSequence(e.target.value.replace(/\D/g, '').slice(0, 4))} className={input} /></label>
              <a href={sequence.length === 4 ? `/api/ccs-documents/${cur.id}/ectd?sequence=${sequence}` : undefined} className={primary}><Send className="w-4 h-4" /> Download eCTD package</a>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function CcsWorkspace() {
  const [tab, setTab] = useState<'status' | 'audits' | 'findings' | 'document' | 'export'>('status');
  const [tick, setTick] = useState(0);
  const [s, setS] = useState<Summary | null>(null);
  // Reloaded after each change on a tab, so the counts and heatmap stay current.
  useEffect(() => { api('GET', '/summary').then(setS, report); }, [tick]);
  const tabs = [
    ['status', 'Status', Grid3x3], ['audits', 'Audits', ListChecks], ['findings', 'Findings & CAPAs', ClipboardCheck],
    ['document', 'CCS document', FileText], ['export', 'eCTD export', Send],
  ] as const;
  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-gray-700 to-gray-900 rounded-xl p-6 text-white shadow-lg">
        <p className="text-xs uppercase tracking-wide opacity-80">Governance and documentation</p>
        <h2 className="text-2xl font-bold mt-1">CCS audit, document and eCTD</h2>
        <p className="text-sm opacity-90 mt-1 max-w-3xl">Audits against the sixteen elements of EU GMP Annex 1 (2022) §2.5, their findings and CAPAs, the approved CCS document and its Module 3 export. Everything is saved with an audit trail; audits and document versions are approved by electronic signature.</p>
      </div>
      <div className="bg-white rounded-lg shadow">
        <div className="border-b flex flex-wrap">
          {tabs.map(([id, label, Icon]) => (
            <button key={id} onClick={() => setTab(id)} className={`flex items-center gap-2 px-6 py-3 font-medium transition ${tab === id ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-600 hover:text-gray-900'}`}>
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}
        </div>
        <div className="p-6">
          {tab === 'status' && <StatusTab summary={s} />}
          {tab === 'audits' && <AuditsTab onChanged={() => setTick(tick + 1)} />}
          {tab === 'findings' && <FindingsTab onChanged={() => setTick(tick + 1)} />}
          {tab === 'document' && <DocumentTab summary={s} onChanged={() => setTick(tick + 1)} />}
          {tab === 'export' && <ExportTab summary={s} />}
        </div>
      </div>
    </div>
  );
}
