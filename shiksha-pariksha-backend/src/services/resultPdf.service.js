/**
 * Result card as a real PDF file, drawn on the server so the phone only
 * downloads it. Same content as the web "Result card" page. Text is real
 * text (small file, sharp at any zoom); Hindi uses Noto Sans Devanagari.
 */
const path = require('path');
const PDFDocument = require('pdfkit');

const FONT_DIR = path.join(__dirname, '..', '..', 'assets', 'fonts');
const FONTS = {
  en:  path.join(FONT_DIR, 'NotoSans-Regular.ttf'),
  enB: path.join(FONT_DIR, 'NotoSans-Bold.ttf'),
  hi:  path.join(FONT_DIR, 'NotoSansDevanagari-Regular.ttf'),
  hiB: path.join(FONT_DIR, 'NotoSansDevanagari-Bold.ttf'),
};

const C = {
  ink: '#1E293B', muted: '#64748B', faint: '#94A3B8', line: '#E2E8F0',
  brand: '#3F3D8F', brandLine: '#5F63EA',
  good: '#047857', bad: '#BE123C', soft: '#F8FAFC',
};
const STATUS_TEXT = { correct: 'Correct', wrong: 'Wrong', skipped: 'Skipped' };

// ── Result numbers (same rules as the web page) ─────────────────────────
const statusOf = (r) => (!r.selected_key ? 'skipped' : r.is_correct ? 'correct' : 'wrong');

function summarize(rows) {
  const totals = { correct: 0, wrong: 0, skipped: 0 };
  const subjects = new Map();
  const topics = new Map();
  rows.forEach((r) => {
    const st = statusOf(r);
    totals[st] += 1;
    const sName = r.subject_name || 'Other';
    const s = subjects.get(sName) || { name: sName, total: 0, correct: 0, wrong: 0, skipped: 0 };
    s.total += 1; s[st] += 1; subjects.set(sName, s);
    if (r.topic) {
      const key = `${sName}::${r.topic}`;
      const t = topics.get(key) || { name: r.topic, subject: sName, total: 0, correct: 0, wrong: 0, skipped: 0 };
      t.total += 1; t[st] += 1; topics.set(key, t);
    }
  });
  const attempted = totals.correct + totals.wrong;
  const withPct = (x) => ({ ...x, pct: x.total ? Math.round((x.correct / x.total) * 100) : 0 });
  const topicList = [...topics.values()].map(withPct);
  return {
    ...totals, total: rows.length, attempted,
    accuracy: attempted ? Math.round((totals.correct / attempted) * 100) : 0,
    subjects: [...subjects.values()].map(withPct),
    weak: topicList.filter((t) => t.total >= 2 && t.pct < 50).sort((a, b) => a.pct - b.pct || b.total - a.total),
    strong: topicList.filter((t) => t.total >= 2 && t.pct >= 75).sort((a, b) => b.pct - a.pct || b.total - a.total),
    hasTopics: topicList.length > 0,
  };
}

function gradeOf(pct) {
  if (pct >= 80) return { label: 'Excellent', hi: 'उत्कृष्ट', tone: 'good' };
  if (pct >= 60) return { label: 'Good', hi: 'अच्छा', tone: 'good' };
  if (pct >= 40) return { label: 'Average', hi: 'औसत', tone: 'warn' };
  return { label: 'Needs practice', hi: 'और अभ्यास करें', tone: 'bad' };
}

function formatDuration(sec) {
  const s = Math.max(0, Math.round(sec || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h) return `${h}h ${m}m`;
  return m ? `${m}m ${s % 60}s` : `${s % 60}s`;
}

function formatDate(v) {
  const d = v ? new Date(v) : null;
  if (!d || Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
}

const scoreTotal = (a) => (a.skipped_subject ? (a.counted_marks ?? a.total_marks) : a.total_marks) || 0;

// ── Drawing helpers ─────────────────────────────────────────────────────
const HINDI = /[ऀ-ॿ]/;

// Draws one string, switching font word by word (Hindi words use the
// Devanagari font, the rest Noto Sans). Wraps by itself so the height is exact.
function makeWriter(doc) {
  const fontFor = (word, bold) => (HINDI.test(word) ? (bold ? 'hiB' : 'hi') : (bold ? 'enB' : 'en'));

  function layout(text, size, width, bold) {
    const words = String(text ?? '').split(/\s+/).filter(Boolean);
    const lines = [];
    let line = [];
    let used = 0;
    const space = doc.font(bold ? 'enB' : 'en').fontSize(size).widthOfString(' ');
    words.forEach((w) => {
      const f = fontFor(w, bold);
      const wd = doc.font(f).fontSize(size).widthOfString(w);
      if (line.length && used + space + wd > width) {
        lines.push(line); line = []; used = 0;
      }
      line.push({ w, f, wd });
      used += (line.length > 1 ? space : 0) + wd;
    });
    if (line.length) lines.push(line);
    return { lines, space };
  }

  const lineH = (size) => size * 1.5;

  return {
    height(text, size, width, bold = false) {
      return layout(text, size, width, bold).lines.length * lineH(size);
    },
    draw(text, x, y, width, { size = 10, bold = false, color = C.ink, align = 'left' } = {}) {
      const { lines, space } = layout(text, size, width, bold);
      doc.fillColor(color).fontSize(size);
      lines.forEach((ln, i) => {
        const total = ln.reduce((s, t, k) => s + t.wd + (k ? space : 0), 0);
        let cx = x;
        if (align === 'center') cx = x + (width - total) / 2;
        if (align === 'right') cx = x + width - total;
        const cy = y + i * lineH(size) + (lineH(size) - size) / 2 - size * 0.12;
        ln.forEach((t) => {
          doc.font(t.f).fontSize(size).text(t.w, cx, cy, { lineBreak: false });
          cx += t.wd + space;
        });
      });
      return lines.length * lineH(size);
    },
  };
}

// ── The report ──────────────────────────────────────────────────────────
/**
 * @param {{attempt, comparison, review}} data  as returned by AttemptService.getReview
 * @param {{name?: string, lang?: 'both'|'en'|'hi', detail?: 'mistakes'|'all'|'none'}} opts
 * @returns {PDFKit.PDFDocument} piped by the caller
 */
function buildResultPdf({ attempt, comparison, review }, { name, lang = 'both', detail = 'mistakes' } = {}) {
  const doc = new PDFDocument({ size: 'A4', margin: 0, bufferPages: false, info: {
    Title: `Result - ${attempt.title || 'Test'}`, Author: 'Shiksha Abhyas',
  } });
  Object.entries(FONTS).forEach(([k, p]) => doc.registerFont(k, p));
  const w = makeWriter(doc);

  const M = 36;
  const W = doc.page.width - M * 2;
  const BOTTOM = doc.page.height - 44;
  let y = M;

  const sum = summarize(review);
  const pct = Math.round(Number(attempt.percentage) || 0);
  const grade = gradeOf(pct);
  const c = comparison || {};
  const prev = c.previous_percentage;
  const change = prev === null || prev === undefined ? null : Math.round(pct - prev);

  const need = (h) => {
    if (y + h > BOTTOM) { doc.addPage(); y = M; }
  };
  const box = (x, yy, ww, hh, { fill, stroke, r = 8 } = {}) => {
    doc.roundedRect(x, yy, ww, hh, r);
    if (fill && stroke) doc.fillAndStroke(fill, stroke);
    else if (fill) doc.fill(fill);
    else if (stroke) doc.lineWidth(0.8).stroke(stroke);
  };
  const heading = (text, keepWith = 90) => {
    need(keepWith); // never leave a heading alone at the bottom of a page
    y += 14;
    const hh = w.draw(text, M, y, W, { size: 12.5, bold: true, color: C.brand });
    const tw = doc.font('enB').fontSize(12.5).widthOfString(text);
    doc.moveTo(M + tw + 10, y + hh / 2).lineTo(M + W, y + hh / 2).lineWidth(0.8).strokeColor(C.line).stroke();
    y += hh + 6;
  };

  // Header
  w.draw('RESULT CARD', M, y, 300, { size: 8.5, bold: true, color: C.muted });
  w.draw('Shiksha Abhyas', M, y + 12, 300, { size: 19, bold: true, color: C.brand });
  w.draw('Generated', M, y, W, { size: 8.5, color: C.muted, align: 'right' });
  w.draw(formatDate(new Date()), M, y + 12, W, { size: 8.5, color: C.muted, align: 'right' });
  y += 44;
  doc.moveTo(M, y).lineTo(M + W, y).lineWidth(2.2).strokeColor(C.brandLine).stroke();
  y += 14;

  // Info grid
  const info = [
    ['Name', name || '—'],
    ['Test', attempt.title || '—'],
    ['Subject', attempt.subject_name || 'Mixed subjects'],
    ['Submitted', formatDate(attempt.submitted_at)],
    ['Attempt', c.attempt_no ? `#${c.attempt_no}` : '—'],
    ['Questions', `${sum.total}${attempt.duration_mins ? ` · ${attempt.duration_mins} min test` : ''}`],
  ];
  const colW = (W - 24) / 2;
  for (let i = 0; i < info.length; i += 2) {
    const pair = info.slice(i, i + 2);
    const rowH = Math.max(...pair.map(([, v]) => w.height(v, 10, colW - 78, true)));
    pair.forEach(([k, v], j) => {
      const x = M + j * (colW + 24);
      w.draw(k, x, y, 74, { size: 10, color: C.muted });
      w.draw(v, x + 78, y, colW - 78, { size: 10, bold: true });
    });
    y += rowH + 4;
  }
  y += 8;

  // Score box
  const tone = grade.tone === 'good' ? { bg: '#E3F8EA', bd: '#BBF7D0', fg: C.good }
    : grade.tone === 'bad' ? { bg: '#FFEBEC', bd: '#FECDD3', fg: C.bad }
    : { bg: '#EEF0FF', bd: '#D9DEFA', fg: C.brand };
  const skipNote = attempt.skipped_subject
    ? `${attempt.skipped_subject} not attempted, so it is not counted. Score is out of ${scoreTotal(attempt)} marks (whole paper: ${Math.round(Number(attempt.raw_percentage ?? attempt.percentage) || 0)}%).`
    : '';
  const scoreLine = `You scored ${attempt.score ?? 0} out of ${scoreTotal(attempt)} marks, answering ${sum.attempted} of ${sum.total} questions.`;
  const textW = W - 150;
  const textH = 22 + w.height(scoreLine, 10, textW) + (skipNote ? 4 + w.height(skipNote, 9.5, textW) : 0);
  const scoreH = Math.max(76, textH + 30);
  need(scoreH + 10);
  box(M, y, W, scoreH, { fill: tone.bg, stroke: tone.bd, r: 12 });
  w.draw(`${pct}%`, M + 16, y + scoreH / 2 - 21, 110, { size: 34, bold: true, color: tone.fg, align: 'center' });
  let ty = y + (scoreH - textH) / 2;
  ty += w.draw(`${grade.label} · ${grade.hi}`, M + 140, ty, textW, { size: 14, bold: true });
  ty += 4;
  ty += w.draw(scoreLine, M + 140, ty, textW, { size: 10, color: '#475569' });
  if (skipNote) w.draw(skipNote, M + 140, ty + 4, textW, { size: 9.5, color: '#475569' });
  y += scoreH + 12;

  // Stat boxes
  const boxes = [
    ['Marks', `${attempt.score ?? 0} / ${scoreTotal(attempt)}`],
    ['Correct', sum.correct], ['Wrong', sum.wrong], ['Skipped', sum.skipped],
    ['Accuracy', `${sum.accuracy}%`], ['Time taken', formatDuration(attempt.time_taken_sec)],
  ];
  if (c.takers > 1) boxes.push(['Rank', `${c.rank} of ${c.takers}`]);
  if (c.percentile !== null && c.percentile !== undefined) boxes.push(['Better than', `${c.percentile}%`]);
  if (c.average !== null && c.average !== undefined && c.takers > 1) boxes.push(['Average score', `${Math.round(c.average)}%`]);
  if (change !== null) boxes.push(['Vs last attempt', `${change > 0 ? '+' : ''}${change}%`]);
  const perRow = 4;
  const gap = 8;
  const bw = (W - gap * (perRow - 1)) / perRow;
  for (let i = 0; i < boxes.length; i += perRow) {
    need(48);
    boxes.slice(i, i + perRow).forEach(([k, v], j) => {
      const x = M + j * (bw + gap);
      box(x, y, bw, 42, { stroke: C.line, r: 8 });
      w.draw(String(v), x, y + 6, bw, { size: 13, bold: true, align: 'center' });
      w.draw(k.toUpperCase(), x, y + 25, bw, { size: 7.5, color: C.muted, align: 'center' });
    });
    y += 50;
  }

  // Subject-wise table
  heading('Subject-wise result');
  const cols = [
    ['Subject', 0.30, 'left'], ['Questions', 0.12, 'center'], ['Correct', 0.11, 'center'],
    ['Wrong', 0.10, 'center'], ['Skipped', 0.11, 'center'], ['Score', 0.26, 'left'],
  ];
  const colX = [];
  cols.reduce((acc, [, f]) => { colX.push(acc); return acc + f * W; }, M);
  need(24);
  doc.rect(M, y, W, 20).fill(C.soft);
  cols.forEach(([t, f, al], i) => w.draw(t.toUpperCase(), colX[i] + 6, y + 5, f * W - 12, { size: 7.5, bold: true, color: C.muted, align: al }));
  y += 20;
  sum.subjects.forEach((s) => {
    const nameH = w.height(s.name, 10, cols[0][1] * W - 12);
    const rowH = Math.max(24, nameH + 10);
    need(rowH);
    const mid = (t, size = 10) => y + (rowH - size * 1.5) / 2;
    w.draw(s.name, colX[0] + 6, y + (rowH - nameH) / 2, cols[0][1] * W - 12, { size: 10 });
    [[s.total, 1, C.ink, false], [s.correct, 2, C.good, true], [s.wrong, 3, C.bad, true], [s.skipped, 4, C.ink, false]]
      .forEach(([v, i, col, b]) => w.draw(String(v), colX[i] + 6, mid(), cols[i][1] * W - 12, { size: 10, bold: b, color: col, align: 'center' }));
    const bx = colX[5] + 6;
    const barW = cols[5][1] * W - 12 - 34;
    box(bx, y + rowH / 2 - 3.5, barW, 7, { fill: C.line, r: 3.5 });
    if (s.pct > 0) box(bx, y + rowH / 2 - 3.5, Math.max(7, (barW * s.pct) / 100), 7, { fill: C.brandLine, r: 3.5 });
    w.draw(`${s.pct}%`, bx + barW + 6, mid(), 30, { size: 10, bold: true });
    doc.moveTo(M, y + rowH).lineTo(M + W, y + rowH).lineWidth(0.6).strokeColor(C.line).stroke();
    y += rowH;
  });

  // Topics
  if (sum.hasTopics) {
    heading('Topics');
    const listOf = (list) => list.slice(0, 8);
    const half = (W - 12) / 2;
    const panel = (x, title, tcolor, list, empty) => {
      const items = listOf(list);
      let h = 26;
      items.forEach((t) => { h += Math.max(w.height(t.name, 9.5, half - 70), 14) + (t.subject ? 11 : 0) + 6; });
      if (!items.length) h += 20;
      return { x, title, tcolor, items, empty, h };
    };
    const weak = panel(M, 'Needs more practice', C.bad, sum.weak, 'No weak topic. Well done!');
    const strong = panel(M + half + 12, 'Strong topics', C.good, sum.strong, 'Keep practising to build strong topics.');
    const ph = Math.max(weak.h, strong.h);
    need(ph + 4);
    [weak, strong].forEach((p) => {
      box(p.x, y, half, ph, { stroke: C.line, r: 10 });
      w.draw(p.title, p.x + 10, y + 8, half - 20, { size: 10, bold: true, color: p.tcolor });
      let ty2 = y + 28;
      if (!p.items.length) w.draw(p.empty, p.x + 10, ty2, half - 20, { size: 9.5, color: C.faint });
      p.items.forEach((t) => {
        const nh = Math.max(w.height(t.name, 9.5, half - 70), 14);
        w.draw(t.name, p.x + 10, ty2, half - 70, { size: 9.5 });
        w.draw(`${t.correct}/${t.total}`, p.x + half - 54, ty2, 44, { size: 9.5, bold: true, align: 'right' });
        if (t.subject) w.draw(t.subject, p.x + 10, ty2 + nh - 1, half - 70, { size: 7.5, color: C.faint });
        ty2 += nh + (t.subject ? 11 : 0) + 6;
      });
    });
    y += ph + 4;
  }

  // Answer sheet: three columns side by side
  heading('Answer sheet');
  const perCol = Math.max(1, Math.ceil(review.length / 3));
  const sg = 10;
  const sw = (W - sg * 2) / 3;
  const rowH = 17;
  const fr = [0.14, 0.22, 0.26, 0.38];
  for (let from = 0; from < perCol; from += 38) {
    const to = Math.min(perCol, from + 38);
    need(rowH * (to - from + 1) + 6);
    for (let k = 0; k < 3; k += 1) {
      const x = M + k * (sw + sg);
      doc.rect(x, y, sw, rowH).fill(C.soft);
      let cx = x;
      ['Q', 'YOURS', 'CORRECT', 'RESULT'].forEach((t, i) => {
        w.draw(t, cx, y + 4, fr[i] * sw, { size: 7, bold: true, color: C.muted, align: 'center' });
        cx += fr[i] * sw;
      });
    }
    for (let i = from; i < to; i += 1) {
      const ry = y + rowH * (i - from + 1);
      for (let k = 0; k < 3; k += 1) {
        const idx = k * perCol + i;
        if (idx >= review.length) continue;
        const r = review[idx];
        const st = statusOf(r);
        const x = M + k * (sw + sg);
        const vals = [
          [String(idx + 1), C.ink, false], [r.selected_key || '—', C.ink, false],
          [r.correct_key || '—', C.ink, false],
          [STATUS_TEXT[st], st === 'correct' ? C.good : st === 'wrong' ? C.bad : C.faint, st !== 'skipped'],
        ];
        let cx = x;
        vals.forEach(([t, col, b], j) => {
          w.draw(t, cx, ry + 3.5, fr[j] * sw, { size: 8.5, color: col, bold: b, align: 'center' });
          cx += fr[j] * sw;
        });
        doc.moveTo(x, ry + rowH).lineTo(x + sw, ry + rowH).lineWidth(0.5).strokeColor(C.line).stroke();
      }
    }
    y += rowH * (to - from + 1) + 6;
  }

  // Solutions
  const list = review
    .map((r, i) => ({ r, n: i + 1, st: statusOf(r) }))
    .filter(({ st }) => detail === 'all' || (detail === 'mistakes' && st !== 'correct'));

  const pick = (en, hi) => {
    const showEn = en && (lang !== 'hi' || !hi);
    const showHi = hi && (lang !== 'en' || !en);
    return [showEn ? en : null, showHi ? hi : null].filter(Boolean);
  };

  if (list.length) {
    heading(detail === 'all' ? 'All questions with solutions' : 'Wrong and skipped questions with solutions');
    const IN = 10;
    const cw = W - IN * 2;
    const ow = (cw - 10) / 2;

    list.forEach(({ r, n, st }) => {
      const qLines = pick(r.question_text_en, r.question_text_hi);
      const qH = qLines.reduce((s, t) => s + w.height(t, 10.5, cw, true) + 2, 0);
      const opts = r.options || [];
      const optH = (o) => {
        const parts = pick(o.text_en, o.text_hi);
        const h = parts.reduce((s, t) => s + w.height(t, 9.5, ow - 30) + 1, 0);
        const tag = o.key === r.correct_key || o.key === r.selected_key ? 11 : 0;
        return Math.max(h + tag, 14) + 10;
      };
      const rows = [];
      for (let i = 0; i < opts.length; i += 2) rows.push(opts.slice(i, i + 2));
      const rowsH = rows.map((pair) => Math.max(...pair.map(optH)) + 4);
      const ex = pick(r.explanation_en, r.explanation_hi);
      const exH = ex.length ? 24 + ex.reduce((s, t) => s + w.height(t, 9.5, cw - 20) + 1, 0) : 0;
      const total = 12 + 16 + 4 + qH + 6 + rowsH.reduce((a, b) => a + b, 0) + (exH ? exH + 6 : 0) + 8;

      need(Math.min(total, BOTTOM - M) + 8);
      const edge = st === 'wrong' ? '#E11D48' : st === 'correct' ? '#059669' : '#CBD5E1';
      box(M, y, W, total, { stroke: C.line, r: 10 });
      doc.save().rect(M, y + 6, 3.5, total - 12).fill(edge).restore();

      let cy = y + 10;
      const qx = M + IN;
      w.draw(`Q${n}`, qx, cy, 40, { size: 10.5, bold: true });
      const tagCol = st === 'wrong' ? [C.bad, '#FFE4E6'] : st === 'correct' ? [C.good, '#DCFCE7'] : ['#475569', '#F1F5F9'];
      const tw2 = doc.font('enB').fontSize(8).widthOfString(STATUS_TEXT[st]) + 14;
      box(qx + 34, cy + 1, tw2, 14, { fill: tagCol[1], r: 7 });
      w.draw(STATUS_TEXT[st], qx + 34, cy + 3.5, tw2, { size: 8, bold: true, color: tagCol[0], align: 'center' });
      const meta = [r.subject_name, r.topic].filter(Boolean).join(' · ');
      if (meta) w.draw(meta, qx + 34 + tw2 + 8, cy + 3, cw - 34 - tw2 - 8, { size: 8, color: C.faint, align: 'right' });
      cy += 20;
      qLines.forEach((t, i) => {
        cy += w.draw(t, qx, cy, cw, { size: 10.5, bold: i === 0, color: i === 0 ? C.ink : '#475569' }) + 2;
      });
      cy += 6;
      rows.forEach((pair, ri) => {
        pair.forEach((o, ci) => {
          const x = qx + ci * (ow + 10);
          const hh = rowsH[ri] - 4;
          const ok = o.key === r.correct_key;
          const no = !ok && o.key === r.selected_key;
          box(x, cy, ow, hh, ok ? { fill: '#ECFDF5', stroke: '#A7F3D0', r: 7 } : no ? { fill: '#FFF1F2', stroke: '#FECDD3', r: 7 } : { stroke: '#F1F5F9', r: 7 });
          w.draw(o.key, x + 8, cy + 5, 14, { size: 9.5, bold: true });
          let oy = cy + 5;
          pick(o.text_en, o.text_hi).forEach((t, i) => {
            oy += w.draw(t, x + 24, oy, ow - 30, { size: 9.5, color: i ? '#475569' : C.ink }) + 1;
          });
          if (ok || no) w.draw(ok ? 'Correct answer' : 'Your answer', x + 24, oy, ow - 30, { size: 8, bold: true, color: ok ? C.good : C.bad });
        });
        cy += rowsH[ri];
      });
      if (exH) {
        cy += 2;
        box(qx, cy, cw, exH, { fill: '#FFFBEB', stroke: '#FDE68A', r: 7 });
        w.draw('Explanation', qx + 10, cy + 6, cw - 20, { size: 8.5, bold: true, color: '#92400E' });
        let ey = cy + 20;
        ex.forEach((t, i) => { ey += w.draw(t, qx + 10, ey, cw - 20, { size: 9.5, color: i ? '#475569' : C.ink }) + 1; });
      }
      y += total + 8;
    });
  }

  need(30);
  w.draw('Shiksha Abhyas · Practice test result · This is a computer-generated report.', M, y + 8, W, { size: 8, color: C.faint, align: 'center' });
  return doc;
}

module.exports = { buildResultPdf };
