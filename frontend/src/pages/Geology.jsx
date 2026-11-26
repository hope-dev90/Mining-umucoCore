import React from 'react';
import { useLanguage } from '../shared/contexts/LanguageContext';
import { useApi } from '../hooks/useApi';
import { loc } from '../lib/localize';
import { Container, PageHeader, SectionHeader, Loading, ErrorState, VerificationBadge } from '../components/ui';
import { ArticleCard } from '../components/cards';

// Simplified vertical timeline of Rwanda's geological story (oldest at the bottom).
const ERA_TONE = ['#C88542', '#8D493A', '#5B2A1E'];

export default function Geology() {
  const { t, language } = useLanguage();
  const regions = useApi('/api/mining/regions');
  const articles = useApi('/api/mining/articles?section=geology');

  return (
    <>
      <PageHeader eyebrow={t('nav.geology')} title={t('geology.title')} subtitle={t('geology.subtitle')} />
      <Container className="py-12">
        <SectionHeader title={t('geology.regions')} />
        {regions.loading ? <Loading /> : regions.error ? <ErrorState onRetry={regions.reload} /> : (
          <ol className="relative border-l-2 border-[#EADBC8] ml-3 space-y-8">
            {regions.data.slice().reverse().map((r, i) => (
              <li key={r.id} className="pl-8 relative">
                <span className="absolute -left-[11px] top-1.5 w-5 h-5 rounded-full border-4 border-[#F4F0EA]" style={{ background: ERA_TONE[i % ERA_TONE.length] }} />
                <div className="bg-white border border-[#ECE5DC] rounded-[14px] p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C88542]">{r.era}</span>
                    <VerificationBadge status={r.verification_status} />
                  </div>
                  <h3 className="mt-2 text-xl font-bold text-[#2C1A14]">{loc(r, 'name', language)}</h3>
                  <p className="mt-2 font-medium text-[#6F5B55]">{loc(r, 'summary', language)}</p>
                  <p className="mt-3 text-sm leading-6 text-[#5F5650]">{loc(r, 'description', language)}</p>
                </div>
              </li>
            ))}
          </ol>
        )}

        <div className="mt-14">
          <SectionHeader title={t('geology.articles')} />
          {articles.data && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {articles.data.map((a) => <ArticleCard key={a.id} article={a} />)}
            </div>
          )}
        </div>
      </Container>
    </>
  );
}
