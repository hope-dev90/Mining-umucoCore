import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { MapPin, ArrowRight } from 'lucide-react';
import { useLanguage } from '../shared/contexts/LanguageContext';
import { assetUrl } from '../shared/config/api';
import { useApi } from '../hooks/useApi';
import { loc, CATEGORY_TONE, ROCK_TONE } from '../lib/localize';
import { Container, HeroBand, Loading, ErrorState, StatusBadge, VerificationBadge, VerificationNotice, Chip, SaveButton, SourcesList, PropertyGrid, Prose } from '../components/ui';
import { MineralArt } from '../components/cards';
import ModelSlot from '../components/ModelSlot';
import NotFound from './NotFound';
import { appPath } from '../lib/shell';

export function Block({ title, children }) {
  return (
    <section className="bg-white border border-[#ECE5DC] rounded-[14px] p-6">
      <h2 className="text-lg font-semibold text-[#2C1A14] mb-3">{title}</h2>
      {children}
    </section>
  );
}

export function LocationList({ locations, emptyText }) {
  const { t } = useLanguage();
  if (!locations?.length) return <p className="text-sm text-[#8C847E]">{emptyText}</p>;
  return (
    <ul className="divide-y divide-[#F2EDE6]">
      {locations.map((l) => (
        <li key={l.id} className="py-3 flex items-start gap-3">
          <MapPin size={16} className="text-[#8D493A] mt-0.5 shrink-0" aria-hidden="true" />
          <div className="flex-1 min-w-0">
            <Link to={appPath(`/map?place=${l.slug}`)} className="font-medium text-[#2C1A14] hover:text-[#8D493A]">{l.name}</Link>
            <p className="text-xs text-[#8C847E]">{t('common.district', { d: l.district })} · {t(`kind.${l.kind}`)}</p>
          </div>
          <StatusBadge status={l.activity_status} />
        </li>
      ))}
    </ul>
  );
}

export default function MineralDetail() {
  const { slug } = useParams();
  const { t, language } = useLanguage();
  const { data: m, loading, error, reload } = useApi(`/api/mining/minerals/${slug}`);

  if (loading) return <Loading />;
  if (error) return /not found/i.test(error.message) ? <NotFound /> : <ErrorState onRetry={reload} />;

  const name = loc(m, 'name', language);
  const tone = CATEGORY_TONE[m.category] || '#8D493A';
  const hMin = m.hardness_min == null ? null : Number(m.hardness_min);
  const hMax = m.hardness_max == null ? null : Number(m.hardness_max);
  const hardness = hMin == null ? null : hMax == null || hMin === hMax ? `${hMin}` : `${hMin}–${hMax}`;

  return (
    <>
      <HeroBand className="py-8 md:py-12 grid lg:grid-cols-[1.2fr_1fr] gap-8 items-center">
          <div>
            <Link to={appPath('/minerals')} className="text-sm font-medium text-[#6F5B55] hover:text-[#8D493A]">← {t('nav.minerals')}</Link>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Chip tone={tone}>{t(`category.${m.category}`)}</Chip>
              <StatusBadge status={m.rwanda_status} />
              <VerificationBadge status={m.verification_status} />
            </div>
            <h1 className="mt-3 text-4xl md:text-5xl font-bold text-[#2C1A14]">{name}</h1>
            {name !== m.name && <p className="mt-1 text-[#8C847E]">{m.name}</p>}
            {m.formula && <p className="mt-3 text-xl font-semibold text-[#8D493A]">{m.formula}</p>}
            <p className="mt-4 text-lg text-[#6F5B55] max-w-2xl">{loc(m, 'summary', language)}</p>
            <div className="mt-6"><SaveButton type="mineral" id={m.id} title={name} subtitle={m.formula} slug={m.slug} path={`/minerals/${m.slug}`} /></div>
          </div>
          <figure className="rounded-[18px] overflow-hidden border border-[#EADBC8] shadow-[0_8px_24px_rgba(44,26,20,0.09)]">
            {m.image_url ? <img src={assetUrl(m.image_url)} alt={name} className="w-full aspect-[10/7] object-cover" /> : <MineralArt tone={tone} seed={m.id} className="w-full aspect-[10/7] block" />}
            {!m.image_url && <figcaption className="bg-white px-4 py-2 text-xs text-[#8C847E]">{t('common.illustration')}</figcaption>}
          </figure>
      </HeroBand>

      <Container className="py-10 grid lg:grid-cols-[1.6fr_1fr] gap-6 items-start">
        <div className="flex flex-col gap-6 min-w-0">
          <VerificationNotice status={m.verification_status} />
          <Block title={t('model.title')}><ModelSlot src={m.model_url} credit={m.model_credit} title={name} /></Block>
          <Block title={t('common.about')}><Prose text={loc(m, 'description', language)} /></Block>
          {m.formation && <Block title={t('mineral.formation')}><Prose text={loc(m, 'formation', language)} /></Block>}
          {m.uses?.length > 0 && (
            <Block title={t('mineral.uses')}>
              <ul className="grid sm:grid-cols-2 gap-2">
                {m.uses.map((u) => <li key={u} className="flex items-center gap-2 text-sm text-[#5F5650]"><span className="w-1.5 h-1.5 rounded-full bg-[#C88542] shrink-0" />{u}</li>)}
              </ul>
            </Block>
          )}
          {m.economic_importance && <Block title={t('mineral.economic')}><Prose text={loc(m, 'economic_importance', language)} /></Block>}
          <Block title={t('mineral.locations')}>
            <LocationList locations={m.locations} emptyText={t('common.none')} />
            {m.locations?.length > 0 && (
              <Link to={appPath(`/map?mineral=${m.slug}`)} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#8D493A] hover:text-[#3E2723]">
                {t('home.openMap')} <ArrowRight size={15} />
              </Link>
            )}
          </Block>
        </div>

        <aside className="flex flex-col gap-6 lg:sticky lg:top-[80px] min-w-0">
          <div>
            <h2 className="text-sm font-semibold text-[#2C1A14] mb-3">{t('common.properties')}</h2>
            <PropertyGrid rows={[
              { label: t('mineral.formula'), value: m.formula },
              { label: t('mineral.class'), value: m.mineral_class },
              { label: t('mineral.commodity'), value: m.commodity },
              { label: t('mineral.hardness'), value: hardness },
              { label: t('mineral.crystal'), value: m.crystal_system },
              { label: t('mineral.luster'), value: m.luster },
              { label: t('mineral.streak'), value: m.streak },
              { label: t('mineral.density'), value: m.density },
              { label: t('mineral.color'), value: m.color },
            ]} />
          </div>
          {m.rocks?.length > 0 && (
            <div className="bg-white border border-[#ECE5DC] rounded-[14px] p-5">
              <h2 className="text-sm font-semibold text-[#2C1A14] mb-3">{t('mineral.rocks')}</h2>
              <div className="flex flex-wrap gap-2">
                {m.rocks.map((r) => (
                  <Link key={r.id} to={appPath(`/rocks/${r.slug}`)}><Chip tone={ROCK_TONE[r.rock_class]}>{loc(r, 'name', language)}</Chip></Link>
                ))}
              </div>
            </div>
          )}
          <SourcesList sources={m.sources} updatedAt={m.updated_at} />
        </aside>
      </Container>
    </>
  );
}
