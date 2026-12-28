import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import { api, message } from '../lib';
import QuestionPalette from './QuestionPalette';

const LANGS = {
  c: ['C (GCC 15)', 'c'],
  cpp: ['C++ (GCC 15)', 'cpp'],
  java: ['Java (OpenJDK 25)', 'java'],
  python: ['Python (3.14)', 'python'],
};

const OPTIONS = {
  quickSuggestions: false,
  suggestOnTriggerCharacters: false,
  parameterHints: { enabled: false },
  tabCompletion: 'off',
  inlineSuggest: { enabled: false },
  wordBasedSuggestions: 'off',
  acceptSuggestionOnEnter: 'off',
  snippetSuggestions: 'none',
  hover: { enabled: false },
  minimap: { enabled: false },
  bracketPairColorization: { enabled: false },
  lineNumbers: 'on',
  tabSize: 4,
  fontSize: 13.5,
  fontFamily: '"JetBrains Mono", ui-monospace, monospace',
  automaticLayout: true,
  padding: { top: 10 },
};

const same = (a, b) => a && b && a.language === b.language && a.source === b.source;

const label = r =>
  r.passed
    ? 'Passed'
    : /compil/i.test(r.status)
      ? 'Compile Error'
      : r.status === 'Accepted'
        ? 'Wrong Answer'
        : /runtime/i.test(r.status)
          ? 'Runtime Error'
          : r.status;

const Block = ({ h, t }) => (
  <div className="mt-4">
    <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{h}</h3>
    <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-800">{t}</pre>
  </div>
);

const Result = ({ r, name }) => {
  const ok = r.passed === true;
  const bad = r.passed === false;
  return (
    <div
      className={`rounded-lg border p-2.5 text-xs ${
        ok
          ? 'border-emerald-200 bg-emerald-50/70'
          : bad
            ? 'border-red-200 bg-red-50/70'
            : 'border-slate-200 bg-white'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className={`font-semibold ${ok ? 'text-emerald-800' : bad ? 'text-red-800' : 'text-slate-800'}`}>
          {name}: {r.passed == null ? r.status : label(r)}
        </span>
        <span className="text-[11px] text-slate-500 tabular-nums">
          {r.time ?? '—'}s · {r.memory ?? '—'} KB
        </span>
      </div>
      {(r.compileOutput || r.stderr) && (
        <pre className="mt-1.5 whitespace-pre-wrap rounded bg-white/80 p-2 font-mono text-[11px] text-red-700">
          {r.compileOutput || r.stderr}
        </pre>
      )}
      {r.stdout && (
        <pre className="mt-1.5 whitespace-pre-wrap rounded bg-white/80 p-2 font-mono text-[11px] text-slate-800">
          {`Output:\n${r.stdout}`}
        </pre>
      )}
    </div>
  );
};

export default forwardRef(function CodingEditor({ attempt }, ref) {
  const problems = attempt.questions;
  const key = p => `code:${attempt._id}:${p.id}`;
  const [i, setI] = useState(0);
  const p = problems[i];

  const [codes, setCodes] = useState(() =>
    Object.fromEntries(
      problems.map(pr => {
        let local;
        try { local = JSON.parse(localStorage.getItem(key(pr))); } catch { /* ignore */ }
        return [pr.id, local ?? attempt.code[pr.id] ?? { language: 'c', source: '' }];
      }),
    ),
  );

  const [verdicts, setVerdicts] = useState(attempt.verdicts);
  const [custom, setCustom] = useState(false);
  const [stdin, setStdin] = useState('');
  const [out, setOut] = useState(null);
  const [busy, setBusy] = useState(false);
  const [saveState, setSaveState] = useState('');

  const latest = useRef();
  latest.current = { codes, verdicts };
  const saved = useRef({ ...attempt.code });
  const flushing = useRef();

  const body = pr => ({
    attemptId: attempt._id,
    sectionIndex: attempt.currentSectionIndex,
    problemId: pr.id,
    ...latest.current.codes[pr.id],
  });

  const edit = patch => {
    const next = { ...codes[p.id], ...patch };
    setCodes({ ...codes, [p.id]: next });
    setSaveState('Unsaved changes');
    try { localStorage.setItem(key(p), JSON.stringify(next)); } catch { /* storage full */ }
  };

  const save = async () => {
    try {
      let didSave = false;
      for (const pr of problems) {
        const c = latest.current.codes[pr.id];
        if (!c.source || same(c, saved.current[pr.id])) continue;
        await api.put(`/attempts/${attempt._id}/code`, body(pr));
        saved.current[pr.id] = c;
        didSave = true;
      }
      if (didSave) setSaveState('Saved');
    } catch (e) {
      setOut({ error: `Autosave failed: ${message(e)}` });
    }
  };

  const submit = async (pr, auto) => {
    const c = latest.current.codes[pr.id];
    const { data } = await api.post('/compiler/submit', { ...body(pr), auto });
    if (!data.kept) setVerdicts(v => ({ ...v, [pr.id]: { ...data, ...c } }));
    return data;
  };

  useImperativeHandle(ref, () => ({
    flush() {
      return (flushing.current ??= (async () => {
        await save();
        await Promise.all(
          problems.map(async pr => {
            const c = latest.current.codes[pr.id];
            if (c.source.trim() && !same(c, latest.current.verdicts[pr.id])) {
              await submit(pr, true).catch(e => setOut({ error: message(e) }));
            }
          }),
        );
      })().finally(() => { flushing.current = null; }));
    },
  }));

  useEffect(() => {
    const id = setInterval(save, 30000);
    return () => clearInterval(id);
  }, []);

  const act = async kind => {
    setBusy(true);
    setOut({ info: kind === 'run' ? 'Compiling & running sample cases…' : 'Judging against private test cases…' });
    try {
      if (kind === 'run') {
        setOut(
          (await api.post('/compiler/run', { ...body(p), customStdin: custom ? stdin : undefined })).data,
        );
      } else {
        setOut({ verdict: await submit(p) });
      }
    } catch (e) {
      setOut({ error: message(e) });
    }
    setBusy(false);
  };

  const activeVerdict = verdicts[p.id];

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-white">
      <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-3 py-1.5">
        {problems.map((q, n) => {
          const v = verdicts[q.id];
          return (
            <button
              key={q.id}
              className={`rounded-md border px-3 py-1 text-xs font-semibold transition-colors ${
                n === i
                  ? 'border-blue-700 bg-blue-700 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
              disabled={busy}
              onClick={() => { setI(n); setOut(null); }}
            >
              Problem {n + 1}
              {v && <span className="ml-1.5 opacity-90">({v.passed}/{v.total})</span>}
            </button>
          );
        })}
        <span className="ml-auto text-[11px] text-slate-500">{saveState}</span>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,2fr)_minmax(0,3fr)_13rem]">
        <div className="overflow-auto border-r border-slate-200 bg-white p-5">
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">{p.title}</h2>
            {activeVerdict && (
              <span
                className={`badge shrink-0 tabular-nums ${
                  activeVerdict.fullyPassed
                    ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                    : 'bg-amber-50 text-amber-700 ring-amber-600/20'
                }`}
              >
                {activeVerdict.passed}/{activeVerdict.total} passed
              </span>
            )}
          </div>

          <Block h="Problem Description" t={p.statement} />
          <Block h="Input Format" t={p.inputFormat} />
          <Block h="Output Format" t={p.outputFormat} />
          <Block h="Constraints" t={p.constraints} />

          <div className="mt-4">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Sample Test Cases
            </h3>
            <div className="space-y-2.5">
              {p.sampleCases.map((c, n) => (
                <div key={n} className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                  <div className="border-b border-slate-200 px-3 py-1 text-[11px] font-semibold text-slate-600">
                    Sample {n + 1}
                  </div>
                  <div className="grid grid-cols-2 divide-x divide-slate-200 text-xs">
                    <div className="p-2.5">
                      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">Input</div>
                      <pre className="whitespace-pre-wrap font-mono text-slate-800">{c.input}</pre>
                    </div>
                    <div className="p-2.5">
                      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">Output</div>
                      <pre className="whitespace-pre-wrap font-mono text-slate-800">{c.output}</pre>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-col bg-white">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-slate-50/70 px-3 py-2">
            <select
              className="field py-1.5 text-xs font-medium"
              value={codes[p.id].language}
              disabled={busy}
              onChange={e => edit({ language: e.target.value })}
            >
              {Object.entries(LANGS).map(([k, [n]]) => (
                <option key={k} value={k}>{n}</option>
              ))}
            </select>
            <span className="text-[11px] text-slate-500">
              Exact stdout required — do not print extra prompts.
            </span>
          </div>

          <div className="min-h-0 flex-1 border-b border-slate-200">
            <Editor
              theme="vs"
              path={p.id}
              language={LANGS[codes[p.id].language][1]}
              value={codes[p.id].source}
              onChange={v => edit({ source: v ?? '' })}
              options={OPTIONS}
            />
          </div>

          <div className="h-56 overflow-auto bg-slate-50 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="mr-auto flex items-center gap-1.5 text-xs font-medium text-slate-600">
                <input
                  type="checkbox"
                  className="rounded border-slate-300"
                  checked={custom}
                  onChange={e => setCustom(e.target.checked)}
                />
                Use Custom Input
              </label>
              <button className="btn btn-sm" disabled={busy} onClick={() => act('run')}>
                Compile &amp; Run
              </button>
              <button className="btn btn-sm primary" disabled={busy} onClick={() => act('submit')}>
                Submit Code
              </button>
            </div>

            {custom && (
              <textarea
                className="field mt-2 w-full font-mono text-xs"
                rows="2"
                placeholder="Paste custom stdin here…"
                value={stdin}
                onChange={e => setStdin(e.target.value)}
              />
            )}

            <div className="mt-2.5 space-y-2">
              {out?.info && <p className="text-xs font-medium text-slate-500">{out.info}</p>}
              {out?.error && (
                <p className="rounded-md border border-red-200 bg-red-50 px-2.5 py-2 text-xs text-red-700">
                  {out.error}
                </p>
              )}
              {out?.results?.map((r, n) => (
                <Result key={n} r={r} name={`Public Test Case ${n + 1}`} />
              ))}
              {out?.custom && <Result r={out.custom} name="Custom Input" />}
              {out?.verdict && (
                <div
                  className={`rounded-lg border px-3 py-2.5 text-xs font-semibold ${
                    out.verdict.fullyPassed
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : 'border-amber-300 bg-amber-50 text-amber-900'
                  }`}
                >
                  {out.verdict.fullyPassed ? 'All private test cases passed' : out.verdict.error || 'Some private test cases failed'}
                  {' · '}
                  <span className="tabular-nums">
                    {out.verdict.passed}/{out.verdict.total} Passed
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        <QuestionPalette
          current={i}
          onPick={n => !busy && setI(n)}
          label={n => `Q${n + 1}`}
          states={problems.map(q =>
            verdicts[q.id] ? 'answered' : codes[q.id].source ? 'unanswered' : 'unvisited',
          )}
        />
      </div>
    </div>
  );
});
