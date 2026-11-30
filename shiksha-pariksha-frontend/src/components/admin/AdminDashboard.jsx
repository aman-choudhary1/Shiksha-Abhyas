import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  BellPlus,
  BookOpen,
  BookOpenCheck,
  CalendarRange,
  Check,
  ClipboardList,
  FileSpreadsheet,
  GraduationCap,
  HelpCircle,
  History,
  Languages,
  Layers,
  PlusCircle,
  Trophy,
  UploadCloud,
  Users,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import KpiCard from '../common/KpiCard';
import Hero from '../ui/Hero';
import { BarList, ColumnChart, SegmentBar } from '../ui/Charts';
import { Panel, EmptyState, SkeletonList } from '../ui/Layout';
import { timeAgo } from '../../utils/format';

const IMPORT_STATUS = {
  completed: { cls: 'badge-success', label: 'Completed' },
  completed_with_errors: { cls: 'badge-warning', label: 'With errors' },
  failed: { cls: 'badge-danger', label: 'Failed' },
  processing: { cls: 'badge-info', label: 'Processing' },
};

const dayLabel = (iso, long) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', long ? { day: 'numeric', month: 'short' } : { day: 'numeric' });

function ViewAll({ to, label = 'View all' }) {
  const navigate = useNavigate();
  return (
    <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate(to)}>
      {label} <ArrowRight size={13} />
    </button>
  );
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [charts, setCharts] = useState(null);
  const [tests, setTests] = useState([]);
  const [imports, setImports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const fail = () => setFailed(true);
    Promise.all([
      api.get('/admin/stats').then((r) => setStats(r.data.data)).catch(fail),
      api.get('/admin/dashboard').then((r) => setCharts(r.data.data)).catch(fail),
      api.get('/admin/tests').then((r) => setTests(r.data.data || [])).catch(fail),
      api.get('/admin/question-imports/history').then((r) => setImports(r.data.data || [])).catch(fail),
    ]).finally(() => setLoading(false));
  }, []);

  const questions = stats?.questions ?? 0;
  const published = stats?.tests?.published ?? 0;
  const totalTests = stats?.tests?.total ?? 0;
  const papers = charts?.years.reduce((sum, y) => sum + y.papers, 0) ?? 0;
  const subjects = charts?.subjects ?? [];
  const activity = charts?.activity ?? [];
  const recentActivity = activity.reduce((sum, d) => sum + d.count, 0);
  const attempts = charts?.attempts;
  const lang = charts?.language;

  const kpis = [
    {
      icon: HelpCircle, label: 'Questions', value: questions, accent: '#4F46E5',
      sub: `${papers} paper${papers === 1 ? '' : 's'} · ${subjects.length} subject${subjects.length === 1 ? '' : 's'}`,
      onClick: () => navigate('/admin/questions'),
    },
    {
      icon: ClipboardList, label: 'Practice tests', value: totalTests, accent: '#059669',
      sub: `${published} published · ${totalTests - published} draft`,
      progress: totalTests ? (published / totalTests) * 100 : 0,
      onClick: () => navigate('/admin/tests'),
    },
    {
      icon: GraduationCap, label: 'Students', value: Number(stats?.users?.students ?? 0), accent: '#0284C7',
      sub: `${attempts?.learners ?? 0} learner${attempts?.learners === 1 ? '' : 's'} attempted a test`,
    },
    {
      icon: Activity, label: 'Test attempts', value: attempts?.total ?? 0, accent: '#D97706',
      sub: `${recentActivity} in the last 14 days`,
      spark: activity.map((d) => d.count),
    },
  ];

  const actions = [
    { icon: FileSpreadsheet, title: 'Import questions', sub: 'Upload an Excel sheet', path: '/admin/import', accent: '#4F46E5' },
    { icon: PlusCircle, title: 'Create a test', sub: 'Build from a paper', path: '/admin/tests/create', accent: '#059669' },
    { icon: UploadCloud, title: 'Upload material', sub: 'PDFs & revision notes', path: '/admin/materials', accent: '#D97706' },
    { icon: BellPlus, title: 'Post a notice', sub: 'Announce to portals', path: '/admin/notifications', accent: '#E11D48' },
  ];

  const people = [
    { icon: BookOpenCheck, label: 'Teachers', value: Number(stats?.users?.teachers ?? 0), accent: '#0891B2' },
    { icon: Users, label: 'Parents', value: Number(stats?.users?.parents ?? 0), accent: '#D97706' },
    { icon: BookOpen, label: 'Study materials', value: stats?.materials ?? 0, accent: '#E11D48' },
    { icon: Layers, label: 'Exam papers', value: papers, accent: '#4F46E5' },
  ];

  const steps = [
    { title: 'Import questions', text: 'Upload your Excel question sheet.', done: questions > 0, path: '/admin/import', cta: 'Import' },
    { title: 'Create a test', text: 'Pick a paper and build a mock test.', done: totalTests > 0, path: '/admin/tests/create', cta: 'Create' },
    { title: 'Publish it', text: 'Students see only published tests.', done: published > 0, path: '/admin/tests', cta: 'Publish' },
  ];
  const nextStep = steps.findIndex((s) => !s.done);

  return (
    <div className="fade-up">
      <Hero
        name={user?.name}
        subtitle={loading
          ? 'Loading your overview…'
          : questions === 0
            ? 'Your question bank is empty. Import an Excel sheet to get started.'
            : `${questions.toLocaleString('en-IN')} questions are ready across ${papers} exam paper${papers === 1 ? '' : 's'}.`}
        actions={
          <>
            <button type="button" className="btn btn-hero" onClick={() => navigate('/admin/import')}>
              <FileSpreadsheet size={15} /> Import Excel
            </button>
            <button type="button" className="btn btn-hero-ghost" onClick={() => navigate('/admin/tests/create')}>
              <PlusCircle size={15} /> Create test
            </button>
          </>
        }
        aside={!loading && (
          <div className="hero-stats">
            <div className="hero-stat"><strong>{published}</strong><span>Live tests</span></div>
            <div className="hero-stat"><strong>{attempts?.avg_percentage != null ? `${attempts.avg_percentage}%` : '—'}</strong><span>Average score</span></div>
          </div>
        )}
      />

      {failed && !loading && (
        <div className="form-error mb-4" role="alert">
          Some dashboard data could not be loaded. Check that the backend is running, then refresh.
        </div>
      )}

      <div className="stats-grid stats-grid-4 mb-4">
        {kpis.map((k, i) => <KpiCard key={k.label} {...k} index={i} loading={loading} />)}
      </div>

      <div className="tiles">
        {actions.map((a, i) => {
          const ActionIcon = a.icon;
          return (
            <button
              key={a.title}
              type="button"
              className="tile"
              style={{ '--tile-accent': a.accent, animationDelay: `${180 + i * 50}ms` }}
              onClick={() => navigate(a.path)}
            >
              <span className="tile-icon"><ActionIcon size={18} /></span>
              <span className="tile-copy">
                <span className="tile-title">{a.title}</span>
                <span className="tile-sub">{a.sub}</span>
              </span>
              <ArrowRight size={15} className="tile-go" />
            </button>
          );
        })}
      </div>

      {!loading && !failed && nextStep !== -1 && (
        <Panel title="Getting started" subtitle={`${steps.filter((s) => s.done).length} of ${steps.length} steps done`} className="mb-4">
          <div className="steps">
            {steps.map((s, i) => (
              <div key={s.title} className={`step ${s.done ? 'is-done' : i === nextStep ? 'is-next' : ''}`}>
                <span className="step-num">{s.done ? <Check size={15} /> : i + 1}</span>
                <div>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                  {i === nextStep && (
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate(s.path)}>
                      {s.cta} <ArrowRight size={13} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      <div className="chart-grid">
        <Panel title="Questions by subject" subtitle="Where your question bank is strong or thin" icon={BarChart3}>
          {loading ? <SkeletonList rows={5} height={30} /> : subjects.length === 0 ? (
            <div className="chart-empty">Appears after your first import.</div>
          ) : (
            <BarList items={subjects.map((s) => ({
              label: s.name,
              value: s.count,
              note: `${Math.round((s.count / Math.max(1, questions)) * 100)}%`,
            }))} />
          )}
        </Panel>

        <div className="stack">
          <Panel title="Questions by exam year" icon={CalendarRange}>
            {loading ? <SkeletonList rows={3} height={46} /> : !charts?.years.length ? (
              <div className="chart-empty">Appears after your first import.</div>
            ) : (
              <ColumnChart
                ariaLabel="Questions by exam year"
                height={150}
                unit=" Qs"
                data={charts.years.map((y) => ({
                  label: y.year ? String(y.year) : 'No year',
                  tooltip: `${y.year || 'No year'} · ${y.papers} paper${y.papers === 1 ? '' : 's'}`,
                  value: y.count,
                }))}
              />
            )}
          </Panel>

          <Panel title="Language coverage" subtitle="Which languages each question is written in" icon={Languages}>
            {loading ? <SkeletonList rows={2} height={30} /> : !questions || !lang ? (
              <div className="chart-empty">Appears after your first import.</div>
            ) : (
              <SegmentBar segments={[
                { label: 'English + Hindi', value: lang.bilingual, color: '#4F46E5' },
                { label: 'English only', value: lang.english_only, color: '#0D9488' },
                { label: 'Hindi only', value: lang.hindi_only, color: '#D97706' },
              ]} />
            )}
          </Panel>
        </div>
      </div>

      <div className="chart-grid">
        <Panel title="Test activity" subtitle="Attempts submitted per day, last 14 days" icon={Activity}>
          {loading ? <SkeletonList rows={3} height={46} /> : recentActivity === 0 ? (
            <div className="chart-empty">No attempts in the last 14 days. Publish a test to see activity here.</div>
          ) : (
            <ColumnChart
              ariaLabel="Test attempts per day"
              labelEvery={2}
              data={activity.map((d) => ({ key: d.day, label: dayLabel(d.day), tooltip: dayLabel(d.day, true), value: d.count }))}
            />
          )}
        </Panel>

        <Panel title="Score distribution" subtitle="How many attempts fall in each score range" icon={Trophy}>
          {loading ? <SkeletonList rows={3} height={46} /> : !attempts?.total ? (
            <div className="chart-empty">Scores appear after students submit tests.</div>
          ) : (
            <ColumnChart
              ariaLabel="Attempts by score range"
              data={charts.scoreBands.map((b) => ({ label: b.label, tooltip: `Score ${b.label}`, value: b.count }))}
            />
          )}
        </Panel>
      </div>

      <div className="dash-grid">
        <div className="stack">
          <Panel title="Recent practice tests" icon={ClipboardList} actions={<ViewAll to="/admin/tests" />} flush>
            {loading ? (
              <div className="card-body"><SkeletonList rows={4} /></div>
            ) : tests.length === 0 ? (
              <EmptyState compact icon={ClipboardList} title="No tests yet" message="Pick an imported exam paper and turn it into a mock test." />
            ) : (
              <div className="list">
                {tests.slice(0, 5).map((t) => (
                  <button key={t.id} type="button" className="list-row list-row-btn is-clickable" onClick={() => navigate('/admin/tests')}>
                    <div className="list-icon"><ClipboardList size={15} /></div>
                    <div className="list-main">
                      <div className="list-title truncate">{t.title}</div>
                      <div className="list-sub">{t.question_count || 0} questions · {t.duration_mins} min · {timeAgo(t.created_at)}</div>
                    </div>
                    <span className={`badge badge-dot ${t.is_published ? 'badge-success' : 'badge-muted'}`}>
                      {t.is_published ? 'Published' : 'Draft'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </Panel>

          <Panel title="Recent imports" icon={History} actions={<ViewAll to="/admin/history" label="Full history" />} flush>
            {loading ? (
              <div className="card-body"><SkeletonList rows={3} /></div>
            ) : imports.length === 0 ? (
              <EmptyState compact icon={FileSpreadsheet} title="No imports yet" message="Your Excel uploads will be listed here." />
            ) : (
              <div className="list">
                {imports.slice(0, 4).map((h) => {
                  const st = IMPORT_STATUS[h.status] || IMPORT_STATUS.processing;
                  return (
                    <div key={h.id} className="list-row">
                      <div className="list-icon" style={{ background: 'var(--clr-success-soft)', color: 'var(--clr-success)' }}>
                        <FileSpreadsheet size={15} />
                      </div>
                      <div className="list-main">
                        <div className="list-title truncate">{h.file_name}</div>
                        <div className="list-sub truncate">{h.imported_rows}/{h.total_rows} rows · {timeAgo(h.created_at)}</div>
                      </div>
                      <span className={`badge ${st.cls}`}>{st.label}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>
        </div>

        <div className="stack">
          <Panel title="People and content" icon={Users}>
            <div className="mini-stats">
              {people.map((p) => {
                const PersonIcon = p.icon;
                return (
                  <div key={p.label} className="mini-stat">
                    <span className="list-icon" style={{ background: `color-mix(in srgb, ${p.accent} 12%, #fff)`, color: p.accent }}>
                      <PersonIcon size={15} />
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <strong>{loading ? '…' : p.value.toLocaleString('en-IN')}</strong>
                      <span className="mini-label">{p.label}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </Panel>

          <Panel title="Latest results" icon={Trophy} flush>
            {loading ? (
              <div className="card-body"><SkeletonList rows={3} height={36} /></div>
            ) : !charts?.recentAttempts.length ? (
              <EmptyState compact icon={Trophy} title="No results yet" message="Submitted tests will show here." />
            ) : (
              <div className="list">
                {charts.recentAttempts.map((a) => (
                  <div key={a.id} className="list-row">
                    <div className="avatar" style={{ background: '#4F46E5' }}>{a.full_name?.charAt(0) || '?'}</div>
                    <div className="list-main">
                      <div className="list-title truncate">{a.full_name}</div>
                      <div className="list-sub truncate">{a.title} · {timeAgo(a.submitted_at)}</div>
                    </div>
                    <span className={`badge ${a.percentage >= 50 ? 'badge-success' : 'badge-warning'}`}>
                      {Math.round(a.percentage || 0)}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
