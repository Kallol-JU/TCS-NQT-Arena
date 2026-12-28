export const COLORS = {
  unvisited: ['border border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200', 'Not Visited'],
  unanswered: ['bg-red-600 text-white hover:bg-red-700', 'Not Answered'],
  answered: ['bg-emerald-600 text-white hover:bg-emerald-700', 'Answered'],
  marked: ['bg-violet-700 text-white hover:bg-violet-800', 'Marked for Review'],
  both: ['bg-violet-700 text-white hover:bg-violet-800', 'Answered & Marked'],
};

export const status = a =>
  !a ? 'unvisited' : a.marked ? (a.selected != null ? 'both' : 'marked') : a.selected != null ? 'answered' : 'unanswered';

const Dot = () => (
  <i className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-400" />
);

export default function QuestionPalette({ states, current, onPick, label = i => i + 1 }) {
  const counts = states.reduce((acc, s) => ((acc[s] = (acc[s] ?? 0) + 1), acc), {});

  return (
    <aside className="flex flex-col border-l border-slate-200 bg-slate-50/70">
      <div className="border-b border-slate-200 bg-white px-3.5 py-2.5">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-600">
          Question Palette
        </div>
      </div>

      <div className="flex-1 overflow-auto p-3.5">
        <div className="grid grid-cols-5 gap-2">
          {states.map((s, i) => (
            <button
              key={i}
              onClick={() => onPick(i)}
              title={COLORS[s][1]}
              className={`relative grid h-9 w-full place-items-center rounded-md text-xs font-semibold transition-all tabular-nums ${COLORS[s][0]} ${
                i === current ? 'ring-2 ring-blue-700 ring-offset-2 ring-offset-slate-50' : ''
              }`}
            >
              {label(i)}
              {s === 'both' && <Dot />}
            </button>
          ))}
        </div>
      </div>

      <div className="border-t border-slate-200 bg-white p-3.5">
        <ul className="space-y-1.5 text-[11px] text-slate-600">
          {Object.entries(COLORS).map(([k, [c, t]]) => (
            <li key={k} className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <span className={`relative inline-block h-3.5 w-3.5 rounded-sm ${c}`}>
                  {k === 'both' && <Dot />}
                </span>
                {t}
              </span>
              <span className="font-semibold text-slate-700 tabular-nums">{counts[k] ?? 0}</span>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
