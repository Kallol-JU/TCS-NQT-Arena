import { useEffect, useState } from 'react';
import { api, message } from '../lib';

const SEC_LABELS = {
  reasoning: 'Reasoning',
  aptitude: 'Aptitude',
  verbal: 'Verbal',
  advanced_qr: 'Advanced Q&R',
  coding: 'Coding',
};

const SEC_BADGE = {
  reasoning: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  aptitude: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  verbal: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  advanced_qr: 'bg-purple-50 text-purple-700 ring-purple-600/20',
  coding: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
};

function youtubeEmbedUrl(raw) {
  try {
    const u = new URL(raw);
    if (u.hostname.includes('youtu.be')) {
      const id = u.pathname.replace('/', '').trim();
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (u.hostname.includes('youtube.com')) {
      if (u.pathname.startsWith('/embed/')) return raw;
      const id = u.searchParams.get('v');
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
  } catch {
    return null;
  }
  return null;
}

function drivePreviewUrl(raw) {
  const m = String(raw || '').match(/\/file\/d\/([^/]+)/);
  if (m) return `https://drive.google.com/file/d/${m[1]}/preview`;
  return null;
}

const emptyForm = () => ({
  section: 'aptitude',
  topic: '',
  notes: '',
  order: 99,
  videos: [{ label: '', url: '' }],
  pdfs: [{ label: '', url: '' }],
});

function TopicCard({ item, onEdit, onDelete }) {
  const [expanded, setExpanded] = useState(true);
  const [videoIdx, setVideoIdx] = useState(0);
  const [pdfIdx, setPdfIdx] = useState(0);

  const videos = item.videos || [];
  const pdfs = item.pdfs || [];
  const activeVideo = videos[videoIdx] || videos[0];
  const activePdf = pdfs[pdfIdx] || pdfs[0];
  const ytEmbed = activeVideo ? youtubeEmbedUrl(activeVideo.url) : null;
  const pdfEmbed = activePdf ? drivePreviewUrl(activePdf.url) : null;

  return (
    <section className="box overflow-hidden p-0">
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
        <span className={`badge ${SEC_BADGE[item.section] || 'bg-slate-100 text-slate-600'}`}>
          {SEC_LABELS[item.section] || item.section}
        </span>
        <h3 className="text-base font-semibold text-slate-900">{item.topic}</h3>
        <div className="ml-auto flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500 tabular-nums">
            {videos.length} {videos.length === 1 ? 'video' : 'videos'} · {pdfs.length} {pdfs.length === 1 ? 'PDF' : 'PDFs'}
          </span>
          <button
            type="button"
            onClick={() => onEdit(item)}
            className="rounded border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:border-blue-300 hover:text-blue-700"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => onDelete(item._id)}
            className="rounded border border-red-200 bg-white px-2.5 py-1 font-medium text-red-600 hover:bg-red-50"
          >
            Delete
          </button>
          <button
            type="button"
            onClick={() => setExpanded(v => !v)}
            className="rounded border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-600 hover:bg-slate-100"
          >
            {expanded ? 'Collapse' : 'Open'}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="space-y-5 p-5">
          {item.notes && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/60 px-4 py-2.5 text-sm text-slate-800">
              <span className="font-semibold text-blue-800">Study Note: </span>
              {item.notes}
            </div>
          )}

          {/* 1. Video Lecture(s) */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                1. Video Lecture{videos.length > 1 ? 's' : ''}
              </h4>
              {activeVideo && (
                <a
                  href={activeVideo.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-medium text-blue-700 hover:underline"
                >
                  Open on YouTube ↗
                </a>
              )}
            </div>

            {videos.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                {videos.map((v, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setVideoIdx(i)}
                    className={`rounded-md border px-3 py-1 text-xs font-medium transition-colors ${
                      i === videoIdx
                        ? 'border-blue-700 bg-blue-700 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {v.label || `Video ${i + 1}`}
                  </button>
                ))}
              </div>
            )}

            {videos.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500">
                No YouTube link added yet — click <strong>Edit</strong> to paste a video link.
              </p>
            ) : ytEmbed ? (
              <div className="aspect-video w-full overflow-hidden rounded-lg border border-slate-200 bg-black">
                <iframe
                  src={ytEmbed}
                  title={activeVideo.label || item.topic}
                  className="h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : (
              <a
                href={activeVideo.url}
                target="_blank"
                rel="noreferrer"
                className="inline-block rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-blue-700 hover:underline"
              >
                {activeVideo.label || activeVideo.url} ↗
              </a>
            )}
          </div>

          {/* 2. Followed by PDF Notes */}
          <div className="space-y-3 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                2. Topic Discussion PDF{pdfs.length > 1 ? 's' : ''}
              </h4>
              {activePdf && (
                <a
                  href={activePdf.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-medium text-blue-700 hover:underline"
                >
                  Open PDF in Drive ↗
                </a>
              )}
            </div>

            {pdfs.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                {pdfs.map((p, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setPdfIdx(i)}
                    className={`rounded-md border px-3 py-1 text-xs font-medium transition-colors ${
                      i === pdfIdx
                        ? 'border-emerald-700 bg-emerald-700 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {p.label || `PDF ${i + 1}`}
                  </button>
                ))}
              </div>
            )}

            {pdfs.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500">
                No PDF attached yet — click <strong>Edit</strong> to paste a Google Drive PDF link.
              </p>
            ) : pdfEmbed ? (
              <div className="h-[520px] w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                <iframe
                  src={pdfEmbed}
                  title={activePdf.label || `${item.topic} PDF`}
                  className="h-full w-full"
                  allow="autoplay"
                />
              </div>
            ) : (
              <a
                href={activePdf.url}
                target="_blank"
                rel="noreferrer"
                className="inline-block rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-blue-700 hover:underline"
              >
                {activePdf.label || activePdf.url} ↗
              </a>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export default function StudyDocs({ onMeta }) {
  const [items, setItems] = useState([]);
  const [sourceDocUrl, setSourceDocUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all');
  const [editingId, setEditingId] = useState(null); // null | 'new' | _id
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/resources');
      setItems(data.items || []);
      setSourceDocUrl(data.sourceDocUrl || '');
      onMeta?.((data.items || []).length);
    } catch (e) {
      setError(message(e));
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const openNew = () => {
    setEditingId('new');
    setForm(emptyForm());
  };

  const openEdit = item => {
    setEditingId(item._id);
    setForm({
      section: item.section || 'aptitude',
      topic: item.topic || '',
      notes: item.notes || '',
      order: item.order ?? 99,
      videos: item.videos?.length ? item.videos.map(v => ({ ...v })) : [{ label: '', url: '' }],
      pdfs: item.pdfs?.length ? item.pdfs.map(p => ({ ...p })) : [{ label: '', url: '' }],
    });
  };

  const updateLinkRow = (field, idx, key, val) => {
    setForm(prev => ({
      ...prev,
      [field]: prev[field].map((row, i) => (i === idx ? { ...row, [key]: val } : row)),
    }));
  };

  const addLinkRow = field => {
    setForm(prev => ({ ...prev, [field]: [...prev[field], { label: '', url: '' }] }));
  };

  const removeLinkRow = (field, idx) => {
    setForm(prev => ({
      ...prev,
      [field]: prev[field].length > 1 ? prev[field].filter((_, i) => i !== idx) : [{ label: '', url: '' }],
    }));
  };

  const submitForm = async e => {
    e.preventDefault();
    if (!form.topic.trim()) return;
    setSaving(true);
    try {
      if (editingId === 'new') {
        await api.post('/resources', form);
      } else {
        await api.put(`/resources/${editingId}`, form);
      }
      setEditingId(null);
      await load();
    } catch (err) {
      setError(message(err));
    }
    setSaving(false);
  };

  const deleteItem = async id => {
    if (!window.confirm('Delete this topic resource?')) return;
    try {
      await api.delete(`/resources/${id}`);
      await load();
    } catch (err) {
      setError(message(err));
    }
  };

  if (loading && !items.length) {
    return <div className="box py-10 text-center text-sm text-slate-500">Loading Study Docs…</div>;
  }

  const visible = filter === 'all' ? items : items.filter(x => x.section === filter);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="box flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {['all', 'reasoning', 'aptitude', 'verbal', 'advanced_qr', 'coding'].map(sec => (
            <button
              key={sec}
              type="button"
              onClick={() => setFilter(sec)}
              className={`rounded-full border px-3 py-1 font-medium transition-colors ${
                filter === sec
                  ? 'border-blue-700 bg-blue-700 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {sec === 'all' ? 'All Topics' : SEC_LABELS[sec]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {sourceDocUrl && (
            <a
              href={sourceDocUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-300 hover:text-blue-700"
            >
              Open Source Google Doc ↗
            </a>
          )}
          <button type="button" onClick={openNew} className="btn primary btn-sm">
            + Add Topic
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Add / Edit Form */}
      {editingId && (
        <form onSubmit={submitForm} className="box space-y-4 border-blue-200 bg-blue-50/30 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              {editingId === 'new' ? 'Add New Topic Resource' : 'Edit Topic Resource'}
            </h3>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              Cancel
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <select
              value={form.section}
              onChange={e => setForm(p => ({ ...p, section: e.target.value }))}
              className="field text-sm"
            >
              {Object.entries(SEC_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>{lbl}</option>
              ))}
            </select>
            <input
              type="text"
              required
              placeholder="Topic name (e.g. Percentages)"
              value={form.topic}
              onChange={e => setForm(p => ({ ...p, topic: e.target.value }))}
              className="field text-sm sm:col-span-2"
            />
          </div>

          <textarea
            rows="2"
            placeholder="Study notes (e.g. Follow Striver's video, focus on shortcuts...)"
            value={form.notes}
            onChange={e => setForm(p => ({ ...p, notes: e.target.value }))}
            className="field w-full text-sm"
          />

          {/* Videos */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">YouTube Videos</span>
              <button
                type="button"
                onClick={() => addLinkRow('videos')}
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                + Add Video
              </button>
            </div>
            {form.videos.map((v, i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
                <input
                  type="text"
                  placeholder="Label (e.g. Part 1)"
                  value={v.label}
                  onChange={e => updateLinkRow('videos', i, 'label', e.target.value)}
                  className="field text-xs"
                />
                <input
                  type="url"
                  placeholder="https://youtu.be/... or https://www.youtube.com/watch?v=..."
                  value={v.url}
                  onChange={e => updateLinkRow('videos', i, 'url', e.target.value)}
                  className="field text-xs"
                />
                <button
                  type="button"
                  onClick={() => removeLinkRow('videos', i)}
                  className="rounded border border-slate-200 bg-white px-2.5 text-xs text-slate-500 hover:text-red-600"
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          {/* PDFs */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">Google Drive PDFs</span>
              <button
                type="button"
                onClick={() => addLinkRow('pdfs')}
                className="text-xs font-medium text-emerald-700 hover:underline"
              >
                + Add PDF
              </button>
            </div>
            {form.pdfs.map((p, i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
                <input
                  type="text"
                  placeholder="Label (e.g. PDF Notes)"
                  value={p.label}
                  onChange={e => updateLinkRow('pdfs', i, 'label', e.target.value)}
                  className="field text-xs"
                />
                <input
                  type="url"
                  placeholder="https://drive.google.com/file/d/.../view"
                  value={p.url}
                  onChange={e => updateLinkRow('pdfs', i, 'url', e.target.value)}
                  className="field text-xs"
                />
                <button
                  type="button"
                  onClick={() => removeLinkRow('pdfs', i)}
                  className="rounded border border-slate-200 bg-white px-2.5 text-xs text-slate-500 hover:text-red-600"
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="btn btn-sm"
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn btn-sm primary">
              {saving ? 'Saving…' : 'Save Topic'}
            </button>
          </div>
        </form>
      )}

      {/* Topic Cards */}
      {visible.length === 0 ? (
        <div className="box py-10 text-center text-sm text-slate-500">
          No study resources in this section yet. Click <strong>+ Add Topic</strong> to add a video and PDF.
        </div>
      ) : (
        <div className="space-y-5">
          {visible.map(item => (
            <TopicCard
              key={item._id}
              item={item}
              onEdit={openEdit}
              onDelete={deleteItem}
            />
          ))}
        </div>
      )}
    </div>
  );
}
