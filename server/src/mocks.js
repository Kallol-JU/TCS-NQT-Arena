import fs from 'node:fs';
import { SECTIONS } from './config.js';

const dir = new URL('./data/mocks/', import.meta.url);
const VERBAL_TYPES = new Set(['sentence_completion', 'instruction', 'passage_recall', 'email_writing']);

// Read on each call so new files appear without a restart.
export function loadMocks() {
  const out = new Map();
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
    try {
      const m = JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8'));
      for (const s of SECTIONS) {
        const list = m.sections?.[s.key];
        if (!list?.length || (!m.isSmokeTest && list.length !== s.count)) {
          throw new Error(`${s.key} needs ${s.count} items (got ${list?.length ?? 0})`);
        }
        if (list.some(q => !q.id || /[.$]/.test(q.id))) {
          throw new Error(`${s.key}: ids are required, without "." or "$"`);
        }
        if (s.key === 'verbal' && !m.isSmokeTest) {
          for (const q of list) {
            if (q.type && !VERBAL_TYPES.has(q.type)) {
              throw new Error(`verbal: unknown item type "${q.type}" in ${q.id}`);
            }
          }
        }
        if (s.key === 'coding' && list.some(p => !p.sampleCases?.length || !p.hiddenCases?.length)) {
          throw new Error('coding needs sample and hidden cases');
        }
      }
      out.set(m.id ?? f.slice(0, -5), m);
    } catch (e) {
      console.warn(`Skipping ${f}: ${e.message}`);
    }
  }
  return out;
}

export const publicQuestion = ({
  correctIndex,
  solution,
  hiddenCases,
  referenceSolution,
  referenceAnswer,
  keyPoints,
  ...rest
}) => rest;
