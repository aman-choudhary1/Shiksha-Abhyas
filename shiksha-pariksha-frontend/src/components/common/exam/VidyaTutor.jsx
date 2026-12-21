import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { Pause, Play, RotateCcw, SkipBack, SkipForward, Volume2, VolumeX, X, ArrowRight } from 'lucide-react';
import { narrate, pickVoice, stopSpeaking } from './speak';
import VidyaAvatar from './VidyaAvatar';
import './VidyaTutor.css';

const RATES = [0.85, 1, 1.2];
const T = (en, hi) => ({ en, hi });

/* What Vidya says around the stored lines, so it sounds like a lesson and not a list */
function buildScript({ question, hints, steps, closing }) {
  const concept = steps.filter((s) => s.kind === 'concept');
  const tips = steps.filter((s) => s.kind === 'tip');
  const working = steps.filter((s) => s.kind !== 'concept' && s.kind !== 'tip');
  return [
    { kind: 'ask', label: T('The question', 'सवाल'), lead: T('Let us solve this together. Listen to the question.', 'चलिए, इसे साथ में हल करते हैं। पहले सवाल ध्यान से सुनिए।'), ...question },
    ...hints.map((h, i) => ({
      ...h,
      kind: 'hint',
      label: T(hints.length > 1 ? `Hint ${i + 1}` : 'Hint', hints.length > 1 ? `संकेत ${i + 1}` : 'संकेत'),
      lead: i ? T('One more clue.', 'एक और इशारा।') : T('Here is a clue.', 'एक इशारा देती हूँ।'),
    })),
    { kind: 'turn', label: T('Your turn', 'आपकी बारी'), lead: T('', ''), ...T('Now you try. Think for a moment, or work it out in your notebook. When you are ready, we will solve it.', 'अब आप कोशिश कीजिए। थोड़ा सोचिए या कॉपी में हल कीजिए। तैयार हों तो साथ में हल करेंगे।') },
    ...concept.map((c) => ({ ...c, label: T('The idea', 'मूल बात'), lead: T('First understand the idea.', 'पहले इसकी मूल बात समझिए।') })),
    ...working.map((s, i) => ({
      ...s,
      kind: 'step',
      label: T(`Step ${i + 1}`, `चरण ${i + 1}`),
      lead: i === 0 ? T('Now let us solve it.', 'अब हल करते हैं।') : i === working.length - 1 ? T('And finally.', 'और आख़िर में।') : T('Next.', 'इसके बाद।'),
    })),
    ...tips.map((t) => ({ ...t, label: T('Remember', 'याद रखिए'), lead: T('One thing to remember.', 'एक बात याद रखिए।') })),
    { kind: 'end', label: T('Done', 'बस हो गया'), lead: T('', ''), ...closing },
  ];
}

/* The words light up as they are spoken */
function Spoken({ text, progress }) {
  const words = text.split(' ');
  let seen = 0;
  return words.map((w, i) => {
    const lit = progress * text.length >= seen;
    seen += w.length + 1;
    return <span key={i} className={lit ? 'is-lit' : ''}>{w} </span>;
  });
}

/* What she says first ("Now let us solve it") and then the line itself, lit in turn */
function Speaking({ lead, body, progress }) {
  const whole = lead ? lead.length + 1 + body.length : body.length;
  const said = progress * whole;
  return (
    <>
      {lead && <p className="vt-lead"><Spoken text={lead} progress={said / lead.length} /></p>}
      <p><Spoken text={body} progress={(said - (whole - body.length)) / body.length} /></p>
    </>
  );
}

export default function VidyaTutor({ question, hints, steps, closing, verified, lang: pref, onClose }) {
  const [lang, setLang] = useState(pref === 'en' ? 'en' : 'hi');
  const [muted, setMuted] = useState(() => localStorage.getItem('sp_tutor_muted') === 'yes');
  const [rate, setRate] = useState(() => Number(localStorage.getItem('sp_tutor_rate')) || 1);
  const [index, setIndex] = useState(0);
  const [reached, setReached] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [take, setTake] = useState(0); // bumped to say the same line again
  const [progress, setProgress] = useState(0);
  const [, setVoicesReady] = useState(0);
  const lineRef = useRef(null);
  const boxRef = useRef(null);
  const gap = useRef(null);

  const script = useMemo(() => buildScript({ question, hints, steps, closing }), [question, hints, steps, closing]);
  const last = script.length - 1;
  const item = script[index];
  const text = (o) => o[lang] || o.hi || o.en || '';
  const noVoice = pickVoice(lang) === null;

  const go = useCallback((i, play = true) => {
    clearTimeout(gap.current);
    const to = Math.max(0, Math.min(i, last));
    setIndex(to);
    setReached((r) => Math.max(r, to));
    setProgress(0);
    setPlaying(play);
    setTake((t) => t + 1);
  }, [last]);

  useEffect(() => {
    if (!playing) return undefined;
    const lead = text(item.lead);
    const body = text(item);
    const whole = lead ? `${lead} ${body}` : body;
    const stop = narrate(whole, {
      lang,
      rate,
      muted,
      onProgress: setProgress,
      onEnd: () => {
        // wait for the student at their turn and at the end
        if (item.kind === 'turn' || index === last) setPlaying(false);
        else gap.current = setTimeout(() => go(index + 1), 550);
      },
    });
    return () => { clearTimeout(gap.current); stop(); };
  }, [index, take, playing, lang, rate, muted]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const synth = window.speechSynthesis;
    const ready = () => setVoicesReady((n) => n + 1);
    synth?.addEventListener?.('voiceschanged', ready);
    boxRef.current?.focus();
    return () => { synth?.removeEventListener?.('voiceschanged', ready); stopSpeaking(); };
  }, []);

  useEffect(() => { lineRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [index]);

  const close = () => onClose(script.slice(0, reached + 1).some((s) => s.kind === 'step'));

  const toggle = () => {
    if (playing) { setPlaying(false); setProgress(0); } else if (index === last) go(0); else go(progress >= 1 ? index + 1 : index);
  };

  const onKey = (e) => {
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') go(index + 1);
    else if (e.key === 'ArrowLeft') go(index - 1);
    else if (e.key === ' ' && e.target === boxRef.current) { e.preventDefault(); toggle(); }
  };

  const mute = () => {
    localStorage.setItem('sp_tutor_muted', muted ? 'no' : 'yes');
    setMuted(!muted);
  };
  const faster = () => {
    const next = RATES[(RATES.indexOf(rate) + 1) % RATES.length];
    localStorage.setItem('sp_tutor_rate', String(next));
    setRate(next);
  };

  const speaking = playing && !muted && !noVoice;
  const waiting = !playing && item.kind === 'turn';
  const status = waiting ? T('Waiting for you', 'आपका इंतज़ार')
    : speaking ? T('Explaining', 'समझा रही हूँ')
      : playing ? T('Writing', 'लिख रही हूँ')
        : index === last ? T('Lesson over', 'पाठ पूरा') : T('Paused', 'रुकी हुई');

  return createPortal(
    <div className="vt" role="dialog" aria-modal="true" aria-label="Vidya explains this question" tabIndex={-1} ref={boxRef} onKeyDown={onKey}>
      <motion.div className="vt-room" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
        <header className="vt-head">
          <strong>Vidya <span className="hindi">विद्या</span></strong>
          <div className="vt-lang" role="group" aria-label="Language">
            {[['hi', 'हिंदी'], ['en', 'English']].map(([id, name]) => (
              <button key={id} type="button" className={lang === id ? 'active' : ''} aria-pressed={lang === id} onClick={() => { setLang(id); go(index); }}>{name}</button>
            ))}
          </div>
          <button type="button" className="vt-close" onClick={close} aria-label="Close and go back to the question"><X size={20} /></button>
        </header>

        <div className="vt-body">
          <div className="vt-stage">
            <div className={`vt-orb ${speaking ? 'is-speaking' : ''}`}>
              <i /><i /><i />
              <VidyaAvatar size={92} />
            </div>
            <div className={`vt-wave ${speaking ? 'is-on' : ''}`} aria-hidden="true">
              {Array.from({ length: 13 }, (_, i) => <b key={i} style={{ animationDelay: `${(i % 5) * 0.11}s` }} />)}
            </div>
            <p className="vt-status">{text(status)}</p>
            {noVoice && <p className="vt-warn">{lang === 'hi' ? 'इस डिवाइस पर हिंदी आवाज़ नहीं है, इसलिए साथ-साथ पढ़िए।' : 'This device has no English voice, so read along.'}</p>}
          </div>

          <ol className="vt-board" aria-live="polite">
            {script.slice(0, reached + 1).map((s, i) => (
              <li key={i} ref={i === index ? lineRef : null} className={`vt-line is-${s.kind} ${i === index ? 'is-now' : ''}`}>
                <button type="button" onClick={() => go(i)} aria-label={`Hear ${s.label.en} again`}>
                  <small>{text(s.label)}</small>
                  {i === index && playing ? <Speaking lead={text(s.lead)} body={text(s)} progress={progress} /> : <p>{text(s)}</p>}
                </button>
                {i === index && waiting && (
                  <div className="vt-turn">
                    <button type="button" className="vt-go" onClick={() => go(index + 1)}>
                      {lang === 'hi' ? 'हल समझाइए' : 'Solve it with me'} <ArrowRight size={16} />
                    </button>
                    <button type="button" className="vt-self" onClick={close}>{lang === 'hi' ? 'मैं खुद करूँगा/करूँगी' : 'I will try it myself'}</button>
                  </div>
                )}
              </li>
            ))}
          </ol>
        </div>

        <footer className="vt-controls">
          <div className="vt-dots" aria-hidden="true">
            {script.map((s, i) => <i key={i} className={`${i <= reached ? 'is-seen' : ''} ${i === index ? 'is-now' : ''}`} />)}
          </div>
          <div className="vt-buttons">
            <button type="button" className="vt-small" onClick={faster} title="Speed">{rate}×</button>
            <button type="button" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous line"><SkipBack size={19} /></button>
            <button type="button" className="vt-play" onClick={toggle} aria-label={playing ? 'Pause' : index === last ? 'Play again' : 'Play'}>
              {playing ? <Pause size={24} /> : index === last ? <RotateCcw size={22} /> : <Play size={24} />}
            </button>
            <button type="button" onClick={() => go(index + 1)} disabled={index === last} aria-label="Next line"><SkipForward size={19} /></button>
            <button type="button" className="vt-small" onClick={mute} aria-pressed={muted} aria-label={muted ? 'Turn sound on' : 'Turn sound off'}>
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
          </div>
          {!verified && <p className="vt-note">{lang === 'hi' ? 'इस हल को अभी किसी शिक्षक ने नहीं जाँचा है।' : 'A teacher has not checked this solution yet.'}</p>}
        </footer>
      </motion.div>
    </div>,
    document.body,
  );
}
