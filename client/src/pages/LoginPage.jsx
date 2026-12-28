import { useState } from 'react';
import { api, message } from '../lib';

export default function Login() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async e => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { data } = await api.post('/auth/login', Object.fromEntries(new FormData(e.target)));
      localStorage.setItem('token', data.token);
      location.assign('/');
    } catch (x) {
      setError(message(x));
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f6f8fb] px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-xl bg-blue-700 text-sm font-bold tracking-tight text-white shadow-sm">
            NQ
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">NQT Arena</h1>
          <p className="mt-1 text-sm text-slate-500">Full-length 190-minute TCS NQT mocks</p>
        </div>

        <form onSubmit={submit} className="box space-y-4 p-6">
          <div className="space-y-1.5">
            <label htmlFor="username" className="block text-xs font-medium text-slate-700">
              Username
            </label>
            <input
              id="username"
              className="field w-full"
              name="username"
              autoComplete="username"
              placeholder="Enter username"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="password" className="block text-xs font-medium text-slate-700">
              Password
            </label>
            <input
              id="password"
              className="field w-full"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter password"
              required
            />
          </div>

          {error && (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          <button className="btn primary w-full py-2.5" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-slate-400">
          Private practice portal · No negative marking · Prime target
        </p>
      </div>
    </div>
  );
}
