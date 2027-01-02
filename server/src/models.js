import mongoose from 'mongoose';
const { Schema, model } = mongoose;
export const User = model('User', new Schema({
  username: { type: String, unique: true },
  passwordHash: String,
  solvedCoding: { type: [String], default: [] },
}));
const attempt = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  mockId: { type: String, required: true },
  attemptNumber: { type: Number, default: 1 },
  status: { type: String, default: 'active' },
  currentSectionIndex: { type: Number, default: 0 },
  sectionStartedAt: { type: Date, default: Date.now },
  completedAt: Date,
  answers: { type: Object, default: {} },   // "section:qid" -> {selected, marked, timeSpentSec}
  code: { type: Object, default: {} },      // problemId -> {language, source}
  verdicts: { type: Object, default: {} },  // problemId -> {passed, total, fullyPassed, language, source}
  scores: { type: Object, default: {} },
  sectionTime: { type: Object, default: {} },
}, { minimize: false, optimisticConcurrency: true, timestamps: true });
attempt.index({ user: 1, mockId: 1, attemptNumber: 1 }, { unique: true });
export const Attempt = model('Attempt', attempt);

const linkSchema = new Schema({
  label: { type: String, default: '' },
  url: { type: String, required: true },
}, { _id: false });

const studyResource = new Schema({
  section: { type: String, required: true, default: 'aptitude' }, // reasoning | aptitude | verbal | advanced_qr | coding
  topic: { type: String, required: true },
  notes: { type: String, default: '' },
  order: { type: Number, default: 99 },
  videos: { type: [linkSchema], default: [] },
  pdfs: { type: [linkSchema], default: [] },
}, { timestamps: true });
export const StudyResource = model('StudyResource', studyResource);
