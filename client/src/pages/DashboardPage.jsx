import { Link } from 'react-router-dom';
import { useGet, mcq, role } from '../lib';
export default function Dashboard() {
  const { data, error } = useGet('/mocks');
  if (!data) return <p>{error ?? 'Loading…'}</p>;
  return data.map(m => {
    const active = m.attempts.find(a => a.mine && a.status === 'active');
    return <section key={m.id} className="box space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-bold">{m.title}</h2>
        {m.isSmokeTest && <span className="border border-amber-600 bg-amber-100 px-2 text-sm">Smoke test, not a real mock</span>}
        <span className="mr-auto text-sm">Attempt {m.used}/{m.max}, {m.remaining} left</span>
        {active ? <Link className="btn primary" to={`/exam/${active.attemptId}`}>Resume</Link>
          : m.remaining > 0 && <Link className="btn primary" to={`/instructions/${m.id}`}>Start attempt {m.used + 1}</Link>}
      </div>
      {m.attempts.length > 0 && <table className="w-full text-sm"><tbody>{m.attempts.map((a, i) => <tr key={i}>
        <td>{a.username}</td><td>Attempt {a.attemptNumber}</td><td>{new Date(a.completedAt ?? a.startedAt).toLocaleString()}</td>
        <td>{a.scores ? `MCQ ${mcq(a.scores)}/80, coding ${a.scores.coding}/2, ${role(a.scores)}` : 'In progress'}</td>
        <td>{a.mine && a.scores && <Link className="underline" to={`/result/${a.attemptId}`}>Review</Link>}</td></tr>)}</tbody></table>}
    </section>;
  });
}
