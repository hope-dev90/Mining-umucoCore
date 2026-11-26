import React, { useEffect, useState } from 'react';
import { Box, Rotate3d } from 'lucide-react';
import { useLanguage } from '../shared/contexts/LanguageContext';
import { assetUrl } from '../shared/config/api';

// Loads <model-viewer> only when a record actually has a model, so pages
// without 3D never download the viewer.
let viewerPromise = null;
const loadViewer = () => (viewerPromise ??= import('@google/model-viewer'));

/**
 * Reserved 3D slot for minerals, rocks and places.
 * - With `src` (.glb / .gltf): interactive viewer (drag to rotate, scroll to zoom).
 * - Without: a placeholder that keeps the space so layouts don't shift when models arrive.
 */
export default function ModelSlot({ src, credit, title, ratio = '16 / 10', compact = false, className = '' }) {
  const { t } = useLanguage();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!src) return undefined;
    let alive = true;
    setFailed(false);
    loadViewer().then(() => alive && setReady(true)).catch(() => alive && setFailed(true));
    return () => { alive = false; };
  }, [src]);

  const frame = `relative w-full overflow-hidden rounded-[14px] border ${className}`;

  if (!src || failed) {
    return (
      <div
        className={`${frame} border-dashed border-[#E3D3C2] bg-[#FBF7F1] flex flex-col items-center justify-center text-center px-4`}
        style={{ aspectRatio: ratio }}
        role="img"
        aria-label={t('model.placeholderAria', { name: title || '' })}
      >
        <div
          className="absolute inset-0 opacity-[0.35] pointer-events-none"
          style={{ backgroundImage: 'linear-gradient(#EADBC8 1px, transparent 1px), linear-gradient(90deg, #EADBC8 1px, transparent 1px)', backgroundSize: '22px 22px' }}
          aria-hidden="true"
        />
        <span className={`relative ${compact ? 'w-9 h-9' : 'w-12 h-12'} rounded-xl bg-white border border-[#EADBC8] text-[#8D493A] flex items-center justify-center shadow-sm`}>
          <Box size={compact ? 17 : 22} strokeWidth={1.6} />
        </span>
        <p className={`relative mt-2.5 font-semibold text-[#2C1A14] ${compact ? 'text-xs' : 'text-sm'}`}>
          {failed ? t('model.loadError') : t('model.soon')}
        </p>
        {!compact && <p className="relative mt-1 text-xs text-[#8C847E] max-w-xs">{t('model.soonSub')}</p>}
      </div>
    );
  }

  return (
    <figure className="m-0">
      <div className={`${frame} border-[#EADBC8] bg-gradient-to-b from-[#FDFBF7] to-[#F1E7DA]`} style={{ aspectRatio: ratio }}>
        {ready ? (
          <model-viewer
            src={assetUrl(src)}
            alt={t('model.alt', { name: title || '' })}
            camera-controls=""
            auto-rotate=""
            touch-action="pan-y"
            shadow-intensity="0.7"
            exposure="1"
            loading="lazy"
            style={{ width: '100%', height: '100%', background: 'transparent', '--poster-color': 'transparent' }}
            onError={() => setFailed(true)}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-[#8C847E]">{t('common.loading')}</div>
        )}
        <span className="absolute left-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 border border-[#EADBC8] px-2.5 py-1 text-[11px] font-medium text-[#6F5B55] pointer-events-none">
          <Rotate3d size={12} /> {t('model.hint')}
        </span>
      </div>
      {credit && !compact && <figcaption className="mt-2 text-xs text-[#8C847E]">{t('model.credit', { credit })}</figcaption>}
    </figure>
  );
}
