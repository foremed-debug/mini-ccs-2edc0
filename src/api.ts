import { createContext, useEffect, useState } from 'react';

export interface User { id: string; full_name: string; email: string; role: 'viewer' | 'editor' | 'approver' | 'admin'; setup: 'password' | 'mfa' | null }

export const UserContext = createContext<User | null>(null);
export const canWrite = (u: User | null) => !!u && u.role !== 'viewer';
export const canSign = (u: User | null) => u?.role === 'approver' || u?.role === 'admin';

/** Calls the API; throws the server's error message. A 401 sends the app back to sign-in. */
export async function api<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (res.status === 401 && !['/auth/login', '/auth/password'].includes(path) && !path.endsWith('/sign')) window.dispatchEvent(new Event('ccs:signed-out'));
  if (!res.ok) throw Object.assign(new Error(json.error ?? `Request failed (${res.status})`), { data: json });
  return json as T;
}

/** Shows an error message in the app's toast. */
export const report = (e: unknown) => window.dispatchEvent(new CustomEvent('ccs:error', { detail: (e as Error).message ?? String(e) }));

/** Asks the signed-in user for a reason for change; resolves to null if they cancel. */
export const askReason = (title: string) =>
  new Promise<string | null>(resolve => window.dispatchEvent(new CustomEvent('ccs:ask-reason', { detail: { title, resolve } })));

export interface Signature { id: string; signer_name: string; meaning: string; signed_at: string; valid: boolean }
export type Item<T> = T & { _id: string; _version: number; _status: 'draft' | 'approved'; _signatures: Signature[] };
const toItem = <T,>(r: any): Item<T> => ({ ...r.data, _id: r.id, _version: r.version, _status: r.status, _signatures: r.signatures ?? [] });

/** A saved, audited list on the server (see COLLECTIONS in server/app.ts). Changes and removals ask for a reason. */
export function useCollection<T extends object>(name: string) {
  const [items, setItems] = useState<Item<T>[]>([]);
  const reload = () => api('GET', `/collections/${name}`).then(rows => setItems(rows.map(toItem<T>)), report);
  useEffect(() => { reload(); }, [name]);

  const add = async (...data: T[]) => {
    try {
      const rows = await api('POST', `/collections/${name}`, { items: data });
      const added = rows.map(toItem<T>);
      setItems(prev => [...prev, ...added]);
      return added as Item<T>[];
    } catch (e) { report(e); return false; }
  };
  const change = async (it: Item<T>, body: object, title: string) => {
    const reason = await askReason(title);
    if (!reason) return false;
    try {
      const row = await api('PUT', `/collections/${name}/${it._id}`, { ...body, version: it._version, reason });
      setItems(prev => row.status === 'retired' ? prev.filter(x => x._id !== it._id) : prev.map(x => (x._id === it._id ? toItem<T>(row) : x)));
      return true;
    } catch (e) { report(e); return false; }
  };
  const update = (it: Item<T>, data: T) => {
    const { _id, _version, _status, _signatures, ...rest } = data as Item<T>;
    return change(it, { data: rest }, 'Reason for this change');
  };
  const retire = (it: Item<T>) => change(it, { retire: true }, 'Reason for removing this item');
  return [items, { add, update, retire, reload }] as const;
}
