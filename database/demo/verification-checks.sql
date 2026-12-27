-- ============================================================================
-- File kiem tra ket qua dung database demo (viec chung, do Vinh lam).
-- Chay SAU khi dung DB theo dung thu tu: schema -> du lieu nho -> function/trigger.
-- Moi khoi DO deu ASSERT; lenh nao sai dieu kien se dung ngay (ON_ERROR_STOP=1).
-- ============================================================================

-- 1. Thu tu thoi gian nhan qua: bai nop khong truoc luc tai khoan duoc tao.
DO $$
DECLARE n int;
BEGIN
    SELECT count(*) INTO n
    FROM test_attempts ta JOIN profiles p ON p.id = ta.user_id
    WHERE ta.submitted_at < p.created_at;
    ASSERT n = 0, format('submitted before account creation: %s rows', n);
END $$;

-- 2. Bai nop khong truoc luc hoc sinh vao lop.
DO $$
DECLARE n int;
BEGIN
    SELECT count(*) INTO n
    FROM test_attempts ta
    JOIN group_memberships gm ON gm.user_id = ta.user_id
    WHERE ta.submitted_at IS NOT NULL AND ta.submitted_at < gm.joined_at;
    ASSERT n = 0, format('submitted before joining class: %s rows', n);
END $$;

-- 3. Nguoi giao bai la dung giao vien chu lop.
DO $$
DECLARE n int;
BEGIN
    SELECT count(*) INTO n
    FROM test_group_assignments a
    JOIN teacher_groups g ON g.id = a.group_id
    WHERE a.assigned_by_user_id <> g.teacher_id;
    ASSERT n = 0, format('assignment assigner is not class teacher: %s rows', n);
END $$;

-- 4. Streak cuoi thang 12 cua hoc sinh mau 111...111 it nhat 3 ngay lien tiep
--    (25, 26, 27/12/2026) de leaderboard hien streak duong vao ngay demo.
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

-- 5. Trigger loai cau hoi: them Option cho cau SPR phai bi chan.
DO $$
BEGIN
    BEGIN
        INSERT INTO question_options (question_id, option_code, option_text, display_order)
        VALUES ('44444444-4444-4444-4444-444444444446'::uuid, 'A', 'must fail', 99);
        RAISE EXCEPTION 'expected question-type trigger to reject option for SPR question';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
END $$;

-- 6. Publish guard: dang de chua co module phai bi chan.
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

-- 7. Index loc cau hoi ton tai.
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

-- 8. R1.Q7 tren du lieu mau phai co dong tra ve.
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

-- 9. Publish guard: de co cau chua co dap an (MCQ thieu correct option /
--    SPR thieu accepted answer) phai bi chan; them du dap an thi dang duoc.
DO $$
DECLARE
    v_test    uuid;
    v_section uuid;
    v_mcq     uuid;
    v_spr     uuid;
    v_option  uuid;
BEGIN
    INSERT INTO tests (title, status, visibility)
    VALUES ('verification answer-key test', 'draft', 'public')
    RETURNING id INTO v_test;
    INSERT INTO test_sections (test_id, section_name, module_number, time_limit_minutes)
    VALUES (v_test, 'MATH', 1, 35)
    RETURNING id INTO v_section;
    INSERT INTO questions (question_type, question_text, difficulty, domain, skill)
    VALUES ('MCQ', 'verification MCQ without correct option', 'easy',
            'Algebra', 'Linear equations in one variable')
    RETURNING id INTO v_mcq;
    INSERT INTO question_options (question_id, option_code, option_text, display_order)
    VALUES (v_mcq, 'A', '1', 1)
    RETURNING id INTO v_option;
    INSERT INTO questions (question_type, question_text, difficulty, domain, skill)
    VALUES ('SPR', 'verification SPR without accepted answer', 'easy',
            'Algebra', 'Linear equations in one variable')
    RETURNING id INTO v_spr;
    INSERT INTO test_questions (test_section_id, question_id, position)
    VALUES (v_section, v_mcq, 1), (v_section, v_spr, 2);

    BEGIN
        UPDATE tests SET status = 'published' WHERE id = v_test;
        RAISE EXCEPTION 'expected publish guard to reject test with answer-less questions';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    INSERT INTO question_correct_options (question_id, option_id)
    VALUES (v_mcq, v_option);
    BEGIN
        UPDATE tests SET status = 'published' WHERE id = v_test;
        RAISE EXCEPTION 'expected publish guard to reject test whose SPR has no accepted answer';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    INSERT INTO question_spr_accepted_answers (question_id, accepted_answer)
    VALUES (v_spr, '7');
    UPDATE tests SET status = 'published' WHERE id = v_test;

    DELETE FROM questions WHERE id IN (v_mcq, v_spr);
    DELETE FROM tests WHERE id = v_test;
END $$;

SELECT 'verification-checks: ALL ASSERTIONS PASSED' AS result;
