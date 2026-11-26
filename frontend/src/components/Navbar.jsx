import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Globe, Menu, X, ArrowUpRight, LogOut, LayoutDashboard, Search } from 'lucide-react';
import UmucoLogo from '../shared/components/UmucoLogo';
import { useLanguage } from '../shared/contexts/LanguageContext';
import { useAuth } from '../shared/contexts/AuthContext';
import { UMUCO_URL } from '../lib/localize';

export const EDITOR_ROLES = ['admin', 'mining_admin', 'mining_editor'];

// Visual language follows UmucoCore.rw's Navbar (frontend/src/components/Navbar.jsx).
export default function Navbar() {
  const { language, setLanguage, t } = useLanguage();
  const { user, logout } = useAuth();
  const [langOpen, setLangOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const langRef = useRef(null);

  useEffect(() => { setMobileOpen(false); setLangOpen(false); }, [location.pathname]);
  useEffect(() => {
    const close = (e) => { if (langRef.current && !langRef.current.contains(e.target)) setLangOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const languages = [
    { code: 'en', short: 'EN', label: t('settings.english') },
    { code: 'rw', short: 'RW', label: t('settings.kinyarwanda') },
    { code: 'fr', short: 'FR', label: t('settings.french') },
  ];
  const navItems = [
    { to: '/minerals', label: t('nav.minerals') },
    { to: '/rocks', label: t('nav.rocks') },
    { to: '/map', label: t('nav.map') },
    { to: '/geology', label: t('nav.geology') },
    { to: '/mining', label: t('nav.mining') },
    { to: '/learn', label: t('nav.learn') },
  ];

  const linkClass = ({ isActive }) =>
    `relative py-2 transition-colors duration-200 ${isActive ? 'text-[#8D493A] font-semibold' : 'text-[#6F5B55] hover:text-[#8D493A]'}`;

  return (
    <header className="w-full bg-[#FDFBF7]/90 backdrop-blur-md border-b border-[#EADBC8] px-4 md:px-6 py-3 font-sans shadow-sm fixed top-0 left-0 z-50">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2 shrink-0" aria-label="Mining.UmucoCore home">
          <UmucoLogo style={{ width: 36, height: 36, minWidth: 36, overflow: 'hidden', borderRadius: '50%' }} />
          <span className="flex items-baseline gap-1.5">
            <span className="text-[18px] font-bold tracking-wide text-[#8D493A]">UmucoCore</span>
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C88542]">{t('brand.tag')}</span>
          </span>
        </Link>

        <nav className="hidden lg:flex items-center gap-7 text-sm font-medium" aria-label="Main">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} className={linkClass}>
              {({ isActive }) => (
                <>
                  {item.label}
                  {isActive && <span className="absolute -bottom-[13px] left-0 w-full h-[2px] bg-[#8D493A]" />}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-5">
          <button onClick={() => navigate('/search')} className="text-[#8D493A] hover:text-[#3E2723]" aria-label={t('search.button')}>
            <Search size={18} />
          </button>
          <div className="relative" ref={langRef}>
            <button
              onClick={() => setLangOpen((o) => !o)}
              className="flex items-center gap-1.5 text-sm font-semibold text-[#8D493A] hover:text-[#6f5b55] transition-colors"
              aria-haspopup="listbox"
              aria-expanded={langOpen}
              aria-label={t('nav.language')}
            >
              <Globe size={18} />
              <span className="text-xs uppercase font-bold">{languages.find((l) => l.code === language)?.short || 'EN'}</span>
            </button>
            {langOpen && (
              <div className="absolute right-0 mt-2 w-44 bg-[#FDFBF7] border border-[#EADBC8] rounded-xl shadow-lg py-1 z-50" role="listbox">
                {languages.map((l) => (
                  <button
                    key={l.code}
                    role="option"
                    aria-selected={language === l.code}
                    onClick={() => { setLanguage(l.code); setLangOpen(false); }}
                    className={`w-full text-left px-4 py-2 text-xs font-medium hover:bg-[#FCDFD3]/30 hover:text-[#8D493A] ${language === l.code ? 'text-[#8D493A]' : 'text-[#6F5B55]'}`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {user ? (
            <>
              <Link to="/dashboard" className="flex items-center gap-1.5 text-sm font-semibold text-[#8D493A] hover:text-[#3E2723]">
                <LayoutDashboard size={16} />{t('nav.dashboard')}
              </Link>
              <button onClick={logout} className="text-sm font-medium text-[#6F5B55] hover:text-[#8D493A] flex items-center gap-1.5">
                <LogOut size={16} />{t('nav.logout')}
              </button>
            </>
          ) : (
            <Link to="/login" className="text-sm font-medium text-[#8D493A] hover:text-[#6f5b55]">{t('nav.login')}</Link>
          )}

          <a
            href={UMUCO_URL}
            className="flex items-center gap-1.5 bg-[#8D493A] hover:bg-[#3E2723] text-[#FDFBF7] px-5 py-2 text-sm font-medium tracking-wide transition-all rounded-[25px] shadow-sm group"
          >
            {t('nav.backToUmuco')}
            <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </a>
        </div>

        <button
          onClick={() => setMobileOpen((o) => !o)}
          className="lg:hidden text-[#8D493A] hover:text-[#3E2723] p-1"
          aria-label={t('nav.menu')}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-x-0 top-[61px] bg-[#FDFBF7] border-b border-[#EADBC8] shadow-xl z-40 flex flex-col px-6 py-6 gap-6 max-h-[calc(100vh-61px)] overflow-y-auto">
          <nav className="flex flex-col" aria-label="Main">
            {[{ to: '/', label: t('nav.home') }, ...navItems, { to: '/search', label: t('search.button') }].map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) => `text-base font-semibold py-3 border-b border-[#EADBC8]/40 ${isActive ? 'text-[#8D493A]' : 'text-[#6F5B55]'}`}
              >
                {item.label}
              </NavLink>
            ))}
            {user && <NavLink to="/dashboard" className="text-base font-semibold py-3 border-b border-[#EADBC8]/40 text-[#8D493A]">{t('nav.dashboard')}</NavLink>}
          </nav>

          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-[#6F5B55]">{t('nav.language')}</span>
            <div className="flex gap-2">
              {languages.map((l) => (
                <button
                  key={l.code}
                  onClick={() => setLanguage(l.code)}
                  className={`px-3 py-1 text-xs font-bold rounded-lg ${language === l.code ? 'bg-[#8D493A] text-white' : 'border border-[#EADBC8] text-[#6F5B55]'}`}
                >
                  {l.short}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3">
            {user ? (
              <button onClick={logout} className="w-full border border-[#8D493A] text-[#8D493A] font-semibold py-3 rounded-xl text-sm">{t('nav.logout')}</button>
            ) : (
              <Link to="/login" className="w-full text-center border border-[#8D493A] text-[#8D493A] font-semibold py-3 rounded-xl text-sm">{t('nav.login')}</Link>
            )}
            <a href={UMUCO_URL} className="w-full text-center bg-[#8D493A] hover:bg-[#3E2723] text-white font-semibold py-3 rounded-xl text-sm flex items-center justify-center gap-2">
              {t('nav.backToUmuco')} <ArrowUpRight className="w-4 h-4" />
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
