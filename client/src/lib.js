import axios from 'axios';
import { useEffect, useState } from 'react';

export const api = axios.create({ baseURL: `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api` });
api.interceptors.request.use(c => {
  const t = localStorage.getItem('token');
  if (t) c.headers.Authorization = `Bearer ${t}`;
  return c;
});
api.interceptors.response.use(r => r, e => {
  if (e.response?.status === 401 && location.pathname !== '/login') {
    localStorage.removeItem('token');
    location.assign('/login');
  }
  return Promise.reject(e);
});

export const message = e => e.response?.data?.error ?? e.message;

export function useGet(url) {
  const [s, set] = useState({});
  useEffect(() => {
    let on = true;
    set({});
    api.get(url).then(
      r => on && set({ data: r.data }),
      e => on && set({ error: message(e) }),
    );
    return () => { on = false; };
  }, [url]);
  return s;
}

export const NAMES = {
  numerical: 'Numerical',
  verbal: 'Verbal',
  reasoning: 'Reasoning',
  advanced_qr: 'Advanced Q&R',
  coding: 'Coding',
};

export const FULL_NAMES = {
  numerical: 'Numerical Ability',
  verbal: 'Verbal Ability',
  reasoning: 'Reasoning Ability',
  advanced_qr: 'Advanced Quantitative & Reasoning',
  coding: 'Advanced Coding',
};

export const VERBAL_SUB_LABELS = {
  sentence_completion: 'Sentence Completion',
  instruction: 'Instruction',
  passage_recall: 'Passage Recall',
  email_writing: 'Email Writing',
};

export const TOTAL_MCQ = 75; // 20 Num + 20 Verbal SC + 20 Reasoning + 15 Adv Q&R
export const TOTAL_DURATION_MIN = 199; // 25 + 34 + 25 + 25 + 90

export const PRIME_TARGETS = {
  numerical: 17,
  verbal: 17,
  reasoning: 17,
  advanced_qr: 11,
  coding: 2,
};

export const SECTION_MCQ_MAX = {
  numerical: 20,
  verbal: 20,
  reasoning: 20,
  advanced_qr: 15,
  coding: 2,
};

export function role(x) {
  const m = (n, v, r, a, c) =>
    x.numerical >= n && x.verbal >= v && x.reasoning >= r && x.advanced_qr >= a && x.coding >= c;
  return m(17, 17, 17, 11, 2)
    ? 'Prime'
    : m(15, 15, 15, 8, 1)
      ? 'Digital'
      : m(12, 12, 12, 0, 0)
        ? 'Ninja'
        : 'Not qualified';
}

export function roleClass(label) {
  if (label === 'Prime') return 'bg-indigo-50 text-indigo-700 ring-indigo-600/20';
  if (label === 'Digital') return 'bg-emerald-50 text-emerald-700 ring-emerald-600/20';
  if (label === 'Ninja') return 'bg-sky-50 text-sky-700 ring-sky-600/20';
  return 'bg-slate-100 text-slate-600 ring-slate-500/20';
}

export const mcq = s => s.numerical + s.verbal + s.reasoning + s.advanced_qr;
export const BANDS = 'Ninja: Num 12, Verbal 12, Reasoning 12 · Digital: 15, 15, 15, Adv 8, 1 code · Prime: 17, 17, 17, Adv 11, 2 codes.';
