/* Small helpers shared by the written-practice screens. */

/** '2' → { no: 2 }, '12a' → { no: 12, choice: 'a' }, '1B-iv' → { no: 1, part: 'iv' } */
export function parseCode(code) {
  const oneWord = /^1B-(\w+)$/.exec(code);
  if (oneWord) return { no: 1, part: oneWord[1] };
  const m = /^(\d+)([ab])?$/.exec(code);
  return m ? { no: Number(m[1]), choice: m[2] } : { no: code };
}

export function questionLabel(code) {
  const { no, part } = parseCode(code);
  return part ? `Q${no} (${part})` : `Q${no}`;
}

/*
 * One "slot" is one place on the question paper. An either/or pair (12a, 12b)
 * is a single slot, and its better score is the one that counts.
 */
export function toSlots(questions) {
  const slots = new Map();
  for (const q of questions) {
    const { choice } = parseCode(q.code);
    const key = `${q.subject_id}:${q.source}:${choice ? q.code.slice(0, -1) : q.code}`;
    if (!slots.has(key)) slots.set(key, { key, label: questionLabel(q.code), marks: q.marks, subjectId: q.subject_id, choices: [] });
    slots.get(key).choices.push(q);
  }
  return [...slots.values()].map((slot) => {
    const done = slot.choices.filter((c) => c.marks_awarded !== null);
    return { ...slot, awarded: done.length ? Math.max(...done.map((c) => c.marks_awarded)) : null };
  });
}

/** 1.5 → "1½" */
export function marksText(n) {
  const whole = Math.floor(n);
  if (n === whole) return String(n);
  return `${whole || ''}½`;
}

// 75 marks in 3 hours
export const examMinutes = (marks) => Math.max(1, Math.round(marks * 2.4));

export const WORD_LIMIT = { 2: 'about 30 words', 3: 'about 50 words', 4: '70 to 100 words', 5: '100 to 150 words' };
