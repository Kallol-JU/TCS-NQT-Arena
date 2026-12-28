import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { api, message, NAMES } from '../lib';
import QuestionPalette, { status } from '../components/QuestionPalette';
import SectionTimer from '../components/SectionTimer';
import Calculator from '../components/ScientificCalculator';
import CodingEditor from '../components/CodingEditor';

export default function ExamPage() {
  const { id } = useParams();
  const [a, setA] = useState(), [error, setError] = useState('');
  const load = useCallback(data => setA({ ...data, end: data.section && Date.now() + Date.parse(data.sectionStartedAt) + data.section.seconds * 1000 - Date.parse(data.serverNow) }), []);
  useEffect(() => { api.get(`/attempts/${id}`).then(r => load(r.data), e => setError(message(e))); }, [id, load]);
  useEffect(() => {
    const warn = e => { e.preventDefault(); e.returnValue = ''; };
    if (a?.status === 'active') addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [a?.status]);
  if (!localStorage.getItem('token')) return <Navigate to="/login" />;
  if (!a) return <p className="p-4">{error || 'Loading…'}</p>;
  if (a.status === 'completed') return <Navigate to={`/result/${id}`} replace />;
  return <Section key={a.currentSectionIndex} a={a} load={load} />;
}

function Section({ a, load }) {
  const coding = a.section.key === 'coding', list = a.questions, prefix = a.section.key + ':';
  const [i, setI] = useState(0), [answers, setAnswers] = useState(a.answers), [calc, setCalc] = useState(false);
  const [confirm, setConfirm] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const editor = useRef(), queue = useRef(Promise.resolve()), since = useRef(Date.now()), current = useRef(answers), advancing = useRef(false), flags = useRef({});
  const q = list[i];
  // Writes are serialised so quick clicks cannot conflict or arrive out of order.
  const record = useCallback((qid, patch = {}) => {
    const k = prefix + qid, next = { selected: null, marked: false, ...current.current[k], ...patch };
    const timeSpentSec = Math.round((Date.now() - since.current) / 1000); since.current = Date.now();
    current.current = { ...current.current, [k]: next }; setAnswers(current.current);
    queue.current = queue.current.then(() => api.put(`/attempts/${a._id}/answer`, { sectionIndex: a.currentSectionIndex, questionId: qid, selected: next.selected, marked: next.marked, timeSpentSec }))
      .then(() => setError(''), e => setError(`Not saved: ${message(e)}. Select the answer again.`));
  }, [a, prefix]);
  useEffect(() => { if (!coding) record(q.id); }, [i]);
  const go = n => { if (!coding) record(q.id); setI(n); };
  const next = patch => { record(q.id, patch); setI((i + 1) % list.length); };
  const advance = async () => {
    if (advancing.current) return;
    advancing.current = true; setBusy(true); setConfirm(false);
    try {
      if (coding) await editor.current?.flush(); else record(q.id);
      await queue.current;
      load((await api.post(`/attempts/${a._id}/advance-section`, { sectionIndex: a.currentSectionIndex })).data);
    } catch (e) { setError(message(e)); }
    advancing.current = false; setBusy(false);
  };
  const advanceRef = useRef(); advanceRef.current = advance;
  const onTick = useCallback(s => {
    // Coding drafts are submitted early so judging finishes inside the section.
    for (const at of [120, 40]) if (coding && s <= at && !flags.current[at]) { flags.current[at] = true; editor.current?.flush(); }
    if (s === 0) advanceRef.current();
  }, [coding]);
  return <div className="flex h-screen flex-col">
    <header className="flex flex-wrap items-center gap-2 border-b border-[#999] bg-white p-2">
      <b className="mr-2">{a.mockTitle}</b>
      {Object.entries(NAMES).map(([k, n], x) => <span key={k} className={`border px-2 text-xs ${k === a.section.key ? 'bg-[#2b6cb0] text-white' : 'bg-gray-200 text-gray-500'}`}>{x !== a.currentSectionIndex && '🔒 '}{n}</span>)}
      <span className="ml-auto" />
      {a.section.calculatorEnabled && <button className="btn" onClick={() => setCalc(!calc)}>Calculator</button>}
      <SectionTimer end={a.end} onTick={onTick} />
      <button className="btn primary" disabled={busy} onClick={() => setConfirm(true)}>{busy ? 'Submitting…' : 'Submit Section'}</button>
    </header>
    {error && <p className="bg-red-100 p-2 text-red-800">{error}</p>}
    {coding ? <CodingEditor ref={editor} attempt={a} /> : <div className="grid min-h-0 flex-1 grid-cols-[1fr_15rem]">
      <main className="flex flex-col overflow-auto bg-white p-4">
        <p className="font-bold">Question {i + 1} of {list.length}</p><p className="my-3 whitespace-pre-wrap">{q.question}</p>
        {q.options.map((o, n) => <label key={q.id + n} className="my-1 flex gap-2"><input type="radio" disabled={busy} checked={answers[prefix + q.id]?.selected === n} onChange={() => record(q.id, { selected: n })} />{o}</label>)}
        <div className="mt-auto flex flex-wrap gap-2 pt-4">
          <button className="btn" disabled={busy} onClick={() => next({ marked: true })}>Mark for Review & Next</button>
          <button className="btn" disabled={busy} onClick={() => record(q.id, { selected: null, marked: false })}>Clear Response</button>
          <button className="btn primary ml-auto" disabled={busy} onClick={() => next({ marked: false })}>Save & Next</button></div>
      </main>
      <QuestionPalette states={list.map(x => status(answers[prefix + x.id]))} current={i} onPick={go} />
    </div>}
    {calc && a.section.calculatorEnabled && <Calculator onClose={() => setCalc(false)} />}
    {confirm && <div className="fixed inset-0 z-30 grid place-items-center bg-black/40"><div className="box space-y-3">
      <p>Submit this section? You cannot return to it.</p>
      <button className="btn mr-2" onClick={() => setConfirm(false)}>Keep working</button><button className="btn primary" onClick={advance}>Submit Section</button></div></div>}
  </div>;
}
