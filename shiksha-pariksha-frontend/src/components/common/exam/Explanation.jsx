import React from 'react';
import { Lightbulb } from 'lucide-react';
import Bilingual from './QuestionText';

export default function Explanation({ en, hi, lang }) {
  if (!en && !hi) return null;
  return (
    <div className="explanation">
      <span className="explanation-title"><Lightbulb size={14} /> Explanation</span>
      <Bilingual en={en} hi={hi} lang={lang} />
    </div>
  );
}
