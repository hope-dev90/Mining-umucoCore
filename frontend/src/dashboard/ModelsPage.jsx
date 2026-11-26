import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Pencil } from 'lucide-react';
import { useAuth } from '../shared/contexts/AuthContext';
import { useLanguage } from '../shared/contexts/LanguageContext';
import { useApi } from '../hooks/useApi';
import { loc } from '../lib/localize';
import { Loading, ErrorState } from '../components/ui';
import ModelSlot from '../components/ModelSlot';
import { EDITOR_ROLES } from '../components/Navbar';
import DashHero from './DashHero';
import RecordEditor from './RecordEditor';

// One library for every 3D slot: rocks, places and minerals. Each card keeps
// its space whether or not a model exists yet, so uploads drop straight in.
const TABS = [
  { key: 'rocks', api: '/api/mining/rocks?limit=200', path: (r) => `/dashboard/rocks/${r.slug}`, sub: (r, t) => t(`class.${r.rock_class}`) },
  { key: 'locations', api: '/api/mining/locations', path: (l) => `/dashboard/map?place=${l.slug}`, sub: (l, t) => t('common.district', { d: l.district }) },
  { key: 'minerals', api: '/api/mining/minerals?limit=200', path: (m) => `/dashboard/minerals/${m.slug}`, sub: (m) => m.formula },
];

export default function ModelsPage() {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const isEditor = EDITOR_ROLES.includes(user?.role);
  const [tab, setTab] = useState('rocks');
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [editing, setEditing] = useState(null);

  const collections = {
    rocks: useApi(TABS[0].api),
    locations: useApi(TABS[1].api),
    minerals: useApi(TABS[2].api),
  };
  const current = TABS.find((x) => x.key === tab);
  const { data, loading, error, reload } = collections[tab];
  const shown = (data || []).filter((r) => !onlyMissing || !r.model_url);

  return (
    <div className="ds-page">
      <DashHero kicker={t('model.kicker')} title={t('model.pageTitle')} subtitle={t('model.pageSub')} />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {TABS.map((x) => {
          const list = collections[x.key].data || [];
          const withModel = list.filter((r) => r.model_url).length;
          const pct = list.length ? Math.round((withModel / list.length) * 100) : 0;
          const active = tab === x.key;
          return (
            <button
              key={x.key}
              type="button"
              onClick={() => setTab(x.key)}
              aria-pressed={active}
              className={`dash-stat ${active ? 'dash-stat--brand' : ''}`}
              style={{ minHeight: 0 }}
            >
              <span className="dash-stat-head" style={{ fontSize: 14 }}><span>{t(`entity.${x.key}`)}</span></span>
              <strong className="dash-stat-value" style={{ marginTop: 10 }}>
                {collections[x.key].loading ? '—' : `${withModel}/${list.length}`}
              </strong>
              <span className="dash-stat-sub" style={active ? { color: 'rgba(255,255,255,0.85)' } : undefined}>{t('model.withModel')}</span>
              <span className="mt-3 block h-1.5 rounded-full overflow-hidden" style={{ background: active ? 'rgba(255,255,255,0.25)' : '#F1E7DA' }}>
                <span className="block h-full rounded-full" style={{ width: `${pct}%`, background: active ? '#FDFBF7' : '#8D493A' }} />
              </span>
            </button>
          );
        })}
      </div>

      <section className="ds-card" style={{ padding: 18 }}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-base font-semibold text-[#2C1A14]">{t(`entity.${tab}`)}</h2>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#6F5B55]">
            <input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} className="accent-[#8D493A]" />
            {t('model.onlyMissing')}
          </label>
        </div>

        {loading ? <Loading /> : error ? <ErrorState onRetry={reload} /> : shown.length === 0 ? (
          <p className="py-10 text-center text-sm text-[#8C847E]">{t('model.allDone')}</p>
        ) : (
          <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {shown.map((r) => {
              const name = loc(r, 'name', language);
              return (
                <li key={r.id} className="rounded-[14px] border border-[#ECE5DC] bg-white p-3 flex flex-col gap-3">
                  <ModelSlot src={r.model_url} credit={r.model_credit} title={name} ratio="4 / 3" compact />
                  <div className="flex items-start justify-between gap-2 px-1">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-[#2C1A14] truncate">{name}</p>
                      <p className="text-xs text-[#8C847E] truncate">{current.sub(r, t)}</p>
                    </div>
                    <span className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide ${r.model_url ? 'bg-[#E4EFE4] text-[#2F6B3D]' : 'bg-[#F6E3DB] text-[#8D493A]'}`}>
                      {r.model_url ? t('model.ready') : t('model.pending')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 px-1 pb-1">
                    <Link to={current.path(r)} className="inline-flex items-center gap-1 text-xs font-semibold text-[#8D493A] hover:text-[#3E2723]">
                      {t('model.open')} <ArrowRight size={12} />
                    </Link>
                    {isEditor && (
                      <button type="button" onClick={() => setEditing({ entity: tab, id: r.id })} className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-[#6F5B55] hover:text-[#8D493A]">
                        <Pencil size={12} /> {r.model_url ? t('model.edit') : t('model.add')}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {!isEditor && <p className="mt-4 text-xs text-[#8C847E]">{t('model.editorsOnly')}</p>}
      </section>

      {editing && <RecordEditor entity={editing.entity} id={editing.id} onClose={() => setEditing(null)} onSaved={reload} />}
    </div>
  );
}
