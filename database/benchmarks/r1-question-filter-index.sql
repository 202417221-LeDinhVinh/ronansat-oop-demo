-- ============================================================================
-- Benchmark (Vinh): R1.Q7 loc questions theo skill/difficulty/type/domain.
-- Yeu cau cua co: so sanh co index va khong co index, rut ra ket luan.
-- Chay trong mot transaction roi ROLLBACK: khong thay doi du lieu that.
-- Cach chay: psql -v ON_ERROR_STOP=1 -f database/benchmarks/r1-question-filter-index.sql
-- Can chay tren DB da co schema + it nhat mot bo du lieu nho (de bang ton tai).
-- Ket qua do that ghi o docs/database-design/BENCHMARKS.md.
-- ============================================================================

BEGIN;

-- Sinh them 60.000 cau tong hop de bang du lon cho thuat toan khac biet ro
-- (bo du lieu demo chi co ~200 cau nen index chua the hien duoc khac biet).
INSERT INTO questions (question_type, question_text, difficulty, points, domain, skill)
SELECT
    CASE WHEN g % 5 = 0 THEN 'SPR' ELSE 'MCQ' END,
    'benchmark question ' || g,
    (ARRAY['easy', 'medium', 'hard'])[1 + (g % 3)],
    1,
    (ARRAY['Algebra', 'Information and Ideas'])[1 + (g % 2)],
    (ARRAY['Linear equations in one variable',
           'Central Ideas and Details',
           'Systems of two linear equations in two variables'])[1 + (g % 3)]
FROM generate_series(1, 60000) AS g;
ANALYZE questions;

-- (1) KHONG co index phu nao tren questions: seq scan.
DROP INDEX IF EXISTS idx_questions_skill_difficulty_type;
DROP INDEX IF EXISTS idx_questions_domain_skill;
DROP INDEX IF EXISTS idx_questions_type_difficulty;

\echo --- [1a] R1.Q7 query WITHOUT any secondary index ---
EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
SELECT id, question_type, difficulty, domain, skill
FROM questions
WHERE domain = 'Algebra'
  AND skill = 'Linear equations in one variable'
  AND difficulty = 'easy'
  AND question_type = 'MCQ'
ORDER BY created_at DESC, id
LIMIT 20;

\echo --- [1b] Selective count WITHOUT index ---
EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
SELECT count(*)
FROM questions
WHERE skill = 'Linear equations in one variable'
  AND difficulty = 'easy'
  AND question_type = 'MCQ';

-- (2) CO day du index nhu trong schema.sql.
CREATE INDEX idx_questions_skill_difficulty_type
    ON questions (skill, difficulty, question_type);
CREATE INDEX idx_questions_domain_skill
    ON questions (domain, skill);
CREATE INDEX idx_questions_type_difficulty
    ON questions (question_type, difficulty);
ANALYZE questions;

\echo --- [2a] R1.Q7 query WITH secondary indexes ---
EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
SELECT id, question_type, difficulty, domain, skill
FROM questions
WHERE domain = 'Algebra'
  AND skill = 'Linear equations in one variable'
  AND difficulty = 'easy'
  AND question_type = 'MCQ'
ORDER BY created_at DESC, id
LIMIT 20;

\echo --- [2b] Selective count WITH composite index ---
EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
SELECT count(*)
FROM questions
WHERE skill = 'Linear equations in one variable'
  AND difficulty = 'easy'
  AND question_type = 'MCQ';

ROLLBACK;
