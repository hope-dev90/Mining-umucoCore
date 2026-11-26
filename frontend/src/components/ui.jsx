import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Search, Bookmark, BookmarkCheck, ShieldCheck, ShieldAlert, ShieldQuestion, ExternalLink, ArrowLeft } from 'lucide-react';
import { useLanguage } from '../shared/contexts/LanguageContext';
import { useAuth } from '../shared/contexts/AuthContext';
import { useSaved } from '../lib/SavedContext';
import { appPath, inDashboard } from '../lib/shell';

// ── Layout helpers ───────────────────────────────────────────────────────────
// Inside the dashboard the shell already provides width and gutters, so
// Container only keeps layout classes (grid, gap…) and a small top gap.
export function Container({ className = '', children }) {
  if (inDashboard()) {
    const kept = className.split(/\s+/).filter((c) => c && !/^(md:|lg:)?(py|pt|pb)-/.test(c)).join(' ');
    return <div className={`${kept} mt-3`}>{children}</div>;
  }
  return <div className={`max-w-7xl mx-auto px-4 md:px-6 ${className}`}>{children}</div>;
}

// Header band on the public site; a card (UmucoCore ds-hero) inside the dashboard.
export function HeroBand({ className = '', children }) {
  if (inDashboard()) {
    return (
      <section className="ds-hero" style={{ minHeight: 0 }}>
        <div className="ds-diamonds" aria-hidden="true" />
        <div className={className.split(/\s+/).filter((c) => !/^(md:|lg:)?(py|pt|pb)-/.test(c)).join(' ')}>{children}</div>
      </section>
    );
  }
  return (
    <section className="bg-[#FDFBF7] border-b border-[#EADBC8]">
      <Container className={className}>{children}</Container>
    </section>
  );
}

export function PageHeader({ eyebrow, title, subtitle, children, back }) {
  const { t } = useLanguage();
  if (inDashboard()) {
    return (
      <section className="ds-hero" style={{ minHeight: 0 }}>
        <div className="ds-diamonds" aria-hidden="true" />
        {back && (
          <Link to={appPath(back)} className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6F5B55] hover:text-[#8D493A] mb-2">
            <ArrowLeft size={14} /> {t('common.back')}
          </Link>
        )}
        {eyebrow && <span className="ds-kicker">{eyebrow}</span>}
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
        {children}
      </section>
    );
  }
  return (
    <section className="bg-[#FDFBF7] border-b border-[#EADBC8]">
      <Container className="py-10 md:py-14">
        {back && (
          <Link to={appPath(back)} className="inline-flex items-center gap-1.5 text-sm font-medium text-[#6F5B55] hover:text-[#8D493A] mb-5">
            <ArrowLeft size={16} /> {t('common.back')}
          </Link>
        )}
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C88542] mb-3">{eyebrow}</p>}
        <h1 className="text-3xl md:text-[42px] leading-tight font-bold text-[#2C1A14] max-w-3xl">{title}</h1>
        {subtitle && <p className="mt-4 text-base md:text-lg text-[#6F5B55] max-w-2xl">{subtitle}</p>}
        {children}
      </Container>
    </section>
  );
}

export function SectionHeader({ title, desc, action }) {
  return (
    <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 mb-6">
      <div className="max-w-2xl">
        <h2 className="text-2xl md:text-3xl font-bold text-[#2C1A14]">{title}</h2>
        {desc && <p className="mt-2 text-[#6F5B55]">{desc}</p>}
      </div>
      {action}
    </div>
  );
}

export function Loading() {
  const { t } = useLanguage();
  return (
    <div className="py-20 flex flex-col items-center gap-3 text-[#8C847E]" role="status">
      <span className="w-8 h-8 rounded-full border-2 border-[#EADBC8] border-t-[#8D493A] animate-spin" />
      <span className="text-sm">{t('common.loading')}</span>
    </div>
  );
}

export function ErrorState({ onRetry }) {
  const { t } = useLanguage();
  return (
    <div className="py-16 text-center">
      <p className="text-[#6F5B55] mb-4">{t('common.error')}</p>
      {onRetry && (
        <button onClick={onRetry} className="px-5 py-2 rounded-[25px] bg-[#8D493A] text-[#FDFBF7] text-sm font-medium hover:bg-[#3E2723]">
          {t('common.retry')}
        </button>
      )}
    </div>
  );
}

// ── Status & verification ────────────────────────────────────────────────────
const STATUS_STYLE = {
  documented: 'bg-[#FDFBF7] text-[#6F5B55] border-[#EADBC8]',
  historical: 'bg-[#EADBC8]/50 text-[#5B2A1E] border-[#EADBC8]',
  active_production: 'bg-[#8D493A] text-[#FDFBF7] border-[#8D493A]',
  commercial: 'bg-[#3E2723] text-[#FDFBF7] border-[#3E2723]',
};

export function StatusBadge({ status }) {
  const { t } = useLanguage();
  if (!status) return null;
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full border text-[11px] font-semibold ${STATUS_STYLE[status] || STATUS_STYLE.documented}`}>
      {t(`status.${status}`)}
    </span>
  );
}

export function VerificationBadge({ status, compact = false }) {
  const { t } = useLanguage();
  const Icon = status === 'verified' ? ShieldCheck : status === 'under_review' ? ShieldAlert : ShieldQuestion;
  const tone = status === 'verified' ? 'text-[#8D493A]' : 'text-[#C88542]';
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${tone}`} title={t(`verify.${status || 'unverified'}`)}>
      <Icon size={14} aria-hidden="true" />
      {!compact && t(`verify.${status || 'unverified'}`)}
    </span>
  );
}

export function Chip({ children, tone }) {
  return (
    <span
      className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold border"
      style={{ color: tone || '#6F5B55', borderColor: tone ? `${tone}40` : '#EADBC8', background: tone ? `${tone}12` : '#FDFBF7' }}
    >
      {children}
    </span>
  );
}

export function VerificationNotice({ status }) {
  const { t } = useLanguage();
  if (status === 'verified') return null;
  return (
    <div className="flex gap-3 items-start rounded-xl border border-[#C88542]/40 bg-[#FEF3C7]/60 px-4 py-3 text-sm text-[#5B2A1E]">
      <ShieldAlert size={18} className="shrink-0 mt-0.5 text-[#C88542]" aria-hidden="true" />
      <p>{t('verify.notice')}</p>
    </div>
  );
}

export function SourcesList({ sources, updatedAt }) {
  const { t, language } = useLanguage();
  const list = Array.isArray(sources) ? sources : [];
  return (
    <div className="rounded-[14px] bg-white border border-[#ECE5DC] p-5">
      <h3 className="text-sm font-semibold text-[#2C1A14] mb-3">{t('common.sources')}</h3>
      {list.length === 0 ? (
        <p className="text-sm text-[#8C847E]">{t('common.noSources')}</p>
      ) : (
        <ul className="space-y-2">
          {list.map((s, i) => (
            <li key={i} className="text-sm text-[#5F5650]">
              {s.url ? (
                <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-[#8D493A] hover:underline">
                  {s.title} <ExternalLink size={12} aria-hidden="true" />
                </a>
              ) : (
                <span className="font-medium text-[#2A211D]">{s.title}</span>
              )}
              {s.publisher && <span className="text-[#8C847E]"> — {s.publisher}</span>}
              {s.year && <span className="text-[#8C847E]"> ({s.year})</span>}
            </li>
          ))}
        </ul>
      )}
      {updatedAt && (
        <p className="mt-3 pt-3 border-t border-[#F2EDE6] text-xs text-[#8C847E]">
          {t('common.lastUpdated', { date: new Date(updatedAt).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-GB') })}
        </p>
      )}
    </div>
  );
}

// ── Save (shared UmucoCore saved items) ──────────────────────────────────────
export function SaveButton({ type, id, title, subtitle, slug, path }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const saved = useSaved();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const isSaved = saved?.isSaved(type, id);

  const onClick = async () => {
    if (!user) { navigate('/login', { state: { from: path } }); return; }
    setBusy(true);
    try { await saved.toggle({ type, id, title, subtitle, slug, path }); } finally { setBusy(false); }
  };

  return (
    <button
      onClick={onClick}
      disabled={busy}
      aria-pressed={!!isSaved}
      className={`inline-flex items-center gap-2 px-4 py-2 rounded-[25px] text-sm font-medium transition-colors border ${
        isSaved
          ? 'bg-[#8D493A] border-[#8D493A] text-[#FDFBF7] hover:bg-[#3E2723]'
          : 'bg-[#FDFBF7] border-[#EADBC8] text-[#8D493A] hover:border-[#8D493A]'
      } disabled:opacity-60`}
    >
      {isSaved ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
      {user ? (isSaved ? t('common.saved') : t('common.save')) : t('common.loginToSave')}
    </button>
  );
}

// ── Search ───────────────────────────────────────────────────────────────────
export function SearchBox({ initial = '', size = 'md', autoFocus = false }) {
  const { t } = useLanguage();
  const [q, setQ] = useState(initial);
  const navigate = useNavigate();
  const big = size === 'lg';
  return (
    <form
      role="search"
      onSubmit={(e) => { e.preventDefault(); if (q.trim()) navigate(appPath(`/search?q=${encodeURIComponent(q.trim())}`)); }}
      className={`flex items-center bg-white border border-[#EADBC8] rounded-[25px] shadow-sm focus-within:border-[#8D493A] transition-colors ${big ? 'pl-5 pr-1.5 py-1.5' : 'pl-4 pr-1 py-1'}`}
    >
      <Search size={big ? 20 : 16} className="text-[#8C847E] shrink-0" aria-hidden="true" />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t('search.placeholder')}
        aria-label={t('search.placeholder')}
        autoFocus={autoFocus}
        className={`flex-1 min-w-0 bg-transparent outline-none px-3 text-[#2A211D] placeholder:text-[#8C847E] ${big ? 'text-base py-2' : 'text-sm py-1.5'}`}
      />
      <button type="submit" className={`shrink-0 rounded-[25px] bg-[#8D493A] hover:bg-[#3E2723] text-[#FDFBF7] font-medium transition-colors ${big ? 'px-6 py-2.5 text-sm' : 'px-4 py-1.5 text-xs'}`}>
        <span className="sr-only md:not-sr-only">{t('search.button')}</span>
        <Search size={14} className="md:hidden" aria-hidden="true" />
      </button>
    </form>
  );
}

export function FilterPills({ label, options, value, onChange }) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={label}>
      <span className="text-xs font-semibold uppercase tracking-wider text-[#8C847E] mr-1">{label}</span>
      {[{ value: '', label: t('filters.all') }, ...options].map((o) => (
        <button
          key={o.value || 'all'}
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
            value === o.value
              ? 'bg-[#8D493A] border-[#8D493A] text-[#FDFBF7]'
              : 'bg-white border-[#EADBC8] text-[#6F5B55] hover:border-[#8D493A] hover:text-[#8D493A]'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function PropertyGrid({ rows }) {
  const visible = rows.filter((r) => r.value != null && r.value !== '');
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-[#ECE5DC] rounded-[14px] overflow-hidden border border-[#ECE5DC]">
      {visible.map((r) => (
        <div key={r.label} className="bg-white px-4 py-3">
          <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#8C847E]">{r.label}</dt>
          <dd className="mt-1 text-sm text-[#2A211D]">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

// ── Minimal, safe markdown (paragraphs, **bold**, *italic*, lists) ───────────
function inline(text, keyBase) {
  const parts = String(text).split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**')) return <strong key={`${keyBase}-${i}`} className="font-semibold text-[#2C1A14]">{p.slice(2, -2)}</strong>;
    if (p.startsWith('*') && p.endsWith('*') && p.length > 2) return <em key={`${keyBase}-${i}`}>{p.slice(1, -1)}</em>;
    return p;
  });
}

export function Prose({ text }) {
  if (!text) return null;
  const blocks = String(text).split(/\n{2,}/);
  return (
    <div className="space-y-4 text-[15px] leading-7 text-[#5F5650]">
      {blocks.map((block, bi) => {
        const lines = block.split('\n');
        const heading = /^(#{2,3})\s+(.+)$/.exec(block.trim());
        if (heading && lines.length === 1) {
          return heading[1].length === 2
            ? <h2 key={bi} className="font-display text-[22px] leading-tight text-[#2B211C] pt-4">{heading[2]}</h2>
            : <h3 key={bi} className="font-display text-[18px] leading-tight text-[#2B211C] pt-2">{heading[2]}</h3>;
        }
        if (lines.every((l) => /^\s*[-•]\s+/.test(l))) {
          return <ul key={bi} className="list-disc pl-5 space-y-1.5">{lines.map((l, li) => <li key={li}>{inline(l.replace(/^\s*[-•]\s+/, ''), `${bi}-${li}`)}</li>)}</ul>;
        }
        if (lines.every((l) => /^\s*\d+\.\s+/.test(l))) {
          return <ol key={bi} className="list-decimal pl-5 space-y-1.5">{lines.map((l, li) => <li key={li}>{inline(l.replace(/^\s*\d+\.\s+/, ''), `${bi}-${li}`)}</li>)}</ol>;
        }
        return <p key={bi}>{inline(block, bi)}</p>;
      })}
    </div>
  );
}
