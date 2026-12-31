import { fmt } from '../analytics/AnalyticsCharts';

/*
 * The six groups an account can be in. Every account is in exactly one, so they add up to all accounts.
 * Order matters: "both" sits between tests and practice, so the two halves of the bar read as wholes.
 * color is for light pages, tv for the dark TV screen.
 */
export const GROUPS = {
  test_only: { label: 'Tests only', hi: 'सिर्फ टेस्ट', color: '#0D9488', tv: '#2DD4BF', note: 'Submitted a test, no practice' },
  both: { label: 'Tests and practice', hi: 'टेस्ट और अभ्यास दोनों', color: '#4F46E5', tv: '#818CF8', note: 'Submitted a test and practised' },
  practice_only: { label: 'Practice only', hi: 'सिर्फ अभ्यास', color: '#DB2777', tv: '#38BDF8', note: 'Practised, never submitted a test' },
  started_only: { label: 'Started, did not submit', hi: 'टेस्ट शुरू किया, जमा नहीं', color: '#D97706', tv: '#FBBF24', note: 'Opened a test but never submitted one, and did not practise' },
  signed_in_only: { label: 'Signed in, nothing yet', hi: 'लॉगिन किया, अभी कुछ नहीं', color: '#94A3B8', tv: '#64748B', note: 'Signed in, but no test and no practice' },
  never_signed_in: { label: 'Never signed in', hi: 'कभी लॉगिन नहीं', color: '#CBD5E1', tv: '#3B4668', note: 'The account was never used' },
};

export const PROGRESS = [
  { key: 'none', label: 'No question answered', color: '#CBD5E1', tv: '#475377' },
  { key: 'under_half', label: 'Less than half', color: '#FCD34D', tv: '#FDE68A' },
  { key: 'over_half', label: 'Half or more', color: '#F59E0B', tv: '#FBBF24' },
  { key: 'every', label: 'Every question', color: '#B45309', tv: '#F97316' },
];

const share = (a, b) => (b ? Math.round((a / b) * 100) : 0);
export const plural = (n, one, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;

/** The numbers said in plain sentences. Only sentences the numbers support are returned. */
export function keyPoints(d) {
  const { people: p, questions: q, tests: t, progress: pr } = d;
  const g = Object.fromEntries(d.groups.map((x) => [x.key, x]));
  const out = [];
  out.push({
    title: `${share(p.learners, p.registered)}% of accounts started a test or practice`,
    text: `${fmt(p.learners)} of ${fmt(p.registered)} accounts. ${fmt(p.testers)} submitted a test, ${fmt(p.practisers)} practised, ${fmt(g.both.people)} did both, and ${fmt(g.started_only.people)} only started a test.`,
  });
  if (t.unfinished > 0) {
    const half = t.progress.over_half + t.progress.every;
    out.push({
      title: `${plural(t.unfinished, 'test')} started but never submitted`,
      text: `In ${share(t.progress.none, t.unfinished)}% of them no question was answered. ${fmt(half)} ${half === 1 ? 'was' : 'were'} at least half done, but without a submit there is no score.`,
      tone: 'warn',
    });
  }
  if (g.started_only.people > 0) {
    out.push({
      title: `${plural(g.started_only.people, 'person', 'people')} opened a test and stopped there`,
      text: 'They never submitted a test and never practised, so “People who took a test” does not include them.',
      tone: 'warn',
    });
  }
  if (g.signed_in_only.people > 0) {
    out.push({
      title: `${plural(g.signed_in_only.people, 'person', 'people')} signed in but did nothing yet`,
      text: `That is ${share(g.signed_in_only.people, p.registered)}% of accounts. A reminder would reach people who already know how to sign in.`,
      tone: 'warn',
    });
  }
  if (q.practice > 0) {
    out.push({
      title: `Practice is ${share(q.practice, q.total)}% of all questions answered`,
      text: `${plural(p.practisers, 'person', 'people')} answered ${fmt(q.practice)} practice questions, about ${fmt(q.perPractiser)} each.`,
    });
  }
  if (g.both.avgScore !== null && g.test_only.avgScore !== null && g.both.people >= 20) {
    const diff = Math.round((g.both.avgScore - g.test_only.avgScore) * 10) / 10;
    out.push({
      title: `People who also practise average ${g.both.avgScore}%`,
      text: `Those who only take tests average ${g.test_only.avgScore}%${diff > 0 ? `, ${diff} points less` : diff < 0 ? `, ${-diff} points more` : ', the same'}. This shows a link, not a cause.`,
    });
  }
  if (pr.people >= 20) {
    const diff = Math.round((pr.latest - pr.first) * 10) / 10;
    out.push({
      title: `From ${pr.first}% in the first test to ${pr.latest}% in the latest`,
      text: `Average of ${plural(pr.people, 'person', 'people')} with two or more tests: ${diff > 0 ? `up ${diff} points` : diff < 0 ? `down ${-diff} points` : 'no change'}. The tests may differ.`,
    });
  }
  if (p.learners > 0 && d.filters.days > 1) {
    out.push({
      title: `${share(p.returned, p.learners)}% came back on another day`,
      text: `${fmt(p.returned)} of the ${fmt(p.learners)} people who started a test or practice were active on two or more days.`,
    });
  }
  return out;
}
