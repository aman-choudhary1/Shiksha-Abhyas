import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import api from '../../../services/api';
import { fmt } from '../analytics/AnalyticsCharts';
import './insights.css';

/** Tests and practice added together, for the filters of the dashboard above it. Says nothing if it cannot load. */
export default function InsightsBand({ query, onOpen }) {
  const [data, setData] = useState(null);
  const [state, setState] = useState('loading');
  useEffect(() => {
    let live = true;
    setState('loading');
    api.get('/reports/insights', { params: query, timeout: 90000 })
      .then((r) => { if (live) { setData(r.data.data); setState('ready'); } })
      .catch(() => { if (live) setState('failed'); });
    return () => { live = false; };
  }, [query]);

  if (state === 'failed') return null;
  if (!data) return <div className="skeleton ins-band" style={{ height: 88 }} />;
  const { people: p, questions: q } = data;
  const group = (k) => data.groups.find((g) => g.key === k).people;
  const items = [
    ['Test or practice', p.learners, `${p.learnerShare ?? 0}%, submitted or not`, '#4F46E5'],
    ['Submitted a test', p.testers, `${fmt(group('both'))} of them also practised`, '#0D9488'],
    ['Only practised', group('practice_only'), 'no test submitted', '#DB2777'],
    ['Started, did not submit', group('started_only'), 'also in the first number', '#D97706'],
    ['Questions answered', q.total, `tests ${fmt(q.test + q.unfinished)} · practice ${fmt(q.practice)}`, '#7C3AED'],
  ];
  return (
    <section className={`ins-band ${state === 'loading' ? 'is-loading' : ''}`} aria-label="Tests and practice together">
      {items.map(([label, value, note, color]) => (
        <div key={label} style={{ '--c': color }}><span><i />{label}</span><b>{fmt(value)}</b><small>{note}</small></div>
      ))}
      {onOpen && <button type="button" className="btn btn-secondary btn-sm" onClick={onOpen}>All insights <ArrowRight size={14} /></button>}
    </section>
  );
}
