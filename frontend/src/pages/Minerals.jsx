import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLanguage } from '../shared/contexts/LanguageContext';
import { useApi } from '../hooks/useApi';
import { Container, PageHeader, FilterPills, Loading, ErrorState } from '../components/ui';
import { MineralCard } from '../components/cards';

const CATEGORIES = ['metallic', 'industrial', 'gemstone', 'construction'];
const STATUSES = ['documented', 'historical', 'active_production', 'commercial'];

export default function Minerals() {
  const { t } = useLanguage();
  const [params, setParams] = useSearchParams();
  const category = params.get('category') || '';
  const status = params.get('status') || '';
  const q = params.get('q') || '';

  const set = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };

  const query = new URLSearchParams({ ...(category && { category }), ...(status && { status }), ...(q && { q }) }).toString();
  const { data, loading, error, reload } = useApi(`/api/mining/minerals${query ? `?${query}` : ''}`);

  return (
    <>
      <PageHeader eyebrow={t('nav.minerals')} title={t('minerals.title')} subtitle={t('minerals.subtitle')} />
      <Container className="py-8">
        <div className="flex flex-col gap-4 mb-8 bg-white border border-[#ECE5DC] rounded-[14px] p-4 md:p-5">
          <input
            value={q}
            onChange={(e) => set('q', e.target.value)}
            placeholder={t('filters.search')}
            aria-label={t('filters.search')}
            className="w-full md:max-w-sm px-4 py-2 rounded-[25px] border border-[#EADBC8] bg-[#FDFBF7] text-sm outline-none focus:border-[#8D493A]"
          />
          <FilterPills label={t('filters.category')} value={category} onChange={(v) => set('category', v)} options={CATEGORIES.map((c) => ({ value: c, label: t(`category.${c}`) }))} />
          <FilterPills label={t('filters.status')} value={status} onChange={(v) => set('status', v)} options={STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) }))} />
        </div>
        {loading ? <Loading /> : error ? <ErrorState onRetry={reload} /> : (
          <>
            <p className="text-sm text-[#8C847E] mb-4">{t('filters.count', { n: data.length })}</p>
            {data.length === 0 ? <p className="py-16 text-center text-[#6F5B55]">{t('search.noResults')}</p> : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {data.map((m) => <MineralCard key={m.id} mineral={m} />)}
              </div>
            )}
          </>
        )}
      </Container>
    </>
  );
}
