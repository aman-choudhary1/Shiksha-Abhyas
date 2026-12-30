import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { AlertOctagon, Expand, ShieldAlert, WifiOff } from 'lucide-react';
import './strict.css';

const WHAT = {
  left_fullscreen: { en: 'You left full screen.', hi: 'आप पूरी स्क्रीन से बाहर निकले।' },
  left_window: { en: 'You left the exam window.', hi: 'आप परीक्षा की विंडो से बाहर गए।' },
  reload: { en: 'The exam page was closed or reloaded.', hi: 'परीक्षा का पेज बंद या रीलोड हुआ।' },
  not_fullscreen: { en: 'The exam runs in full screen.', hi: 'परीक्षा पूरी स्क्रीन पर ही चलेगी।' },
};

/* Covers the paper after the learner leaves; the clock keeps running underneath */
export default function StrictLock({ lock, warnings, limit, timeText, online, onResume }) {
  const reduce = useReducedMotion();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const btn = useRef(null);
  useEffect(() => { btn.current?.focus(); }, []);

  const what = WHAT[lock.type] || WHAT.left_window;
  const isWarning = Boolean(lock.warn);
  const left = Math.max(0, limit - warnings);
  const last = isWarning && left === 1;

  const back = async () => {
    setBusy(true);
    const ok = await onResume();
    setBusy(false);
    setFailed(!ok);
  };

  return (
    <motion.div
      className={`sx-lock ${last ? 'is-last' : ''} ${isWarning ? '' : 'is-info'}`}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="sx-lock-title"
      aria-describedby="sx-lock-text"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className="sx-lock-card"
        initial={reduce ? false : { scale: 0.9, y: 20 }}
        animate={reduce ? { scale: 1, y: 0 } : { scale: 1, y: 0, x: isWarning ? [0, -10, 10, -6, 6, 0] : 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      >
        <span className="sx-lock-icon" aria-hidden="true">
          {isWarning ? (last ? <AlertOctagon size={34} /> : <ShieldAlert size={34} />) : <Expand size={30} />}
        </span>

        {isWarning ? (
          <>
            <p className="sx-lock-kicker">Warning {Math.min(warnings, limit)} of {limit} · चेतावनी</p>
            <h2 id="sx-lock-title">{what.en}</h2>
            <p id="sx-lock-text">
              {last
                ? 'This is your last warning. If you leave the exam once more, your paper will be submitted.'
                : `If you leave the exam ${left} more time${left > 1 ? 's' : ''}, your paper will be submitted.`}
              <small className="hindi">
                {what.hi} {last ? 'यह आख़िरी चेतावनी है। एक बार और बाहर गए तो पेपर जमा हो जाएगा।' : `${left} बार और बाहर गए तो पेपर जमा हो जाएगा।`}
              </small>
            </p>
            <div className="sx-lock-pips" aria-hidden="true">
              {Array.from({ length: limit }, (_, i) => (
                <motion.i
                  key={i}
                  className={i < warnings ? 'is-on' : ''}
                  initial={reduce || i !== warnings - 1 ? false : { scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.25, type: 'spring', stiffness: 400, damping: 14 }}
                />
              ))}
            </div>
          </>
        ) : (
          <>
            <h2 id="sx-lock-title">{what.en}</h2>
            <p id="sx-lock-text">
              Go back to full screen to see the paper.
              <small className="hindi">{what.hi} पेपर देखने के लिए पूरी स्क्रीन पर लौटें।</small>
            </p>
          </>
        )}

        <div className="sx-lock-time" role="timer" aria-label={`Time left ${timeText}`}>
          <span>Time is still running</span>
          <strong>{timeText}</strong>
        </div>

        {!online && (
          <p className="sx-lock-offline"><WifiOff size={15} /> No internet. Your answers will be sent when it comes back.</p>
        )}

        <button ref={btn} type="button" className="sx-start sx-lock-btn" onClick={back} disabled={busy}>
          <Expand size={17} /> {busy ? 'Opening…' : 'Return to the exam'}
        </button>
        {failed && <p className="sx-lock-fail" role="status">Full screen was not allowed. Press the button again.</p>}
      </motion.div>
    </motion.div>
  );
}
