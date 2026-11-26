import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Box } from 'lucide-react';
import { useLanguage } from '../shared/contexts/LanguageContext';
import { apiJson } from '../shared/config/api';
import { useApi } from '../hooks/useApi';
import { formatDate } from '../lib/localize';
import { Loading, ErrorState } from '../components/ui';
import DashHero from './DashHero';
import RecordEditor from './RecordEditor';

const ENTITIES = ['minerals', 'rocks', 'locations', 'regions', 'articles'];
const HAS_MODEL = new Set(['minerals', 'rocks', 'locations']);
const VIEW_PATH = {
  minerals: (r) => `/dashboard/minerals/${r.slug}`,
  rocks: (r) => `/dashboard/rocks/${r.slug}`,
  locations: (r) => `/dashboard/map?place=${r.slug}`,
  articles: (r) => `/dashboard/articles/${r.slug}`,
  regions: () => '/dashboard/geology',
};
const select = 'px-2 py-1 rounded-lg border border-[#EADBC8] bg-[#FDFBF7] text-xs outline-none focus:border-[#8D493A]';

function Records({ entity, onEdit, version }) {
  const { t, language } = useLanguage();
  const { data, loading, error, reload } = useApi(`/api/mining/admin/${entity}?v=${version}`);
  const [saveError, setSaveError] = useState('');

  const update = async (id, patch) => {
    setSaveError('');
    try {
      await apiJson(`/api/mining/admin/${entity}/${id}`, { method: 'PUT', body: JSON.stringify(patch) });
      reload();
    } catch {
      setSaveError(t('admin.saveError'));
    }
  };

  if (loading) return <Loading />;
  if (error) return <ErrorState onRetry={reload} />;
  return (
    <div className="overflow-x-auto">
      {saveError && <p className="mb-3 text-sm text-[#8D493A]" role="alert">{saveError}</p>}
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-wider text-[#8C847E] border-b border-[#ECE5DC]">
            <th className="py-2 pr-4 font-semibold">{t('admin.colName')}</th>
            <th className="py-2 pr-4 font-semibold">{t('admin.colStatus')}</th>
            <th className="py-2 pr-4 font-semibold">{t('admin.colVerification')}</th>
            {HAS_MODEL.has(entity) && <th className="py-2 pr-4 font-semibold">3D</th>}
            <th className="py-2 pr-4 font-semibold">{t('admin.colUpdated')}</th>
            <th className="py-2 font-semibold"><span className="sr-only">{t('editor.edit')}</span></th>
          </tr>
        </thead>
        <tbody>
          {data.map((r) => (
            <tr key={r.id} className="border-b border-[#F2EDE6]">
              <td className="py-2.5 pr-4">
                <button type="button" onClick={() => onEdit(r.id)} className="font-medium text-left text-[#2C1A14] hover:text-[#8D493A]">{r.name || r.title}</button>
                <span className="block text-xs text-[#8C847E]">{r.slug}</span>
              </td>
              <td className="py-2.5 pr-4">
                <select aria-label={t('admin.colStatus')} className={select} value={r.status} onChange={(e) => update(r.id, { status: e.target.value })}>
                  {['draft', 'published', 'archived'].map((s) => <option key={s} value={s}>{t(`publish.${s}`)}</option>)}
                </select>
              </td>
              <td className="py-2.5 pr-4">
                <select
                  aria-label={t('admin.colVerification')}
                  className={select}
                  value={r.verification_status}
                  onChange={(e) => update(r.id, {
                    verification_status: e.target.value,
                    ...(e.target.value === 'verified' && { last_verified_at: new Date().toISOString() }),
                  })}
                >
                  {['unverified', 'under_review', 'verified'].map((s) => <option key={s} value={s}>{t(`verify.${s}`)}</option>)}
                </select>
              </td>
              {HAS_MODEL.has(entity) && (
                <td className="py-2.5 pr-4">
                  <span title={r.model_url || t('model.pending')} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${r.model_url ? 'bg-[#E4EFE4] text-[#2F6B3D]' : 'bg-[#F6E3DB] text-[#8D493A]'}`}>
                    <Box size={11} /> {r.model_url ? t('model.ready') : t('model.pending')}
                  </span>
                </td>
              )}
              <td className="py-2.5 pr-4 text-xs text-[#8C847E] whitespace-nowrap">{formatDate(r.updated_at, language)}</td>
              <td className="py-2.5 whitespace-nowrap text-right">
                <Link to={VIEW_PATH[entity](r)} className="text-xs font-medium text-[#6F5B55] hover:text-[#8D493A] mr-3">{t('editor.view')}</Link>
                <button type="button" onClick={() => onEdit(r.id)} className="inline-flex items-center gap-1 text-xs font-semibold text-[#8D493A] hover:text-[#3E2723]">
                  <Pencil size={12} /> {t('editor.edit')}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ContentPage() {
  const { t } = useLanguage();
  const [entity, setEntity] = useState('minerals');
  const [editing, setEditing] = useState(null); // { id } — id null means a new record
  const [version, setVersion] = useState(0);
  const stats = useApi(`/api/mining/admin/stats?v=${version}`);

  const totals = useMemo(() => {
    const out = {};
    for (const row of stats.data?.breakdown || []) {
      out[row.entity] ??= { published: 0, review: 0 };
      if (row.status === 'published') out[row.entity].published += row.n;
      if (row.verification_status !== 'verified' && row.status !== 'archived') out[row.entity].review += row.n;
    }
    return out;
  }, [stats.data]);

  return (
    <div className="ds-page">
      <DashHero kicker={t('dash.section.manage')} title={t('admin.title')} subtitle={t('admin.subtitle')} />

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {ENTITIES.map((e) => (
          <button
            key={e}
            type="button"
            onClick={() => setEntity(e)}
            className={`dash-stat ${entity === e ? 'dash-stat--brand' : ''}`}
            style={{ minHeight: 0 }}
          >
            <span className="dash-stat-head" style={{ fontSize: 14 }}><span>{t(`entity.${e}`)}</span></span>
            <strong className="dash-stat-value" style={{ marginTop: 12 }}>{totals[e]?.published ?? '—'}</strong>
            <span className="dash-stat-sub" style={entity === e ? { color: 'rgba(255,255,255,0.85)' } : undefined}>
              {totals[e]?.review ?? 0} {t('admin.needsReview').toLowerCase()}
            </span>
          </button>
        ))}
        <div className="dash-stat" style={{ minHeight: 0 }}>
          <span className="dash-stat-head" style={{ fontSize: 14 }}><span>{t('admin.users')}</span></span>
          <strong className="dash-stat-value" style={{ marginTop: 12 }}>{stats.data?.registeredUsers ?? '—'}</strong>
        </div>
      </div>

      <section className="ds-card" style={{ padding: 18 }}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h2 className="text-base font-semibold text-[#2C1A14]">{t('admin.records')} · {t(`entity.${entity}`)}</h2>
          <button type="button" onClick={() => setEditing({ id: null })} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[25px] bg-[#8D493A] hover:bg-[#3E2723] text-[#FDFBF7] text-xs font-semibold">
            <Plus size={14} /> {t('editor.new')}
          </button>
        </div>
        <Records key={entity} entity={entity} version={version} onEdit={(id) => setEditing({ id })} />
      </section>

      {editing && (
        <RecordEditor
          entity={entity}
          id={editing.id}
          onClose={() => setEditing(null)}
          onSaved={() => setVersion((v) => v + 1)}
        />
      )}
    </div>
  );
}
