import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLanguage } from '../shared/contexts/LanguageContext';
import { useApi } from '../hooks/useApi';
import { loc } from '../lib/localize';
import { Container, PageHeader, SearchBox, Loading, ErrorState } from '../components/ui';
import { appPath } from '../lib/shell';

function Group({ title, items, render }) {
  if (!items?.length) return null;
  return (
    <section>
      <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C88542] mb-3">{title}</h2>
      <ul className="bg-white border border-[#ECE5DC] rounded-[14px] divide-y divide-[#F2EDE6]">
        {items.map((item) => <li key={item.slug}>{render(item)}</li>)}
      </ul>
    </section>
  );
}

function Row({ to, title, meta, summary }) {
  return (
    <Link to={to} className="block px-5 py-4 hover:bg-[#FDFBF7]">
      <span className="font-semibold text-[#2C1A14]">{title}</span>
      {meta && <span className="ml-2 text-xs text-[#8C847E]">{meta}</span>}
      {summary && <p className="text-sm text-[#6F5B55] line-clamp-1 mt-0.5">{summary}</p>}
    </Link>
  );
}

export default function SearchPage() {
  const { t, language } = useLanguage();
  const [params] = useSearchParams();
  const q = (params.get('q') || '').trim();
  const { data, loading, error, reload } = useApi(q.length >= 2 ? `/api/mining/search?q=${encodeURIComponent(q)}` : null);
  const total = data ? data.minerals.length + data.rocks.length + data.locations.length + data.articles.length : 0;

  return (
    <>
      <PageHeader title={q ? t('search.for', { q }) : t('search.title')}>
        <div className="mt-6 max-w-xl"><SearchBox key={q} initial={q} size="lg" autoFocus={!q} /></div>
      </PageHeader>
      <Container className="py-10 flex flex-col gap-8 max-w-4xl">
        {q.length < 2 ? <p className="text-[#6F5B55]">{t('search.tooShort')}</p>
          : loading ? <Loading />
          : error ? <ErrorState onRetry={reload} />
          : total === 0 ? <p className="text-[#6F5B55]">{t('search.noResults')}</p>
          : (
            <>
              <Group title={t('search.groupMinerals')} items={data.minerals} render={(m) => <Row to={appPath(`/minerals/${m.slug}`)} title={loc(m, 'name', language)} meta={m.formula} summary={loc(m, 'summary', language)} />} />
              <Group title={t('search.groupRocks')} items={data.rocks} render={(r) => <Row to={appPath(`/rocks/${r.slug}`)} title={loc(r, 'name', language)} meta={t(`class.${r.rock_class}`)} summary={loc(r, 'summary', language)} />} />
              <Group title={t('search.groupLocations')} items={data.locations} render={(l) => <Row to={appPath(`/map?place=${l.slug}`)} title={loc(l, 'name', language)} meta={t('common.district', { d: l.district })} summary={loc(l, 'summary', language)} />} />
              <Group title={t('search.groupArticles')} items={data.articles} render={(a) => <Row to={appPath(`/articles/${a.slug}`)} title={loc(a, 'title', language)} meta={t(`section.${a.section}`)} summary={loc(a, 'summary', language)} />} />
            </>
          )}
      </Container>
    </>
  );
}
