import React, { useMemo } from 'react';
import { BookOpenText, ChevronDown } from 'lucide-react';
import Bilingual from './QuestionText';
import { splitPassage, passageBlocks } from './passage';
import './Passage.css';

function useParts(en, hi) {
  return useMemo(() => {
    const pe = splitPassage(en);
    const ph = splitPassage(hi);
    if (!pe && !ph) return null;
    return { p: pe || ph, qEn: pe ? pe.question : en, qHi: ph ? ph.question : hi };
  }, [en, hi]);
}

function PassageText({ p }) {
  return (
    <div className={`passage-text ${p.hasLines ? 'is-poem' : ''}`} tabIndex={0}>
      {passageBlocks(p.passage).map((line, i) => <p key={i}>{line}</p>)}
    </div>
  );
}

/** Results review: the question stays in front, the passage folds away behind "Show passage". */
export function ReviewQuestion({ en, hi, lang }) {
  const parts = useParts(en, hi);
  if (!parts) return <Bilingual className="review-q" en={en} hi={hi} lang={lang} />;
  return (
    <>
      <details className="review-passage">
        <summary><BookOpenText size={14} aria-hidden="true" /> Show {parts.p.isPoem ? 'poem' : 'passage'}</summary>
        <PassageText p={parts.p} />
      </details>
      <Bilingual className="review-q" en={parts.qEn} hi={parts.qHi} lang={lang} />
    </>
  );
}

/**
 * The question text plus its options (children). A reading-comprehension question is split into a
 * passage pane on the left and the actual question + options on the right; on phones the passage
 * becomes a collapsible card above the question.
 */
export default function QuestionBody({ en, hi, lang, children }) {
  const parts = useParts(en, hi);

  if (!parts) {
    return (
      <>
        <h2 className="question-text"><Bilingual en={en} hi={hi} lang={lang} /></h2>
        {children}
      </>
    );
  }

  const { p, qEn, qHi } = parts;
  const kind = p.isPoem ? 'Poem' : 'Passage';
  return (
    <div className="q-split">
      <details className="passage" open>
        <summary>
          <BookOpenText size={16} aria-hidden="true" />
          <span className="passage-kind">
            {p.title && !/^(unseen\s+)?(passage|poem)$/i.test(p.title) ? p.title : `Read the ${kind.toLowerCase()}`}
          </span>
          <span className="passage-hi hindi">{p.isPoem ? 'कविता' : 'गद्यांश'}</span>
          <ChevronDown size={16} className="passage-chev" aria-hidden="true" />
        </summary>
        {p.instruction && <p className="passage-note">{p.instruction}</p>}
        <PassageText p={p} />
      </details>

      <div className="q-split-main">
        <h2 className="question-text"><Bilingual en={qEn} hi={qHi} lang={lang} /></h2>
        {children}
      </div>
    </div>
  );
}
