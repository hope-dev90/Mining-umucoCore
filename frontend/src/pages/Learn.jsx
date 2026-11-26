import React from 'react';
import { Link } from 'react-router-dom';
import { Gem, Layers, Map as MapIcon, ArrowRight } from 'lucide-react';
import { useLanguage } from '../shared/contexts/LanguageContext';
import { useApi } from '../hooks/useApi';
import { Container, PageHeader, Loading, ErrorState } from '../components/ui';
import { ArticleCard } from '../components/cards';

export default function Learn() {
  const { t } = useLanguage();
  const { data, loading, error, reload } = useApi('/api/mining/articles?section=education');
  const paths = [
    { to: '/minerals', icon: Gem, label: t('learn.pathMinerals') },
    { to: '/rocks', icon: Layers, label: t('learn.pathRocks') },
    { to: '/map', icon: MapIcon, label: t('learn.pathMap') },
  ];

  return (
    <>
      <PageHeader eyebrow={t('nav.learn')} title={t('learn.title')} subtitle={t('learn.subtitle')} />
      <Container className="py-10">
        {loading ? <Loading /> : error ? <ErrorState onRetry={reload} /> : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {data.map((a) => <ArticleCard key={a.id} article={a} />)}
          </div>
        )}
        <ol className="mt-10 grid md:grid-cols-3 gap-5">
          {paths.map(({ to, icon: Icon, label }, i) => (
            <li key={to}>
              <Link to={to} className="group flex items-center gap-4 bg-[#FDFBF7] border border-[#EADBC8] rounded-[14px] p-5 hover:border-[#8D493A]">
                <span className="text-3xl font-bold text-[#EADBC8] group-hover:text-[#C88542]">{i + 1}</span>
                <Icon size={20} className="text-[#8D493A]" />
                <span className="flex-1 font-medium text-[#2C1A14]">{label}</span>
                <ArrowRight size={16} className="text-[#8C847E] group-hover:text-[#8D493A]" />
              </Link>
            </li>
          ))}
        </ol>
      </Container>
    </>
  );
}
