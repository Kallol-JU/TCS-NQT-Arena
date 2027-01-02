import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useGet, mcq, role, roleClass, BANDS, TOTAL_MCQ, TOTAL_DURATION_MIN, NAMES } from '../lib';

const TABS = [
  { key: 'full_mock', label: 'Full Mock', desc: 'Complete TCS NQT mock tests in the updated exam pattern.' },
  { key: 'aptitude', label: 'Aptitude', desc: 'Chapter-wise Numerical Ability mock tests (2–3 mocks per chapter based on weightage).' },
  { key: 'verbal', label: 'Verbal', desc: 'Chapter-wise Verbal Ability mock tests (2–3 mocks per chapter based on weightage).' },
  { key: 'reasoning', label: 'Reasoning', desc: 'Chapter-wise Reasoning Ability mock tests (2–3 mocks per chapter based on weightage).' },
  { key: 'coding', label: 'Coding', desc: 'Chapter-wise Coding practice mocks (2–3 mocks per chapter based on weightage).' },
];

function AttemptsTable({ attempts, isSectional, sectionKey }) {
  if (!attempts?.length) return null;
  return (
    <div className="overflow-x-auto border-t border-slate-100">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50/80 text-xs font-medium text-slate-500">
          <tr>
            <th className="px-5 py-2.5">User</th>
            <th className="px-4 py-2.5">Attempt</th>
            <th className="px-4 py-2.5">Date</th>
            <th className="px-4 py-2.5">Score</th>
            {!isSectional && <th className="px-4 py-2.5">Role</th>}
            <th className="px-5 py-2.5 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {attempts.map((a, i) => {
            const r = !isSectional && a.scores ? role(a.scores) : null;
            const sectionalScore = a.scores && sectionKey ? a.scores[sectionKey] : null;
            return (
              <tr key={i} className="hover:bg-slate-50/60">
                <td className="px-5 py-2.5 font-medium text-slate-800">{a.username}</td>
                <td className="px-4 py-2.5 text-slate-600 tabular-nums">#{a.attemptNumber}</td>
                <td className="px-4 py-2.5 text-xs text-slate-500 tabular-nums">
                  {new Date(a.completedAt ?? a.startedAt).toLocaleString()}
                </td>
                <td className="px-4 py-2.5 text-slate-700 tabular-nums">
                  {a.scores ? (
                    isSectional ? (
                      `${NAMES[sectionKey] || sectionKey}: ${sectionalScore ?? 0}`
                    ) : (
                      `MCQ ${mcq(a.scores)}/${TOTAL_MCQ} · Code ${a.scores.coding}/2`
                    )
                  ) : (
                    <span className="text-amber-700">In progress</span>
                  )}
                </td>
                {!isSectional && (
                  <td className="px-4 py-2.5">
                    {r ? <span className={`badge ${roleClass(r)}`}>{r}</span> : <span className="text-xs text-slate-400">—</span>}
                  </td>
                )}
                <td className="px-5 py-2.5 text-right">
                  {a.mine && a.scores && (
                    <Link
                      className="text-xs font-medium text-blue-700 hover:text-blue-800 hover:underline"
                      to={`/result/${a.attemptId}`}
                    >
                      Review →
                    </Link>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function MockCard({ m }) {
  const active = m.attempts.find(a => a.mine && a.status === 'active');
  const durMin = m.sectionConfig ? Math.round(m.sectionConfig.seconds / 60) : TOTAL_DURATION_MIN;
  const itemCount = m.sectionConfig ? m.sectionConfig.count : null;

  return (
    <section className="box overflow-hidden p-0">
      <div className="flex flex-wrap items-center gap-3 px-5 py-4">
        <div className="mr-auto min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-slate-900">{m.title}</h3>
            {m.isSmokeTest && (
              <span className="badge bg-amber-50 text-amber-700 ring-amber-600/20">
                Smoke test
              </span>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            {m.isSectional ? (
              <span>{itemCount} items · {durMin} min</span>
            ) : (
              !m.isSmokeTest && <span>{TOTAL_MCQ} MCQ + 8 Recall + 1 Email + 2 Coding · {TOTAL_DURATION_MIN} min</span>
            )}
            <span className="tabular-nums">
              {m.max == null ? `Attempts: ${m.used} (Unlimited)` : `Attempts: ${m.used}/${m.max} (${m.remaining} left)`}
            </span>
          </div>
        </div>

        {active ? (
          <Link className="btn primary" to={`/exam/${active.attemptId}`}>
            Resume Test
          </Link>
        ) : m.max == null || m.remaining > 0 ? (
          <Link className="btn primary" to={`/instructions/${m.id}`}>
            Start Attempt {m.used + 1}
          </Link>
        ) : (
          <span className="badge bg-slate-100 text-slate-500 ring-slate-500/20">
            Max attempts used
          </span>
        )}
      </div>

      <AttemptsTable
        attempts={m.attempts}
        isSectional={m.isSectional}
        sectionKey={m.sectionConfig?.key}
      />
    </section>
  );
}

export default function Dashboard() {
  const { data, error } = useGet('/sections');
  const [tab, setTab] = useState('full_mock');

  if (!data) {
    return (
      <div className="box py-10 text-center text-sm text-slate-500">
        {error ? <span className="text-red-700">{error}</span> : 'Loading tests…'}
      </div>
    );
  }

  const activeTab = TABS.find(t => t.key === tab) || TABS[0];
  const fullMocks = data.full_mock || [];
  const realFullMocks = fullMocks.filter(m => !m.isSmokeTest);
  const fullCompleted = realFullMocks.filter(m => m.attempts.some(a => a.mine && a.scores)).length;

  const chapters = tab === 'full_mock' ? [] : (data[tab] || []);
  const chapterMockCount = chapters.reduce((n, ch) => n + ch.mocks.length, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {activeTab.key === 'full_mock' ? 'Full Mocks' : `${activeTab.label} Tests`}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {activeTab.key === 'full_mock' ? BANDS : activeTab.desc}
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-medium text-slate-600">
          <span className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 shadow-xs tabular-nums">
            {activeTab.key === 'full_mock'
              ? `${fullCompleted}/${realFullMocks.length} full mocks attempted`
              : `${chapters.length} chapters · ${chapterMockCount} tests`}
          </span>
        </div>
      </div>

      {/* 5-Section Switcher */}
      <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xs sm:grid-cols-5">
        {TABS.map(t => {
          const isActive = tab === t.key;
          const count = t.key === 'full_mock'
            ? (data.full_mock?.length ?? 0)
            : (data[t.key] || []).reduce((n, ch) => n + ch.mocks.length, 0);
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-all ${
                isActive
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                  isActive ? 'bg-blue-600 text-blue-50' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {tab === 'full_mock' ? (
        fullMocks.length === 0 ? (
          <div className="box py-12 text-center text-sm text-slate-500">
            No full mocks found yet. Drop a <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">mock-01.json</code> file into <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">server/src/data/mocks/</code>.
          </div>
        ) : (
          <div className="space-y-4">
            {fullMocks.map(m => <MockCard key={m.id} m={m} />)}
          </div>
        )
      ) : chapters.length === 0 ? (
        <div className="box space-y-2 py-12 text-center">
          <p className="text-sm font-semibold text-slate-800">
            {activeTab.label} chapters not added yet
          </p>
          <p className="mx-auto max-w-md text-xs text-slate-500">
            Drop chapter mock JSON files into{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5">server/src/data/sections/{tab}/</code>{' '}
            and they&apos;ll automatically appear grouped by chapter with 2–3 mock tests each and unlimited attempts.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {chapters.map(ch => (
            <div key={ch.name} className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-sm font-semibold text-slate-800">{ch.name}</h2>
                <span className="text-xs text-slate-500 tabular-nums">
                  {ch.mocks.length} {ch.mocks.length === 1 ? 'mock' : 'mocks'} · Unlimited attempts
                </span>
              </div>
              <div className="space-y-3">
                {ch.mocks.map(m => <MockCard key={m.id} m={m} />)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
