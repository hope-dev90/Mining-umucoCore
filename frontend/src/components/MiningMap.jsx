import React, { useMemo } from 'react';
import { useLanguage } from '../shared/contexts/LanguageContext';
// UmucoCore's own SVG map of Rwanda (provinces + districts, no tiles, works
// offline) and the HeritageMap panel styles, both copied unchanged.
import RwandaMap from '../shared/components/map/RwandaMap';
import '../shared/styles/HeritageMap.css';
import './MiningMap.css';

// Each place type gets its own marker tone class (rmap-tone-<kind>, defined in
// MiningMap.css with the same colours as KIND_TONE in lib/localize.js).

/**
 * Mining map in UmucoCore's HeritageMap layout: the SVG Rwanda map on the
 * left and an optional side panel on the right. Places are stored at
 * district precision, which matches the district outlines drawn on the map.
 */
export default function MiningMap({ locations = [], selected = null, onSelect, panel = null, interactive = true }) {
  const { t } = useLanguage();
  const byId = useMemo(() => new Map(locations.map((l) => [String(l.id), l])), [locations]);
  const markers = useMemo(
    () => locations
      .filter((l) => l.lat != null && l.lng != null)
      .map((l) => ({
        id: String(l.id),
        lat: Number(l.lat),
        lng: Number(l.lng),
        label: l.name,
        tone: l.kind || 'earth',
        description: l.district ? t('common.district', { d: l.district }) : undefined,
      })),
    [locations, t],
  );

  return (
    <div className={`hm-layout mm-layout ${panel ? '' : 'hm-layout--map-only'} ${interactive ? '' : 'mm-static'}`}>
      <div className="hm-map-box">
        <RwandaMap
          markers={markers}
          selectedId={selected ? String(selected.id) : null}
          onSelect={(m) => onSelect?.(byId.get(m.id))}
          label={t('map.title')}
        />
      </div>
      {panel && <aside className="hm-side-panel mm-side-panel" aria-live="polite">{panel}</aside>}
    </div>
  );
}
