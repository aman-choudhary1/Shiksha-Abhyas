/* ─────────────────────────────────────────────────────────────
   Printable pages for the download centre: the project report (key
   numbers of the whole portal) and any single report as a table.
   The browser's "Save as PDF" makes the PDF, so Hindi stays intact
   (same approach as resultReport.js).
   ───────────────────────────────────────────────────────────── */
import { GROUPS, PROGRESS, keyPoints } from '../components/admin/insights/insightText';

const esc = (v) => String(v ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const fmt = (n) => (n === null || n === undefined ? '—' : Number(n).toLocaleString('en-IN'));
const pct = (n) => (n === null || n === undefined ? '—' : `${n}%`);
const share = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);
const now = () => new Date().toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

const CSS = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: "Segoe UI", "Noto Sans", "Noto Sans Devanagari", "Nirmala UI", Mangal, Arial, sans-serif; color: #1E293B; font-size: 12px; line-height: 1.5; background: #E9EAF4; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .toolbar { position: sticky; top: 0; z-index: 2; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 10px 16px; padding: 12px; background: #312E81; color: #fff; font-size: 13px; }
  .toolbar button { border: 0; border-radius: 10px; padding: 10px 18px; background: #fff; color: #312E81; font-weight: 700; font-size: 14px; cursor: pointer; }
  .page { margin: 0 auto; background: #fff; padding: 30px 34px; }
  .top { display: flex; justify-content: space-between; align-items: flex-end; gap: 20px; padding-bottom: 14px; border-bottom: 4px solid #4F46E5; }
  .top p { color: #475569; font-size: 12px; } .top h1 { font-size: 26px; line-height: 1.15; color: #1E1B4B; letter-spacing: -.02em; }
  .top div:last-child { text-align: right; color: #64748B; font-size: 11px; }
  .chosen { display: flex; flex-wrap: wrap; gap: 4px 22px; margin: 12px 0 0; color: #475569; } .chosen b { color: #1E293B; }
  h2 { font-size: 15px; color: #1E1B4B; margin: 24px 0 10px; break-after: avoid; }
  table { width: 100%; border-collapse: collapse; font-size: 11px; }
  th { text-align: left; background: #4F46E5; color: #fff; padding: 6px 8px; font-weight: 600; }
  td { padding: 5px 8px; border-bottom: 1px solid #E2E8F0; vertical-align: top; overflow-wrap: anywhere; }
  tr { break-inside: avoid; } thead { display: table-header-group; }
  tbody tr:nth-child(even) td { background: #F8F8FE; }
  .n { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .note { margin-top: 10px; color: #64748B; font-size: 11px; }
  .foot { margin-top: 26px; padding-top: 10px; border-top: 1px solid #E2E8F0; text-align: center; color: #94A3B8; font-size: 10.5px; }
  @media print { body { background: #fff; } .toolbar { display: none; } .page { max-width: none !important; padding: 0; } }`;

function shell({ title, wide, css = '', body }) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>@page { size: A4 ${wide ? 'landscape' : 'portrait'}; margin: 12mm; }${CSS}
  .page { max-width: ${wide ? 1180 : 840}px; }${css}</style></head>
<body>
  <div class="toolbar">
    <span>In the print window choose <b>“Save as PDF”</b> to download · प्रिंट विंडो में “Save as PDF” चुनें</span>
    <button type="button" onclick="window.print()">Download PDF / Print</button>
  </div>
  <main class="page">${body}<p class="foot">Shiksha Abhyas · For official use. Made by the system from live data on ${esc(now())}.</p></main>
  <script>window.addEventListener('load', function () { setTimeout(function () { window.print(); }, 600); });</script>
</body></html>`;
}

const top = (title, filters) => `
  <header class="top"><div><p>शिक्षा अभ्यास · Shiksha Abhyas</p><h1>${esc(title)}</h1></div>
    <div>समग्र शिक्षा एवं SCERT, छत्तीसगढ़<br>${esc(now())}</div></header>
  <div class="chosen">${filters.map((f) => `<span>${esc(f.label)}: <b>${esc(f.value)}</b></span>`).join('')}</div>`;

const NUM = new Set(['int', 'dec', 'pct']);
function cell(v, type) {
  if (v === null || v === undefined) return '';
  if (type === 'datetime') return esc(new Date(v).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }));
  if (type === 'pct') return `${esc(v)}%`;
  return NUM.has(type) ? fmt(v) : esc(v);
}
export const showCell = (v, type) => {
  if (type === 'datetime' && v) return new Date(v).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
  if (v === null || v === undefined || v === '') return '—';
  return type === 'pct' ? `${v}%` : NUM.has(type) ? fmt(v) : String(v);
};

/** Any report of the download centre as a table */
export function buildTableHtml({ title, columns, rows, total, filters }) {
  // Columns that are empty all the way down only take room on paper
  const keep = columns.map((c, i) => i).filter((i) => rows.some((r) => r[i] !== null));
  const body = `${top(title, filters)}
    <h2>${fmt(total)} ${total === 1 ? 'row' : 'rows'}</h2>
    <table><thead><tr>${keep.map((i) => `<th class="${NUM.has(columns[i].type) ? 'n' : ''}">${esc(columns[i].label)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${keep.map((i) => `<td class="${NUM.has(columns[i].type) ? 'n' : ''}">${cell(r[i], columns[i].type)}</td>`).join('')}</tr>`).join('')}</tbody></table>
    ${total > rows.length ? `<p class="note">The PDF shows the first ${fmt(rows.length)} of ${fmt(total)} rows. Download the Excel file for all of them.</p>` : ''}`;
  return shell({ title: `Shiksha Abhyas - ${title}`, wide: keep.length > 6, body, css: keep.length > 14 ? ' table { font-size: 8.5px; } td, th { padding: 3px 4px; }' : keep.length > 10 ? ' table { font-size: 9.5px; }' : '' });
}

const PROJECT_CSS = `
  .lead { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0; margin-top: 20px; border: 1px solid #DCDDF0; border-radius: 12px; overflow: hidden; }
  .lead div { padding: 14px 16px; border-right: 1px solid #DCDDF0; } .lead div:last-child { border: 0; }
  .lead b { display: block; font-size: 25px; line-height: 1.15; letter-spacing: -.02em; color: #1E1B4B; } .lead span { font-weight: 600; } .lead small { display: block; color: #64748B; }
  .bar { display: flex; gap: 2px; height: 30px; border-radius: 8px; overflow: hidden; } .bar i { min-width: 2px; }
  .key { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 7px; }
  .points { list-style: none; display: grid; grid-template-columns: 1fr 1fr; gap: 10px 26px; } .points li { break-inside: avoid; padding-left: 12px; border-left: 3px solid #0D9488; }
  .points li.warn { border-color: #D97706; } .points b { display: block; color: #1E1B4B; } .points span { color: #475569; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 0 26px; } section { break-inside: avoid; } section.flow { break-inside: auto; }
  svg { display: block; width: 100%; } svg text { font-size: 10px; fill: #64748B; }
  .legend { display: flex; gap: 18px; margin-top: 4px; color: #475569; }`;

function lines(series, bucket) {
  const W = 760; const H = 190; const L = 44; const B = 24;
  const max = Math.max(1, ...series.map((d) => Math.max(d.testers, d.practisers)));
  const x = (i) => L + (series.length < 2 ? 0 : (i / (series.length - 1)) * (W - L - 8));
  const y = (v) => 8 + (1 - v / max) * (H - B - 8);
  const path = (k) => series.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d[k]).toFixed(1)}`).join('');
  const every = Math.max(1, Math.ceil(series.length / 8));
  const name = (t) => new Date(`${t}:00Z`).toLocaleDateString('en-IN', { timeZone: 'UTC', ...(bucket === 'month' ? { month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' }) });
  return `<svg viewBox="0 0 ${W} ${H}">
    ${[0, 0.5, 1].map((f) => `<line x1="${L}" x2="${W}" y1="${y(max * f)}" y2="${y(max * f)}" stroke="#E2E8F0"/><text x="${L - 6}" y="${y(max * f) + 3}" text-anchor="end">${fmt(Math.round(max * f))}</text>`).join('')}
    ${series.map((d, i) => (i % every === 0 ? `<text x="${x(i)}" y="${H - 6}" text-anchor="${i ? 'middle' : 'start'}">${esc(name(d.t))}</text>` : '')).join('')}
    <path d="${path('practisers')}" fill="none" stroke="#DB2777" stroke-width="2"/><path d="${path('testers')}" fill="none" stroke="#0D9488" stroke-width="2"/></svg>
    <div class="legend"><span><i class="key" style="background:#0D9488"></i>People who submitted a test</span><span><i class="key" style="background:#DB2777"></i>People who practised</span></div>`;
}

/** The whole project on a few pages. d: insights; tables: test-by-test and district reports of the download centre */
export function buildProjectHtml(d, { filters, tests, districts }) {
  const { people: p, questions: q, tests: t, habits } = d;
  const row = (cells) => `<tr>${cells.map((c, i) => `<td class="${i ? 'n' : ''}">${c}</td>`).join('')}</tr>`;
  const table = (head, rows) => `<table><thead><tr>${head.map((h, i) => `<th class="${i ? 'n' : ''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(row).join('')}</tbody></table>`;
  const pick = (rep, keys) => rep.rows.map((r) => keys.map((k) => { const i = rep.columns.findIndex((c) => c.key === k); return cell(r[i], rep.columns[i].type) || '—'; }));
  const more = (rep, what) => (rep.total > rep.rows.length ? `<p class="note">First ${rep.rows.length} of ${fmt(rep.total)} ${what}. The Excel file has all of them.</p>` : '');
  const body = `${top('Project report', filters)}
    <div class="lead">
      <div><span>Accounts</span><b>${fmt(p.registered)}</b><small>${fmt(p.signedIn)} signed in at least once</small></div>
      <div><span>Started a test or practice</span><b>${fmt(p.learners)}</b><small>${pct(p.learnerShare)} of accounts</small></div>
      <div><span>Tests submitted</span><b>${fmt(t.submitted)}</b><small>by ${fmt(p.testers)} people</small></div>
      <div><span>Questions answered</span><b>${fmt(q.total)}</b><small>practice ${fmt(q.practice)}</small></div>
    </div>
    <section><h2>What the numbers say</h2><ul class="points">${keyPoints(d).map((x) => `<li class="${x.tone || ''}"><b>${esc(x.title)}</b><span>${esc(x.text)}</span></li>`).join('')}</ul></section>
    <section><h2>Where every account stands</h2>
      <div class="bar">${d.groups.filter((g) => g.people).map((g) => `<i style="flex-grow:${g.people};background:${GROUPS[g.key].color}"></i>`).join('')}</div>
      <div style="height:8px"></div>
      ${table(['Group', 'People', 'Share of accounts', 'Average test score'], d.groups.map((g) => [`<i class="key" style="background:${GROUPS[g.key].color}"></i>${esc(GROUPS[g.key].label)}`, fmt(g.people), pct(g.share), pct(g.avgScore)]))}
    </section>
    <section><h2>People learning over time</h2>${lines(d.series, d.filters.bucket)}</section>
    <div class="two">
      <section><h2>Questions answered</h2>${table(['Where', 'Questions', 'Correct'], [['Submitted tests', fmt(q.test), pct(q.testAccuracy)], ['Unfinished tests', fmt(q.unfinished), '—'], ['Practice', fmt(q.practice), pct(q.practiceAccuracy)], ['<b>In all</b>', `<b>${fmt(q.total)}</b>`, '']])}</section>
      <section><h2>Tests left unfinished</h2>${table(['How far people got', 'Tests', 'Share'], PROGRESS.map((x) => [esc(x.label), fmt(t.progress[x.key]), pct(share(t.progress[x.key], t.unfinished))]))}</section>
      <section><h2>Days active</h2>${table(['Days with a test or practice', 'People'], habits.days.map((x) => [esc(x.label), fmt(x.value)]))}</section>
      <section><h2>Tests per person</h2>${table(['Tests submitted', 'People'], habits.tests.map((x) => [esc(x.label), fmt(x.value)]))}</section>
    </div>
    <section class="flow"><h2>Subject by subject</h2>${table(['Subject', 'Answered in tests', 'Correct', 'Answered in practice', 'Correct'], d.subjects.map((s) => [esc(s.subject), fmt(s.test_q), pct(s.testAccuracy), fmt(s.practice_q), pct(s.practiceAccuracy)]))}</section>
    <section class="flow"><h2>Test by test</h2>${table(['Test', 'Started', 'Submitted', 'People', 'Average', 'Best'], pick(tests, ['test', 'started', 'submitted', 'takers', 'avg_score', 'best']))}${more(tests, 'tests')}</section>
    <section class="flow"><h2>District by district</h2>${table(['District code', 'Accounts', 'Test or practice', 'Share', 'Tests submitted', 'Average'], pick(districts, ['district', 'accounts', 'learners', 'learner_share', 'submitted', 'avg_score']))}${more(districts, 'districts')}</section>`;
  return shell({ title: 'Shiksha Abhyas - Project report', css: PROJECT_CSS, body });
}

/** Opens a printable page in a new tab. Call it straight from a click, so the browser allows the tab. */
export async function openPrintable(makeHtml) {
  const win = window.open('', '_blank');
  if (!win) throw new Error('Please allow pop-ups for this site to open the PDF.');
  win.document.write('<p style="font-family:sans-serif;padding:24px">Preparing the report… This can take a few seconds.</p>');
  try {
    const html = await makeHtml();
    win.document.open();
    win.document.write(html);
    win.document.close();
  } catch (err) {
    win.close();
    throw err;
  }
}
