import { useParams, Link } from 'react-router-dom';
import { useGet, role, NAMES, BANDS } from '../lib';
const Code = ({ h, t }) => t ? <div><i>{h}</i><pre className="overflow-auto border p-2">{typeof t === 'string' ? t : JSON.stringify(t, null, 2)}</pre></div> : null;
export default function Result() {
  const { data: a, error } = useGet(`/attempts/${useParams().id}`);
  if (!a) return <p>{error ?? 'Loading…'}</p>;
  if (a.status !== 'completed') return <Link to={`/exam/${a._id}`}>Exam still in progress. Resume it.</Link>;
  const coding = (q) => <div key={q.id} className="mt-3"><b>{q.title}</b><p>{q.statement}</p>
    <p>{a.verdicts[q.id] ? `${a.verdicts[q.id].passed}/${a.verdicts[q.id].total} private cases passed` : 'Not submitted'}</p>
    <Code h="Your latest code" t={a.code[q.id]?.source} /><Code h="Reference solution" t={q.referenceSolution} /></div>;
  const question = (k, q, i) => {
    const s = a.answers[`${k}:${q.id}`];
    return <div key={q.id} className="mt-3 border-t pt-2"><p>{i + 1}. {q.question}</p>
      <ul>{q.options.map((o, x) => <li key={x} className={x === q.correctIndex ? 'font-bold text-green-700' : x === s?.selected ? 'text-red-700' : ''}>{o}{x === s?.selected && ' (your answer)'}{x === q.correctIndex && ' (correct)'}</li>)}</ul>
      <p className="text-sm">{q.solution} Time spent: {s?.timeSpentSec ?? 0} s.</p></div>;
  };
  return <>
    <div className="box space-y-2"><h1 className="text-xl font-bold">{a.mockTitle}, attempt {a.attemptNumber}</h1>
      <p><span className="bg-[#2b6cb0] px-3 py-1 font-bold text-white">{role(a.scores)}</span></p>
      <table><tbody>{Object.entries(NAMES).map(([k, n]) => <tr key={k}><td>{n}</td><td>{a.scores[k]}/{a.mock.sections[k].length}</td><td>{Math.round(a.sectionTime[k] / 60)} min</td></tr>)}</tbody></table>
      <p className="text-sm">{BANDS}</p></div>
    {Object.entries(NAMES).map(([k, n]) => <details key={k} className="box"><summary className="font-bold">{n} solutions</summary>
      {a.mock.sections[k].map((q, i) => k === 'coding' ? coding(q) : question(k, q, i))}</details>)}
  </>;
}
