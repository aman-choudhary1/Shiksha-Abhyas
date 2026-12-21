/* Reading a solution line aloud with the browser's own voices (no service, no cost). */

export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

// Voices read many maths symbols wrongly or skip them, so they are spelled out first
const WORDS = {
  en: { '²': ' squared', '³': ' cubed', '⁴': ' to the power 4', '√': ' square root of ', '×': ' into ', '÷': ' divided by ', '−': ' minus ', '+': ' plus ', '=': ' equals ', 'Ω': ' ohm', '→': ' gives ', '⇒': ' so ', 'θ': ' theta ', 'π': ' pi ', '°': ' degree ', '½': ' half ', '⅓': ' one third ', '≈': ' is about ', '∠': ' angle ', '△': ' triangle ', '∥': ' parallel to ', '⊥': ' perpendicular to ' },
  hi: { '²': ' का वर्ग', '³': ' का घन', '⁴': ' की घात 4', '√': ' वर्गमूल ', '×': ' गुणा ', '÷': ' भाग ', '−': ' ऋण ', '+': ' धन ', '=': ' बराबर ', 'Ω': ' ओम', '→': ' से बनता है ', '⇒': ' इसलिए ', 'θ': ' थीटा ', 'π': ' पाई ', '°': ' डिग्री ', '½': ' आधा ', '⅓': ' एक तिहाई ', '≈': ' लगभग ', '∠': ' कोण ', '△': ' त्रिभुज ', '∥': ' समांतर ', '⊥': ' लंब ' },
};
const SUBSCRIPTS = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₁₀': '10', 'ₙ': ' n' };

export function speakable(text, lang) {
  const words = WORDS[lang];
  return text
    .replace(/₁₀|[₀-₄ₙ]/g, (c) => ` ${SUBSCRIPTS[c]} `)
    .replace(/[²³⁴√×÷−+=Ω→⇒θπ°½⅓≈∠△∥⊥]/g, (c) => words[c])
    .replace(/\s+/g, ' ')
    .trim();
}

export function stopSpeaking() {
  if (canSpeak) window.speechSynthesis.cancel();
}

/*
 * Devices ship voices of very different quality. The natural online ones are
 * preferred, then Google's, then whatever Indian voice exists.
 */
const score = (v, lang) => {
  const code = v.lang.replace('_', '-').toLowerCase();
  if (!code.startsWith(lang)) return 0;
  let n = 1;
  if (code.endsWith('-in')) n += 8;
  if (/natural|neural/i.test(v.name)) n += 6;
  else if (/online|google/i.test(v.name)) n += 4;
  if (/swara|neerja|heera|kalpana|lekha|veena/i.test(v.name)) n += 2;
  return n;
};

/** The best voice for 'hi' or 'en': null if there is none, undefined if the list is not ready */
export function pickVoice(lang) {
  if (!canSpeak) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return undefined;
  const best = [...voices].sort((a, b) => score(b, lang) - score(a, lang))[0];
  return score(best, lang) ? best : null;
}
// some browsers only start loading voices when first asked
if (canSpeak) window.speechSynthesis.getVoices();

function utterance(text, lang, rate) {
  const u = new SpeechSynthesisUtterance(speakable(text, lang));
  const voice = pickVoice(lang);
  if (voice) u.voice = voice;
  u.lang = voice?.lang || (lang === 'hi' ? 'hi-IN' : 'en-IN');
  u.rate = rate;
  u.pitch = 1.02; // same pace and pitch as the attendance assistant
  return u;
}

/*
 * Says one passage and reports how far it has got (0 to 1), then that it ended.
 * Without sound it keeps a reading pace instead. Returns a function that stops it.
 */
export function narrate(text, { lang, rate = 1, muted = false, onProgress, onEnd }) {
  const audible = !muted && canSpeak && pickVoice(lang) !== null;
  const expected = Math.max(1600, (text.length * (lang === 'hi' ? 85 : 68)) / rate);
  let over = false;
  let exact = false; // true once the voice itself reports word positions
  let tick;
  let guard;
  let start;

  const stop = () => {
    over = true;
    clearTimeout(start);
    clearTimeout(guard);
    clearInterval(tick);
    if (audible) stopSpeaking();
  };
  const finish = () => {
    if (over) return;
    over = true;
    clearTimeout(guard);
    clearInterval(tick);
    onProgress?.(1);
    onEnd?.();
  };
  const pace = () => {
    if (tick || over) return;
    const from = Date.now();
    tick = setInterval(() => {
      if (!exact) onProgress?.(Math.min(0.97, (Date.now() - from) / expected));
      if (!audible && Date.now() - from >= expected) finish();
    }, 90);
  };

  // a short gap: Chrome can drop speech queued right after a cancel
  start = setTimeout(() => {
    if (!audible) { pace(); return; }
    stopSpeaking();
    const u = utterance(text, lang, rate);
    u.onstart = pace;
    u.onboundary = (e) => { exact = true; if (!over) onProgress?.(e.charIndex / u.text.length); };
    u.onend = finish;
    u.onerror = (e) => { if (e.error !== 'canceled' && e.error !== 'interrupted') finish(); };
    window.speechSynthesis.speak(u);
    start = setTimeout(pace, 1500); // some voices never say that they have started
    guard = setTimeout(finish, expected * 2 + 5000); // in case the browser never reports the end
  }, 80);

  return stop;
}

/** Hindi unless the student has chosen English only */
const spokenLang = (item, pref) => (pref === 'en' || !item.hi ? 'en' : 'hi');

export function speak(item, pref) {
  if (item) speakAll([item], pref);
}

/** Several lines, queued one by one: browsers can cut a single long utterance off */
export function speakAll(items, pref) {
  if (!canSpeak) return;
  stopSpeaking();
  items.forEach((item) => {
    const lang = spokenLang(item, pref);
    window.speechSynthesis.speak(utterance(item[lang] || item.hi, lang, 1));
  });
}
