import { useState } from 'react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useGet, role, NAMES, BANDS } from '../lib';
const better = (x, y) => y.scores.coding - x.scores.coding || y.mcq - x.mcq;
const avg = v => v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) : '-';
export default function Leaderboard() {
  const { data, error } = useGet('/stats/leaderboard'), [mode, setMode] = useState('first');
  if (!data) return <p>{error ?? 'Loading…'}</p>;
  const users = data.map(u => {
    const by = {}; u.history.forEach(h => (by[h.mockId] ??= []).push(h));
    const picks = Object.values(by).map(l => mode === 'first' ? l.find(h => h.attemptNumber === 1) : [...l].sort(better)[0]).filter(Boolean)
      .sort((a, b) => a.completedAt.localeCompare(b.completedAt));
    return { ...u, picks };
  });
  const ids = [...new Set(users.flatMap(u => u.picks.map(p => p.mockId)))].sort();
  const chart = ids.map(id => ({ id, ...Object.fromEntries(users.map(u => [u.username, u.picks.find(p => p.mockId === id)?.mcq])) }));
  const rows = [['Mocks', u => u.picks.length], ['Average MCQ / 80', u => avg(u.picks.map(p => p.mcq))],
    ['Coding pass rate', u => u.picks.length ? `${Math.round(u.picks.reduce((n, p) => n + p.scores.coding, 0) / u.picks.length * 50)}%` : '-'],
    ['Best mock', u => { const b = [...u.picks].sort(better)[0]; return b ? `${b.mockId} (MCQ ${b.mcq}, coding ${b.scores.coding})` : '-'; }],
    ['Role history', u => u.picks.map(p => `${p.mockId}: ${role(p.scores)}`).join(', ') || '-'],
    ...Object.entries(NAMES).map(([k, n]) => [`Average ${n} time (min)`, u => avg(u.picks.map(p => p.sectionTime[k] / 60))])];
  return <div className="box space-y-4">
    <div className="flex gap-1">{[['first', 'Attempt #1'], ['best', 'Best Attempt']].map(([k, n]) => <button key={k} className={`btn ${mode === k ? 'primary' : ''}`} onClick={() => setMode(k)}>{n}</button>)}</div>
    <table className="w-full"><thead><tr><th />{users.map(u => <th key={u.username}>{u.username}</th>)}</tr></thead>
      <tbody>{rows.map(([n, f]) => <tr key={n}><th>{n}</th>{users.map(u => <td key={u.username}>{f(u)}</td>)}</tr>)}</tbody></table>
    <h2 className="font-bold">MCQ score by mock</h2>
    <ResponsiveContainer height={260}><LineChart data={chart}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="id" /><YAxis domain={[0, 80]} /><Tooltip /><Legend />
      {users.map((u, i) => <Line key={u.username} dataKey={u.username} stroke={['#2b6cb0', '#c05621'][i % 2]} connectNulls />)}</LineChart></ResponsiveContainer>
    <p className="text-sm">{BANDS} Smoke tests are excluded.</p>
  </div>;
}
