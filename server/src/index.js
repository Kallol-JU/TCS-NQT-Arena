import './config.js';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User, Attempt } from './models.js';
import { auth, fail } from './auth.js';
import { loadMocks } from './mocks.js';
import { getAttempt } from './state.js';
import { MAX_ATTEMPTS_PER_MOCK } from './config.js';
import attempts from './routes/attempts.js';
import compiler from './routes/compiler.js';
import stats from './routes/stats.js';

const app = express();
app.use(cors({ origin: ['http://localhost:5173', process.env.CLIENT_URL].filter(Boolean) }));
app.use(express.json({ limit: '200kb' }));
app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  const u = await User.findOne({ username: String(username) });
  if (!u || !await bcrypt.compare(String(password), u.passwordHash)) fail(401, 'Invalid credentials');
  res.json({ token: jwt.sign({ id: u.id }, process.env.JWT_SECRET, { expiresIn: '7d' }), user: { id: u.id, username: u.username } });
});
app.use('/api', auth);
app.get('/api/auth/me', async (req, res) => res.json(await User.findById(req.userId).select('username')));
app.get('/api/mocks', async (req, res) => {
  for (const x of await Attempt.find({ status: 'active' })) await getAttempt(x._id, x.user).catch(() => {});
  const list = await Attempt.find().populate('user', 'username').sort('attemptNumber').lean();
  res.json([...loadMocks()].map(([id, m]) => {
    const all = list.filter(a => a.mockId === id && a.user);
    const used = all.filter(a => String(a.user._id) === req.userId).length;
    return {
      id, title: m.title, isSmokeTest: !!m.isSmokeTest, used, remaining: MAX_ATTEMPTS_PER_MOCK == null ? null : Math.max(0, MAX_ATTEMPTS_PER_MOCK - used), max: MAX_ATTEMPTS_PER_MOCK,
      attempts: all.map(a => ({
        username: a.user.username, mine: String(a.user._id) === req.userId, attemptId: String(a.user._id) === req.userId ? a._id : undefined,
        attemptNumber: a.attemptNumber, status: a.status, startedAt: a.createdAt, completedAt: a.completedAt,
        scores: a.status === 'completed' ? a.scores : null,
      })),
    };
  }));
});
app.use('/api/attempts', attempts);
app.use('/api/compiler', compiler);
app.use('/api/stats', stats);
app.use((err, req, res, next) => {
  const status = err.status ?? (err.name === 'VersionError' || err.code === 11000 ? 409 : err.name === 'CastError' ? 400 : 500);
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Server error' : err.message });
});
await mongoose.connect(process.env.MONGODB_URI);
await Attempt.updateMany({ attemptNumber: { $exists: false } }, { attemptNumber: 1 });
await Attempt.syncIndexes(); // drops the old one-attempt index
const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`API on ${port}`));
