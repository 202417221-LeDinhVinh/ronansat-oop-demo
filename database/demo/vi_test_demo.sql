-- Script test phan R2 + R4 (procedure cham diem, 2 trigger va view leaderboard)

DELETE FROM test_attempts
WHERE id IN (
    'f0000000-0000-0000-0000-000000000501'::uuid,
    'f0000000-0000-0000-0000-000000000502'::uuid
);
DELETE FROM user_review_reasons
WHERE id IN (
    'f0000000-0000-0000-0000-000000000701'::uuid,
    'f0000000-0000-0000-0000-000000000702'::uuid
);
DELETE FROM tests WHERE id = 'f0000000-0000-0000-0000-000000000201'::uuid;
DELETE FROM questions
WHERE id IN (
    'f0000000-0000-0000-0000-000000000401'::uuid,
    'f0000000-0000-0000-0000-000000000402'::uuid
);
DELETE FROM profiles
WHERE id IN (
    'f0000000-0000-0000-0000-000000000101'::uuid,
    'f0000000-0000-0000-0000-000000000102'::uuid
);

INSERT INTO roles (name) VALUES ('student') ON CONFLICT (name) DO NOTHING;

INSERT INTO profiles (id, username, display_name, email, password_hash) VALUES
    ('f0000000-0000-0000-0000-000000000101'::uuid, 'vi_demo_an',   'Nguyen Van An', 'an.demo@ronansat.local',   '$2b$10$demo_hash_an'),
    ('f0000000-0000-0000-0000-000000000102'::uuid, 'vi_demo_binh', 'Tran Thi Binh', 'binh.demo@ronansat.local', '$2b$10$demo_hash_binh');

INSERT INTO user_roles (user_id, role_id)
SELECT p.id, r.id
FROM profiles p
CROSS JOIN roles r
WHERE p.id IN (
    'f0000000-0000-0000-0000-000000000101'::uuid,
    'f0000000-0000-0000-0000-000000000102'::uuid
)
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
VALUES (
    'f0000000-0000-0000-0000-000000000601'::uuid,
    'f0000000-0000-0000-0000-000000000501'::uuid,
    'f0000000-0000-0000-0000-000000000201'::uuid,
    'f0000000-0000-0000-0000-000000000301'::uuid,
    'f0000000-0000-0000-0000-000000000401'::uuid,
    'f0000000-0000-0000-0000-000000000411'::uuid
);

INSERT INTO attempt_answers (id, attempt_id, test_id, test_section_id, question_id, text_answer)
VALUES (
    'f0000000-0000-0000-0000-000000000602'::uuid,
    'f0000000-0000-0000-0000-000000000501'::uuid,
    'f0000000-0000-0000-0000-000000000201'::uuid,
    'f0000000-0000-0000-0000-000000000302'::uuid,
    'f0000000-0000-0000-0000-000000000402'::uuid,
    '0.5'
);

INSERT INTO test_attempts (id, user_id, test_id, mode, sectional_section_name, sectional_module_number)
VALUES ('f0000000-0000-0000-0000-000000000502'::uuid, 'f0000000-0000-0000-0000-000000000102'::uuid, 'f0000000-0000-0000-0000-000000000201'::uuid, 'sectional', 'MATH', 1);

INSERT INTO attempt_answers (id, attempt_id, test_id, test_section_id, question_id, text_answer)
VALUES (
    'f0000000-0000-0000-0000-000000000603'::uuid,
    'f0000000-0000-0000-0000-000000000502'::uuid,
    'f0000000-0000-0000-0000-000000000201'::uuid,
    'f0000000-0000-0000-0000-000000000302'::uuid,
    'f0000000-0000-0000-0000-000000000402'::uuid,
    '99'
);

-- Test procedure cham diem (full_length & sectional) + chan nop trung
CALL submit_and_grade_attempt('f0000000-0000-0000-0000-000000000501'::uuid);
CALL submit_and_grade_attempt('f0000000-0000-0000-0000-000000000502'::uuid);

DO $$
DECLARE
    r_an   RECORD;
    r_binh RECORD;
BEGIN
    SELECT reading_score, math_score, total_score INTO r_an
    FROM test_attempts WHERE id = 'f0000000-0000-0000-0000-000000000501'::uuid;
    ASSERT r_an.reading_score = 800 AND r_an.math_score = 800 AND r_an.total_score = 1600,
        format('An expected 800/800/1600, got %s/%s/%s', r_an.reading_score, r_an.math_score, r_an.total_score);

    SELECT reading_score, math_score, total_score INTO r_binh
    FROM test_attempts WHERE id = 'f0000000-0000-0000-0000-000000000502'::uuid;
    ASSERT r_binh.reading_score IS NULL AND r_binh.math_score = 200 AND r_binh.total_score IS NULL,
        format('Binh expected NULL/200/NULL, got %s/%s/%s', r_binh.reading_score, r_binh.math_score, r_binh.total_score);

    BEGIN
        CALL submit_and_grade_attempt('f0000000-0000-0000-0000-000000000501'::uuid);
        RAISE EXCEPTION 'Expected double-submit to fail';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
END $$;

-- Test trigger 1: chan sua dap an sau khi nop
DO $$
BEGIN
    BEGIN
        UPDATE attempt_answers
        SET text_answer = '0.5'
        WHERE id = 'f0000000-0000-0000-0000-000000000603'::uuid;
        RAISE EXCEPTION 'Expected trigger 1 to block UPDATE';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
END $$;

-- Test trigger 2: chan gan nhan cau dung & nhan cua user khac
DO $$
BEGIN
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
END $$;

SELECT * FROM v_student_leaderboard ORDER BY rank, username;
