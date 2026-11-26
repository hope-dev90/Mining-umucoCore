import React from 'react';
import { useLanguage } from '../shared/contexts/LanguageContext';
import { useApi } from '../hooks/useApi';
import { Loading, ErrorState } from '../components/ui';
import DashHero from './DashHero';

export default function AuditPage() {
  const { t, language } = useLanguage();
  const { data, loading, error, reload } = useApi('/api/mining/admin/audit?limit=100');
  const fmt = (d) => new Date(d).toLocaleString(language === 'fr' ? 'fr-FR' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });

  return (
    <div className="ds-page">
      <DashHero kicker={t('dash.section.manage')} title={t('dash.nav.audit')} subtitle={t('admin.subtitle')} />
      <section className="ds-card" style={{ padding: 18 }}>
        {loading ? <Loading /> : error ? <ErrorState onRetry={reload} /> : data.length === 0 ? (
          <p className="py-10 text-center text-sm text-[#8C847E]">{t('common.none')}</p>
        ) : (
          <ul className="divide-y divide-[#F2EDE6] text-sm">
            {data.map((a) => (
              <li key={a.id} className="py-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[#5F5650]">
                <span className="px-2 py-0.5 rounded-full bg-[#F6E3DB] text-[#8D493A] text-[11px] font-semibold uppercase">{a.action}</span>
                <span className="font-medium text-[#2C1A14]">{a.entity} #{a.entity_id}</span>
                {a.changes && (
                  <span className="text-xs text-[#8C847E] truncate max-w-[340px]">
                    {Object.keys(a.changes).filter((k) => k !== 'rock_slugs' && k !== 'mineral_slugs').join(', ')}
                  </span>
                )}
                <span className="ml-auto text-xs text-[#8C847E]">{a.user_name || '—'} · {fmt(a.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
