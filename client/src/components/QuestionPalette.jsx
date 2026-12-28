export const COLORS = { unvisited: ['bg-gray-300', 'Not Visited'], unanswered: ['bg-red-600 text-white', 'Not Answered'], answered: ['bg-green-600 text-white', 'Answered'], marked: ['bg-purple-700 text-white', 'Marked for Review'], both: ['bg-purple-700 text-white', 'Answered & Marked'] };
export const status = a => !a ? 'unvisited' : a.marked ? (a.selected != null ? 'both' : 'marked') : a.selected != null ? 'answered' : 'unanswered';
const Dot = () => <i className="absolute bottom-0 right-0 h-3 w-3 rounded-full border border-white bg-green-500" />;
export default function QuestionPalette({ states, current, onPick, label = i => i + 1 }) {
  return <aside className="bg-white border-l border-[#999] p-3 space-y-3 overflow-auto">
    <div className="flex flex-wrap gap-2">{states.map((s, i) => <button key={i} onClick={() => onPick(i)} title={COLORS[s][1]}
      className={`relative h-9 w-9 text-sm ${COLORS[s][0]} ${i === current ? 'outline-2 outline-black' : ''}`}>{label(i)}{s === 'both' && <Dot />}</button>)}</div>
    <ul className="text-xs space-y-1">{Object.entries(COLORS).map(([k, [c, t]]) => <li key={k} className="flex items-center gap-2"><span className={`relative h-4 w-4 ${c}`}>{k === 'both' && <Dot />}</span>{t}</li>)}</ul>
  </aside>;
}
