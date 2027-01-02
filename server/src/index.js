import './config.js';
import fs from 'node:fs';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User, Attempt, StudyResource } from './models.js';
import { auth, fail } from './auth.js';
import { loadMocks } from './mocks.js';
import { getAttempt } from './state.js';
import { execute } from './judgeService.js';
import { MAX_ATTEMPTS_PER_MOCK, SUBJECT_CATEGORIES } from './config.js';
import attempts from './routes/attempts.js';
import compiler from './routes/compiler.js';
import stats from './routes/stats.js';

const codingSheetPath = new URL('./data/coding/problems.json', import.meta.url);
function loadCodingSheet() {
  if (!fs.existsSync(codingSheetPath)) return [];
  return JSON.parse(fs.readFileSync(codingSheetPath, 'utf8'));
}

const resourcesSeedPath = new URL('./data/resources/seed.json', import.meta.url);
async function seedStudyResourcesIfEmpty() {
  const count = await StudyResource.countDocuments();
  if (count === 0 && fs.existsSync(resourcesSeedPath)) {
    const seed = JSON.parse(fs.readFileSync(resourcesSeedPath, 'utf8'));
    if (Array.isArray(seed) && seed.length) {
      await StudyResource.insertMany(seed);
      console.log(`Seeded ${seed.length} Study Docs topics from NQT doc.`);
    }
  }
}

const SOURCE_DOC_URL = 'https://docs.google.com/document/d/1j1HY1bMdfHsUzHowDHddz28p73-HuB-4IyEvEqvShK8/edit?tab=t.0';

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

function formatMockEntry(id, m, list, reqUserId) {
  const all = list.filter(a => a.mockId === id && a.user);
  const used = all.filter(a => String(a.user._id) === reqUserId).length;
  return {
    id,
    title: m.title,
    category: m.category || 'full_mock',
    chapter: m.chapter || null,
    chapterOrder: m.chapterOrder ?? 999,
    mockNumber: m.mockNumber ?? 1,
    isSectional: Boolean(m.isSectional),
    sectionConfig: m.sectionConfig || null,
    isSmokeTest: !!m.isSmokeTest,
    used,
    remaining: MAX_ATTEMPTS_PER_MOCK == null ? null : Math.max(0, MAX_ATTEMPTS_PER_MOCK - used),
    max: MAX_ATTEMPTS_PER_MOCK,
    attempts: all.map(a => ({
      username: a.user.username,
      mine: String(a.user._id) === reqUserId,
      attemptId: String(a.user._id) === reqUserId ? a._id : undefined,
      attemptNumber: a.attemptNumber,
      status: a.status,
      startedAt: a.createdAt,
      completedAt: a.completedAt,
      scores: a.status === 'completed' ? a.scores : null,
    })),
  };
}

app.get('/api/mocks', async (req, res) => {
  for (const x of await Attempt.find({ status: 'active' })) await getAttempt(x._id, x.user).catch(() => {});
  const list = await Attempt.find().populate('user', 'username').sort('attemptNumber').lean();
  const fullMocks = [...loadMocks()].filter(([, m]) => !m.isSectional);
  res.json(fullMocks.map(([id, m]) => formatMockEntry(id, m, list, req.userId)));
});

app.get('/api/sections', async (req, res) => {
  for (const x of await Attempt.find({ status: 'active' })) await getAttempt(x._id, x.user).catch(() => {});
  const list = await Attempt.find().populate('user', 'username').sort('attemptNumber').lean();
  const allMocks = [...loadMocks()];

  const grouped = {};
  for (const cat of SUBJECT_CATEGORIES) {
    const items = allMocks
      .filter(([, m]) => m.isSectional && m.category === cat)
      .map(([id, m]) => formatMockEntry(id, m, list, req.userId))
      .sort((a, b) => a.chapterOrder - b.chapterOrder || a.mockNumber - b.mockNumber || a.title.localeCompare(b.title));

    const chapterMap = new Map();
    for (const item of items) {
      const ch = item.chapter || 'General';
      if (!chapterMap.has(ch)) chapterMap.set(ch, { name: ch, order: item.chapterOrder, mocks: [] });
      chapterMap.get(ch).mocks.push(item);
    }

    grouped[cat] = [...chapterMap.values()].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  }

  res.json({
    full_mock: allMocks.filter(([, m]) => !m.isSectional).map(([id, m]) => formatMockEntry(id, m, list, req.userId)),
    ...grouped,
  });
});

// Coding Practice Sheet (individual problems + persistent checkmark toggle + C++ compiler runner)
app.get('/api/coding', async (req, res) => {
  const problems = loadCodingSheet();
  const user = await User.findById(req.userId).select('solvedCoding').lean();
  const solvedSet = new Set(user?.solvedCoding || []);

  const chapterMap = new Map();
  for (const p of problems) {
    const ch = p.chapter || 'General';
    if (!chapterMap.has(ch)) {
      chapterMap.set(ch, { name: ch, order: p.chapterOrder ?? 999, problems: [] });
    }
    chapterMap.get(ch).problems.push({ ...p, solved: solvedSet.has(p.id) });
  }
  const chapters = [...chapterMap.values()].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));

  res.json({
    total: problems.length,
    solvedCount: problems.filter(p => solvedSet.has(p.id)).length,
    solvedIds: [...solvedSet],
    chapters,
  });
});

app.post('/api/coding/:problemId/toggle', async (req, res) => {
  const { problemId } = req.params;
  if (!problemId || /[.$]/.test(problemId)) fail(400, 'Invalid problem id');
  const user = await User.findById(req.userId).select('solvedCoding');
  if (!user) fail(404, 'User not found');
  const set = new Set(user.solvedCoding || []);
  let solved;
  if (set.has(problemId)) {
    set.delete(problemId);
    solved = false;
  } else {
    set.add(problemId);
    solved = true;
  }
  user.solvedCoding = [...set];
  await user.save();
  res.json({ solved, solvedIds: user.solvedCoding, solvedCount: user.solvedCoding.length });
});

app.post('/api/coding/:problemId/run', async (req, res) => {
  const { problemId } = req.params;
  const { source, customStdin } = req.body || {};
  if (typeof source !== 'string' || !source.trim() || source.length > 50000) {
    fail(400, 'Please write valid C++ source code (max 50 KB).');
  }
  const problem = loadCodingSheet().find(p => p.id === problemId);
  if (!problem) fail(404, 'Problem not found');
  const results = [];
  for (const c of problem.sampleCases || []) {
    results.push(await execute('cpp', source, c.input, c.output));
  }
  const custom = typeof customStdin === 'string' && customStdin.length > 0
    ? await execute('cpp', source, customStdin)
    : null;
  res.json({ results, custom });
});

// Study Docs (topic-wise YouTube videos + Drive PDFs + notes)
const cleanLinks = arr =>
  Array.isArray(arr)
    ? arr
        .map(x => ({ label: String(x?.label || '').trim(), url: String(x?.url || '').trim() }))
        .filter(x => x.url && /^https?:\/\//i.test(x.url))
    : [];

app.get('/api/resources', async (req, res) => {
  const items = await StudyResource.find().sort({ section: 1, order: 1, createdAt: 1 }).lean();
  res.json({ sourceDocUrl: SOURCE_DOC_URL, items });
});

app.post('/api/resources', async (req, res) => {
  const { section, topic, notes, order, videos, pdfs } = req.body || {};
  if (!String(topic || '').trim()) fail(400, 'Topic title is required');
  const doc = await StudyResource.create({
    section: String(section || 'aptitude'),
    topic: String(topic).trim(),
    notes: String(notes || '').trim(),
    order: Number.isFinite(Number(order)) ? Number(order) : 99,
    videos: cleanLinks(videos),
    pdfs: cleanLinks(pdfs),
  });
  res.status(201).json(doc);
});

app.put('/api/resources/:id', async (req, res) => {
  const { section, topic, notes, order, videos, pdfs } = req.body || {};
  if (!String(topic || '').trim()) fail(400, 'Topic title is required');
  const doc = await StudyResource.findByIdAndUpdate(
    req.params.id,
    {
      section: String(section || 'aptitude'),
      topic: String(topic).trim(),
      notes: String(notes || '').trim(),
      order: Number.isFinite(Number(order)) ? Number(order) : 99,
      videos: cleanLinks(videos),
      pdfs: cleanLinks(pdfs),
    },
    { new: true },
  );
  if (!doc) fail(404, 'Resource not found');
  res.json(doc);
});

app.delete('/api/resources/:id', async (req, res) => {
  const doc = await StudyResource.findByIdAndDelete(req.params.id);
  if (!doc) fail(404, 'Resource not found');
  res.json({ deleted: true });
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
await seedStudyResourcesIfEmpty();
const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`API on ${port}`));
