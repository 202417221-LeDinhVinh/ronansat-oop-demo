-- ============================================================================
-- R2 - Attempts & Scoring (thuần SQL, tự chứa, không ORM/view/function tự tạo)
-- ============================================================================
-- Quy ước tham số: literal UUID mẫu tuần tự kèm tên tham số (:attempt_id…)
-- ngay tại chỗ; thay bằng giá trị thật khi chạy. Attempt mẫu cho luồng
-- Q1→Q4 là '55555555-5555-5555-5555-555555555551' (attempt đang làm dở phải
-- tồn tại trước - tạo bằng Q1 rồi thay id RETURNING của Q1 vào các câu sau).
-- attempt_answers.is_correct để NULL khi ghi đáp án (Q2/Q3) và chỉ được
-- điền khi chấm ở Q4 - tránh lưu "đáp án đúng" lẫn vào dữ liệu thi đang chạy.
-- THI HÀNH Ở TẦNG ỨNG DỤNG (schema không biểu diễn được, xem database/README.md):
--   * kiểm tra role/quyền (chỉ học sinh được tạo attempt, BR02/BR14);
--   * vòng đời attempt: nộp đúng một lần, sau nộp không ghi/sửa đáp án
--     (câu này chỉ có submitted_at/score ở schema, không có CHECK chặn sửa);
--   * ẩn đáp án đúng khi đang thi (exam_mode, xem R1.Q3).
-- Nộp sau test_group_assignments.due_date không bị chặn (BR13), xem R4.Q7.
-- Ngược lại, BR10/BR11 (lựa chọn thuộc đúng câu; câu thuộc đúng section/test
-- của attempt) do composite FK của attempt_answers thi hành tại schema:
-- Q2/Q3 suy ra test_id từ attempt và test_section_id từ test_questions.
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
-- test_id suy ra từ attempt, test_section_id suy ra từ test_questions
-- (điều kiện JOIN buộc section thuộc đúng test của attempt và question
-- thuộc đúng section đó); composite FK trong schema là chốt chặn cuối:
--   (attempt_id, test_id)             -> test_attempts(id, test_id)
--   (test_section_id, test_id)        -> test_sections(id, test_id)
--   (test_section_id, question_id)    -> test_questions(test_section_id, question_id)
--   (question_id, selected_option_id) -> question_options(question_id, id) (BR10)
-- Nếu attempt/question/section không khớp nhau, SELECT không sinh dòng
-- nào (không INSERT nhầm) - và nếu ép VALUES sai, FK cũng chặn.
-- is_correct để NULL, chấm ở R2.Q4.
-- Tham số: :attempt_id          = '55555555-5555-5555-5555-555555555551'
--          :test_id             = '22222222-2222-2222-2222-222222222222'
--          :test_section_id     = '33333333-3333-3333-3333-333333333333'
--          :question_id         = '44444444-4444-4444-4444-444444444444'
--          :selected_option_id  = '88888888-8888-8888-8888-888888888888'
-- ----------------------------------------------------------------------------
INSERT INTO attempt_answers (attempt_id, test_id, test_section_id, question_id, selected_option_id)
SELECT
    ta.id,                                            -- :attempt_id
    ta.test_id,                                       -- suy ra từ attempt
    tq.test_section_id,                               -- suy ra từ test_questions
    tq.question_id,                                   -- :question_id
    '88888888-8888-8888-8888-888888888888'::uuid      -- :selected_option_id
FROM test_attempts ta
JOIN test_sections ts
  ON ts.id = '33333333-3333-3333-3333-333333333333'::uuid  -- :test_section_id
 AND ts.test_id = ta.test_id
JOIN test_questions tq
  ON tq.test_section_id = ts.id
 AND tq.question_id = '44444444-4444-4444-4444-444444444444'::uuid  -- :question_id
WHERE ta.id = '55555555-5555-5555-5555-555555555551'::uuid  -- :attempt_id
  AND ta.test_id = '22222222-2222-2222-2222-222222222222'::uuid  -- :test_id
RETURNING id, attempt_id, test_id, test_section_id, question_id, selected_option_id, text_answer, is_correct, created_at;

-- ----------------------------------------------------------------------------
-- R2.Q3 | BR-SCORE-03 | Ghi đáp án SPR (text) của một câu trong attempt
-- Cùng cơ chế suy ra test_id/test_section_id như Q2 (composite FK chốt chặn).
-- Tham số: :attempt_id      = '55555555-5555-5555-5555-555555555551'
--          :test_id         = '22222222-2222-2222-2222-222222222222'
--          :test_section_id = '33333333-3333-3333-3333-333333333333'
--          :question_id     = '44444444-4444-4444-4444-444444444446'
--          :text_answer     = '0.5'
-- ----------------------------------------------------------------------------
INSERT INTO attempt_answers (attempt_id, test_id, test_section_id, question_id, text_answer)
SELECT
    ta.id,                                            -- :attempt_id
    ta.test_id,                                       -- suy ra từ attempt
    tq.test_section_id,                               -- suy ra từ test_questions
    tq.question_id,                                   -- :question_id
    '0.5'                                             -- :text_answer
FROM test_attempts ta
JOIN test_sections ts
  ON ts.id = '33333333-3333-3333-3333-333333333333'::uuid  -- :test_section_id
 AND ts.test_id = ta.test_id
JOIN test_questions tq
  ON tq.test_section_id = ts.id
 AND tq.question_id = '44444444-4444-4444-4444-444444444446'::uuid  -- :question_id
WHERE ta.id = '55555555-5555-5555-5555-555555555551'::uuid  -- :attempt_id
  AND ta.test_id = '22222222-2222-2222-2222-222222222222'::uuid  -- :test_id
RETURNING id, attempt_id, test_id, test_section_id, question_id, selected_option_id, text_answer, is_correct, created_at;

-- ----------------------------------------------------------------------------
-- R2.Q4 | BR-SCORE-04 | Chấm & tổng hợp điểm một attempt từ attempt_answers.
-- Công thức scaled theo section (khớp SPEC): làm tròn về thập phân 10,
-- scaled = clamp(200 + 600 * correct/total, 200, 800);
-- total = reading + math (chỉ khi cả hai section đều có điểm - attempt
-- sectional chỉ báo section đó, total để NULL).
-- Cách chấm:
--   * MCQ: so selected_option_id với question_correct_options.
--   * SPR : so theo GIÁ TRỊ SỐ (BR08), thuần SQL, không phụ thuộc tầng ứng
--     dụng quy đổi trước. Cả accepted_answer lẫn text_answer đều được chuẩn
--     hoá bằng cùng một biểu thức CASE (xem Bước 1b):
--       - phân số a/b (mẫu số khác 0) -> a::numeric / b::numeric;
--       - số thập phân/nguyên (kể cả '.5', '0.50') -> ::numeric sau khi
--         kiểm tra regex số học;
--       - còn lại (không phải số/phân số) -> NULL, không khớp số.
--     Nhờ đó accepted {0.5, 1/2} khớp input .5, 0.50, 3/6 (rút gọn theo giá
--     trị) và không khớp 0.6.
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

-- Bước 1b: chấm SPR theo accepted answers, so sánh theo giá trị số học.
-- Biểu thức chuẩn hoá (áp dụng y hệt cho cả hai vế):
--   phân số a/b với b <> 0 -> a::numeric / b::numeric (CASE lồng nhau để
--   phép cast chỉ chạy khi regex phân số đã khớp, tránh lỗi cast);
--   số thập phân/nguyên    -> ::numeric sau kiểm tra regex số học;
--   còn lại                -> NULL (không khớp số).
UPDATE attempt_answers aa
SET is_correct = EXISTS (
        SELECT 1
        FROM question_spr_accepted_answers s
        WHERE s.question_id = aa.question_id
          AND (
            CASE
                WHEN TRIM(s.accepted_answer) ~ '^[+-]?[0-9]+/[+-]?[0-9]+$' THEN
                    CASE WHEN SPLIT_PART(TRIM(s.accepted_answer), '/', 2)::numeric <> 0
                         THEN SPLIT_PART(TRIM(s.accepted_answer), '/', 1)::numeric
                            / SPLIT_PART(TRIM(s.accepted_answer), '/', 2)::numeric
                    END
                WHEN TRIM(s.accepted_answer) ~ '^[+-]?([0-9]+(\.[0-9]*)?|\.[0-9]+)$'
                    THEN TRIM(s.accepted_answer)::numeric
            END
          ) = (
            CASE
                WHEN TRIM(aa.text_answer) ~ '^[+-]?[0-9]+/[+-]?[0-9]+$' THEN
                    CASE WHEN SPLIT_PART(TRIM(aa.text_answer), '/', 2)::numeric <> 0
                         THEN SPLIT_PART(TRIM(aa.text_answer), '/', 1)::numeric
                            / SPLIT_PART(TRIM(aa.text_answer), '/', 2)::numeric
                    END
                WHEN TRIM(aa.text_answer) ~ '^[+-]?([0-9]+(\.[0-9]*)?|\.[0-9]+)$'
                    THEN TRIM(aa.text_answer)::numeric
            END
          )
    )
FROM questions q
WHERE aa.attempt_id = '55555555-5555-5555-5555-555555555551'::uuid  -- :attempt_id
  AND aa.question_id = q.id
  AND q.question_type = 'SPR'
  AND aa.text_answer IS NOT NULL;

-- Bước 2: tổng hợp điểm theo section (tôn trọng mode full_length vs sectional)
-- rồi ghi về test_attempts (kèm mốc nộp).
UPDATE test_attempts ta
SET submitted_at  = COALESCE(ta.submitted_at, now()),
    reading_score = s.reading_score,
    math_score    = s.math_score,
    total_score   = s.total_score
FROM (
    WITH target_attempt AS (
        SELECT id, test_id, mode, sectional_section_name, sectional_module_number
        FROM test_attempts
        WHERE id = '55555555-5555-5555-5555-555555555551'::uuid  -- :attempt_id
    ),
    per_section AS (
        SELECT
            ts.section_name,
            COUNT(tq.question_id)               AS total_q,
            COUNT(*) FILTER (WHERE aa.is_correct) AS correct_q
        FROM target_attempt ta_scope
        JOIN test_sections ts  ON ts.test_id = ta_scope.test_id
        JOIN test_questions tq ON tq.test_section_id = ts.id
        LEFT JOIN attempt_answers aa
               ON aa.attempt_id = ta_scope.id
              AND aa.test_id = ts.test_id
              AND aa.test_section_id = ts.id
              AND aa.question_id = tq.question_id
        WHERE ts.test_id = '22222222-2222-2222-2222-222222222222'::uuid  -- :test_id
          AND (
              ta_scope.mode = 'full_length'
              OR (
                  ts.section_name = ta_scope.sectional_section_name
                  AND (
                      ta_scope.sectional_module_number IS NULL
                      OR ts.module_number = ta_scope.sectional_module_number
                  )
              )
          )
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
            WHEN (SELECT mode FROM target_attempt) = 'full_length'
             AND MAX(scaled_score) FILTER (WHERE section_name = 'READING_WRITING') IS NOT NULL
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
          AND aa.test_id = ta.test_id
          AND aa.test_section_id = tq.test_section_id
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
