import { createContext } from 'react';

export interface User { id: string; full_name: string; email: string; role: 'viewer' | 'editor' | 'approver' | 'admin' }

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
  if (res.status === 401 && path !== '/auth/login' && !path.endsWith('/sign')) window.dispatchEvent(new Event('ccs:signed-out'));
  if (!res.ok) throw new Error(json.error ?? `Request failed (${res.status})`);
  return json as T;
}
