import { Router } from 'express';
import { Attempt } from '../models.js';
import { SECTIONS, LANGUAGES } from '../config.js';
import { getAttempt } from '../state.js';
import { execute } from '../judgeService.js';
import { fail } from '../auth.js';
const r = Router();

async function context(req) {
  const { attemptId, problemId, language, source } = req.body;
  const { a, mock } = await getAttempt(attemptId, req.userId);
  const problem = mock.sections.coding.find(p => p.id === problemId);
  if (a.status !== 'active' || SECTIONS[a.currentSectionIndex].key !== 'coding') fail(409, 'Coding section is not active');
  if (!problem || !Object.hasOwn(LANGUAGES, language) || typeof source !== 'string' || source.length > 50000) fail(400, 'Invalid request');
  return { a, problem, language, source };
}
r.post('/run', async (req, res) => {
  const { problem, language, source } = await context(req);
  const results = [];
  for (const c of problem.sampleCases) results.push(await execute(language, source, c.input, c.output));
  const { customStdin } = req.body;
  res.json({ results, custom: typeof customStdin === 'string' ? await execute(language, source, customStdin) : null });
});
r.post('/submit', async (req, res) => {
  const { a, problem, language, source } = await context(req);
  const cases = [];
  let error = null; // status only, never output
  for (const c of problem.hiddenCases) {
    const x = await execute(language, source, c.input, c.output);
    cases.push(x.passed);
    if (!x.passed) error ??= x.status === 'Accepted' ? 'Wrong Answer' : x.status;
  }
  const passed = cases.filter(Boolean).length;
  const verdict = { passed, total: cases.length, fullyPassed: passed === cases.length };
  // An automatic draft submit never replaces a better verdict.
  if (req.body.auto && a.verdicts[problem.id]?.passed > passed) return res.json({ ...a.verdicts[problem.id], kept: true, source: undefined });
  // Atomic: autosaves made while judging don't conflict, and a locked section rejects the write.
  const saved = await Attempt.updateOne(
    { _id: a._id, status: 'active', currentSectionIndex: a.currentSectionIndex },
    { $set: { [`code.${problem.id}`]: { language, source }, [`verdicts.${problem.id}`]: { ...verdict, language, source } }, $inc: { __v: 1 } });
  if (!saved.modifiedCount) fail(409, 'Section ended before judging finished');
  res.json({ ...verdict, cases, error });
});
export default r;
