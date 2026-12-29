/**
 * When a teacher leaves out one subject (e.g. the language they will not
 * take), the server scores them only on the subjects they attempted. These
 * helpers read that from an attempt in either API shape (camelCase from
 * submit, snake_case from history and review).
 */
export const skippedSubject = (a) => a?.skippedSubject ?? a?.skipped_subject ?? null;

/** Marks the percentage is out of: the counted marks when a subject was left out. */
export const scoreTotal = (a) => {
  const total = a?.totalMarks ?? a?.total_marks ?? 0;
  if (!skippedSubject(a)) return total;
  return a?.countedMarks ?? a?.counted_marks ?? total;
};

/** Percentage over the whole paper, before the left-out subject was taken away. */
export const rawPercent = (a) => Math.round(Number(a?.rawPercentage ?? a?.raw_percentage ?? a?.percentage) || 0);

/** One-line explanation, or null when nothing was left out. */
export const skipNote = (a) => {
  const s = skippedSubject(a);
  if (!s) return null;
  return `${s} not attempted, so it is not counted. Score is out of ${scoreTotal(a)} marks (whole paper: ${rawPercent(a)}%).`;
};
