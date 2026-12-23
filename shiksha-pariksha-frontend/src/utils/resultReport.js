import { summarize, gradeOf, formatDuration } from '../components/common/exam/resultStats';
import { statusOf } from '../components/common/exam/reviewStatus';
import { scoreTotal, skipNote } from './fairScore';

/* ─────────────────────────────────────────────────────────────
   Result card as a printable page. The browser's "Save as PDF"
   turns it into a PDF on desktop and phone, with Hindi text intact.
   ───────────────────────────────────────────────────────────── */

const esc = (v) => String(v ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const date = (v, time = true) => {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('en-IN', time
    ? { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }
    : { day: 'numeric', month: 'short', year: 'numeric' });
};

function bilingual(en, hi, lang) {
  const showEn = en && (lang !== 'hi' || !hi);
  const showHi = hi && (lang !== 'en' || !en);
  return [
    showEn ? `<span class="en">${esc(en)}</span>` : '',
    showHi ? `<span class="hi">${esc(hi)}</span>` : '',
  ].join('');
}

const STATUS_TEXT = { correct: 'Correct', wrong: 'Wrong', skipped: 'Skipped' };

export function buildResultHtml({ attempt, comparison, review }, { name, lang = 'both', detail = 'mistakes' } = {}) {
  const sum = summarize(review);
  const pct = Math.round(Number(attempt.percentage) || 0);
  const grade = gradeOf(pct);
  const c = comparison || {};
  const prev = c.previous_percentage;
  const change = prev === null || prev === undefined ? null : Math.round(pct - prev);

  const boxes = [
    ['Marks', `${attempt.score ?? 0} / ${scoreTotal(attempt)}`],
    ['Correct', sum.correct],
    ['Wrong', sum.wrong],
    ['Skipped', sum.skipped],
    ['Accuracy', `${sum.accuracy}%`],
    ['Time taken', formatDuration(attempt.time_taken_sec)],
  ];
  if (c.takers > 1) boxes.push(['Rank', `${c.rank} of ${c.takers}`]);
  if (c.percentile !== null && c.percentile !== undefined) boxes.push(['Better than', `${c.percentile}%`]);
  if (c.average !== null && c.average !== undefined && c.takers > 1) boxes.push(['Average score', `${Math.round(c.average)}%`]);
  if (change !== null) boxes.push(['Vs last attempt', `${change > 0 ? '+' : ''}${change}%`]);

  const subjectRows = sum.subjects.map((s) => `
    <tr><td>${esc(s.name)}</td><td>${s.total}</td><td class="g">${s.correct}</td><td class="r">${s.wrong}</td><td>${s.skipped}</td>
    <td><div class="bar"><i style="width:${s.pct}%"></i></div><b>${s.pct}%</b></td></tr>`).join('');

  const topicList = (list) => list.slice(0, 8).map((t) => `<li><span>${esc(t.name)}<small>${esc(t.subject)}</small></span><b>${t.correct}/${t.total}</b></li>`).join('');

  const sheet = review.map((r, i) => {
    const st = statusOf(r);
    return `<tr class="${st}"><td>${i + 1}</td><td>${esc(r.selected_key || '—')}</td><td>${esc(r.correct_key || '—')}</td><td>${STATUS_TEXT[st]}</td></tr>`;
  });
  // Answer sheet in up to three side-by-side columns
  const perCol = Math.ceil(sheet.length / 3) || 1;
  const sheetCols = [0, 1, 2].map((k) => sheet.slice(k * perCol, (k + 1) * perCol)).filter((col) => col.length);

  const solutions = review
    .map((r, i) => ({ ...r, n: i + 1, st: statusOf(r) }))
    .filter((r) => detail === 'all' || (detail === 'mistakes' && r.st !== 'correct'));

  const solutionHtml = solutions.map((r) => `
    <article class="q ${r.st}">
      <div class="q-head"><b>Q${r.n}</b><span class="tag ${r.st}">${STATUS_TEXT[r.st]}</span>
        ${r.subject_name || r.topic ? `<small>${esc([r.subject_name, r.topic].filter(Boolean).join(' · '))}</small>` : ''}</div>
      <div class="q-text">${bilingual(r.question_text_en, r.question_text_hi, lang)}</div>
      <ol class="opts">${(r.options || []).map((o) => `
        <li class="${o.key === r.correct_key ? 'ok' : o.key === r.selected_key ? 'no' : ''}">
          <b>${esc(o.key)}</b><div>${bilingual(o.text_en, o.text_hi, lang)}</div>
          ${o.key === r.correct_key ? '<em>✓ Correct</em>' : o.key === r.selected_key ? '<em>✗ Your answer</em>' : ''}
        </li>`).join('')}</ol>
      ${r.explanation_en || r.explanation_hi ? `<div class="expl"><b>Explanation</b>${bilingual(r.explanation_en, r.explanation_hi, lang)}</div>` : ''}
    </article>`).join('');

  const title = `Result - ${attempt.title || 'Test'}`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
  @page { size: A4; margin: 12mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: "Segoe UI", "Noto Sans", "Noto Sans Devanagari", "Nirmala UI", Mangal, Arial, sans-serif; color: #1E293B; font-size: 12.5px; line-height: 1.5; background: #F1F5F9; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .page { max-width: 820px; margin: 0 auto; background: #fff; padding: 26px 28px 30px; }
  .toolbar { position: sticky; top: 0; z-index: 2; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 10px 16px; padding: 12px; background: #312E81; color: #fff; font-size: 13px; }
  .toolbar button { border: 0; border-radius: 10px; padding: 10px 18px; background: #fff; color: #312E81; font-weight: 700; font-size: 14px; cursor: pointer; }
  .brand { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-bottom: 14px; border-bottom: 3px solid #5F63EA; }
  .brand h1 { font-size: 20px; color: #3F3D8F; letter-spacing: .2px; }
  .brand h1 span { display: block; font-size: 11px; font-weight: 600; color: #64748B; letter-spacing: .12em; text-transform: uppercase; }
  .brand .gen { text-align: right; font-size: 11px; color: #64748B; }
  .info { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px 24px; margin: 16px 0; }
  .info div { display: flex; gap: 8px; } .info dt { color: #64748B; min-width: 92px; } .info dd { font-weight: 600; }
  .score { display: flex; align-items: center; gap: 22px; padding: 18px 20px; border-radius: 14px; background: linear-gradient(120deg, #EEF0FF, #F5F0FF); border: 1px solid #D9DEFA; }
  .score.good { background: linear-gradient(120deg, #DCFCE7, #E0F7F4); border-color: #BBF7D0; }
  .score.bad { background: linear-gradient(120deg, #FFE4E6, #FFF1EC); border-color: #FECDD3; }
  .pct { font-size: 42px; font-weight: 800; line-height: 1; color: #3F3D8F; }
  .score.good .pct { color: #047857; } .score.bad .pct { color: #BE123C; }
  .score h2 { font-size: 18px; } .score p { color: #475569; }
  .boxes { display: grid; grid-template-columns: repeat(auto-fit, minmax(118px, 1fr)); gap: 8px; margin: 14px 0 4px; }
  .boxes div { padding: 9px 10px; border: 1px solid #E2E8F0; border-radius: 10px; text-align: center; }
  .boxes b { display: block; font-size: 16px; } .boxes span { font-size: 10.5px; color: #64748B; text-transform: uppercase; letter-spacing: .05em; }
  h3 { font-size: 14px; margin: 22px 0 8px; color: #3F3D8F; display: flex; align-items: center; gap: 8px; }
  h3::after { content: ""; flex: 1; height: 1px; background: #E2E8F0; }
  table { width: 100%; border-collapse: collapse; }
  th, td { padding: 6px 8px; border-bottom: 1px solid #E2E8F0; text-align: left; vertical-align: middle; }
  th { font-size: 10.5px; text-transform: uppercase; letter-spacing: .05em; color: #64748B; background: #F8FAFC; }
  td.g { color: #047857; font-weight: 700; } td.r { color: #BE123C; font-weight: 700; }
  .bar { display: inline-block; width: 90px; height: 7px; border-radius: 9px; background: #E2E8F0; margin-right: 8px; vertical-align: middle; overflow: hidden; }
  .bar i { display: block; height: 100%; background: #5F63EA; }
  .topics { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .topics section { border: 1px solid #E2E8F0; border-radius: 12px; padding: 10px 12px; }
  .topics h4 { font-size: 12px; margin-bottom: 6px; } .topics .weak h4 { color: #BE123C; } .topics .strong h4 { color: #047857; }
  .topics ul { list-style: none; } .topics li { display: flex; justify-content: space-between; gap: 8px; padding: 3px 0; border-bottom: 1px dashed #E2E8F0; }
  .topics li small { display: block; color: #94A3B8; font-size: 10px; } .topics .empty { color: #94A3B8; }
  .sheet { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .sheet td, .sheet th { padding: 3px 6px; font-size: 11px; text-align: center; }
  .sheet tr.correct td:last-child { color: #047857; font-weight: 700; } .sheet tr.wrong td:last-child { color: #BE123C; font-weight: 700; } .sheet tr.skipped td:last-child { color: #94A3B8; }
  .q { break-inside: avoid; border: 1px solid #E2E8F0; border-left: 4px solid #CBD5E1; border-radius: 10px; padding: 10px 12px; margin-bottom: 10px; }
  .q.wrong { border-left-color: #E11D48; } .q.correct { border-left-color: #059669; }
  .q-head { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; } .q-head small { margin-left: auto; color: #94A3B8; }
  .tag { font-size: 10px; font-weight: 700; padding: 1px 8px; border-radius: 99px; background: #F1F5F9; color: #475569; }
  .tag.wrong { background: #FFE4E6; color: #BE123C; } .tag.correct { background: #DCFCE7; color: #047857; }
  .q-text { font-weight: 600; margin-bottom: 6px; }
  .en, .hi { display: block; } .en + .hi { color: #475569; margin-top: 2px; }
  .opts { list-style: none; display: grid; grid-template-columns: 1fr 1fr; gap: 4px 10px; }
  .opts li { display: flex; gap: 6px; align-items: flex-start; padding: 4px 8px; border-radius: 8px; border: 1px solid #F1F5F9; }
  .opts li div { flex: 1; } .opts li em { font-style: normal; font-size: 10px; font-weight: 700; white-space: nowrap; }
  .opts li.ok { background: #ECFDF5; border-color: #A7F3D0; } .opts li.ok em { color: #047857; }
  .opts li.no { background: #FFF1F2; border-color: #FECDD3; } .opts li.no em { color: #BE123C; }
  .expl { margin-top: 6px; padding: 6px 10px; border-radius: 8px; background: #FFFBEB; border: 1px solid #FDE68A; }
  .expl > b { display: block; font-size: 11px; color: #92400E; }
  .foot { margin-top: 22px; padding-top: 10px; border-top: 1px solid #E2E8F0; text-align: center; color: #94A3B8; font-size: 10.5px; }
  @media (max-width: 640px) {
    .page { padding: 16px; } .info, .topics, .opts { grid-template-columns: 1fr; }
    .boxes { grid-template-columns: repeat(2, 1fr); } .sheet { grid-template-columns: 1fr; }
    .score { flex-direction: column; text-align: center; }
  }
  @media print { body { background: #fff; } .toolbar { display: none; } .page { max-width: none; padding: 0; } }
</style></head>
<body>
  <div class="toolbar">
    <span>In the print window choose <b>“Save as PDF”</b> to download · प्रिंट विंडो में “Save as PDF” चुनें</span>
    <button type="button" onclick="window.print()">Download PDF / Print</button>
  </div>
  <main class="page">
    <header class="brand">
      <h1><span>Result card</span>Shiksha Abhyas</h1>
      <div class="gen">Generated<br>${esc(date(new Date()))}</div>
    </header>

    <dl class="info">
      <div><dt>Name</dt><dd>${esc(name || '—')}</dd></div>
      <div><dt>Test</dt><dd>${esc(attempt.title || '—')}</dd></div>
      <div><dt>Subject</dt><dd>${esc(attempt.subject_name || 'Mixed subjects')}</dd></div>
      <div><dt>Submitted</dt><dd>${esc(date(attempt.submitted_at))}</dd></div>
      <div><dt>Attempt</dt><dd>${c.attempt_no ? `#${c.attempt_no}` : '—'}</dd></div>
      <div><dt>Questions</dt><dd>${sum.total}${attempt.duration_mins ? ` · ${attempt.duration_mins} min test` : ''}</dd></div>
    </dl>

    <section class="score ${grade.tone}">
      <div class="pct">${pct}%</div>
      <div><h2>${esc(grade.label)} · ${esc(grade.hi)}</h2>
        <p>You scored ${esc(attempt.score ?? 0)} out of ${esc(scoreTotal(attempt))} marks, answering ${sum.attempted} of ${sum.total} questions.</p>${skipNote(attempt) ? `<p>${esc(skipNote(attempt))}</p>` : ''}</div>
    </section>

    <div class="boxes">${boxes.map(([k, v]) => `<div><b>${esc(v)}</b><span>${esc(k)}</span></div>`).join('')}</div>

    <h3>Subject-wise result</h3>
    <table><thead><tr><th>Subject</th><th>Questions</th><th>Correct</th><th>Wrong</th><th>Skipped</th><th>Score</th></tr></thead>
      <tbody>${subjectRows}</tbody></table>

    ${sum.topics.length ? `<h3>Topics</h3>
    <div class="topics">
      <section class="weak"><h4>Needs more practice</h4>${sum.weak.length ? `<ul>${topicList(sum.weak)}</ul>` : '<p class="empty">No weak topic. Well done!</p>'}</section>
      <section class="strong"><h4>Strong topics</h4>${sum.strong.length ? `<ul>${topicList(sum.strong)}</ul>` : '<p class="empty">Keep practising to build strong topics.</p>'}</section>
    </div>` : ''}

    <h3>Answer sheet</h3>
    <div class="sheet">${sheetCols.map((col) => `<table><thead><tr><th>Q</th><th>Yours</th><th>Correct</th><th>Result</th></tr></thead><tbody>${col.join('')}</tbody></table>`).join('')}</div>

    ${solutions.length ? `<h3>${detail === 'all' ? 'All questions with solutions' : 'Wrong and skipped questions with solutions'}</h3>${solutionHtml}` : ''}

    <p class="foot">Shiksha Abhyas · Practice test result · This is a computer-generated report.</p>
  </main>
  <script>window.addEventListener('load', function () { setTimeout(function () { window.print(); }, 450); });</script>
</body></html>`;
}

/**
 * Opens the printable result in a new tab. Call it straight from a click,
 * so the browser allows the new tab, and pass a promise for the data.
 */
export async function openResultReport(loadData, options) {
  const win = window.open('', '_blank');
  if (!win) throw new Error('Please allow pop-ups for this site to download the result.');
  win.document.write('<p style="font-family:sans-serif;padding:24px">Preparing your result…</p>');
  try {
    const data = await loadData();
    win.document.open();
    win.document.write(buildResultHtml(data, options));
    win.document.close();
  } catch (err) {
    win.close();
    throw err;
  }
}

/* Spreadsheet-friendly CSV (opens in Excel with Hindi intact) */
export function downloadCsv(filename, header, rows) {
  const cell = (v) => {
    const s = String(v ?? '');
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const text = [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
  const blob = new Blob(['﻿', text], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
