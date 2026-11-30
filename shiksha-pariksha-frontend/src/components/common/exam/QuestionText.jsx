import React from 'react';

/**
 * Renders bilingual text in the chosen language ('both' | 'en' | 'hi').
 * Falls back to whatever exists, so a question is never blank.
 */
export default function Bilingual({ en, hi, lang, className = '' }) {
  const showEn = en && (lang !== 'hi' || !hi);
  const showHi = hi && (lang !== 'en' || !en);
  return (
    <span className={`bi ${className}`}>
      {showEn && <span className="bi-en">{en}</span>}
      {showHi && <span className={`bi-hi hindi ${showEn ? 'is-second' : ''}`}>{hi}</span>}
    </span>
  );
}
