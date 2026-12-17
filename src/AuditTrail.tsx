import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, History, ShieldCheck } from 'lucide-react';
import { api, report } from './api';
import { download, toCSV } from './modules/limits';

interface AuditEntry { id: string; at: string; user_name: string; action: string; table_name: string; old_data: any; new_data: any; reason: string | null }

const fmt = (t: string) => new Date(t).toLocaleString();
const show = (v: unknown) => (v !== null && typeof v === 'object' ? JSON.stringify(v).slice(0, 80) : String(v ?? ''));

/** Human-readable summary of what one audit entry changed. */
function describe(a: AuditEntry) {
  if (a.table_name === 'signatures') return `Signed "${a.new_data.meaning}" by ${a.new_data.signer_name}`;
  const o = a.old_data?.data ?? {}, n = a.new_data?.data ?? {};
  const keys = [...new Set([...Object.keys(o), ...Object.keys(n)])].filter(k => show(o[k]) !== show(n[k]));
  const what = a.new_data?.kind === 'requirement' ? `Requirement ${Number(a.new_data.key) + 1}`
    : `Item ${n.id ?? n.equipment_id ?? n.date ?? n.timestamp ?? ''}`;
  if (a.action === 'INSERT') return `${what} created: ${keys.map(k => `${k}=${show(n[k])}`).join(', ')}`;
  const status = a.old_data?.status !== a.new_data?.status ? [`status: ${a.old_data?.status} → ${a.new_data?.status}`] : [];
  return `${what}: ${[...keys.map(k => `${k}: "${show(o[k])}" → "${show(n[k])}"`), ...status].join('; ')}`;
}

/** Audit trail of one module or saved list, with chain verification and CSV export. */
export default function AuditTrail({ moduleId }: { moduleId: string }) {
  const [audit, setAudit] = useState<AuditEntry[] | null>(null);
  const [chain, setChain] = useState<{ ok: boolean; entries: number; firstBadEntry: string | null } | null>(null);
  useEffect(() => { api('GET', `/modules/${moduleId}/audit`).then(setAudit, report); }, [moduleId]);
  const exportAudit = () => {
    const rows = (audit ?? []).map(a => ({ at: a.at, user: a.user_name, action: a.action, change: describe(a), reason: a.reason ?? '' }));
    download(toCSV(rows, ['at', 'user', 'action', 'change', 'reason'].map(k => ({ key: k, label: k }))), `${moduleId}-audit-trail.csv`);
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={() => api('GET', '/audit/verify').then(setChain, report)} className="flex items-center gap-1 border px-4 py-2 rounded hover:bg-gray-100 text-sm"><ShieldCheck className="w-4 h-4" /> Verify integrity</button>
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
  );
}

/** Button that opens the audit trail of a saved list in a dialog; for the original REV16 pages. */
export function AuditButton({ moduleId, label }: { moduleId: string; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className="inline-flex items-center gap-1 border px-3 py-1.5 rounded hover:bg-gray-100 text-sm bg-white"><History className="w-4 h-4" /> {label} audit trail</button>
      {open && createPortal(
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-6" role="dialog" aria-modal="true" aria-label={`${label} audit trail`}>
          <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-5xl max-h-full overflow-auto space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-semibold">{label} audit trail</h3>
              <button onClick={() => setOpen(false)} className="border px-3 py-1 rounded text-sm hover:bg-gray-100">Close</button>
            </div>
            <AuditTrail moduleId={moduleId} />
          </div>
        </div>,
        document.body // page headers clip fixed-position children
      )}
    </>
  );
}
