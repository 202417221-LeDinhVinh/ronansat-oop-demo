-- ============================================================================
-- KỊCH BẢN DEMO SQL — VĨ (MẢNG R2 & R4: CHẤM ĐIỂM, TRIGGER KHÓA/NHÃN, STREAK & XẾP HẠNG)
-- Chạy trong pgAdmin 4 Query Tool (100% SQL thuần, KHÔNG có lệnh \echo/\set của psql)
-- Database: ronansat_demo (seed 42 — đã nạp vi_attempts_scoring.sql SAU dữ liệu!)
--
-- ⚠️ TUYỆT ĐỐI KHÔNG NẠP vi_attempts_scoring.sql VÀO SUPABASE CLOUD!
--
-- ID MẪU ĐÃ KIỂM CHỨNG:
--   * Học sinh mẫu:            11111111-1111-1111-1111-111111111111 (local_user_4)
--   * Attempt ĐÃ NỘP (98 câu): 00000000-0000-4000-8000-000000000938
--     (55 đúng, 37 sai, 6 bỏ trống — KHÔNG dùng 5555...555 vì lượt đó có 0 câu!)
--   * Đáp án ĐÚNG trong 0938:  00000000-0000-4000-8000-000000000939 (MCQ)
--   * Đáp án SPR trong 0938:   00000000-0000-4000-8000-000000000958 (text_answer='45')
--   * Đáp án SAI chưa gắn:     00000000-0000-4000-8000-000000000942
--   * Nhãn của học sinh 1111:  aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa ('Careless reading')
--   * Nhãn của học sinh eeee:  00000000-0000-4000-8000-000000004294 ('Concept gap')
-- ============================================================================

-- ============================================================================
-- BƯỚC 1 (Slide 27 #4): Streak dẫn xuất bằng gaps-and-islands (KHÔNG có bảng user_streaks)
-- ============================================================================

-- [1a] Xem 4 ngày nộp phân biệt theo UTC của học sinh mẫu 1111...
--      Kỳ vọng: 2026-12-20, 2026-12-25, 2026-12-26, 2026-12-27 (4 ngày -> chuỗi cuối 3 ngày!)
SELECT DISTINCT (submitted_at AT TIME ZONE 'UTC')::date AS submitted_day_utc
FROM test_attempts
WHERE user_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND submitted_at IS NOT NULL
ORDER BY submitted_day_utc;

-- [1b] R4.Q1 — Tính longest_streak_days & current_streak_days (ngày 28/12/2026 -> ra 3 và 3!)
WITH distinct_days AS (
    SELECT DISTINCT (ta.submitted_at AT TIME ZONE 'UTC')::date AS day
    FROM test_attempts ta
    WHERE ta.user_id = '11111111-1111-1111-1111-111111111111'::uuid
      AND ta.submitted_at IS NOT NULL
),
islands AS (
    SELECT
        day,
        day - (ROW_NUMBER() OVER (ORDER BY day))::int AS island_key
    FROM distinct_days
),
runs AS (
    SELECT
        island_key,
        COUNT(*) AS run_length,
        MAX(day) AS run_end_day
    FROM islands
    GROUP BY island_key
),
bounds AS (
    SELECT MAX(day) AS last_day FROM distinct_days
)
SELECT
    p.id AS user_id,
    p.username,
    COALESCE((SELECT MAX(run_length) FROM runs), 0) AS longest_streak_days,
    COALESCE((
        SELECT r.run_length
        FROM runs r, bounds b
        WHERE r.run_end_day = b.last_day
          AND b.last_day >= (now() AT TIME ZONE 'UTC')::date - 1
    ), 0) AS current_streak_days
FROM profiles p
WHERE p.id = '11111111-1111-1111-1111-111111111111'::uuid;


-- ============================================================================
-- BƯỚC 2: View bảng xếp hạng v_student_leaderboard (DENSE_RANK, gồm cả HS 0 attempt)
-- ============================================================================
SELECT rank, username, display_name, best_score, current_streak_days, completed_attempts
FROM v_student_leaderboard
ORDER BY rank, username;


-- ============================================================================
-- BƯỚC 3: Tạo lượt thi mới -> ghi MCQ + SPR '10/4' -> CALL submit_and_grade_attempt
-- CHÚ Ý: Phải chạy trong BEGIN ... ROLLBACK vì trigger khóa bài chặn DELETE
--        mọi đáp án của lượt đã nộp (kể cả DELETE ... CASCADE từ test_attempts)!
-- ============================================================================

-- [3a] Bôi đen từ BEGIN đến hết SELECT thứ 2 rồi F5
--      Kỳ vọng: câu MCQ (option D) -> is_correct = true,
--               câu SPR ('10/4' khớp accepted '2.5'/'5/2') -> is_correct = true!
BEGIN;

INSERT INTO test_attempts (id, user_id, test_id, mode)
VALUES (
    '55555555-5555-5555-5555-555555555551'::uuid,
    '11111111-1111-1111-1111-111111111111'::uuid,
    '22222222-2222-2222-2222-222222222222'::uuid,
    'full_length'
);

-- Câu 1 (pos 1): MCQ 444...444 chọn đúng option D (0000...0032)
INSERT INTO attempt_answers (attempt_id, test_id, test_section_id, question_id, selected_option_id)
VALUES (
    '55555555-5555-5555-5555-555555555551'::uuid,
    '22222222-2222-2222-2222-222222222222'::uuid,
    '33333333-3333-3333-3333-333333333333'::uuid,
    '44444444-4444-4444-4444-444444444444'::uuid,
    '00000000-0000-4000-8000-000000000032'::uuid
);

-- Câu 2 (pos 2): SPR 444...446 điền phân số '10/4' (tương đương 2.5 và 5/2!)
INSERT INTO attempt_answers (attempt_id, test_id, test_section_id, question_id, text_answer)
VALUES (
    '55555555-5555-5555-5555-555555555551'::uuid,
    '22222222-2222-2222-2222-222222222222'::uuid,
    '33333333-3333-3333-3333-333333333333'::uuid,
    '44444444-4444-4444-4444-444444444446'::uuid,
    '10/4'
);

-- Nộp và chấm điểm bằng procedure trong 1 lời gọi:
CALL submit_and_grade_attempt('55555555-5555-5555-5555-555555555551'::uuid);

-- Xem kết quả chấm từng câu (cả 2 đều is_correct = true!):
SELECT q.question_type, aa.selected_option_id, aa.text_answer, aa.is_correct
FROM attempt_answers aa
JOIN questions q ON q.id = aa.question_id
WHERE aa.attempt_id = '55555555-5555-5555-5555-555555555551'::uuid
ORDER BY q.question_type;

-- [3b] (Tùy chọn) Gọi nộp LẦN 2 -> kỳ vọng lỗi ĐỎ: Attempt ... was already submitted
--      Lưu ý: sau lỗi này transaction đang ở trạng thái aborted -> chạy tiếp 3c!
CALL submit_and_grade_attempt('55555555-5555-5555-5555-555555555551'::uuid);

-- [3c] BẮT BUỘC chạy để dọn sạch attempt tạm 5555...551
ROLLBACK;


-- ============================================================================
-- BƯỚC 4: Hai trigger của Vĩ (chạy riêng từng câu để xem lỗi ĐỎ ở tab Messages!)
-- ============================================================================

-- [4a] Trigger 1 (trg_lock_submitted_attempt_answers): cố sửa đáp án SPR đã nộp
--      Kỳ vọng: ERROR: Cannot modify answers of a submitted attempt (0000...0938)
UPDATE attempt_answers
SET text_answer = '999'
WHERE id = '00000000-0000-4000-8000-000000000958'::uuid;

-- [4b] Trigger 2a (trg_validate_attempt_answer_reason): gắn nhãn vào câu ĐÚNG
--      Kỳ vọng: ERROR: Cannot tag a review reason on a correct answer (0000...0939)
INSERT INTO attempt_answer_reasons (attempt_answer_id, reason_id)
VALUES (
    '00000000-0000-4000-8000-000000000939'::uuid,
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid
);

-- [4c] Trigger 2b: gắn nhãn của HỌC SINH KHÁC (eeee...) vào câu sai của 1111...
--      Kỳ vọng: ERROR: Review reason (...) does not belong to attempt owner (1111...)
INSERT INTO attempt_answer_reasons (attempt_answer_id, reason_id)
VALUES (
    '00000000-0000-4000-8000-000000000942'::uuid,
    '00000000-0000-4000-8000-000000004294'::uuid
);

-- [4d] Gắn nhãn HỢP LỆ (câu sai 0942 + nhãn của chính 1111...) trong BEGIN ... ROLLBACK
BEGIN;
INSERT INTO attempt_answer_reasons (attempt_answer_id, reason_id)
VALUES (
    '00000000-0000-4000-8000-000000000942'::uuid,
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid
)
RETURNING attempt_answer_id, reason_id, created_at;
ROLLBACK;


-- ============================================================================
-- BƯỚC 5: R2.Q6 — Phân tích attempt 0000...0938 theo domain/skill/difficulty
-- Kỳ vọng: Tổng 98 câu (55 correct, 37 wrong, 6 omitted)
-- ============================================================================
WITH attempt_questions AS (
    SELECT
        q.id AS question_id,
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
    WHERE ta.id = '00000000-0000-4000-8000-000000000938'::uuid
)
SELECT
    domain,
    skill,
    difficulty,
    COUNT(*)                                    AS total_questions,
    COUNT(*) FILTER (WHERE is_correct IS TRUE)  AS correct_count,
    COUNT(*) FILTER (WHERE is_correct IS FALSE) AS wrong_count,
    COUNT(*) FILTER (WHERE NOT answered)        AS omitted_count
FROM attempt_questions
GROUP BY domain, skill, difficulty
ORDER BY domain, skill, difficulty;


-- ============================================================================
-- BƯỚC 6: Toàn bộ kịch bản test vi_test_demo.sql bọc BEGIN ... ROLLBACK
-- (Không để lại 2 user vi_demo_an / vi_demo_binh hay đề SAT Demo Vi trong DB!)
-- ============================================================================
BEGIN;

INSERT INTO roles (name) VALUES ('student') ON CONFLICT (name) DO NOTHING;

INSERT INTO profiles (id, username, display_name, email, password_hash) VALUES
    ('f0000000-0000-0000-0000-000000000101'::uuid, 'vi_demo_an',   'Nguyen Van An', 'an.demo@ronansat.local',   '$2b$10$demo_hash_an'),
    ('f0000000-0000-0000-0000-000000000102'::uuid, 'vi_demo_binh', 'Tran Thi Binh', 'binh.demo@ronansat.local', '$2b$10$demo_hash_binh');

INSERT INTO user_roles (user_id, role_id)
SELECT p.id, r.id
FROM profiles p CROSS JOIN roles r
WHERE p.id IN ('f0000000-0000-0000-0000-000000000101'::uuid,
               'f0000000-0000-0000-0000-000000000102'::uuid)
  AND r.name = 'student'
ON CONFLICT DO NOTHING;

INSERT INTO tests (id, title, status, visibility)
VALUES ('f0000000-0000-0000-0000-000000000201'::uuid, 'SAT Demo Vi', 'published', 'public');

INSERT INTO test_sections (id, test_id, section_name, module_number, time_limit_minutes) VALUES
    ('f0000000-0000-0000-0000-000000000301'::uuid, 'f0000000-0000-0000-0000-000000000201'::uuid, 'READING_WRITING', 1, 32),
    ('f0000000-0000-0000-0000-000000000302'::uuid, 'f0000000-0000-0000-0000-000000000201'::uuid, 'MATH',            1, 35);

INSERT INTO questions (id, question_type, question_text, difficulty, points, domain, skill) VALUES
    ('f0000000-0000-0000-0000-000000000401'::uuid, 'MCQ', 'Which choice completes the text?', 'easy',   1, 'Information and Ideas', 'Central Ideas'),
    ('f0000000-0000-0000-0000-000000000402'::uuid, 'SPR', 'If 2x = 1, what is x?',            'medium', 1, 'Algebra',               'Linear equations');

INSERT INTO test_questions (test_section_id, question_id, position) VALUES
    ('f0000000-0000-0000-0000-000000000301'::uuid, 'f0000000-0000-0000-0000-000000000401'::uuid, 1),
    ('f0000000-0000-0000-0000-000000000302'::uuid, 'f0000000-0000-0000-0000-000000000402'::uuid, 1);

INSERT INTO question_options (id, question_id, option_code, option_text, display_order) VALUES
    ('f0000000-0000-0000-0000-000000000411'::uuid, 'f0000000-0000-0000-0000-000000000401'::uuid, 'A', 'Correct choice', 1),
    ('f0000000-0000-0000-0000-000000000412'::uuid, 'f0000000-0000-0000-0000-000000000401'::uuid, 'B', 'Wrong choice',   2);

INSERT INTO question_correct_options (question_id, option_id)
VALUES ('f0000000-0000-0000-0000-000000000401'::uuid, 'f0000000-0000-0000-0000-000000000411'::uuid);

INSERT INTO question_spr_accepted_answers (question_id, accepted_answer)
VALUES ('f0000000-0000-0000-0000-000000000402'::uuid, '1/2');

INSERT INTO user_review_reasons (id, user_id, label) VALUES
    ('f0000000-0000-0000-0000-000000000701'::uuid, 'f0000000-0000-0000-0000-000000000101'::uuid, 'Doc au de bai'),
    ('f0000000-0000-0000-0000-000000000702'::uuid, 'f0000000-0000-0000-0000-000000000102'::uuid, 'Tinh nham');

INSERT INTO test_attempts (id, user_id, test_id, mode)
VALUES ('f0000000-0000-0000-0000-000000000501'::uuid, 'f0000000-0000-0000-0000-000000000101'::uuid, 'f0000000-0000-0000-0000-000000000201'::uuid, 'full_length');
INSERT INTO attempt_answers (id, attempt_id, test_id, test_section_id, question_id, selected_option_id)
VALUES ('f0000000-0000-0000-0000-000000000601'::uuid, 'f0000000-0000-0000-0000-000000000501'::uuid, 'f0000000-0000-0000-0000-000000000201'::uuid, 'f0000000-0000-0000-0000-000000000301'::uuid, 'f0000000-0000-0000-0000-000000000401'::uuid, 'f0000000-0000-0000-0000-000000000411'::uuid);
INSERT INTO attempt_answers (id, attempt_id, test_id, test_section_id, question_id, text_answer)
VALUES ('f0000000-0000-0000-0000-000000000602'::uuid, 'f0000000-0000-0000-0000-000000000501'::uuid, 'f0000000-0000-0000-0000-000000000201'::uuid, 'f0000000-0000-0000-0000-000000000302'::uuid, 'f0000000-0000-0000-0000-000000000402'::uuid, '0.5');

INSERT INTO test_attempts (id, user_id, test_id, mode, sectional_section_name, sectional_module_number)
VALUES ('f0000000-0000-0000-0000-000000000502'::uuid, 'f0000000-0000-0000-0000-000000000102'::uuid, 'f0000000-0000-0000-0000-000000000201'::uuid, 'sectional', 'MATH', 1);
INSERT INTO attempt_answers (id, attempt_id, test_id, test_section_id, question_id, text_answer)
VALUES ('f0000000-0000-0000-0000-000000000603'::uuid, 'f0000000-0000-0000-0000-000000000502'::uuid, 'f0000000-0000-0000-0000-000000000201'::uuid, 'f0000000-0000-0000-0000-000000000302'::uuid, 'f0000000-0000-0000-0000-000000000402'::uuid, '99');

CALL submit_and_grade_attempt('f0000000-0000-0000-0000-000000000501'::uuid);
CALL submit_and_grade_attempt('f0000000-0000-0000-0000-000000000502'::uuid);

DO $$
DECLARE r_an RECORD; r_binh RECORD;
BEGIN
    SELECT reading_score, math_score, total_score INTO r_an FROM test_attempts WHERE id = 'f0000000-0000-0000-0000-000000000501'::uuid;
    ASSERT r_an.reading_score = 800 AND r_an.math_score = 800 AND r_an.total_score = 1600,
        format('An expected 800/800/1600, got %s/%s/%s', r_an.reading_score, r_an.math_score, r_an.total_score);

    SELECT reading_score, math_score, total_score INTO r_binh FROM test_attempts WHERE id = 'f0000000-0000-0000-0000-000000000502'::uuid;
    ASSERT r_binh.reading_score IS NULL AND r_binh.math_score = 200 AND r_binh.total_score IS NULL,
        format('Binh expected NULL/200/NULL, got %s/%s/%s', r_binh.reading_score, r_binh.math_score, r_binh.total_score);

    BEGIN
        CALL submit_and_grade_attempt('f0000000-0000-0000-0000-000000000501'::uuid);
        RAISE EXCEPTION 'Expected double-submit to fail';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    BEGIN
        UPDATE attempt_answers SET text_answer = '0.5' WHERE id = 'f0000000-0000-0000-0000-000000000603'::uuid;
        RAISE EXCEPTION 'Expected trigger 1 to block UPDATE';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    BEGIN
        INSERT INTO attempt_answer_reasons (attempt_answer_id, reason_id)
        VALUES ('f0000000-0000-0000-0000-000000000601'::uuid, 'f0000000-0000-0000-0000-000000000701'::uuid);
        RAISE EXCEPTION 'Expected trigger 2 to reject correct answer';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    BEGIN
        INSERT INTO attempt_answer_reasons (attempt_answer_id, reason_id)
        VALUES ('f0000000-0000-0000-0000-000000000603'::uuid, 'f0000000-0000-0000-0000-000000000701'::uuid);
        RAISE EXCEPTION 'Expected trigger 2 to reject other user reason';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    INSERT INTO attempt_answer_reasons (attempt_answer_id, reason_id)
    VALUES ('f0000000-0000-0000-0000-000000000603'::uuid, 'f0000000-0000-0000-0000-000000000702'::uuid);

    RAISE NOTICE 'vi_test_demo: ALL CHECKS PASSED!';
END $$;

ROLLBACK;
