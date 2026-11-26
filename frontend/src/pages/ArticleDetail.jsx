import React from 'react';
import { useParams } from 'react-router-dom';
import { useLanguage } from '../shared/contexts/LanguageContext';
import { useApi } from '../hooks/useApi';
import { loc } from '../lib/localize';
import { Container, PageHeader, Loading, ErrorState, Prose, SourcesList, VerificationNotice, SaveButton } from '../components/ui';
import NotFound from './NotFound';

const BACK = { geology: '/geology', education: '/learn' };

export default function ArticleDetail() {
  const { slug } = useParams();
  const { t, language } = useLanguage();
  const { data: a, loading, error, reload } = useApi(`/api/mining/articles/${slug}`);

  if (loading) return <Loading />;
  if (error) return /not found/i.test(error.message) ? <NotFound /> : <ErrorState onRetry={reload} />;

  const title = loc(a, 'title', language);
  return (
    <>
      <PageHeader
        back={BACK[a.section] || `/mining?section=${a.section}`}
        eyebrow={t(`section.${a.section}`)}
        title={title}
        subtitle={loc(a, 'summary', language)}
      >
        <div className="mt-6"><SaveButton type="article" id={a.id} title={title} subtitle={t(`section.${a.section}`)} slug={a.slug} path={`/articles/${a.slug}`} /></div>
      </PageHeader>
      <Container className="py-10 grid lg:grid-cols-[1fr_320px] gap-8 items-start">
        <article className="bg-white border border-[#ECE5DC] rounded-[14px] p-6 md:p-10 flex flex-col gap-6 min-w-0">
          <VerificationNotice status={a.verification_status} />
          <Prose text={loc(a, 'body', language)} />
        </article>
        <aside className="lg:sticky lg:top-[80px]"><SourcesList sources={a.sources} updatedAt={a.updated_at} /></aside>
      </Container>
    </>
  );
}
