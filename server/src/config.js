import 'dotenv/config';
if (!process.env.JWT_SECRET) throw new Error('Set JWT_SECRET in .env');
const s = (key, count, seconds, calculatorEnabled = false, extra = {}) => ({ key, count, seconds, calculatorEnabled, ...extra });

// Updated TCS NQT pattern:
// - numerical: 20 MCQs, 25 min (1500s), calculator ON
// - verbal: 31 items (20 Sentence Completion x 25s + 1 Instruction x 25s + 8 Passage Recall [4+4] x 120s + 1 Instruction x 15s + 1 Email Writing x 540s) = 2040s (34 min)
// - reasoning: 20 MCQs, 25 min (1500s)
// - advanced_qr: 15 MCQs, 25 min (1500s), calculator ON
// - coding: 2 problems, 90 min (5400s) — unchanged
export const SECTIONS = [
  s('numerical', 20, 25 * 60, true),
  s('verbal', 31, 20 * 25 + 25 + 8 * 120 + 15 + 540, false, { perItemTimed: true, mcqCount: 20 }),
  s('reasoning', 20, 25 * 60),
  s('advanced_qr', 15, 25 * 60, true),
  s('coding', 2, 90 * 60),
];

export const SECTION_CATEGORIES = [
  { key: 'full_mock', label: 'Full Mock' },
  { key: 'aptitude', label: 'Aptitude' },
  { key: 'verbal', label: 'Verbal' },
  { key: 'reasoning', label: 'Reasoning' },
  { key: 'advanced_qr', label: 'Advanced Q&R' },
  { key: 'coding', label: 'Coding' },
];

export const SUBJECT_CATEGORIES = ['aptitude', 'verbal', 'reasoning', 'advanced_qr', 'coding'];

export const MCQ_SECTIONS = ['numerical', 'verbal', 'reasoning', 'advanced_qr'];
export const TOTAL_MCQ_COUNT = 20 + 20 + 20 + 15; // 75 auto-graded MCQs
export const TOTAL_DURATION_MIN = Math.round(SECTIONS.reduce((n, sec) => n + sec.seconds, 0) / 60); // 199 min

export const GRACE_MS = 3000;
export const LANGUAGES = { c: 103, cpp: 105, java: 91, python: 113 };
export const MAX_ATTEMPTS_PER_MOCK = null; // null = unlimited attempts

export function roleFor(x) {
  const meets = (n, v, r, a, c) =>
    x.numerical >= n && x.verbal >= v && x.reasoning >= r && x.advanced_qr >= a && x.coding >= c;
  return meets(17, 17, 17, 11, 2)
    ? 'Prime'
    : meets(15, 15, 15, 8, 1)
      ? 'Digital'
      : meets(12, 12, 12, 0, 0)
        ? 'Ninja'
        : 'Not qualified';
}
