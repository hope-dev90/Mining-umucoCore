// Content records carry `translations: { rw: {...}, fr: {...} }`.
// Pick the field in the current language, falling back to the English column.
export function loc(record, field, language) {
  if (!record) return '';
  const tr = record.translations?.[language]?.[field];
  return tr != null && tr !== '' ? tr : record[field] ?? '';
}

export function formatDate(value, language) {
  if (!value) return '';
  const locale = { en: 'en-GB', fr: 'fr-FR', rw: 'rw-RW' }[language] || 'en-GB';
  try {
    return new Date(value).toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return new Date(value).toLocaleDateString();
  }
}

export const UMUCO_URL = (import.meta.env.VITE_UMUCO_URL || 'https://umucocore.rw').replace(/\/$/, '');

// Brand palette only (taken from UmucoCore.rw) — used to tell categories apart.
export const CATEGORY_TONE = {
  metallic: '#3E2723',
  industrial: '#6F5B55',
  gemstone: '#8D493A',
  construction: '#C88542',
  energy: '#5B2A1E',
};
export const ROCK_TONE = { igneous: '#8D493A', sedimentary: '#C88542', metamorphic: '#5B2A1E' };
export const KIND_TONE = {
  mining_area: '#8D493A',
  mineral_occurrence: '#C88542',
  geological_site: '#5B2A1E',
  heritage_site: '#6F5B55',
};
