import React, { useState } from 'react';
import { Play } from 'lucide-react';
import api from '../../../services/api';
import VidyaTutor from './VidyaTutor';
import VidyaAvatar from './VidyaAvatar';
import './SolutionCoach.css';

const AFTER_REVIEW = {
  en: 'That is the whole solution. Try this question once more on your own.',
  hi: 'पूरा हल यही है। अब यह सवाल एक बार खुद करके देखिए।',
};

const CLOSING = {
  en: 'That is the whole solution. Now choose your answer. You can do it.',
  hi: 'पूरा हल यही है। अब अपना जवाब चुनिए। आप कर सकते हैं।',
};

/* "I don't know how to solve this": Vidya explains it aloud, step by step */
export default function SolutionCoach({ role, question, lang, reviewing = false }) {
  const [solution, setSolution] = useState(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const start = async () => {
    setError('');
    if (!solution) {
      setLoading(true);
      try {
        const res = await api.get(`/${role}/practice/solution/${question.id}`);
        setSolution(res.data.data);
      } catch (err) {
        setError(err.response?.data?.message || 'Could not load the solution. Try again.');
        return;
      } finally {
        setLoading(false);
      }
    }
    setOpen(true);
  };

  return (
    <div className="coach-start">
      <button type="button" className="coach-card" onClick={start} disabled={loading}>
        <VidyaAvatar size={46} />
        <span className="coach-text">
          <strong>How do I solve this? <span className="hindi">कैसे हल करें?</span></strong>
          <small>{loading ? 'Vidya is getting ready…' : 'Vidya will explain it to you, step by step'}</small>
        </span>
        <span className="coach-play" aria-hidden="true"><Play size={17} /></span>
      </button>
      {error && <p className="coach-error" role="alert">{error}</p>}
      {open && solution && (
        <VidyaTutor
          question={{ en: question.question_text_en, hi: question.question_text_hi }}
          hints={solution.hints}
          steps={solution.steps}
          verified={solution.verified}
          closing={reviewing ? AFTER_REVIEW : CLOSING}
          lang={lang}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
