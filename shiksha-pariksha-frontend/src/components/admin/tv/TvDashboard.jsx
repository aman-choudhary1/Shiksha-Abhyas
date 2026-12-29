import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Activity, ClipboardCheck, Clock, LogIn, Maximize2, Minimize2, Monitor, Smartphone,
  Tablet, Target, Trophy, UserPlus, Users, UsersRound, X, Zap, BookOpen, PartyPopper, Goal, Award,
} from 'lucide-react';
import api from '../../../services/api';
import cgLogo from '../../../assets/cglogo.png';
import { CountUp, bucketLabel, fmt } from '../analytics/AnalyticsCharts';
import './tv.css';

const REFRESH_SEC = 60;
const RETRY_SEC = 15;
// A busy server can take a while: wait longer than the usual 15 s before giving up
const TV_TIMEOUT_MS = 45000;
// Ask only for the parts the TV shows; the heavy answer-by-answer parts are skipped
const TODAY_PARTS = 'summary,series';
const MONTH_PARTS = 'summary,series,roles,devices,tests,subjects,learners,recent';
const TREND_PARTS = 'series';
// "Since launch" totals: the widest range the API allows (about three years)
const LIFE_DAYS = 1095;
const SPOT_SEC = 14;
const ROLE_NAMES = { teacher: 'Teachers', student: 'Students', parent: 'Parents', student_plus: 'Student Plus' };
const ROLE_COLORS = { teacher: '#34D399', student: '#818CF8', parent: '#FB923C', student_plus: '#C084FC' };
const DEVICE = { mobile: { label: 'Mobile', Icon: Smartphone, color: '#818CF8' }, desktop: { label: 'Desktop', Icon: Monitor, color: '#2DD4BF' }, tablet: { label: 'Tablet', Icon: Tablet, color: '#FBBF24' } };
const METHODS = { password: 'mobile / email', vsk_password: 'VSK teacher code', vsk_sso: 'VSK single sign-on' };

/* Milestones worth a celebration on the TV. After the list, one every `step`. */
const MILESTONES = {
  accounts: { list: [10000, 25000, 40000, 50000, 75000, 100000], step: 25000, big: true, secs: 15,
    hi: (n) => `${inHindi(n)} खाते पूरे!`, en: (n) => `${fmt(n)} accounts on Shiksha Abhyas` },
  tests: { list: [50000, 100000], step: 100000, secs: 10,
    hi: (n) => `${inHindi(n)} टेस्ट जमा हुए!`, en: (n) => `${fmt(n)} tests submitted` },
  practice: { list: [500000, 1000000], step: 500000, secs: 10,
    hi: (n) => `${inHindi(n)} अभ्यास प्रश्न हल हुए!`, en: (n) => `${fmt(n)} practice answers` },
};
const lakh = (n) => +(n / 100000).toFixed(1);
function inHindi(n) { return n >= 100000 ? `${lakh(n)} लाख` : fmt(n); }
function shortNum(n) { return n >= 100000 ? `${lakh(n)} lakh` : `${+(n / 1000).toFixed(1)}K`; }
function steps(kind, upTo) {
  const { list, step } = MILESTONES[kind];
  const out = [...list];
  while (out[out.length - 1] <= upTo) out.push(out[out.length - 1] + step);
  return out;
}
/* Highest milestone already passed (0 if none) and the next one ahead */
const reachedOf = (kind, v) => steps(kind, v).filter((m) => m <= v).pop() || 0;
const nextOf = (kind, v) => steps(kind, v).find((m) => m > v);
const msKey = (kind, n) => `sp:tv-ms:${kind}:${n}`;
/* Passed today? today = how much of the total came in today */
function reachedToday(kind, total, today) {
  const r = reachedOf(kind, total || 0);
  if (!r || (total || 0) - (today || 0) >= r) return null;
  const at = localStorage.getItem(msKey(kind, r));
  const seenToday = at && new Date(Date.parse(at) + 5.5 * 3600000).toISOString().slice(0, 10) === todayIst();
  return { n: r, at: seenToday ? new Date(at) : null };
}
const timeOf = (d) => d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

/* India time, whatever the TV's clock zone is */
const todayIst = () => new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
const shiftDate = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const istHour = () => new Date(Date.now() + 5.5 * 3600000).getUTCHours();

function timeAgo(ts) {
  const s = Math.max(0, (Date.now() - new Date(ts).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

function toggleFull() {
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  else document.documentElement.requestFullscreen?.().catch(() => {});
}

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

/* Keep the TV screen on while this page is open, where the browser allows it */
function useWakeLock() {
  useEffect(() => {
    let lock = null;
    const take = () => navigator.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => {});
    take();
    const again = () => { if (document.visibilityState === 'visible') take(); };
    document.addEventListener('visibilitychange', again);
    return () => { document.removeEventListener('visibilitychange', again); lock?.release?.().catch(() => {}); };
  }, []);
}

/* Controls fade away when the remote / mouse is idle */
function useIdle(ms = 3500) {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let t;
    const wake = () => { setIdle(false); clearTimeout(t); t = setTimeout(() => setIdle(true), ms); };
    wake();
    ['mousemove', 'keydown', 'touchstart', 'pointerdown'].forEach((e) => window.addEventListener(e, wake));
    return () => { clearTimeout(t); ['mousemove', 'keydown', 'touchstart', 'pointerdown'].forEach((e) => window.removeEventListener(e, wake)); };
  }, [ms]);
  return idle;
}

/* Today is still running, so show yesterday's full figure instead of a misleading % change */
function Yesterday({ prev, suffix = '' }) {
  if (prev === null || prev === undefined) return <span className="tv-chg">Yesterday <b>—</b></span>;
  return <span className="tv-chg">Yesterday <b>{fmt(prev)}{suffix}</b></span>;
}

const rise = (reduce, i) => ({
  initial: reduce ? false : { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: 0.08 + i * 0.08, duration: 0.55, ease: [0.16, 1, 0.3, 1] },
});

/* Accounts added up day by day over the month, on a scale from zero */
function GrowthCurve({ series, total }) {
  if (!series?.length || !total) return null;
  const added = series.map((d) => d.new_users || 0);
  const base = Math.max(0, total - added.reduce((a, b) => a + b, 0));
  const vals = added.reduce((acc, n) => [...acc, (acc.length ? acc[acc.length - 1] : base) + n], []);
  const W = 400;
  const H = 140;
  const max = Math.max(1, vals[vals.length - 1]);
  const x = (i) => (i * W) / Math.max(1, vals.length - 1);
  const y = (v) => 6 + (1 - v / max) * (H - 6);
  const line = smooth(vals.map((v, i) => [x(i), y(v)]));
  const first = vals[0];
  return (
    <div className="tv-growth">
      <div className="tv-growth-plot">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Accounts grew from ${fmt(first)} to ${fmt(max)} in the last ${vals.length} days`}>
        <defs>
          <linearGradient id="tv-growth-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#FBBF24" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1="0" x2={W} y1={H - 0.5} y2={H - 0.5} className="tv-gridline" />
        <path d={`${line} L${W},${H} L0,${H} Z`} fill="url(#tv-growth-fill)" />
        <path d={line} fill="none" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="tv-growth-dot" style={{ top: `${(y(max) / H) * 100}%` }} aria-hidden="true" />
      </div>
      <small>Accounts in the last {vals.length} days{first < max ? <> · from <b>{fmt(first)}</b></> : null}</small>
    </div>
  );
}

/* The headline: every account on the platform */
function Hero({ m, s, series, celebrating }) {
  const reduce = useReducedMotion();
  const total = m.registered ?? 0;
  const signed = m.everLoggedIn ?? 0;
  const share = total ? Math.round((signed / total) * 100) : 0;
  const next = nextOf('accounts', total);
  const toGo = next - total;
  const done = reachedToday('accounts', total, s?.newUsers);
  return (
    <motion.article className={`tv-hero ${celebrating ? 'is-celebrating' : ''}`} {...rise(reduce, 0)}>
      <span className="tv-hero-glow" aria-hidden="true" />
      <div className="tv-hero-main">
        <header className="tv-hero-label">
          <span className="tv-hero-icon"><UsersRound size={26} strokeWidth={2.2} /></span>
          <div><b>Total accounts</b><span lang="hi">कुल पंजीकृत खाते</span></div>
        </header>
        <div className="tv-hero-value"><CountUp value={total} /></div>
        {s?.newUsers > 0 && (
          <p className="tv-hero-new"><UserPlus size={18} /> <b>+<CountUp value={s.newUsers} /></b> joined today</p>
        )}
        <div className="tv-next" title={`Next milestone: ${fmt(next)} accounts`}>
          <p><Goal size={17} /> Next <b>{fmt(next)}</b> · {fmt(toGo)} to go</p>
          <span className="tv-next-bar" aria-hidden="true"><i style={{ width: `${Math.max(2, Math.min(100, (total / next) * 100))}%` }} /></span>
        </div>
      </div>
      <div className="tv-hero-side">
      {done && <span className="tv-ms-badge"><Award size={16} /> {shortNum(done.n)} reached today{done.at ? `, ${timeOf(done.at)}` : ''}</span>}
      <GrowthCurve series={series} total={total} />
      <footer className="tv-hero-foot">
        <span className="tv-hero-bar" aria-hidden="true"><i style={{ width: `${Math.max(2, share)}%` }} /></span>
        <p>
          <span><b><CountUp value={signed} /></b> signed in · <b>{share}%</b></span>
          <span className="tv-hero-rest">{fmt(Math.max(0, total - signed))} yet to sign in</span>
        </p>
      </footer>
      </div>
    </motion.article>
  );
}

/* Big totals since launch */
function Milestone({ k, i, celebrating }) {
  const reduce = useReducedMotion();
  return (
    <motion.article className={`tv-mile ${celebrating ? 'is-celebrating' : ''}`} style={{ '--c': k.color }} {...rise(reduce, i + 1)}>
      <header>
        <span className="tv-mile-icon"><k.Icon size={20} strokeWidth={2.2} /></span>
        <div><b>{k.label}</b><span lang="hi">{k.hindi}</span></div>
      </header>
      <div className="tv-mile-value"><CountUp value={k.value ?? 0} /></div>
      <p className="tv-mile-sub">{k.sub}</p>
      {k.done && <span className="tv-ms-badge is-small"><Award size={14} /> {shortNum(k.done.n)} reached today{k.done.at ? `, ${timeOf(k.done.at)}` : ''}</span>}
    </motion.article>
  );
}

/* Today so far, against yesterday's full day */
function TodayBand({ s, updated }) {
  const items = [
    { label: 'Active today', value: s.activeUsers, prev: s.prevActiveUsers, color: '#818CF8' },
    { label: 'Sign-ins', value: s.logins, prev: s.prevLogins, color: '#A5B4FC' },
    { label: 'Tests submitted', value: s.submitted, prev: s.prevSubmitted, color: '#2DD4BF' },
    { label: 'Practice answers', value: s.practice, prev: s.prevPractice, color: '#38BDF8' },
    { label: 'New accounts', value: s.newUsers, prev: s.prevNewUsers, color: '#FBBF24' },
    { label: 'Average score', value: s.avgScore ?? 0, prev: s.avgScore == null ? null : s.prevAvgScore, suffix: '%', color: '#C084FC' },
  ];
  return (
    <section className="tv-today" aria-label="Today so far">
      <span className="tv-today-tag">Today<small lang="hi">आज</small></span>
      {items.map((k) => (
        <div key={k.label} className="tv-today-item" style={{ '--c': k.color }}>
          <span className="tv-today-label">{k.label}</span>
          <b className="tv-today-value"><CountUp value={k.value ?? 0} suffix={k.suffix || ''} /></b>
          <Yesterday prev={k.prev} suffix={k.suffix || ''} />
        </div>
      ))}
      <span className="tv-today-upd">{updated ? `Updated ${updated.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' })}` : 'Loading…'}</span>
    </section>
  );
}

const CONFETTI = ['#FBBF24', '#FDE68A', '#F472B6', '#818CF8', '#2DD4BF', '#38BDF8', '#FFFFFF', '#F97316'];

function Confetti() {
  const [pieces] = useState(() => Array.from({ length: 120 }, (_, i) => ({
    x: Math.random() * 100,
    dx: (Math.random() - 0.5) * 30,
    d: 3.2 + Math.random() * 3,
    delay: Math.random() * 4,
    r: (Math.random() - 0.5) * 1440,
    w: 6 + Math.random() * 8,
    c: CONFETTI[i % CONFETTI.length],
    round: Math.random() < 0.3,
  })));
  return (
    <div className="tv-confetti" aria-hidden="true">
      {pieces.map((p, i) => (
        <i
          // eslint-disable-next-line react/no-array-index-key
          key={i}
          className={p.round ? 'is-round' : ''}
          style={{ left: `${p.x}%`, width: p.w, height: p.round ? p.w : p.w * 1.6, background: p.c, '--dx': `${p.dx}vw`, '--r': `${p.r}deg`, animationDuration: `${p.d}s`, animationDelay: `${p.delay}s` }}
        />
      ))}
    </div>
  );
}

/* Full-screen moment when a milestone is passed; smaller banner for tests and practice */
function Celebration({ item, onDone }) {
  const reduce = useReducedMotion();
  const def = item && MILESTONES[item.kind];
  useEffect(() => {
    if (!item) return undefined;
    const t = setTimeout(onDone, (def.secs || 10) * 1000);
    return () => clearTimeout(t);
  }, [item, def, onDone]);
  return (
    <AnimatePresence>
      {item && (
        <motion.div
          key={`${item.kind}-${item.n}`}
          className={`tv-cele ${def.big ? 'is-big' : 'is-small'}`}
          role="status"
          aria-live="polite"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5 }}
          onClick={onDone}
        >
          {def.big && !reduce && <Confetti />}
          <motion.div
            className="tv-cele-card"
            initial={reduce ? false : { scale: 0.7, y: 30, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 160, damping: 16, delay: 0.15 }}
          >
            <span className="tv-cele-icon">{def.big ? <PartyPopper size={44} /> : <Trophy size={30} />}</span>
            <b className="tv-cele-num"><CountUp value={item.n} /></b>
            <p className="tv-cele-hi" lang="hi">{def.hi(item.n)}</p>
            <p className="tv-cele-en">{def.en(item.n)}</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* Smooth path through points */
function smooth(pts) {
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

/* Trend over the chosen range: two areas on one scale */
const TREND_RANGES = [7, 30, 90];
const TREND_KEY = 'sp:tv-trend-days';
const savedTrendDays = () => {
  const v = Number(localStorage.getItem(TREND_KEY));
  return TREND_RANGES.includes(v) ? v : 30;
};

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

function TrendArea({ data, lines, days }) {
  const [ref, { w: W, h: H }] = useBox();
  const pad = { l: 52, r: 16, t: 12, b: 26 };
  const max = niceTop(Math.max(1, ...data.flatMap((d) => lines.map((l) => d[l.key] || 0))));
  const x = (i) => pad.l + (i * (W - pad.l - pad.r)) / Math.max(1, data.length - 1);
  const y = (v) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const ticks = (H < 200 ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1]).map((f) => Math.round(max * f));
  const labelEvery = Math.ceil(data.length / Math.max(3, Math.floor(W / 140)));
  return (
    <svg ref={ref} className="tv-trend" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Last ${days} days: people signed in and tests submitted per day`}>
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

/* Today hour by hour; the current hour glows */
function HourBars({ data }) {
  const hours = Array.from({ length: 24 }, (_, h) => {
    const row = data.find((d) => Number(d.t.split('T')[1]?.slice(0, 2)) === h);
    return { h, logins: row?.logins || 0, submitted: row?.submitted || 0 };
  });
  const max = Math.max(1, ...hours.map((r) => r.logins));
  const nowH = istHour();
  const peak = hours.reduce((a, b) => (b.logins > a.logins ? b : a), hours[0]);
  return (
    <div className="tv-hours">
      <div className="tv-hours-bars" role="img" aria-label="Sign-ins today by hour">
        {hours.map((r) => (
          <div key={r.h} className={`tv-hour ${r.h === nowH ? 'is-now' : ''} ${r.h > nowH ? 'is-later' : ''}`} title={`${r.h}:00 · ${r.logins} sign-ins, ${r.submitted} tests`}>
            <span className="tv-hour-col">
              <i style={{ height: `${(r.logins / max) * 100}%` }} />
              {r.submitted > 0 && <b style={{ height: `${Math.min(100, (r.submitted / max) * 100)}%` }} />}
            </span>
            {r.h % 3 === 0 && <small>{r.h === 0 ? '12a' : r.h < 12 ? `${r.h}a` : r.h === 12 ? '12p' : `${r.h - 12}p`}</small>}
          </div>
        ))}
      </div>
      <p className="tv-hours-foot">
        <span><i className="dot is-a" /> Sign-ins</span>
        <span><i className="dot is-b" /> Tests submitted</span>
        {peak.logins > 0 && <span className="tv-peak">Busiest so far: <b>{peak.h}:00</b> ({fmt(peak.logins)})</span>}
      </p>
    </div>
  );
}

function Feed({ items }) {
  return (
    <ul className="tv-feed">
      <AnimatePresence initial={false}>
        {items.slice(0, 8).map((e) => {
          const Icon = e.kind === 'login' ? LogIn : e.kind === 'test' ? ClipboardCheck : UserPlus;
          return (
            <motion.li
              key={`${e.kind}-${e.ts}-${e.full_name}`}
              layout
              className={`is-${e.kind}`}
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'spring', stiffness: 220, damping: 26 }}
            >
              <span className="tv-feed-icon"><Icon size={17} /></span>
              <div>
                <b>{e.full_name}</b>
                <p>
                  {e.kind === 'login' && `signed in with ${METHODS[e.detail] || e.detail}`}
                  {e.kind === 'test' && <>finished <em>{e.detail}</em> · <strong>{Math.round(e.score ?? 0)}%</strong></>}
                  {e.kind === 'joined' && 'joined Shiksha Abhyas'}
                </p>
              </div>
              <time>{timeAgo(e.ts)}</time>
            </motion.li>
          );
        })}
      </AnimatePresence>
      {!items.length && <li className="tv-empty">Activity will appear here as people sign in and finish tests.</li>}
    </ul>
  );
}

const MEDALS = ['#FBBF24', '#CBD5E1', '#F59E0B'];

function SpotLearners({ rows }) {
  if (!rows.length) return <p className="tv-empty">No tests submitted in the last 30 days.</p>;
  return (
    <ol className="tv-rank">
      {rows.slice(0, 4).map((r, i) => (
        <li key={r.id || r.full_name}>
          <span className="tv-rank-n" style={{ '--m': MEDALS[i] || 'rgba(255,255,255,0.18)' }}>{i < 3 ? <Trophy size={16} /> : i + 1}</span>
          <span className="tv-rank-who"><b>{r.full_name}</b><small>{ROLE_NAMES[r.role]?.replace(/s$/, '') || r.role}</small></span>
          <span className="tv-rank-stat"><b>{fmt(r.submitted)}</b><small>tests</small></span>
          <span className="tv-rank-stat"><b>{r.avg_score != null ? `${Math.round(r.avg_score)}%` : '—'}</b><small>average</small></span>
        </li>
      ))}
    </ol>
  );
}

function SpotTests({ rows }) {
  const list = [...rows].sort((a, b) => (b.submitted || 0) - (a.submitted || 0)).slice(0, 6);
  if (!list.length) return <p className="tv-empty">No tests taken in the last 30 days.</p>;
  return (
    <ul className="tv-bars">
      {list.slice(0, 4).map((t) => (
        <li key={t.id}>
          <div><b>{t.title}</b><small>{fmt(t.submitted)} submitted · {fmt(t.takers)} {t.takers === 1 ? 'person' : 'people'}</small></div>
          <span className="tv-bar"><i style={{ width: `${Math.max(3, t.avg_score || 0)}%`, '--c': '#2DD4BF' }} /></span>
          <strong>{t.avg_score != null ? `${Math.round(t.avg_score)}%` : '—'}</strong>
        </li>
      ))}
    </ul>
  );
}

function SpotSubjects({ rows }) {
  if (!rows.length) return <p className="tv-empty">No answers yet in the last 30 days.</p>;
  return (
    <ul className="tv-bars">
      {rows.slice(0, 4).map((s) => (
        <li key={s.subject}>
          <div><b>{s.subject}</b><small>{fmt(s.answered)} answers · {fmt(s.learners)} {s.learners === 1 ? 'person' : 'people'}</small></div>
          <span className="tv-bar"><i style={{ width: `${Math.max(3, s.accuracy || 0)}%`, '--c': '#818CF8' }} /></span>
          <strong>{s.accuracy != null ? `${Math.round(s.accuracy)}%` : '—'}</strong>
        </li>
      ))}
    </ul>
  );
}

function SpotPeople({ roles, devices }) {
  const total = devices.reduce((a, d) => a + (d.n || 0), 0);
  return (
    <div className="tv-people">
      <div className="tv-roles">
        {roles.filter((r) => r.registered > 0).map((r) => (
          <div key={r.role} style={{ '--c': ROLE_COLORS[r.role] || '#94A3B8' }}>
            <span>{ROLE_NAMES[r.role] || r.role}</span>
            <b><CountUp value={r.active_users || 0} /></b>
            <small>active of {fmt(r.registered)} {r.registered === 1 ? 'account' : 'accounts'}</small>
            <span className="tv-bar"><i style={{ width: `${r.registered ? Math.max(3, (r.active_users / r.registered) * 100) : 0}%`, '--c': ROLE_COLORS[r.role] }} /></span>
          </div>
        ))}
      </div>
      <div className="tv-devices">
        <span className="tv-devices-title">Sign-ins by device</span>
        <div className="tv-split">
          {devices.map((d) => DEVICE[d.key] && <i key={d.key} style={{ flex: d.n || 0, background: DEVICE[d.key].color }} />)}
        </div>
        <div className="tv-devices-keys">
          {devices.map((d) => {
            const meta = DEVICE[d.key];
            if (!meta) return null;
            return (
              <span key={d.key}>
                <meta.Icon size={16} style={{ color: meta.color }} /> {meta.label}
                <b>{total ? Math.round((d.n / total) * 100) : 0}%</b>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function TvDashboard() {
  const navigate = useNavigate();
  const now = useClock();
  const idle = useIdle();
  const reduce = useReducedMotion();
  useWakeLock();

  const [today, setToday] = useState(null);
  const [month, setMonth] = useState(null);
  const [life, setLife] = useState(null);
  // Milestones this TV has already seen; null until the first load, so opening the TV never celebrates
  const seenMs = useRef(null);
  const [party, setParty] = useState([]);
  const endParty = useCallback(() => setParty((q) => q.slice(1)), []);
  const [trendDays, setTrendDays] = useState(savedTrendDays);
  const [trend, setTrend] = useState(null);
  const [error, setError] = useState('');
  const [updated, setUpdated] = useState(null);
  const updatedRef = useRef(null);
  useEffect(() => { updatedRef.current = updated; }, [updated]);
  const [left, setLeft] = useState(REFRESH_SEC);
  const [spot, setSpot] = useState(0);
  const [full, setFull] = useState(() => !!document.fullscreenElement);
  const paused = useRef(false);

  const busy = useRef(false);
  const load = useCallback(() => {
    if (busy.current) return Promise.resolve();
    busy.current = true;
    const d = todayIst();
    const get = (from, parts) => api.get('/admin/analytics', { params: { from, to: d, parts }, timeout: TV_TIMEOUT_MS });
    return Promise.all([
      get(d, TODAY_PARTS),
      get(shiftDate(d, -29), MONTH_PARTS),
      // The 30-day call already has the 30-day trend; other ranges need their own
      trendDays === 30 ? null : get(shiftDate(d, -(trendDays - 1)), TREND_PARTS),
      get(shiftDate(d, -LIFE_DAYS), 'summary'),
    ])
      .then(([a, b, c, e]) => {
        setToday(a.data.data);
        setMonth(b.data.data);
        setLife(e.data.data.summary);
        const totals = { accounts: b.data.data.summary.registered || 0, tests: e.data.data.summary.submitted || 0, practice: e.data.data.summary.practice || 0 };
        const reached = Object.fromEntries(Object.keys(totals).map((k) => [k, reachedOf(k, totals[k])]));
        if (seenMs.current) {
          const fresh = Object.keys(totals).filter((k) => reached[k] > (seenMs.current[k] || 0));
          fresh.forEach((k) => { try { localStorage.setItem(msKey(k, reached[k]), new Date().toISOString()); } catch { /* storage full or blocked */ } });
          if (fresh.length) setParty((q) => [...q, ...fresh.map((k) => ({ kind: k, n: reached[k] }))]);
        } else {
          // ?celebrate=accounts|tests|practice shows the moment once, to try it on a TV
          const want = new URLSearchParams(window.location.search).get('celebrate');
          if (MILESTONES[want]) setParty([{ kind: want, n: nextOf(want, totals[want]) }]);
        }
        seenMs.current = reached;
        setTrend({ days: trendDays, series: (c || b).data.data.series || [] });
        setUpdated(new Date());
        setError('');
        setLeft(REFRESH_SEC);
      })
      .catch((err) => {
        // Keep the last numbers on screen and try again soon
        const at = updatedRef.current;
        setError(err.response?.data?.message || (at
          ? `Could not update. Showing numbers from ${at.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}, trying again…`
          : 'Could not reach the server. Trying again…'));
        setLeft(RETRY_SEC);
      })
      .finally(() => { busy.current = false; });
  }, [trendDays]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const t = setInterval(() => setLeft((v) => {
      if (v <= 1) { load(); return REFRESH_SEC; }
      return v - 1;
    }), 1000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    const t = setInterval(() => { if (!paused.current) setSpot((v) => (v + 1) % 4); }, SPOT_SEC * 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    const key = (e) => {
      if (e.key === 'f' || e.key === 'F') toggleFull();
      if (e.key === 'ArrowRight') setSpot((v) => (v + 1) % 4);
      if (e.key === 'ArrowLeft') setSpot((v) => (v + 3) % 4);
    };
    window.addEventListener('keydown', key);
    document.title = 'TV · Shiksha Abhyas';
    return () => { document.removeEventListener('fullscreenchange', on); window.removeEventListener('keydown', key); };
  }, []);

  const exit = () => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    navigate('/admin');
  };

  const s = today?.summary;
  const m = month?.summary;
  const miles = useMemo(() => (m && life ? [
    { label: 'Tests submitted', hindi: 'जमा किए गए टेस्ट', Icon: ClipboardCheck, value: life.submitted, color: '#2DD4BF', kind: 'tests',
      done: reachedToday('tests', life.submitted, s?.submitted),
      sub: <>since launch, in <b>{fmt(m.liveTests)}</b> practice tests</> },
    { label: 'Practice answers', hindi: 'हल किए गए अभ्यास प्रश्न', Icon: Target, value: life.practice, color: '#38BDF8', kind: 'practice',
      done: reachedToday('practice', life.practice, s?.practice),
      sub: <>since launch, from <b>{fmt(m.questions)}</b> questions</> },
    { label: 'People who took a test', hindi: 'टेस्ट देने वाले', Icon: Trophy, value: life.takers, color: '#C084FC',
      sub: <><b>{m.registered ? Math.round((life.takers / m.registered) * 100) : 0}%</b> of all accounts</> },
  ] : []), [m, life, s]);

  const SPOTS = month ? [
    { title: 'Top learners', sub: 'Most tests in the last 30 days', Icon: Trophy, body: <SpotLearners rows={month.learners || []} /> },
    { title: 'Test performance', sub: 'Most taken tests, average score', Icon: ClipboardCheck, body: <SpotTests rows={month.tests || []} /> },
    { title: 'Accuracy by subject', sub: 'Correct answers in submitted tests', Icon: BookOpen, body: <SpotSubjects rows={month.subjects || []} /> },
    { title: 'Who is using it', sub: 'Active people in the last 30 days', Icon: Users, body: <SpotPeople roles={month.roles || []} devices={month.devices || []} /> },
  ] : [];

  const clock = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
  const secs = now.toLocaleTimeString('en-IN', { second: '2-digit', timeZone: 'Asia/Kolkata' }).padStart(2, '0');
  const date = now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
  const ring = 2 * Math.PI * 9;

  return (
    <div className={`tv ${idle ? 'is-idle' : ''}`}>
      <div className="tv-aurora" aria-hidden="true"><i /><i /><i /></div>

      <header className="tv-top">
        <div className="tv-brand">
          <span className="tv-logo"><img src={cgLogo} alt="" width="46" height="46" /></span>
          <div>
            <h1>Shiksha Abhyas</h1>
            <p>TET परीक्षा हेतु अभ्यास · समग्र शिक्षा एवं SCERT, छत्तीसगढ़</p>
          </div>
        </div>

        <div className="tv-live">
          <span className="tv-live-dot" aria-hidden="true" /> LIVE
          {s && s.inProgress > 0 && <span className="tv-live-now"><Zap size={15} /> {fmt(s.inProgress)} {s.inProgress === 1 ? 'test' : 'tests'} being taken now</span>}
        </div>

        <div className="tv-clock">
          <div className="tv-time">{clock.replace(/\s?(am|pm)/i, '')}<small>:{secs}</small><em>{/pm/i.test(clock) ? 'PM' : 'AM'}</em></div>
          <div className="tv-date">{date}</div>
        </div>

        <div className="tv-controls">
          <span className="tv-refresh" title={updated ? `Updated ${updated.toLocaleTimeString('en-IN')}` : 'Loading'}>
            <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
              <circle cx="11" cy="11" r="9" className="tv-ring-bg" />
              <circle cx="11" cy="11" r="9" className="tv-ring" strokeDasharray={ring} strokeDashoffset={ring * (1 - left / REFRESH_SEC)} />
            </svg>
            {left}s
          </span>
          <button type="button" onClick={toggleFull} aria-label={full ? 'Exit full screen' : 'Full screen'} title="Full screen (F)">
            {full ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>
          <button type="button" onClick={exit} aria-label="Close TV mode" title="Close TV mode"><X size={18} /></button>
        </div>
      </header>

      {error && <div className="tv-error" role="status">{error}</div>}
      <Celebration item={party[0]} onDone={endParty} />

      <section className="tv-impact" aria-label="Since launch">
        {m && life ? (
          <>
            <Hero m={m} s={s} series={month.series || []} celebrating={party[0]?.kind === 'accounts'} />
            {miles.map((k, i) => <Milestone key={k.label} k={k} i={i} celebrating={!!k.kind && party[0]?.kind === k.kind} />)}
          </>
        ) : (
          <>
            <div className="tv-hero is-skel" />
            {[0, 1, 2].map((i) => <div key={i} className="tv-mile is-skel" />)}
          </>
        )}
      </section>

      {s ? <TodayBand s={s} updated={updated} /> : <div className="tv-today is-skel" />}

      <main className="tv-grid">
        <section className="tv-panel tv-trend-panel">
          <header>
            <h2><Activity size={20} /> Last {trend?.days ?? trendDays} days</h2>
            <div className="tv-range" role="group" aria-label="Chart range">
              {TREND_RANGES.map((n) => (
                <button
                  key={n}
                  type="button"
                  className={n === trendDays ? 'is-on' : ''}
                  aria-pressed={n === trendDays}
                  onClick={() => { setTrendDays(n); localStorage.setItem(TREND_KEY, String(n)); }}
                >
                  {n} days
                </button>
              ))}
            </div>
            <div className="tv-legend">
              <span><i style={{ background: '#818CF8' }} /> People signed in</span>
              <span><i style={{ background: '#2DD4BF' }} /> Tests submitted</span>
            </div>
          </header>
          <div className="tv-panel-body">
            {trend ? (
              <div className={`tv-trend-wrap ${trend.days !== trendDays ? 'is-loading' : ''}`}>
                <TrendArea data={trend.series} days={trend.days} lines={[{ key: 'login_users', color: '#818CF8' }, { key: 'submitted', color: '#2DD4BF' }]} />
              </div>
            ) : <div className="tv-skel-block" />}
          </div>
        </section>

        <section className="tv-panel tv-hours-panel">
          <header><h2><Clock size={20} /> Today, hour by hour</h2></header>
          <div className="tv-panel-body">{today ? <HourBars data={today.series || []} /> : <div className="tv-skel-block" />}</div>
        </section>

        <section className="tv-panel tv-feed-panel">
          <header><h2><span className="tv-live-dot" aria-hidden="true" /> Happening now</h2></header>
          <div className="tv-panel-body">{month ? <Feed items={month.recent || []} /> : <div className="tv-skel-block" />}</div>
        </section>

        <section
          className="tv-panel tv-spot-panel"
          onMouseEnter={() => { paused.current = true; }}
          onMouseLeave={() => { paused.current = false; }}
        >
          {SPOTS.length ? (
            <>
              <header>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.h2 key={spot} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }}>
                    {React.createElement(SPOTS[spot].Icon, { size: 20 })} {SPOTS[spot].title}
                    <small>{SPOTS[spot].sub}</small>
                  </motion.h2>
                </AnimatePresence>
                <div className="tv-dots" role="tablist" aria-label="Spotlight">
                  {SPOTS.map((x, i) => (
                    <button key={x.title} type="button" role="tab" aria-selected={i === spot} aria-label={x.title} className={i === spot ? 'is-on' : ''} onClick={() => setSpot(i)}>
                      {i === spot && !reduce && <i key={`${spot}-${updated?.getTime()}`} style={{ animationDuration: `${SPOT_SEC}s` }} />}
                    </button>
                  ))}
                </div>
              </header>
              <div className="tv-panel-body">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div key={spot} className="tv-spot" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}>
                    {SPOTS[spot].body}
                  </motion.div>
                </AnimatePresence>
              </div>
            </>
          ) : <div className="tv-panel-body"><div className="tv-skel-block" /></div>}
        </section>
      </main>

    </div>
  );
}
