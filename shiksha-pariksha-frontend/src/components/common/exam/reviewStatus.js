export const statusOf = (r) => (!r.selected_key ? 'skipped' : r.is_correct ? 'correct' : 'wrong');
