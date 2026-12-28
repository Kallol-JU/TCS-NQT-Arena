import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, message, BANDS } from '../lib';

const ROWS = [
  ['Part A', 'Numerical Ability', '20 MCQs', '25 min', true],
  ['Part A', 'Verbal Ability', '25 MCQs', '25 min', false],
  ['Part A', 'Reasoning Ability', '20 MCQs', '25 min', false],
  ['Part B', 'Advanced Quantitative & Reasoning', '15 MCQs', '25 min', true],
  ['Part B', 'Advanced Coding', '2 problems', '90 min', false],
];

export default function Instructions() {
  const { mockId } = useParams();
  const go = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const start = async () => {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/attempts/start', { mockId });
      go(`/exam/${data._id}`, { replace: true });
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link to="/" className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800">
        ← Back to mocks
      </Link>

      <div className="box space-y-5 p-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Exam Instructions</h1>
          <p className="mt-1 text-sm text-slate-500">
            Exact TCS NQT pattern · 80 MCQs + 2 Coding · 190 minutes total
          </p>
        </div>

        <div className="overflow-hidden rounded-lg border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Part</th>
                <th className="px-4 py-2.5">Section</th>
                <th className="px-4 py-2.5">Questions</th>
                <th className="px-4 py-2.5">Time</th>
                <th className="px-4 py-2.5">Calculator</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ROWS.map(([part, name, count, time, calc]) => (
                <tr key={name} className="hover:bg-slate-50/60">
                  <td className="px-4 py-2.5 text-xs font-medium text-slate-500">{part}</td>
                  <td className="px-4 py-2.5 font-medium text-slate-800">{name}</td>
                  <td className="px-4 py-2.5 text-slate-600 tabular-nums">{count}</td>
                  <td className="px-4 py-2.5 text-slate-600 tabular-nums">{time}</td>
                  <td className="px-4 py-2.5">
                    {calc ? (
                      <span className="badge bg-blue-50 text-blue-700 ring-blue-600/20">Enabled</span>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600">Rules before you start</h2>
          <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
            <li>• <strong>No negative marking</strong> — attempt every question before time runs out.</li>
            <li>• <strong>Strict section locking</strong> — sections run in order and you cannot return once locked.</li>
            <li>• <strong>Server-side timer</strong> — the clock continues even if you close or refresh the tab.</li>
            <li>• <strong>Coding output</strong> — print only the exact expected output (no extra prompts).</li>
            <li>• Starting uses <strong>1 of your 3 attempts</strong> for this mock.</li>
          </ul>
        </div>

        <p className="text-xs text-slate-500">{BANDS}</p>

        {error && (
          <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Link to="/" className="btn">Cancel</Link>
          <button className="btn primary px-5" disabled={busy} onClick={start}>
            {busy ? 'Starting…' : 'Start Exam'}
          </button>
        </div>
      </div>
    </div>
  );
}
