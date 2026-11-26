import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Map as MapIcon, Mountain, Pickaxe, GraduationCap, Leaf, Sparkles, ArrowUpRight } from 'lucide-react';
import { useLanguage } from '../shared/contexts/LanguageContext';
import { useApi } from '../hooks/useApi';
import { Container, SectionHeader, SearchBox, Loading, ErrorState } from '../components/ui';
import { MineralCard, RockCard } from '../components/cards';
import MiningMap from '../components/MiningMap';
import { openMiningChat } from '../components/ChatWidget';
import { UMUCO_URL } from '../lib/localize';

// "Beneath the surface": a stylised cross-section of Rwanda's hills —
// laterite cover, folded metasediments, granite and mineralised pegmatite veins.
function CrossSection() {
  return (
    <svg viewBox="0 0 560 420" className="w-full h-auto" role="img" aria-label="Illustrated geological cross-section beneath Rwanda's hills">
      <defs>
        <clipPath id="ground"><path d="M0 120 C 60 70, 110 70, 160 110 C 205 146, 240 70, 300 64 C 360 58, 380 126, 430 118 C 480 110, 510 72, 560 90 L560 420 L0 420 Z" /></clipPath>
      </defs>
      <rect width="560" height="420" fill="#FDFBF7" />
      <g clipPath="url(#ground)">
        <rect width="560" height="420" fill="#8D493A" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <path key={i} d={`M-20 ${190 + i * 26} C 120 ${150 + i * 26}, 230 ${240 + i * 22}, 360 ${196 + i * 24} S 520 ${170 + i * 26}, 600 ${200 + i * 24}`} stroke="#74392D" strokeWidth="9" fill="none" opacity="0.55" />
        ))}
        <path d="M0 120 C 60 70, 110 70, 160 110 C 205 146, 240 70, 300 64 C 360 58, 380 126, 430 118 C 480 110, 510 72, 560 90 L560 150 C 500 140, 470 168, 420 160 C 370 152, 350 104, 300 110 C 250 116, 220 182, 160 160 C 110 140, 60 116, 0 160 Z" fill="#C88542" />
        <path d="M150 420 C 160 330, 230 288, 300 292 C 380 296, 430 350, 440 420 Z" fill="#5B2A1E" />
        {[[200, 340], [262, 318], [330, 326], [392, 360], [240, 380], [350, 390]].map(([x, y], i) => (
          <g key={i} opacity="0.5">
            <circle cx={x} cy={y} r="3" fill="#FCDFD3" />
          </g>
        ))}
        <path d="M300 292 L 318 230 L 336 190 L 352 150" stroke="#FCDFD3" strokeWidth="6" fill="none" strokeLinecap="round" />
        <path d="M236 300 L 214 246 L 206 200" stroke="#FCDFD3" strokeWidth="5" fill="none" strokeLinecap="round" />
        <path d="M384 318 L 420 270 L 446 236" stroke="#FCDFD3" strokeWidth="4" fill="none" strokeLinecap="round" />
        {[[336, 192], [214, 248], [420, 270]].map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y})`}>
            <polygon points="0,-11 10,-5 10,6 0,12 -10,6 -10,-5" fill="#2C1A14" />
            <polygon points="0,-11 10,-5 0,1 -10,-5" fill="#FDFBF7" opacity="0.35" />
          </g>
        ))}
      </g>
      <path d="M0 120 C 60 70, 110 70, 160 110 C 205 146, 240 70, 300 64 C 360 58, 380 126, 430 118 C 480 110, 510 72, 560 90" stroke="#2C1A14" strokeWidth="2" fill="none" />
      <g fontFamily="Outfit, sans-serif" fontSize="12" fontWeight="600">
        <g transform="translate(470 132)"><rect x="-4" y="-12" width="78" height="18" rx="9" fill="#FDFBF7" /><text fill="#5B2A1E">Laterite</text></g>
        <g transform="translate(24 232)"><rect x="-4" y="-12" width="112" height="18" rx="9" fill="#FDFBF7" /><text fill="#5B2A1E">Metasediments</text></g>
        <g transform="translate(270 404)"><rect x="-4" y="-12" width="58" height="18" rx="9" fill="#FDFBF7" /><text fill="#5B2A1E">Granite</text></g>
        <g transform="translate(362 152)"><rect x="-4" y="-12" width="128" height="18" rx="9" fill="#FDFBF7" /><text fill="#5B2A1E">Mineralised vein</text></g>
      </g>
    </svg>
  );
}

function Stat({ value, label }) {
  return (
    <div>
      <div className="text-3xl font-bold text-[#8D493A]">{value ?? '—'}</div>
      <div className="text-xs font-medium uppercase tracking-wider text-[#8C847E] mt-1">{label}</div>
    </div>
  );
}

export default function Home() {
  const { t } = useLanguage();
  const overview = useApi('/api/mining/overview');
  const locations = useApi('/api/mining/locations');
  const counts = overview.data?.counts;
  const samples = t('home.aiSamples').split('|');

  const explore = [
    { to: '/geology', icon: Mountain, title: t('home.geologyTitle'), desc: t('home.geologyDesc') },
    { to: '/mining', icon: Pickaxe, title: t('home.miningTitle'), desc: t('home.miningDesc') },
    { to: '/learn', icon: GraduationCap, title: t('home.learnTitle'), desc: t('home.learnDesc') },
    { to: '/mining?section=sustainability', icon: Leaf, title: t('home.sustainTitle'), desc: t('home.sustainDesc') },
  ];

  return (
    <>
      {/* Hero */}
      <section className="bg-[#FDFBF7] border-b border-[#EADBC8] overflow-hidden">
        <Container className="grid lg:grid-cols-[1.05fr_1fr] gap-10 lg:gap-14 items-center py-12 md:py-16">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#C88542]">
              <span className="w-6 h-px bg-[#C88542]" /> {t('hero.eyebrow')}
            </p>
            <h1 className="mt-4 text-4xl md:text-[54px] leading-[1.05] font-bold text-[#2C1A14]">{t('hero.title')}</h1>
            <p className="mt-5 text-lg text-[#6F5B55] max-w-xl">{t('hero.subtitle')}</p>
            <div className="mt-7 max-w-xl"><SearchBox size="lg" /></div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/minerals" className="inline-flex items-center gap-2 bg-[#8D493A] hover:bg-[#3E2723] text-[#FDFBF7] px-6 py-3 rounded-[25px] text-sm font-medium transition-colors group">
                {t('hero.explore')} <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
              </Link>
              <Link to="/map" className="inline-flex items-center gap-2 border border-[#8D493A] text-[#8D493A] hover:bg-[#8D493A]/5 px-6 py-3 rounded-[25px] text-sm font-medium transition-colors">
                <MapIcon size={16} /> {t('hero.map')}
              </Link>
            </div>
            <div className="mt-10 grid grid-cols-4 gap-4 max-w-lg">
              <Stat value={counts?.minerals} label={t('home.stats.minerals')} />
              <Stat value={counts?.rocks} label={t('home.stats.rocks')} />
              <Stat value={counts?.locations} label={t('home.stats.locations')} />
              <Stat value={counts?.regions} label={t('home.stats.regions')} />
            </div>
          </div>
          <div className="rounded-[18px] border border-[#EADBC8] overflow-hidden shadow-[0_16px_40px_rgba(44,26,20,0.14)]">
            <CrossSection />
          </div>
        </Container>
      </section>

      {/* Featured minerals */}
      <section className="py-14 md:py-20">
        <Container>
          <SectionHeader
            title={t('home.featuredMinerals')}
            desc={t('home.featuredMineralsDesc')}
            action={<Link to="/minerals" className="inline-flex items-center gap-1 text-sm font-semibold text-[#8D493A] hover:text-[#3E2723]">{t('home.viewAll')} <ArrowRight size={16} /></Link>}
          />
          {overview.loading ? <Loading /> : overview.error ? <ErrorState onRetry={overview.reload} /> : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {overview.data.minerals.slice(0, 4).map((m) => <MineralCard key={m.id} mineral={m} />)}
            </div>
          )}
        </Container>
      </section>

      {/* Map preview */}
      <section className="py-14 md:py-20 bg-[#FDFBF7] border-y border-[#EADBC8]">
        <Container className="grid lg:grid-cols-[1fr_1.4fr] gap-10 items-center">
          <div>
            <h2 className="text-2xl md:text-3xl font-bold text-[#2C1A14]">{t('home.mapTitle')}</h2>
            <p className="mt-3 text-[#6F5B55]">{t('home.mapDesc')}</p>
            <Link to="/map" className="mt-6 inline-flex items-center gap-2 bg-[#8D493A] hover:bg-[#3E2723] text-[#FDFBF7] px-6 py-3 rounded-[25px] text-sm font-medium transition-colors">
              <MapIcon size={16} /> {t('home.openMap')}
            </Link>
          </div>
          <Link to="/map" className="block" aria-label={t('home.openMap')}>
            <div className="pointer-events-none">
              <MiningMap locations={locations.data || []} height={340} interactive={false} />
            </div>
          </Link>
        </Container>
      </section>

      {/* Rocks */}
      <section className="py-14 md:py-20">
        <Container>
          <SectionHeader
            title={t('home.rocks')}
            desc={t('home.rocksDesc')}
            action={<Link to="/rocks" className="inline-flex items-center gap-1 text-sm font-semibold text-[#8D493A] hover:text-[#3E2723]">{t('home.viewAll')} <ArrowRight size={16} /></Link>}
          />
          {overview.data && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {overview.data.rocks.slice(0, 3).map((r) => <RockCard key={r.id} rock={r} />)}
            </div>
          )}
        </Container>
      </section>

      {/* Geology / mining / learning / sustainability */}
      <section className="pb-14 md:pb-20">
        <Container className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {explore.map(({ to, icon: Icon, title, desc }) => (
            <Link key={to} to={to} className="group bg-white border border-[#ECE5DC] rounded-[14px] p-6 hover:border-[#8D493A]/40 hover:shadow-[0_8px_24px_rgba(44,26,20,0.09)] transition-all">
              <span className="inline-flex w-11 h-11 rounded-xl bg-[#F6E3DB] text-[#8D493A] items-center justify-center"><Icon size={20} /></span>
              <h3 className="mt-4 text-lg font-semibold text-[#2C1A14] group-hover:text-[#8D493A]">{title}</h3>
              <p className="mt-2 text-sm text-[#6F5B55]">{desc}</p>
            </Link>
          ))}
        </Container>
      </section>

      {/* AI assistant */}
      <section className="py-14 md:py-20 bg-[var(--brand-gradient)]" style={{ background: 'var(--brand-gradient)' }}>
        <Container className="grid lg:grid-cols-2 gap-10 items-center text-[#FDFBF7]">
          <div>
            <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#FCDFD3]"><Sparkles size={14} /> AI</span>
            <h2 className="mt-3 text-3xl md:text-4xl font-bold">{t('home.aiTitle')}</h2>
            <p className="mt-4 text-[#FDFBF7]/80 max-w-xl">{t('home.aiDesc')}</p>
            <button onClick={() => openMiningChat()} className="mt-6 inline-flex items-center gap-2 bg-[#FDFBF7] text-[#8D493A] hover:bg-[#FCDFD3] px-6 py-3 rounded-[25px] text-sm font-semibold transition-colors">
              {t('home.aiCta')} <ArrowRight size={16} />
            </button>
          </div>
          <div className="flex flex-col gap-3">
            {samples.map((q) => (
              <button key={q} onClick={() => openMiningChat(q)} className="text-left bg-[#FDFBF7]/10 hover:bg-[#FDFBF7]/20 border border-[#FDFBF7]/20 rounded-xl px-5 py-4 text-[15px] font-medium transition-colors">
                “{q}”
              </button>
            ))}
          </div>
        </Container>
      </section>

      {/* UmucoCore connection */}
      <section className="py-14 md:py-16">
        <Container>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white border border-[#ECE5DC] rounded-[14px] p-8">
            <div>
              <h2 className="text-2xl font-bold text-[#2C1A14]">{t('home.umucoTitle')}</h2>
              <p className="mt-2 text-[#6F5B55]">{t('home.umucoDesc')}</p>
            </div>
            <a href={UMUCO_URL} className="shrink-0 inline-flex items-center gap-2 border border-[#8D493A] text-[#8D493A] hover:bg-[#8D493A] hover:text-[#FDFBF7] px-6 py-3 rounded-[25px] text-sm font-medium transition-colors">
              {t('home.umucoCta')} <ArrowUpRight size={16} />
            </a>
          </div>
        </Container>
      </section>
    </>
  );
}
