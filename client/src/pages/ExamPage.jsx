import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { api, message, NAMES, VERBAL_SUB_LABELS } from '../lib';
import QuestionPalette, { status } from '../components/QuestionPalette';
import SectionTimer from '../components/SectionTimer';
import Calculator from '../components/ScientificCalculator';
import CodingEditor from '../components/CodingEditor';

const fmtSec = s => {
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
};

const countWords = text => (text?.trim() ? text.trim().split(/\s+/).length : 0);


function SolutionDrawer({ item }) {
  const hasAny =
    item?.hinglishSolution ||
    item?.solution ||
    item?.trick ||
    item?.referenceAnswer ||
    item?.referenceSolution;
  if (!hasAny || item.type === 'instruction') return null;

  const isWritten = item.type === 'passage_recall' || item.type === 'email_writing';
  const correctText =
    !isWritten && Array.isArray(item.options) && Number.isInteger(item.correctIndex)
      ? item.options[item.correctIndex]
      : null;

  return (
    <details
      key={`sol-${item.id}`}
      className="mt-5 max-w-3xl overflow-hidden rounded-lg border border-slate-200 bg-slate-50/70"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-100/80">
        <span className="flex items-center gap-2">
          <span className="text-amber-600">💡</span>
          Detailed Solution &amp; Trick (Hinglish)
        </span>
        <span className="text-xs font-normal text-slate-500">Click to view / hide</span>
      </summary>

      <div className="space-y-3 border-t border-slate-200 bg-white px-4 py-4 text-sm leading-relaxed">
        {correctText != null && (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
            Correct Answer: {correctText}
          </div>
        )}

        {item.hinglishSolution && (
          <div>
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Easy Explanation (Hinglish)
            </div>
            <p className="whitespace-pre-wrap text-slate-800">{item.hinglishSolution}</p>
          </div>
        )}

        {item.trick && (
          <div className="rounded-md border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-xs text-amber-950">
            <div className="mb-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-700">
              Shortcut Trick / Yaad Rakhne Ka Tarika
            </div>
            <p className="whitespace-pre-wrap">{item.trick}</p>
          </div>
        )}

        {item.solution && (
          <div className="text-xs text-slate-500">
            <span className="font-medium text-slate-600">Quick rule: </span>
            {item.solution}
          </div>
        )}

        {Array.isArray(item.keyPoints) && item.keyPoints.length > 0 && (
          <div>
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Key Points to Include
            </div>
            <div className="flex flex-wrap gap-1.5">
              {item.keyPoints.map(pt => (
                <span key={pt} className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                  ✓ {pt}
                </span>
              ))}
            </div>
          </div>
        )}

        {(item.referenceAnswer || item.referenceSolution) && (
          <div className="rounded-md border border-emerald-200 bg-emerald-50/60 p-3 text-xs leading-relaxed text-emerald-950">
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
              {item.type === 'email_writing' ? 'Model Email' : 'Sample Expected Answer'}
            </div>
            <p className="whitespace-pre-wrap">{item.referenceAnswer || item.referenceSolution}</p>
          </div>
        )}
      </div>
    </details>
  );
}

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
  const isTimedVerbal = a.section.key === 'verbal' && a.questions.some(q => Boolean(q.type));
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
            text: next.text,
            timeSpentSec,
          }),
        )
        .then(
          () => setError(''),
          e => setError(`Not saved: ${message(e)}. Please try again.`),
        );
    },
    [a, prefix],
  );

  useEffect(() => {
    if (!coding && !isTimedVerbal) record(q.id);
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
      else if (!isTimedVerbal) record(q.id);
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
          {a.isSectional ? (
            <span className="rounded-md bg-blue-700 px-2.5 py-1 text-[11px] font-medium text-white">
              {a.chapter || NAMES[a.section.key]}
            </span>
          ) : Object.entries(NAMES).map(([k, n], x) => {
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
      ) : isTimedVerbal ? (
        <TimedVerbalSection
          list={list}
          answers={answers}
          prefix={prefix}
          busy={busy}
          record={record}
          onFinish={advance}
          isSectional={a.isSectional}
        />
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

              {a.isSectional && <SolutionDrawer item={q} />}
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

function TimedVerbalSection({ list, answers, prefix, busy, record, onFinish, isSectional }) {
  const [idx, setIdx] = useState(0);
  const item = list[idx];
  const duration = item.durationSec ?? 25;
  const readDuration = item.readDurationSec ?? 30;
  const [left, setLeft] = useState(duration);
  const [skipRead, setSkipRead] = useState(false);
  const [draft, setDraft] = useState(answers[prefix + item.id]?.text ?? '');

  const draftRef = useRef(draft);
  draftRef.current = draft;
  const advancingItem = useRef(false);

  const goNext = useCallback(() => {
    if (advancingItem.current) return;
    advancingItem.current = true;
    if (item.type === 'passage_recall' || item.type === 'email_writing') {
      record(item.id, { text: draftRef.current });
    } else if (item.type === 'instruction') {
      record(item.id, { seen: true });
    } else {
      record(item.id);
    }

    if (idx + 1 >= list.length) {
      onFinish();
      return;
    }
    const nextItem = list[idx + 1];
    setIdx(idx + 1);
    setLeft(nextItem.durationSec ?? 25);
    setSkipRead(false);
    setDraft(answers[prefix + nextItem.id]?.text ?? '');
    setTimeout(() => { advancingItem.current = false; }, 120);
  }, [answers, idx, item, list, onFinish, prefix, record]);

  const goNextRef = useRef(goNext);
  goNextRef.current = goNext;

  useEffect(() => {
    setLeft(item.durationSec ?? 25);
    setSkipRead(false);
    setDraft(answers[prefix + item.id]?.text ?? '');
  }, [item.id]);

  useEffect(() => {
    const id = setInterval(() => {
      setLeft(prev => {
        if (prev <= 1) {
          clearInterval(id);
          goNextRef.current();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [item.id]);

  // Passage Recall phase logic: first 30s reading, remaining 90s writing (passage hidden).
  const isPassageRecall = item.type === 'passage_recall';
  const elapsed = duration - left;
  const inReadPhase = isPassageRecall && !skipRead && elapsed < readDuration;
  const readLeft = Math.max(0, readDuration - elapsed);

  const isLast = idx + 1 === list.length;
  const typeItems = list.filter(x => x.type === item.type);
  const typeIdx = typeItems.findIndex(x => x.id === item.id) + 1;
  const timerTone = left <= 5 ? 'bg-red-50 text-red-700 ring-red-600/20' : left <= 15 ? 'bg-amber-50 text-amber-700 ring-amber-600/20' : 'bg-blue-50 text-blue-700 ring-blue-600/20';

  const requiredPhrases = Array.isArray(item.requiredPhrases) ? item.requiredPhrases : [];
  const words = countWords(draft);

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col overflow-auto px-4 py-6">
      <div className="box flex flex-1 flex-col overflow-hidden p-0">
        {/* Sub-section bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-6 py-3">
          <div className="flex items-center gap-2.5">
            <span className="badge bg-indigo-50 text-indigo-700 ring-indigo-600/20">
              {VERBAL_SUB_LABELS[item.type] || 'Verbal Ability'}
            </span>
            <span className="text-xs font-medium text-slate-600 tabular-nums">
              {item.type === 'passage_recall' && item.groupLabel
                ? item.groupLabel
                : `Item ${typeIdx} of ${typeItems.length}`}
              <span className="ml-2 text-slate-400">({idx + 1}/{list.length} total)</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {inReadPhase && (
              <span className="badge bg-sky-100 text-sky-800 ring-sky-600/20 tabular-nums">
                Read phase: {fmtSec(readLeft)} left
              </span>
            )}
            {isPassageRecall && !inReadPhase && (
              <span className="badge bg-emerald-50 text-emerald-700 ring-emerald-600/20">
                Write phase (passage hidden)
              </span>
            )}
            <span className={`badge font-semibold tabular-nums ${timerTone}`}>
              Item timer: {fmtSec(left)}
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-auto px-6 py-6">
          {item.type === 'instruction' && (
            <div className="mx-auto max-w-2xl space-y-4 py-6">
              <h2 className="text-xl font-semibold text-slate-900">{item.title || 'Section Instructions'}</h2>
              <p className="text-sm leading-relaxed text-slate-700">{item.body || item.question}</p>
              {Array.isArray(item.bullets) && (
                <ul className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                  {item.bullets.map(b => (
                    <li key={b}>• {b}</li>
                  ))}
                </ul>
              )}
              <p className="text-xs text-slate-500">
                This instruction screen will automatically advance when the timer hits 00:00.
              </p>
            </div>
          )}

          {item.type === 'sentence_completion' && (
            <div className="max-w-3xl space-y-5">
              <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-slate-900">
                {item.question}
              </p>
              <div className="space-y-2.5">
                {item.options.map((o, n) => {
                  const selected = answers[prefix + item.id]?.selected === n;
                  return (
                    <label
                      key={item.id + n}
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
                        onChange={() => record(item.id, { selected: n })}
                      />
                      <span className="leading-snug">{o}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {item.type === 'passage_recall' && (
            <div className="space-y-5">
              {inReadPhase ? (
                <div className="rounded-lg border border-sky-200 bg-sky-50/60 p-5">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide text-sky-700">
                      Read carefully — this passage disappears in {readLeft}s
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setSkipRead(true)}
                    >
                      I&apos;m ready to write →
                    </button>
                  </div>
                  <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-slate-900">
                    {item.passage}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
                    Reading time ended — the passage is now hidden. Write your answer from memory below.
                  </div>
                  <p className="whitespace-pre-wrap text-[15px] font-medium text-slate-900">
                    {item.prompt || item.question}
                  </p>
                  <textarea
                    className="h-44 w-full resize-y rounded-lg border border-slate-300 p-3 text-sm leading-relaxed text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    placeholder="Type your recalled answer here…"
                    value={draft}
                    onChange={e => setDraft(e.target.value)}
                    onBlur={() => record(item.id, { text: draft })}
                  />
                  <div className="text-right text-xs text-slate-500 tabular-nums">{words} words</div>
                </div>
              )}
            </div>
          )}

          {item.type === 'email_writing' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800">
                <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Scenario</div>
                <p className="whitespace-pre-wrap leading-relaxed">{item.scenario || item.question}</p>
                {item.prompt && (
                  <p className="mt-2 font-medium text-slate-900">{item.prompt}</p>
                )}
              </div>

              {requiredPhrases.length > 0 && (
                <div>
                  <div className="mb-1.5 text-xs font-medium text-slate-500">
                    Required phrases (include naturally in your email):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {requiredPhrases.map(phrase => {
                      const used = draft.toLowerCase().includes(phrase.toLowerCase());
                      return (
                        <span
                          key={phrase}
                          className={`rounded-md border px-2 py-0.5 text-xs ${
                            used
                              ? 'border-emerald-300 bg-emerald-50 font-medium text-emerald-700'
                              : 'border-slate-200 bg-white text-slate-600'
                          }`}
                        >
                          {used ? '✓ ' : ''}{phrase}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              <textarea
                className="h-64 w-full resize-y rounded-lg border border-slate-300 p-3.5 text-sm leading-relaxed text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                placeholder={'Subject: ...\n\nDear ...,\n\n...'}
                value={draft}
                onChange={e => setDraft(e.target.value)}
                onBlur={() => record(item.id, { text: draft })}
              />

              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Target length: {item.minWords ?? 100}–{item.maxWords ?? 150} words</span>
                <span className="tabular-nums font-medium">{words} words</span>
              </div>
            </div>
          )}

          {isSectional && !inReadPhase && <SolutionDrawer item={item} />}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/70 px-6 py-3">
          <span className="text-xs text-slate-500">
            No backtracking · auto-advances when item timer hits 00:00
          </span>
          <button
            className="btn primary px-5"
            disabled={busy || inReadPhase}
            onClick={goNext}
          >
            {isLast ? 'Finish Verbal Section' : item.type === 'instruction' ? 'Continue →' : 'Save & Next →'}
          </button>
        </div>
      </div>
    </main>
  );
}
