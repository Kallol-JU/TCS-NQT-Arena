import { SECTIONS, GRACE_MS } from './config.js';
import { Attempt } from './models.js';
import { loadMocks, publicQuestion } from './mocks.js';
import { fail } from './auth.js';

export const isAutoScoredMcq = q => q.type !== 'instruction' && q.type !== 'passage_recall' && q.type !== 'email_writing' && Array.isArray(q.options);

export function lockSection(a, mock, at) {
  const s = SECTIONS[a.currentSectionIndex];
  const score = s.key === 'coding'
    ? mock.sections.coding.filter(p => a.verdicts[p.id]?.fullyPassed).length
    : mock.sections[s.key].filter(q => isAutoScoredMcq(q) && a.answers[`${s.key}:${q.id}`]?.selected === q.correctIndex).length;
  a.scores = { ...a.scores, [s.key]: score };
  a.sectionTime = { ...a.sectionTime, [s.key]: Math.min(s.seconds, Math.round((at - a.sectionStartedAt) / 1000)) };
  if (a.currentSectionIndex === SECTIONS.length - 1) {
    a.status = 'completed';
    a.completedAt = at;
  } else {
    a.currentSectionIndex += 1;
    a.sectionStartedAt = at;
  }
}

// Loads the caller's attempt and applies any expired timers (also covers closed tabs).
export async function getAttempt(id, userId) {
  const a = await Attempt.findOne({ _id: id, user: userId });
  if (!a) fail(404, 'Attempt not found');
  const mock = loadMocks().get(a.mockId) ?? fail(500, 'Mock file missing or invalid');
  while (a.status === 'active') {
    const end = a.sectionStartedAt.getTime() + SECTIONS[a.currentSectionIndex].seconds * 1000;
    if (Date.now() <= end + GRACE_MS) break;
    lockSection(a, mock, new Date(end));
  }
  if (a.isModified()) await a.save();
  return { a, mock };
}

export function view({ a, mock }) {
  const base = { ...a.toObject(), mockTitle: mock.title, serverNow: new Date() };
  if (a.status === 'completed') return { ...base, mock };
  const s = SECTIONS[a.currentSectionIndex];
  const mine = o => Object.fromEntries(Object.entries(o).filter(([k]) => k.startsWith(`${s.key}:`)));
  return {
    ...base,
    scores: undefined,
    answers: mine(a.answers),
    section: s,
    questions: mock.sections[s.key].map(publicQuestion),
  };
}
