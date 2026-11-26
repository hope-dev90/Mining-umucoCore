import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLanguage } from '../shared/contexts/LanguageContext';
import { useApi } from '../hooks/useApi';
import { Container, PageHeader, FilterPills, Loading, ErrorState } from '../components/ui';
import { RockCard } from '../components/cards';

const CLASSES = ['igneous', 'sedimentary', 'metamorphic'];

export default function Rocks() {
  const { t } = useLanguage();
  const [params, setParams] = useSearchParams();
  const rockClass = params.get('class') || '';
  const q = params.get('q') || '';
  const set = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };
  const query = new URLSearchParams({ ...(rockClass && { rock_class: rockClass }), ...(q && { q }) }).toString();
  const { data, loading, error, reload } = useApi(`/api/mining/rocks${query ? `?${query}` : ''}`);

  return (
    <>
      <PageHeader eyebrow={t('nav.rocks')} title={t('rocks.title')} subtitle={t('rocks.subtitle')} />
      <Container className="py-8">
        <div className="flex flex-col gap-4 mb-8 bg-white border border-[#ECE5DC] rounded-[14px] p-4 md:p-5">
          <input
            value={q}
            onChange={(e) => set('q', e.target.value)}
            placeholder={t('filters.search')}
            aria-label={t('filters.search')}
            className="w-full md:max-w-sm px-4 py-2 rounded-[25px] border border-[#EADBC8] bg-[#FDFBF7] text-sm outline-none focus:border-[#8D493A]"
          />
          <FilterPills label={t('filters.class')} value={rockClass} onChange={(v) => set('class', v)} options={CLASSES.map((c) => ({ value: c, label: t(`class.${c}`) }))} />
        </div>
        {loading ? <Loading /> : error ? <ErrorState onRetry={reload} /> : (
          <>
            <p className="text-sm text-[#8C847E] mb-4">{t('filters.count', { n: data.length })}</p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {data.map((r) => <RockCard key={r.id} rock={r} />)}
            </div>
          </>
        )}
      </Container>
    </>
  );
}
