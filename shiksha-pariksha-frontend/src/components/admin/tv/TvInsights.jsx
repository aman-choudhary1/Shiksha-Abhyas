import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Activity, ClipboardCheck, FileClock, Layers, ListChecks, Repeat, Target, TrendingUp, UsersRound } from 'lucide-react';
import { CountUp, fmt } from '../analytics/AnalyticsCharts';
import { GROUPS, PROGRESS } from '../insights/insightText';
import { TrendArea } from './tvCharts';
import './tvInsights.css';

const share = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const LINES = [{ key: 'practisers', color: '#38BDF8' }, { key: 'testers', color: '#2DD4BF' }];

function Card({ i, className = '', children, ...rest }) {
  const reduce = useReducedMotion();
  return (
    <motion.section
      className={`tvi-card ${className}`}
      initial={reduce ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: i * 0.06, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      {...rest}
    >
      {children}
    </motion.section>
  );
}

const Title = ({ Icon, children, hi }) => <h2><Icon size={20} /> <span>{children}</span>{hi && <small lang="hi">{hi}</small>}</h2>;

/* Second TV screen: how the accounts split, and tests and practice added together, since launch */
export default function TvInsights({ data }) {
  if (!data) return <div className="tvi is-loading">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="tvi-card tv-skel-block" />)}</div>;
  const { people: p, questions: q, tests: t, progress: pr } = data;
  const parts = [
    { label: 'Tests', value: q.test, color: '#2DD4BF' },
    { label: 'Unfinished tests', value: q.unfinished, color: '#FBBF24' },
    { label: 'Practice', value: q.practice, color: '#38BDF8' },
  ];
  const people = [
    { Icon: UsersRound, label: 'Started a test or practice', hi: 'टेस्ट या अभ्यास शुरू किया', value: p.learners, sub: `${p.learnerShare ?? 0}% of all accounts, tests submitted or not`, color: '#818CF8' },
    { Icon: ClipboardCheck, label: 'Submitted a test', hi: 'टेस्ट जमा किया', value: p.testers, sub: `${t.perTester ?? 0} tests each on average`, color: '#2DD4BF' },
    { Icon: Target, label: 'Practised', hi: 'अभ्यास किया', value: p.practisers, sub: `${fmt(q.perPractiser ?? 0)} questions each on average`, color: '#38BDF8' },
    { Icon: Repeat, label: 'Came back another day', hi: 'दोबारा आए', value: p.returned, sub: `${p.returnedShare ?? 0}% of those who started`, color: '#C084FC' },
  ];
  return (
    <div className="tvi">
      <Card i={0} className="tvi-total">
        <Title Icon={ListChecks} hi="कुल हल किए गए प्रश्न">Questions answered</Title>
        <div className="tvi-total-num"><CountUp value={q.total} /></div>
        <div className="tvi-split" aria-hidden="true">{parts.filter((x) => x.value > 0).map((x) => <i key={x.label} style={{ flexGrow: x.value, background: x.color }} />)}</div>
        <ul className="tvi-parts">
          {parts.map((x) => <li key={x.label} style={{ '--c': x.color }}><span>{x.label}</span><b>{fmt(x.value)}</b></li>)}
        </ul>
      </Card>

      <Card i={1} className="tvi-accounts">
        <Title Icon={Layers} hi="सभी खातों की स्थिति">Where all {fmt(p.registered)} accounts stand</Title>
        <div className="tvi-bar" role="img" aria-label={data.groups.map((g) => `${GROUPS[g.key].label} ${share(g.people, p.registered)}%`).join(', ')}>
          {data.groups.filter((g) => g.people > 0).map((g) => (
            <span key={g.key} style={{ flexGrow: g.people, background: GROUPS[g.key].tv }}>
              {share(g.people, p.registered) >= 8 && <b className={['signed_in_only', 'never_signed_in'].includes(g.key) ? 'is-light' : ''}>{share(g.people, p.registered)}%</b>}
            </span>
          ))}
        </div>
        <ul className="tvi-groups">
          {data.groups.map((g) => (
            <li key={g.key} style={{ '--c': GROUPS[g.key].tv }}>
              <b>{fmt(g.people)}</b><span>{GROUPS[g.key].label}</span><small lang="hi">{GROUPS[g.key].hi}</small>
            </li>
          ))}
        </ul>
      </Card>

      <div className="tvi-people">
        {people.map((k, i) => (
          <Card key={k.label} i={i + 2} className="tvi-person" style={{ '--c': k.color }}>
            <span className="tvi-person-icon"><k.Icon size={22} /></span>
            <div><span>{k.label}</span><small lang="hi">{k.hi}</small></div>
            <b><CountUp value={k.value} /></b>
            <p>{k.sub}</p>
          </Card>
        ))}
      </div>

      <Card i={6} className="tvi-trend">
        <header>
          <Title Icon={Activity}>People learning each day, last 30 days</Title>
          <div className="tv-legend"><span><i style={{ background: '#2DD4BF' }} /> Submitted a test</span><span><i style={{ background: '#38BDF8' }} /> Practised</span></div>
        </header>
        <div className="tvi-plot"><TrendArea data={data.recentDays} label="Last 30 days: people who submitted a test and people who practised, per day" lines={LINES} /></div>
      </Card>

      <Card i={7} className="tvi-left">
        <Title Icon={FileClock} hi="अधूरे छोड़े गए टेस्ट">Tests left unfinished</Title>
        <p className="tvi-left-num"><b><CountUp value={t.unfinished} /></b> of {fmt(t.started)} started</p>
        <ul className="tvi-rows">
          {PROGRESS.map((x) => {
            const v = share(t.progress[x.key], t.unfinished);
            return <li key={x.key}><span>{x.label}</span><span className="tv-bar"><i style={{ width: `${v}%`, '--c': x.tv }} /></span><b>{v}%</b></li>;
          })}
        </ul>
      </Card>

      <Card i={8} className="tvi-scores">
        <Title Icon={TrendingUp} hi="क्या अंक बढ़ रहे हैं?">Are scores going up?</Title>
        {pr.people > 0 ? (
          <>
            <div className="tvi-jump">
              <div><small>First test</small><b>{pr.first}%</b></div>
              <span className={pr.latest >= pr.first ? 'is-up' : 'is-down'}>{pr.latest >= pr.first ? '+' : '−'}{Math.abs(Math.round((pr.latest - pr.first) * 10) / 10)}</span>
              <div><small>Latest test</small><b>{pr.latest}%</b></div>
            </div>
            <p>Average of {fmt(pr.people)} {pr.people === 1 ? 'person' : 'people'} with two or more tests</p>
          </>
        ) : <p>Shown once people have taken a second test.</p>}
        <ul className="tvi-rows">
          {[['Correct in tests', q.testAccuracy, '#2DD4BF'], ['Correct in practice', q.practiceAccuracy, '#38BDF8']].map(([label, v, c]) => (
            <li key={label}><span>{label}</span><span className="tv-bar"><i style={{ width: `${v ?? 0}%`, '--c': c }} /></span><b>{v === null ? '—' : `${Math.round(v)}%`}</b></li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
