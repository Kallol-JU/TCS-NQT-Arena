import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import { api, message } from '../lib';
import QuestionPalette from './QuestionPalette';
const LANGS = { c: ['C', 'c'], cpp: ['C++', 'cpp'], java: ['Java', 'java'], python: ['Python 3', 'python'] };
const OPTIONS = { quickSuggestions: false, suggestOnTriggerCharacters: false, parameterHints: { enabled: false }, tabCompletion: 'off', inlineSuggest: { enabled: false }, wordBasedSuggestions: 'off', acceptSuggestionOnEnter: 'off', snippetSuggestions: 'none', hover: { enabled: false }, minimap: { enabled: false }, bracketPairColorization: { enabled: false }, lineNumbers: 'on', tabSize: 4, fontSize: 14, automaticLayout: true };
const same = (a, b) => a && b && a.language === b.language && a.source === b.source;
const label = r => r.passed ? 'Passed' : /compil/i.test(r.status) ? 'Compile Error' : r.status === 'Accepted' ? 'Wrong Answer' : /runtime/i.test(r.status) ? 'Runtime Error' : r.status;
const Block = ({ h, t }) => <><h3 className="mt-3 font-bold">{h}</h3><pre className="whitespace-pre-wrap font-sans">{t}</pre></>;
const Result = ({ r, name }) => <div className="mb-2"><b className={r.passed === false ? 'text-red-700' : 'text-green-700'}>{name}: {r.passed == null ? r.status : label(r)}</b>
  <pre className="whitespace-pre-wrap">{r.compileOutput || r.stderr}{r.stdout && `Output:\n${r.stdout}`}</pre><small>Time {r.time ?? '-'} s, memory {r.memory ?? '-'} KB</small></div>;

export default forwardRef(function CodingEditor({ attempt }, ref) {
  const problems = attempt.questions, key = p => `code:${attempt._id}:${p.id}`;
  const [i, setI] = useState(0), p = problems[i];
  const [codes, setCodes] = useState(() => Object.fromEntries(problems.map(p => {
    let local; try { local = JSON.parse(localStorage.getItem(key(p))); } catch { /* ignore */ }
    return [p.id, local ?? attempt.code[p.id] ?? { language: 'c', source: '' }];
  })));
  const [verdicts, setVerdicts] = useState(attempt.verdicts);
  const [custom, setCustom] = useState(false), [stdin, setStdin] = useState(''), [out, setOut] = useState(null), [busy, setBusy] = useState(false);
  const latest = useRef(); latest.current = { codes, verdicts };
  const saved = useRef({ ...attempt.code }), flushing = useRef();
  const body = p => ({ attemptId: attempt._id, sectionIndex: attempt.currentSectionIndex, problemId: p.id, ...latest.current.codes[p.id] });
  const edit = patch => {
    const next = { ...codes[p.id], ...patch };
    setCodes({ ...codes, [p.id]: next });
    try { localStorage.setItem(key(p), JSON.stringify(next)); } catch { /* storage full */ }
  };
  const save = async () => {
    try {
      for (const p of problems) {
        const c = latest.current.codes[p.id];
        if (!c.source || same(c, saved.current[p.id])) continue;
        await api.put(`/attempts/${attempt._id}/code`, body(p)); saved.current[p.id] = c;
      }
    } catch (e) { setOut({ error: `Autosave failed: ${message(e)}` }); }
  };
  const submit = async (p, auto) => {
    const c = latest.current.codes[p.id];
    const { data } = await api.post('/compiler/submit', { ...body(p), auto });
    if (!data.kept) setVerdicts(v => ({ ...v, [p.id]: { ...data, ...c } }));
    return data;
  };
  useImperativeHandle(ref, () => ({
    // Saves, then submits every draft that differs from its last verdict.
    flush() {
      return flushing.current ??= (async () => {
        await save();
        await Promise.all(problems.map(async p => {
          const c = latest.current.codes[p.id];
          if (c.source.trim() && !same(c, latest.current.verdicts[p.id])) await submit(p, true).catch(e => setOut({ error: message(e) }));
        }));
      })().finally(() => { flushing.current = null; });
    },
  }));
  useEffect(() => { const id = setInterval(save, 30000); return () => clearInterval(id); }, []);
  const act = async kind => {
    setBusy(true); setOut({ info: 'Running…' });
    try {
      if (kind === 'run') setOut((await api.post('/compiler/run', { ...body(p), customStdin: custom ? stdin : undefined })).data);
      else setOut({ verdict: await submit(p) });
    } catch (e) { setOut({ error: message(e) }); }
    setBusy(false);
  };
  return <div className="flex min-h-0 flex-1 flex-col bg-white">
    <div className="flex gap-1 border-b border-[#999] p-1">{problems.map((q, n) => <button key={q.id} className={`btn ${n === i ? 'primary' : ''}`} disabled={busy} onClick={() => { setI(n); setOut(null); }}>Q{n + 1}</button>)}</div>
    <div className="grid min-h-0 flex-1 grid-cols-[2fr_3fr_9rem]">
      <div className="overflow-auto border-r border-[#999] p-4 text-sm"><h2 className="text-lg font-bold">{p.title}</h2>
        <Block h="Problem Description" t={p.statement} /><Block h="Input Format" t={p.inputFormat} /><Block h="Output Format" t={p.outputFormat} /><Block h="Constraints" t={p.constraints} />
        <h3 className="mt-3 font-bold">Sample Test Cases</h3>{p.sampleCases.map((c, n) => <pre key={n} className="mb-2 whitespace-pre-wrap border border-[#999] bg-[#f5f5f5] p-2">{`Input:\n${c.input}\nOutput:\n${c.output}`}</pre>)}</div>
      <div className="flex min-h-0 min-w-0 flex-col">
        <div className="flex flex-wrap items-center gap-3 border-b border-[#999] p-2">
          <select className="field" value={codes[p.id].language} disabled={busy} onChange={e => edit({ language: e.target.value })}>{Object.entries(LANGS).map(([k, [n]]) => <option key={k} value={k}>{n}</option>)}</select>
          <span className="text-xs text-gray-600">Output must match expected format exactly. Do not print extra prompts.</span></div>
        <div className="min-h-0 flex-1"><Editor theme="vs" path={p.id} language={LANGS[codes[p.id].language][1]} value={codes[p.id].source} onChange={v => edit({ source: v ?? '' })} options={OPTIONS} /></div>
        <div className="h-52 overflow-auto border-t border-[#999] bg-[#f5f5f5] p-2 text-sm">
          <div className="flex flex-wrap items-center gap-2"><label className="mr-auto"><input type="checkbox" checked={custom} onChange={e => setCustom(e.target.checked)} /> Use Custom Input</label>
            <button className="btn" disabled={busy} onClick={() => act('run')}>Compile & Run</button><button className="btn primary" disabled={busy} onClick={() => act('submit')}>Submit Code</button></div>
          {custom && <textarea className="field mt-2 w-full" rows="2" value={stdin} onChange={e => setStdin(e.target.value)} />}
          <p>{out?.info}<span className="text-red-700">{out?.error}</span></p>
          {out?.results?.map((r, n) => <Result key={n} r={r} name={`Public Test Case ${n + 1}`} />)}
          {out?.custom && <Result r={out.custom} name="Custom Input" />}
          {out?.verdict && <b>{out.verdict.fullyPassed ? 'Passed' : out.verdict.error}. Private Test Cases: {out.verdict.passed}/{out.verdict.total} Passed</b>}
        </div>
      </div>
      <QuestionPalette current={i} onPick={n => !busy && setI(n)} label={n => `Q${n + 1}`}
        states={problems.map(q => verdicts[q.id] ? 'answered' : codes[q.id].source ? 'unanswered' : 'unvisited')} />
    </div>
  </div>;
});
