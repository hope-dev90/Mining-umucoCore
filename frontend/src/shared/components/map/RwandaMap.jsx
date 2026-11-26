// Copied unchanged from UmucoCore.rw (frontend/src/components/Map/RwandaMap.jsx).
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { List, Map as MapIcon, Minus, Plus, RotateCcw } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { DISTRICTS, MAP_ATTRIBUTION, PROVINCES, VIEW_H, VIEW_W, project, unproject } from '../../data/rwandaMap';
import './RwandaMap.css';

// A self-contained map of Rwanda's provinces and districts (inline SVG, no
// tiles, no network). Pan by dragging, pinch or the arrow keys; zoom with the
// buttons, the wheel or +/-. Every marker is a real button, and "List" shows
// the same places as a plain list for screen readers and small screens.

const FULL = { x: 0, y: 0, w: VIEW_W, h: VIEW_H };
const MAX_ZOOM = 8;
const PAD = 60;

function clampView(v) {
  const w = Math.min(VIEW_W, Math.max(VIEW_W / MAX_ZOOM, v.w));
  const h = (w * VIEW_H) / VIEW_W;
  const x = Math.min(VIEW_W - w + PAD, Math.max(-PAD, v.x));
  const y = Math.min(VIEW_H - h + PAD, Math.max(-PAD, v.y));
  return w >= VIEW_W ? { ...FULL } : { x, y, w, h };
}

function zoomAround(v, factor, cx, cy) {
  const w = v.w * factor;
  const h = v.h * factor;
  return clampView({ x: cx - (cx - v.x) * factor, y: cy - (cy - v.y) * factor, w, h });
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * @param {{
 *   markers: Array<{ id: string, lat: number, lng: number, label: string, tone?: string, badge?: string, description?: string }>,
 *   selectedId?: string|null,
 *   onSelect?: (marker) => void,
 *   onPick?: (lat: number, lng: number) => void,   // click on the map away from a marker
 *   highlightProvince?: string|null,               // 'Kigali' | 'North' | 'South' | 'East' | 'West'
 *   label: string,                                  // accessible name of the map
 *   className?: string,
 * }} props
 */
export default function RwandaMap({ markers = [], selectedId = null, onSelect, onPick, highlightProvince = null, label, className = '' }) {
  const { t } = useLanguage();
  const svgRef = useRef(null);
  const boxRef = useRef(null);
  const animRef = useRef(0);
  const pointers = useRef(new Map());
  const gesture = useRef({ moved: false, startDist: 0, startView: null });
  const [view, setView] = useState(FULL);
  const viewRef = useRef(view);
  useEffect(() => { viewRef.current = view; }, [view]);
  const [hoverId, setHoverId] = useState(null);
  const [listMode, setListMode] = useState(false);
  const hintId = `rmap-hint-${useId()}`;

  const placed = useMemo(
    () => markers
      .filter((m) => Number.isFinite(Number(m.lat)) && Number.isFinite(Number(m.lng)))
      .map((m) => ({ ...m, ...project(Number(m.lat), Number(m.lng)) })),
    [markers],
  );

  const stopAnim = () => cancelAnimationFrame(animRef.current);

  const animateTo = useCallback((target) => {
    stopAnim();
    const to = clampView(target);
    if (prefersReducedMotion()) { setView(to); return; }
    const from = viewRef.current;
    const start = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - start) / 550);
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      setView({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, w: from.w + (to.w - from.w) * e, h: from.h + (to.h - from.h) * e });
      if (k < 1) animRef.current = requestAnimationFrame(step);
    };
    animRef.current = requestAnimationFrame(step);
  }, []);

  useEffect(() => stopAnim, []);

  // Bring the selected marker into view (zooming in a little if we are at full extent).
  const lastSelected = useRef(selectedId); // a selection present on first render keeps the full view
  useEffect(() => {
    if (!selectedId || selectedId === lastSelected.current) { lastSelected.current = selectedId; return; }
    lastSelected.current = selectedId;
    const m = placed.find((p) => p.id === selectedId);
    if (!m) return;
    const v = viewRef.current;
    const w = Math.min(v.w, VIEW_W / 2.5);
    const h = (w * VIEW_H) / VIEW_W;
    animateTo({ x: m.x - w / 2, y: m.y - h / 2, w, h });
  }, [selectedId, placed, animateTo]);

  const toMap = (clientX, clientY) => {
    const svg = svgRef.current;
    const r = svg.getBoundingClientRect();
    const v = viewRef.current;
    return { x: v.x + ((clientX - r.left) / r.width) * v.w, y: v.y + ((clientY - r.top) / r.height) * v.h };
  };

  const zoomBy = useCallback((factor) => {
    stopAnim();
    const v = viewRef.current;
    setView(zoomAround(v, factor, v.x + v.w / 2, v.y + v.h / 2));
  }, []);

  // Wheel zoom needs a non-passive listener so the page does not scroll.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      stopAnim();
      const p = toMap(e.clientX, e.clientY);
      setView((v) => zoomAround(v, e.deltaY < 0 ? 0.8 : 1.25, p.x, p.y));
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [listMode]);

  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    stopAnim();
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    gesture.current.moved = false;
    gesture.current.startView = viewRef.current;
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current.startDist = Math.hypot(a.x - b.x, a.y - b.y);
    }
  };

  const onPointerMove = (e) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const r = svgRef.current.getBoundingClientRect();
    if (pointers.current.size === 1) {
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      if (!gesture.current.moved && Math.hypot(dx, dy) < 4) return;
      if (!gesture.current.moved) { try { svgRef.current.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } }
      gesture.current.moved = true;
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      setView((v) => clampView({ ...v, x: v.x - (dx / r.width) * v.w, y: v.y - (dy / r.height) * v.h }));
    } else if (pointers.current.size === 2) {
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (!gesture.current.startDist) return;
      gesture.current.moved = true;
      const sv = gesture.current.startView;
      const mid = { x: sv.x + (((a.x + b.x) / 2 - r.left) / r.width) * sv.w, y: sv.y + (((a.y + b.y) / 2 - r.top) / r.height) * sv.h };
      setView(zoomAround(sv, gesture.current.startDist / dist, mid.x, mid.y));
    }
  };

  const onPointerUp = (e) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) gesture.current.startDist = 0;
  };

  const onBackgroundClick = (e) => {
    if (gesture.current.moved || !onPick) return;
    const p = toMap(e.clientX, e.clientY);
    const { lat, lng } = unproject(p.x, p.y);
    onPick(lat, lng);
  };

  const onKeyDown = (e) => {
    const v = viewRef.current;
    const step = 0.15;
    const moves = { ArrowLeft: [-v.w * step, 0], ArrowRight: [v.w * step, 0], ArrowUp: [0, -v.h * step], ArrowDown: [0, v.h * step] };
    if (moves[e.key]) {
      e.preventDefault();
      stopAnim();
      setView(clampView({ ...v, x: v.x + moves[e.key][0], y: v.y + moves[e.key][1] }));
    } else if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomBy(0.8); }
    else if (e.key === '-' || e.key === '_') { e.preventDefault(); zoomBy(1.25); }
    else if (e.key === '0') { e.preventDefault(); animateTo(FULL); }
  };

  const k = view.w / VIEW_W;               // map units per "full-view" unit
  const zoom = VIEW_W / view.w;
  const tipId = hoverId || null;
  const tip = tipId ? placed.find((m) => m.id === tipId) : null;
  const pct = (m) => ({ left: `${((m.x - view.x) / view.w) * 100}%`, top: `${((m.y - view.y) / view.h) * 100}%` });

  const select = (m) => onSelect?.(m);

  return (
    <div className={`rmap ${className}`}>
      <div className="rmap-toolbar">
        <button type="button" className="rmap-tool" onClick={() => setListMode((x) => !x)} aria-pressed={listMode}>
          {listMode ? <MapIcon size={14} aria-hidden="true" /> : <List size={14} aria-hidden="true" />}
          {listMode ? t('map.showMap') : t('map.showList')}
        </button>
        {!listMode && (
          <div className="rmap-zoom" role="group" aria-label={t('map.zoomControls')}>
            <button type="button" className="rmap-tool rmap-tool--icon" onClick={() => zoomBy(0.7)} aria-label={t('map.zoomIn')} disabled={zoom >= MAX_ZOOM - 0.01}><Plus size={15} aria-hidden="true" /></button>
            <button type="button" className="rmap-tool rmap-tool--icon" onClick={() => zoomBy(1 / 0.7)} aria-label={t('map.zoomOut')} disabled={zoom <= 1.001}><Minus size={15} aria-hidden="true" /></button>
            <button type="button" className="rmap-tool rmap-tool--icon" onClick={() => animateTo(FULL)} aria-label={t('map.resetView')} disabled={zoom <= 1.001}><RotateCcw size={14} aria-hidden="true" /></button>
          </div>
        )}
      </div>

      {listMode ? (
        <ul className="rmap-list" aria-label={label}>
          {placed.map((m) => (
            <li key={m.id}>
              <button type="button" aria-pressed={m.id === selectedId} className={m.id === selectedId ? 'is-active' : ''} onClick={() => select(m)}>
                <span className={`rmap-list-dot rmap-tone-${m.tone || 'earth'}`} aria-hidden="true" />
                <span className="rmap-list-name">{m.label}</span>
                {m.badge && <span className="rmap-badge">{m.badge}</span>}
                {m.description && <small>{m.description}</small>}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rmap-box" ref={boxRef}>
          <svg
            ref={svgRef}
            className="rmap-svg"
            viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
            role="group"
            aria-label={label}
            aria-describedby={hintId}
            tabIndex={0}
            onKeyDown={onKeyDown}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            <rect x={-2000} y={-2000} width={VIEW_W + 4000} height={VIEW_H + 4000} className="rmap-sea" onClick={onBackgroundClick} />
            <g onClick={onBackgroundClick} aria-hidden="true">
              {PROVINCES.map((p) => (
                <path key={p.id} d={p.d} className={`rmap-province${highlightProvince && highlightProvince !== 'All' ? (p.id === highlightProvince ? ' is-highlight' : ' is-dim') : ''}`} />
              ))}
              {DISTRICTS.map((d) => <path key={d.name} d={d.d} className="rmap-district" vectorEffect="non-scaling-stroke" />)}
              {PROVINCES.map((p) => <path key={`b-${p.id}`} d={p.d} className="rmap-province-line" vectorEffect="non-scaling-stroke" />)}
              {zoom < 2.2
                ? PROVINCES.map((p) => (
                  <text key={`l-${p.id}`} x={p.label[0]} y={p.label[1]} className="rmap-label rmap-label--province" style={{ fontSize: 20 * k }}>
                    {t(`map.province.${p.id}`)}
                  </text>
                ))
                : DISTRICTS.map((d) => (
                  <text key={`l-${d.name}`} x={d.label[0]} y={d.label[1]} className="rmap-label" style={{ fontSize: 15 * k }}>{d.name}</text>
                ))}
            </g>
            {placed.map((m) => {
              const sel = m.id === selectedId;
              return (
                <g
                  key={m.id}
                  className={`rmap-marker rmap-tone-${m.tone || 'earth'}${sel ? ' is-selected' : ''}`}
                  transform={`translate(${m.x} ${m.y})`}
                  role="button"
                  tabIndex={0}
                  aria-label={m.badge ? `${m.label} (${m.badge})` : m.label}
                  aria-pressed={sel}
                  onClick={(e) => { e.stopPropagation(); if (!gesture.current.moved) select(m); }}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); select(m); } }}
                  onPointerEnter={() => setHoverId(m.id)}
                  onPointerLeave={() => setHoverId((h) => (h === m.id ? null : h))}
                  onFocus={() => setHoverId(m.id)}
                  onBlur={() => setHoverId((h) => (h === m.id ? null : h))}
                >
                  <circle r={22 * k} className="rmap-hit" />
                  <circle r={(sel ? 10 : 7.5) * k} className="rmap-dot" strokeWidth={3 * k} />
                  {m.badge && (
                    <text y={-14 * k} className="rmap-marker-badge" style={{ fontSize: 13 * k }}>{m.badge}</text>
                  )}
                </g>
              );
            })}
          </svg>
          {(tip || selectedId) && (() => {
            const m = tip || placed.find((p) => p.id === selectedId);
            if (!m) return null;
            return <div className="rmap-tip" style={pct(m)} aria-hidden="true">{m.label}</div>;
          })()}
          <p id={hintId} className="rmap-sr">{t('map.keyboardHint')}</p>
        </div>
      )}
      <p className="rmap-attribution">{MAP_ATTRIBUTION}</p>
    </div>
  );
}
