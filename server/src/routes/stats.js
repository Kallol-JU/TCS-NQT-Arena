import { Router } from 'express';
import { Attempt, User } from '../models.js';
import { SECTIONS, roleFor } from '../config.js';
import { loadMocks } from '../mocks.js';
import { getAttempt } from '../state.js';
const r = Router();

async function completed(filter) {
  for (const a of await Attempt.find({ ...filter, status: 'active' })) await getAttempt(a._id, a.user).catch(() => {});
  return Attempt.find({ ...filter, status: 'completed' }).sort('completedAt').lean();
}
const summary = a => {
  const mcq = SECTIONS.slice(0, 4).reduce((n, s) => n + a.scores[s.key], 0);
  return { attemptNumber: a.attemptNumber, mockId: a.mockId, completedAt: a.completedAt, scores: a.scores, sectionTime: a.sectionTime, mcq, role: roleFor(a.scores) };
};
const perUser = async list => (await User.find().lean()).map(u => ({
  username: u.username, history: list.filter(a => String(a.user) === String(u._id)).map(summary),
}));
r.get('/leaderboard', async (req, res) => {
  const mocks = loadMocks();
  res.json(await perUser((await completed({})).filter(a => mocks.has(a.mockId) && !mocks.get(a.mockId).isSmokeTest)));
});
r.get('/mock/:mockId', async (req, res) => res.json(await perUser(await completed({ mockId: req.params.mockId }))));
export default r;
