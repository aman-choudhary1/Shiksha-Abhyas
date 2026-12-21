import React from 'react';

const bare = (text) => String(text).trim().replace(/[.।]$/, '');

/**
 * Renders bilingual text in the chosen language ('both' | 'en' | 'hi').
 * Falls back to whatever exists, so a question is never blank.
 */
export default function Bilingual({ en, hi, lang, className = '' }) {
  // Numbers and formulae are often identical in both: print them once
  const same = Boolean(en && hi) && bare(en) === bare(hi);
  const showEn = en && (same || lang !== 'hi' || !hi);
  const showHi = hi && !same && (lang !== 'en' || !en);
  return (
    <span className={`bi ${className}`}>
      {showEn && <span className="bi-en">{en}</span>}
      {showHi && <span className={`bi-hi hindi ${showEn ? 'is-second' : ''}`}>{hi}</span>}
    </span>
  );
}
