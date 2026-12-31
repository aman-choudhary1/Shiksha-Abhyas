import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Activity, ArrowRight, BarChart3, BellPlus, CalendarDays, CalendarRange, ClipboardCheck, ClipboardList, Clock,
  Download, FileSpreadsheet, Filter, Flag, Gauge, GraduationCap, HelpCircle, Languages, LogIn, Monitor,
  PlusCircle, RefreshCw, RotateCcw, School, Target, Trophy, Tv, UploadCloud, UserPlus, Users, Zap,
} from 'lucide-react';
import api from '../../services/api';
import { BarList, ColumnChart, SegmentBar } from '../ui/Charts';
import { Panel, SkeletonList } from '../ui/Layout';
import { timeAgo } from '../../utils/format';
import { CountUp, Delta, Funnel, Heatmap, ScoreCell, SortTable, TrendChart, fmt } from './analytics/AnalyticsCharts';
import InsightsBand from './insights/InsightsBand';
import './analytics/analytics.css';

const PERIODS = [
  { id: 'today', label: 'Today', days: 1 },
  { id: '7', label: '7 days', days: 7 },
  { id: '30', label: '30 days', days: 30 },
  { id: '90', label: '90 days', days: 90 },
  { id: '365', label: '1 year', days: 365 },
  { id: 'custom', label: 'Custom' },
];
const ROLE_NAMES = { teacher: 'Teachers', student: 'Students', parent: 'Parents', student_plus: 'Student Plus' };
const ROLE_COLORS = { teacher: '#059669', student: '#4F46E5', parent: '#EA580C', student_plus: '#9333EA' };
const METHODS = { password: 'Email or phone', vsk_password: 'VSK teacher code', vsk_sso: 'VSK single sign-on' };
const DEVICE_COLORS = { mobile: '#4F46E5', desktop: '#0D9488', tablet: '#D97706' };
const SERIES = [
  { key: 'login_users', label: 'People signed in', color: '#4F46E5' },
  { key: 'submitted', label: 'Tests submitted', color: '#0D9488' },
  { key: 'logins', label: 'Sign-ins', color: '#D97706' },
  { key: 'new_users', label: 'New accounts', color: '#DB2777' },
];

/* Dates are India time, whatever the admin's computer is set to */
const todayIst = () => new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
const shiftDate = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const niceDate = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function rangeOf(params) {
  const period = params.get('period') || '30';
  if (period === 'custom') {
    const to = params.get('to') || todayIst();
    return { period, from: params.get('from') || shiftDate(to, -29), to };
  }
  const p = PERIODS.find((x) => x.id === period) || PERIODS[2];
  const to = todayIst();
  return { period: p.id, from: shiftDate(to, -(p.days - 1)), to };
}

function downloadCsv(name, columns, rows) {
  const esc = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [columns.map((c) => esc(c.label)), ...rows.map((r) => columns.map((c) => esc(c.csv ? c.csv(r) : r[c.key])))]
    .map((line) => line.join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

// scope="district": the same dashboard for a district officer, with only their district's people
// (the API pins the district) and without the admin's tools.
export default function AdminDashboard({ scope = 'admin' }) {
  const isDistrict = scope === 'district';
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const range = rangeOf(params);
  const role = params.get('role') || '';
  const subject = params.get('subject') || '';
  const test = params.get('test') || '';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updated, setUpdated] = useState(null);
  const [bank, setBank] = useState(null);
  const [tick, setTick] = useState(0);

  const set = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  const query = useMemo(() => ({
    from: range.from, to: range.to,
    ...(role && { role }), ...(subject && { subject_id: subject }), ...(test && { test_id: test }),
  }), [range.from, range.to, role, subject, test]);

  const load = useCallback(() => {
    setLoading(true);
    return api.get(isDistrict ? '/reports/analytics' : '/admin/analytics', { params: query, timeout: 45000 })
      .then((r) => { setData(r.data.data); setError(''); setUpdated(new Date()); })
      .catch((err) => setError(err.response?.data?.message || 'Could not load the dashboard. Check that the server is running and try again.'))
      .finally(() => setLoading(false));
  }, [query, isDistrict]);

  useEffect(() => { load(); }, [load, tick]);

  // The question bank changes rarely: load it once
  useEffect(() => {
    if (isDistrict) return;
    api.get('/admin/dashboard').then((r) => setBank(r.data.data)).catch(() => setBank(false));
  }, [isDistrict]);

  // Registrations waiting for approval: a reminder above the filters
  const [pending, setPending] = useState(0);
  useEffect(() => {
    if (isDistrict) return undefined;
    const load = () => api.get('/admin/users/summary').then((r) => setPending(r.data.data?.pending || 0)).catch(() => {});
    load();
    window.addEventListener('sp:users-changed', load);
    return () => window.removeEventListener('sp:users-changed', load);
  }, [tick, isDistrict]);

  const s = data?.summary;
  const series = data?.series || [];
  const spark = (key) => series.map((d) => d[key]);
  const options = data?.options || { subjects: [], tests: [], roles: [] };
  const testChoices = subject ? options.tests.filter((t) => String(t.subject_id) === subject) : options.tests;
  const filtered = Boolean(role || subject || test);
  const rangeText = range.from === range.to ? niceDate(range.from) : `${niceDate(range.from)} to ${niceDate(range.to)}`;
  const tracking = s?.trackingSince ? new Date(s.trackingSince) : null;
  const trackingLate = !tracking || tracking > new Date(`${range.from}T00:00:00+05:30`);

  const share = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const kpis = s ? [
    { icon: Users, label: 'Active people', value: s.activeUsers, prev: s.prevActiveUsers, color: '#4F46E5', color2: '#818CF8',
      progress: share(s.activeUsers, s.registered), hint: `${share(s.activeUsers, s.registered)}% of ${fmt(s.registered)} accounts` },
    { icon: LogIn, label: 'Sign-ins', value: s.logins, prev: s.prevLogins, color: '#D97706', color2: '#FBBF24',
      progress: share(s.everLoggedIn, s.registered),
      hint: s.activeUsers ? `${(s.logins / Math.max(1, s.activeUsers)).toFixed(1)} per active person` : 'No sign-ins yet' },
    { icon: ClipboardCheck, label: 'Tests submitted', value: s.submitted, prev: s.prevSubmitted, color: '#0D9488', color2: '#2DD4BF',
      progress: share(s.takers, s.activeUsers), hint: `${fmt(s.takers)} ${s.takers === 1 ? 'person' : 'people'} took a test` },
    { icon: Target, label: 'Average score', value: s.avgScore, suffix: '%', prev: s.prevAvgScore, points: true, color: '#7C3AED', color2: '#A78BFA',
      progress: s.avgScore ?? 0, hint: s.passRate === null ? 'No tests submitted' : `${s.passRate}% scored 40% or more` },
    { icon: Gauge, label: 'Tests finished', value: s.completionRate, suffix: '%', color: '#0284C7', color2: '#38BDF8',
      progress: s.completionRate ?? 0, hint: `${fmt(s.startedDone)} of ${fmt(s.started)} started tests` },
    { icon: Zap, label: 'Practice answers', value: s.practice, prev: s.prevPractice, color: '#DB2777', color2: '#F472B6',
      progress: s.practiceAccuracy ?? 0,
      hint: s.practiceAccuracy === null ? 'No practice yet' : `${s.practiceAccuracy}% correct · ${fmt(s.practisers)} people` },
  ] : [];

  const testColumns = [
    { key: 'title', label: 'Test', value: (r) => r.title, render: (r) => (
      <span className="an-test-name">
        <b>{r.title}</b>
        <small>{[r.subject, `${r.questions} questions`, r.is_published ? 'Published' : 'Draft'].filter(Boolean).join(' · ')}</small>
      </span>
    ), csv: (r) => r.title },
    { key: 'subject', label: 'Subject', csvOnly: true },
    { key: 'submitted', label: 'Submitted', align: 'right' },
    { key: 'takers', label: 'People', align: 'right' },
    { key: 'completion', label: 'Finished', align: 'right', render: (r) => (r.completion === null ? '—' : `${Math.round(r.completion)}%`) },
    { key: 'avg_score', label: 'Average', align: 'right', render: (r) => <ScoreCell value={r.avg_score} /> },
    { key: 'best', label: 'Best', align: 'right', render: (r) => (r.best === null ? '—' : `${Math.round(r.best)}%`) },
    { key: 'avg_minutes', label: 'Minutes', align: 'right', render: (r) => (r.avg_minutes === null ? '—' : r.avg_minutes) },
  ];
  const learnerColumns = [
    { key: 'full_name', label: 'Name', value: (r) => r.full_name, render: (r) => (
      <span className="an-person">
        <span className="an-avatar" style={{ background: ROLE_COLORS[r.role] || '#64748B' }}>{r.full_name?.charAt(0) || '?'}</span>
        <span><b>{r.full_name}</b><small>{ROLE_NAMES[r.role] || r.role}</small></span>
      </span>
    ) },
    { key: 'role', label: 'Role', csvOnly: true },
    { key: 'submitted', label: 'Tests', align: 'right' },
    { key: 'avg_score', label: 'Average', align: 'right', render: (r) => <ScoreCell value={r.avg_score} /> },
    { key: 'best', label: 'Best', align: 'right', render: (r) => `${Math.round(r.best ?? 0)}%` },
  ];

  return (
    <div className="fade-up an">
      <header className="an-head">
        <div className="an-head-copy">
          <h1>{isDistrict ? 'District dashboard' : 'Dashboard'}</h1>
          <p>
            <CalendarDays size={13} aria-hidden="true" />
            {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' })}
            {isDistrict && data?.filters.district && <> · District {data.filters.district}</>}
            {s && <> · {fmt(s.activeUsers)} active, {fmt(s.submitted)} test{s.submitted === 1 ? '' : 's'} submitted {range.period === 'today' ? 'today' : `from ${rangeText}`}</>}
          </p>
        </div>
        {!isDistrict && <div className="an-head-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm an-tv-btn"
            title="Open a full-screen view for a TV or projector"
            onClick={() => {
              // Full screen needs the click itself; the TV page keeps it after the route change
              document.documentElement.requestFullscreen?.().catch(() => {});
              navigate('/admin/tv');
            }}
          >
            <Tv size={14} /> TV mode
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/admin/tests/create')}>
            <PlusCircle size={14} /> Create test
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/admin/import')}>
            <FileSpreadsheet size={14} /> Import Excel
          </button>
        </div>}
      </header>

      {pending > 0 && (
        <button type="button" className="an-pending" onClick={() => navigate('/admin/users?status=pending')}>
          <span className="an-pending-icon"><UserPlus size={16} /></span>
          <span>
            <b>{fmt(pending)} new {pending === 1 ? 'registration is' : 'registrations are'} waiting for approval</b>
            <small>Teachers without a VSK login who signed up with their mobile number</small>
          </span>
          <span className="an-pending-go">Review <ArrowRight size={14} /></span>
        </button>
      )}

      {/* Filters: kept in the address bar, so a filtered view can be bookmarked or shared */}
      <div className="an-filters" role="region" aria-label="Dashboard filters">
        <div className="an-periods" role="group" aria-label="Period">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={range.period === p.id ? 'is-on' : ''}
              aria-pressed={range.period === p.id}
              onClick={() => set(p.id === 'custom'
                ? { period: 'custom', from: range.from, to: range.to }
                : { period: p.id === '30' ? '' : p.id, from: '', to: '' })}
            >
              {p.label}
            </button>
          ))}
        </div>
        {range.period === 'custom' && (
          <div className="an-dates">
            <label><span>From</span>
              <input type="date" className="input-field" value={range.from} max={range.to} onChange={(e) => e.target.value && set({ from: e.target.value })} />
            </label>
            <label><span>To</span>
              <input type="date" className="input-field" value={range.to} min={range.from} max={todayIst()} onChange={(e) => e.target.value && set({ to: e.target.value })} />
            </label>
          </div>
        )}
        <div className="an-selects">
          <Filter size={15} className="an-filter-icon" aria-hidden="true" />
          {!isDistrict && (
            <select className="input-field" value={role} onChange={(e) => set({ role: e.target.value })} aria-label="Role">
              <option value="">Everyone</option>
              {Object.keys(ROLE_NAMES).filter((r) => options.roles.includes(r) || r === role).map((r) => <option key={r} value={r}>{ROLE_NAMES[r]}</option>)}
            </select>
          )}
          <select className="input-field" value={subject} onChange={(e) => set({ subject: e.target.value, test: '' })} aria-label="Subject">
            <option value="">All subjects</option>
            {options.subjects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
          <select className="input-field" value={test} onChange={(e) => set({ test: e.target.value })} aria-label="Test">
            <option value="">All tests</option>
            {testChoices.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
          </select>
          {filtered && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => set({ role: '', subject: '', test: '' })}>
              <RotateCcw size={13} /> Clear
            </button>
          )}
        </div>
        <div className="an-refresh">
          <span>{loading ? 'Updating…' : updated ? `Updated ${updated.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : ''}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setTick((t) => t + 1)} disabled={loading} aria-label="Refresh">
            <RefreshCw size={14} className={loading ? 'spin-icon' : ''} />
          </button>
        </div>
      </div>

      {error && (
        <div className="form-error mb-4" role="alert">
          {error} <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTick((t) => t + 1)}>Try again</button>
        </div>
      )}

      <div className={`an-body ${loading && data ? 'is-loading' : ''}`}>
        <div className="an-kpis">
          {!s ? Array.from({ length: 6 }, (_, i) => <div key={i} className="an-kpi skeleton" style={{ height: 168 }} />) : kpis.map((k) => {
            const Icon = k.icon;
            const level = Math.max(8, Math.min(92, k.progress || 0));
            return (
              <article key={k.label} className="an-kpi" style={{ '--c': k.color, '--c2': k.color2 }}>
                <div className="an-wave-box" aria-hidden="true"><div className="an-wave" style={{ top: `${100 - level}%` }} /></div>
                <div className="an-kpi-top">
                  <span className="an-kpi-icon" aria-hidden="true"><Icon size={21} /></span>
                  {k.prev !== undefined && <Delta now={k.value} prev={k.prev} points={k.points} />}
                </div>
                <div className="an-kpi-label">{k.label}</div>
                <div className="an-kpi-value">{k.value === null ? '—' : <CountUp value={k.value} suffix={k.suffix} />}</div>
                <div className="an-kpi-bar" aria-hidden="true"><span style={{ width: `${Math.max(2, Math.min(100, k.progress || 0))}%` }} /></div>
                <div className="an-kpi-sub" title={k.hint}>{k.hint}</div>
              </article>
            );
          })}
        </div>

        <InsightsBand query={query} onOpen={isDistrict ? undefined : () => navigate('/admin/insights')} />

        <div className="an-row an-row-wide">
          <Panel
            title="Activity over time"
            subtitle={`${data ? { hour: 'Each hour', day: 'Each day', week: 'Each week', month: 'Each month' }[data.filters.bucket] : ''}, India time. Click a name to hide its line.`}
            icon={Activity}
          >
            {!data ? <SkeletonList rows={1} height={260} /> : <TrendChart data={series} series={SERIES} bucket={data.filters.bucket} />}
            {data && trackingLate && (
              <p className="an-note">
                {tracking
                  ? `Sign-ins are recorded from ${tracking.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}. Tests and practice are shown for the whole period.`
                  : 'Sign-ins are recorded from the next sign-in onwards. Tests and practice are shown for the whole period.'}
              </p>
            )}
          </Panel>

          <Panel title="From account to test" subtitle="How many people reach each step" icon={Users}>
            {!s ? <SkeletonList rows={4} height={40} /> : (
              <Funnel steps={[
                { label: 'Accounts', value: s.registered, note: `${fmt(s.newUsers)} new in this period` },
                { label: 'Signed in at least once', value: s.everLoggedIn },
                { label: 'Active in this period', value: s.activeUsers },
                { label: 'Submitted a test', value: s.takers },
              ]} />
            )}
            {s && (
              <div className="an-alerts">
                <span><b>{fmt(s.neverLoggedIn)}</b> never signed in</span>
                <span><b>{fmt(s.dormant)}</b> not seen for 30 days</span>
                <span><b>{fmt(s.inProgress)}</b> {s.inProgress === 1 ? 'test' : 'tests'} being taken right now</span>
                {s.abandoned > 0 && <span title="Started in this period, then the page was closed without submitting"><b>{fmt(s.abandoned)}</b> {s.abandoned === 1 ? 'test' : 'tests'} left unfinished</span>}
              </div>
            )}
          </Panel>
        </div>

        <div className="an-row">
          <Panel title="People by role" subtitle="Accounts, activity and results side by side" icon={GraduationCap} flush>
            {!data ? <div className="card-body"><SkeletonList rows={3} /></div> : (
              <SortTable
                rowKey="role"
                rows={data.roles}
                initial={{ key: 'registered', dir: 'desc' }}
                empty="No accounts yet."
                columns={[
                  { key: 'role', label: 'Role', value: (r) => ROLE_NAMES[r.role] || r.role, render: (r) => (
                    <span className="an-role"><i style={{ background: ROLE_COLORS[r.role] }} />{ROLE_NAMES[r.role] || r.role}</span>
                  ) },
                  { key: 'registered', label: 'Accounts', align: 'right', render: (r) => (
                    <span>{fmt(r.registered)}{r.new_users > 0 && <small className="an-plus"> +{fmt(r.new_users)}</small>}</span>
                  ) },
                  { key: 'active_users', label: 'Active', align: 'right', render: (r) => (
                    <span>{fmt(r.active_users)} <small className="an-dim">{r.registered ? `${Math.round((r.active_users / r.registered) * 100)}%` : ''}</small></span>
                  ) },
                  { key: 'logins', label: 'Sign-ins', align: 'right' },
                  { key: 'submitted', label: 'Tests', align: 'right' },
                  { key: 'avg_score', label: 'Average', align: 'right', render: (r) => <ScoreCell value={r.avg_score} /> },
                ]}
              />
            )}
          </Panel>

          <Panel title="How people sign in" subtitle="Device and sign-in method" icon={Monitor}>
            {!data ? <SkeletonList rows={2} height={40} /> : !data.devices.length ? (
              <div className="chart-empty">No sign-ins recorded in this period.</div>
            ) : (
              <div className="an-split">
                <div>
                  <h3 className="an-sub">Device</h3>
                  <SegmentBar segments={['mobile', 'desktop', 'tablet'].map((k) => ({
                    label: k[0].toUpperCase() + k.slice(1), value: data.devices.find((d) => d.key === k)?.n || 0, color: DEVICE_COLORS[k],
                  }))} />
                </div>
                <div>
                  <h3 className="an-sub">Method</h3>
                  <BarList unit="" items={data.methods.map((m) => ({
                    label: METHODS[m.key] || m.key, value: m.n,
                    note: `${Math.round((m.n / Math.max(1, data.methods.reduce((a, b) => a + b.n, 0))) * 100)}%`,
                  }))} />
                </div>
              </div>
            )}
          </Panel>
        </div>

        <div className="an-row">
          <Panel title="When people use the portal" subtitle="Sign-ins and test starts by weekday and hour, India time" icon={Clock}>
            {!data ? <SkeletonList rows={1} height={190} /> : <Heatmap cells={data.heatmap} />}
          </Panel>

          <Panel
            title="Score distribution"
            subtitle={s?.submitted ? `${fmt(s.submitted)} submitted tests · average ${s.avgScore}% · ${s.avgMinutes ?? '—'} minutes on average` : 'Submitted tests by score'}
            icon={Trophy}
          >
            {!data ? <SkeletonList rows={1} height={170} /> : !s.submitted ? (
              <div className="chart-empty">No tests submitted in this period.</div>
            ) : (
              <ColumnChart
                ariaLabel="Submitted tests by score range"
                unit=" tests"
                data={data.scoreBands.map((b) => ({ label: b.label, tooltip: `Score ${b.label}%`, value: b.count }))}
              />
            )}
            {s?.timedOut > 0 && <p className="an-note">{fmt(s.timedOut)} test{s.timedOut === 1 ? ' was' : 's were'} submitted automatically when time ran out.</p>}
          </Panel>
        </div>

        <Panel
          title="Test performance"
          subtitle="Every test in the filter, with attempts in this period. Click a column to sort."
          icon={ClipboardList}
          className="mb-4"
          flush
          actions={data?.tests.length > 0 && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => downloadCsv(`tests_${range.from}_${range.to}.csv`, testColumns, data.tests)}>
              <Download size={14} /> CSV
            </button>
          )}
        >
          {!data ? <div className="card-body"><SkeletonList rows={5} /></div> : (
            <SortTable rows={data.tests} columns={testColumns.filter((c) => !c.csvOnly)} initial={{ key: 'submitted', dir: 'desc' }} empty="No tests match these filters." />
          )}
        </Panel>

        <div className="an-row">
          <Panel title="Accuracy by subject" subtitle="Correct answers out of answered questions in submitted tests" icon={BarChart3}>
            {!data ? <SkeletonList rows={4} height={30} /> : !data.subjects.length ? (
              <div className="chart-empty">No answers in this period.</div>
            ) : (
              <BarList max={100} unit="%" items={data.subjects.map((x) => ({
                label: x.subject, value: Math.round(x.accuracy), note: `${fmt(x.answered)} answers · ${fmt(x.learners)} people`,
              }))} />
            )}
            {data?.weakTopics.length > 0 && (
              <>
                <h3 className="an-sub an-sub-gap">Topics that need attention</h3>
                <ul className="an-chips">
                  {data.weakTopics.map((t) => <li key={`${t.subject}-${t.topic}`} title={t.subject}>{t.topic}<b>{Math.round(t.accuracy)}%</b></li>)}
                </ul>
              </>
            )}
          </Panel>

          <Panel title="Questions most people get wrong" subtitle="At least 3 answers in this period" icon={HelpCircle} flush>
            {!data ? <div className="card-body"><SkeletonList rows={4} /></div> : !data.hardest.length ? (
              <div className="card-body"><div className="chart-empty">Not enough answers yet.</div></div>
            ) : (
              <ol className="an-hard">
                {data.hardest.slice(0, 6).map((q) => (
                  <li key={q.question_id}>
                    <span className="an-hard-pct" style={{ '--p': `${q.accuracy}%` }}>{Math.round(q.accuracy)}%</span>
                    <div>
                      <p>{q.text}</p>
                      <small>
                        {[q.subject, q.topic].filter(Boolean).join(' · ')} · {fmt(q.answered)} answers · correct {q.correct_key}
                        {q.common_wrong && <>, most chose <b>{q.common_wrong}</b></>}
                      </small>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>

        <div className="an-row">
          <Panel
            title="Most active learners"
            subtitle="Most tests submitted in this period"
            icon={Trophy}
            flush
            actions={data?.learners.length > 0 && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => downloadCsv(`learners_${range.from}_${range.to}.csv`, learnerColumns, data.learners)}>
                <Download size={14} /> CSV
              </button>
            )}
          >
            {!data ? <div className="card-body"><SkeletonList rows={5} /></div> : (
              <SortTable rows={data.learners} columns={learnerColumns.filter((c) => !c.csvOnly)} initial={{ key: 'submitted', dir: 'desc' }} limit={10} empty="No tests submitted in this period." />
            )}
          </Panel>

          <Panel title="Latest activity" subtitle="Sign-ins, submitted tests and new accounts" icon={Activity} flush>
            {!data ? <div className="card-body"><SkeletonList rows={6} height={36} /></div> : !data.recent.length ? (
              <div className="card-body"><div className="chart-empty">Nothing happened in this period.</div></div>
            ) : (
              <ul className="an-feed">
                {data.recent.map((e, i) => {
                  const Icon = e.kind === 'login' ? LogIn : e.kind === 'test' ? ClipboardCheck : UserPlus;
                  return (
                    <li key={`${e.kind}-${e.ts}-${i}`} className={`is-${e.kind}`}>
                      <span className="an-feed-icon"><Icon size={14} /></span>
                      <div>
                        <b>{e.full_name}</b> <small className="an-dim">{ROLE_NAMES[e.role]?.replace(/s$/, '') || e.role}</small>
                        <p>
                          {e.kind === 'login' && `Signed in with ${METHODS[e.detail] || e.detail}`}
                          {e.kind === 'test' && <>Submitted {e.detail} · <b>{Math.round(e.score ?? 0)}%</b></>}
                          {e.kind === 'joined' && 'Account created'}
                        </p>
                      </div>
                      <time dateTime={e.ts}>{timeAgo(e.ts)}</time>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

        </div>

        <div className={isDistrict ? 'an-one' : 'an-row'}>
          <Panel
            title="Schools"
            subtitle={data?.schools[0] ? `Teachers by school UDISE code · ${fmt(data.schools[0].schools)} schools in all` : 'Teachers by school UDISE code, from VSK'}
            icon={School}
            flush
          >
            {!data ? <div className="card-body"><SkeletonList rows={5} /></div> : (
              <SortTable
                rowKey="udise_code"
                rows={data.schools}
                limit={10}
                initial={{ key: 'submitted', dir: 'desc' }}
                empty="No teacher has signed in with VSK yet."
                columns={[
                  { key: 'udise_code', label: 'UDISE code', value: (r) => r.udise_code, render: (r) => <span className="an-mono">{r.udise_code}</span> },
                  { key: 'teachers', label: 'Teachers', align: 'right' },
                  { key: 'active', label: 'Active', align: 'right' },
                  { key: 'submitted', label: 'Tests', align: 'right' },
                  { key: 'avg_score', label: 'Average', align: 'right', render: (r) => <ScoreCell value={r.avg_score} /> },
                ]}
              />
            )}
          </Panel>
          {!isDistrict && <Panel title="Question bank" subtitle="All questions, not affected by the filters" icon={CalendarRange}>
            {bank === null ? <SkeletonList rows={4} height={30} /> : !bank ? (
              <div className="chart-empty">Could not load the question bank.</div>
            ) : (
              <>
                <div className="an-bank">
                  <button type="button" onClick={() => navigate('/admin/questions')}><b>{fmt(s?.questions ?? bank.subjects.reduce((a, b) => a + b.count, 0))}</b><span>Questions</span></button>
                  <button type="button" onClick={() => navigate('/admin/tests')}><b>{fmt(s?.liveTests)}</b><span>Live tests</span></button>
                  <button type="button" onClick={() => navigate('/admin/reports')}><b>{fmt(s?.openReports)}</b><span><Flag size={11} /> Open reports</span></button>
                </div>
                <BarList limit={5} items={bank.subjects.map((x) => ({ label: x.name, value: x.count }))} />
                <h3 className="an-sub an-sub-gap"><Languages size={13} /> Language</h3>
                <SegmentBar segments={[
                  { label: 'English + Hindi', value: bank.language.bilingual, color: '#4F46E5' },
                  { label: 'English only', value: bank.language.english_only, color: '#0D9488' },
                  { label: 'Hindi only', value: bank.language.hindi_only, color: '#D97706' },
                ]} />
              </>
            )}
          </Panel>}
        </div>

        {!isDistrict && <div className="tiles an-tiles">
          {[
            { icon: FileSpreadsheet, title: 'Import questions', sub: 'Upload an Excel sheet', path: '/admin/import', accent: '#5F63EA' },
            { icon: PlusCircle, title: 'Create a test', sub: 'Build from a paper', path: '/admin/tests/create', accent: '#059669' },
            { icon: UploadCloud, title: 'Upload material', sub: 'PDFs and revision notes', path: '/admin/materials', accent: '#D97706' },
            { icon: BellPlus, title: 'Post a notice', sub: 'Announce to portals', path: '/admin/notifications', accent: '#E11D48' },
          ].map((a) => {
            const Icon = a.icon;
            return (
              <button key={a.title} type="button" className="tile" style={{ '--tile-accent': a.accent }} onClick={() => navigate(a.path)}>
                <span className="tile-icon"><Icon size={18} /></span>
                <span className="tile-copy"><span className="tile-title">{a.title}</span><span className="tile-sub">{a.sub}</span></span>
                <ArrowRight size={15} className="tile-go" />
              </button>
            );
          })}
        </div>}
      </div>
    </div>
  );
}
