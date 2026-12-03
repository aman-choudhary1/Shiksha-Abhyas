import React, { useId, useState } from 'react';
import './dashboard.css';

/* Small, dependency-free charts. Every value is readable as text, not only by colour. */

const fmt = (n) => Number(n || 0).toLocaleString('en-IN');

/* Horizontal bars: compare amounts across named categories (single hue) */
export function BarList({ items, limit = 6, unit = '', max: fixedMax }) {
  const [all, setAll] = useState(false);
  const max = fixedMax || Math.max(1, ...items.map((i) => i.value));
  const visible = all ? items : items.slice(0, limit);

  return (
    <div>
      <ul className="bars">
        {visible.map((item, i) => (
          <li key={item.label} className="bars-row" title={`${item.label}: ${fmt(item.value)}${unit}`}>
            <div className="bars-head">
              <span className="bars-label">{item.label}</span>
              <span className="bars-value">
                {fmt(item.value)}{unit}
                {item.note && <span className="bars-note"> · {item.note}</span>}
              </span>
            </div>
            <div className="bars-track">
              <div className="bars-fill" style={{ width: `${(item.value / max) * 100}%`, animationDelay: `${i * 50}ms` }} />
            </div>
          </li>
        ))}
      </ul>
      {items.length > limit && (
        <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 10 }} onClick={() => setAll((v) => !v)}>
          {all ? 'Show less' : `Show all ${items.length}`}
        </button>
      )}
    </div>
  );
}

/* Vertical columns with a hover / keyboard tooltip */
export function ColumnChart({ data, height = 170, unit = '', max: fixedMax, labelEvery = 1, ariaLabel }) {
  const [active, setActive] = useState(null);
  const peak = Math.max(0, ...data.map((d) => d.value));
  const max = fixedMax || Math.max(1, peak);
  const peakIndex = data.findIndex((d) => d.value === peak);

  return (
    <div className="cols" role="group" aria-label={ariaLabel}>
      <div className="cols-plot" style={{ height }} onMouseLeave={() => setActive(null)}>
        {data.map((d, i) => (
          <div
            key={d.key ?? d.label}
            className={`cols-slot ${active === i ? 'is-active' : ''}`}
            tabIndex={0}
            aria-label={`${d.tooltip || d.label}: ${fmt(d.value)}${unit}`}
            onMouseEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
          >
            <div className="cols-stack">
              {/* Only the highest column carries a permanent label */}
              {(active === i || (active === null && i === peakIndex && peak > 0)) && (
                <span
                  className={`cols-tip ${active === i ? 'is-hover' : ''} ${i < data.length / 4 ? 'at-start' : ''} ${i >= (data.length * 3) / 4 ? 'at-end' : ''}`}
                  style={{ bottom: `calc(${(d.value / max) * 100}% + 5px)` }}
                >
                  {active === i && <span className="cols-tip-label">{d.tooltip || d.label}</span>}
                  {fmt(d.value)}{unit}
                </span>
              )}
              <div
                className={`cols-bar ${d.value === 0 ? 'is-zero' : ''}`}
                style={{ height: `${(d.value / max) * 100}%`, animationDelay: `${i * 30}ms` }}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="cols-axis" aria-hidden="true">
        {data.map((d, i) => (
          <span key={d.key ?? d.label}>{(data.length - 1 - i) % labelEvery === 0 ? d.label : ''}</span>
        ))}
      </div>
    </div>
  );
}

/* One stacked bar showing parts of a whole, with a labelled legend */
export function SegmentBar({ segments }) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  const pct = (v) => (total ? Math.round((v / total) * 100) : 0);
  return (
    <div>
      <div className="seg" role="img" aria-label={segments.map((s) => `${s.label} ${pct(s.value)}%`).join(', ')}>
        {segments.filter((s) => s.value > 0).map((s) => (
          <div key={s.label} className="seg-part" style={{ flexGrow: s.value, background: s.color }} title={`${s.label}: ${fmt(s.value)}`} />
        ))}
      </div>
      <ul className="seg-legend">
        {segments.map((s) => (
          <li key={s.label}>
            <span className="seg-dot" style={{ background: s.color }} />
            <span className="seg-label">{s.label}</span>
            <strong>{fmt(s.value)}</strong>
            <span className="seg-pct">{pct(s.value)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* Circular progress for a single percentage */
export function ScoreRing({ value = 0, size = 108, label }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const r = 44;
  const c = 2 * Math.PI * r;
  const gid = `rg${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <div className="ring" style={{ width: size, height: size }} role="img" aria-label={`${label || 'Score'} ${v}%`}>
      <svg viewBox="0 0 100 100">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="50%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#EC4899" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r={r} className="ring-track" />
        <circle
          cx="50" cy="50" r={r}
          stroke={`url(#${gid})`}
          className="ring-fill"
          strokeDasharray={c}
          strokeDashoffset={c - (v / 100) * c}
          style={{ '--ring-full': c, opacity: v === 0 ? 0 : 1 }}
        />
      </svg>
      <div className="ring-copy">
        <strong>{v}%</strong>
        {label && <span>{label}</span>}
      </div>
    </div>
  );
}

/* Tiny trend line for a KPI card */
export function Sparkline({ values }) {
  if (!values?.length || values.every((v) => v === 0)) return null;
  const max = Math.max(...values);
  const step = 100 / Math.max(1, values.length - 1);
  const points = values.map((v, i) => `${(i * step).toFixed(2)},${(26 - (v / max) * 22).toFixed(2)}`).join(' ');
  return (
    <svg className="spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true">
      <polygon points={`0,28 ${points} 100,28`} className="spark-area" />
      <polyline points={points} className="spark-line" pathLength="1" />
    </svg>
  );
}
