-- ============================================================================
-- Kiểm tra phần của Long: người dùng, lớp học, báo cáo lớp.
-- Chạy SAU khi dựng DB: schema -> dữ liệu nhỏ -> functions-triggers/*.sql.
-- Cách chạy: psql -v ON_ERROR_STOP=1 -f database/demo/long-verification-checks.sql
-- Mỗi khối DO tự kiểm tra, sai là dừng ngay. Tất cả nằm trong một transaction
-- rồi ROLLBACK nên không đổi dữ liệu.
-- ============================================================================
BEGIN;

-- Một học sinh không có role teacher và một lớp đang có, dùng cho mục 1-3.
CREATE TEMP TABLE chk ON COMMIT DROP AS
SELECT
    (SELECT p.id FROM profiles p
     WHERE NOT EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                       WHERE ur.user_id = p.id AND r.name = 'teacher')
     ORDER BY p.username LIMIT 1) AS student_id,
    tg.id AS group_id, tg.teacher_id
FROM teacher_groups tg
ORDER BY tg.created_at, tg.id
LIMIT 1;

-- 1. BR14: học sinh không tạo được lớp.
DO $$
BEGIN
    INSERT INTO teacher_groups (teacher_id, name) SELECT student_id, 'must fail' FROM chk;
    RAISE EXCEPTION 'expected trigger to reject a class created by a student';
EXCEPTION WHEN check_violation THEN NULL;
END $$;

-- 2. BR14: không chuyển được lớp đang có sang cho học sinh.
DO $$
BEGIN
    UPDATE teacher_groups tg SET teacher_id = chk.student_id FROM chk WHERE tg.id = chk.group_id;
    RAISE EXCEPTION 'expected trigger to reject a student as new class owner';
EXCEPTION WHEN check_violation THEN NULL;
END $$;

-- 3. Thu hồi role teacher (R3.Q8): lớp vẫn còn và vẫn đổi tên được, vì trigger
--    chỉ chạy khi câu UPDATE gán teacher_id. Đây là lựa chọn của nhóm.
DO $$
DECLARE n int;
BEGIN
    DELETE FROM user_roles ur USING roles r, chk
    WHERE r.id = ur.role_id AND r.name = 'teacher' AND ur.user_id = chk.teacher_id;
    UPDATE teacher_groups tg SET name = 'renamed' FROM chk WHERE tg.id = chk.group_id;
    GET DIAGNOSTICS n = ROW_COUNT;
    ASSERT n = 1, format('rename after revoking role updated %s rows, expected 1', n);
    INSERT INTO user_roles (user_id, role_id)
    SELECT chk.teacher_id, r.id FROM chk JOIN roles r ON r.name = 'teacher';
END $$;

-- 4. BR01: username chỉ khác hoa thường thì bị chặn.
DO $$
BEGIN
    INSERT INTO profiles (username, display_name, password_hash)
    SELECT UPPER(username), 'must fail', 'x' FROM profiles
    WHERE username <> UPPER(username) ORDER BY username LIMIT 1;
    RAISE EXCEPTION 'expected unique index to reject a username that differs only in case';
EXCEPTION WHEN unique_violation THEN NULL;
END $$;

-- 5. R3.Q10: không phải chủ lớp thì không đổi được hạn nộp.
DO $$
DECLARE n int;
BEGIN
    UPDATE test_group_assignments tga SET due_date = now()
    FROM teacher_groups tg, chk
    WHERE tg.id = tga.group_id AND tg.teacher_id = chk.student_id;
    GET DIAGNOSTICS n = ROW_COUNT;
    ASSERT n = 0, format('a user who owns no class changed %s deadlines', n);
END $$;

-- 6. Function báo cáo lớp khớp với cách tính thứ hai, trên MỌI lớp.
--    Cách này đi từ từng cặp (học sinh, đề được giao) thay vì dùng CTE của function.
DO $$
DECLARE n int; total int;
BEGIN
    SELECT COUNT(*), COUNT(*) FILTER (WHERE
               (f.j ->> 'student_count')::int  IS DISTINCT FROM s.students
            OR (f.j ->> 'assigned_tests')::int IS DISTINCT FROM s.tests
            OR (f.j ->> 'on_time_rate')::numeric IS DISTINCT FROM s.on_time_rate
            OR (f.j ->> 'avg_score')::numeric  IS DISTINCT FROM s.avg_score
            OR (f.j ->> 'max_score')::int      IS DISTINCT FROM s.max_score)
    INTO total, n
    FROM teacher_groups tg
    CROSS JOIN LATERAL (SELECT get_teacher_class_analytics(tg.id, tg.teacher_id) AS j) f
    CROSS JOIN LATERAL (
        SELECT
            (SELECT COUNT(*) FROM group_memberships gm WHERE gm.group_id = tg.id) AS students,
            (SELECT COUNT(*) FROM test_group_assignments a WHERE a.group_id = tg.id) AS tests,
            (SELECT ROUND(AVG(CASE WHEN EXISTS (
                        SELECT 1 FROM test_attempts ta
                        WHERE ta.user_id = gm.user_id AND ta.test_id = a.test_id
                          AND ta.submitted_at <= a.due_date) THEN 1 ELSE 0 END), 4)
             FROM group_memberships gm
             JOIN test_group_assignments a ON a.group_id = gm.group_id
             WHERE gm.group_id = tg.id) AS on_time_rate,
            sc.avg_score, sc.max_score
        FROM (SELECT ROUND(AVG(ta.total_score), 2) AS avg_score, MAX(ta.total_score) AS max_score
              FROM test_attempts ta
              WHERE ta.submitted_at IS NOT NULL
                AND (ta.user_id, ta.test_id) IN (
                    SELECT gm.user_id, a.test_id
                    FROM group_memberships gm
                    JOIN test_group_assignments a ON a.group_id = gm.group_id
                    WHERE gm.group_id = tg.id)) sc
    ) s;
    ASSERT total > 0, 'no class to check';
    ASSERT n = 0, format('class report differs from second computation for %s of %s classes', n, total);
END $$;

-- 7. Gọi function với người không phải chủ lớp thì nhận NULL.
DO $$
DECLARE n int;
BEGIN
    SELECT COUNT(*) INTO n
    FROM teacher_groups tg CROSS JOIN chk
    WHERE get_teacher_class_analytics(tg.id, chk.student_id) IS NOT NULL;
    ASSERT n = 0, format('%s class reports returned to a user who is not the owner', n);
END $$;

-- 8. R3.Q13: NOT EXISTS và LEFT JOIN ... IS NULL cho cùng kết quả trên mọi lớp.
DO $$
DECLARE n int;
BEGIN
    WITH way1 AS (
        SELECT tga.group_id, tga.test_id, gm.user_id
        FROM test_group_assignments tga
        JOIN group_memberships gm ON gm.group_id = tga.group_id
        WHERE NOT EXISTS (SELECT 1 FROM test_attempts ta
                          WHERE ta.user_id = gm.user_id AND ta.test_id = tga.test_id
                            AND ta.submitted_at IS NOT NULL)
    ), way2 AS (
        SELECT tga.group_id, tga.test_id, gm.user_id
        FROM test_group_assignments tga
        JOIN group_memberships gm ON gm.group_id = tga.group_id
        LEFT JOIN test_attempts ta ON ta.user_id = gm.user_id AND ta.test_id = tga.test_id
                                  AND ta.submitted_at IS NOT NULL
        WHERE ta.id IS NULL
    )
    SELECT COUNT(*) INTO n
    FROM ((TABLE way1 EXCEPT TABLE way2) UNION ALL (TABLE way2 EXCEPT TABLE way1)) AS diff;
    ASSERT n = 0, format('two ways of writing R3.Q13 differ in %s rows', n);
END $$;

-- 9. R3.Q4: người không có role student thì ghi danh 0 dòng, có role thì 1 dòng,
--    ghi danh lại thì 0 dòng.
DO $$
DECLARE u uuid; n int; expected int;
BEGIN
    INSERT INTO profiles (username, display_name, password_hash)
    VALUES ('chk_enrol_user', 'Check', 'x') RETURNING id INTO u;
    FOREACH expected IN ARRAY ARRAY[0, 1, 0] LOOP
        INSERT INTO group_memberships (group_id, user_id)
        SELECT chk.group_id, ur.user_id
        FROM chk, user_roles ur JOIN roles r ON r.id = ur.role_id
        WHERE ur.user_id = u AND r.name = 'student'
        ON CONFLICT (group_id, user_id) DO NOTHING;
        GET DIAGNOSTICS n = ROW_COUNT;
        ASSERT n = expected, format('enrolment added %s rows, expected %s', n, expected);
        INSERT INTO user_roles (user_id, role_id)
        SELECT u, id FROM roles WHERE name = 'student' ON CONFLICT DO NOTHING;
    END LOOP;
END $$;

-- 10. R3.Q5: người không phải chủ lớp giao đề thì 0 dòng, chủ lớp thì 1 dòng,
--     giao lại cùng đề thì 0 dòng.
DO $$
DECLARE t uuid; n int; step record;
BEGIN
    INSERT INTO tests (title, status) VALUES ('chk test', 'draft') RETURNING id INTO t;
    FOR step IN
        SELECT v.who, v.expected FROM chk, LATERAL (VALUES
            (1, chk.student_id, 0), (2, chk.teacher_id, 1), (3, chk.teacher_id, 0)) AS v(ord, who, expected)
        ORDER BY v.ord
    LOOP
        INSERT INTO test_group_assignments (group_id, test_id, due_date, assigned_by_user_id)
        SELECT tg.id, t, now(), tg.teacher_id
        FROM teacher_groups tg, chk
        WHERE tg.id = chk.group_id AND tg.teacher_id = step.who
        ON CONFLICT (group_id, test_id) DO NOTHING;
        GET DIAGNOSTICS n = ROW_COUNT;
        ASSERT n = step.expected, format('assignment added %s rows, expected %s', n, step.expected);
    END LOOP;
END $$;

ROLLBACK;

SELECT 'long-verification-checks: ALL 10 CHECKS PASSED' AS result;
