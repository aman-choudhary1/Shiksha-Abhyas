import React from 'react';
import { motion } from 'framer-motion';
import { TEXT_SCALES } from './useExamPrefs';

const LANGS = [
  { id: 'hi', label: 'हिंदी' },
  { id: 'en', label: 'English' },
  { id: 'both', label: 'Both' },
];

export function LangSwitch({ lang, onChange }) {
  return (
    <div className="lang-switch" role="group" aria-label="Question language">
      {LANGS.map((l) => (
        <button key={l.id} type="button" className={lang === l.id ? 'active' : ''} onClick={() => onChange(l.id)} aria-pressed={lang === l.id}>
          {lang === l.id && <motion.span layoutId="lang-pill" className="lang-pill" />}
          <span>{l.label}</span>
        </button>
      ))}
    </div>
  );
}

export function TextSize({ scale, onChange }) {
  const i = TEXT_SCALES.indexOf(scale);
  return (
    <div className="text-size" role="group" aria-label="Text size">
      <button type="button" onClick={() => onChange(TEXT_SCALES[i - 1])} disabled={i <= 0} aria-label="Smaller text" title="Smaller text">A−</button>
      <button type="button" onClick={() => onChange(TEXT_SCALES[i + 1])} disabled={i >= TEXT_SCALES.length - 1} aria-label="Larger text" title="Larger text">A+</button>
    </div>
  );
}
