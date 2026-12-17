import React, { useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { api } from './api';

interface Row { id: string; email: string; full_name: string; role: string; active: boolean; totp_enabled: boolean; must_change_password: boolean; password_changed_at: string; locked_until: string | null }
interface Audit { id: string; at: string; user_name: string; action: string; old_data: any; new_data: any; reason: string | null }
type Change = { user: Row; label: string; patch: Record<string, unknown>; needsPassword?: boolean };

const ROLES = ['viewer', 'editor', 'approver', 'admin'];
const SHOWN = ['email', 'full_name', 'role', 'active', 'totp_enabled', 'must_change_password', 'password_changed_at', 'locked_until'];
const fmt = (t: string) => new Date(t).toLocaleString();
const field = 'border rounded px-2 py-1 w-full text-sm';

function describe(a: Audit) {
  const who = a.new_data?.full_name ?? a.old_data?.full_name;
  if (a.action === 'INSERT') return `${who} added as ${a.new_data.role}`;
  const changed = SHOWN.filter(k => JSON.stringify(a.old_data?.[k]) !== JSON.stringify(a.new_data?.[k]))
    .map(k => k === 'password_changed_at' ? 'password changed' : k === 'locked_until' ? (a.new_data.locked_until ? 'account locked' : 'account unlocked') : `${k}: ${a.old_data?.[k]} → ${a.new_data?.[k]}`);
  return `${who}: ${changed.join('; ')}`;
}

/** Tenant user management. Every change asks for a reason and lands in the audit trail. */
export default function UsersAdmin() {
  const [users, setUsers] = useState<Row[]>([]);
  const [audit, setAudit] = useState<Audit[]>([]);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState({ email: '', full_name: '', role: 'viewer', password: '' });
  const [change, setChange] = useState<Change | null>(null);
  const [reason, setReason] = useState('');
  const [temp, setTemp] = useState('');

  const load = () => Promise.all([api('GET', '/admin/users').then(setUsers), api('GET', '/admin/audit').then(setAudit)]).catch(e => setError(e.message));
  useEffect(() => { load(); }, []);

  const guard = (fn: () => Promise<unknown>) => async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError('');
    try { await fn(); await load(); } catch (err) { setError((err as Error).message); }
  };
  const add = guard(async () => {
    await api('POST', '/admin/users', draft);
    setDraft({ email: '', full_name: '', role: 'viewer', password: '' });
  });
  const apply = guard(async () => {
    await api('PATCH', `/admin/users/${change!.user.id}`, { ...change!.patch, ...(change!.needsPassword ? { password: temp } : {}), reason });
    setChange(null); setReason(''); setTemp('');
  });
  const ask = (c: Change) => { setError(''); setChange(c); };

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <h2 className="text-2xl font-bold">Users</h2>
      {error && <p role="alert" className="bg-red-50 border border-red-200 rounded p-3 text-sm text-red-800">{error}</p>}

      <form onSubmit={add} className="bg-white rounded-lg shadow p-4 grid grid-cols-2 md:grid-cols-5 gap-3 items-end">
        <label className="text-xs text-gray-600">Email<input type="email" required value={draft.email} onChange={e => setDraft({ ...draft, email: e.target.value })} className={field} /></label>
        <label className="text-xs text-gray-600">Full name<input required value={draft.full_name} onChange={e => setDraft({ ...draft, full_name: e.target.value })} className={field} /></label>
        <label className="text-xs text-gray-600">Role<select value={draft.role} onChange={e => setDraft({ ...draft, role: e.target.value })} className={field}>{ROLES.map(r => <option key={r}>{r}</option>)}</select></label>
        <label className="text-xs text-gray-600">Temporary password (12+)<input type="text" required minLength={12} autoComplete="off" value={draft.password} onChange={e => setDraft({ ...draft, password: e.target.value })} className={field} /></label>
        <button type="submit" className="flex items-center justify-center gap-1 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 text-sm"><UserPlus className="w-4 h-4" /> Add user</button>
      </form>

      <div className="bg-white rounded-lg shadow overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-gray-500 border-b"><th className="p-3">Name</th><th>Email</th><th>Role</th><th>Status</th><th>Two-factor</th><th>Password set</th><th /></tr></thead>
          <tbody>
            {users.map(u => {
              const locked = u.locked_until && new Date(u.locked_until) > new Date();
              return (
                <tr key={u.id} className="border-b">
                  <td className="p-3">{u.full_name}</td>
                  <td>{u.email}</td>
                  <td>
                    <select aria-label={`Role for ${u.full_name}`} value={u.role} onChange={e => ask({ user: u, label: `Change role to ${e.target.value}`, patch: { role: e.target.value } })} className="border rounded px-2 py-1">
                      {ROLES.map(r => <option key={r}>{r}</option>)}
                    </select>
                  </td>
                  <td>{!u.active ? 'Deactivated' : locked ? <span className="text-red-700">Locked</span> : u.must_change_password ? 'Must change password' : 'Active'}</td>
                  <td>{u.totp_enabled ? 'On' : 'Not set up'}</td>
                  <td>{fmt(u.password_changed_at)}</td>
                  <td className="py-2 pr-3 text-right space-x-2 whitespace-nowrap">
                    {locked && <button onClick={() => ask({ user: u, label: 'Unlock account', patch: { unlock: true } })} className="text-blue-700 hover:underline">Unlock</button>}
                    <button onClick={() => ask({ user: u, label: 'Reset password', patch: {}, needsPassword: true })} className="text-blue-700 hover:underline">Reset password</button>
                    {u.totp_enabled && <button onClick={() => ask({ user: u, label: 'Reset two-factor', patch: { resetMfa: true } })} className="text-blue-700 hover:underline">Reset 2FA</button>}
                    <button onClick={() => ask({ user: u, label: u.active ? 'Deactivate' : 'Reactivate', patch: { active: !u.active } })} className="text-blue-700 hover:underline">{u.active ? 'Deactivate' : 'Reactivate'}</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="bg-white rounded-lg shadow p-4">
        <h3 className="font-semibold mb-2">User audit trail</h3>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-gray-500 border-b"><th className="py-2 w-44">When</th><th className="w-40">Who</th><th>What changed</th><th className="w-56">Reason</th></tr></thead>
          <tbody>
            {audit.map(a => (
              <tr key={a.id} className="border-b align-top"><td className="py-2">{fmt(a.at)}</td><td>{a.user_name}</td><td className="pr-3">{describe(a)}</td><td>{a.reason ?? '—'}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      {change && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" role="dialog" aria-modal="true" aria-label={change.label}>
          <form onSubmit={apply} className="bg-white rounded-lg shadow-xl p-6 w-full max-w-md space-y-4">
            <h3 className="text-lg font-semibold">{change.label}: {change.user.full_name}</h3>
            {change.needsPassword && (
              <label className="block text-sm">Temporary password (12+ characters; they must change it at sign-in)
                <input type="text" required minLength={12} autoComplete="off" value={temp} onChange={e => setTemp(e.target.value)} className={field} />
              </label>
            )}
            <label className="block text-sm">Reason
              <input required autoFocus value={reason} onChange={e => setReason(e.target.value)} className={field} />
            </label>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setChange(null)} className="border px-4 py-2 rounded text-sm hover:bg-gray-100">Cancel</button>
              <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700">Confirm</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
