import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { useLanguage } from '../shared/contexts/LanguageContext';
import { apiJson } from '../shared/config/api';
import ModelSlot from '../components/ModelSlot';

const CATEGORIES = ['metallic', 'industrial', 'gemstone', 'construction', 'energy'];
const ACTIVITY = ['documented', 'historical', 'active_production', 'commercial'];
const ROCK_CLASSES = ['igneous', 'sedimentary', 'metamorphic'];
const KINDS = ['mineral_occurrence', 'mining_area', 'geological_site', 'heritage_site'];
const PRECISION = ['district', 'approximate', 'exact'];
const SECTIONS = ['geology', 'mining', 'processing', 'history', 'sustainability', 'education'];

const MODEL_FIELDS = [
  ['model_url', 'text', { hint: 'field.model_urlHint' }],
  ['model_credit', 'text'],
];

// Editable fields per entity, grouped into sections. Columns match the
// backend whitelist (miningController ENTITIES); anything else is ignored there.
const SCHEMA = {
  minerals: [
    ['basics', [['name', 'text', { required: true }], ['formula', 'text'], ['category', 'select', { options: CATEGORIES, tKey: 'category' }], ['rwanda_status', 'select', { options: ACTIVITY, tKey: 'status' }], ['summary', 'textarea'], ['description', 'textarea', { rows: 6 }], ['featured', 'checkbox']]],
    ['media', [['image_url', 'text'], ...MODEL_FIELDS]],
  ],
  rocks: [
    ['basics', [['name', 'text', { required: true }], ['rock_class', 'select', { options: ROCK_CLASSES, tKey: 'class' }], ['rock_type', 'text'], ['composition', 'text'], ['summary', 'textarea'], ['description', 'textarea', { rows: 6 }], ['featured', 'checkbox']]],
    ['media', [['image_url', 'text'], ...MODEL_FIELDS]],
  ],
  locations: [
    ['basics', [['name', 'text', { required: true }], ['kind', 'select', { options: KINDS, tKey: 'kind' }], ['activity_status', 'select', { options: ACTIVITY, tKey: 'status' }], ['summary', 'textarea'], ['description', 'textarea', { rows: 5 }]]],
    ['place', [['province', 'text'], ['district', 'text'], ['lat', 'number'], ['lng', 'number'], ['coordinate_precision', 'select', { options: PRECISION }], ['is_sensitive', 'checkbox', { hint: 'field.is_sensitiveHint' }]]],
    ['media', [['image_url', 'text'], ...MODEL_FIELDS]],
  ],
  regions: [
    ['basics', [['name', 'text', { required: true }], ['era', 'text'], ['summary', 'textarea'], ['description', 'textarea', { rows: 6 }]]],
    ['media', [['image_url', 'text']]],
  ],
  articles: [
    ['basics', [['title', 'text', { required: true }], ['section', 'select', { options: SECTIONS, tKey: 'section' }], ['summary', 'textarea'], ['body', 'textarea', { rows: 10 }], ['sort_order', 'number']]],
    ['media', [['cover_image', 'text']]],
  ],
};

const slugify = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 120);

// Sources are edited as one line each: Title | Publisher | Year | URL (only Title required).
const sourcesToText = (list) => (Array.isArray(list) ? list : [])
  .map((s) => [s.title, s.publisher, s.year, s.url].filter(Boolean).join(' | ')).join('\n');
const textToSources = (text) => text.split('\n').map((l) => l.trim()).filter(Boolean).map((line) => {
  const parts = line.split('|').map((p) => p.trim()).filter(Boolean);
  const out = { title: parts.shift() };
  for (const p of parts) {
    if (/^https?:\/\//i.test(p)) out.url = p;
    else if (/^\d{4}$/.test(p)) out.year = p;
    else if (!out.publisher) out.publisher = p;
  }
  return out;
});

const input = 'w-full px-3 py-2 rounded-xl border border-[#EADBC8] bg-[#FDFBF7] text-sm text-[#2C1A14] outline-none focus:border-[#8D493A]';

/** Slide-over form to create or edit one mining record. */
export default function RecordEditor({ entity, id, onClose, onSaved }) {
  const { t } = useLanguage();
  const isNew = !id;
  const sections = SCHEMA[entity] || [];
  const nameField = entity === 'articles' ? 'title' : 'name';
  const [form, setForm] = useState(null);
  const [sourcesText, setSourcesText] = useState('');
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    if (isNew) {
      setForm({ status: 'draft', verification_status: 'unverified', slug: '' });
      setSourcesText('');
      return undefined;
    }
    apiJson(`/api/mining/admin/${entity}/${id}`)
      .then((res) => { if (!alive) return; setForm({ ...res.data, _origVerification: res.data.verification_status }); setSourcesText(sourcesToText(res.data.sources)); })
      .catch((err) => alive && setError(err.message));
    return () => { alive = false; };
  }, [entity, id, isNew]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = (key, value) => setForm((f) => {
    const next = { ...f, [key]: value };
    if (isNew && key === nameField && !slugTouched) next.slug = slugify(value);
    return next;
  });

  const fieldKeys = useMemo(() => sections.flatMap(([, fields]) => fields.map(([k, type]) => [k, type])), [sections]);

  const save = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const body = { slug: form.slug, status: form.status, verification_status: form.verification_status, sources: textToSources(sourcesText) };
    for (const [k, type] of fieldKeys) {
      let v = form[k];
      if (type === 'number') v = v === '' || v == null ? null : Number(v);
      else if (type === 'checkbox') v = !!v;
      else if (typeof v === 'string') v = v.trim() === '' ? null : v;
      body[k] = v ?? null;
    }
    if (form.verification_status === 'verified' && form.verification_status !== form._origVerification) {
      body.last_verified_at = new Date().toISOString();
    }
    try {
      const res = await apiJson(`/api/mining/admin/${entity}${isNew ? '' : `/${id}`}`, {
        method: isNew ? 'POST' : 'PUT',
        body: JSON.stringify(body),
      });
      onSaved?.(res.data);
      onClose();
    } catch (err) {
      setError(err.message || t('admin.saveError'));
    } finally {
      setBusy(false);
    }
  };

  const label = (k) => t(`field.${k}`);
  const renderField = ([key, type, opts = {}]) => {
    const value = form?.[key];
    const id_ = `f-${key}`;
    if (type === 'checkbox') {
      return (
        <label key={key} className="flex items-start gap-2.5 text-sm text-[#2C1A14] py-1">
          <input id={id_} type="checkbox" checked={!!value} onChange={(e) => set(key, e.target.checked)} className="mt-0.5 accent-[#8D493A]" />
          <span>{label(key)}{opts.hint && <span className="block text-xs text-[#8C847E]">{t(opts.hint)}</span>}</span>
        </label>
      );
    }
    return (
      <label key={key} htmlFor={id_} className={`block text-xs font-semibold text-[#6F5B55] ${type === 'textarea' ? 'sm:col-span-2' : ''}`}>
        {label(key)}{opts.required && <span className="text-[#8D493A]"> *</span>}
        {type === 'textarea' ? (
          <textarea id={id_} rows={opts.rows || 3} value={value ?? ''} onChange={(e) => set(key, e.target.value)} className={`${input} mt-1 font-normal resize-y`} />
        ) : type === 'select' ? (
          <select id={id_} value={value ?? ''} onChange={(e) => set(key, e.target.value)} className={`${input} mt-1 font-normal`}>
            {!opts.options.includes(value) && <option value="">—</option>}
            {opts.options.map((o) => <option key={o} value={o}>{opts.tKey ? t(`${opts.tKey}.${o}`) : o}</option>)}
          </select>
        ) : (
          <input id={id_} type={type === 'number' ? 'number' : 'text'} step="any" required={opts.required} value={value ?? ''} onChange={(e) => set(key, e.target.value)} className={`${input} mt-1 font-normal`} />
        )}
        {opts.hint && <span className="block mt-1 font-normal text-[11px] text-[#8C847E]">{t(opts.hint)}</span>}
      </label>
    );
  };

  return (
    <div className="fixed inset-0 z-[1200] flex justify-end" role="dialog" aria-modal="true" aria-labelledby="record-editor-title">
      <button type="button" className="absolute inset-0 bg-[#2C1A14]/35 cursor-default" onClick={onClose} aria-label={t('common.close')} />
      <form onSubmit={save} className="relative w-full max-w-[560px] h-full bg-[#FDFBF7] shadow-2xl flex flex-col">
        <header className="flex items-start justify-between gap-3 px-6 py-5 border-b border-[#EADBC8] bg-white">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C88542]">{t(`entity.${entity}`)}</p>
            <h2 id="record-editor-title" className="mt-1 text-lg font-semibold text-[#2C1A14] truncate">
              {isNew ? t('editor.newTitle') : form?.[nameField] || '…'}
            </h2>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-[#6F5B55] hover:bg-[#F6E3DB] hover:text-[#8D493A]" aria-label={t('common.close')}><X size={18} /></button>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-6">
          {!form && !error && <p className="text-sm text-[#8C847E]">{t('common.loading')}</p>}
          {form && (
            <>
              <fieldset className="grid sm:grid-cols-2 gap-3">
                <legend className="text-xs font-bold uppercase tracking-wider text-[#8C847E] mb-2">{t('editor.publishing')}</legend>
                <label htmlFor="f-status" className="block text-xs font-semibold text-[#6F5B55]">{t('admin.colStatus')}
                  <select id="f-status" value={form.status} onChange={(e) => set('status', e.target.value)} className={`${input} mt-1 font-normal`}>
                    {['draft', 'published', 'archived'].map((s) => <option key={s} value={s}>{t(`publish.${s}`)}</option>)}
                  </select>
                </label>
                <label htmlFor="f-verification" className="block text-xs font-semibold text-[#6F5B55]">{t('admin.colVerification')}
                  <select id="f-verification" value={form.verification_status} onChange={(e) => set('verification_status', e.target.value)} className={`${input} mt-1 font-normal`}>
                    {['unverified', 'under_review', 'verified'].map((s) => <option key={s} value={s}>{t(`verify.${s}`)}</option>)}
                  </select>
                </label>
                <label htmlFor="f-slug" className="block text-xs font-semibold text-[#6F5B55] sm:col-span-2">{t('field.slug')} <span className="text-[#8D493A]">*</span>
                  <input id="f-slug" required pattern="[a-z0-9-]+" value={form.slug || ''} onChange={(e) => { setSlugTouched(true); set('slug', e.target.value); }} className={`${input} mt-1 font-normal font-mono`} />
                </label>
              </fieldset>

              {sections.map(([name, fields]) => (
                <fieldset key={name} className="grid sm:grid-cols-2 gap-3">
                  <legend className="text-xs font-bold uppercase tracking-wider text-[#8C847E] mb-2">{t(`editor.section.${name}`)}</legend>
                  {fields.some(([k]) => k === 'model_url') && (
                    <div className="sm:col-span-2"><ModelSlot src={form.model_url} title={form[nameField]} ratio="16 / 9" compact /></div>
                  )}
                  {fields.map(renderField)}
                </fieldset>
              ))}

              <fieldset>
                <legend className="text-xs font-bold uppercase tracking-wider text-[#8C847E] mb-2">{t('common.sources')}</legend>
                <textarea rows={4} value={sourcesText} onChange={(e) => setSourcesText(e.target.value)} className={`${input} font-normal`} aria-label={t('common.sources')} placeholder="Rwanda Mines, Petroleum and Gas Board | RMB | 2024 | https://…" />
                <p className="mt-1 text-[11px] text-[#8C847E]">{t('editor.sourcesHint')}</p>
              </fieldset>
            </>
          )}
        </div>

        <footer className="px-6 py-4 border-t border-[#EADBC8] bg-white flex items-center justify-between gap-3">
          <p className="text-xs text-[#8D493A] min-w-0" role="alert">{error}</p>
          <div className="flex gap-2 shrink-0">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-[25px] border border-[#EADBC8] text-sm font-medium text-[#6F5B55] hover:border-[#8D493A]">{t('common.cancel')}</button>
            <button type="submit" disabled={busy || !form} className="px-5 py-2 rounded-[25px] bg-[#8D493A] hover:bg-[#3E2723] disabled:opacity-60 text-[#FDFBF7] text-sm font-semibold">
              {busy ? t('editor.saving') : isNew ? t('editor.create') : t('editor.save')}
            </button>
          </div>
        </footer>
      </form>
    </div>
  );
}
