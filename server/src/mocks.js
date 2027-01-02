import fs from 'node:fs';
import { SECTIONS, SUBJECT_CATEGORIES } from './config.js';

const mocksDir = new URL('./data/mocks/', import.meta.url);
const sectionsBase = new URL('./data/sections/', import.meta.url);
const VERBAL_TYPES = new Set(['sentence_completion', 'instruction', 'passage_recall', 'email_writing']);

export function sectionsFor(mock) {
  if (mock?.isSectional && mock.sectionConfig) {
    return [mock.sectionConfig];
  }
  return SECTIONS;
}

function validateSectionItems(secKey, list, { strictCount = false } = {}) {
  if (!list?.length) throw new Error(`${secKey} needs at least 1 item`);
  if (strictCount) {
    const def = SECTIONS.find(s => s.key === secKey);
    if (def && list.length !== def.count) {
      throw new Error(`${secKey} needs ${def.count} items (got ${list.length})`);
    }
  }
  if (list.some(q => !q.id || /[.$]/.test(q.id))) {
    throw new Error(`${secKey}: ids are required, without "." or "$"`);
  }
  if (secKey === 'verbal' && strictCount) {
    for (const q of list) {
      if (q.type && !VERBAL_TYPES.has(q.type)) {
        throw new Error(`verbal: unknown item type "${q.type}" in ${q.id}`);
      }
    }
  }
  if (secKey === 'coding' && list.some(p => !p.sampleCases?.length || !p.hiddenCases?.length)) {
    throw new Error('coding needs sample and hidden cases');
  }
}

// Read on each call so new files appear without a restart.
export function loadMocks() {
  const out = new Map();

  // 1. Full mocks (server/src/data/mocks/*.json)
  if (fs.existsSync(mocksDir)) {
    for (const f of fs.readdirSync(mocksDir).filter(f => f.endsWith('.json')).sort()) {
      try {
        const m = JSON.parse(fs.readFileSync(new URL(f, mocksDir), 'utf8'));
        for (const s of SECTIONS) {
          validateSectionItems(s.key, m.sections?.[s.key], { strictCount: !m.isSmokeTest });
        }
        out.set(m.id ?? f.slice(0, -5), { ...m, category: 'full_mock', isSectional: false });
      } catch (e) {
        console.warn(`Skipping ${f}: ${e.message}`);
      }
    }
  }

  // 2. Chapter-wise sectional mocks (server/src/data/sections/<category>/*.json)
  for (const cat of SUBJECT_CATEGORIES) {
    const catDir = new URL(`${cat}/`, sectionsBase);
    if (!fs.existsSync(catDir)) continue;
    for (const f of fs.readdirSync(catDir).filter(f => f.endsWith('.json')).sort()) {
      try {
        const m = JSON.parse(fs.readFileSync(new URL(f, catDir), 'utf8'));
        const secKey = m.sectionKey || (cat === 'aptitude' ? 'numerical' : cat);
        const list = m.sections?.[secKey];
        validateSectionItems(secKey, list, { strictCount: false });
        const sectionConfig = {
          key: secKey,
          count: list.length,
          seconds: m.durationSec || (m.durationMin ? m.durationMin * 60 : list.length * 60),
          calculatorEnabled: Boolean(m.calculatorEnabled ?? secKey === 'numerical'),
          perItemTimed: Boolean(m.perItemTimed),
        };
        const id = m.id ?? `${cat}-${f.slice(0, -5)}`;
        out.set(id, {
          ...m,
          id,
          category: cat,
          chapter: m.chapter || 'General',
          chapterOrder: m.chapterOrder ?? 999,
          mockNumber: m.mockNumber ?? 1,
          isSectional: true,
          sectionConfig,
        });
      } catch (e) {
        console.warn(`Skipping sections/${cat}/${f}: ${e.message}`);
      }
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

// Sectional practice tests allow viewing Detailed Solution & Trick inside the test.
export const practiceQuestion = q => q;
