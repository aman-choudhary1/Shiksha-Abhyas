/**
 * Reading-comprehension questions arrive as one long string:
 *   "Passage: Read the following passage ... Que. No. 61-69. Passage - 'A' <text> Question: <q>"
 * splitPassage() pulls that apart into { instruction, title, passage, question } so the exam can show
 * the passage in its own reading pane. Returns null for anything that is not a passage question.
 */

const STARTS_LIKE_PASSAGE = /^\s*(passage\s*[:-]|directions?\b|read the\b|\[(passage|poem)\])/i;
const HAS_BLOCK_TAG = /\[(passage|poem)\]/i;

// A sentence end that is not an abbreviation such as "Que. No." / "Q. Nos." / "etc."
const SENTENCE_END = /(?<!\b(?:Que|Q|No|Nos|Qs|etc|Mr|Mrs|Dr|St|vs|i\.e|e\.g))([.!?])["'’”]?\s+/g;

function lastSentenceStart(text) {
  let cut = -1;
  for (const m of text.matchAll(SENTENCE_END)) {
    const at = m.index + m[0].length;
    // the question itself is short; stop at the last break that leaves a short tail
    if (text.length - at <= 320 && text.length - at >= 8) cut = at;
  }
  return cut;
}

export function splitPassage(raw) {
  if (!raw || raw.length < 300) return null;
  let text = raw.replace(/\s+/g, ' ').trim();
  if (!STARTS_LIKE_PASSAGE.test(text) && !HAS_BLOCK_TAG.test(text)) return null;

  // 1. The question: after the last "Question:" / "Q:" marker, else the last sentence.
  let question = '';
  const marker = [...text.matchAll(/\b(?:Question|Ques?|Q)\s*[:.-]\s+/g)].filter((m) => !/^Que?s?\.?\s*No/i.test(text.slice(m.index, m.index + 8))).pop();
  if (marker && text.length - marker.index < 600 && marker.index > 150) {
    question = text.slice(marker.index + marker[0].length);
    text = text.slice(0, marker.index);
  } else {
    const cut = lastSentenceStart(text);
    if (cut < 0) return null;
    question = text.slice(cut);
    text = text.slice(0, cut);
  }
  // stray page/set markers from the PDF ("9 37 SetA The word ...")
  question = question.replace(/^(?:\d+\s+){0,3}Set\s*-?\s*[A-D]\b\s*/i, '').replace(/^Q\.?\s*\d+[.)]?\s+/i, '').trim();

  // 2. Strip the "Passage:" label and PDF noise in front of the instruction.
  text = text.replace(/^\s*passage\s*[:-]\s*/i, '');
  text = text.replace(/^(?:PART\s+English|(?:\d+\s+){1,3}Set\s*-?\s*[A-D]|\d{1,3})\s+(?=[A-Z‘'"“])/i, '');

  // 3. Instruction: the "Read the following ..." / "Directions ..." sentence, if it opens the text.
  let instruction = '';
  const ins = text.match(/^(?:Directions?[^:]{0,60}:\s*)?(?:Read|Directions?)\b/i);
  if (ins) {
    const rest = text.slice(ins.index);
    // ends at the first full stop, or at a colon after "given below :" / "that follow :"
    const ends = [[...rest.matchAll(SENTENCE_END)][0], [...rest.matchAll(/\s:\s+|\b(?:below|follows?|given|options?):\s+/gi)].find((m) => m.index > ins[0].length)]
      .filter((m) => m && m.index < 400)
      .sort((a, b) => a.index - b.index);
    if (ends[0]) {
      instruction = rest.slice(0, ends[0].index + ends[0][0].trimEnd().length).trim();
      text = rest.slice(ends[0].index + ends[0][0].length);
    }
  }

  // 4. A heading such as "Passage - 'A'", "[Poem]", "Unseen Poem."
  let title = '';
  const head = text.match(/^\s*(?:\[(passage|poem)\]|((?:Unseen\s+)?(?:Passage|Poem|Extract)\s*(?:[-–:]\s*)?(?:\(?[‘'"“]?(?:[A-D]|i{1,3}|iv)[’'"”]?\)?)?)\s*[.:]?)\s*/i);
  if (head && head[0].trim()) {
    title = (head[1] || head[2] || '').trim();
    text = text.slice(head[0].length);
  }

  // page footers from the source PDF that landed mid-text ("... pin, 9 39 SetA And light ...")
  const passage = text.replace(/\s(?:\d+\s+){1,3}Set\s*-?\s*[A-D]\b/g, '').trim();
  if (passage.length < 150 || !question) return null;
  return { instruction, title, passage, question, isPoem: /poem/i.test(title + instruction) || / \/ /.test(passage), hasLines: / \/ /.test(passage) };
}

/** Paragraphs for the reading pane; a poem keeps its "/"-separated lines. */
export function passageBlocks(passage) {
  if (/ \/ /.test(passage)) return passage.split(/\s+\/\s+/).map((l) => l.trim()).filter(Boolean);
  return [passage];
}
