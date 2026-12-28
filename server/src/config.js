import 'dotenv/config';
if (!process.env.JWT_SECRET) throw new Error('Set JWT_SECRET in .env');
const s = (key, count, minutes, calculatorEnabled = false) => ({ key, count, seconds: minutes * 60, calculatorEnabled });
export const SECTIONS = [s('numerical',20,25,true), s('verbal',25,25), s('reasoning',20,25), s('advanced_qr',15,25,true), s('coding',2,90)];
export const GRACE_MS = 3000;
export const LANGUAGES = { c: 103, cpp: 105, java: 91, python: 113 };
export const MAX_ATTEMPTS_PER_MOCK = 3;
export function roleFor(x) {
  const meets = (n, v, r, a, c) => x.numerical >= n && x.verbal >= v && x.reasoning >= r && x.advanced_qr >= a && x.coding >= c;
  return meets(17,20,17,11,2) ? 'Prime' : meets(15,18,15,8,1) ? 'Digital' : meets(12,15,12,0,0) ? 'Ninja' : 'Not qualified';
}
