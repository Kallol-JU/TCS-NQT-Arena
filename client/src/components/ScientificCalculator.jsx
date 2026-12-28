import { useRef, useState } from 'react';
import { evaluate } from 'mathjs';

const KEYS = [
  'MC', 'MR', 'MS', 'M+', 'M-',
  'Deg', '(', ')', 'n!', 'π',
  'e', 'CE', 'C', '←', '±',
  'sin', 'cos', 'tan', '%', '√',
  'sin⁻¹', 'cos⁻¹', 'tan⁻¹', '∛', '1/x',
  'log', 'ln', 'eˣ', '10ˣ', 'xʸ',
  '7', '8', '9', '÷', 'x²',
  '4', '5', '6', '×', 'x³',
  '1', '2', '3', '−', '=',
  '0', '.', '+',
];

const INSERT = {
  sin: 'sin(', cos: 'cos(', tan: 'tan(',
  'sin⁻¹': 'asin(', 'cos⁻¹': 'acos(', 'tan⁻¹': 'atan(',
  log: 'log(', ln: 'ln(', '√': '√(', '∛': '∛(',
  'eˣ': 'e^(', '10ˣ': '10^(', 'xʸ': '^', 'n!': '!',
};

const WRAP = {
  '±': v => `-(${v})`,
  '1/x': v => `1/(${v})`,
  'x²': v => `(${v})^2`,
  'x³': v => `(${v})^3`,
};

const keyStyle = k => {
  if (k === '=') return 'border-blue-700 bg-blue-700 text-white hover:bg-blue-800';
  if (k === 'C' || k === 'CE' || k === '←') return 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100';
  if (['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '.'].includes(k)) {
    return 'border-slate-300 bg-white font-semibold text-slate-900 hover:bg-slate-50';
  }
  if (['+', '−', '×', '÷'].includes(k)) {
    return 'border-slate-300 bg-slate-100 font-semibold text-slate-900 hover:bg-slate-200';
  }
  if (k === 'Deg') return 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100';
  return 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100';
};

export default function Calculator({ onClose }) {
  const [x, setX] = useState('');
  const [deg, setDeg] = useState(true);
  const [mem, setMem] = useState(0);
  const [typing, setTyping] = useState(false);
  const [min, setMin] = useState(false);
  const [pos, setPos] = useState({ x: 40, y: 80 });
  const drag = useRef();

  const calc = () => {
    const k = deg ? Math.PI / 180 : 1;
    const scope = { ln: Math.log, log: Math.log10 };
    for (const f of ['sin', 'cos', 'tan']) {
      scope[f] = v => Math[f](v * k);
      scope['a' + f] = v => Math['a' + f](v) / k;
    }
    try {
      const v = Number(
        evaluate(
          x
            .replace(/×/g, '*')
            .replace(/÷/g, '/')
            .replace(/−/g, '-')
            .replace(/π/g, 'pi')
            .replace(/√/g, 'sqrt')
            .replace(/∛/g, 'cbrt')
            .replace(/%/g, '/100'),
          scope,
        ),
      );
      if (Number.isFinite(v)) return String(+v.toPrecision(12));
      return !Number.isNaN(v) && /[÷/]\s*\(?0/.test(x) ? 'Divide by zero' : 'Invalid input';
    } catch {
      return 'Invalid input';
    }
  };

  const press = key => {
    const cur = /^(Invalid|Divide)/.test(x) ? '' : x;
    const val = () => Number(calc()) || 0;
    if (key === '=') setX(calc());
    else if (key === 'C') setX('');
    else if (key === 'CE') setX(cur.replace(/[\d.]+$/, ''));
    else if (key === '←') setX(cur.replace(/([a-z√∛]+\(|.)$/, ''));
    else if (key === 'Deg') setDeg(!deg);
    else if (key === 'MC') setMem(0);
    else if (key === 'MR') setX(cur + (mem < 0 ? `(${mem})` : mem));
    else if (key === 'MS') setMem(val());
    else if (key === 'M+') setMem(mem + val());
    else if (key === 'M-') setMem(mem - val());
    else if (WRAP[key]) cur && setX(WRAP[key](cur));
    else setX(cur + (INSERT[key] ?? key));
  };

  return (
    <div
      className="fixed z-20 w-[18.5rem] overflow-hidden rounded-xl border border-slate-300 bg-white shadow-xl"
      style={{ left: pos.x, top: pos.y }}
    >
      <div
        className="flex cursor-move touch-none items-center bg-slate-900 px-3 py-2 text-xs font-medium text-white select-none"
        onPointerDown={e => {
          if (e.target.closest('button')) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = [e.clientX - pos.x, e.clientY - pos.y];
        }}
        onPointerMove={e =>
          drag.current && setPos({ x: e.clientX - drag.current[0], y: e.clientY - drag.current[1] })
        }
        onPointerUp={() => { drag.current = null; }}
      >
        <span className="mr-auto flex items-center gap-2">
          Scientific Calculator
          {mem !== 0 && (
            <span className="rounded bg-blue-600/80 px-1.5 py-0.5 text-[10px] font-semibold">M</span>
          )}
        </span>
        <button
          className="rounded px-1.5 py-0.5 text-slate-300 hover:bg-white/10 hover:text-white"
          onClick={() => setMin(!min)}
          title={min ? 'Expand' : 'Minimize'}
        >
          {min ? '□' : '—'}
        </button>
        <button
          className="ml-1 rounded px-1.5 py-0.5 text-slate-300 hover:bg-white/10 hover:text-white"
          onClick={onClose}
          title="Close"
        >
          ×
        </button>
      </div>

      {!min && (
        <div className="space-y-2.5 bg-slate-100/80 p-3">
          <div className="relative">
            <input
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-right font-mono text-sm font-medium text-slate-900 shadow-inner focus:border-blue-600 focus:outline-none"
              value={x}
              placeholder="0"
              readOnly={!typing}
              onChange={e => setX(e.target.value)}
              onKeyDown={e => typing && e.key === 'Enter' && setX(calc())}
            />
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {KEYS.map(k => (
              <button
                key={k}
                className={`rounded-md border py-1.5 text-xs font-medium transition-colors active:scale-[0.98] ${
                  k === '=' ? 'col-span-1 row-span-1' : ''
                } ${k === '0' ? 'col-span-2' : ''} ${keyStyle(k)}`}
                onClick={() => press(k)}
              >
                {k === 'Deg' ? (deg ? 'Deg' : 'Rad') : k}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-1.5 pt-0.5 text-[11px] text-slate-500">
            <input
              type="checkbox"
              className="rounded border-slate-300"
              checked={typing}
              onChange={e => setTyping(e.target.checked)}
            />
            Allow keyboard input (off by default like TCS iON)
          </label>
        </div>
      )}
    </div>
  );
}
