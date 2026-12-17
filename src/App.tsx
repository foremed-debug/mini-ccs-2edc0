import React, { useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import CCSeCTDDashboard from './CCSeCTDDashboard';
import { api, UserContext, type User } from './api';

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api('GET', '/auth/me').then(r => setUser(r.user), () => setUser(null));
    const out = () => setUser(null);
    window.addEventListener('ccs:signed-out', out);
    return () => window.removeEventListener('ccs:signed-out', out);
  }, []);

  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      setUser((await api('POST', '/auth/login', { email, password })).user);
      setPassword('');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (user === undefined) return null;
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <form onSubmit={login} className="bg-white rounded-lg shadow p-8 w-full max-w-sm space-y-4">
          <h1 className="text-xl font-bold">CCS-eCTD sign in</h1>
          <label className="block text-sm text-gray-700">Email
            <input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} className="mt-1 border rounded px-3 py-2 w-full" />
          </label>
          <label className="block text-sm text-gray-700">Password
            <input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} className="mt-1 border rounded px-3 py-2 w-full" />
          </label>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <button type="submit" className="w-full bg-blue-600 text-white rounded py-2 hover:bg-blue-700">Sign in</button>
        </form>
      </div>
    );
  }

  return (
    <UserContext.Provider value={user}>
      <div className="bg-gray-900 text-gray-100 text-sm px-4 py-1.5 flex justify-end items-center gap-3">
        <span>{user.full_name} ({user.role})</span>
        <button onClick={() => api('POST', '/auth/logout').finally(() => setUser(null))} className="flex items-center gap-1 hover:text-white">
          <LogOut className="w-4 h-4" /> Sign out
        </button>
      </div>
      <CCSeCTDDashboard />
    </UserContext.Provider>
  );
}
