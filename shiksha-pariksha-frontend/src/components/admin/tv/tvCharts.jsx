import React, { useEffect, useRef, useState } from 'react';
import { bucketLabel, fmt } from '../analytics/AnalyticsCharts';

/* Smooth path through points */
export function smooth(pts) {
  if (pts.length < 2) return '';
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length; i += 1) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const cx = (x0 + x1) / 2;
    d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`;
  }
  return d;
}

function niceTop(v) {
  if (v <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(v));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((s) => s * pow >= v) || 10;
  return step * pow;
}

/* Size of an element in CSS pixels, so the chart draws at its real size and text is never stretched */
function useBox() {
  const ref = useRef(null);
  const [box, setBox] = useState({ w: 1000, h: 300 });
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      if (width > 0 && height > 0) setBox({ w: Math.round(width), h: Math.round(height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, box];
}

/* Areas over days on one scale: lines = [{ key, color }] */
export function TrendArea({ data, lines, label }) {
  const [ref, { w: W, h: H }] = useBox();
  const pad = { l: 52, r: 16, t: 12, b: 26 };
  const max = niceTop(Math.max(1, ...data.flatMap((d) => lines.map((l) => d[l.key] || 0))));
  const x = (i) => pad.l + (i * (W - pad.l - pad.r)) / Math.max(1, data.length - 1);
  const y = (v) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const ticks = (H < 200 ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1]).map((f) => Math.round(max * f));
  const labelEvery = Math.ceil(data.length / Math.max(3, Math.floor(W / 140)));
  return (
    <svg ref={ref} className="tv-trend" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <defs>
        {lines.map((l) => (
          <linearGradient key={l.key} id={`tvg-${l.key}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={l.color} stopOpacity="0.45" />
            <stop offset="100%" stopColor={l.color} stopOpacity="0" />
          </linearGradient>
        ))}
      </defs>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className="tv-gridline" />
          <text x={pad.l - 10} y={y(t) + 4} className="tv-axis" textAnchor="end">{fmt(t)}</text>
        </g>
      ))}
      {data.map((d, i) => ((i % labelEvery === 0 && data.length - 1 - i >= labelEvery * 0.6) || i === data.length - 1) && (
        <text key={d.t} x={x(i)} y={H - 8} className="tv-axis" textAnchor={i === data.length - 1 ? 'end' : 'middle'}>
          {i === data.length - 1 ? 'Today' : bucketLabel(d.t, 'day')}
        </text>
      ))}
      {lines.map((l) => {
        const pts = data.map((d, i) => [x(i), y(d[l.key] || 0)]);
        const line = smooth(pts);
        return (
          <g key={l.key}>
            <path d={`${line} L${x(data.length - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill={`url(#tvg-${l.key})`} />
            <path d={line} fill="none" stroke={l.color} strokeWidth="3" strokeLinecap="round" />
          </g>
        );
      })}
      {lines.map((l) => {
        const last = data[data.length - 1];
        if (!last) return null;
        return <circle key={l.key} className="tv-pulse" cx={x(data.length - 1)} cy={y(last[l.key] || 0)} r="5" fill={l.color} stroke="#0B1030" strokeWidth="2" />;
      })}
    </svg>
  );
}
