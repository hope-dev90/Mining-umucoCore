import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useLanguage } from '../shared/contexts/LanguageContext';
import { assetUrl } from '../shared/config/api';
import { loc, CATEGORY_TONE, ROCK_TONE } from '../lib/localize';
import { StatusBadge, VerificationBadge, Chip } from './ui';
import { appPath } from '../lib/shell';

// Simple geometric artwork used until real specimen photographs are uploaded.
// Always labelled as an illustration so it is never mistaken for a real specimen.
export function MineralArt({ tone = '#8D493A', seed = 0, className = '' }) {
  const r = (seed % 5) * 6;
  return (
    <svg viewBox="0 0 200 140" className={className} role="img" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <rect width="200" height="140" fill="#F4F0EA" />
      <g transform={`rotate(${r - 12} 100 72)`}>
        <polygon points="100,18 136,40 136,96 100,120 64,96 64,40" fill={tone} opacity="0.92" />
        <polygon points="100,18 136,40 100,62 64,40" fill="#FDFBF7" opacity="0.28" />
        <polygon points="100,62 136,40 136,96 100,120" fill="#2C1A14" opacity="0.18" />
        <polygon points="64,40 100,62 100,120 64,96" fill="#FDFBF7" opacity="0.08" />
        <polygon points="146,64 164,75 164,104 146,115 128,104 128,75" fill={tone} opacity="0.6" />
        <polygon points="146,64 164,75 146,86 128,75" fill="#FDFBF7" opacity="0.25" />
        <polygon points="52,78 64,85 64,106 52,113 40,106 40,85" fill={tone} opacity="0.45" />
      </g>
    </svg>
  );
}

export function RockArt({ tone = '#8D493A', rockClass = 'igneous', className = '' }) {
  return (
    <svg viewBox="0 0 200 140" className={className} role="img" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <rect width="200" height="140" fill="#F4F0EA" />
      <path d="M30 104 C 26 70, 52 40, 96 34 C 140 28, 176 52, 172 88 C 168 116, 120 124, 84 120 C 52 117, 33 116, 30 104 Z" fill={tone} opacity="0.9" />
      {rockClass === 'sedimentary' && [52, 66, 80, 94, 108].map((y) => (
        <path key={y} d={`M34 ${y} C 80 ${y - 6}, 130 ${y + 6}, 172 ${y - 2}`} stroke="#FDFBF7" strokeOpacity="0.35" strokeWidth="3" fill="none" />
      ))}
      {rockClass === 'metamorphic' && [48, 62, 76, 90, 104].map((y, i) => (
        <path key={y} d={`M36 ${y} Q 70 ${y - 14 + i * 2}, 100 ${y} T 170 ${y}`} stroke="#FDFBF7" strokeOpacity="0.3" strokeWidth="2.5" fill="none" />
      ))}
      {rockClass === 'igneous' && [[70, 60], [110, 52], [140, 78], [88, 92], [120, 100], [60, 96], [100, 74], [150, 96]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={4 + ((x + y) % 4)} fill="#FDFBF7" opacity="0.3" />
      ))}
      <path d="M96 34 C 140 28, 176 52, 172 88 C 150 70, 120 56, 96 34 Z" fill="#2C1A14" opacity="0.12" />
    </svg>
  );
}

function Media({ image, children, label }) {
  if (image) {
    return <img src={assetUrl(image)} alt={label} loading="lazy" className="w-full h-full object-cover" />;
  }
  return children;
}

export function MineralCard({ mineral }) {
  const { t, language } = useLanguage();
  const name = loc(mineral, 'name', language);
  const tone = CATEGORY_TONE[mineral.category] || '#8D493A';
  return (
    <Link
      to={appPath(`/minerals/${mineral.slug}`)}
      className="group flex flex-col bg-white rounded-[14px] border border-[#ECE5DC] overflow-hidden shadow-[0_1px_4px_rgba(44,26,20,0.06)] hover:shadow-[0_8px_24px_rgba(44,26,20,0.09)] hover:-translate-y-0.5 transition-all"
    >
      <div className="relative aspect-[10/7] overflow-hidden">
        <Media image={mineral.image_url} label={name}>
          <MineralArt tone={tone} seed={mineral.id || 0} className="w-full h-full group-hover:scale-[1.03] transition-transform duration-500" />
        </Media>
        {mineral.formula && (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#FDFBF7]/95 text-[#2C1A14] text-xs font-semibold">{mineral.formula.length > 24 ? mineral.commodity : mineral.formula}</span>
        )}
      </div>
      <div className="flex flex-col flex-1 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-lg font-semibold text-[#2C1A14] group-hover:text-[#8D493A] transition-colors">{name}</h3>
          <ArrowUpRight size={18} className="text-[#8C847E] group-hover:text-[#8D493A] shrink-0 mt-1" aria-hidden="true" />
        </div>
        <p className="mt-1.5 text-sm text-[#6F5B55] line-clamp-2 flex-1">{loc(mineral, 'summary', language)}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Chip tone={tone}>{t(`category.${mineral.category}`)}</Chip>
          <StatusBadge status={mineral.rwanda_status} />
          <span className="ml-auto"><VerificationBadge status={mineral.verification_status} compact /></span>
        </div>
      </div>
    </Link>
  );
}

export function RockCard({ rock }) {
  const { t, language } = useLanguage();
  const name = loc(rock, 'name', language);
  const tone = ROCK_TONE[rock.rock_class] || '#8D493A';
  return (
    <Link
      to={appPath(`/rocks/${rock.slug}`)}
      className="group flex flex-col bg-white rounded-[14px] border border-[#ECE5DC] overflow-hidden shadow-[0_1px_4px_rgba(44,26,20,0.06)] hover:shadow-[0_8px_24px_rgba(44,26,20,0.09)] hover:-translate-y-0.5 transition-all"
    >
      <div className="aspect-[10/7] overflow-hidden">
        <Media image={rock.image_url} label={name}>
          <RockArt tone={tone} rockClass={rock.rock_class} className="w-full h-full group-hover:scale-[1.03] transition-transform duration-500" />
        </Media>
      </div>
      <div className="flex flex-col flex-1 p-4">
        <h3 className="text-lg font-semibold text-[#2C1A14] group-hover:text-[#8D493A] transition-colors">{name}</h3>
        <p className="mt-1.5 text-sm text-[#6F5B55] line-clamp-2 flex-1">{loc(rock, 'summary', language)}</p>
        <div className="mt-4 flex items-center gap-2">
          <Chip tone={tone}>{t(`class.${rock.rock_class}`)}</Chip>
          {rock.rock_type && <span className="text-xs text-[#8C847E] truncate">{rock.rock_type}</span>}
          <span className="ml-auto"><VerificationBadge status={rock.verification_status} compact /></span>
        </div>
      </div>
    </Link>
  );
}

export function ArticleCard({ article }) {
  const { t, language } = useLanguage();
  return (
    <Link
      to={appPath(`/articles/${article.slug}`)}
      className="group flex flex-col bg-white rounded-[14px] border border-[#ECE5DC] p-5 hover:border-[#8D493A]/40 hover:shadow-[0_8px_24px_rgba(44,26,20,0.09)] transition-all"
    >
      <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C88542]">{t(`section.${article.section}`)}</span>
      <h3 className="mt-2 text-lg font-semibold text-[#2C1A14] group-hover:text-[#8D493A] transition-colors">{loc(article, 'title', language)}</h3>
      <p className="mt-2 text-sm text-[#6F5B55] line-clamp-3 flex-1">{loc(article, 'summary', language)}</p>
      <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-[#8D493A]">
        {t('common.readMore')} <ArrowUpRight size={15} aria-hidden="true" />
      </span>
    </Link>
  );
}
