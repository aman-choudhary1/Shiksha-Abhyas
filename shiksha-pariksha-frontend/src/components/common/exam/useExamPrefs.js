import { useEffect, useState } from 'react';

export const TEXT_SCALES = [0.9, 1, 1.15, 1.3, 1.5];

/* Reading preferences, remembered on this device and shared by test, practice and review */
export default function useExamPrefs() {
  const [lang, setLang] = useState(() => localStorage.getItem('sp_exam_lang') || 'both');
  const [scale, setScale] = useState(() => {
    const saved = Number(localStorage.getItem('sp_exam_scale'));
    return TEXT_SCALES.includes(saved) ? saved : 1;
  });

  useEffect(() => { localStorage.setItem('sp_exam_lang', lang); }, [lang]);
  useEffect(() => { localStorage.setItem('sp_exam_scale', String(scale)); }, [scale]);

  return { lang, setLang, scale, setScale };
}
