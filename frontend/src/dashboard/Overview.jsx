import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, BookOpen, Sparkles, Gem, Layers, MapPin, FileText, Award, Lightbulb, Box } from 'lucide-react';
import { useAuth } from '../shared/contexts/AuthContext';
import { useLanguage } from '../shared/contexts/LanguageContext';
import { useApi } from '../hooks/useApi';
import { useSaved } from '../lib/SavedContext';
import { loc, CATEGORY_TONE } from '../lib/localize';
import { MineralArt } from '../components/cards';
import { openMiningChat } from '../components/ChatWidget';
import { UMUCO_URL } from '../lib/localize';
import { appPath } from '../lib/shell';

// Day number, so the "of the day" picks change once a day and are the same for everyone.
const dayIndex = () => Math.floor(Date.now() / 86400000);
const SAVED_ICON = { mining_mineral: Gem, mining_rock: Layers, mining_location: MapPin, mining_article: FileText };

// Layout and class names mirror UmucoCore.rw's dashboard home (pages/Home.jsx + Dashboard.css).
export default function Overview() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const { items: saved } = useSaved();
  const { data } = useApi('/api/mining/overview');

  const counts = data?.counts;
  const minerals = data?.minerals || [];
  const mineral = minerals.length ? minerals[dayIndex() % minerals.length] : null;
  const facts = t('dash.facts').split('|');
  const fact = facts[dayIndex() % facts.length];

  const savedMinerals = saved.filter((i) => i.item_type === 'mining_mineral').length;
  const totalMinerals = counts?.minerals || 0;
  const collectionPct = totalMinerals ? Math.round((savedMinerals / totalMinerals) * 100) : 0;
  const recent = useMemo(() => saved.slice(0, 5), [saved]);
  const firstName = (user?.name || '').split(' ')[0];

  return (
    <div className="dash">
      <div className="dash-main">
        <section className="ds-hero" style={{ minHeight: 0, marginBottom: 12 }}>
          <div className="ds-diamonds" aria-hidden="true" />
          <span className="ds-kicker">{t('nav.dashboard')}</span>
          <h1>{t('dash.greeting', { name: firstName || 'Explorer' })}</h1>
          <p>{t('dash.greetingSub')}</p>
        </section>

        {/* Stat cards */}
        <div className="dash-stats">
          <button type="button" className="dash-stat dash-stat--brand" onClick={() => navigate('/dashboard/saved')}>
            <span className="dash-stat-head"><span>{t('dash.stat.saved')}</span><span className="dash-stat-arrow"><ArrowUpRight size={14} /></span></span>
            <strong className="dash-stat-value">{saved.length}</strong>
            <span className="dash-stat-sub" style={{ color: 'rgba(255,255,255,0.8)' }}>{t('dash.stat.savedSub')}</span>
          </button>
          <button type="button" className="dash-stat" onClick={() => navigate(appPath('/minerals'))}>
            <span className="dash-stat-head"><span>{t('dash.stat.minerals')}</span><span className="dash-stat-arrow"><ArrowUpRight size={14} /></span></span>
            <strong className="dash-stat-value">{counts?.minerals ?? '—'}</strong>
            <span className="dash-stat-sub">{t('dash.stat.mineralsSub')}</span>
          </button>
          <button type="button" className="dash-stat" onClick={() => navigate(appPath('/map'))}>
            <span className="dash-stat-head"><span>{t('dash.stat.places')}</span><span className="dash-stat-arrow"><ArrowUpRight size={14} /></span></span>
            <strong className="dash-stat-value">{counts?.locations ?? '—'}</strong>
            <span className="dash-stat-sub">{t('dash.stat.placesSub')}</span>
          </button>
        </div>

        {/* Mineral of the day */}
        <div className="dash-section-head">
          <span>{t('dash.mineralOfDay')}</span>
          <button type="button" onClick={() => navigate(appPath('/minerals'))}>{t('dash.viewAll')} <ArrowRight size={12} /></button>
        </div>
        {mineral && (
          <article className="dash-highlight">
            <div className="dash-highlight-media">
              <MineralArt tone={CATEGORY_TONE[mineral.category]} seed={mineral.id} className="absolute inset-0 w-full h-full" />
              <span className="dash-tag dash-tag--dark">{t(`category.${mineral.category}`)}</span>
            </div>
            <div className="dash-highlight-body">
              <span className="dash-kicker">{mineral.formula}</span>
              <h2>{loc(mineral, 'name', language)}</h2>
              <p>{loc(mineral, 'summary', language)}</p>
              <div className="dash-highlight-actions">
                <button type="button" className="dash-btn" onClick={() => navigate(appPath(`/minerals/${mineral.slug}`))}>
                  {t('dash.exploreMineral')} <ArrowRight size={11} />
                </button>
                <button type="button" className="dash-icon-btn" onClick={() => openMiningChat(`${loc(mineral, 'name', language)}?`)} aria-label={t('dash.askTitle')}>
                  <Sparkles size={14} />
                </button>
              </div>
            </div>
            <div className="dash-diamonds" aria-hidden="true" />
          </article>
        )}

        {/* Discovery */}
        <div className="dash-section-head"><span>{t('dash.discovery')}</span></div>
        <div className="dash-discovery">
          <article className="dash-compass">
            <div className="dash-compass-bars" aria-hidden="true"><i /><i /><i /><i /></div>
            <span className="dash-tag dash-tag--glass">{t('dash.mapTag')}</span>
            <h3>{t('dash.mapTitle')}</h3>
            <p>{t('dash.mapDesc')}</p>
            <div className="dash-compass-foot">
              <span>{t('map.places', { n: counts?.locations ?? 0 })}</span>
              <button type="button" className="dash-btn dash-btn--light" onClick={() => navigate(appPath('/map'))}>
                {t('dash.mapCta')} <ArrowRight size={12} />
              </button>
            </div>
          </article>

          <article className="dash-quote">
            <span className="dash-quote-mark" aria-hidden="true">?</span>
            <span className="dash-kicker"><Lightbulb size={11} /> {t('dash.didYouKnow')}</span>
            <h3>{fact}</h3>
            <div className="dash-quote-foot">
              <span>{t('dash.factSource')}</span>
              <button type="button" onClick={() => navigate(appPath('/learn'))}><BookOpen size={12} /> {t('nav.learn')}</button>
            </div>
          </article>
        </div>

        {/* Actions */}
        <div className="dash-section-head"><span>{t('dash.actions')}</span></div>
        <div className="dash-actions">
          <button type="button" className="dash-action" onClick={() => openMiningChat()}>
            <span className="dash-action-icon dash-action-icon--pink"><Sparkles size={16} /></span>
            <span><strong>{t('dash.askTitle')} <ArrowRight size={12} /></strong><small>{t('dash.askDesc')}</small></span>
          </button>
          <button type="button" className="dash-action" onClick={() => navigate(appPath('/learn'))}>
            <span className="dash-action-icon dash-action-icon--green"><BookOpen size={16} /></span>
            <span><strong>{t('dash.learnTitle')} <ArrowRight size={12} /></strong><small>{t('dash.learnDesc')}</small></span>
          </button>
          <button type="button" className="dash-action" onClick={() => navigate('/dashboard/models')} style={{ gridColumn: '1 / -1' }}>
            <span className="dash-action-icon dash-action-icon--pink"><Box size={16} /></span>
            <span><strong>{t('model.pageTitle')} <ArrowRight size={12} /></strong><small>{t('model.actionDesc')}</small></span>
          </button>
        </div>
      </div>

      {/* Right rail */}
      <aside className="dash-rail">
        <section className="dash-card dash-xp">
          <span className="dash-xp-title">{t('dash.collection')}</span>
          <div className="dash-xp-count"><strong>{savedMinerals}</strong> / {totalMinerals}</div>
          <div className="dash-xp-track"><span style={{ width: `${collectionPct}%` }} /></div>
          <p>{savedMinerals ? t('dash.collectionSub', { n: savedMinerals, total: totalMinerals }) : t('dash.collectionHint')}</p>
        </section>

        <div className="dash-section-head dash-section-head--rail">
          <span>{t('dash.recent')}</span>
          {saved.length > 0 && <small><button type="button" onClick={() => navigate('/dashboard/saved')}>{t('dash.viewAll')}</button></small>}
        </div>
        <section className="dash-card dash-leaders">
          {recent.length === 0 && <p className="dash-empty">{t('dash.recentEmpty')}</p>}
          {recent.map((item, i) => {
            const Icon = SAVED_ICON[item.item_type] || FileText;
            return (
              <button
                type="button"
                key={item.id}
                className="dash-leader"
                style={{ width: '100%', textAlign: 'left', background: 'transparent' }}
                onClick={() => navigate(appPath(item.item_meta?.path || '/'))}
              >
                <span className={`dash-leader-avatar tone-${i % 5}`}><Icon size={13} /></span>
                <span className="dash-leader-name">{item.item_title}</span>
                <span className="dash-leader-xp">{item.item_subtitle}</span>
              </button>
            );
          })}
        </section>

        <div className="dash-section-head dash-section-head--rail"><span>{t('dash.section.explore')}</span></div>
        <a href={UMUCO_URL} className="dash-card dash-milestone" style={{ display: 'block' }}>
          <div className="dash-milestone-head">
            <span className="dash-milestone-icon"><Award size={16} /></span>
            <div>
              <strong>{t('home.umucoTitle')}</strong>
              <small>{t('home.umucoDesc')}</small>
            </div>
          </div>
        </a>
      </aside>
    </div>
  );
}
