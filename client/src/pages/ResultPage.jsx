import { useParams, Link } from 'react-router-dom';
import { useGet, role, roleClass, NAMES, PRIME_TARGETS, SECTION_MCQ_MAX, mcq, BANDS, TOTAL_MCQ } from '../lib';

const CodeBlock = ({ h, t }) =>
  t ? (
    <div className="mt-3">
      <div className="mb-1 text-xs font-medium text-slate-500">{h}</div>
      <pre className="overflow-auto rounded-lg border border-slate-200 bg-slate-950 p-3 text-xs leading-relaxed text-slate-100">
        {typeof t === 'string' ? t : JSON.stringify(t, null, 2)}
      </pre>
    </div>
  ) : null;

const countWords = text => (text?.trim() ? text.trim().split(/\s+/).length : 0);

export default function Result() {
  const { data: a, error } = useGet(`/attempts/${useParams().id}`);

  if (!a) {
    return (
      <div className="box py-10 text-center text-sm text-slate-500">
        {error ? <span className="text-red-700">{error}</span> : 'Loading results…'}
      </div>
    );
  }

  if (a.status !== 'completed') {
    return (
      <div className="box py-10 text-center">
        <p className="text-sm text-slate-600">This exam attempt is still in progress.</p>
        <Link className="btn primary mt-3" to={`/exam/${a._id}`}>Resume Exam</Link>
      </div>
    );
  }

  const label = role(a.scores);

  const coding = q => {
    const v = a.verdicts[q.id];
    return (
      <div key={q.id} className="rounded-lg border border-slate-200 bg-slate-50/50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">{q.title}</h3>
          <span
            className={`badge tabular-nums ${
              v?.fullyPassed
                ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                : v
                  ? 'bg-amber-50 text-amber-700 ring-amber-600/20'
                  : 'bg-slate-100 text-slate-600 ring-slate-500/20'
            }`}
          >
            {v ? `${v.passed}/${v.total} private cases passed` : 'Not submitted'}
          </span>
        </div>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{q.statement}</p>
        <CodeBlock h="Your latest code" t={a.code[q.id]?.source} />
        <CodeBlock h="Reference solution" t={q.referenceSolution} />
      </div>
    );
  };

  const writtenReview = (k, q, i) => {
    const s = a.answers[`${k}:${q.id}`];
    const text = s?.text?.trim() || '';
    const isEmail = q.type === 'email_writing';
    return (
      <div key={q.id} className="rounded-lg border border-slate-200 bg-slate-50/40 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-slate-900">
            {isEmail ? 'Email Writing' : `Passage Recall${q.groupLabel ? ` · ${q.groupLabel}` : ` #${i + 1}`}`}
          </span>
          <span className="badge bg-indigo-50 text-indigo-700 ring-indigo-600/20">
            Self-review · {countWords(text)} words · {s?.timeSpentSec ?? 0}s
          </span>
        </div>

        {q.passage && (
          <div className="mt-3 rounded-md border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-600">
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Original passage</div>
            {q.passage}
          </div>
        )}

        <p className="mt-3 whitespace-pre-wrap text-sm font-medium text-slate-800">{q.prompt || q.question}</p>

        <div className="mt-3 rounded-md border border-blue-200 bg-white p-3 text-xs leading-relaxed text-slate-800">
          <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-blue-600">Your response</div>
          {text ? <p className="whitespace-pre-wrap">{text}</p> : <span className="text-slate-400 italic">No response submitted.</span>}
        </div>

        {(q.referenceAnswer || q.referenceSolution) && (
          <div className="mt-2.5 rounded-md border border-emerald-200 bg-emerald-50/60 p-3 text-xs leading-relaxed text-emerald-950">
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
              {isEmail ? 'Model email' : 'Sample expected answer'}
            </div>
            <p className="whitespace-pre-wrap">{q.referenceAnswer || q.referenceSolution}</p>
          </div>
        )}

        {Array.isArray(q.keyPoints) && q.keyPoints.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {q.keyPoints.map(pt => (
              <span key={pt} className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                ✓ {pt}
              </span>
            ))}
          </div>
        )}
      </div>
    );
  };

  const question = (k, q, i) => {
    if (q.type === 'instruction') return null;
    if (q.type === 'passage_recall' || q.type === 'email_writing') return writtenReview(k, q, i);
    const s = a.answers[`${k}:${q.id}`];
    const right = s?.selected === q.correctIndex;
    const skipped = s?.selected == null;
    return (
      <div key={q.id} className="border-t border-slate-100 pt-4 first:border-t-0 first:pt-0">
        <div className="flex items-start justify-between gap-3">
          <p className="whitespace-pre-wrap text-sm font-medium text-slate-900">
            <span className="mr-1.5 text-slate-400 tabular-nums">{i + 1}.</span>
            {q.question}
          </p>
          <span
            className={`badge shrink-0 ${
              right
                ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                : skipped
                  ? 'bg-slate-100 text-slate-600 ring-slate-500/20'
                  : 'bg-red-50 text-red-700 ring-red-600/20'
            }`}
          >
            {right ? 'Correct' : skipped ? 'Skipped' : 'Wrong'}
          </span>
        </div>

        <ul className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
          {q.options.map((o, x) => {
            const isCorrect = x === q.correctIndex;
            const isSelected = x === s?.selected;
            const cls = isCorrect
              ? 'border-emerald-300 bg-emerald-50 font-medium text-emerald-900'
              : isSelected
                ? 'border-red-300 bg-red-50 text-red-900'
                : 'border-slate-200 bg-white text-slate-700';
            return (
              <li key={x} className={`rounded-md border px-3 py-2 text-xs ${cls}`}>
                {o}
                {isSelected && <span className="ml-1.5 font-semibold">(yours)</span>}
                {isCorrect && <span className="ml-1.5 font-semibold">(correct)</span>}
              </li>
            );
          })}
        </ul>

        <div className="mt-2.5 rounded-md bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
          {q.solution && <span className="text-slate-700">{q.solution} </span>}
          <span className="text-slate-400 tabular-nums">· Time spent: {s?.timeSpentSec ?? 0}s</span>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <Link to="/" className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800">
        ← Back to mocks
      </Link>

      <div className="box space-y-5 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">Attempt #{a.attemptNumber} · Completed</p>
            <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-slate-900">{a.mockTitle}</h1>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-xs text-slate-500">Projected Band</div>
              <span className={`badge mt-1 px-3 py-1 text-sm font-semibold ${roleClass(label)}`}>{label}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-xs text-slate-500">Total Auto-Graded MCQ</div>
            <div className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {mcq(a.scores)}<span className="text-sm font-normal text-slate-400">/{TOTAL_MCQ}</span>
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-xs text-slate-500">Coding Solved</div>
            <div className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {a.scores.coding}<span className="text-sm font-normal text-slate-400">/2</span>
            </div>
          </div>
          <div className="col-span-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 sm:col-span-1">
            <div className="text-xs text-slate-500">Total Time</div>
            <div className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {Math.round(Object.values(a.sectionTime).reduce((x, y) => x + y, 0) / 60)}
              <span className="text-sm font-normal text-slate-400"> min</span>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Section Breakdown vs. Prime Target
          </div>
          <div className="space-y-2.5">
            {Object.entries(NAMES).map(([k, n]) => {
              const score = a.scores[k];
              const max = k === 'verbal'
                ? a.mock.sections[k].filter(q => q.type !== 'instruction' && q.type !== 'passage_recall' && q.type !== 'email_writing').length || SECTION_MCQ_MAX[k]
                : a.mock.sections[k].length;
              const target = PRIME_TARGETS[k];
              const pct = max ? Math.min(100, Math.round((score / max) * 100)) : 0;
              const targetPct = max ? Math.min(100, Math.round((target / max) * 100)) : 0;
              const hit = score >= target;
              return (
                <div key={k} className="grid grid-cols-[7.5rem_1fr_auto] items-center gap-3 text-sm">
                  <div className="font-medium text-slate-700">{n}</div>
                  <div className="relative h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${hit ? 'bg-emerald-600' : 'bg-blue-600'}`}
                      style={{ width: `${pct}%` }}
                    />
                    <div
                      className="absolute inset-y-0 w-0.5 bg-slate-900/50"
                      style={{ left: `${targetPct}%` }}
                      title={`Prime target: ${target}`}
                    />
                  </div>
                  <div className="w-28 text-right text-xs tabular-nums">
                    <span className="font-semibold text-slate-900">{score}/{max}</span>
                    <span className="ml-1.5 text-slate-400">{Math.round(a.sectionTime[k] / 60)}m</span>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-slate-500">
            {BANDS} Written Passage Recall (8 items) &amp; Email Writing (1 item) are included below for self-review.
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {Object.entries(NAMES).map(([k, n]) => {
          const max = k === 'verbal'
            ? a.mock.sections[k].filter(q => q.type !== 'instruction' && q.type !== 'passage_recall' && q.type !== 'email_writing').length || SECTION_MCQ_MAX[k]
            : a.mock.sections[k].length;
          return (
            <details key={k} className="box group p-0">
              <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3.5 text-sm font-semibold text-slate-900 hover:bg-slate-50">
                <span>{n} — Solutions &amp; Review</span>
                <span className="text-xs font-normal text-slate-500 tabular-nums">
                  {a.scores[k]}/{max}
                </span>
              </summary>
              <div className="space-y-4 border-t border-slate-100 p-5">
                {a.mock.sections[k].map((q, i) => (k === 'coding' ? coding(q) : question(k, q, i)))}
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}
