import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { api, message, useGet, BANDS, TOTAL_MCQ, TOTAL_DURATION_MIN } from '../lib';
import StudyDocs from '../components/StudyDocs';

const TABS = [
  { key: 'full_mock', label: 'Full Mock', desc: 'Complete TCS NQT mock tests in the updated exam pattern.' },
  { key: 'aptitude', label: 'Aptitude', desc: 'Chapter-wise Numerical Ability mock tests (2–3 mocks per chapter based on weightage).' },
  { key: 'verbal', label: 'Verbal', desc: 'Chapter-wise Verbal Ability mock tests (2–3 mocks per chapter based on weightage).' },
  { key: 'reasoning', label: 'Reasoning', desc: 'Chapter-wise Foundation Reasoning mock tests with Hinglish solutions & shortcut tricks.' },
  { key: 'advanced_qr', label: 'Advanced Q&R', desc: 'Part B Advanced Quantitative & Reasoning chapter-wise mock tests (Digital / Prime level).' },
  { key: 'coding', label: 'Coding', desc: 'TCS NQT / Digital / Prime C++17 Coding Sheet — 95 problems (incl. 20 Story PYQs) with full-mock-style split editor, checkmarks & Hinglish approaches.' },
  { key: 'study_docs', label: 'Study Docs', desc: 'Topic-wise YouTube video lectures followed by Google Drive PDF notes — synced from your NQT prep doc.' },
];

const DIFF_CLASS = {
  Easy: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Medium: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  Hard: 'bg-rose-50 text-rose-700 ring-rose-600/20',
};

const ROLE_CLASS = {
  Ninja: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  Digital: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  Prime: 'bg-purple-50 text-purple-700 ring-purple-600/20',
};

// Exact same clean notepad-style Monaco options as Full Mock CodingEditor.jsx
const MONACO_OPTIONS = {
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

const resultLabel = r =>
  r.passed
    ? 'Passed'
    : /compil/i.test(r.status || '')
      ? 'Compile Error'
      : r.status === 'Accepted'
        ? 'Wrong Answer'
        : /runtime/i.test(r.status || '')
          ? 'Runtime Error'
          : r.status || 'Done';

const Block = ({ h, t }) => (
  <div className="mt-4">
    <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{h}</h3>
    <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-800">{t}</pre>
  </div>
);

function RunResultCard({ r, name }) {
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
          {name}: {r.passed == null ? r.status : resultLabel(r)}
        </span>
        <span className="text-[11px] text-slate-500 tabular-nums">
          {r.time ?? '—'}s · {r.memory ?? '—'} KB
        </span>
      </div>
      {(r.compileOutput || r.stderr) && (
        <pre className="mt-1.5 whitespace-pre-wrap rounded bg-white/80 p-2 font-mono text-[11px] text-red-700 overflow-x-auto">
          {r.compileOutput || r.stderr}
        </pre>
      )}
      {r.stdout != null && r.stdout !== '' && (
        <pre className="mt-1.5 whitespace-pre-wrap rounded bg-white/80 p-2 font-mono text-[11px] text-slate-800 overflow-x-auto">
          {`Output:\n${r.stdout}`}
        </pre>
      )}
    </div>
  );
}

function MockCard({ m }) {
  const active = (m.attempts || []).find(a => a.mine && a.status === 'active');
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
              <span>{itemCount} items · {durMin} min · Unlimited attempts</span>
            ) : (
              !m.isSmokeTest && <span>{TOTAL_MCQ} MCQ + 8 Recall + 1 Email + 2 Coding · {TOTAL_DURATION_MIN} min · Unlimited attempts</span>
            )}
          </div>
        </div>

        {active ? (
          <Link className="btn primary" to={`/exam/${active.attemptId}`}>
            Resume Test
          </Link>
        ) : (
          <Link className="btn primary" to={`/instructions/${m.id}`}>
            Start Test
          </Link>
        )}
      </div>
    </section>
  );
}

function CodingWorkbench({ p, onClose, onToggle, onPrev, onNext, hasPrev, hasNext }) {
  const draftKey = `coding_cpp_draft:${p.id}`;
  const loadDraft = id => {
    try {
      const saved = localStorage.getItem(`coding_cpp_draft:${id}`);
      if (saved && saved.includes('// Write your C++17 solution here')) return '';
      return saved ?? '';
    } catch {
      return '';
    }
  };

  const [source, setSource] = useState(() => loadDraft(p.id));
  const [useCustom, setUseCustom] = useState(false);
  const [stdin, setStdin] = useState('');
  const [running, setRunning] = useState(false);
  const [runOut, setRunOut] = useState(null);
  const [showRef, setShowRef] = useState(false);
  const [copied, setCopied] = useState(false);

  // Sync draft when switching Prev / Next problems
  useEffect(() => {
    setSource(loadDraft(p.id));
    setRunOut(null);
    setShowRef(false);
    setStdin('');
  }, [p.id]);

  // Lock body scroll while full-screen workbench is open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  const onCodeChange = val => {
    const next = val ?? '';
    setSource(next);
    try { localStorage.setItem(draftKey, next); } catch { /* ignore */ }
  };

  const runCpp = async () => {
    if (!source.trim()) {
      setRunOut({ error: 'Write your C++ code first before compiling.' });
      return;
    }
    setRunning(true);
    setRunOut({ info: 'Compiling & running sample cases…' });
    try {
      const { data } = await api.post(`/coding/${encodeURIComponent(p.id)}/run`, {
        source,
        customStdin: useCustom ? stdin : undefined,
      });
      setRunOut(data);
    } catch (e) {
      setRunOut({ error: message(e) });
    }
    setRunning(false);
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(p.cppSolution || '');
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* ignore */ }
  };

  const allSamplesPassed =
    runOut?.results?.length > 0 && runOut.results.every(r => r.passed === true);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white">
      {/* Top Bar — matches Full Mock header style */}
      <header className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white px-4 py-2.5 shadow-xs">
        <button
          type="button"
          onClick={onClose}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          ← Back to Sheet
        </button>

        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm font-semibold text-slate-900">{p.title}</span>
          <span className={`badge shrink-0 ${DIFF_CLASS[p.difficulty] || 'bg-slate-100 text-slate-600'}`}>
            {p.difficulty}
          </span>
          <span className={`badge shrink-0 ${ROLE_CLASS[p.roleTag] || 'bg-slate-100 text-slate-600'}`}>
            {p.roleTag}
          </span>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            disabled={!hasPrev || running}
            onClick={onPrev}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            Prev
          </button>
          <button
            type="button"
            disabled={!hasNext || running}
            onClick={onNext}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            Next
          </button>
          <button
            type="button"
            onClick={() => onToggle(p.id)}
            className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
              p.solved
                ? 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700'
                : 'border-slate-300 bg-white text-slate-700 hover:border-emerald-500 hover:text-emerald-700'
            }`}
          >
            <span>{p.solved ? '✓ Solved' : 'Mark Solved'}</span>
          </button>
        </div>
      </header>

      {/* Split-Screen IDE Body — matches Full Mock CodingEditor.jsx */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        {/* LEFT PANE: Problem Statement, Samples, Approach & C++17 Solution */}
        <div className="overflow-auto border-b border-slate-200 bg-white p-5 lg:border-b-0 lg:border-r">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-slate-900">{p.title}</h2>
              <p className="mt-0.5 text-xs text-slate-500">{p.chapter}{p.source ? ` · ${p.source}` : ''}</p>
            </div>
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
              {(p.sampleCases || []).map((c, n) => (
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

          {/* Expandable Approach + Hinglish + Trick + C++17 Reference Solution */}
          <div className="mt-6 border-t border-slate-200 pt-4 space-y-3">
            <button
              type="button"
              onClick={() => setShowRef(v => !v)}
              className="rounded-md border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 transition-colors"
            >
              {showRef ? 'Hide Approach & C++17 Solution' : 'Show Approach, Hinglish Explanation, Trick & C++17 Solution'}
            </button>

            {showRef && (
              <div className="space-y-3 text-sm">
                <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-blue-800">How to Approach</h4>
                    <div className="flex gap-1.5 text-[11px] font-medium text-blue-700 tabular-nums">
                      <span className="rounded border border-blue-200 bg-white/80 px-1.5 py-0.5">Time: {p.timeComplexity}</span>
                      <span className="rounded border border-blue-200 bg-white/80 px-1.5 py-0.5">Space: {p.spaceComplexity}</span>
                    </div>
                  </div>
                  <p className="whitespace-pre-line text-xs leading-relaxed text-slate-800">{p.approach}</p>
                </div>

                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 space-y-1">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-emerald-800">Easy Explanation (Hinglish)</h4>
                  <p className="text-xs leading-relaxed text-slate-800">{p.hinglishSolution}</p>
                </div>

                <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-3 space-y-1">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-amber-800">Exam Trick / Pattern</h4>
                  <p className="text-xs leading-relaxed text-slate-800">{p.trick}</p>
                </div>

                <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-900">
                  <div className="flex items-center justify-between border-b border-slate-700 px-3 py-1.5">
                    <span className="text-xs font-semibold text-blue-300">C++17 Reference Solution</span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => onCodeChange(p.cppSolution || '')}
                        className="rounded border border-blue-500/60 bg-blue-600/20 px-2 py-0.5 text-[11px] text-blue-200 hover:bg-blue-600/40"
                      >
                        Load into Editor
                      </button>
                      <button
                        type="button"
                        onClick={copyCode}
                        className="rounded border border-slate-600 px-2 py-0.5 text-[11px] text-slate-200 hover:bg-slate-800"
                      >
                        {copied ? 'Copied!' : 'Copy'}
                      </button>
                    </div>
                  </div>
                  <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed text-slate-100">
                    {p.cppSolution}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT PANE: Blank Light-Theme Monaco Editor + Run Console */}
        <div className="flex min-h-0 min-w-0 flex-col bg-white">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-slate-50/70 px-3 py-2">
            <span className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800">
              C++ (GCC 15)
            </span>
            <span className="text-[11px] text-slate-500">
              Exact stdout required — do not print extra prompts.
            </span>
            <button
              type="button"
              disabled={running}
              onClick={() => onCodeChange('')}
              className="ml-auto rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50"
            >
              Clear
            </button>
          </div>

          <div className="min-h-[300px] flex-1 border-b border-slate-200">
            <Editor
              theme="vs"
              path={`sheet-${p.id}`}
              language="cpp"
              value={source}
              onChange={onCodeChange}
              options={MONACO_OPTIONS}
            />
          </div>

          <div className="h-56 overflow-auto bg-slate-50 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="mr-auto flex items-center gap-1.5 text-xs font-medium text-slate-600">
                <input
                  type="checkbox"
                  className="rounded border-slate-300"
                  checked={useCustom}
                  onChange={e => setUseCustom(e.target.checked)}
                />
                Use Custom Input
              </label>
              <button
                type="button"
                className="btn btn-sm primary"
                disabled={running}
                onClick={runCpp}
              >
                {running ? 'Running…' : 'Compile & Run'}
              </button>
            </div>

            {useCustom && (
              <textarea
                className="field mt-2 w-full font-mono text-xs"
                rows="2"
                placeholder="Paste custom stdin here…"
                value={stdin}
                onChange={e => setStdin(e.target.value)}
              />
            )}

            <div className="mt-2.5 space-y-2">
              {runOut?.info && <p className="text-xs font-medium text-slate-500">{runOut.info}</p>}
              {runOut?.error && (
                <p className="rounded-md border border-red-200 bg-red-50 px-2.5 py-2 text-xs text-red-700">
                  {runOut.error}
                </p>
              )}
              {allSamplesPassed && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                  <span>All public sample cases passed!</span>
                  {!p.solved && (
                    <button
                      type="button"
                      onClick={() => onToggle(p.id)}
                      className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                    >
                      Tick as Solved
                    </button>
                  )}
                </div>
              )}
              {runOut?.results?.map((r, n) => (
                <RunResultCard key={n} r={r} name={`Public Test Case ${n + 1}`} />
              ))}
              {runOut?.custom && <RunResultCard r={runOut.custom} name="Custom Input" />}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function CodingSheet({ onMeta }) {
  const [sheet, setSheet] = useState(null);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all'); // all | unsolved | solved
  const [diffFilter, setDiffFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [activeProblemId, setActiveProblemId] = useState(null);
  const [collapsed, setCollapsed] = useState({});

  useEffect(() => {
    let active = true;
    api.get('/coding').then(
      r => {
        if (!active) return;
        setSheet(r.data);
        onMeta?.({ total: r.data.total, solvedCount: r.data.solvedCount, chapters: r.data.chapters.length });
      },
      e => active && setError(message(e)),
    );
    return () => { active = false; };
  }, []);

  const toggleSolved = async problemId => {
    setSheet(prev => {
      if (!prev) return prev;
      let delta = 0;
      const chapters = prev.chapters.map(ch => ({
        ...ch,
        problems: ch.problems.map(p => {
          if (p.id !== problemId) return p;
          delta = p.solved ? -1 : 1;
          return { ...p, solved: !p.solved };
        }),
      }));
      const solvedCount = Math.max(0, prev.solvedCount + delta);
      onMeta?.({ total: prev.total, solvedCount, chapters: chapters.length });
      return { ...prev, chapters, solvedCount };
    });

    try {
      await api.post(`/coding/${encodeURIComponent(problemId)}/toggle`);
    } catch (e) {
      setError(message(e));
    }
  };

  if (error) {
    return <div className="box py-10 text-center text-sm text-red-700">{error}</div>;
  }
  if (!sheet) {
    return <div className="box py-10 text-center text-sm text-slate-500">Loading C++17 coding sheet…</div>;
  }

  const pct = sheet.total ? Math.round((sheet.solvedCount / sheet.total) * 100) : 0;
  const q = query.trim().toLowerCase();

  const filteredChapters = sheet.chapters
    .map(ch => {
      const probs = ch.problems.filter(p => {
        if (statusFilter === 'solved' && !p.solved) return false;
        if (statusFilter === 'unsolved' && p.solved) return false;
        if (diffFilter !== 'all' && p.difficulty !== diffFilter) return false;
        if (roleFilter !== 'all' && p.roleTag !== roleFilter) return false;
        if (q && !`${p.title} ${p.chapter} ${p.source}`.toLowerCase().includes(q)) return false;
        return true;
      });
      return { ...ch, visibleProblems: probs, chSolved: ch.problems.filter(p => p.solved).length, chTotal: ch.problems.length };
    })
    .filter(ch => ch.visibleProblems.length > 0);

  const flatAll = sheet.chapters.flatMap(ch => ch.problems);
  const activeIdx = activeProblemId ? flatAll.findIndex(p => p.id === activeProblemId) : -1;
  const activeProblem = activeIdx >= 0 ? flatAll[activeIdx] : null;

  return (
    <div className="space-y-5">
      {activeProblem && (
        <CodingWorkbench
          p={activeProblem}
          onClose={() => setActiveProblemId(null)}
          onToggle={toggleSolved}
          hasPrev={activeIdx > 0}
          hasNext={activeIdx < flatAll.length - 1}
          onPrev={() => activeIdx > 0 && setActiveProblemId(flatAll[activeIdx - 1].id)}
          onNext={() => activeIdx < flatAll.length - 1 && setActiveProblemId(flatAll[activeIdx + 1].id)}
        />
      )}

      {/* Progress & Filters */}
      <div className="box space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-slate-900">
              C++17 Progress: <span className="tabular-nums text-emerald-700">{sheet.solvedCount} / {sheet.total}</span> solved ({pct}%)
            </div>
            <div className="text-xs text-slate-500">Click any question to open the full-mock-style split C++17 IDE. Tickmark solved questions to track progress.</div>
          </div>
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search problem or topic…"
            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:outline-none sm:w-64"
          />
        </div>

        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-emerald-600 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {['all', 'unsolved', 'solved'].map(st => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-full border px-3 py-1 font-medium capitalize transition-colors ${
                statusFilter === st ? 'border-blue-700 bg-blue-700 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {st}
            </button>
          ))}
          <span className="mx-1 h-4 w-px bg-slate-200" />
          <select
            value={diffFilter}
            onChange={e => setDiffFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-slate-700"
          >
            <option value="all">All Difficulty</option>
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </select>
          <select
            value={roleFilter}
            onChange={e => setRoleFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-slate-700"
          >
            <option value="all">All Roles</option>
            <option value="Ninja">Ninja</option>
            <option value="Digital">Digital</option>
            <option value="Prime">Prime</option>
          </select>
        </div>
      </div>

      {/* Chapter Accordions */}
      {filteredChapters.length === 0 ? (
        <div className="box py-10 text-center text-sm text-slate-500">
          No coding problems match your current filters.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredChapters.map(ch => {
            const isCollapsed = !!collapsed[ch.name];
            return (
              <section key={ch.name} className="box overflow-hidden p-0">
                <button
                  type="button"
                  onClick={() => setCollapsed(prev => ({ ...prev, [ch.name]: !prev[ch.name] }))}
                  className="flex w-full items-center justify-between gap-3 bg-slate-50/80 px-4 py-3 text-left hover:bg-slate-100/70 transition-colors"
                >
                  <span className="text-sm font-semibold text-slate-900">{ch.name}</span>
                  <div className="flex items-center gap-3">
                    <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-medium text-slate-600 tabular-nums">
                      {ch.chSolved} / {ch.chTotal} solved
                    </span>
                    <span className="text-xs text-slate-400">{isCollapsed ? '▼' : '▲'}</span>
                  </div>
                </button>
                {!isCollapsed && (
                  <div>
                    {ch.visibleProblems.map(p => (
                      <div key={p.id} className="flex flex-wrap items-center gap-3 border-t border-slate-100 px-4 py-3 first:border-t-0 hover:bg-slate-50/70 transition-colors">
                        <button
                          type="button"
                          onClick={() => toggleSolved(p.id)}
                          aria-label={p.solved ? 'Mark as unsolved' : 'Mark as solved'}
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-all ${
                            p.solved
                              ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                              : 'border-slate-300 bg-white text-transparent hover:border-emerald-500'
                          }`}
                        >
                          <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                            <path
                              fillRule="evenodd"
                              d="M16.704 5.29a1 1 0 010 1.414l-7.25 7.25a1 1 0 01-1.414 0l-3.25-3.25a1 1 0 011.414-1.414l2.543 2.543 6.543-6.543a1 1 0 011.414 0z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </button>

                        <div className="mr-auto min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => setActiveProblemId(p.id)}
                            className="text-left text-sm font-medium text-slate-900 hover:text-blue-700 transition-colors"
                          >
                            <span className={p.solved ? 'line-through decoration-slate-400 text-slate-600' : ''}>
                              {p.title}
                            </span>
                          </button>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className={`badge ${DIFF_CLASS[p.difficulty] || 'bg-slate-100 text-slate-600'}`}>
                              {p.difficulty}
                            </span>
                            <span className={`badge ${ROLE_CLASS[p.roleTag] || 'bg-slate-100 text-slate-600'}`}>
                              {p.roleTag}
                            </span>
                            {p.source && (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-500">
                                {p.source}
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setActiveProblemId(p.id)}
                          className="btn primary btn-sm"
                        >
                          Solve
                        </button>
                      </div>
                    ))}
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

export default function Dashboard() {
  const { data, error } = useGet('/sections');
  const [tab, setTab] = useState('full_mock');
  const [codingMeta, setCodingMeta] = useState({ total: 95, solvedCount: 0, chapters: 13 });
  const [docsCount, setDocsCount] = useState(5);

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

  const chapters = tab === 'full_mock' || tab === 'coding' || tab === 'study_docs' ? [] : (data[tab] || []);
  const chapterMockCount = chapters.reduce((n, ch) => n + ch.mocks.length, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {activeTab.key === 'full_mock'
              ? 'Full Mocks'
              : activeTab.key === 'coding'
                ? 'C++17 Coding Practice Sheet'
                : activeTab.key === 'study_docs'
                  ? 'Study Docs (Videos & PDFs)'
                  : `${activeTab.label} Tests`}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {activeTab.key === 'full_mock' ? BANDS : activeTab.desc}
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-medium text-slate-600">
          <span className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 shadow-xs tabular-nums">
            {activeTab.key === 'full_mock'
              ? `${realFullMocks.length} full ${realFullMocks.length === 1 ? 'mock' : 'mocks'} available`
              : activeTab.key === 'coding'
                ? `${codingMeta.chapters} topics · ${codingMeta.solvedCount}/${codingMeta.total} solved`
                : activeTab.key === 'study_docs'
                  ? `${docsCount} topics · video + PDF`
                  : `${chapters.length} chapters · ${chapterMockCount} tests`}
          </span>
        </div>
      </div>

      {/* 6-Section Switcher */}
      <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xs sm:grid-cols-7">
        {TABS.map(t => {
          const isActive = tab === t.key;
          const count = t.key === 'full_mock'
            ? (data.full_mock?.length ?? 0)
            : t.key === 'coding'
              ? codingMeta.total
              : t.key === 'study_docs'
                ? docsCount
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
      {tab === 'study_docs' ? (
        <StudyDocs onMeta={setDocsCount} />
      ) : tab === 'coding' ? (
        <CodingSheet onMeta={setCodingMeta} />
      ) : tab === 'full_mock' ? (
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
