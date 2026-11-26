import React, { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Info, MapPin, ArrowRight } from 'lucide-react';
import { useLanguage } from '../shared/contexts/LanguageContext';
import { useApi } from '../hooks/useApi';
import { loc, KIND_TONE, CATEGORY_TONE, ROCK_TONE } from '../lib/localize';
import { Container, PageHeader, StatusBadge, VerificationBadge, Chip, Loading, ErrorState, SaveButton } from '../components/ui';
import MiningMap from '../components/MiningMap';
import ModelSlot from '../components/ModelSlot';
import { appPath } from '../lib/shell';

const KINDS = ['mining_area', 'mineral_occurrence', 'geological_site', 'heritage_site'];

export default function MapPage() {
  const { t, language } = useLanguage();
  const [params, setParams] = useSearchParams();
  const kind = params.get('kind') || '';
  const mineral = params.get('mineral') || '';
  const place = params.get('place') || '';

  const set = (updates) => {
    const next = new URLSearchParams(params);
    Object.entries(updates).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  const query = new URLSearchParams({ ...(kind && { kind }), ...(mineral && { mineral }) }).toString();
  const { data: locations, loading, error, reload } = useApi(`/api/mining/locations${query ? `?${query}` : ''}`);
  const minerals = useApi('/api/mining/minerals?limit=200');
  const selected = useMemo(() => locations?.find((l) => l.slug === place) || null, [locations, place]);

  return (
    <>
      <PageHeader eyebrow={t('nav.map')} title={t('map.title')} subtitle={t('map.subtitle')} />
      <Container className="py-8">
        <div className="flex flex-col lg:flex-row gap-4 lg:items-center justify-between mb-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label={t('map.layers')}>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#8C847E] mr-1 self-center">{t('map.layers')}</span>
            {['', ...KINDS].map((k) => (
              <button
                key={k || 'all'}
                onClick={() => set({ kind: k, place: '' })}
                aria-pressed={kind === k}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  kind === k ? 'bg-[#8D493A] border-[#8D493A] text-[#FDFBF7]' : 'bg-white border-[#EADBC8] text-[#6F5B55] hover:border-[#8D493A]'
                }`}
              >
                {k && <span className="w-2.5 h-2.5 rounded-full border border-white" style={{ background: KIND_TONE[k] }} />}
                {k ? t(`kind.${k}`) : t('filters.all')}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm text-[#6F5B55]">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#8C847E]">{t('map.mineral')}</span>
            <select
              value={mineral}
              onChange={(e) => set({ mineral: e.target.value, place: '' })}
              className="px-3 py-1.5 rounded-[25px] border border-[#EADBC8] bg-white text-sm outline-none focus:border-[#8D493A]"
            >
              <option value="">{t('map.anyMineral')}</option>
              {(minerals.data || []).map((m) => <option key={m.slug} value={m.slug}>{loc(m, 'name', language)}</option>)}
            </select>
          </label>
        </div>

        {error ? <ErrorState onRetry={reload} /> : (
          <MiningMap
            locations={locations || []}
            selected={selected}
            onSelect={(l) => set({ place: l.slug })}
            panel={loading ? <Loading /> : selected ? (
              <div className="hm-panel-card" key={selected.id}>
                <button type="button" className="hm-panel-close" onClick={() => set({ place: '' })} aria-label={t('common.close')}>{'✕'}</button>
                <div className="p-3 pb-0"><ModelSlot src={selected.model_url} credit={selected.model_credit} title={loc(selected, 'name', language)} ratio="16 / 10" compact /></div>
                <div className="hm-panel-card-body">
                  <span className="hm-panel-card-category" style={{ background: KIND_TONE[selected.kind] }}>{t(`kind.${selected.kind}`)}</span>
                  <h3 className="hm-panel-card-title">{loc(selected, 'name', language)}</h3>
                  <p className="hm-panel-card-location flex items-center gap-1"><MapPin size={12} /> {t('common.district', { d: selected.district })}, {selected.province}</p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                    <StatusBadge status={selected.activity_status} />
                    <VerificationBadge status={selected.verification_status} />
                  </div>
                  <p className="hm-panel-card-desc">{loc(selected, 'description', language) || loc(selected, 'summary', language)}</p>
                  {selected.region_name && (
                    <p className="text-xs"><span className="text-[#8C847E]">{t('map.region')}:</span> <Link to={appPath('/geology')} className="font-medium text-[#8D493A] hover:underline">{selected.region_name}</Link></p>
                  )}
                </div>
                {selected.minerals?.length > 0 && (
                  <div className="mm-panel-section">
                    <h4>{t('map.minerals')}</h4>
                    <div className="flex flex-wrap gap-1.5">
                      {selected.minerals.map((m) => <Link key={m.slug} to={appPath(`/minerals/${m.slug}`)}><Chip tone={CATEGORY_TONE[m.category]}>{m.name}</Chip></Link>)}
                    </div>
                  </div>
                )}
                {selected.rocks?.length > 0 && (
                  <div className="mm-panel-section">
                    <h4>{t('map.rocks')}</h4>
                    <div className="flex flex-wrap gap-1.5">
                      {selected.rocks.map((r) => <Link key={r.slug} to={appPath(`/rocks/${r.slug}`)}><Chip tone={ROCK_TONE[r.rock_class]}>{r.name}</Chip></Link>)}
                    </div>
                  </div>
                )}
                <div className="mm-panel-section mt-auto">
                  <SaveButton type="location" id={selected.id} title={selected.name} subtitle={selected.district} slug={selected.slug} path={`/map?place=${selected.slug}`} />
                </div>
              </div>
            ) : (
              <div>
                <div className="hm-panel-placeholder" style={{ margin: 0, paddingBottom: 14 }}>
                  <div className="hm-panel-placeholder-icon" aria-hidden="true">🗺️</div>
                  <p className="hm-panel-placeholder-title">{t('map.panelTitle')}</p>
                  <p className="hm-panel-placeholder-text">{t('map.select')}</p>
                </div>
                <ul className="mm-place-list">
                  {(locations || []).map((l) => (
                    <li key={l.id}>
                      <button type="button" onClick={() => set({ place: l.slug })} className="mm-place-btn">
                        <span className="mm-place-dot" style={{ '--dot': KIND_TONE[l.kind] }} />
                        <span className="flex-1 min-w-0">
                          <span className="mm-place-name">{loc(l, 'name', language)}</span>
                          <span className="mm-place-meta">{t('common.district', { d: l.district })} · {t(`status.${l.activity_status}`)}</span>
                        </span>
                        <ArrowRight size={14} className="text-[#8C847E]" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          />
        )}

        <p className="mt-4 flex items-start gap-2 text-xs text-[#8C847E]"><Info size={14} className="shrink-0 mt-0.5" /> {t('map.precisionNote')}</p>
      </Container>
    </>
  );
}
