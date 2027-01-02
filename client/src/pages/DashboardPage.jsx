import { Link } from 'react-router-dom';
import { useGet, mcq, role, roleClass, BANDS, TOTAL_MCQ, TOTAL_DURATION_MIN } from '../lib';

export default function Dashboard() {
  const { data, error } = useGet('/mocks');

  if (!data) {
    return (
      <div className="box py-10 text-center text-sm text-slate-500">
        {error ? <span className="text-red-700">{error}</span> : 'Loading mocks…'}
      </div>
    );
  }

  const realMocks = data.filter(m => !m.isSmokeTest);
  const completedCount = realMocks.filter(m => m.attempts.some(a => a.mine && a.scores)).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Full Mocks</h1>
          <p className="mt-1 text-sm text-slate-500">{BANDS}</p>
        </div>
        <div className="flex items-center gap-3 text-xs font-medium text-slate-600">
          <span className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 shadow-xs tabular-nums">
            {completedCount}/{realMocks.length} mocks attempted
          </span>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="box py-12 text-center text-sm text-slate-500">
          No mocks found in server yet. Drop a <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">mock-01.json</code> file into <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">server/src/data/mocks/</code>.
        </div>
      ) : (
        <div className="space-y-4">
          {data.map(m => {
            const active = m.attempts.find(a => a.mine && a.status === 'active');
            return (
              <section key={m.id} className="box overflow-hidden p-0">
                <div className="flex flex-wrap items-center gap-3 px-5 py-4">
                  <div className="mr-auto min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-slate-900">{m.title}</h2>
                      {m.isSmokeTest && (
                        <span className="badge bg-amber-50 text-amber-700 ring-amber-600/20">
                          Smoke test
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      {!m.isSmokeTest && (
                        <span>{TOTAL_MCQ} MCQ + 8 Recall + 1 Email + 2 Coding · {TOTAL_DURATION_MIN} min</span>
                      )}
                      <span className="tabular-nums">
                        {m.max == null ? `Attempts: ${m.used} (Unlimited)` : `Attempts: ${m.used}/${m.max} (${m.remaining} left)`}
                      </span>
                    </div>
                  </div>

                  {active ? (
                    <Link className="btn primary" to={`/exam/${active.attemptId}`}>
                      Resume Exam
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

                {m.attempts.length > 0 && (
                  <div className="overflow-x-auto border-t border-slate-100">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50/80 text-xs font-medium text-slate-500">
                        <tr>
                          <th className="px-5 py-2.5">User</th>
                          <th className="px-4 py-2.5">Attempt</th>
                          <th className="px-4 py-2.5">Date</th>
                          <th className="px-4 py-2.5">Score</th>
                          <th className="px-4 py-2.5">Role</th>
                          <th className="px-5 py-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {m.attempts.map((a, i) => {
                          const r = a.scores ? role(a.scores) : null;
                          return (
                            <tr key={i} className="hover:bg-slate-50/60">
                              <td className="px-5 py-2.5 font-medium text-slate-800">{a.username}</td>
                              <td className="px-4 py-2.5 text-slate-600 tabular-nums">#{a.attemptNumber}</td>
                              <td className="px-4 py-2.5 text-xs text-slate-500 tabular-nums">
                                {new Date(a.completedAt ?? a.startedAt).toLocaleString()}
                              </td>
                              <td className="px-4 py-2.5 text-slate-700 tabular-nums">
                                {a.scores
                                  ? `MCQ ${mcq(a.scores)}/${TOTAL_MCQ} · Code ${a.scores.coding}/2`
                                  : <span className="text-amber-700">In progress</span>}
                              </td>
                              <td className="px-4 py-2.5">
                                {r ? (
                                  <span className={`badge ${roleClass(r)}`}>{r}</span>
                                ) : (
                                  <span className="text-xs text-slate-400">—</span>
                                )}
                              </td>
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
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
