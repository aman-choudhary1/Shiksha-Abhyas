/* ─────────────────────────────────────────────────────────────
   Question bank as a printable page: every question, its options
   and the correct answer. The browser's "Save as PDF" turns it into
   a PDF with Hindi text intact (same approach as resultReport.js).
   ───────────────────────────────────────────────────────────── */

const esc = (v) => String(v ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const now = () => new Date().toLocaleString('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
});

function bilingual(en, hi, lang) {
  const showEn = en && (lang !== 'hi' || !hi);
  const showHi = hi && (lang !== 'en' || !en);
  return [
    showEn ? `<span class="en">${esc(en)}</span>` : '',
    showHi ? `<span class="hi">${esc(hi)}</span>` : '',
  ].join('');
}

/* Questions arrive sorted by paper; keep that order and group them */
function byPaper(questions) {
  const groups = [];
  let cur = null;
  questions.forEach((q) => {
    if (!cur || cur.id !== q.exam_id) {
      cur = { id: q.exam_id, paper: q.paper, items: [] };
      groups.push(cur);
    }
    cur.items.push(q);
  });
  return groups;
}

const correctKeys = (q) => (q.options || []).filter((o) => o.correct).map((o) => o.key).join(', ') || '—';

export function buildQuestionReportHtml(questions, {
  paperLabel = 'All papers', subjectLabel = 'All subjects', lang = 'both', explanations = true, answerKey = true,
} = {}) {
  const groups = byPaper(questions);
  const noAnswer = questions.filter((q) => !(q.options || []).some((o) => o.correct)).length;

  const questionHtml = (q, i) => `
    <article class="q">
      <div class="q-head"><b>Q${esc(q.question_number ?? i + 1)}</b>
        ${q.subject_name || q.topic ? `<small>${esc([q.subject_name, q.topic].filter(Boolean).join(' · '))}</small>` : ''}
        <span class="ans">Answer: ${esc(correctKeys(q))}</span></div>
      <div class="q-text">${bilingual(q.question_text_en, q.question_text_hi, lang)}</div>
      <ol class="opts">${(q.options || []).map((o) => `
        <li class="${o.correct ? 'ok' : ''}">
          <b>${esc(o.key)}</b><div>${bilingual(o.text_en, o.text_hi, lang)}</div>
          ${o.correct ? '<em>✓ सही उत्तर</em>' : ''}
        </li>`).join('')}</ol>
      ${explanations && (q.explanation_en || q.explanation_hi)
        ? `<div class="expl"><b>Explanation · व्याख्या</b>${bilingual(q.explanation_en, q.explanation_hi, lang)}</div>` : ''}
    </article>`;

  // Split by subject: optional sections (e.g. Maths/Science vs Social Science) reuse the same numbers
  const keyHtml = (g) => {
    const bySubject = new Map();
    g.items.forEach((q, i) => {
      const k = q.subject_name || 'Other';
      if (!bySubject.has(k)) bySubject.set(k, []);
      bySubject.get(k).push(`<span><b>${esc(q.question_number ?? i + 1)}</b>${esc(correctKeys(q))}</span>`);
    });
    const blocks = [...bySubject].map(([name, cells]) => `<h5>${esc(name)} <small>(${cells.length})</small></h5><div class="key-grid">${cells.join('')}</div>`).join('');
    return `<div class="key"><h4>Answer key · उत्तर कुंजी — ${esc(g.paper)}</h4>${blocks}</div>`;
  };

  const body = groups.map((g) => `
    <section class="paper">
      <h2>${esc(g.paper)} <small>${g.items.length} questions</small></h2>
      ${g.items.map(questionHtml).join('')}
      ${answerKey ? keyHtml(g) : ''}
    </section>`).join('');

  const title = `Question bank - ${paperLabel}`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
  @page { size: A4; margin: 12mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: "Segoe UI", "Noto Sans", "Noto Sans Devanagari", "Nirmala UI", Mangal, Arial, sans-serif; color: #1E293B; font-size: 12px; line-height: 1.5; background: #F1F5F9; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .page { max-width: 820px; margin: 0 auto; background: #fff; padding: 26px 28px 30px; }
  .toolbar { position: sticky; top: 0; z-index: 2; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 10px 16px; padding: 12px; background: #312E81; color: #fff; font-size: 13px; }
  .toolbar button { border: 0; border-radius: 10px; padding: 10px 18px; background: #fff; color: #312E81; font-weight: 700; font-size: 14px; cursor: pointer; }
  .brand { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-bottom: 14px; border-bottom: 3px solid #5F63EA; }
  .brand h1 { font-size: 20px; color: #3F3D8F; }
  .brand h1 span { display: block; font-size: 11px; font-weight: 600; color: #64748B; letter-spacing: .08em; }
  .brand .gen { text-align: right; font-size: 11px; color: #64748B; }
  .info { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px 24px; margin: 16px 0 6px; }
  .info div { display: flex; gap: 8px; } .info dt { color: #64748B; min-width: 92px; } .info dd { font-weight: 600; }
  .warn { margin: 8px 0; padding: 6px 10px; border-radius: 8px; background: #FFF7ED; border: 1px solid #FED7AA; color: #9A3412; font-size: 11.5px; }
  .paper h2 { font-size: 15px; color: #3F3D8F; margin: 20px 0 10px; padding: 8px 12px; background: #EEF0FF; border-radius: 10px; display: flex; align-items: baseline; gap: 10px; }
  .paper h2 small { margin-left: auto; font-size: 11px; color: #64748B; font-weight: 600; }
  .paper + .paper { break-before: page; }
  .q { break-inside: avoid; border: 1px solid #E2E8F0; border-left: 4px solid #5F63EA; border-radius: 10px; padding: 9px 12px; margin-bottom: 9px; }
  .q-head { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; }
  .q-head small { color: #94A3B8; }
  .q-head .ans { margin-left: auto; font-size: 10.5px; font-weight: 700; padding: 1px 9px; border-radius: 99px; background: #DCFCE7; color: #047857; white-space: nowrap; }
  .q-text { font-weight: 600; margin-bottom: 6px; white-space: pre-wrap; }
  .en, .hi { display: block; } .en + .hi { color: #475569; margin-top: 2px; }
  .opts { list-style: none; display: grid; grid-template-columns: 1fr 1fr; gap: 4px 10px; }
  .opts li { display: flex; gap: 6px; align-items: flex-start; padding: 4px 8px; border-radius: 8px; border: 1px solid #F1F5F9; }
  .opts li div { flex: 1; } .opts li em { font-style: normal; font-size: 10px; font-weight: 700; white-space: nowrap; color: #047857; }
  .opts li.ok { background: #ECFDF5; border-color: #A7F3D0; }
  .expl { margin-top: 6px; padding: 6px 10px; border-radius: 8px; background: #FFFBEB; border: 1px solid #FDE68A; }
  .expl > b { display: block; font-size: 11px; color: #92400E; }
  .key { margin-top: 14px; border: 1px solid #E2E8F0; border-radius: 10px; padding: 10px 12px; }
  .key h4 { font-size: 12px; color: #3F3D8F; margin-bottom: 8px; }
  .key h5 { font-size: 11px; color: #334155; margin: 8px 0 4px; } .key h5 small { color: #94A3B8; font-weight: 500; }
  .key-grid { break-inside: avoid; display: grid; grid-template-columns: repeat(10, 1fr); gap: 4px; }
  .key-grid span { display: flex; justify-content: space-between; gap: 4px; padding: 2px 6px; border-radius: 6px; background: #F8FAFC; font-size: 11px; }
  .key-grid b { color: #64748B; font-weight: 600; }
  .empty { padding: 40px 0; text-align: center; color: #64748B; }
  .foot { margin-top: 22px; padding-top: 10px; border-top: 1px solid #E2E8F0; text-align: center; color: #94A3B8; font-size: 10.5px; }
  @media (max-width: 640px) {
    .page { padding: 16px; } .info, .opts { grid-template-columns: 1fr; } .key-grid { grid-template-columns: repeat(4, 1fr); }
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
      <h1><span>Question bank report · प्रश्न बैंक</span>Shiksha Abhyas</h1>
      <div class="gen">Generated<br>${esc(now())}</div>
    </header>
    <dl class="info">
      <div><dt>Paper</dt><dd>${esc(paperLabel)}</dd></div>
      <div><dt>Subject</dt><dd>${esc(subjectLabel)}</dd></div>
      <div><dt>Questions</dt><dd>${questions.length}</dd></div>
      <div><dt>Papers</dt><dd>${groups.length}</dd></div>
    </dl>
    ${noAnswer ? `<p class="warn">${noAnswer} question(s) have no correct answer marked. They show “Answer: —”.</p>` : ''}
    ${body || '<p class="empty">No questions match this choice.</p>'}
    <p class="foot">Shiksha Abhyas · Question bank · For admin use only. This is a computer-generated report.</p>
  </main>
  <script>window.addEventListener('load', function () { setTimeout(function () { window.print(); }, 600); });</script>
</body></html>`;
}

/**
 * Opens the printable question bank in a new tab. Call it straight from a
 * click so the browser allows the new tab, and pass a function that loads the questions.
 */
export async function openQuestionReport(loadQuestions, options) {
  const win = window.open('', '_blank');
  if (!win) throw new Error('Please allow pop-ups for this site to download the questions.');
  win.document.write('<p style="font-family:sans-serif;padding:24px">Preparing questions… This can take a few seconds for the full bank.</p>');
  try {
    const questions = await loadQuestions();
    win.document.open();
    win.document.write(buildQuestionReportHtml(questions, options));
    win.document.close();
  } catch (err) {
    win.close();
    throw err;
  }
}
