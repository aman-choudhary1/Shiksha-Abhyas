import React from 'react';
import { Sparkles } from 'lucide-react';
import './dashboard.css';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

/* Floating shapes behind the hero text (decorative only) */
export function HeroDeco() {
  return (
    <div className="hero-deco" aria-hidden="true">
      <span className="hero-shape s1" />
      <span className="hero-shape s2" />
      <span className="hero-shape s3" />
      <span className="hero-shape s4" />
      <span className="hero-shape s5" />
    </div>
  );
}

/* Dashboard welcome banner */
export default function Hero({ name, subtitle, actions, aside }) {
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  const firstName = name?.split(' ')[0];
  return (
    <section className="hero">
      <HeroDeco />
      <div className="hero-copy">
        <div className="hero-date"><Sparkles size={12} /> {today}</div>
        <h1>
          {greeting()}{firstName ? `, ${firstName}` : ''} <span className="hero-wave" aria-hidden="true">👋</span>
        </h1>
        {subtitle && <p>{subtitle}</p>}
        {actions && <div className="hero-actions">{actions}</div>}
      </div>
      {aside && <div className="hero-aside">{aside}</div>}
    </section>
  );
}
