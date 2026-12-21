/* Reading a solution line aloud with the browser's own voices (no service, no cost). */

export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

// Voices read many maths symbols wrongly or skip them, so they are spelled out first
const WORDS = {
  en: { '²': ' squared', '³': ' cubed', '⁴': ' to the power 4', '√': ' square root of ', '×': ' into ', '÷': ' divided by ', '−': ' minus ', '+': ' plus ', '=': ' equals ', 'Ω': ' ohm', '→': ' gives ' },
  hi: { '²': ' का वर्ग', '³': ' का घन', '⁴': ' की घात 4', '√': ' वर्गमूल ', '×': ' गुणा ', '÷': ' भाग ', '−': ' ऋण ', '+': ' धन ', '=': ' बराबर ', 'Ω': ' ओम', '→': ' से बनता है ' },
};
const SUBSCRIPTS = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₁₀': '10', 'ₙ': ' n' };

export function speakable(text, lang) {
  const words = WORDS[lang];
  return text
    .replace(/₁₀|[₀-₄ₙ]/g, (c) => ` ${SUBSCRIPTS[c]} `)
    .replace(/[²³⁴√×÷−+=Ω→]/g, (c) => words[c])
    .replace(/\s+/g, ' ')
    .trim();
}

export function stopSpeaking() {
  if (canSpeak) window.speechSynthesis.cancel();
}

/** Hindi unless the student has chosen English only */
function utterance(item, pref) {
  const lang = pref === 'en' || !item.hi ? 'en' : 'hi';
  const u = new SpeechSynthesisUtterance(speakable(item[lang] || item.hi, lang));
  u.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
  u.rate = 0.92;
  return u;
}

export function speak(item, pref) {
  if (item) speakAll([item], pref);
}

/** Several lines, queued one by one: browsers can cut a single long utterance off */
export function speakAll(items, pref) {
  if (!canSpeak) return;
  stopSpeaking();
  items.forEach((item) => window.speechSynthesis.speak(utterance(item, pref)));
}
