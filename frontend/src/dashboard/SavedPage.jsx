import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Gem, Layers, MapPin, FileText, Trash2 } from 'lucide-react';
import { useLanguage } from '../shared/contexts/LanguageContext';
import { useSaved } from '../lib/SavedContext';
import DashHero from './DashHero';
import { appPath } from '../lib/shell';

const ICON = { mining_mineral: Gem, mining_rock: Layers, mining_location: MapPin, mining_article: FileText };
const FILTERS = [
  { value: '', key: 'filters.all' },
  { value: 'mining_mineral', key: 'nav.minerals' },
  { value: 'mining_rock', key: 'nav.rocks' },
  { value: 'mining_location', key: 'search.groupLocations' },
  { value: 'mining_article', key: 'search.groupArticles' },
];

export default function SavedPage() {
  const { t } = useLanguage();
  const { items, toggle } = useSaved();
  const [filter, setFilter] = useState('');
  const shown = filter ? items.filter((i) => i.item_type === filter) : items;

  return (
    <div className="ds-page">
      <DashHero kicker={t('dash.nav.saved')} title={t('saved.title')} subtitle={t('saved.subtitle')} />

      <section className="ds-card" style={{ padding: 18 }}>
        <div className="flex flex-wrap gap-2 mb-4">
          {FILTERS.map((f) => (
            <button
              key={f.value || 'all'}
              type="button"
              onClick={() => setFilter(f.value)}
              aria-pressed={filter === f.value}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                filter === f.value ? 'bg-[#8D493A] border-[#8D493A] text-[#FDFBF7]' : 'bg-white border-[#EADBC8] text-[#6F5B55] hover:border-[#8D493A]'
              }`}
            >
              {t(f.key)}
            </button>
          ))}
        </div>

        {shown.length === 0 ? (
          <p className="py-10 text-center text-sm text-[#6F5B55]">{t('saved.empty')}</p>
        ) : (
          <ul className="divide-y divide-[#F2EDE6]">
            {shown.map((i) => {
              const Icon = ICON[i.item_type] || FileText;
              return (
                <li key={i.id} className="flex items-center gap-4 py-3">
                  <span className="w-10 h-10 rounded-xl bg-[#F6E3DB] text-[#8D493A] flex items-center justify-center shrink-0"><Icon size={18} /></span>
                  <Link to={appPath(i.item_meta?.path || '/')} className="flex-1 min-w-0">
                    <span className="block font-medium text-[#2C1A14] hover:text-[#8D493A] truncate">{i.item_title}</span>
                    {i.item_subtitle && <span className="block text-xs text-[#8C847E] truncate">{i.item_subtitle}</span>}
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggle({ type: i.item_type.replace('mining_', ''), id: i.item_id })}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6F5B55] hover:text-[#8D493A]"
                  >
                    <Trash2 size={14} /> {t('saved.remove')}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
