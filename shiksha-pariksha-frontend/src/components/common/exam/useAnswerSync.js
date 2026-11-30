import { useCallback, useRef, useState } from 'react';
import api from '../../../services/api';

/**
 * Saves answers to the server in order (per question), remembers failures,
 * and lets the exam wait for everything to be saved before submitting.
 */
export default function useAnswerSync(role, attemptId) {
  const chains = useRef(new Map());  // questionId -> latest save promise
  const failed = useRef(new Map());  // questionId -> choice that did not reach the server
  const latest = useRef(new Map());  // questionId -> sequence of the newest choice
  const [pending, setPending] = useState(0);
  const [failedCount, setFailedCount] = useState(0);

  const save = useCallback((questionId, key, timeSpent) => {
    const seq = (latest.current.get(questionId) || 0) + 1;
    latest.current.set(questionId, seq);
    failed.current.delete(questionId);
    setFailedCount(failed.current.size);
    setPending((n) => n + 1);

    const send = () => (key
      ? api.post(`/${role}/attempts/${attemptId}/answer`, { question_id: questionId, selected_key: key, time_spent_sec: timeSpent })
      : api.delete(`/${role}/attempts/${attemptId}/answer/${questionId}`));

    const next = (chains.current.get(questionId) || Promise.resolve())
      .then(send)
      .catch(() => {
        // Only the newest choice matters; older failures are superseded
        if (latest.current.get(questionId) === seq) failed.current.set(questionId, key);
      })
      .finally(() => {
        setPending((n) => n - 1);
        setFailedCount(failed.current.size);
      });
    chains.current.set(questionId, next);
    return next;
  }, [role, attemptId]);

  /* Waits for running saves, retries failed ones. Resolves to the number still unsaved. */
  const flush = useCallback(async () => {
    await Promise.all([...chains.current.values()]);
    await Promise.all([...failed.current.entries()].map(([id, key]) => save(id, key)));
    return failed.current.size;
  }, [save]);

  return { save, flush, pending, failedCount };
}
