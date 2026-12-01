import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  ArrowLeft, ArrowRight, ArrowRightLeft, BarChart3, BookOpenCheck, Check, Clock, Flag, Hand, Languages,
  LayoutGrid, Layers, Lightbulb, MousePointer2, MousePointerClick, Play, RotateCcw, Rocket, Send, Sparkles, Type, X,
} from 'lucide-react';
import useExamPrefs from './useExamPrefs';
import './ExamTour.css';

/* ── Demo paper ─────────────────────────────────────────────── */
const SECTIONS = ['Child Development', 'Mathematics'];
const Q_CDP = {
  en: 'Which is the best way for a child to learn a new idea?',
  hi: 'किसी बच्चे के लिए नया विचार सीखने का सबसे अच्छा तरीका कौन-सा है?',
  opts: [
    ['Memorising it without understanding', 'बिना समझे रट लेना'],
    ['Linking it with what the child already knows', 'उसे पहले से ज्ञात बातों से जोड़ना'],
    ['Reading it only once', 'केवल एक बार पढ़ लेना'],
    ['Skipping practice', 'अभ्यास छोड़ देना'],
  ],
};
const Q_MATH = {
  en: 'What is 15% of 200?',
  hi: '200 का 15% कितना है?',
  opts: [['20', '20'], ['30', '30'], ['35', '35'], ['40', '40']],
};
const QUESTIONS = Array.from({ length: 7 }, (_, i) => ({ section: i < 4 ? 0 : 1, ...(i < 4 ? Q_CDP : Q_MATH) }));
const KEYS = ['A', 'B', 'C', 'D'];

const BASE = {
  scene: 'exam', lang: 'both', scale: 1, q: 0, answers: {}, marked: {}, visited: {},
  modal: false, warn: false, saved: 0, swipe: false, filter: 'all', pOpen: false, pAns: null, focus: null,
};

const answer = (q, key) => (s) => ({ answers: { ...s.answers, [q]: key }, saved: s.saved + 1 });

/* Each step: what it teaches, what is highlighted and what the pointer does */
const STEPS = [
  {
    icon: Sparkles, focus: null, actions: [],
    en: ['Welcome! Let us learn the test screen', 'In about one minute you will see every tool you can use during the test. Your timer has not started yet.'],
    hi: ['आइए, टेस्ट स्क्रीन को समझें', 'लगभग एक मिनट में आप टेस्ट के सभी टूल देखेंगे। अभी आपका समय शुरू नहीं हुआ है।'],
  },
  {
    icon: Languages, focus: 'lang',
    actions: [{ t: 'langHi', p: { lang: 'hi' } }, { t: 'langEn', p: { lang: 'en' } }, { t: 'langBoth', p: { lang: 'both' } }],
    en: ['Read in Hindi, English or both', 'Tap हिंदी, English or Both at the top. Your choice is remembered for the next test too.'],
    hi: ['हिंदी, English या दोनों में पढ़ें', 'ऊपर हिंदी, English या Both दबाएँ। आपकी पसंद अगले टेस्ट के लिए भी याद रहेगी।'],
  },
  {
    icon: Type, focus: 'size',
    actions: [{ t: 'sizeUp', p: { scale: 1.15 } }, { t: 'sizeUp', p: { scale: 1.3 } }, { t: 'sizeDown', p: { scale: 1.15 } }],
    en: ['Make the text bigger or smaller', 'Use A+ and A− to change the size of the question and options. Pick what is easy on your eyes.'],
    hi: ['अक्षर बड़े या छोटे करें', 'A+ और A− से प्रश्न और विकल्पों के अक्षर का आकार बदलें। जो आँखों को आरामदायक लगे, वही चुनें।'],
  },
  {
    icon: Clock, focus: 'timer',
    actions: [{ t: 'timer', click: false, wait: 1400 }, { t: 'timer', click: false, p: { warn: true }, wait: 2400 }],
    en: ['Keep an eye on the timer', 'The clock keeps running even if you close the page. It turns orange in the last 5 minutes, and the test submits itself when time is over.'],
    hi: ['टाइमर पर नज़र रखें', 'पेज बंद करने पर भी समय चलता रहता है। आखिरी 5 मिनट में यह नारंगी हो जाता है और समय पूरा होने पर टेस्ट अपने आप जमा हो जाता है।'],
  },
  {
    icon: MousePointerClick, focus: 'card',
    actions: [
      { t: 'optB', p: answer(0, 'B') },
      { t: 'optC', p: answer(0, 'C') },
      { t: 'clear', p: (s) => ({ answers: {}, saved: s.saved + 1 }) },
      { t: 'optB', p: answer(0, 'B') },
    ],
    tip: ['Computer: press A, B, C or D', 'कंप्यूटर पर A, B, C या D दबाएँ'],
    en: ['Choose your answer', 'Tap an option to choose it. Tap another one to change it, or Clear choice to remove it. Every answer is saved at once.'],
    hi: ['अपना उत्तर चुनें', 'विकल्प पर टैप करके उत्तर चुनें। बदलने के लिए दूसरा विकल्प दबाएँ, हटाने के लिए Clear choice। हर उत्तर तुरंत सेव होता है।'],
  },
  {
    icon: Flag, focus: 'flag', init: { answers: { 0: 'B' } },
    actions: [{ t: 'flag', p: { marked: { 0: true } } }, { t: 'pal0', click: false, p: { focus: 'pal0' }, wait: 2000 }],
    tip: ['Computer: press M', 'कंप्यूटर पर M दबाएँ'],
    en: ['Not sure? Mark it for review', 'The question gets an orange dot in the question list, so you can come back to it before you submit.'],
    hi: ['पक्का नहीं? Mark for review करें', 'प्रश्न सूची में उस पर नारंगी बिंदु लग जाता है, ताकि जमा करने से पहले आप उस पर लौट सकें।'],
  },
  {
    icon: Layers, focus: 'tabs', init: { answers: { 0: 'B', 1: 'A' } },
    actions: [{ t: 'tab1', p: { q: 4 } }, { t: 'tab0', p: { q: 2 } }],
    en: ['Move between subjects', 'A test with more than one subject shows a tab for each one. A tab opens the first unanswered question of that subject and shows how many you have done.'],
    hi: ['विषयों के बीच जाएँ', 'एक से ज़्यादा विषय वाले टेस्ट में हर विषय का टैब होता है। टैब दबाने पर उस विषय का पहला बिना उत्तर वाला प्रश्न खुलता है।'],
  },
  {
    icon: LayoutGrid, focus: 'palette',
    init: { answers: { 0: 'B', 1: 'A', 4: 'C' }, visited: { 2: true }, marked: { 1: true }, q: 3 },
    actions: [{ t: 'legend', click: false, p: { focus: 'legend' }, wait: 2600 }, { t: 'pal2', p: { q: 2, focus: 'palette' } }, { t: 'pal5', p: { q: 5 } }],
    en: ['The question list shows your progress', 'Green = answered, red = seen but not answered, orange dot = marked, white = not seen yet. Tap any number to jump to it. On a phone, open the list with the ▦ button.'],
    hi: ['प्रश्न सूची से अपनी प्रगति देखें', 'हरा = उत्तर दिया, लाल = देखा पर उत्तर नहीं दिया, नारंगी बिंदु = मार्क किया, सफ़ेद = अभी नहीं देखा। किसी भी नंबर पर टैप करके वहाँ जाएँ।'],
  },
  {
    icon: ArrowRightLeft, focus: 'footer', init: { answers: { 0: 'B' } },
    actions: [
      { t: 'next', p: { q: 1 } },
      { t: 'next', p: { q: 2 } },
      { t: 'prev', p: { q: 1 } },
      { t: 'card', click: false, p: { swipe: true, focus: 'card' }, wait: 1300 },
      { t: 'card', click: false, p: (s) => ({ swipe: false, q: s.q + 1 }), wait: 1400 },
    ],
    tip: ['Computer: ← and → keys', 'कंप्यूटर पर ← और → बटन'],
    en: ['Previous and Save & next', 'Use the buttons at the bottom to move. Without an answer the button says Skip. On a phone you can also swipe left or right.'],
    hi: ['Previous और Save & next', 'नीचे के बटन से आगे-पीछे जाएँ। उत्तर न चुना हो तो बटन पर Skip लिखा होता है। मोबाइल पर बाएँ-दाएँ स्वाइप भी कर सकते हैं।'],
  },
  {
    icon: Send, focus: 'submit', init: { answers: { 0: 'B', 1: 'A', 2: 'D', 4: 'C', 5: 'B' }, marked: { 2: true }, q: 5 },
    actions: [{ t: 'submit', p: { modal: true, focus: 'modal' }, wait: 2600 }, { t: 'modalBack', p: { modal: false, focus: 'submit' } }],
    en: ['Submit when you are done', 'Before submitting you see how many questions are answered, marked and left. You can still go back and continue.'],
    hi: ['पूरा होने पर Submit करें', 'जमा करने से पहले दिखता है कि कितने प्रश्न हल हुए, मार्क किए और बाकी हैं। आप वापस जाकर जारी भी रख सकते हैं।'],
  },
  {
    icon: BarChart3, focus: 'rHero', init: { scene: 'result' },
    actions: [
      { t: 'rSubjects', click: false, p: { focus: 'rSubjects' }, wait: 1800 },
      { t: 'rWrong', p: { filter: 'wrong', focus: 'rReview' } },
      { t: 'rExpl', click: false, p: { focus: 'rExpl' }, wait: 2200 },
    ],
    en: ['See your result and the answers', 'Right after submitting you get your score, a subject-wise result, and the correct answer with explanation for every question. Open it again any time from My Results → Review.'],
    hi: ['परिणाम और सही उत्तर देखें', 'जमा करते ही स्कोर, विषयवार परिणाम और हर प्रश्न का सही उत्तर व व्याख्या मिलती है। बाद में My Results → Review से फिर देख सकते हैं।'],
  },
  {
    icon: BookOpenCheck, focus: 'pSubject', init: { scene: 'practice' },
    actions: [
      { t: 'pTopic', p: { pOpen: true, focus: 'pQuestion' } },
      { t: 'pOptA', p: { pAns: 'A' }, wait: 2400 },
      { t: 'pWrong', click: false, p: { focus: 'pWrong' }, wait: 2200 },
    ],
    en: ['Practise topic by topic', 'Practice has no timer. Pick a subject or topic and every answer is checked at once. Questions you get wrong wait for you in "Revise your wrong questions".'],
    hi: ['टॉपिक के अनुसार अभ्यास करें', 'Practice में टाइमर नहीं होता। विषय या टॉपिक चुनें, हर उत्तर तुरंत जाँचा जाता है। गलत प्रश्न "Revise your wrong questions" में जमा होते हैं।'],
  },
  {
    icon: Rocket, focus: null, init: { answers: { 0: 'B', 1: 'A', 4: 'C' } }, actions: [], ready: true,
    en: ['You are ready!', 'You can open this guide again from the instructions screen. All the best!'],
    hi: ['आप तैयार हैं!', 'यह गाइड आप निर्देश वाली स्क्रीन से फिर देख सकते हैं। शुभकामनाएँ!'],
  },
];

const LEARNED = [
  [Languages, 'Language'], [Type, 'Text size'], [Clock, 'Timer'], [MousePointerClick, 'Answer'], [Flag, 'Mark'],
  [Layers, 'Subjects'], [LayoutGrid, 'Question list'], [Send, 'Submit'], [BarChart3, 'Review'], [BookOpenCheck, 'Practice'],
];

const MOCK_W = 920;
const MOCK_H = 560;

function Text({ en, hi, lang, className = '' }) {
  return (
    <span className={`tm-bi ${className}`}>
      {lang !== 'hi' && <span>{en}</span>}
      {lang !== 'en' && <span className={lang === 'both' ? 'tm-hi' : ''}>{hi}</span>}
    </span>
  );
}

const clockText = (sec) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

/* ── Animated walkthrough of the test screen ───────────────── */
export default function ExamTour({ onClose, onFinish, finishLabel = 'Start test', startAt = 0 }) {
  const { lang: readLang } = useExamPrefs();
  const [step, setStep] = useState(startAt);
  const [replay, setReplay] = useState(0);
  const [demo, setDemo] = useState(BASE);
  const [cursor, setCursor] = useState({ x: MOCK_W * 0.55, y: MOCK_H * 0.7, show: false });
  const [click, setClick] = useState(0);
  const [ring, setRing] = useState(null);
  const [scale, setScale] = useState(1);
  const [clock, setClock] = useState(29 * 60 + 59);
  const stageRef = useRef(null);
  const mockRef = useRef(null);
  const scaleRef = useRef(1);
  const reg = useRef({});
  const r = (key) => (el) => { reg.current[key] = el; };
  const cur = STEPS[step];
  const last = step === STEPS.length - 1;

  // Fit the demo screen into the space available
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const fit = () => {
      const cs = getComputedStyle(el);
      const w = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const h = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      const s = Math.max(0.2, Math.min(w / MOCK_W, h / MOCK_H, 1.25));
      scaleRef.current = s;
      setScale(s);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const locate = useCallback((key) => {
    const el = reg.current[key];
    const mock = mockRef.current;
    if (!el || !mock) return null;
    const a = el.getBoundingClientRect();
    const m = mock.getBoundingClientRect();
    const s = scaleRef.current || 1;
    return { x: (a.left - m.left) / s, y: (a.top - m.top) / s, w: a.width / s, h: a.height / s };
  }, []);

  // Live clock in the demo timer
  useEffect(() => {
    const id = setInterval(() => setClock((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => { setClock(demo.warn ? 4 * 60 + 59 : 29 * 60 + 59); }, [demo.warn]);

  // Play the pointer script of the current step, then loop it
  useEffect(() => {
    let alive = true;
    const timers = [];
    const sleep = (ms) => new Promise((res) => { timers.push(setTimeout(res, ms)); });
    const run = async () => {
      do {
        setDemo({ ...BASE, ...cur.init });
        await sleep(cur.actions.length ? 1100 : 0);
        for (const a of cur.actions) {
          if (!alive) return;
          const box = locate(a.t);
          if (box) setCursor({ x: box.x + box.w / 2, y: box.y + box.h / 2, show: true });
          await sleep(800);
          if (!alive) return;
          if (a.click !== false) setClick((c) => c + 1);
          if (a.p) setDemo((s) => ({ ...s, ...(typeof a.p === 'function' ? a.p(s) : a.p) }));
          await sleep(a.wait || 1100);
        }
        if (cur.actions.length) {
          setCursor((c) => ({ ...c, show: false }));
          await sleep(1800);
        }
      } while (alive && cur.actions.length);
    };
    setCursor((c) => ({ ...c, show: false }));
    run();
    return () => { alive = false; timers.forEach(clearTimeout); };
  }, [step, replay, cur, locate]);

  // Keep the spotlight on the part being explained
  const focusKey = demo.focus || cur.focus;
  useLayoutEffect(() => {
    const place = () => {
      const box = focusKey ? locate(focusKey) : null;
      setRing((old) => (JSON.stringify(old) === JSON.stringify(box) ? old : box));
    };
    place();
    const id = setTimeout(place, 380);
    return () => clearTimeout(id);
  }, [focusKey, demo, scale, locate]);

  const go = useCallback((n) => setStep(Math.max(0, Math.min(STEPS.length - 1, n))), []);
  const finish = useCallback(() => (onFinish || onClose)(), [onFinish, onClose]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); if (last) finish(); else go(step + 1); }
      else if (e.key === 'ArrowLeft') go(step - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, last, go, finish, onClose]);

  const q = QUESTIONS[demo.q];
  const answered = Object.keys(demo.answers).length;
  const markedCount = Object.values(demo.marked).filter(Boolean).length;
  const status = (i) => {
    if (demo.answers[i]) return 'is-answered';
    if (demo.visited[i] || (i < demo.q)) return 'is-seen';
    return '';
  };
  const Icon = cur.icon;

  return (
    <MotionConfig reducedMotion="user">
      <motion.div className="tour" role="dialog" aria-modal="true" aria-label="How to take the test" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <header className="tour-top">
          <div className="tour-brand">
            <span><Sparkles size={18} /></span>
            <div>
              <strong>How to take the test</strong>
              <small>टेस्ट कैसे दें · {step + 1} / {STEPS.length}</small>
            </div>
          </div>
          <div className="tour-dots" role="tablist" aria-label="Guide steps">
            {STEPS.map((s, i) => (
              <button
                key={s.en[0]}
                type="button"
                role="tab"
                aria-selected={i === step}
                aria-label={`Step ${i + 1}: ${s.en[0]}`}
                className={i === step ? 'active' : i < step ? 'done' : ''}
                onClick={() => go(i)}
              />
            ))}
          </div>
          <button type="button" className="tour-skip" onClick={onClose}>Skip guide <X size={16} /></button>
        </header>

        <div className="tour-body">
          <div className="tour-stage" ref={stageRef}>
            <div className="tour-frame" style={{ width: MOCK_W * scale, height: MOCK_H * scale }}>
              <div className="tm" ref={mockRef} style={{ width: MOCK_W, height: MOCK_H, transform: `scale(${scale})`, '--tm-scale': demo.scale }}>
                {demo.scene === 'exam' && (
                  <ExamScene demo={demo} q={q} r={r} answered={answered} markedCount={markedCount} status={status} clock={clock} />
                )}
                {demo.scene === 'result' && <ResultScene demo={demo} r={r} />}
                {demo.scene === 'practice' && <PracticeScene demo={demo} r={r} />}

                <AnimatePresence>
                  {ring && (
                    <motion.div
                      className="tm-ring"
                      initial={{ opacity: 0, x: ring.x - 8, y: ring.y - 8, width: ring.w + 16, height: ring.h + 16 }}
                      animate={{ opacity: 1, x: ring.x - 8, y: ring.y - 8, width: ring.w + 16, height: ring.h + 16 }}
                      exit={{ opacity: 0 }}
                      transition={{ type: 'spring', stiffness: 170, damping: 24 }}
                    />
                  )}
                </AnimatePresence>

                <motion.div
                  className="tm-cursor"
                  animate={{ x: cursor.x, y: cursor.y, opacity: cursor.show ? 1 : 0 }}
                  transition={{ x: { type: 'spring', stiffness: 90, damping: 18 }, y: { type: 'spring', stiffness: 90, damping: 18 }, opacity: { duration: 0.25 } }}
                >
                  <AnimatePresence>
                    {click > 0 && (
                      <motion.span
                        key={click}
                        className="tm-click"
                        initial={{ scale: 0.2, opacity: 0.7 }}
                        animate={{ scale: 2.6, opacity: 0 }}
                        transition={{ duration: 0.6, ease: 'easeOut' }}
                      />
                    )}
                  </AnimatePresence>
                  <motion.span key={`p${click}`} initial={{ scale: 0.8 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 14 }}>
                    <MousePointer2 size={30} fill="#1E1B4B" color="#FFFFFF" strokeWidth={1.6} />
                  </motion.span>
                </motion.div>
              </div>
            </div>
          </div>

          <aside className="tour-panel">
            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                className="tour-copy"
                initial={{ opacity: 0, x: 28 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -28 }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              >
                <motion.span
                  className="tour-icon"
                  initial={{ scale: 0.4, rotate: -25 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 16, delay: 0.08 }}
                >
                  <Icon size={26} />
                </motion.span>
                {readLang !== 'hi' && <h2>{cur.en[0]}</h2>}
                {readLang !== 'en' && <h2 className={readLang === 'both' ? 'tour-hi-title' : ''}>{cur.hi[0]}</h2>}
                {readLang !== 'hi' && <p>{cur.en[1]}</p>}
                {readLang !== 'en' && <p className="tour-hi">{cur.hi[1]}</p>}
                {cur.tip && (
                  <div className="tour-tip"><Lightbulb size={16} /> {readLang === 'hi' ? cur.tip[1] : cur.tip[0]}</div>
                )}
                {cur.ready && (
                  <ul className="tour-learned">
                    {LEARNED.map(([LIcon, label], i) => (
                      <motion.li key={label} initial={{ opacity: 0, y: 10, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.15 + i * 0.06 }}>
                        <Check size={14} /> <LIcon size={14} /> {label}
                      </motion.li>
                    ))}
                  </ul>
                )}
              </motion.div>
            </AnimatePresence>

            <div className="tour-nav">
              <button type="button" className="btn btn-secondary" onClick={() => go(step - 1)} disabled={step === 0}>
                <ArrowLeft size={16} /> Back
              </button>
              {cur.actions.length > 0 && (
                <button type="button" className="btn btn-ghost tour-replay" onClick={() => setReplay((n) => n + 1)} title="Play again" aria-label="Play this step again">
                  <RotateCcw size={16} />
                </button>
              )}
              {last ? (
                <button type="button" className="btn btn-primary tour-next" onClick={finish}>
                  <Play size={16} /> {finishLabel}
                </button>
              ) : (
                <button type="button" className="btn btn-primary tour-next" onClick={() => go(step + 1)}>
                  {step === 0 ? 'Show me' : 'Next'} <ArrowRight size={16} />
                </button>
              )}
            </div>
          </aside>
        </div>
      </motion.div>
    </MotionConfig>
  );
}

/* ── Scenes drawn inside the demo screen ─────────────────── */
function ExamScene({ demo, q, r, answered, markedCount, status, clock }) {
  const lang = demo.lang;
  const sectionDone = (s) => QUESTIONS.filter((x, i) => x.section === s && demo.answers[i]).length;
  const sectionTotal = (s) => QUESTIONS.filter((x) => x.section === s).length;
  const chosen = demo.answers[demo.q];
  return (
    <>
      <div className="tm-header">
        <div className="tm-heading">
          <strong>CTET Paper 1 · Mock test</strong>
          <small>
            {answered} of 7 answered ·{' '}
            <motion.span key={demo.saved} className="tm-saved" initial={{ scale: 1.35, color: '#059669' }} animate={{ scale: 1 }}>
              <Check size={12} /> Saved
            </motion.span>
          </small>
        </div>
        <div className="tm-tools">
          <div className="tm-seg" ref={r('lang')}>
            {[['hi', 'हिंदी', 'langHi'], ['en', 'English', 'langEn'], ['both', 'Both', 'langBoth']].map(([id, label, key]) => (
              <span key={id} ref={r(key)} className={lang === id ? 'active' : ''}>
                {lang === id && <motion.i layoutId="tm-lang" className="tm-pill" />}
                <b>{label}</b>
              </span>
            ))}
          </div>
          <div className="tm-seg" ref={r('size')}>
            <span ref={r('sizeDown')}><b>A−</b></span>
            <span ref={r('sizeUp')}><b>A+</b></span>
          </div>
          <motion.div
            ref={r('timer')}
            className={`tm-timer ${demo.warn ? 'is-warn' : ''}`}
            animate={demo.warn ? { scale: [1, 1.08, 1] } : { scale: 1 }}
            transition={{ duration: 0.9, repeat: demo.warn ? Infinity : 0 }}
          >
            <Clock size={16} /> <strong>{clockText(clock)}</strong>
          </motion.div>
          <span className="tm-submit" ref={r('submit')}><Send size={14} /> Submit</span>
        </div>
        <motion.div className="tm-progress" animate={{ width: `${(answered / 7) * 100}%` }} />
      </div>

      <div className="tm-body">
        <div className="tm-main">
          <div className="tm-tabs" ref={r('tabs')}>
            {SECTIONS.map((name, s) => (
              <span key={name} ref={r(`tab${s}`)} className={q.section === s ? 'active' : ''}>
                {name} <em>{sectionDone(s)}/{sectionTotal(s)}</em>
              </span>
            ))}
          </div>

          <div className="tm-scroll">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={demo.q}
                ref={r('card')}
                className={`tm-card ${demo.marked[demo.q] ? 'is-marked' : ''}`}
                initial={{ opacity: 0, x: 40 }}
                animate={{ opacity: 1, x: demo.swipe ? -70 : 0, rotate: demo.swipe ? -2 : 0 }}
                exit={{ opacity: 0, x: -60 }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
              >
                <div className="tm-meta">
                  <span className="tm-qno">Question {demo.q + 1} <em>/ 7</em></span>
                  <span className="tm-marks">+1 mark</span>
                  <span ref={r('flag')} className={`tm-flag ${demo.marked[demo.q] ? 'active' : ''}`}>
                    <Flag size={13} fill={demo.marked[demo.q] ? 'currentColor' : 'none'} /> {demo.marked[demo.q] ? 'Marked' : 'Mark for review'}
                  </span>
                </div>
                <Text className="tm-question" en={q.en} hi={q.hi} lang={lang} />
                <div className="tm-options">
                  {q.opts.map(([en, hi], i) => {
                    const key = KEYS[i];
                    const on = chosen === key;
                    return (
                      <motion.div key={key} ref={r(`opt${key}`)} className={`tm-option ${on ? 'selected' : ''}`} animate={on ? { scale: [1, 0.97, 1] } : { scale: 1 }}>
                        <span className="tm-key">{key}</span>
                        <Text className="tm-otext" en={en} hi={en === hi ? '' : hi} lang={en === hi ? 'en' : lang} />
                        <span className="tm-check">{on && <motion.span initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }}><Check size={13} strokeWidth={3} /></motion.span>}</span>
                      </motion.div>
                    );
                  })}
                </div>
              </motion.div>
            </AnimatePresence>
            <AnimatePresence>
              {demo.swipe && (
                <motion.div className="tm-hand" initial={{ opacity: 0, x: 120 }} animate={{ opacity: 1, x: -110 }} exit={{ opacity: 0 }} transition={{ duration: 1.1, ease: 'easeInOut' }}>
                  <Hand size={44} /> <span>Swipe</span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="tm-footer" ref={r('footer')}>
            <span ref={r('clear')} className="tm-btn ghost">Clear choice</span>
            <span className="tm-nav">
              <span ref={r('prev')} className="tm-btn"><ArrowLeft size={13} /> Previous</span>
              <span ref={r('next')} className="tm-btn primary">{chosen ? 'Save & next' : 'Skip'} <ArrowRight size={13} /></span>
            </span>
          </div>
        </div>

        <aside className="tm-palette" ref={r('palette')}>
          <strong>Questions</strong>
          <div className="tm-counts">
            <span className="is-answered"><b>{answered}</b>Answered</span>
            <span className="is-marked"><b>{markedCount}</b>Marked</span>
            <span><b>{7 - answered}</b>Left</span>
          </div>
          {SECTIONS.map((name, s) => (
            <div key={name}>
              <small>{name}</small>
              <div className="tm-grid">
                {QUESTIONS.map((x, i) => (x.section === s ? (
                  <span
                    key={i}
                    ref={r(`pal${i}`)}
                    className={`tm-num ${status(i)} ${demo.marked[i] ? 'is-marked' : ''} ${i === demo.q ? 'is-current' : ''}`}
                  >
                    {i + 1}
                  </span>
                ) : null))}
              </div>
            </div>
          ))}
          <div className="tm-legend" ref={r('legend')}>
            <span><i className="tm-num is-answered" /> Answered</span>
            <span><i className="tm-num is-seen" /> Skipped</span>
            <span><i className="tm-num is-marked" /> Marked</span>
            <span><i className="tm-num" /> Not seen</span>
          </div>
        </aside>
      </div>

      <AnimatePresence>
        {demo.modal && (
          <motion.div className="tm-modal-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="tm-modal" ref={r('modal')} initial={{ scale: 0.85, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0 }}>
              <strong>Submit your test?</strong>
              <small>You still have {7 - answered} unanswered question(s).</small>
              <div className="tm-counts">
                <span className="is-answered"><b>{answered}</b>Answered</span>
                <span className="is-marked"><b>{markedCount}</b>Marked</span>
                <span><b>{7 - answered}</b>Unanswered</span>
              </div>
              <div className="tm-modal-actions">
                <span ref={r('modalBack')} className="tm-btn">Continue test</span>
                <span className="tm-btn primary">Yes, submit</span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function ResultScene({ demo, r }) {
  const rows = [
    { n: 1, ok: true, en: Q_CDP.en, hi: Q_CDP.hi, your: 'B', right: 'B' },
    { n: 5, ok: false, en: Q_MATH.en, hi: Q_MATH.hi, your: 'A', right: 'B' },
  ].filter((x) => demo.filter === 'all' || !x.ok);
  return (
    <div className="tm-page">
      <motion.div className="tm-hero" ref={r('rHero')} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <div>
          <small>TEST SUBMITTED · CTET PAPER 1</small>
          <strong>Great work!</strong>
          <p>A little more revision and you will master it.</p>
        </div>
        <div className="tm-ring-score">
          <svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" className="track" /><motion.circle cx="18" cy="18" r="15" className="fill" initial={{ pathLength: 0 }} animate={{ pathLength: 0.71 }} transition={{ duration: 1.2 }} /></svg>
          <b>71%</b>
        </div>
      </motion.div>
      <div className="tm-subjects" ref={r('rSubjects')}>
        {[['Child Development', 3, 4], ['Mathematics', 2, 3]].map(([name, ok, all]) => (
          <div key={name}>
            <span>{name}<b>{ok}/{all}</b></span>
            <i><motion.em initial={{ width: 0 }} animate={{ width: `${(ok / all) * 100}%` }} transition={{ duration: 1, delay: 0.3 }} /></i>
          </div>
        ))}
      </div>
      <div className="tm-review" ref={r('rReview')}>
        <div className="tm-filters">
          <span className={demo.filter === 'all' ? 'active' : ''}>All 7</span>
          <span ref={r('rWrong')} className={demo.filter === 'wrong' ? 'active' : ''}>Wrong 2</span>
          <span>Skipped 0</span>
          <span>Correct 5</span>
        </div>
        <AnimatePresence initial={false}>
          {rows.map((x) => (
            <motion.div key={x.n} layout className={`tm-ritem ${x.ok ? 'ok' : 'bad'}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }}>
              <b>Q{x.n} · {x.ok ? 'Correct' : 'Wrong'}</b>
              <Text className="tm-rq" en={x.en} hi={x.hi} lang="both" />
              <div className="tm-ropts">
                {!x.ok && <span className="bad">{x.your} · Your answer</span>}
                <span className="ok">{x.right} · Correct answer</span>
              </div>
              {!x.ok && (
                <div className="tm-expl" ref={r('rExpl')}>
                  <Lightbulb size={14} /> 10% of 200 = 20 and 5% = 10, so 15% = 30. · 200 का 10% = 20 और 5% = 10, इसलिए 15% = 30।
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

function PracticeScene({ demo, r }) {
  const correct = 'B';
  return (
    <div className="tm-page tm-practice">
      <div className="tm-pcol">
        <motion.div className="tm-wrong" ref={r('pWrong')} animate={demo.pAns ? { scale: [1, 1.04, 1] } : {}} transition={{ delay: 0.4 }}>
          <RotateCcw size={22} />
          <div>
            <strong>Revise your wrong questions</strong>
            <small>{demo.pAns && demo.pAns !== correct ? 4 : 3} questions to fix. Answer one correctly and it leaves this list.</small>
          </div>
        </motion.div>
        <div className="tm-subject" ref={r('pSubject')}>
          <strong>Mathematics <em>362 questions</em></strong>
          <i><em style={{ width: '18%' }} /></i>
          <div className="tm-chips">
            <span ref={r('pTopic')} className={demo.pOpen ? 'active' : ''}>Percentage <b>40</b></span>
            <span>Fractions <b>35</b></span>
            <span>Geometry <b>52</b></span>
            <span>Number system <b>61</b></span>
          </div>
        </div>
      </div>
      <div className="tm-pcol">
        <AnimatePresence>
          {demo.pOpen ? (
            <motion.div key="q" className="tm-pq" ref={r('pQuestion')} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }}>
              <small>Percentage · No timer</small>
              <Text className="tm-question" en={Q_MATH.en} hi={Q_MATH.hi} lang="both" />
              <div className="tm-options one">
                {Q_MATH.opts.map(([text], i) => {
                  const key = KEYS[i];
                  const tone = demo.pAns ? (key === correct ? 'is-correct' : key === demo.pAns ? 'is-wrong' : '') : '';
                  return (
                    <div key={key} ref={r(`pOpt${key}`)} className={`tm-option ${tone}`}>
                      <span className="tm-key">{key}</span><span className="tm-otext">{text}</span>
                    </div>
                  );
                })}
              </div>
              {demo.pAns && (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                  <div className="tm-verdict"><X size={15} /> Not quite. The correct answer is B.</div>
                  <div className="tm-expl"><Lightbulb size={14} /> 10% of 200 = 20, 5% = 10, so 15% = 30.</div>
                </motion.div>
              )}
            </motion.div>
          ) : (
            <motion.div key="hint" className="tm-phint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <BookOpenCheck size={34} />
              <span>Pick a topic to start</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
