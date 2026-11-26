import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLanguage } from '../shared/contexts/LanguageContext';
import { assetUrl } from '../shared/config/api';
import { useApi } from '../hooks/useApi';
import { loc, CATEGORY_TONE, ROCK_TONE } from '../lib/localize';
import { Container, HeroBand, Loading, ErrorState, VerificationBadge, VerificationNotice, Chip, SaveButton, SourcesList, PropertyGrid, Prose } from '../components/ui';
import { RockArt } from '../components/cards';
import { Block, LocationList } from './MineralDetail';
import ModelSlot from '../components/ModelSlot';
import NotFound from './NotFound';
import { appPath } from '../lib/shell';

export default function RockDetail() {
  const { slug } = useParams();
  const { t, language } = useLanguage();
  const { data: r, loading, error, reload } = useApi(`/api/mining/rocks/${slug}`);

  if (loading) return <Loading />;
  if (error) return /not found/i.test(error.message) ? <NotFound /> : <ErrorState onRetry={reload} />;

  const name = loc(r, 'name', language);
  const tone = ROCK_TONE[r.rock_class] || '#8D493A';

  return (
    <>
      <HeroBand className="py-8 md:py-12 grid lg:grid-cols-[1.2fr_1fr] gap-8 items-center">
          <div>
            <Link to={appPath('/rocks')} className="text-sm font-medium text-[#6F5B55] hover:text-[#8D493A]">← {t('nav.rocks')}</Link>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Chip tone={tone}>{t(`class.${r.rock_class}`)}</Chip>
              <VerificationBadge status={r.verification_status} />
            </div>
            <h1 className="mt-3 text-4xl md:text-5xl font-bold text-[#2C1A14]">{name}</h1>
            {r.rock_type && <p className="mt-2 text-lg font-medium text-[#8D493A]">{r.rock_type}</p>}
            <p className="mt-4 text-lg text-[#6F5B55] max-w-2xl">{loc(r, 'summary', language)}</p>
            <div className="mt-6"><SaveButton type="rock" id={r.id} title={name} subtitle={t(`class.${r.rock_class}`)} slug={r.slug} path={`/rocks/${r.slug}`} /></div>
          </div>
          <figure className="rounded-[18px] overflow-hidden border border-[#EADBC8] shadow-[0_8px_24px_rgba(44,26,20,0.09)]">
            {r.image_url ? <img src={assetUrl(r.image_url)} alt={name} className="w-full aspect-[10/7] object-cover" /> : <RockArt tone={tone} rockClass={r.rock_class} className="w-full aspect-[10/7] block" />}
            {!r.image_url && <figcaption className="bg-white px-4 py-2 text-xs text-[#8C847E]">{t('common.illustration')}</figcaption>}
          </figure>
      </HeroBand>

      <Container className="py-10 grid lg:grid-cols-[1.6fr_1fr] gap-6 items-start">
        <div className="flex flex-col gap-6 min-w-0">
          <VerificationNotice status={r.verification_status} />
          <Block title={t('model.title')}><ModelSlot src={r.model_url} credit={r.model_credit} title={name} /></Block>
          <Block title={t('common.about')}><Prose text={loc(r, 'description', language)} /></Block>
          {r.formation && <Block title={t('rock.formation')}><Prose text={loc(r, 'formation', language)} /></Block>}
          {r.significance && <Block title={t('rock.significance')}><Prose text={loc(r, 'significance', language)} /></Block>}
          <Block title={t('rock.locations')}><LocationList locations={r.locations} emptyText={t('common.none')} /></Block>
        </div>
        <aside className="flex flex-col gap-6 lg:sticky lg:top-[80px] min-w-0">
          <div>
            <h2 className="text-sm font-semibold text-[#2C1A14] mb-3">{t('common.properties')}</h2>
            <PropertyGrid rows={[
              { label: t('rock.type'), value: r.rock_type },
              { label: t('rock.composition'), value: r.composition },
              { label: t('rock.characteristics'), value: r.characteristics },
              { label: t('rock.uses'), value: r.uses?.join(', ') },
            ]} />
          </div>
          {r.minerals?.length > 0 && (
            <div className="bg-white border border-[#ECE5DC] rounded-[14px] p-5">
              <h2 className="text-sm font-semibold text-[#2C1A14] mb-3">{t('rock.minerals')}</h2>
              <div className="flex flex-wrap gap-2">
                {r.minerals.map((m) => (
                  <Link key={m.id} to={appPath(`/minerals/${m.slug}`)}><Chip tone={CATEGORY_TONE[m.category]}>{loc(m, 'name', language)}</Chip></Link>
                ))}
              </div>
            </div>
          )}
          <SourcesList sources={r.sources} updatedAt={r.updated_at} />
        </aside>
      </Container>
    </>
  );
}
