-- ============================================================================
-- Benchmark (Long): index cho phần người dùng, lớp học, thống kê lớp.
-- Yêu cầu của cô: so sánh có index và không có index, rút ra kết luận.
-- Mỗi query đo với: không index, B-tree, Hash, GiST; chạy 1 lần làm nóng rồi
-- lấy 3 lần. Mục 1 so sánh hai cách viết cùng một query.
--
-- Cách chạy: psql -v ON_ERROR_STOP=1 -f database/benchmarks/r3-classroom-index.sql
-- Phần A (mục 1-2) dùng bài làm có sẵn: chỉ có ý nghĩa trên BỘ LỚN.
-- Phần B (mục 3-5) tự sinh 20.000 học sinh và 2.000 lớp nên bộ nhỏ cũng được.
--
-- Tất cả nằm trong một transaction rồi ROLLBACK: không đổi dữ liệu, index cũ
-- còn nguyên. CHỈ chạy trên DB local: DROP INDEX khoá bảng tới lúc ROLLBACK,
-- nên không chạy trên Supabase khi app đang mở.
-- ============================================================================
\set QUIET on
\pset pager off
\pset footer off

BEGIN;

-- btree_gist cho phép tạo index GiST trên cột uuid.
SET LOCAL client_min_messages = warning;
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ----------------------------------------------------------------------------
-- 0. Chuẩn bị
-- ----------------------------------------------------------------------------

-- Lớp có nhiều lượt nộp nhất, dùng cho phần A.
SELECT COALESCE((
    SELECT gm.group_id
    FROM group_memberships gm
    JOIN test_group_assignments tga ON tga.group_id = gm.group_id
    JOIN test_attempts ta ON ta.user_id = gm.user_id AND ta.test_id = tga.test_id
    WHERE ta.submitted_at IS NOT NULL
    GROUP BY gm.group_id
    ORDER BY COUNT(*) DESC, gm.group_id
    LIMIT 1
), '00000000-0000-0000-0000-000000000000') AS real_group \gset

-- Các query cần đo: giống hệt trong database/queries, chỉ thay tham số.
-- target_table: bảng có index đang được thử.
CREATE TEMP TABLE bench_query (
    code         text PRIMARY KEY,
    target_table text NOT NULL,
    sql          text NOT NULL
);

INSERT INTO bench_query VALUES
('2. Weakest skills (R4.Q8)', 'attempt_answers', format($q$
    SELECT q.domain, q.skill, COUNT(*) AS wrong_answers,
           COUNT(DISTINCT aa.attempt_id) AS attempts_affected
    FROM attempt_answers aa
    JOIN test_attempts ta ON ta.id = aa.attempt_id AND ta.submitted_at IS NOT NULL
    JOIN group_memberships gm ON gm.user_id = ta.user_id AND gm.group_id = %1$L
    JOIN test_group_assignments tga ON tga.test_id = ta.test_id AND tga.group_id = %1$L
    JOIN questions q ON q.id = aa.question_id
    WHERE aa.is_correct IS FALSE
    GROUP BY q.domain, q.skill
    ORDER BY wrong_answers DESC, q.domain, q.skill
    LIMIT 3
$q$, :'real_group')),
('1. Not submitted, way 1 (R3.Q13)', 'test_attempts', format($q$
    SELECT p.username, p.display_name, t.title AS test_title, tga.due_date
    FROM test_group_assignments tga
    JOIN group_memberships gm ON gm.group_id = tga.group_id
    JOIN profiles p           ON p.id = gm.user_id
    JOIN tests t              ON t.id = tga.test_id
    WHERE tga.group_id = %L
      AND NOT EXISTS (
          SELECT 1 FROM test_attempts ta
          WHERE ta.user_id = gm.user_id AND ta.test_id = tga.test_id
            AND ta.submitted_at IS NOT NULL)
    ORDER BY tga.due_date, t.title, p.username
$q$, :'real_group')),
('1. Not submitted, way 2 (R3.Q13)', 'test_attempts', format($q$
    SELECT p.username, p.display_name, t.title AS test_title, tga.due_date
    FROM test_group_assignments tga
    JOIN group_memberships gm ON gm.group_id = tga.group_id
    JOIN profiles p           ON p.id = gm.user_id
    JOIN tests t              ON t.id = tga.test_id
    LEFT JOIN test_attempts ta
           ON ta.user_id = gm.user_id AND ta.test_id = tga.test_id
          AND ta.submitted_at IS NOT NULL
    WHERE tga.group_id = %L
      AND ta.id IS NULL
    ORDER BY tga.due_date, t.title, p.username
$q$, :'real_group'));

CREATE TEMP TABLE bench_result (
    stt        serial PRIMARY KEY,
    test_case  text,
    index_type text,
    run1_ms    numeric,
    run2_ms    numeric,
    run3_ms    numeric,
    cost       text,
    buffers    bigint,
    table_scan text
);

-- Chạy EXPLAIN (ANALYZE, BUFFERS) 4 lần, bỏ lần đầu, ghi 3 lần sau.
-- table_scan: PostgreSQL đọc target_table bằng cách nào, có dùng index nào không.
CREATE PROCEDURE pg_temp.do_bench(p_code text, p_index text)
LANGUAGE plpgsql
AS $$
DECLARE
    v_sql  text;
    v_tab  text;
    v_plan jsonb;
    v_ms   numeric[] := '{}';
BEGIN
    SELECT sql, target_table INTO STRICT v_sql, v_tab FROM bench_query WHERE code = p_code;
    FOR i IN 0..3 LOOP
        EXECUTE 'EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ' || v_sql INTO v_plan;
        IF i > 0 THEN
            v_ms := v_ms || round((v_plan -> 0 ->> 'Execution Time')::numeric, 3);
        END IF;
    END LOOP;

    INSERT INTO bench_result
        (test_case, index_type, run1_ms, run2_ms, run3_ms, cost, buffers, table_scan)
    SELECT p_code, p_index, v_ms[1], v_ms[2], v_ms[3],
           (top ->> 'Startup Cost') || '..' || (top ->> 'Total Cost'),
           (top ->> 'Shared Hit Blocks')::bigint + (top ->> 'Shared Read Blocks')::bigint,
           (SELECT string_agg(concat_ws(' ', n ->> 'Node Type',
                              COALESCE(n ->> 'Index Name', n -> 'Plans' -> 0 ->> 'Index Name')), ', ')
            FROM jsonb_path_query(top, 'strict $.** ? (@.type() == "object")') AS n
            WHERE n ->> 'Relation Name' = v_tab)
           || CASE WHEN jsonb_path_exists(top, 'strict $.** ? (@."Join Type" == "Anti")')
                   THEN ' (Anti Join)' ELSE '' END
    FROM (SELECT v_plan -> 0 -> 'Plan' AS top) AS x;
END;
$$;

ANALYZE;

-- ============================================================================
-- PHẦN A. Dữ liệu có sẵn (đo trước khi sinh thêm, để thống kê của PostgreSQL
-- phản ánh đúng cỡ lớp thật)
-- ============================================================================
\echo '--- Table sizes: existing data ---'
SELECT (SELECT COUNT(*) FROM profiles)          AS profiles,
       (SELECT COUNT(*) FROM teacher_groups)    AS classes,
       (SELECT COUNT(*) FROM group_memberships) AS memberships,
       (SELECT COUNT(*) FROM attempt_answers)   AS answers;

-- ----------------------------------------------------------------------------
-- 1. Hai cách viết "học sinh chưa nộp đề được giao"
-- ----------------------------------------------------------------------------
\echo '[1/5] two ways of writing'
CALL pg_temp.do_bench('1. Not submitted, way 1 (R3.Q13)', 'NOT EXISTS');
CALL pg_temp.do_bench('1. Not submitted, way 2 (R3.Q13)', 'LEFT JOIN ... IS NULL');

-- ----------------------------------------------------------------------------
-- 2. Ba kỹ năng sai nhiều nhất của lớp (bảng attempt_answers)
-- Dòng "UNIQUE" là index repo đang có, sinh ra từ UNIQUE (attempt_id, question_id).
-- Bỏ index của vi_attempts_scoring.sql trước, nếu không thì dòng "Baseline"
-- vẫn còn một index bắt đầu bằng attempt_id. Dòng cuối của mục này đo lại nó.
-- ----------------------------------------------------------------------------
\echo '[2/5] weakest skills'
DROP INDEX IF EXISTS idx_attempt_answers_attempt_correct;
CALL pg_temp.do_bench('2. Weakest skills (R4.Q8)', 'UNIQUE (attempt_id, question_id)');

ALTER TABLE attempt_answers DROP CONSTRAINT uq_attempt_answers_attempt_question;
CALL pg_temp.do_bench('2. Weakest skills (R4.Q8)', 'Baseline');

CREATE INDEX bm_x ON attempt_answers (attempt_id);
CALL pg_temp.do_bench('2. Weakest skills (R4.Q8)', 'B-tree attempt_id');
DROP INDEX bm_x;

CREATE INDEX bm_x ON attempt_answers USING hash (attempt_id);
CALL pg_temp.do_bench('2. Weakest skills (R4.Q8)', 'Hash attempt_id');
DROP INDEX bm_x;

CREATE INDEX bm_x ON attempt_answers USING gist (attempt_id);
CALL pg_temp.do_bench('2. Weakest skills (R4.Q8)', 'GiST attempt_id');
DROP INDEX bm_x;

-- Thêm is_correct vào index: chỉ phải đọc dòng của các câu sai.
CREATE INDEX bm_x ON attempt_answers (attempt_id, is_correct);
CALL pg_temp.do_bench('2. Weakest skills (R4.Q8)', 'B-tree (attempt_id, is_correct)');
DROP INDEX bm_x;

-- ============================================================================
-- PHẦN B. Sinh thêm dữ liệu cho các bảng lớp học
-- ============================================================================

-- 400 giáo viên, 20.000 học sinh, 2.000 lớp; mỗi học sinh ở 3 lớp, nên mỗi
-- lớp có 30 học sinh và mỗi giáo viên có 5 lớp.
INSERT INTO profiles (id, username, display_name, password_hash)
SELECT md5('bm-teacher-' || g)::uuid, 'bm_teacher_' || g, 'Bench Teacher ' || g, 'x'
FROM generate_series(1, 400) AS g
UNION ALL
SELECT md5('bm-student-' || g)::uuid, 'bm_student_' || g, 'Bench Student ' || g, 'x'
FROM generate_series(1, 20000) AS g;

INSERT INTO user_roles (user_id, role_id)
SELECT md5('bm-teacher-' || g)::uuid, r.id
FROM generate_series(1, 400) AS g
CROSS JOIN roles r
WHERE r.name = 'teacher';

INSERT INTO teacher_groups (id, teacher_id, name)
SELECT md5('bm-class-' || g)::uuid,
       md5('bm-teacher-' || (1 + g % 400))::uuid,
       'Bench Class ' || g
FROM generate_series(0, 1999) AS g;

INSERT INTO group_memberships (group_id, user_id)
SELECT md5('bm-class-' || ((g + k * 700) % 2000))::uuid,
       md5('bm-student-' || g)::uuid
FROM generate_series(1, 20000) AS g
CROSS JOIN generate_series(0, 2) AS k;

SELECT md5('bm-student-777')::uuid AS student, md5('bm-teacher-7')::uuid AS teacher \gset

INSERT INTO bench_query VALUES
('3. Find username (R3.Q1)', 'profiles', $q$
    SELECT id FROM profiles WHERE LOWER(username) = 'bm_student_777'
$q$),
('4. Classes of a student (R3.Q12)', 'group_memberships', format($q$
    SELECT tg.id AS group_id, tg.name AS group_name,
           t.display_name AS teacher_name, gm.joined_at
    FROM group_memberships gm
    JOIN teacher_groups tg ON tg.id = gm.group_id
    JOIN profiles t        ON t.id = tg.teacher_id
    WHERE gm.user_id = %L
    ORDER BY gm.joined_at, tg.name
$q$, :'student')),
('5. Classes of a teacher (R3.Q6)', 'teacher_groups', format($q$
    SELECT tg.id AS group_id, tg.name AS group_name, tg.created_at,
           COUNT(gm.user_id) AS student_count
    FROM teacher_groups tg
    LEFT JOIN group_memberships gm ON gm.group_id = tg.id
    WHERE tg.teacher_id = %L
    GROUP BY tg.id
    ORDER BY tg.created_at, tg.name
$q$, :'teacher'));

ANALYZE;

\echo '--- Table sizes: after adding generated classes ---'
SELECT (SELECT COUNT(*) FROM profiles)          AS profiles,
       (SELECT COUNT(*) FROM teacher_groups)    AS classes,
       (SELECT COUNT(*) FROM group_memberships) AS memberships,
       (SELECT COUNT(*) FROM attempt_answers)   AS answers;

-- ----------------------------------------------------------------------------
-- 3. Tìm username không phân biệt hoa thường
-- ----------------------------------------------------------------------------
\echo '[3/5] username'
DROP INDEX uq_profiles_username_lower;
CALL pg_temp.do_bench('3. Find username (R3.Q1)', 'Baseline');

CREATE UNIQUE INDEX bm_x ON profiles (LOWER(username));
ANALYZE profiles;
CALL pg_temp.do_bench('3. Find username (R3.Q1)', 'B-tree LOWER(username)');
DROP INDEX bm_x;

CREATE INDEX bm_x ON profiles USING hash (LOWER(username));
ANALYZE profiles;
CALL pg_temp.do_bench('3. Find username (R3.Q1)', 'Hash LOWER(username)');
DROP INDEX bm_x;

CREATE INDEX bm_x ON profiles USING gist (LOWER(username));
ANALYZE profiles;
CALL pg_temp.do_bench('3. Find username (R3.Q1)', 'GiST LOWER(username)');
DROP INDEX bm_x;

-- Index đặt trên username trong khi query viết LOWER(username).
CREATE INDEX bm_x ON profiles (username);
ANALYZE profiles;
CALL pg_temp.do_bench('3. Find username (R3.Q1)', 'B-tree username');
DROP INDEX bm_x;

-- ----------------------------------------------------------------------------
-- 4. Các lớp của một học sinh
-- ----------------------------------------------------------------------------
\echo '[4/5] classes of a student'
DROP INDEX idx_group_memberships_user_id;
CALL pg_temp.do_bench('4. Classes of a student (R3.Q12)', 'Baseline');

CREATE INDEX bm_x ON group_memberships (user_id);
CALL pg_temp.do_bench('4. Classes of a student (R3.Q12)', 'B-tree user_id');
DROP INDEX bm_x;

CREATE INDEX bm_x ON group_memberships USING hash (user_id);
CALL pg_temp.do_bench('4. Classes of a student (R3.Q12)', 'Hash user_id');
DROP INDEX bm_x;

CREATE INDEX bm_x ON group_memberships USING gist (user_id);
CALL pg_temp.do_bench('4. Classes of a student (R3.Q12)', 'GiST user_id');
DROP INDEX bm_x;

-- ----------------------------------------------------------------------------
-- 5. Các lớp của một giáo viên kèm sĩ số
-- ----------------------------------------------------------------------------
\echo '[5/5] classes of a teacher'
DROP INDEX idx_teacher_groups_teacher_id;
CALL pg_temp.do_bench('5. Classes of a teacher (R3.Q6)', 'Baseline');

CREATE INDEX bm_x ON teacher_groups (teacher_id);
CALL pg_temp.do_bench('5. Classes of a teacher (R3.Q6)', 'B-tree teacher_id');
DROP INDEX bm_x;

CREATE INDEX bm_x ON teacher_groups USING hash (teacher_id);
CALL pg_temp.do_bench('5. Classes of a teacher (R3.Q6)', 'Hash teacher_id');
DROP INDEX bm_x;

CREATE INDEX bm_x ON teacher_groups USING gist (teacher_id);
CALL pg_temp.do_bench('5. Classes of a teacher (R3.Q6)', 'GiST teacher_id');
DROP INDEX bm_x;

-- ----------------------------------------------------------------------------
-- Kết quả
-- ----------------------------------------------------------------------------
\echo
\echo '--- Results (ms) ---'
SELECT test_case, index_type, run1_ms, run2_ms, run3_ms,
       round((run1_ms + run2_ms + run3_ms) / 3, 3) AS avg_ms,
       cost, buffers, table_scan
FROM bench_result
ORDER BY stt;

ROLLBACK;

-- ROLLBACK không trả lại chỗ trống của các dòng đã sinh, cũng không trả lại số
-- dòng ước lượng mà ANALYZE ghi vào pg_class. Dọn lại để query sau không chậm.
VACUUM (ANALYZE) profiles, user_roles, teacher_groups, group_memberships;
