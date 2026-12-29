-- Migration 020: Fair score when a teacher leaves out one subject
--
-- In a TET paper a teacher answers only the language or stream they will
-- take, and leaves the other one alone. Counting that subject's marks made
-- their percentage (and every average built on it) look too low.
--
-- Rule: a subject in which fewer than 10% of the questions were answered
-- counts as left out. At most ONE subject per attempt can be left out, the
-- way the real paper lets you pick one option. Its marks are taken out of
-- the total, and `percentage` is the score over the marks that are left.
--
-- `percentage` keeps meaning "the score we show and average", so every
-- dashboard, report and the mobile app pick up the fair figure unchanged.
-- `raw_percentage` keeps the score over the whole paper.

ALTER TABLE test_attempts
    ADD COLUMN IF NOT EXISTS raw_percentage     NUMERIC(5,2),
    ADD COLUMN IF NOT EXISTS counted_marks      INTEGER,
    ADD COLUMN IF NOT EXISTS skipped_subject_id BIGINT REFERENCES subjects(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION recalc_attempt_score(p_attempt BIGINT) RETURNS VOID AS $$
DECLARE
    a          RECORD;
    v_score    INTEGER;
    v_all      INTEGER;
    v_answered INTEGER;
    v_subjects INTEGER;
    v_skip_id  BIGINT;
    v_skip_mk  INTEGER;
    v_counted  INTEGER;
    v_raw      NUMERIC(5,2);
BEGIN
    SELECT id, test_id, total_marks INTO a FROM test_attempts WHERE id = p_attempt;
    IF NOT FOUND THEN RETURN; END IF;

    SELECT COALESCE(SUM(tq.marks) FILTER (WHERE aa.is_correct), 0)::int,
           COUNT(aa.id) FILTER (WHERE aa.selected_key IS NOT NULL)::int
      INTO v_score, v_answered
      FROM attempt_answers aa
      JOIN test_questions tq ON tq.test_id = a.test_id AND tq.question_id = aa.question_id
     WHERE aa.attempt_id = p_attempt;

    SELECT COALESCE(SUM(marks), 0)::int INTO v_all FROM test_questions WHERE test_id = a.test_id;

    WITH per AS (
        SELECT q.subject_id,
               COUNT(*)                                                   AS n,
               SUM(tq.marks)::int                                         AS marks,
               COUNT(aa.id) FILTER (WHERE aa.selected_key IS NOT NULL)    AS answered
          FROM test_questions tq
          JOIN questions q ON q.id = tq.question_id
     LEFT JOIN attempt_answers aa ON aa.attempt_id = p_attempt AND aa.question_id = tq.question_id
         WHERE tq.test_id = a.test_id AND q.subject_id IS NOT NULL
         GROUP BY q.subject_id
    )
    SELECT (SELECT COUNT(*) FROM per)::int, c.subject_id, c.marks
      INTO v_subjects, v_skip_id, v_skip_mk
      FROM (SELECT 1) one
 LEFT JOIN LATERAL (
            SELECT subject_id, marks FROM per
             WHERE answered < n * 0.10
             ORDER BY answered::float / n, marks DESC, subject_id
             LIMIT 1) c ON TRUE;

    v_raw := CASE WHEN a.total_marks > 0
                  THEN LEAST(ROUND(v_score * 100.0 / a.total_marks, 2), 100) ELSE 0 END;

    -- Only leave a subject out when the paper has several subjects, the
    -- teacher answered something, and marks remain after taking it out.
    IF v_skip_id IS NOT NULL AND v_subjects >= 2 AND v_answered > 0 AND v_all - v_skip_mk > 0 THEN
        v_counted := v_all - v_skip_mk;
    ELSE
        v_skip_id := NULL;
        v_counted := a.total_marks;
    END IF;

    UPDATE test_attempts
       SET score              = v_score,
           raw_percentage     = v_raw,
           counted_marks      = v_counted,
           skipped_subject_id = v_skip_id,
           percentage         = CASE WHEN v_skip_id IS NULL THEN v_raw
                                     ELSE LEAST(ROUND(v_score * 100.0 / v_counted, 2), 100) END
     WHERE id = p_attempt;
END;
$$ LANGUAGE plpgsql;

-- Fix every finished attempt that is already in the database
SELECT recalc_attempt_score(id) FROM test_attempts WHERE status IN ('submitted', 'timed_out');
