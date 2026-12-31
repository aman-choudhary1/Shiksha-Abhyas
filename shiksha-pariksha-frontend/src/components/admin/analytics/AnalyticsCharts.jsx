import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, ChevronDown, ChevronUp, Minus } from 'lucide-react';

/* Charts for the admin dashboard. SVG only, no chart library. Every value can also be read as text. */

export const fmt = (n) => (n === null || n === undefined ? '—' : Number(n).toLocaleString('en-IN'));

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/* "2026-12-22T14:00" (India time) -> label for the chosen bucket */
export function bucketLabel(t, bucket, long = false) {
  const [d, time] = t.split('T');
  const [y, m, day] = d.split('-').map(Number);
  if (bucket === 'hour') return long ? `${time}–${String((Number(time.slice(0, 2)) + 1) % 24).padStart(2, '0')}:00` : time;
  if (bucket === 'month') return `${MONTHS[m - 1]} ${long ? y : String(y).slice(2)}`;
  if (bucket === 'week') return long ? `Week of ${day} ${MONTHS[m - 1]} ${y}` : `${day} ${MONTHS[m - 1]}`;
  return long ? `${day} ${MONTHS[m - 1]} ${y}` : `${day} ${MONTHS[m - 1]}`;
}

/* A round step above the largest value, for the y axis */
function niceMax(v) {
  if (v <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(v / 4));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((s) => s * pow * 4 >= v) * pow;
  // Counts: every gridline must be a whole number
  return Number.isInteger(step) ? step * 4 : Math.ceil(v / 4) * 4;
}

function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

/* Change against the previous period of the same length */
export function Delta({ now, prev, points = false, invert = false }) {
  if (now === null || now === undefined || prev === null || prev === undefined) return null;
  let diff;
  let text;
  if (points) {
    diff = Math.round((now - prev) * 10) / 10;
    text = `${Math.abs(diff)} pts`;
  } else {
    if (prev === 0) return now > 0 ? <span className="an-delta is-up">New</span> : null;
    diff = Math.round(((now - prev) / prev) * 100);
    text = `${Math.abs(diff)}%`;
  }
  const tone = diff === 0 ? 'is-flat' : (diff > 0) !== invert ? 'is-up' : 'is-down';
  const Icon = diff === 0 ? Minus : diff > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`an-delta ${tone}`} title="Compared with the previous period of the same length">
      <Icon size={13} strokeWidth={2.6} aria-hidden="true" />
      <span className="sr-only">{diff > 0 ? 'Up' : diff < 0 ? 'Down' : 'No change'}</span> {text}
    </span>
  );
}

/* A number that counts up once when it first appears */
export function CountUp({ value, suffix = '' }) {
  const [shown, setShown] = useState(value);
  const from = useRef(0);
  useEffect(() => {
    const target = Number(value) || 0;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setShown(target); return undefined; }
    const start = performance.now();
    const begin = from.current;
    let frame;
    const step = (now) => {
      const t = Math.min(1, (now - start) / 900);
      const v = begin + (target - begin) * (1 - (1 - t) ** 3);
      setShown(Number.isInteger(target) ? Math.round(v) : Math.round(v * 10) / 10);
      if (t < 1) frame = requestAnimationFrame(step);
      else from.current = target;
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{fmt(shown)}{suffix}</>;
}

/* Small line for a KPI tile */
export function Spark({ values, color }) {
  if (!values?.length || values.every((v) => !v)) return <div className="an-spark is-empty" />;
  const max = Math.max(...values, 1);
  const pts = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * 100},${30 - (v / max) * 26}`);
  return (
    <svg className="an-spark" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={`0,32 ${pts.join(' ')} 100,32`} fill={color} opacity="0.1" />
      <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/*
 * Several counts over time on one axis, with a crosshair tooltip.
 * series: [{ key, label, color }]; data: [{ t, [key]: number }]
 */
export function TrendChart({ data, series, bucket, height = 260, totals = true }) {
  const [ref, width] = useWidth();
  const [hidden, setHidden] = useState(() => new Set());
  const [active, setActive] = useState(null);
  const shown = series.filter((s) => !hidden.has(s.key));

  const pad = { top: 14, right: 16, bottom: 28, left: 44 };
  const w = Math.max(0, width - pad.left - pad.right);
  const h = height - pad.top - pad.bottom;
  const max = niceMax(Math.max(1, ...data.flatMap((d) => shown.map((s) => d[s.key] || 0))));
  const x = (i) => pad.left + (data.length === 1 ? w / 2 : (i / (data.length - 1)) * w);
  const y = (v) => pad.top + h - (v / max) * h;
  const ticks = [0, 1, 2, 3, 4].map((i) => (max / 4) * i);
  const every = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(w / 74))));

  const toggle = (key) => setHidden((prev) => {
    const next = new Set(prev);
    if (next.has(key)) next.delete(key);
    else if (series.length - next.size > 1) next.add(key);
    return next;
  });

  const pick = (clientX) => {
    const box = ref.current.getBoundingClientRect();
    const rel = clientX - box.left - pad.left;
    const i = Math.round((rel / Math.max(1, w)) * (data.length - 1));
    setActive(Math.max(0, Math.min(data.length - 1, i)));
  };
  const onKey = (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); setActive((a) => Math.min(data.length - 1, (a ?? -1) + 1)); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); setActive((a) => Math.max(0, (a ?? data.length) - 1)); }
    if (e.key === 'Escape') setActive(null);
  };

  const row = active !== null ? data[active] : null;
  const tipLeft = row ? Math.min(Math.max(x(active), 90), width - 90) : 0;

  return (
    <div className="an-trend">
      <div className="an-legend" role="group" aria-label="Show or hide a line">
        {series.map((s) => (
          <button
            key={s.key}
            type="button"
            className={`an-legend-item ${hidden.has(s.key) ? 'is-off' : ''}`}
            aria-pressed={!hidden.has(s.key)}
            onClick={() => toggle(s.key)}
          >
            <span className="an-swatch" style={{ background: s.color }} />
            {s.label}
            {totals && <strong>{fmt(data.reduce((sum, d) => sum + (d[s.key] || 0), 0))}</strong>}
          </button>
        ))}
      </div>
      <div
        ref={ref}
        className="an-plot"
        style={{ height }}
        tabIndex={0}
        role="img"
        aria-label={`${series.map((s) => s.label).join(', ')} over time. Use the left and right arrow keys to read each point.`}
        onPointerMove={(e) => pick(e.clientX)}
        onPointerLeave={() => setActive(null)}
        onKeyDown={onKey}
        onBlur={() => setActive(null)}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden="true">
            <defs>
              {shown.map((s) => (
                <linearGradient key={s.key} id={`an-fill-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={s.color} stopOpacity="0.16" />
                  <stop offset="100%" stopColor={s.color} stopOpacity="0" />
                </linearGradient>
              ))}
            </defs>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.left} x2={pad.left + w} y1={y(t)} y2={y(t)} className="an-grid" />
                <text x={pad.left - 8} y={y(t)} className="an-axis" textAnchor="end" dominantBaseline="middle">{fmt(Math.round(t))}</text>
              </g>
            ))}
            {data.map((d, i) => (i % every === 0 || i === data.length - 1) && (data.length - 1 - i >= every / 2 || i === data.length - 1) && (
              <text key={d.t} x={x(i)} y={height - 8} className="an-axis" textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}>
                {bucketLabel(d.t, bucket)}
              </text>
            ))}
            {shown.map((s, si) => {
              const line = data.map((d, i) => `${x(i)},${y(d[s.key] || 0)}`).join(' ');
              return (
                <g key={s.key}>
                  {si === 0 && <polygon points={`${x(0)},${y(0)} ${line} ${x(data.length - 1)},${y(0)}`} fill={`url(#an-fill-${s.key})`} />}
                  <polyline points={line} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" className="an-line" />
                  {data.length <= 31 && data.map((d, i) => (d[s.key] ? (
                    <circle key={d.t} cx={x(i)} cy={y(d[s.key])} r={active === i ? 4.5 : 0} fill={s.color} stroke="#fff" strokeWidth="2" />
                  ) : null))}
                </g>
              );
            })}
            {row && (
              <g>
                <line x1={x(active)} x2={x(active)} y1={pad.top} y2={pad.top + h} className="an-cross" />
                {shown.map((s) => (
                  <circle key={s.key} cx={x(active)} cy={y(row[s.key] || 0)} r="4.5" fill={s.color} stroke="#fff" strokeWidth="2" />
                ))}
              </g>
            )}
          </svg>
        )}
        {row && (
          <div className="an-tip" style={{ left: tipLeft }}>
            <b>{bucketLabel(row.t, bucket, true)}</b>
            {shown.map((s) => (
              <span key={s.key}><i style={{ background: s.color }} />{s.label}<strong>{fmt(row[s.key] || 0)}</strong></span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* Steps from signing up to taking a test, each as a share of the first */
export function Funnel({ steps }) {
  const first = Math.max(1, steps[0]?.value || 0);
  return (
    <ol className="an-funnel">
      {steps.map((s, i) => {
        const share = Math.round(((s.value || 0) / first) * 100);
        const prev = steps[i - 1];
        const conv = prev && prev.value ? Math.round(((s.value || 0) / prev.value) * 100) : null;
        return (
          <li key={s.label}>
            <div className="an-funnel-head">
              <span>{s.label}</span>
              <strong>{fmt(s.value)}</strong>
            </div>
            <div className="an-funnel-track">
              <div className="an-funnel-bar" style={{ width: `${Math.max(share, s.value ? 2 : 0)}%`, animationDelay: `${i * 70}ms` }} />
            </div>
            <small>{i === 0 ? s.note : `${share}% of all${conv !== null ? ` · ${conv}% of the step above` : ''}`}</small>
          </li>
        );
      })}
    </ol>
  );
}

/* Weekday x hour grid, one hue from light to dark */
const HEAT = ['#F3F3FB', '#E0E7FF', '#C7D2FE', '#A5B4FC', '#818CF8', '#4F46E5'];
const hourName = (h) => `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`;

export function Heatmap({ cells, label = 'sign-ins and test starts' }) {
  const [hover, setHover] = useState(null);
  const grid = useMemo(() => {
    const g = Array.from({ length: 7 }, () => Array(24).fill(0));
    for (const c of cells) g[c.dow - 1][c.hour] = c.n;
    return g;
  }, [cells]);
  const max = Math.max(0, ...grid.flat());
  const level = (n) => (n === 0 ? 0 : Math.min(5, Math.ceil((n / max) * 5)));
  let peak = null;
  grid.forEach((r, d) => r.forEach((n, h) => { if (n && (!peak || n > peak.n)) peak = { d, h, n }; }));
  const byDay = grid.map((r) => r.reduce((a, b) => a + b, 0));
  const busiestDay = byDay.indexOf(Math.max(...byDay));

  if (!max) return <div className="chart-empty">No activity in this period.</div>;
  return (
    <div className="an-heat">
      <p className="an-heat-read" aria-live="polite">
        {hover
          ? <><b>{DAYS[hover.d]}, {hourName(hover.h)} to {hourName((hover.h + 1) % 24)}</b> · {fmt(hover.n)} {label}</>
          : <>Busiest hour: <b>{DAYS[peak.d]} {hourName(peak.h)}</b> ({fmt(peak.n)}). Busiest day: <b>{DAYS[busiestDay]}</b>.</>}
      </p>
      <div className="an-heat-grid" role="table" aria-label={`Activity by weekday and hour, ${label}`} onPointerLeave={() => setHover(null)}>
        {grid.map((r, d) => (
          <div className="an-heat-row" role="row" key={DAYS[d]}>
            <span className="an-heat-day" role="rowheader">{DAYS[d]}</span>
            {r.map((n, h) => (
              <span
                key={h}
                role="cell"
                className="an-heat-cell"
                style={{ background: HEAT[level(n)] }}
                aria-label={`${DAYS[d]} ${hourName(h)}: ${n}`}
                onPointerEnter={() => setHover({ d, h, n })}
              />
            ))}
          </div>
        ))}
        <div className="an-heat-row an-heat-hours" aria-hidden="true">
          <span className="an-heat-day" />
          {Array.from({ length: 24 }, (_, h) => <span key={h}>{h % 3 === 0 ? hourName(h).replace(' ', '') : ''}</span>)}
        </div>
      </div>
      <div className="an-heat-scale" aria-hidden="true">
        <span>Less</span>
        {HEAT.map((c) => <i key={c} style={{ background: c }} />)}
        <span>More</span>
      </div>
    </div>
  );
}

/* Table with clickable column headers for sorting */
export function SortTable({ columns, rows, initial, limit = 8, rowKey = 'id', empty = 'Nothing to show.' }) {
  const [sort, setSort] = useState(initial || { key: columns[0].key, dir: 'desc' });
  const [all, setAll] = useState(false);
  const col = columns.find((c) => c.key === sort.key);
  const sorted = useMemo(() => {
    const get = col?.value || ((r) => r[sort.key]);
    return [...rows].sort((a, b) => {
      const va = get(a);
      const vb = get(b);
      if (va === vb) return 0;
      if (va === null || va === undefined) return 1;
      if (vb === null || vb === undefined) return -1;
      const cmp = typeof va === 'string' ? va.localeCompare(vb) : va - vb;
      return sort.dir === 'asc' ? cmp : -cmp;
    });
  }, [rows, sort, col]);
  const visible = all ? sorted : sorted.slice(0, limit);

  if (!rows.length) return <div className="chart-empty">{empty}</div>;
  return (
    <div className="an-table-wrap">
      <table className="an-table">
        <thead>
          <tr>
            {columns.map((c) => {
              const on = sort.key === c.key;
              return (
                <th key={c.key} className={c.align === 'right' ? 'is-num' : ''} aria-sort={on ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                  {c.sortable === false ? <span className="an-th">{c.label}</span> : (
                    <button type="button" onClick={() => setSort({ key: c.key, dir: on && sort.dir === 'desc' ? 'asc' : 'desc' })}>
                      {c.label}
                      {on && (sort.dir === 'asc' ? <ChevronUp size={13} /> : <ChevronDown size={13} />)}
                    </button>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {visible.map((r) => (
            <tr key={r[rowKey]}>
              {columns.map((c) => (
                <td key={c.key} className={c.align === 'right' ? 'is-num' : ''}>{c.render ? c.render(r) : fmt(r[c.key])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > limit && (
        <button type="button" className="btn btn-ghost btn-sm an-more" onClick={() => setAll((v) => !v)}>
          {all ? 'Show less' : `Show all ${rows.length}`}
        </button>
      )}
    </div>
  );
}

/* A score as a short bar plus the number */
export function ScoreCell({ value }) {
  if (value === null || value === undefined) return <span className="an-dim">—</span>;
  const tone = value >= 60 ? 'is-good' : value >= 40 ? 'is-mid' : 'is-low';
  return (
    <span className={`an-score ${tone}`}>
      <span className="an-score-track"><i style={{ width: `${Math.max(2, Math.min(100, value))}%` }} /></span>
      {Math.round(value)}%
    </span>
  );
}
