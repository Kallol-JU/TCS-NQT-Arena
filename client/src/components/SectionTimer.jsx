import { useEffect, useState } from 'react';
const remaining = end => Math.max(0, Math.ceil((end - Date.now()) / 1000));
export default function SectionTimer({ end, onTick }) {
  const [left, set] = useState(() => remaining(end));
  useEffect(() => {
    const id = setInterval(() => { const s = remaining(end); set(s); onTick(s); }, 1000);
    return () => clearInterval(id);
  }, [end, onTick]);
  return <b className={`text-xl tabular-nums ${left < 60 ? 'text-red-600' : left < 300 ? 'text-amber-600' : ''}`}>{String(Math.floor(left / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}</b>;
}
