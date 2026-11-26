import React from 'react';
import { Link } from 'react-router-dom';
import UmucoLogo from '../shared/components/UmucoLogo';
import { useLanguage } from '../shared/contexts/LanguageContext';
import { UMUCO_URL } from '../lib/localize';

// Same dark brand footer as UmucoCore.rw (bg var(--primary-dark)).
export default function Footer() {
  const { t } = useLanguage();
  const col = 'text-sm text-white/70 hover:text-white transition-colors';
  return (
    <footer className="w-full bg-[var(--primary-dark)] text-white font-sans px-6 pt-14 pb-8">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-white/10">
          <div className="lg:col-span-5">
            <div className="flex items-center gap-2.5">
              <UmucoLogo style={{ width: 40, height: 40, borderRadius: '50%', overflow: 'hidden' }} />
              <span className="text-xl font-bold tracking-wide">UmucoCore <span className="text-[#FCDFD3] text-sm font-semibold uppercase tracking-[0.16em]">{t('brand.tag')}</span></span>
            </div>
            <p className="mt-4 text-lg font-medium text-[#FCDFD3]">{t('footer.tagline')}</p>
            <p className="mt-1 text-sm text-white/60">{t('footer.part')}</p>
          </div>
          <div className="lg:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-white/50 mb-4">{t('footer.explore')}</h3>
            <ul className="space-y-2.5">
              <li><Link to="/minerals" className={col}>{t('nav.minerals')}</Link></li>
              <li><Link to="/rocks" className={col}>{t('nav.rocks')}</Link></li>
              <li><Link to="/map" className={col}>{t('nav.map')}</Link></li>
            </ul>
          </div>
          <div className="lg:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-white/50 mb-4">{t('footer.learn')}</h3>
            <ul className="space-y-2.5">
              <li><Link to="/geology" className={col}>{t('nav.geology')}</Link></li>
              <li><Link to="/mining" className={col}>{t('nav.mining')}</Link></li>
              <li><Link to="/learn" className={col}>{t('nav.learn')}</Link></li>
            </ul>
          </div>
          <div className="lg:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-white/50 mb-4">{t('footer.ecosystem')}</h3>
            <ul className="space-y-2.5">
              <li><a href={UMUCO_URL} className={col}>UmucoCore.rw</a></li>
              <li><span className="text-sm text-white">Mining.UmucoCore.rw</span></li>
            </ul>
          </div>
        </div>
        <div className="pt-6 flex flex-col md:flex-row gap-3 md:items-center md:justify-between text-xs text-white/50">
          <p className="max-w-2xl">{t('footer.disclaimer')}</p>
          <p>© {new Date().getFullYear()} UmucoCore</p>
        </div>
      </div>
    </footer>
  );
}
