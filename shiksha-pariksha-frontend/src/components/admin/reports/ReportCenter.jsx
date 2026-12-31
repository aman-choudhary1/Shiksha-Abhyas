import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Activity, ClipboardList, FileSpreadsheet, FileText, FolderOpen, HelpCircle, LoaderCircle, Lock, RotateCcw, Sheet, Star, Users,
} from 'lucide-react';
import api from '../../../services/api';
import { PageHeader, SearchInput, SkeletonList } from '../../ui/Layout';
import { useToast } from '../../ui/Feedback';
import { fmt } from '../analytics/AnalyticsCharts';
import { buildProjectHtml, buildTableHtml, openPrintable, showCell } from '../../../utils/projectReport';
import '../analytics/analytics.css';
import './reports.css';

const PERIODS = [['all', 'All time'], ['365', '1 year'], ['90', '90 days'], ['30', '30 days'], ['7', '7 days'], ['1', 'Today'], ['custom', 'Choose dates']];
// filter -> [name on the page, "no choice" text, name in the API]
const FILTERS = {
  role: ['Role', 'Everyone', 'role'], district: ['District', 'All districts', 'district'], staff_group: ['Staff group', 'All staff groups', 'staff_group'],
  group: ['What they did', 'Everyone', 'group'], subject: ['Subject', 'All subjects', 'subject_id'], test: ['Test', 'All tests', 'test_id'], paper: ['Paper', 'All papers', 'exam_id'],
};
const ICONS = { people: Users, tests: ClipboardList, activity: Activity, questions: HelpCircle, content: FolderOpen };
const PROJECT = {
  id: 'project', title: 'Full project report', filters: ['period', 'role', 'district'],
  about: 'Everything about the portal in one file: accounts, who takes tests, who practises, questions answered, subjects, tests, districts and schools.',
};
const PDF_ROWS = 2000;
const NUM = new Set(['int', 'dec', 'pct']);
const SLOW = { timeout: 180000 };
const istDay = (back = 0) => new Date(Date.now() + 5.5 * 3600000 - back * 86400000).toISOString().slice(0, 10);

/* A failed file download arrives as a blob: read the server's message out of it */
async function messageOf(err, fallback) {
  const d = err.response?.data;
  try { return (d instanceof Blob ? JSON.parse(await d.text()).message : d?.message) || err.message || fallback; } catch { return fallback; }
}

/** Every report of the project: choose one, set the filters, look at it, download it */
export default function ReportCenter() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [catalog, setCatalog] = useState(null);
  const [failed, setFailed] = useState('');
  const [search, setSearch] = useState('');
  const [preview, setPreview] = useState(null); // { key, data } or { key, error }
  const [busy, setBusy] = useState('');
  const [tick, setTick] = useState(0);

  const set = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  useEffect(() => {
    api.get('/reports/center').then((r) => { setCatalog(r.data.data); setFailed(''); })
      .catch((err) => setFailed(err.response?.data?.message || 'Could not load the reports. Check that the server is running and try again.'));
  }, [tick]);

  const rep = useMemo(() => catalog?.reports.find((r) => r.id === params.get('report')) || PROJECT, [catalog, params]);
  const isProject = rep.id === 'project';
  const period = PERIODS.some(([id]) => id === params.get('period')) ? params.get('period') : 'all';
  const to = params.get('to') || istDay();
  const from = params.get('from') || istDay(29);

  // Only the filters this report uses are sent
  const query = useMemo(() => {
    const out = {};
    if (rep.filters.includes('period')) {
      if (period === 'all') out.all = 1;
      else if (period === 'custom') Object.assign(out, { from, to });
      else Object.assign(out, { from: istDay(Number(period) - 1), to: istDay() });
    }
    rep.filters.forEach((k) => { if (FILTERS[k] && params.get(k)) out[FILTERS[k][2]] = params.get(k); });
    return out;
  }, [rep, period, from, to, params]);
  const key = JSON.stringify([rep.id, query]);

  useEffect(() => {
    if (!catalog) return undefined;
    let live = true;
    // A short wait, so changing two filters in a row asks once
    const timer = setTimeout(() => {
      api.get(isProject ? '/reports/insights' : `/reports/center/${rep.id}`, { params: isProject ? query : { ...query, limit: 8 }, timeout: 90000 })
        .then((r) => { if (live) setPreview({ key, data: r.data.data }); })
        .catch(async (err) => { const error = await messageOf(err, 'Could not load this report.'); if (live) setPreview({ key, error }); });
    }, 250);
    return () => { live = false; clearTimeout(timer); };
  }, [key, catalog, tick]); // eslint-disable-line react-hooks/exhaustive-deps

  const ready = preview?.key === key ? preview : null;
  const table = !isProject && ready?.data;
  const empty = table && table.total === 0;

  const saveFile = async (format) => {
    setBusy(format);
    try {
      const url = isProject ? '/reports/center/workbook' : `/reports/center/${rep.id}/download`;
      const res = await api.get(url, { params: { ...query, format }, responseType: 'blob', ...SLOW });
      const href = URL.createObjectURL(res.data);
      Object.assign(document.createElement('a'), { href, download: `Shiksha-Abhyas_${rep.title.replace(/[^A-Za-z0-9]+/g, '-')}_${istDay()}.${format}` }).click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
      toast.success(`${rep.title} downloaded`);
    } catch (err) {
      toast.error(await messageOf(err, 'Could not download the file. Try again, or choose a shorter period.'));
    } finally { setBusy(''); }
  };

  const openPdf = async () => {
    setBusy('pdf');
    const get = (id, limit) => api.get(`/reports/center/${id}`, { params: { ...query, limit }, ...SLOW }).then((r) => r.data.data);
    try {
      await openPrintable(async () => {
        if (!isProject) return buildTableHtml(await get(rep.id, PDF_ROWS));
        const [ins, tests, districts] = await Promise.all([api.get('/reports/insights', { params: query, ...SLOW }).then((r) => r.data.data), get('tests', 40), get('districts', 60)]);
        return buildProjectHtml(ins, { filters: tests.filters, tests, districts });
      });
    } catch (err) {
      toast.error(await messageOf(err, 'Could not make the PDF.'));
    } finally { setBusy(''); }
  };

  const chosen = Object.keys(FILTERS).filter((k) => rep.filters.includes(k) && params.get(k));
  const words = search.trim().toLowerCase();
  const matches = (r) => !words || `${r.title} ${r.about} ${(r.columns || []).join(' ')}`.toLowerCase().includes(words);
  const options = (k) => {
    const list = catalog.options[k] || [];
    return k === 'test' && rep.filters.includes('subject') && params.get('subject') ? list.filter((t) => String(t.subject_id) === params.get('subject')) : list;
  };

  if (failed) return <div className="form-error" role="alert">{failed} <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTick((v) => v + 1)}>Try again</button></div>;

  return (
    <div className="fade-up an rc">
      <PageHeader title="Download reports" subtitle="Choose a report, set the filters, check the preview, then download it." />
      {!catalog ? <SkeletonList rows={6} height={64} /> : (
        <div className="rc-layout">
          <aside className="rc-list card" aria-label="Reports">
            <SearchInput value={search} onChange={setSearch} placeholder="Search reports" width={400} />
            <div className="rc-scroll">
              {matches(PROJECT) && (
                <button type="button" className={`rc-item is-project ${isProject ? 'is-on' : ''}`} aria-pressed={isProject} onClick={() => set({ report: '' })}>
                  <Star size={16} /> <span>{PROJECT.title}<small>PDF and Excel, all in one</small></span>
                </button>
              )}
              {catalog.sections.map((s) => {
                const items = catalog.reports.filter((r) => r.section === s.id && matches(r));
                const Icon = ICONS[s.id];
                return items.length > 0 && (
                  <section key={s.id}>
                    <h2><Icon size={14} /> {s.title}</h2>
                    {items.map((r) => (
                      <button key={r.id} type="button" className={`rc-item ${r.id === rep.id ? 'is-on' : ''}`} aria-pressed={r.id === rep.id} onClick={() => set({ report: r.id })}>{r.title}</button>
                    ))}
                  </section>
                );
              })}
              {words && ![PROJECT, ...catalog.reports].some(matches) && <p className="rc-none">No report matches “{search}”.</p>}
            </div>
          </aside>

          <select className="input-field rc-pick" value={rep.id} onChange={(e) => set({ report: e.target.value === 'project' ? '' : e.target.value })} aria-label="Report">
            <option value="project">{PROJECT.title}</option>
            {catalog.sections.map((s) => (
              <optgroup key={s.id} label={s.title}>{catalog.reports.filter((r) => r.section === s.id).map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</optgroup>
            ))}
          </select>

          <main className="rc-main card">
            <header className="rc-head">
              <div>
                <h2>{rep.title}</h2>
                <p>{rep.about}</p>
                {rep.personal && <p className="rc-private"><Lock size={13} /> Has names and personal details. Share it only with people who need it.</p>}
              </div>
            </header>

            <div className="rc-filters">
              {rep.filters.includes('period') && (
                <div className="rc-period">
                  <div className="an-periods" role="group" aria-label="Period">
                    {PERIODS.map(([id, label]) => (
                      <button key={id} type="button" className={period === id ? 'is-on' : ''} aria-pressed={period === id} onClick={() => set({ period: id === 'all' ? '' : id })}>{label}</button>
                    ))}
                  </div>
                  {period === 'custom' && (
                    <div className="an-dates">
                      <label><span>From</span><input type="date" className="input-field" value={from} max={to} onChange={(e) => e.target.value && set({ from: e.target.value })} /></label>
                      <label><span>To</span><input type="date" className="input-field" value={to} min={from} max={istDay()} onChange={(e) => e.target.value && set({ to: e.target.value })} /></label>
                    </div>
                  )}
                </div>
              )}
              {rep.filters.some((k) => FILTERS[k]) && (
                <div className="rc-selects">
                  {Object.keys(FILTERS).filter((k) => rep.filters.includes(k)).map((k) => (
                    <label key={k}>
                      <span>{FILTERS[k][0]}</span>
                      <select className="input-field" value={params.get(k) || ''} onChange={(e) => set({ [k]: e.target.value, ...(k === 'subject' && { test: '' }) })}>
                        <option value="">{FILTERS[k][1]}</option>
                        {options(k).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                      </select>
                    </label>
                  ))}
                  {chosen.length > 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => set(Object.fromEntries(chosen.map((k) => [k, ''])))}><RotateCcw size={13} /> Clear filters</button>}
                </div>
              )}
            </div>

            <div className="rc-actions">
              <p aria-live="polite">
                {!ready ? <><LoaderCircle size={15} className="spin-icon" /> Counting…</>
                  : ready.error ? 'No preview'
                    : isProject ? <><b>{fmt(ready.data.people.registered)}</b> accounts in this report</>
                      : <><b>{fmt(table.total)}</b> {table.total === 1 ? 'row' : 'rows'}</>}
              </p>
              <div>
                <button type="button" className="btn btn-primary" disabled={!!busy || empty} onClick={() => saveFile('xlsx')}>
                  {busy === 'xlsx' ? <LoaderCircle size={16} className="spin-icon" /> : <FileSpreadsheet size={16} />} {busy === 'xlsx' ? 'Preparing…' : 'Download Excel'}
                </button>
                <button type="button" className="btn btn-secondary" disabled={!!busy || empty} onClick={openPdf}>
                  {busy === 'pdf' ? <LoaderCircle size={16} className="spin-icon" /> : <FileText size={16} />} {busy === 'pdf' ? 'Preparing…' : 'PDF'}
                </button>
                {!isProject && (
                  <button type="button" className="btn btn-secondary" disabled={!!busy || empty} onClick={() => saveFile('csv')}>
                    {busy === 'csv' ? <LoaderCircle size={16} className="spin-icon" /> : <Sheet size={16} />} {busy === 'csv' ? 'Preparing…' : 'CSV'}
                  </button>
                )}
              </div>
            </div>

            <div className="rc-preview">
              {!ready ? <SkeletonList rows={6} height={34} />
                : ready.error ? <div className="form-error" role="alert">{ready.error} <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTick((v) => v + 1)}>Try again</button></div>
                  : isProject ? <ProjectContents d={ready.data} reports={catalog.reports.filter((r) => r.summary)} />
                    : empty ? <div className="chart-empty">Nothing matches these filters. Try a longer period or clear a filter.</div>
                      : <PreviewTable data={table} />}
            </div>
          </main>
        </div>
      )}
    </div>
  );
}

function PreviewTable({ data }) {
  return (
    <>
      <div className="an-table-wrap rc-table" tabIndex={0} role="region" aria-label="Preview">
        <table className="an-table">
          <thead><tr>{data.columns.map((c) => <th key={c.key} className={NUM.has(c.type) ? 'is-num' : ''}><span className="an-th">{c.label}</span></th>)}</tr></thead>
          <tbody>
            {data.rows.map((r, i) => (
              <tr key={i}>{data.columns.map((c, j) => <td key={c.key} className={NUM.has(c.type) ? 'is-num' : ''}><span className="rc-cell" title={c.type === 'long' ? r[j] : undefined}>{showCell(r[j], c.type)}</span></td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="an-note">
        {data.total > data.rows.length ? `First ${data.rows.length} rows. ` : ''}Excel and CSV have every row{data.total > PDF_ROWS ? `, the PDF has the first ${fmt(PDF_ROWS)}` : ''}.
      </p>
    </>
  );
}

function ProjectContents({ d, reports }) {
  const { people: p, questions: q, tests: t } = d;
  return (
    <div className="rc-project">
      <dl>
        {[['Accounts', p.registered], ['Started a test or practice', p.learners], ['Submitted a test', p.testers], ['Practised', p.practisers], ['Tests submitted', t.submitted], ['Questions answered', q.total]].map(([k, v]) => (
          <div key={k}><dt>{k}</dt><dd>{fmt(v)}</dd></div>
        ))}
      </dl>
      <div className="rc-inside">
        <div>
          <h3><FileText size={16} /> PDF</h3>
          <p>A few pages to read or print: key points, how accounts split, people learning over time, questions, unfinished tests, subjects, tests and districts.</p>
        </div>
        <div>
          <h3><FileSpreadsheet size={16} /> Excel</h3>
          <p>One workbook with a sheet for each: Summary, {reports.map((r) => r.title).join(', ')}.</p>
        </div>
      </div>
    </div>
  );
}
