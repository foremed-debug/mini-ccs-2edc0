import React, { useEffect, useState } from 'react';
import { KeyRound, LogOut, Users } from 'lucide-react';
import QRCode from 'qrcode';
import CCSeCTDDashboard from './CCSeCTDDashboard';
import UsersAdmin from './UsersAdmin';
import { api, UserContext, type User } from './api';

const input = 'mt-1 border rounded px-3 py-2 w-full';
const primary = 'w-full bg-blue-600 text-white rounded py-2 hover:bg-blue-700';

function Card({ title, children, onSubmit }: { title: string; children: React.ReactNode; onSubmit: (e: React.FormEvent) => void }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <form onSubmit={onSubmit} className="bg-white rounded-lg shadow p-8 w-full max-w-sm space-y-4">
        <h1 className="text-xl font-bold">{title}</h1>
        {children}
      </form>
    </div>
  );
}

/** Runs an API call from a form and shows its error. */
function useSubmit() {
  const [error, setError] = useState('');
  const run = (fn: () => Promise<unknown>) => async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try { await fn(); } catch (err) { setError((err as Error).message); }
  };
  return { error, run, setError };
}

const Err = ({ error }: { error: string }) => (error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null);

function Login({ onUser }: { onUser: (u: User) => void }) {
  const [f, setF] = useState({ email: '', password: '', code: '' });
  const [needCode, setNeedCode] = useState(false);
  const { error, run } = useSubmit();
  const submit = run(async () => {
    try {
      onUser((await api('POST', '/auth/login', f)).user);
    } catch (err) {
      if ((err as any).data?.mfaRequired && !needCode) { setNeedCode(true); return; }
      throw err;
    }
  });
  return (
    <Card title="CCS-eCTD sign in" onSubmit={submit}>
      <label className="block text-sm text-gray-700">Email
        <input type="email" autoComplete="username" required value={f.email} onChange={e => setF({ ...f, email: e.target.value })} className={input} />
      </label>
      <label className="block text-sm text-gray-700">Password
        <input type="password" autoComplete="current-password" required value={f.password} onChange={e => setF({ ...f, password: e.target.value })} className={input} />
      </label>
      {needCode && (
        <label className="block text-sm text-gray-700">6-digit code from your authenticator app
          <input inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" required autoFocus value={f.code} onChange={e => setF({ ...f, code: e.target.value.trim() })} className={input} />
        </label>
      )}
      <Err error={error} />
      <button type="submit" className={primary}>Sign in</button>
    </Card>
  );
}

/** Shown only on a new database with no users: creates the site and its first administrator. */
function FirstRunSetup({ enabled, onDone }: { enabled: boolean; onDone: () => void }) {
  const [f, setF] = useState({ token: '', site: '', full_name: '', email: '', password: '', again: '' });
  const { error, run } = useSubmit();
  const submit = run(async () => {
    if (f.password !== f.again) throw new Error('The passwords do not match');
    const { again, ...rest } = f;
    await api('POST', '/setup', rest);
    onDone();
  });
  if (!enabled) {
    return (
      <Card title="Set up CCS-eCTD" onSubmit={e => e.preventDefault()}>
        <p className="text-sm text-gray-700">This site has no users yet, and setup is switched off. The hosting account's owner sets a SETUP_TOKEN environment variable to switch it on.</p>
      </Card>
    );
  }
  const field = (k: keyof typeof f, label: string, type = 'text', auto?: string) => (
    <label className="block text-sm text-gray-700">{label}
      <input type={type} autoComplete={auto} required minLength={type === 'password' ? 12 : undefined} value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} className={input} />
    </label>
  );
  return (
    <Card title="Set up CCS-eCTD" onSubmit={submit}>
      <p className="text-sm text-gray-600">This creates your site and its first administrator. It works once; after that, the administrator adds everyone else from the Users screen.</p>
      {field('token', 'Setup code (SETUP_TOKEN in the hosting settings)', 'password', 'off')}
      {field('site', 'Site or company name')}
      {field('full_name', 'Your full name', 'text', 'name')}
      {field('email', 'Your email', 'email', 'username')}
      {field('password', 'Password (12+ characters)', 'password', 'new-password')}
      {field('again', 'Password again', 'password', 'new-password')}
      <Err error={error} />
      <button type="submit" className={primary}>Create administrator</button>
    </Card>
  );
}

function ChangePassword({ forced, onDone }: { forced: boolean; onDone: () => void }) {
  const [f, setF] = useState({ current: '', next: '', again: '' });
  const { error, run } = useSubmit();
  const submit = run(async () => {
    if (f.next !== f.again) throw new Error('The new passwords do not match');
    await api('POST', '/auth/password', { current: f.current, next: f.next });
    onDone();
  });
  return (
    <Card title="Change your password" onSubmit={submit}>
      {forced && <p className="text-sm text-gray-600">Your password is temporary or older than 90 days. Choose a new one to continue.</p>}
      {(['current', 'next', 'again'] as const).map(k => (
        <label key={k} className="block text-sm text-gray-700">{{ current: 'Current password', next: 'New password (12+ characters)', again: 'New password again' }[k]}
          <input type="password" autoComplete={k === 'current' ? 'current-password' : 'new-password'} required minLength={k === 'current' ? 1 : 12} value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} className={input} />
        </label>
      ))}
      <Err error={error} />
      <button type="submit" className={primary}>Change password</button>
      {!forced && <button type="button" onClick={onDone} className="w-full border rounded py-2 hover:bg-gray-100">Cancel</button>}
    </Card>
  );
}

function MfaSetup({ onDone }: { onDone: () => void }) {
  const [setup, setSetup] = useState<{ secret: string; uri: string; qr: string } | null>(null);
  const [code, setCode] = useState('');
  const { error, run, setError } = useSubmit();
  useEffect(() => {
    api('POST', '/auth/mfa/setup').then(async r => setSetup({ ...r, qr: await QRCode.toDataURL(r.uri) }), e => setError(e.message));
  }, []);
  const submit = run(async () => {
    await api('POST', '/auth/mfa/enable', { code });
    onDone();
  });
  return (
    <Card title="Set up two-factor sign-in" onSubmit={submit}>
      <p className="text-sm text-gray-600">Scan this with an authenticator app (Microsoft or Google Authenticator, 1Password…), then enter the 6-digit code it shows.</p>
      {setup && (
        <>
          <img src={setup.qr} alt="QR code for your authenticator app" className="mx-auto w-48 h-48" />
          <p className="text-xs text-gray-500 break-all">Or type this key: <span className="font-mono">{setup.secret}</span></p>
        </>
      )}
      <label className="block text-sm text-gray-700">Code
        <input inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" required value={code} onChange={e => setCode(e.target.value.trim())} className={input} />
      </label>
      <Err error={error} />
      <button type="submit" className={primary}>Turn on</button>
    </Card>
  );
}

/** Answers askReason() and shows errors raised with report(). */
function GlobalPrompts() {
  const [ask, setAsk] = useState<{ title: string; resolve: (r: string | null) => void } | null>(null);
  const [reason, setReason] = useState('');
  const [toast, setToast] = useState('');
  useEffect(() => {
    const onAsk = (e: Event) => { setReason(''); setAsk((e as CustomEvent).detail); };
    const onError = (e: Event) => setToast((e as CustomEvent).detail);
    window.addEventListener('ccs:ask-reason', onAsk);
    window.addEventListener('ccs:error', onError);
    return () => { window.removeEventListener('ccs:ask-reason', onAsk); window.removeEventListener('ccs:error', onError); };
  }, []);
  const close = (r: string | null) => { ask?.resolve(r); setAsk(null); };
  return (
    <>
      {toast && (
        <div role="alert" className="fixed bottom-4 left-4 z-50 bg-red-700 text-white rounded shadow-lg px-4 py-3 text-sm flex gap-3">
          {toast}<button onClick={() => setToast('')} aria-label="Dismiss">✕</button>
        </div>
      )}
      {ask && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" role="dialog" aria-modal="true" aria-label={ask.title}>
          <form onSubmit={e => { e.preventDefault(); close(reason.trim()); }} className="bg-white rounded-lg shadow-xl p-6 w-full max-w-md space-y-4">
            <h3 className="text-lg font-semibold">{ask.title}</h3>
            <p className="text-sm text-gray-600">This is saved data. The reason is kept in the audit trail.</p>
            <input required autoFocus value={reason} onChange={e => setReason(e.target.value)} aria-label="Reason" className={input} />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => close(null)} className="border px-4 py-2 rounded text-sm hover:bg-gray-100">Cancel</button>
              <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700">Save</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [view, setView] = useState<'app' | 'users' | 'password'>('app');
  const [setup, setSetup] = useState<{ needed: boolean; enabled: boolean } | null>(null);

  const refresh = () => api('GET', '/auth/me').then(r => setUser(r.user), () => setUser(null));
  useEffect(() => {
    refresh();
    api('GET', '/setup').then(setSetup, () => setSetup({ needed: false, enabled: false }));
    const out = () => setUser(null);
    window.addEventListener('ccs:signed-out', out);
    return () => window.removeEventListener('ccs:signed-out', out);
  }, []);

  if (user === undefined) return null;
  if (!user && setup?.needed) return <FirstRunSetup enabled={setup.enabled} onDone={() => setSetup({ needed: false, enabled: false })} />;
  if (!user) return <Login onUser={setUser} />;
  if (user.setup === 'password' || view === 'password') return <ChangePassword forced={user.setup === 'password'} onDone={() => { setView('app'); refresh(); }} />;
  if (user.setup === 'mfa') return <MfaSetup onDone={refresh} />;

  const bar = 'flex items-center gap-1 hover:text-white';
  return (
    <UserContext.Provider value={user}>
      <div className="bg-gray-900 text-gray-100 text-sm px-4 py-1.5 flex justify-end items-center gap-4">
        <span>{user.full_name} ({user.role})</span>
        {user.role === 'admin' && (
          <button onClick={() => setView(view === 'users' ? 'app' : 'users')} className={bar}><Users className="w-4 h-4" /> {view === 'users' ? 'Dashboard' : 'Users'}</button>
        )}
        <button onClick={() => setView('password')} className={bar}><KeyRound className="w-4 h-4" /> Password</button>
        <button onClick={() => api('POST', '/auth/logout').finally(() => setUser(null))} className={bar}><LogOut className="w-4 h-4" /> Sign out</button>
      </div>
      {view === 'users' ? <UsersAdmin /> : <CCSeCTDDashboard />}
      <GlobalPrompts />
    </UserContext.Provider>
  );
}
