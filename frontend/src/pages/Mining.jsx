import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLanguage } from '../shared/contexts/LanguageContext';
import { useApi } from '../hooks/useApi';
import { Container, PageHeader, Loading, ErrorState } from '../components/ui';
import { ArticleCard } from '../components/cards';

const SECTIONS = ['mining', 'processing', 'history', 'sustainability'];

export default function Mining() {
  const { t } = useLanguage();
  const [params, setParams] = useSearchParams();
  const section = SECTIONS.includes(params.get('section')) ? params.get('section') : 'mining';
  const { data, loading, error, reload } = useApi(`/api/mining/articles?section=${section}`);

  return (
    <>
      <PageHeader eyebrow={t('nav.mining')} title={t('mining.title')} subtitle={t('mining.subtitle')}>
        <div className="mt-8 flex flex-wrap gap-2" role="tablist">
          {SECTIONS.map((s) => (
            <button
              key={s}
              role="tab"
              aria-selected={section === s}
              onClick={() => setParams({ section: s }, { replace: true })}
              className={`px-4 py-2 rounded-[25px] text-sm font-medium border transition-colors ${
                section === s ? 'bg-[#8D493A] border-[#8D493A] text-[#FDFBF7]' : 'bg-white border-[#EADBC8] text-[#6F5B55] hover:border-[#8D493A]'
              }`}
            >
              {t(`section.${s}`)}
            </button>
          ))}
        </div>
      </PageHeader>
      <Container className="py-10">
        {loading ? <Loading /> : error ? <ErrorState onRetry={reload} /> : data.length === 0 ? (
          <p className="py-16 text-center text-[#6F5B55]">{t('section.empty')}</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {data.map((a) => <ArticleCard key={a.id} article={a} />)}
          </div>
        )}
      </Container>
    </>
  );
}
