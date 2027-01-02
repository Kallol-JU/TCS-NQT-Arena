import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, message, useGet, BANDS, NAMES, TOTAL_DURATION_MIN, TOTAL_MCQ } from '../lib';

const ROWS = [
  ['Part A', 'Numerical Ability', '20 MCQs', '25 min', true],
  ['Part A', 'Verbal Ability (New Format)', '20 SC + 8 Recall + 1 Email', '34 min', false],
  ['Part A', 'Reasoning Ability', '20 MCQs', '25 min', false],
  ['Part B', 'Advanced Quantitative & Reasoning', '15 MCQs', '25 min', true],
  ['Part B', 'Advanced Coding', '2 problems', '90 min', false],
];

const VERBAL_ROWS = [
  ['Sentence Completion', '20', '25 sec / question (8m 20s)'],
  ['Instruction', '1', '25 sec'],
  ['Passage Recall (2 passages)', '4 + 4', '120 sec / item (30s read, text hidden, 90s write)'],
  ['Instruction', '1', '15 sec'],
  ['Email Writing', '1', '540 sec (9 min)'],
];

function findMock(data, mockId) {
  if (!data) return null;
  for (const m of data.full_mock || []) {
    if (m.id === mockId) return m;
  }
  for (const key of ['aptitude', 'verbal', 'reasoning', 'advanced_qr', 'coding']) {
    for (const ch of data[key] || []) {
      for (const m of ch.mocks || []) {
        if (m.id === mockId) return m;
      }
    }
  }
  return null;
}

export default function Instructions() {
  const { mockId } = useParams();
  const go = useNavigate();
  const { data } = useGet('/sections');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const mock = findMock(data, mockId);
  const isSectional = Boolean(mock?.isSectional);
  const secCfg = mock?.sectionConfig;

  const start = async () => {
    setBusy(true);
    setError('');
    try {
      const { data: attempt } = await api.post('/attempts/start', { mockId });
      go(`/exam/${attempt._id}`, { replace: true });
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
        {isSectional ? (
          <>
            <div>
              <p className="text-xs font-medium text-blue-700">{mock.chapter}</p>
              <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-slate-900">{mock.title}</h1>
              <p className="mt-1 text-sm text-slate-500">
                Sectional practice · {NAMES[secCfg.key] || secCfg.key} · {secCfg.count}{' '}
                {secCfg.count === 1 ? 'item' : 'items'} · {Math.round(secCfg.seconds / 60)} min
              </p>
            </div>

            <div className="overflow-hidden rounded-lg border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Section</th>
                    <th className="px-4 py-2.5">Items</th>
                    <th className="px-4 py-2.5">Duration</th>
                    <th className="px-4 py-2.5">Timing Mode</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="px-4 py-3 font-medium text-slate-800">{NAMES[secCfg.key] || secCfg.key}</td>
                    <td className="px-4 py-3 text-slate-600 tabular-nums">{secCfg.count}</td>
                    <td className="px-4 py-3 text-slate-600 tabular-nums">{Math.round(secCfg.seconds / 60)} min</td>
                    <td className="px-4 py-3 text-slate-600">
                      {secCfg.perItemTimed ? 'Per-item timer (no backtracking)' : 'Free navigation within timer'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {(() => {
              const chLow = (mock.chapter || '').toLowerCase();
              const idLow = (mock.id || '').toLowerCase();
              const isRecall = secCfg.key === 'verbal' && (chLow.includes('recall') || idLow.includes('recall'));
              const isEmail = secCfg.key === 'verbal' && (chLow.includes('email') || idLow.includes('email'));
              const isCoding = secCfg.key === 'coding';
              const hasPracticeDrawer = !isRecall && !isEmail && !isCoding;
              return (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600">Rules before you start</h2>
                  <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
                    <li>• <strong>No negative marking</strong> — attempt every item before time runs out.</li>
                    {secCfg.perItemTimed ? (
                      <li>• <strong>Per-item timer</strong> — each item auto-advances when its countdown hits 00:00 (no backtracking).</li>
                    ) : (
                      <li>• <strong>Free navigation</strong> — move between questions and mark items for review freely.</li>
                    )}
                    {isRecall && (
                      <li>• <strong>Passage Recall</strong> — 30 seconds to read, then the passage hides for the 90-second writing phase.</li>
                    )}
                    {isEmail && (
                      <li>• <strong>Email Writing</strong> — aim for 100–150 words and include all required phrases naturally.</li>
                    )}
                    {isCoding && (
                      <li>• <strong>Coding output</strong> — print only the exact expected output (no extra prompts).</li>
                    )}
                    {hasPracticeDrawer && (
                      <li>• <strong>Solutions &amp; Tricks</strong> — open the expandable Hinglish solution &amp; shortcut panel below any question while practicing.</li>
                    )}
                    <li>• <strong>Server-side timer</strong> — the clock continues even if you refresh the tab.</li>
                    <li>• <strong>Unlimited attempts</strong> — retake this test as many times as you like.</li>
                  </ul>
                </div>
              );
            })()}
          </>
        ) : (
          <>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-slate-900">Exam Instructions</h1>
              <p className="mt-1 text-sm text-slate-500">
                Updated TCS NQT pattern · {TOTAL_MCQ} MCQs + 8 Passage Recall + 1 Email + 2 Coding · {TOTAL_DURATION_MIN} minutes total
              </p>
            </div>

            <div className="overflow-hidden rounded-lg border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Part</th>
                    <th className="px-4 py-2.5">Section</th>
                    <th className="px-4 py-2.5">Items</th>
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

            <div className="overflow-hidden rounded-lg border border-blue-200 bg-blue-50/40">
              <div className="border-b border-blue-100 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-blue-800">
                New Verbal Ability Breakdown (34 min)
              </div>
              <table className="w-full text-left text-xs">
                <thead className="bg-blue-50/60 font-medium text-blue-700">
                  <tr>
                    <th className="px-4 py-2">Sub-section</th>
                    <th className="px-4 py-2">No. of Items</th>
                    <th className="px-4 py-2">Duration per Item</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-blue-100/80 text-slate-700">
                  {VERBAL_ROWS.map(([sub, items, dur]) => (
                    <tr key={sub + dur}>
                      <td className="px-4 py-2 font-medium text-slate-800">{sub}</td>
                      <td className="px-4 py-2 tabular-nums">{items}</td>
                      <td className="px-4 py-2">{dur}</td>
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
                <li>• <strong>Per-question timers in Verbal Ability</strong> — each item auto-advances at 00:00 with no backtracking.</li>
                <li>• <strong>Passage Recall</strong> — you have 30 seconds to read the passage, then it disappears for the 90-second writing phase.</li>
                <li>• <strong>Server-side timer</strong> — the clock continues even if you close or refresh the tab.</li>
                <li>• <strong>Coding output</strong> — print only the exact expected output (no extra prompts).</li>
                <li>• <strong>Unlimited attempts</strong> — every run is saved as a new numbered attempt.</li>
              </ul>
            </div>

            <p className="text-xs text-slate-500">{BANDS}</p>
          </>
        )}

        {error && (
          <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Link to="/" className="btn">Cancel</Link>
          <button className="btn primary px-5" disabled={busy} onClick={start}>
            {busy ? 'Starting…' : isSectional ? 'Start Test' : 'Start Exam'}
          </button>
        </div>
      </div>
    </div>
  );
}
