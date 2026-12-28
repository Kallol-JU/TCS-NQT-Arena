import { useEffect, useState } from 'react';

const remaining = end => Math.max(0, Math.ceil((end - Date.now()) / 1000));

export default function SectionTimer({ end, onTick }) {
  const [left, set] = useState(() => remaining(end));

  useEffect(() => {
    const id = setInterval(() => {
      const s = remaining(end);
      set(s);
      onTick(s);
    }, 1000);
    return () => clearInterval(id);
  }, [end, onTick]);

  const mins = String(Math.floor(left / 60)).padStart(2, '0');
  const secs = String(left % 60).padStart(2, '0');
  const tone =
    left < 60
      ? 'border-red-300 bg-red-50 text-red-700'
      : left < 300
        ? 'border-amber-300 bg-amber-50 text-amber-800'
        : 'border-slate-200 bg-slate-50 text-slate-900';

  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-sm font-semibold tracking-tight tabular-nums ${tone}`}
      title="Time remaining in this section"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {mins}:{secs}
    </div>
  );
}
