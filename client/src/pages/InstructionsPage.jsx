import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, message, BANDS } from '../lib';
const ROWS = [['Numerical', '20 questions', '25 min', 'Calculator'], ['Verbal', '25 questions', '25 min', ''], ['Reasoning', '20 questions', '25 min', ''], ['Advanced Q&R', '15 questions', '25 min', 'Calculator'], ['Coding', '2 problems', '90 min', '']];
export default function Instructions() {
  const { mockId } = useParams(), go = useNavigate();
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const start = async () => {
    setBusy(true);
    try { const { data } = await api.post('/attempts/start', { mockId }); go(`/exam/${data._id}`, { replace: true }); }
    catch (e) { setError(message(e)); setBusy(false); }
  };
  return <div className="box space-y-3">
    <h1 className="text-xl font-bold">Instructions</h1>
    <table><tbody>{ROWS.map(r => <tr key={r[0]}>{r.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody></table>
    <p>No negative marking. Sections run in order, and you cannot go back. Timers keep running if you close the page. This uses one of your 3 attempts.</p>
    <p className="text-sm">{BANDS}</p>
    <button className="btn primary" disabled={busy} onClick={start}>Start exam</button><p className="text-red-700">{error}</p>
  </div>;
}
