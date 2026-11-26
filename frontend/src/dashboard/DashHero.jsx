import React from 'react';

// Page header card used inside the dashboard (UmucoCore's ds-hero pattern).
export default function DashHero({ kicker, title, subtitle, children }) {
  return (
    <section className="ds-hero" style={{ minHeight: 0 }}>
      <div className="ds-diamonds" aria-hidden="true" />
      {kicker && <span className="ds-kicker">{kicker}</span>}
      <h1>{title}</h1>
      {subtitle && <p>{subtitle}</p>}
      {children}
    </section>
  );
}
