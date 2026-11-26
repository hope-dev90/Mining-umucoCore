import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../shared/contexts/LanguageContext';

export default function NotFound() {
  const { t } = useLanguage();
  return (
    <div className="py-24 text-center px-4">
      <p className="text-6xl font-bold text-[#EADBC8]">404</p>
      <p className="mt-4 text-lg text-[#6F5B55]">{t('common.notFound')}</p>
      <Link to="/" className="mt-6 inline-block bg-[#8D493A] hover:bg-[#3E2723] text-[#FDFBF7] px-6 py-3 rounded-[25px] text-sm font-medium">
        {t('common.goHome')}
      </Link>
    </div>
  );
}
