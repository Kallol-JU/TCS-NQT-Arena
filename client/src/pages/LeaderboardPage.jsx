import { useState } from 'react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useGet, role, roleClass, NAMES, BANDS, TOTAL_MCQ } from '../lib';

const better = (x, y) => y.scores.coding - x.scores.coding || y.mcq - x.mcq;
const avg = v => (v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) : '—');
const LINE_COLORS = ['#1d4ed8', '#0f766e'];

export default function Leaderboard() {
  const { data, error } = useGet('/stats/leaderboard');
  const [mode, setMode] = useState('first');

  if (!data) {
    return (
      <div className="box py-10 text-center text-sm text-slate-500">
        {error ? <span className="text-red-700">{error}</span> : 'Loading leaderboard…'}
      </div>
    );
  }

  const users = data.map(u => {
    const by = {};
    u.history.forEach(h => (by[h.mockId] ??= []).push(h));
    const picks = Object.values(by)
      .map(l => (mode === 'first' ? l.find(h => h.attemptNumber === 1) : [...l].sort(better)[0]))
      .filter(Boolean)
      .sort((a, b) => a.completedAt.localeCompare(b.completedAt));
    return { ...u, picks };
  });

  const ids = [...new Set(users.flatMap(u => u.picks.map(p => p.mockId)))].sort();
  const chart = ids.map(id => ({
    id,
    ...Object.fromEntries(users.map(u => [u.username, u.picks.find(p => p.mockId === id)?.mcq])),
  }));

  const rows = [
    ['Mocks completed', u => u.picks.length],
    [`Average MCQ / ${TOTAL_MCQ}`, u => avg(u.picks.map(p => p.mcq))],
    ['Coding pass rate', u => (u.picks.length ? `${Math.round((u.picks.reduce((n, p) => n + p.scores.coding, 0) / u.picks.length) * 50)}%` : '—')],
    [
      'Best mock',
      u => {
        const b = [...u.picks].sort(better)[0];
        return b ? `${b.mockId} (MCQ ${b.mcq}, Code ${b.scores.coding}/2)` : '—';
      },
    ],
    ...Object.entries(NAMES).map(([k, n]) => [
      `Avg ${n} time (min)`,
      u => avg(u.picks.map(p => p.sectionTime[k] / 60)),
    ]),
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Leaderboard</h1>
          <p className="mt-1 text-sm text-slate-500">Head-to-head comparison · smoke tests excluded</p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-xs">
          {[
            ['first', 'Attempt #1'],
            ['best', 'Best Attempt'],
          ].map(([k, n]) => (
            <button
              key={k}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                mode === k ? 'bg-blue-700 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
              onClick={() => setMode(k)}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {users.map((u, idx) => {
          const avgMcq = avg(u.picks.map(p => p.mcq));
          const passRate = u.picks.length
            ? `${Math.round((u.picks.reduce((n, p) => n + p.scores.coding, 0) / u.picks.length) * 50)}%`
            : '—';
          const lastRole = u.picks.length ? role(u.picks[u.picks.length - 1].scores) : null;
          return (
            <div key={u.username} className="box space-y-3 p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: LINE_COLORS[idx % LINE_COLORS.length] }}
                  />
                  <span className="text-base font-semibold text-slate-900">{u.username}</span>
                </div>
                {lastRole ? (
                  <span className={`badge ${roleClass(lastRole)}`}>{lastRole}</span>
                ) : (
                  <span className="text-xs text-slate-400">No real mocks yet</span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-slate-50 py-2.5">
                  <div className="text-xs text-slate-500">Mocks</div>
                  <div className="mt-0.5 text-lg font-semibold text-slate-900 tabular-nums">{u.picks.length}</div>
                </div>
                <div className="rounded-lg bg-slate-50 py-2.5">
                  <div className="text-xs text-slate-500">Avg MCQ</div>
                  <div className="mt-0.5 text-lg font-semibold text-slate-900 tabular-nums">{avgMcq}</div>
                </div>
                <div className="rounded-lg bg-slate-50 py-2.5">
                  <div className="text-xs text-slate-500">Code %</div>
                  <div className="mt-0.5 text-lg font-semibold text-slate-900 tabular-nums">{passRate}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="box overflow-hidden p-0">
        <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-semibold text-slate-900">
          Detailed Stats
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500">
              <tr>
                <th className="px-5 py-2.5">Metric</th>
                {users.map(u => (
                  <th key={u.username} className="px-5 py-2.5">{u.username}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(([n, f]) => (
                <tr key={n} className="hover:bg-slate-50/60">
                  <th className="px-5 py-2.5 font-medium text-slate-600">{n}</th>
                  {users.map(u => (
                    <td key={u.username} className="px-5 py-2.5 font-medium text-slate-900 tabular-nums">
                      {f(u)}
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="hover:bg-slate-50/60">
                <th className="px-5 py-2.5 font-medium text-slate-600">Role history</th>
                {users.map(u => (
                  <td key={u.username} className="px-5 py-2.5">
                    {u.picks.length ? (
                      <div className="flex flex-wrap gap-1.5">
                        {u.picks.map(p => {
                          const r = role(p.scores);
                          return (
                            <span key={p.mockId} className={`badge ${roleClass(r)}`}>
                              {p.mockId}: {r}
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="box space-y-3 p-5">
        <h2 className="text-sm font-semibold text-slate-900">MCQ Score Trend (out of {TOTAL_MCQ})</h2>
        {chart.length > 0 ? (
          <ResponsiveContainer height={260}>
            <LineChart data={chart} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="id" tick={{ fontSize: 12, fill: '#64748b' }} stroke="#cbd5e1" />
              <YAxis domain={[0, TOTAL_MCQ]} tick={{ fontSize: 12, fill: '#64748b' }} stroke="#cbd5e1" />
              <Tooltip
                contentStyle={{
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0',
                  boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              {users.map((u, i) => (
                <Line
                  key={u.username}
                  type="monotone"
                  dataKey={u.username}
                  stroke={LINE_COLORS[i % LINE_COLORS.length]}
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                  activeDot={{ r: 6 }}
                  connectNulls
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="py-10 text-center text-xs text-slate-400">
            Complete a full mock to plot your head-to-head trend.
          </div>
        )}
        <p className="text-xs text-slate-500">{BANDS}</p>
      </div>
    </div>
  );
}
