import { useRef, useState } from 'react';
import { evaluate } from 'mathjs';
const KEYS = ['MC','MR','MS','M+','M-','Deg','(',')','n!','π','e','CE','C','←','±','sin','cos','tan','%','√','sin⁻¹','cos⁻¹','tan⁻¹','∛','1/x','log','ln','eˣ','10ˣ','xʸ','7','8','9','÷','x²','4','5','6','×','x³','1','2','3','−','=','0','.','+'];
const INSERT = { sin: 'sin(', cos: 'cos(', tan: 'tan(', 'sin⁻¹': 'asin(', 'cos⁻¹': 'acos(', 'tan⁻¹': 'atan(', log: 'log(', ln: 'ln(', '√': '√(', '∛': '∛(', 'eˣ': 'e^(', '10ˣ': '10^(', 'xʸ': '^', 'n!': '!' };
const WRAP = { '±': v => `-(${v})`, '1/x': v => `1/(${v})`, 'x²': v => `(${v})^2`, 'x³': v => `(${v})^3` };
export default function Calculator({ onClose }) {
  const [x, setX] = useState(''), [deg, setDeg] = useState(true), [mem, setMem] = useState(0), [typing, setTyping] = useState(false);
  const [min, setMin] = useState(false), [pos, setPos] = useState({ x: 40, y: 80 }), drag = useRef();
  const calc = () => {
    const k = deg ? Math.PI / 180 : 1, scope = { ln: Math.log, log: Math.log10 };
    for (const f of ['sin', 'cos', 'tan']) { scope[f] = v => Math[f](v * k); scope['a' + f] = v => Math['a' + f](v) / k; }
    try {
      const v = Number(evaluate(x.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/π/g, 'pi').replace(/√/g, 'sqrt').replace(/∛/g, 'cbrt').replace(/%/g, '/100'), scope));
      if (Number.isFinite(v)) return String(+v.toPrecision(12));
      return !Number.isNaN(v) && /[÷/]\s*\(?0/.test(x) ? 'Divide by zero' : 'Invalid input';
    } catch { return 'Invalid input'; }
  };
  const press = key => {
    const cur = /^(Invalid|Divide)/.test(x) ? '' : x, val = () => Number(calc()) || 0;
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
  return <div className="fixed z-20 w-72 border border-[#555] bg-[#e8edf3] shadow-lg" style={{ left: pos.x, top: pos.y }}>
    <div className="flex cursor-move touch-none bg-[#2b6cb0] px-2 py-1 text-white"
      onPointerDown={e => { if (e.target.closest('button')) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = [e.clientX - pos.x, e.clientY - pos.y]; }}
      onPointerMove={e => drag.current && setPos({ x: e.clientX - drag.current[0], y: e.clientY - drag.current[1] })}
      onPointerUp={() => { drag.current = null; }}>
      <span className="mr-auto">Scientific Calculator</span><button className="px-2" onClick={() => setMin(!min)}>_</button><button className="px-2" onClick={onClose}>×</button></div>
    {!min && <div className="space-y-2 p-2">
      <input className="field w-full text-right" value={x} readOnly={!typing} onChange={e => setX(e.target.value)} onKeyDown={e => typing && e.key === 'Enter' && setX(calc())} />
      <div className="grid grid-cols-5 gap-1">{KEYS.map(k => <button key={k} className="btn !px-0" onClick={() => press(k)}>{k === 'Deg' ? (deg ? 'Deg' : 'Rad') : k}</button>)}</div>
      <label className="text-xs"><input type="checkbox" checked={typing} onChange={e => setTyping(e.target.checked)} /> Keyboard input (debug)</label>
    </div>}
  </div>;
}
