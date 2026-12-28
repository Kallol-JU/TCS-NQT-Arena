import { useState } from 'react';
import { api, message } from '../lib';
export default function Login() {
  const [error, setError] = useState('');
  const submit = async e => {
    e.preventDefault();
    try {
      const { data } = await api.post('/auth/login', Object.fromEntries(new FormData(e.target)));
      localStorage.setItem('token', data.token); location.assign('/');
    } catch (x) { setError(message(x)); }
  };
  return <form onSubmit={submit} className="box mx-auto mt-24 flex max-w-xs flex-col gap-3">
    <h1 className="text-xl font-bold">NQT Arena sign in</h1>
    <input className="field" name="username" placeholder="Username" required />
    <input className="field" name="password" type="password" placeholder="Password" required />
    <button className="btn primary">Sign in</button><p className="text-red-700">{error}</p>
  </form>;
}
