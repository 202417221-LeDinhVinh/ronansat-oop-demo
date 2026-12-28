-- ============================================================================
-- KỊCH BẢN DEMO SQL — VĨNH (MẢNG R1: NGÂN HÀNG ĐỀ & CÂU HỎI)
-- Chạy trong pgAdmin 4 Query Tool (100% SQL thuần, KHÔNG có lệnh \echo/\set của psql)
-- Database mặc định: ronansat_demo (seed 42 — khớp số liệu Slide 24–27)
-- Database bonus:    (tùy chọn) DB local riêng có nạp ngân hàng câu hỏi lớn hơn
--
-- CÁCH DÙNG TRONG PGADMIN 4:
--   * Bôi đen TỪNG KHỐI (từ câu lệnh đầu đến dấu ;) rồi nhấn F5.
--   * Kết quả bảng hiện ở tab "Data Output"; lỗi/NOTICE hiện ở tab "Messages".
--   * Mọi thao tác sửa dữ liệu đều bọc BEGIN ... ROLLBACK nên chạy lại thoải mái.
-- ============================================================================

-- ============================================================================
-- BƯỚC 1: R1.Q1 — LEFT JOIN kép + COUNT(tq.question_id) giữ module rỗng = 0 câu
-- Kỳ vọng: Thấy đủ 2 đề published (Test 1 & Test 2). Test 3 (draft) và Test 4
--          (archived) tự động bị ẩn. Module 3 mới thêm có question_count = 0.
-- ============================================================================

-- [1a] Chạy R1.Q1 bình thường (bôi đen 1a rồi F5)
SELECT
    t.id                  AS test_id,
    t.title,
    t.status,
    ts.id                 AS test_section_id,
    ts.section_name,
    ts.module_number,
    ts.time_limit_minutes,
    COUNT(tq.question_id) AS question_count
FROM tests t
LEFT JOIN test_sections ts ON ts.test_id = t.id
LEFT JOIN test_questions tq ON tq.test_section_id = ts.id
WHERE t.status = 'published'
GROUP BY t.id, ts.id
ORDER BY t.title, ts.section_name, ts.module_number;

-- [1b] Thêm tạm 1 module MATH số 3 còn 0 câu vào Test 1 rồi xem lại R1.Q1
--      (bôi đen từ BEGIN đến hết SELECT để xem kết quả, sau đó chạy 1c ROLLBACK)
BEGIN;

INSERT INTO test_sections (id, test_id, section_name, module_number, time_limit_minutes)
VALUES (
    '33333333-3333-3333-3333-333333333399'::uuid,
    '22222222-2222-2222-2222-222222222222'::uuid,
    'MATH',
    3,
    35
);

-- Nhìn dòng cuối của Test 1: module_number = 3, question_count = 0 (KHÔNG bị mất, KHÔNG bị đếm thành 1!)
SELECT
    t.title,
    ts.section_name,
    ts.module_number,
    COUNT(tq.question_id) AS question_count,
    COUNT(*)              AS count_star_neu_viet_nham
FROM tests t
LEFT JOIN test_sections ts ON ts.test_id = t.id
LEFT JOIN test_questions tq ON tq.test_section_id = ts.id
WHERE t.id = '22222222-2222-2222-2222-222222222222'::uuid
GROUP BY t.id, ts.id
ORDER BY ts.section_name, ts.module_number;

-- [1c] Bôi đen dòng này rồi F5 để dọn module tạm
ROLLBACK;


-- ============================================================================
-- BƯỚC 2: R1.Q3 — Ẩn đáp án đúng ngay trong SQL bằng cờ exam_mode
-- Câu mẫu: 44444444-4444-4444-4444-444444444444 (MCQ, đáp án đúng là D)
-- ============================================================================

-- [2a] ĐANG THI (exam_mode = TRUE): cột is_correct toàn NULL, không JOIN bảng đáp án
WITH params AS (
    SELECT TRUE AS exam_mode
)
SELECT
    q.id AS question_id,
    qo.option_code,
    qo.option_text,
    qo.display_order,
    CASE
        WHEN p.exam_mode            THEN NULL
        WHEN qo.id = qco.option_id  THEN TRUE
        ELSE FALSE
    END AS is_correct
FROM params p
CROSS JOIN questions q
JOIN question_options qo ON qo.question_id = q.id
LEFT JOIN question_correct_options qco
       ON qco.question_id = q.id
      AND NOT p.exam_mode
WHERE q.id = '44444444-4444-4444-4444-444444444444'::uuid
  AND q.question_type = 'MCQ'
ORDER BY qo.display_order, qo.option_code;

-- [2b] XEM LẠI BÀI (exam_mode = FALSE): hiện rõ option D = true, A/B/C = false
WITH params AS (
    SELECT FALSE AS exam_mode
)
SELECT
    q.id AS question_id,
    qo.option_code,
    qo.option_text,
    qo.display_order,
    CASE
        WHEN p.exam_mode            THEN NULL
        WHEN qo.id = qco.option_id  THEN TRUE
        ELSE FALSE
    END AS is_correct
FROM params p
CROSS JOIN questions q
JOIN question_options qo ON qo.question_id = q.id
LEFT JOIN question_correct_options qco
       ON qco.question_id = q.id
      AND NOT p.exam_mode
WHERE q.id = '44444444-4444-4444-4444-444444444444'::uuid
  AND q.question_type = 'MCQ'
ORDER BY qo.display_order, qo.option_code;


-- ============================================================================
-- BƯỚC 3: R1.Q4 — Các dạng đáp án chấp nhận của câu SPR (2.5 và 5/2)
-- ============================================================================
SELECT
    q.id AS question_id,
    q.question_type,
    q.domain,
    q.skill,
    s.accepted_answer,
    s.created_at
FROM questions q
JOIN question_spr_accepted_answers s ON s.question_id = q.id
WHERE q.id = '44444444-4444-4444-4444-444444444446'::uuid
  AND q.question_type = 'SPR'
ORDER BY s.accepted_answer;


-- ============================================================================
-- BƯỚC 4: R1.Q5 — Đổi chỗ position 1 <-> 2 nguyên tử (2 bước trong 1 transaction)
-- Chứng minh: test_id không đổi, không tạo đề mới, không dính lỗi UNIQUE/CHECK.
-- ============================================================================

-- [4a] Xem thứ tự TRƯỚC khi đổi (pos 1 = 444...444 MCQ, pos 2 = 444...446 SPR)
SELECT ts.test_id, tq.test_section_id, tq.position, q.id AS question_id, q.question_type
FROM test_questions tq
JOIN test_sections ts ON ts.id = tq.test_section_id
JOIN questions q      ON q.id  = tq.question_id
WHERE tq.test_section_id = '33333333-3333-3333-3333-333333333333'::uuid
  AND tq.position IN (1, 2)
ORDER BY tq.position;

-- [4b] Thực hiện swap trong transaction (bôi đen 4b -> thấy pos 1 = 444...446, pos 2 = 444...444)
BEGIN;

UPDATE test_questions tq
SET position = tq.position + (
        SELECT COALESCE(MAX(tq2.position), 0) + 1
        FROM test_questions tq2
        WHERE tq2.test_section_id = tq.test_section_id
    )
WHERE tq.test_section_id = '33333333-3333-3333-3333-333333333333'::uuid
  AND (
        (tq.question_id = '44444444-4444-4444-4444-444444444444'::uuid AND tq.position = 1)
     OR (tq.question_id = '44444444-4444-4444-4444-444444444446'::uuid AND tq.position = 2)
      );

UPDATE test_questions tq
SET position = CASE tq.question_id
        WHEN '44444444-4444-4444-4444-444444444444'::uuid THEN 2
        WHEN '44444444-4444-4444-4444-444444444446'::uuid THEN 1
    END
WHERE tq.test_section_id = '33333333-3333-3333-3333-333333333333'::uuid
  AND tq.question_id IN (
        '44444444-4444-4444-4444-444444444444'::uuid,
        '44444444-4444-4444-4444-444444444446'::uuid
      );

SELECT ts.test_id, tq.test_section_id, tq.position, q.id AS question_id, q.question_type
FROM test_questions tq
JOIN test_sections ts ON ts.id = tq.test_section_id
JOIN questions q      ON q.id  = tq.question_id
WHERE tq.test_section_id = '33333333-3333-3333-3333-333333333333'::uuid
  AND tq.position IN (1, 2)
ORDER BY tq.position;

-- [4c] Trả lại trạng thái cũ (bôi đen rồi F5)
ROLLBACK;


-- ============================================================================
-- BƯỚC 5: R1.Q7 — Lọc câu hỏi & EXPLAIN (ANALYZE, BUFFERS) có / không index
-- LƯU Ý PGADMIN: chạy TỪNG khối riêng để Data Output hiển thị đúng từng plan!
-- ============================================================================

-- [5a] Chạy R1.Q7 trực tiếp trên ronansat_demo (hoặc trên DB local có ngân hàng câu hỏi lớn hơn)
SELECT id, question_type, difficulty, domain, skill,
       LEFT(question_text, 90) AS question_text_preview
FROM questions
WHERE domain = 'Algebra'
  AND skill = 'Linear equations in one variable'
  AND difficulty = 'easy'
  AND question_type = 'MCQ'
ORDER BY created_at DESC, id
LIMIT 20;

-- [5b] Benchmark trên ronansat_demo (sinh tạm 60.000 câu trong BEGIN ... ROLLBACK)
--      Bôi đen 5b rồi F5 -> kỳ vọng thấy "Seq Scan on questions"
BEGIN;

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
DROP INDEX IF EXISTS idx_questions_skill_difficulty_type;
DROP INDEX IF EXISTS idx_questions_domain_skill;
DROP INDEX IF EXISTS idx_questions_type_difficulty;

EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
SELECT id, question_type, difficulty, domain, skill
FROM questions
WHERE domain = 'Algebra'
  AND skill = 'Linear equations in one variable'
  AND difficulty = 'easy'
  AND question_type = 'MCQ'
ORDER BY created_at DESC, id
LIMIT 20;

-- [5c] Tạo lại 3 index rồi đo lại (bôi đen 5c rồi F5) -> thấy "Bitmap Heap Scan" + "Sort"
CREATE INDEX idx_questions_skill_difficulty_type
    ON questions (skill, difficulty, question_type);
CREATE INDEX idx_questions_domain_skill
    ON questions (domain, skill);
CREATE INDEX idx_questions_type_difficulty
    ON questions (question_type, difficulty);
ANALYZE questions;

EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
SELECT id, question_type, difficulty, domain, skill
FROM questions
WHERE domain = 'Algebra'
  AND skill = 'Linear equations in one variable'
  AND difficulty = 'easy'
  AND question_type = 'MCQ'
ORDER BY created_at DESC, id
LIMIT 20;

-- [5d] Đếm chọn lọc CÓ index (bôi đen 5d rồi F5) -> thấy "Bitmap Index Scan"
EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
SELECT count(*)
FROM questions
WHERE skill = 'Linear equations in one variable'
  AND difficulty = 'easy'
  AND question_type = 'MCQ';

-- [5e] Dọn sạch 60.000 câu tạm (bôi đen 5e rồi F5)
ROLLBACK;

-- [5f] BONUS (tùy chọn — chạy trên DB local có ngân hàng câu hỏi lớn hơn)
--      Bôi đen từng câu SELECT/EXPLAIN để xem số lượng câu và execution plan thực tế.
SELECT COUNT(*) AS total_questions,
       COUNT(*) FILTER (WHERE question_type = 'MCQ') AS mcq_count,
       COUNT(*) FILTER (WHERE question_type = 'SPR') AS spr_count
FROM questions;

EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
SELECT id, question_type, difficulty, domain, skill
FROM questions
WHERE domain = 'Algebra'
  AND skill = 'Linear equations in one variable'
  AND difficulty = 'easy'
  AND question_type = 'MCQ'
ORDER BY created_at DESC, id
LIMIT 20;


-- ============================================================================
-- BƯỚC 6: Trigger bảo vệ loại câu hỏi & publish guard (3 chốt chặn)
-- ============================================================================

-- [6a] Demo lỗi ĐỎ trực tiếp trên màn hình: cố thêm option A vào câu SPR 444...446
--      Kỳ vọng ở tab Messages: ERROR: question_options only allowed for MCQ questions
INSERT INTO question_options (question_id, option_code, option_text, display_order)
VALUES ('44444444-4444-4444-4444-444444444446'::uuid, 'A', 'must fail', 99);

-- [6b] Demo lỗi ĐỎ trực tiếp: cố đăng đề draft rỗng (Test 3)
--      Kỳ vọng ở tab Messages: ERROR: cannot publish test ...: it has no sections/modules
UPDATE tests
SET status = 'published'
WHERE id = '00000000-0000-4000-8000-000000000932'::uuid;

-- [6c] Demo an toàn đủ cả 3 chốt publish guard + loại câu hỏi (xem tab Messages -> NOTICE)
DO $$
DECLARE
    v_test    uuid;
    v_section uuid;
    v_mcq     uuid;
    v_spr     uuid;
    v_option  uuid;
BEGIN
    -- Chốt loại câu hỏi
    BEGIN
        INSERT INTO question_options (question_id, option_code, option_text, display_order)
        VALUES ('44444444-4444-4444-4444-444444444446'::uuid, 'A', 'must fail', 99);
    EXCEPTION WHEN check_violation THEN
        RAISE NOTICE '[PASS 1] Chan them option cho cau SPR: %', SQLERRM;
    END;

    -- Tạo đề draft rỗng
    INSERT INTO tests (title, status, visibility)
    VALUES ('demo publish guard test', 'draft', 'public')
    RETURNING id INTO v_test;

    -- Chốt 1: chưa có module
    BEGIN
        UPDATE tests SET status = 'published' WHERE id = v_test;
    EXCEPTION WHEN check_violation THEN
        RAISE NOTICE '[PASS 2] Publish guard chot 1 (khong module): %', SQLERRM;
    END;

    -- Chốt 2: có module nhưng chưa có câu
    INSERT INTO test_sections (test_id, section_name, module_number, time_limit_minutes)
    VALUES (v_test, 'MATH', 1, 35)
    RETURNING id INTO v_section;

    BEGIN
        UPDATE tests SET status = 'published' WHERE id = v_test;
    EXCEPTION WHEN check_violation THEN
        RAISE NOTICE '[PASS 3] Publish guard chot 2 (chua co cau): %', SQLERRM;
    END;

    -- Chốt 3: có câu MCQ & SPR nhưng thiếu đáp án
    INSERT INTO questions (question_type, question_text, difficulty, domain, skill)
    VALUES ('MCQ', 'demo MCQ without key', 'easy', 'Algebra', 'Linear equations in one variable')
    RETURNING id INTO v_mcq;
    INSERT INTO question_options (question_id, option_code, option_text, display_order)
    VALUES (v_mcq, 'A', '1', 1)
    RETURNING id INTO v_option;
    INSERT INTO questions (question_type, question_text, difficulty, domain, skill)
    VALUES ('SPR', 'demo SPR without key', 'easy', 'Algebra', 'Linear equations in one variable')
    RETURNING id INTO v_spr;
    INSERT INTO test_questions (test_section_id, question_id, position)
    VALUES (v_section, v_mcq, 1), (v_section, v_spr, 2);

    BEGIN
        UPDATE tests SET status = 'published' WHERE id = v_test;
    EXCEPTION WHEN check_violation THEN
        RAISE NOTICE '[PASS 4] Publish guard chot 3 (thieu dap an): %', SQLERRM;
    END;

    -- Bổ sung đủ đáp án -> đăng đề thành công
    INSERT INTO question_correct_options (question_id, option_id) VALUES (v_mcq, v_option);
    INSERT INTO question_spr_accepted_answers (question_id, accepted_answer) VALUES (v_spr, '7');
    UPDATE tests SET status = 'published' WHERE id = v_test;
    RAISE NOTICE '[PASS 5] Du module + cau + dap an -> dang de THANH CONG!';

    -- Dọn sạch
    DELETE FROM questions WHERE id IN (v_mcq, v_spr);
    DELETE FROM tests WHERE id = v_test;
END $$;


-- ============================================================================
-- BƯỚC 7: Chạy trọn 9 kiểm tra ASSERT của database/demo/verification-checks.sql
-- Kỳ vọng Data Output: verification-checks: ALL ASSERTIONS PASSED
-- ============================================================================
DO $$
DECLARE n int;
BEGIN
    SELECT count(*) INTO n
    FROM test_attempts ta JOIN profiles p ON p.id = ta.user_id
    WHERE ta.submitted_at < p.created_at;
    ASSERT n = 0, format('submitted before account creation: %s rows', n);
END $$;
DO $$
DECLARE n int;
BEGIN
    SELECT count(*) INTO n
    FROM test_attempts ta JOIN group_memberships gm ON gm.user_id = ta.user_id
    WHERE ta.submitted_at IS NOT NULL AND ta.submitted_at < gm.joined_at;
    ASSERT n = 0, format('submitted before joining class: %s rows', n);
END $$;
DO $$
DECLARE n int;
BEGIN
    SELECT count(*) INTO n
    FROM test_group_assignments a JOIN teacher_groups g ON g.id = a.group_id
    WHERE a.assigned_by_user_id <> g.teacher_id;
    ASSERT n = 0, format('assignment assigner is not class teacher: %s rows', n);
END $$;
DO $$
DECLARE n int;
BEGIN
    SELECT count(DISTINCT (submitted_at AT TIME ZONE 'UTC')::date) INTO n
    FROM test_attempts
    WHERE user_id = '11111111-1111-1111-1111-111111111111'::uuid
      AND submitted_at IS NOT NULL
      AND (submitted_at AT TIME ZONE 'UTC')::date IN (DATE '2026-12-25', DATE '2026-12-26', DATE '2026-12-27');
    ASSERT n >= 2, format('demo student tail streak days = %s, expected >= 2', n);
END $$;
DO $$
BEGIN
    BEGIN
        INSERT INTO question_options (question_id, option_code, option_text, display_order)
        VALUES ('44444444-4444-4444-4444-444444444446'::uuid, 'A', 'must fail', 99);
        RAISE EXCEPTION 'expected question-type trigger to reject option for SPR question';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
END $$;
DO $$
DECLARE empty_test uuid;
BEGIN
    INSERT INTO tests (title, status, visibility)
    VALUES ('verification empty test', 'draft', 'public')
    RETURNING id INTO empty_test;
    BEGIN
        UPDATE tests SET status = 'published' WHERE id = empty_test;
        RAISE EXCEPTION 'expected publish guard to reject empty test';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    DELETE FROM tests WHERE id = empty_test;
END $$;
DO $$
DECLARE n int;
BEGIN
    SELECT count(*) INTO n FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname IN ('idx_questions_skill_difficulty_type',
                        'idx_questions_domain_skill',
                        'idx_questions_type_difficulty');
    ASSERT n = 3, format('question secondary indexes found = %s, expected 3', n);
END $$;
DO $$
DECLARE n int;
BEGIN
    SELECT count(*) INTO n FROM questions
    WHERE domain = 'Algebra'
      AND skill = 'Linear equations in one variable'
      AND difficulty = 'easy'
      AND question_type = 'MCQ';
    ASSERT n > 0, 'R1.Q7 demo filter returned 0 rows';
END $$;
DO $$
DECLARE
    v_test uuid; v_section uuid; v_mcq uuid; v_spr uuid; v_option uuid;
BEGIN
    INSERT INTO tests (title, status, visibility)
    VALUES ('verification answer-key test', 'draft', 'public') RETURNING id INTO v_test;
    INSERT INTO test_sections (test_id, section_name, module_number, time_limit_minutes)
    VALUES (v_test, 'MATH', 1, 35) RETURNING id INTO v_section;
    INSERT INTO questions (question_type, question_text, difficulty, domain, skill)
    VALUES ('MCQ', 'verification MCQ without correct option', 'easy',
            'Algebra', 'Linear equations in one variable') RETURNING id INTO v_mcq;
    INSERT INTO question_options (question_id, option_code, option_text, display_order)
    VALUES (v_mcq, 'A', '1', 1) RETURNING id INTO v_option;
    INSERT INTO questions (question_type, question_text, difficulty, domain, skill)
    VALUES ('SPR', 'verification SPR without accepted answer', 'easy',
            'Algebra', 'Linear equations in one variable') RETURNING id INTO v_spr;
    INSERT INTO test_questions (test_section_id, question_id, position)
    VALUES (v_section, v_mcq, 1), (v_section, v_spr, 2);
    BEGIN
        UPDATE tests SET status = 'published' WHERE id = v_test;
        RAISE EXCEPTION 'expected publish guard to reject test with answer-less questions';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    INSERT INTO question_correct_options (question_id, option_id) VALUES (v_mcq, v_option);
    BEGIN
        UPDATE tests SET status = 'published' WHERE id = v_test;
        RAISE EXCEPTION 'expected publish guard to reject test whose SPR has no accepted answer';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    INSERT INTO question_spr_accepted_answers (question_id, accepted_answer) VALUES (v_spr, '7');
    UPDATE tests SET status = 'published' WHERE id = v_test;
    DELETE FROM questions WHERE id IN (v_mcq, v_spr);
    DELETE FROM tests WHERE id = v_test;
END $$;
SELECT 'verification-checks: ALL ASSERTIONS PASSED (9/9)' AS result;
