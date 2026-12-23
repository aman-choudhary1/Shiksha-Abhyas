import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Activity, ClipboardCheck, Clock, Gauge, LogIn, Maximize2, Minimize2, Monitor, Smartphone,
  Tablet, Target, Trophy, UserPlus, Users, UsersRound, X, Zap, BookOpen, BarChart3,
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
const SPOT_SEC = 14;
const ROLE_NAMES = { teacher: 'Teachers', student: 'Students', parent: 'Parents', student_plus: 'Student Plus' };
const ROLE_COLORS = { teacher: '#34D399', student: '#818CF8', parent: '#FB923C', student_plus: '#C084FC' };
const DEVICE = { mobile: { label: 'Mobile', Icon: Smartphone, color: '#818CF8' }, desktop: { label: 'Desktop', Icon: Monitor, color: '#2DD4BF' }, tablet: { label: 'Tablet', Icon: Tablet, color: '#FBBF24' } };
const METHODS = { password: 'mobile / email', vsk_password: 'VSK teacher code', vsk_sso: 'VSK single sign-on' };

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

function Kpi({ k, i }) {
  const reduce = useReducedMotion();
  return (
    <motion.article
      className="tv-kpi"
      style={{ '--c': k.color, '--c2': k.color2 }}
      initial={reduce ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 + i * 0.07, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
    >
      <span className="tv-kpi-glow" aria-hidden="true" />
      <header>
        <span className="tv-kpi-icon"><k.Icon size={22} strokeWidth={2.2} /></span>
        <span className="tv-kpi-label">{k.label}</span>
      </header>
      <div className="tv-kpi-value"><CountUp value={k.value ?? 0} suffix={k.suffix || ''} /></div>
      {k.sub ? <span className="tv-chg">{k.sub}</span> : <Yesterday prev={k.prev} suffix={k.suffix || ''} />}
      <span className={`tv-kpi-bar ${k.bar === undefined ? 'is-none' : ''}`} aria-hidden="true">
        {k.bar !== undefined && <i style={{ width: `${Math.max(2, Math.min(100, k.bar))}%` }} />}
      </span>
    </motion.article>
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

function TrendArea({ data, lines, days }) {
  const W = 1000;
  const H = 300;
  const pad = { l: 44, r: 16, t: 14, b: 30 };
  const max = niceTop(Math.max(1, ...data.flatMap((d) => lines.map((l) => d[l.key] || 0))));
  const x = (i) => pad.l + (i * (W - pad.l - pad.r)) / Math.max(1, data.length - 1);
  const y = (v) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(max * f));
  const labelEvery = Math.ceil(data.length / 7);
  return (
    <svg className="tv-trend" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Last ${days} days: people signed in and tests submitted per day`}>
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
      {data.map((d, i) => (i % labelEvery === 0 || i === data.length - 1) && (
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
            <path d={line} fill="none" stroke={l.color} strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </g>
        );
      })}
      {lines.map((l) => {
        const last = data[data.length - 1];
        if (!last) return null;
        return <circle key={l.key} className="tv-pulse" cx={x(data.length - 1)} cy={y(last[l.key] || 0)} r="6" fill={l.color} />;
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
      {rows.slice(0, 6).map((r, i) => (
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
      {list.map((t) => (
        <li key={t.id}>
          <div><b>{t.title}</b><small>{fmt(t.submitted)} submitted · {fmt(t.takers)} people</small></div>
          <span className="tv-bar"><i style={{ width: `${Math.max(3, t.avg_score || 0)}%`, '--c': (t.avg_score || 0) >= 60 ? '#34D399' : (t.avg_score || 0) >= 40 ? '#FBBF24' : '#F87171' }} /></span>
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
      {rows.slice(0, 6).map((s) => (
        <li key={s.subject}>
          <div><b>{s.subject}</b><small>{fmt(s.answered)} answers · {fmt(s.learners)} people</small></div>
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
            <small>active of {fmt(r.registered)} accounts</small>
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
    ])
      .then(([a, b, c]) => {
        setToday(a.data.data);
        setMonth(b.data.data);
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
  const kpis = useMemo(() => (s ? [
    { label: 'Active today', Icon: Users, value: s.activeUsers, prev: s.prevActiveUsers, color: '#818CF8', color2: '#4F46E5', bar: m?.registered ? (s.activeUsers / m.registered) * 100 : 0 },
    { label: 'Total accounts', Icon: UsersRound, value: m?.registered ?? 0, sub: <><b><CountUp value={m?.everLoggedIn ?? 0} /></b> active{m?.registered ? ` (${Math.round(((m.everLoggedIn ?? 0) / m.registered) * 100)}%)` : ''}</>, color: '#4ADE80', color2: '#16A34A', bar: m?.registered ? ((m.everLoggedIn ?? 0) / m.registered) * 100 : 0 },
    { label: 'Sign-ins today', Icon: LogIn, value: s.logins, prev: s.prevLogins, color: '#FBBF24', color2: '#D97706' },
    { label: 'Tests submitted', Icon: ClipboardCheck, value: s.submitted, prev: s.prevSubmitted, color: '#2DD4BF', color2: '#0D9488' },
    { label: 'Average score', Icon: Gauge, value: s.avgScore ?? 0, prev: s.avgScore == null ? null : s.prevAvgScore, suffix: '%', color: '#C084FC', color2: '#7C3AED', bar: s.avgScore ?? 0 },
    { label: 'Practice answers', Icon: Target, value: s.practice, prev: s.prevPractice, color: '#38BDF8', color2: '#0284C7' },
    { label: 'New accounts', Icon: UserPlus, value: s.newUsers, prev: s.prevNewUsers, color: '#F472B6', color2: '#DB2777' },
  ] : []), [s, m]);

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

  const ticker = m ? [
    ['Accounts', fmt(m.registered)],
    ['Active in 30 days', fmt(m.activeUsers)],
    ['Tests submitted in 30 days', fmt(m.submitted)],
    ['Average score in 30 days', m.avgScore != null ? `${m.avgScore}%` : '—'],
    ['Practice answers in 30 days', fmt(m.practice)],
    ['Questions in the bank', fmt(m.questions)],
    ['Live tests', fmt(m.liveTests)],
    ['Never signed in yet', fmt(m.neverLoggedIn)],
  ] : [];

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

      <section className="tv-kpis" aria-label="Today">
        {!s ? Array.from({ length: 6 }, (_, i) => <div key={i} className="tv-kpi is-skel" />) : kpis.map((k, i) => <Kpi key={k.label} k={k} i={i} />)}
      </section>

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

      <footer className="tv-ticker" aria-label="Totals">
        <span className="tv-ticker-tag"><BarChart3 size={16} /> Totals</span>
        <div className="tv-ticker-track">
          <div className="tv-ticker-run">
            {[...ticker, ...ticker].map(([k, v], i) => (
              <span key={`${k}-${i}`} aria-hidden={i >= ticker.length}>{k} <b>{v}</b></span>
            ))}
          </div>
        </div>
        <span className="tv-ticker-upd">{updated ? `Updated ${updated.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' })}` : 'Loading…'}</span>
      </footer>
    </div>
  );
}
