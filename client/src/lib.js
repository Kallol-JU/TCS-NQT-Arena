import axios from 'axios';
import { useEffect, useState } from 'react';
export const api = axios.create({ baseURL: `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api` });
api.interceptors.request.use(c => { const t = localStorage.getItem('token'); if (t) c.headers.Authorization = `Bearer ${t}`; return c; });
api.interceptors.response.use(r => r, e => {
  if (e.response?.status === 401 && location.pathname !== '/login') { localStorage.removeItem('token'); location.assign('/login'); }
  return Promise.reject(e);
});
export const message = e => e.response?.data?.error ?? e.message;
export function useGet(url) {
  const [s, set] = useState({});
  useEffect(() => { let on = true; set({}); api.get(url).then(r => on && set({ data: r.data }), e => on && set({ error: message(e) })); return () => { on = false; }; }, [url]);
  return s;
}
export const NAMES = { numerical: 'Numerical', verbal: 'Verbal', reasoning: 'Reasoning', advanced_qr: 'Advanced Q&R', coding: 'Coding' };
export function role(x) {
  const m = (n, v, r, a, c) => x.numerical >= n && x.verbal >= v && x.reasoning >= r && x.advanced_qr >= a && x.coding >= c;
  return m(17,20,17,11,2) ? 'Prime' : m(15,18,15,8,1) ? 'Digital' : m(12,15,12,0,0) ? 'Ninja' : 'Not qualified';
}
export const mcq = s => s.numerical + s.verbal + s.reasoning + s.advanced_qr;
export const BANDS = 'Ninja: Num 12, Verbal 15, Reasoning 12. Digital: 15, 18, 15, Adv 8, 1 code. Prime: 17, 20, 17, Adv 11, 2 codes.';
