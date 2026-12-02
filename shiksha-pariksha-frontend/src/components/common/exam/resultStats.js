import { statusOf } from './reviewStatus';

/* Counts, subject-wise and topic-wise results of a reviewed attempt */
export function summarize(rows = []) {
  const totals = { correct: 0, wrong: 0, skipped: 0 };
  const subjects = new Map();
  const topics = new Map();

  rows.forEach((r) => {
    const status = statusOf(r);
    totals[status] += 1;

    const sName = r.subject_name || 'Other';
    const s = subjects.get(sName) || { name: sName, total: 0, correct: 0, wrong: 0, skipped: 0 };
    s.total += 1;
    s[status] += 1;
    subjects.set(sName, s);

    if (r.topic) {
      const key = `${sName}::${r.topic}`;
      const t = topics.get(key) || { name: r.topic, subject: sName, total: 0, correct: 0, wrong: 0, skipped: 0 };
      t.total += 1;
      t[status] += 1;
      topics.set(key, t);
    }
  });

  const total = rows.length;
  const attempted = totals.correct + totals.wrong;
  const withPct = (x) => ({ ...x, pct: x.total ? Math.round((x.correct / x.total) * 100) : 0 });
  const topicList = [...topics.values()].map(withPct);

  return {
    ...totals,
    total,
    attempted,
    accuracy: attempted ? Math.round((totals.correct / attempted) * 100) : 0,
    subjects: [...subjects.values()].map(withPct),
    topics: topicList,
    // Topics with at least two questions, weakest first
    weak: topicList.filter((t) => t.total >= 2 && t.pct < 50).sort((a, b) => a.pct - b.pct || b.total - a.total),
    strong: topicList.filter((t) => t.total >= 2 && t.pct >= 75).sort((a, b) => b.pct - a.pct || b.total - a.total),
  };
}

export function gradeOf(pct) {
  if (pct >= 80) return { label: 'Excellent', hi: 'उत्कृष्ट', tone: 'good' };
  if (pct >= 60) return { label: 'Good', hi: 'अच्छा', tone: 'good' };
  if (pct >= 40) return { label: 'Average', hi: 'औसत', tone: 'warn' };
  return { label: 'Needs practice', hi: 'और अभ्यास करें', tone: 'bad' };
}

export function formatDuration(sec = 0) {
  const s = Math.max(0, Math.round(sec || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h) return `${h}h ${m}m`;
  return m ? `${m}m ${s % 60}s` : `${s % 60}s`;
}
