import { Router } from 'express';
import { Attempt } from '../models.js';
import { LANGUAGES, MAX_ATTEMPTS_PER_MOCK } from '../config.js';
import { loadMocks, sectionsFor } from '../mocks.js';
import { getAttempt, lockSection, view } from '../state.js';
import { fail } from '../auth.js';

const r = Router();

r.post('/start', async (req, res) => {
  const { mockId } = req.body;
  if (!loadMocks().has(mockId)) fail(404, 'Mock not found');
  const key = { user: req.userId, mockId };
  for (const x of await Attempt.find({ ...key, status: 'active' })) await getAttempt(x._id, req.userId);
  let a = await Attempt.findOne({ ...key, status: 'active' });
  if (!a) {
    const used = await Attempt.countDocuments(key);
    if (MAX_ATTEMPTS_PER_MOCK != null && used >= MAX_ATTEMPTS_PER_MOCK) fail(409, 'No attempts remaining for this mock');
    a = await Attempt.create({ ...key, attemptNumber: used + 1 });
  }
  res.json(view(await getAttempt(a._id, req.userId)));
});

r.get('/:id', async (req, res) => res.json(view(await getAttempt(req.params.id, req.userId))));

function active(a, mock, sectionIndex) {
  if (a.status !== 'active' || a.currentSectionIndex !== sectionIndex) fail(409, 'Section is locked');
  return sectionsFor(mock)[sectionIndex];
}

r.put('/:id/answer', async (req, res) => {
  const { a, mock } = await getAttempt(req.params.id, req.userId);
  const { sectionIndex, questionId, selected = null, marked = false, text, timeSpentSec = 0 } = req.body;
  const s = active(a, mock, sectionIndex);
  const q = s.key !== 'coding' && mock.sections[s.key].find(item => item.id === questionId);
  if (!q) fail(400, 'Invalid question');

  const isWritten = q.type === 'passage_recall' || q.type === 'email_writing';
  const isInstruction = q.type === 'instruction';

  if (isWritten) {
    if (text !== undefined && (typeof text !== 'string' || text.length > 10000)) {
      fail(400, 'Invalid text response');
    }
  } else if (!isInstruction) {
    if (selected !== null && !(Number.isInteger(selected) && selected >= 0 && selected < q.options.length)) {
      fail(400, 'Invalid answer');
    }
  }

  const k = `${s.key}:${questionId}`;
  const prev = a.answers[k] ?? {};
  const time = Math.min(s.seconds, (prev.timeSpentSec ?? 0) + Math.max(0, Number(timeSpentSec) || 0));

  if (isWritten) {
    a.answers = { ...a.answers, [k]: { selected: null, marked: !!marked, text: text ?? prev.text ?? '', timeSpentSec: time } };
  } else if (isInstruction) {
    a.answers = { ...a.answers, [k]: { selected: null, marked: false, seen: true, timeSpentSec: time } };
  } else {
    a.answers = { ...a.answers, [k]: { selected, marked: !!marked, timeSpentSec: time } };
  }
  await a.save();
  res.json({ ok: true });
});

r.put('/:id/code', async (req, res) => {
  const { a, mock } = await getAttempt(req.params.id, req.userId);
  const { sectionIndex, problemId, language, source } = req.body;
  if (
    active(a, mock, sectionIndex).key !== 'coding' ||
    !mock.sections.coding.some(p => p.id === problemId) ||
    !Object.hasOwn(LANGUAGES, language) ||
    typeof source !== 'string' ||
    source.length > 50000
  ) {
    fail(400, 'Invalid code');
  }
  a.code = { ...a.code, [problemId]: { language, source } };
  await a.save();
  res.json({ ok: true });
});

// sectionIndex stops a double click or timer race from skipping a section.
r.post('/:id/advance-section', async (req, res) => {
  const ctx = await getAttempt(req.params.id, req.userId);
  if (ctx.a.status === 'active' && ctx.a.currentSectionIndex === req.body.sectionIndex) {
    lockSection(ctx.a, ctx.mock, new Date());
    await ctx.a.save();
  }
  res.json(view(ctx));
});

export default r;
