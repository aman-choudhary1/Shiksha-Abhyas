import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Activity, BookOpen, CalendarCheck, ClipboardCheck, Download, Filter, FileClock, Layers, Lightbulb, ListChecks,
  Map as MapIcon, RefreshCw, Repeat, Target, TrendingUp, Tv, UsersRound,
} from 'lucide-react';
import api from '../../../services/api';
import { ColumnChart, SegmentBar } from '../../ui/Charts';
import { PageHeader, Panel, SkeletonList } from '../../ui/Layout';
import { CountUp, ScoreCell, SortTable, TrendChart, fmt } from '../analytics/AnalyticsCharts';
import AccountsBar from './AccountsBar';
import { PROGRESS, keyPoints, plural } from './insightText';
import '../analytics/analytics.css';
import './insights.css';

const PERIODS = [['all', 'All time'], ['365', '1 year'], ['90', '90 days'], ['30', '30 days'], ['7', '7 days'], ['1', 'Today']];
const ROLES = { teacher: 'Teachers', student: 'Students', parent: 'Parents', student_plus: 'Student Plus' };
const PEOPLE_LINES = [
  { key: 'testers', label: 'People who submitted a test', color: '#0D9488' },
  { key: 'practisers', label: 'People who practised', color: '#DB2777' },
];
const QUESTION_LINES = [
  { key: 'test_q', label: 'Answered in tests', color: '#0D9488' },
  { key: 'practice_q', label: 'Answered in practice', color: '#DB2777' },
];
const istDay = (back = 0) => new Date(Date.now() + 5.5 * 3600000 - back * 86400000).toISOString().slice(0, 10);
const share = (a, b) => (b ? Math.round((a / b) * 100) : 0);

function Kpi({ icon: Icon, label, value, level, hint, color, color2 }) {
  const h = Math.max(8, Math.min(92, level || 0));
  return (
    <article className="an-kpi" style={{ '--c': color, '--c2': color2 }}>
      <div className="an-wave-box" aria-hidden="true"><div className="an-wave" style={{ top: `${100 - h}%` }} /></div>
      <div className="an-kpi-top"><span className="an-kpi-icon" aria-hidden="true"><Icon size={21} /></span></div>
      <div className="an-kpi-label">{label}</div>
      <div className="an-kpi-value"><CountUp value={value} /></div>
      <div className="an-kpi-bar" aria-hidden="true"><span style={{ width: `${Math.max(2, Math.min(100, level || 0))}%` }} /></div>
      <div className="an-kpi-sub" title={hint}>{hint}</div>
    </article>
  );
}

/** Who takes tests, who practises, who does both or neither, and how much is answered in all */
export default function InsightsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const period = PERIODS.some(([id]) => id === params.get('period')) ? params.get('period') : 'all';
  const role = params.get('role') || '';
  const district = params.get('district') || '';
  const [options, setOptions] = useState({ role: [], district: [] });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  const [lines, setLines] = useState('people');

  const set = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  useEffect(() => { api.get('/reports/center').then((r) => setOptions(r.data.data.options)).catch(() => {}); }, []);
  useEffect(() => {
    let live = true;
    const when = period === 'all' ? { all: 1 } : { from: istDay(Number(period) - 1), to: istDay() };
    setLoading(true);
    api.get('/reports/insights', { params: { ...when, ...(role && { role }), ...(district && { district }) }, timeout: 90000 })
      .then((r) => { if (live) { setData(r.data.data); setError(''); } })
      .catch((err) => { if (live) setError(err.response?.data?.message || 'Could not load the insights. Check that the server is running and try again.'); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [period, role, district, tick]);

  const openReport = (id, extra = {}) => navigate(`/admin/downloads?${new URLSearchParams({ report: id, period, ...(role && { role }), ...(district && { district }), ...extra })}`);

  const p = data?.people;
  const q = data?.questions;
  const t = data?.tests;
  const wide = (h) => <SkeletonList rows={1} height={h} />;

  return (
    <div className="fade-up an ins">
      <PageHeader
        title="Insights"
        subtitle="Who takes tests, who practises, who does both, and who has not started yet."
        actions={(
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/admin/tv?screen=insights')}><Tv size={14} /> Show on TV</button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/admin/downloads')}><Download size={14} /> Download reports</button>
          </>
        )}
      />

      <div className="an-filters" role="region" aria-label="Insights filters">
        <div className="an-periods" role="group" aria-label="Period">
          {PERIODS.map(([id, label]) => (
            <button key={id} type="button" className={period === id ? 'is-on' : ''} aria-pressed={period === id} onClick={() => set({ period: id === 'all' ? '' : id })}>{label}</button>
          ))}
        </div>
        <div className="an-selects">
          <Filter size={15} className="an-filter-icon" aria-hidden="true" />
          <select className="input-field" value={role} onChange={(e) => set({ role: e.target.value })} aria-label="Role">
            <option value="">Everyone</option>
            {options.role.map((r) => <option key={r.id} value={r.id}>{ROLES[r.id] || r.name}</option>)}
          </select>
          <select className="input-field" value={district} onChange={(e) => set({ district: e.target.value })} aria-label="District">
            <option value="">All districts</option>
            {options.district.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        <div className="an-refresh">
          <span>{loading ? 'Working it out…' : data ? `As of ${new Date(data.asOf).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : ''}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setTick((v) => v + 1)} disabled={loading} aria-label="Refresh"><RefreshCw size={14} className={loading ? 'spin-icon' : ''} /></button>
        </div>
      </div>

      {error && <div className="form-error mb-4" role="alert">{error} <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTick((v) => v + 1)}>Try again</button></div>}

      <div className={`an-body ${loading && data ? 'is-loading' : ''}`}>
        <div className="an-kpis ins-kpis">
          {!data ? [0, 1, 2, 3].map((i) => <div key={i} className="an-kpi skeleton" style={{ height: 168 }} />) : (
            <>
              <Kpi icon={UsersRound} label="Test or practice" value={p.learners} level={p.learnerShare} hint={`${p.learnerShare ?? 0}% of accounts · submitted or not`} color="#4F46E5" color2="#818CF8" />
              <Kpi icon={ClipboardCheck} label="Submitted a test" value={p.testers} level={p.testerShare} hint={`${p.testerShare ?? 0}% of accounts · ${plural(t.submitted, 'test')}`} color="#0D9488" color2="#2DD4BF" />
              <Kpi icon={Target} label="Practised" value={p.practisers} level={p.practiserShare} hint={`${p.practiserShare ?? 0}% of accounts · ${fmt(q.practice)} answers`} color="#DB2777" color2="#F472B6" />
              <Kpi icon={ListChecks} label="Questions answered" value={q.total} level={share(q.test + q.practice, q.total)} hint={`Tests ${fmt(q.test + q.unfinished)} · practice ${fmt(q.practice)}`} color="#7C3AED" color2="#A78BFA" />
            </>
          )}
        </div>

        <Panel title="Where every account stands" subtitle={data ? `${plural(p.registered, 'account')}, each in exactly one group. Click a group to get its list.` : ' '} icon={Layers} className="mb-4"
          actions={p?.learners > 0 && <button type="button" className="btn btn-secondary btn-sm" onClick={() => openReport('learning', { group: 'active' })}><Download size={14} /> List of {fmt(p.learners)} who started</button>}
        >
          {!data ? wide(150) : <AccountsBar groups={data.groups} onPick={(group) => openReport('learning', { group })} />}
        </Panel>

        <div className="an-row an-row-wide">
          <Panel
            title={lines === 'people' ? 'People learning over time' : 'Questions answered over time'}
            subtitle={data ? `${{ hour: 'Each hour', day: 'Each day', week: 'Each week', month: 'Each month' }[data.filters.bucket]}, India time` : ' '}
            icon={Activity}
            actions={(
              <div className="an-periods ins-switch" role="group" aria-label="What to show">
                {[['people', 'People'], ['questions', 'Questions']].map(([id, label]) => (
                  <button key={id} type="button" className={lines === id ? 'is-on' : ''} aria-pressed={lines === id} onClick={() => setLines(id)}>{label}</button>
                ))}
              </div>
            )}
          >
            {!data ? wide(260) : <TrendChart key={lines} data={data.series} series={lines === 'people' ? PEOPLE_LINES : QUESTION_LINES} totals={lines !== 'people'} bucket={data.filters.bucket} />}
          </Panel>

          <Panel title="Questions answered" subtitle="Tests and practice together" icon={ListChecks}>
            {!data ? wide(260) : (
              <>
                <p className="ins-big"><CountUp value={q.total} /></p>
                <SegmentBar segments={[
                  { label: 'Submitted tests', value: q.test, color: '#0D9488' },
                  { label: 'Unfinished tests', value: q.unfinished, color: '#D97706' },
                  { label: 'Practice', value: q.practice, color: '#DB2777' },
                ]} />
                <dl className="ins-facts">
                  <div><dt>Each test taker</dt><dd>{fmt(q.perTester)}</dd></div>
                  <div><dt>Each person practising</dt><dd>{fmt(q.perPractiser)}</dd></div>
                  <div><dt>Correct in tests</dt><dd>{q.testAccuracy === null ? '—' : `${q.testAccuracy}%`}</dd></div>
                  <div><dt>Correct in practice</dt><dd>{q.practiceAccuracy === null ? '—' : `${q.practiceAccuracy}%`}</dd></div>
                </dl>
              </>
            )}
          </Panel>
        </div>

        <div className="an-row">
          <Panel title="What the numbers say" subtitle="Worked out from the same figures" icon={Lightbulb}>
            {!data ? <SkeletonList rows={5} /> : (
              <ul className="ins-points">
                {keyPoints(data).map((x) => <li key={x.title} className={x.tone === 'warn' ? 'is-warn' : ''}><b>{x.title}</b><p>{x.text}</p></li>)}
              </ul>
            )}
          </Panel>

          <div className="ins-stack">
            <Panel
              title="Tests left unfinished"
              subtitle="How far people got before leaving"
              icon={FileClock}
              actions={t?.unfinished > 0 && <button type="button" className="btn btn-secondary btn-sm" onClick={() => openReport('unfinished')}><Download size={14} /> List</button>}
            >
              {!data ? wide(150) : !t.unfinished ? <div className="chart-empty">Every test started in this period was submitted.</div> : (
                <>
                  <p className="ins-line"><b>{fmt(t.unfinished)}</b> of {fmt(t.started)} started tests ({share(t.unfinished, t.started)}%){t.running > 0 && <> · {fmt(t.running)} still being taken</>}</p>
                  <SegmentBar segments={PROGRESS.map((x) => ({ label: x.label, value: t.progress[x.key], color: x.color }))} />
                </>
              )}
            </Panel>
            <Panel title="Do people come back?" subtitle="Days with a test or practice, for each person" icon={Repeat}>
              {!data ? wide(150) : !p.learners ? <div className="chart-empty">Nobody started a test or practice in this period.</div> : (
                <ColumnChart ariaLabel="People by number of active days" unit=" people" height={130} data={data.habits.days} />
              )}
            </Panel>
          </div>
        </div>

        <div className="an-row">
          <Panel title="Tests taken by each person" subtitle={t?.perTester ? `${t.perTester} on average` : ' '} icon={CalendarCheck}>
            {!data ? wide(170) : !p.testers ? <div className="chart-empty">No tests submitted in this period.</div> : (
              <ColumnChart ariaLabel="People by number of tests submitted" unit=" people" data={data.habits.tests} />
            )}
          </Panel>
          <Panel title="Are scores going up?" subtitle="People with two or more tests, and people who also practise" icon={TrendingUp}>
            {!data ? wide(170) : (
              <div className="ins-compare">
                <Compare title={`First and latest test · ${plural(data.progress.people, 'person', 'people')}`} rows={[['First test', data.progress.first, '#99E0D6'], ['Latest test', data.progress.latest, '#0D9488']]} />
                <Compare title="Average test score" rows={[
                  ['Tests only', data.groups.find((g) => g.key === 'test_only').avgScore, '#0D9488'],
                  ['Tests and practice', data.groups.find((g) => g.key === 'both').avgScore, '#4F46E5'],
                ]} />
              </div>
            )}
          </Panel>
        </div>

        <div className="an-row">
          <Panel title="Subject by subject" subtitle="Questions answered and share correct" icon={BookOpen} flush>
            {!data ? <div className="card-body"><SkeletonList rows={5} /></div> : (
              <SortTable rowKey="subject" rows={data.subjects} initial={{ key: 'answered', dir: 'desc' }} empty="No questions answered in this period." columns={[
                { key: 'subject', label: 'Subject', value: (r) => r.subject, render: (r) => <b className="ins-name">{r.subject}</b> },
                { key: 'test_q', label: 'In tests', align: 'right' },
                { key: 'testAccuracy', label: 'Correct', align: 'right', render: (r) => <ScoreCell value={r.testAccuracy} /> },
                { key: 'practice_q', label: 'In practice', align: 'right' },
                { key: 'practiceAccuracy', label: 'Correct', align: 'right', render: (r) => <ScoreCell value={r.practiceAccuracy} /> },
              ]} />
            )}
          </Panel>
          <Panel
            title="District by district"
            subtitle="Which districts use it most"
            icon={MapIcon}
            flush
            actions={data?.districts.length > 0 && <button type="button" className="btn btn-secondary btn-sm" onClick={() => openReport('districts')}><Download size={14} /> Report</button>}
          >
            {!data ? <div className="card-body"><SkeletonList rows={5} /></div> : (
              <SortTable rowKey="district_cd" rows={data.districts.map((d) => ({ ...d, share: share(d.learners, d.registered) }))} initial={{ key: 'learners', dir: 'desc' }} empty="No account has a district yet." columns={[
                { key: 'district_cd', label: 'District', value: (r) => Number(r.district_cd), render: (r) => <b className="ins-name">{r.district_cd}</b> },
                { key: 'registered', label: 'Accounts', align: 'right' },
                { key: 'learners', label: 'Learning', align: 'right' },
                { key: 'share', label: 'Share', align: 'right', render: (r) => `${r.share}%` },
                { key: 'questions', label: 'Questions', align: 'right' },
                { key: 'avg_score', label: 'Average', align: 'right', render: (r) => <ScoreCell value={r.avg_score} /> },
              ]} />
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

function Compare({ title, rows }) {
  return (
    <div>
      <h3 className="an-sub">{title}</h3>
      {rows.map(([label, value, color]) => (
        <div key={label} className="ins-compare-row">
          <span>{label}</span>
          <span className="ins-compare-track"><i style={{ width: `${value ?? 0}%`, background: color }} /></span>
          <b>{value === null ? '—' : `${value}%`}</b>
        </div>
      ))}
    </div>
  );
}
