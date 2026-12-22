-- ============================================================================
-- R2 - Attempts & Scoring (thuần SQL, tự chứa, không ORM/view/function tự tạo)
-- ============================================================================
-- Quy ước tham số: literal UUID mẫu tuần tự kèm tên tham số (:attempt_id…)
-- ngay tại chỗ; thay bằng giá trị thật khi chạy. Attempt mẫu cho luồng
-- Q1→Q4 là '55555555-5555-5555-5555-555555555551' (attempt đang làm dở phải
-- tồn tại trước - tạo bằng Q1 rồi thay id RETURNING của Q1 vào các câu sau).
-- attempt_answers.is_correct để NULL khi ghi đáp án (Q2/Q3) và chỉ được
-- điền khi chấm ở Q4 - tránh lưu "đáp án đúng" lẫn vào dữ liệu thi đang chạy.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- R2.Q1 | BR-SCORE-01 | Tạo attempt mới (đang làm dở: submitted_at/score NULL)
-- Tham số: :user_id       = '11111111-1111-1111-1111-111111111111'
--          :test_id       = '22222222-2222-2222-2222-222222222222'
-- ----------------------------------------------------------------------------
INSERT INTO test_attempts (user_id, test_id)
VALUES (
    '11111111-1111-1111-1111-111111111111'::uuid,  -- :user_id
    '22222222-2222-2222-2222-222222222222'::uuid   -- :test_id
)
RETURNING id, user_id, test_id, submitted_at, total_score, reading_score, math_score, created_at;

-- ----------------------------------------------------------------------------
-- R2.Q2 | BR-SCORE-02 | Ghi đáp án MCQ của một câu trong attempt
-- Composite FK (question_id, selected_option_id) bảo đảm lựa chọn thuộc
-- đúng câu hỏi. is_correct để NULL, chấm ở R2.Q4.
-- Tham số: :attempt_id          = '55555555-5555-5555-5555-555555555551'
--          :question_id         = '44444444-4444-4444-4444-444444444444'
--          :selected_option_id  = '88888888-8888-8888-8888-888888888888'
-- ----------------------------------------------------------------------------
INSERT INTO attempt_answers (attempt_id, question_id, selected_option_id)
VALUES (
    '55555555-5555-5555-5555-555555555551'::uuid,  -- :attempt_id
    '44444444-4444-4444-4444-444444444444'::uuid,  -- :question_id
    '88888888-8888-8888-8888-888888888888'::uuid   -- :selected_option_id
)
RETURNING id, attempt_id, question_id, selected_option_id, text_answer, is_correct, created_at;

-- ----------------------------------------------------------------------------
-- R2.Q3 | BR-SCORE-03 | Ghi đáp án SPR (text) của một câu trong attempt
-- Tham số: :attempt_id  = '55555555-5555-5555-5555-555555555551'
--          :question_id = '44444444-4444-4444-4444-444444444446'
--          :text_answer = '0.5'
-- ----------------------------------------------------------------------------
INSERT INTO attempt_answers (attempt_id, question_id, text_answer)
VALUES (
    '55555555-5555-5555-5555-555555555551'::uuid,  -- :attempt_id
    '44444444-4444-4444-4444-444444444446'::uuid,  -- :question_id
    '0.5'                                          -- :text_answer
)
RETURNING id, attempt_id, question_id, selected_option_id, text_answer, is_correct, created_at;

-- ----------------------------------------------------------------------------
-- R2.Q4 | BR-SCORE-04 | Chấm & tổng hợp điểm một attempt từ attempt_answers.
-- Công thức scaled theo section (khớp SPEC): làm tròn về thập phân 10,
-- scaled = clamp(200 + 600 * correct/total, 200, 800);
-- total = reading + math (chỉ khi cả hai section đều có điểm - attempt
-- sectional chỉ báo section đó, total để NULL).
-- Cách chấm:
--   * MCQ: so selected_option_id với question_correct_options.
--   * SPR : so text_answer với danh sách accepted answers (khớp chuỗi sau
--     LOWER/TRIM). Quy đổi tương đương (vd '1/2' = '0.5') là việc của tầng
--     ứng dụng: nếu tầng ứng dụng đã quy đổi từ trước, nó ghi thẳng vào
--     attempt_answers.is_correct và câu UPDATE SPR bên dưới nên được bỏ qua
--     (ở đây giữ bản khớp chuỗi thuần để query tự chứa không cần code ngoài).
-- Tổng số câu của section tính từ test_questions (câu không có dòng
-- attempt_answers = sai/omitted - vẫn tính vào total).
-- Tham số: :attempt_id = '55555555-5555-5555-5555-555555555551'
--          :test_id    = '22222222-2222-2222-2222-222222222222'
-- ----------------------------------------------------------------------------
BEGIN;

-- Bước 1a: chấm MCQ.
UPDATE attempt_answers aa
SET is_correct = (aa.selected_option_id = qco.option_id)
FROM questions q
JOIN question_correct_options qco ON qco.question_id = q.id
WHERE aa.attempt_id = '55555555-5555-5555-5555-555555555551'::uuid  -- :attempt_id
  AND aa.question_id = q.id
  AND q.question_type = 'MCQ'
  AND aa.selected_option_id IS NOT NULL;

-- Bước 1b: chấm SPR theo accepted answers (khớp chuỗi đã chuẩn hoá).
UPDATE attempt_answers aa
SET is_correct = EXISTS (
        SELECT 1
        FROM question_spr_accepted_answers s
        WHERE s.question_id = aa.question_id
          AND LOWER(TRIM(s.accepted_answer)) = LOWER(TRIM(aa.text_answer))
    )
FROM questions q
WHERE aa.attempt_id = '55555555-5555-5555-5555-555555555551'::uuid  -- :attempt_id
  AND aa.question_id = q.id
  AND q.question_type = 'SPR'
  AND aa.text_answer IS NOT NULL;

-- Bước 2: tổng hợp điểm theo section rồi ghi về test_attempts (kèm mốc nộp).
UPDATE test_attempts ta
SET submitted_at  = COALESCE(ta.submitted_at, now()),
    reading_score = s.reading_score,
    math_score    = s.math_score,
    total_score   = s.total_score
FROM (
    WITH per_section AS (
        SELECT
            ts.section_name,
            COUNT(tq.question_id)               AS total_q,
            COUNT(*) FILTER (WHERE aa.is_correct) AS correct_q
        FROM test_sections ts
        JOIN test_questions tq ON tq.test_section_id = ts.id
        LEFT JOIN attempt_answers aa
               ON aa.attempt_id = '55555555-5555-5555-5555-555555555551'::uuid  -- :attempt_id
              AND aa.question_id = tq.question_id
        WHERE ts.test_id = '22222222-2222-2222-2222-222222222222'::uuid  -- :test_id
        GROUP BY ts.section_name
    ),
    scaled AS (
        SELECT
            section_name,
            CASE WHEN total_q = 0 THEN NULL
                 ELSE LEAST(800, GREATEST(200,
                        (ROUND((200 + 600.0 * correct_q / total_q) / 10.0) * 10)::int))
            END AS scaled_score
        FROM per_section
    )
    SELECT
        MAX(scaled_score) FILTER (WHERE section_name = 'READING_WRITING') AS reading_score,
        MAX(scaled_score) FILTER (WHERE section_name = 'MATH')            AS math_score,
        CASE
            WHEN MAX(scaled_score) FILTER (WHERE section_name = 'READING_WRITING') IS NOT NULL
             AND MAX(scaled_score) FILTER (WHERE section_name = 'MATH')            IS NOT NULL
            THEN MAX(scaled_score) FILTER (WHERE section_name = 'READING_WRITING')
               + MAX(scaled_score) FILTER (WHERE section_name = 'MATH')
            ELSE NULL  -- attempt sectional / thiếu một section: chưa có total
        END AS total_score
    FROM scaled
) s
WHERE ta.id = '55555555-5555-5555-5555-555555555551'::uuid  -- :attempt_id
RETURNING ta.id, ta.submitted_at, ta.reading_score, ta.math_score, ta.total_score;

COMMIT;

-- ----------------------------------------------------------------------------
-- R2.Q5 | BR-SCORE-05 | Lịch sử kết quả của một học sinh (mới nhất trước)
-- Tham số: :user_id = '11111111-1111-1111-1111-111111111111'
-- ----------------------------------------------------------------------------
SELECT
    ta.id          AS attempt_id,
    ta.test_id,
    t.title        AS test_title,
    ta.submitted_at,
    ta.reading_score,
    ta.math_score,
    ta.total_score,
    ta.created_at
FROM test_attempts ta
JOIN tests t ON t.id = ta.test_id
WHERE ta.user_id = '11111111-1111-1111-1111-111111111111'::uuid  -- :user_id
ORDER BY ta.submitted_at DESC NULLS LAST, ta.created_at DESC;

-- ----------------------------------------------------------------------------
-- R2.Q6 | BR-SCORE-06 | Phân tích một attempt theo domain/skill và difficulty
-- correct / wrong / omitted. Omitted = câu của đề không có dòng
-- attempt_answers (hoặc dòng có cả selected_option_id/text_answer đều NULL).
-- Tham số: :attempt_id = '55555555-5555-5555-5555-555555555555'
-- ----------------------------------------------------------------------------
WITH attempt_questions AS (
    SELECT
        q.id    AS question_id,
        q.domain,
        q.skill,
        q.difficulty,
        aa.is_correct,
        (aa.id IS NOT NULL
         AND (aa.selected_option_id IS NOT NULL OR aa.text_answer IS NOT NULL)) AS answered
    FROM test_attempts ta
    JOIN test_sections ts  ON ts.test_id = ta.test_id
    JOIN test_questions tq ON tq.test_section_id = ts.id
    JOIN questions q       ON q.id = tq.question_id
    LEFT JOIN attempt_answers aa
           ON aa.attempt_id = ta.id
          AND aa.question_id = q.id
    WHERE ta.id = '55555555-5555-5555-5555-555555555555'::uuid  -- :attempt_id
)
SELECT
    domain,
    skill,
    difficulty,
    COUNT(*)                                        AS total_questions,
    COUNT(*) FILTER (WHERE is_correct IS TRUE)      AS correct_count,
    COUNT(*) FILTER (WHERE is_correct IS FALSE)     AS wrong_count,
    COUNT(*) FILTER (WHERE NOT answered)            AS omitted_count
FROM attempt_questions
GROUP BY domain, skill, difficulty
ORDER BY domain, skill, difficulty;

-- ----------------------------------------------------------------------------
-- R2.Q7 | BR-SCORE-07 | Xoá attempt đang làm dở (chưa nộp).
-- Điều kiện submitted_at IS NULL bảo vệ lịch sử đã nộp: attempt đã nộp
-- không xoá được bằng câu này (xoá 0 dòng). Attempt_answers đi theo bằng
-- CASCADE ở tầng schema.
-- Tham số: :attempt_id = '55555555-5555-5555-5555-555555555556'
-- ----------------------------------------------------------------------------
DELETE FROM test_attempts
WHERE id = '55555555-5555-5555-5555-555555555556'::uuid  -- :attempt_id
  AND submitted_at IS NULL
RETURNING id, user_id, test_id, created_at;
