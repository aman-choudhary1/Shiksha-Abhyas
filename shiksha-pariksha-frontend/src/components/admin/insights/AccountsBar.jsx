import React, { useState } from 'react';
import { fmt } from '../analytics/AnalyticsCharts';
import { GROUPS } from './insightText';

/** Every account in one bar, split into its six groups. Pointing at a group shows it in the bar and the list. */
export default function AccountsBar({ groups, onPick }) {
  const [on, setOn] = useState(null);
  const total = groups.reduce((a, g) => a + g.people, 0);
  const pct = (n) => (total ? (n / total) * 100 : 0);
  const Item = onPick ? 'button' : 'div';
  return (
    <div className={`ins-bar ${on ? 'has-on' : ''}`} onMouseLeave={() => setOn(null)}>
      <div className="ins-bar-track" role="img" aria-label={groups.map((g) => `${GROUPS[g.key].label} ${Math.round(pct(g.people))}%`).join(', ')}>
        {groups.filter((g) => g.people > 0).map((g) => (
          <span key={g.key} className={on === g.key ? 'is-on' : ''} style={{ flexGrow: g.people, background: GROUPS[g.key].color }} onMouseEnter={() => setOn(g.key)}>
            {pct(g.people) >= 9 && <b className={g.key === 'never_signed_in' ? 'is-dark' : ''}>{Math.round(pct(g.people))}%</b>}
          </span>
        ))}
      </div>
      <ul className="ins-bar-list">
        {groups.map((g) => (
          <li key={g.key}>
            <Item
              {...(onPick && { type: 'button', onClick: () => onPick(g.key), title: 'Open the list of these people' })}
              className={`ins-group ${on === g.key ? 'is-on' : ''}`}
              style={{ '--c': GROUPS[g.key].color }}
              onMouseEnter={() => setOn(g.key)}
            >
              <span className="ins-group-name"><i /> {GROUPS[g.key].label}</span>
              <span className="ins-group-num">{fmt(g.people)} <small>{pct(g.people).toFixed(1)}%</small></span>
              <span className="ins-group-note">{GROUPS[g.key].note}</span>
            </Item>
          </li>
        ))}
      </ul>
    </div>
  );
}
