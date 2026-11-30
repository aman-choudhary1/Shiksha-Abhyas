import React from 'react';
import './dashboard.css';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

/* Dashboard welcome banner */
export default function Hero({ name, subtitle, actions, aside }) {
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  const firstName = name?.split(' ')[0];
  return (
    <section className="hero">
      <div className="hero-copy">
        <div className="hero-date">{today}</div>
        <h1>{greeting()}{firstName ? `, ${firstName}` : ''}</h1>
        {subtitle && <p>{subtitle}</p>}
        {actions && <div className="hero-actions">{actions}</div>}
      </div>
      {aside && <div className="hero-aside">{aside}</div>}
    </section>
  );
}
