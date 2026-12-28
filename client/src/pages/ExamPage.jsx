import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { api, message, NAMES } from '../lib';
import QuestionPalette, { status } from '../components/QuestionPalette';
import SectionTimer from '../components/SectionTimer';
import Calculator from '../components/ScientificCalculator';
import CodingEditor from '../components/CodingEditor';

export default function ExamPage() {
  const { id } = useParams();
  const [a, setA] = useState();
  const [error, setError] = useState('');

  const load = useCallback(
    data =>
      setA({
        ...data,
        end:
          data.section &&
          Date.now() +
            Date.parse(data.sectionStartedAt) +
            data.section.seconds * 1000 -
            Date.parse(data.serverNow),
      }),
    [],
  );

  useEffect(() => {
    api.get(`/attempts/${id}`).then(r => load(r.data), e => setError(message(e)));
  }, [id, load]);

  useEffect(() => {
    const warn = e => {
      e.preventDefault();
      e.returnValue = '';
    };
    if (a?.status === 'active') addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [a?.status]);

  if (!localStorage.getItem('token')) return <Navigate to="/login" />;
  if (!a) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#f6f8fb] text-sm text-slate-500">
        {error ? <span className="text-red-700">{error}</span> : 'Loading exam…'}
      </div>
    );
  }
  if (a.status === 'completed') return <Navigate to={`/result/${id}`} replace />;
  return <Section key={a.currentSectionIndex} a={a} load={load} />;
}

function Section({ a, load }) {
  const coding = a.section.key === 'coding';
  const list = a.questions;
  const prefix = a.section.key + ':';

  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState(a.answers);
  const [calc, setCalc] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const editor = useRef();
  const queue = useRef(Promise.resolve());
  const since = useRef(Date.now());
  const current = useRef(answers);
  const advancing = useRef(false);
  const flags = useRef({});
  const q = list[i];

  const record = useCallback(
    (qid, patch = {}) => {
      const k = prefix + qid;
      const next = { selected: null, marked: false, ...current.current[k], ...patch };
      const timeSpentSec = Math.round((Date.now() - since.current) / 1000);
      since.current = Date.now();
      current.current = { ...current.current, [k]: next };
      setAnswers(current.current);
      queue.current = queue.current
        .then(() =>
          api.put(`/attempts/${a._id}/answer`, {
            sectionIndex: a.currentSectionIndex,
            questionId: qid,
            selected: next.selected,
            marked: next.marked,
            timeSpentSec,
          }),
        )
        .then(
          () => setError(''),
          e => setError(`Not saved: ${message(e)}. Select the answer again.`),
        );
    },
    [a, prefix],
  );

  useEffect(() => {
    if (!coding) record(q.id);
  }, [i]);

  const go = n => {
    if (!coding) record(q.id);
    setI(n);
  };

  const next = patch => {
    record(q.id, patch);
    setI((i + 1) % list.length);
  };

  const advance = async () => {
    if (advancing.current) return;
    advancing.current = true;
    setBusy(true);
    setConfirm(false);
    try {
      if (coding) await editor.current?.flush();
      else record(q.id);
      await queue.current;
      load((await api.post(`/attempts/${a._id}/advance-section`, { sectionIndex: a.currentSectionIndex })).data);
    } catch (e) {
      setError(message(e));
    }
    advancing.current = false;
    setBusy(false);
  };

  const advanceRef = useRef();
  advanceRef.current = advance;

  const onTick = useCallback(
    s => {
      for (const at of [120, 40]) {
        if (coding && s <= at && !flags.current[at]) {
          flags.current[at] = true;
          editor.current?.flush();
        }
      }
      if (s === 0) advanceRef.current();
    },
    [coding],
  );

  return (
    <div className="flex h-screen flex-col bg-[#f6f8fb]">
      <header className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-4 py-2.5 shadow-xs">
        <div className="mr-2 flex items-center gap-2">
          <span className="grid h-6 w-6 place-items-center rounded bg-blue-700 text-[10px] font-bold text-white">
            NQ
          </span>
          <b className="text-sm font-semibold text-slate-900">{a.mockTitle}</b>
        </div>

        <div className="hidden flex-wrap items-center gap-1 lg:flex">
          {Object.entries(NAMES).map(([k, n], x) => {
            const active = k === a.section.key;
            const past = x < a.currentSectionIndex;
            return (
              <span
                key={k}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                  active
                    ? 'bg-blue-700 text-white'
                    : past
                      ? 'bg-slate-100 text-slate-400 line-through'
                      : 'bg-slate-100 text-slate-500'
                }`}
              >
                {n}
              </span>
            );
          })}
        </div>

        <div className="ml-auto flex items-center gap-2">
          {a.section.calculatorEnabled && (
            <button
              className={`btn btn-sm ${calc ? 'border-blue-300 bg-blue-50 text-blue-700' : ''}`}
              onClick={() => setCalc(!calc)}
            >
              Calculator
            </button>
          )}
          <SectionTimer end={a.end} onTick={onTick} />
          <button className="btn btn-sm primary" disabled={busy} onClick={() => setConfirm(true)}>
            {busy ? 'Submitting…' : 'Submit Section'}
          </button>
        </div>
      </header>

      {error && (
        <div className="border-b border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {coding ? (
        <CodingEditor ref={editor} attempt={a} />
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-[1fr_16.5rem]">
          <main className="flex flex-col overflow-auto bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-3">
              <span className="text-sm font-semibold text-slate-900 tabular-nums">
                Question {i + 1} <span className="font-normal text-slate-400">of {list.length}</span>
              </span>
              <span className="badge bg-slate-100 text-slate-600 ring-slate-500/20">
                No negative marking
              </span>
            </div>

            <div className="flex-1 px-6 py-5">
              <p className="max-w-3xl whitespace-pre-wrap text-[15px] leading-relaxed text-slate-900">
                {q.question}
              </p>

              <div className="mt-5 max-w-3xl space-y-2.5">
                {q.options.map((o, n) => {
                  const selected = answers[prefix + q.id]?.selected === n;
                  return (
                    <label
                      key={q.id + n}
                      className={`flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 text-sm transition-colors ${
                        selected
                          ? 'border-blue-600 bg-blue-50/70 text-slate-900 ring-1 ring-blue-600/20'
                          : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="radio"
                        className="mt-0.5 h-4 w-4 accent-blue-700"
                        disabled={busy}
                        checked={selected}
                        onChange={() => record(q.id, { selected: n })}
                      />
                      <span className="leading-snug">{o}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 bg-slate-50/70 px-6 py-3">
              <button className="btn" disabled={busy} onClick={() => next({ marked: true })}>
                Mark for Review &amp; Next
              </button>
              <button
                className="btn btn-ghost text-slate-600"
                disabled={busy}
                onClick={() => record(q.id, { selected: null, marked: false })}
              >
                Clear Response
              </button>
              <button className="btn primary ml-auto px-5" disabled={busy} onClick={() => next({ marked: false })}>
                Save &amp; Next
              </button>
            </div>
          </main>

          <QuestionPalette
            states={list.map(x => status(answers[prefix + x.id]))}
            current={i}
            onPick={go}
          />
        </div>
      )}

      {calc && a.section.calculatorEnabled && <Calculator onClose={() => setCalc(false)} />}

      {confirm && (
        <div className="fixed inset-0 z-30 grid place-items-center bg-slate-900/40 px-4 backdrop-blur-[1px]">
          <div className="box w-full max-w-sm space-y-4 p-6 shadow-xl">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Submit {NAMES[a.section.key]}?</h2>
              <p className="mt-1 text-sm text-slate-600">
                Once locked, you cannot return to this section. The next section timer will start immediately.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button className="btn" onClick={() => setConfirm(false)}>Keep working</button>
              <button className="btn primary" onClick={advance}>Submit Section</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
