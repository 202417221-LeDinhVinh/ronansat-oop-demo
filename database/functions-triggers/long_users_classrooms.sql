-- Trigger và function phần lớp học (Long)
-- Chạy sau schema.sql, chạy lại nhiều lần được:
--   psql -v ON_ERROR_STOP=1 -f database/functions-triggers/long_users_classrooms.sql

-- 1. BR14: chỉ teacher mới được làm chủ lớp
-- FK chỉ biết user có tồn tại, còn CHECK không cho viết subquery để đọc user_roles, nên phải dùng trigger
-- UPDATE OF teacher_id: chỉ đổi tên lớp thì trigger không chạy
-- Lưu ý: người đang có lớp mà bị thu hồi role teacher (R3.Q8) thì lớp vẫn còn, trigger này không chặn
CREATE OR REPLACE FUNCTION trg_check_teacher_role()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM user_roles ur
        JOIN roles r ON r.id = ur.role_id
        WHERE ur.user_id = NEW.teacher_id
          AND r.name = 'teacher'
    ) THEN
        RAISE EXCEPTION 'user % does not have role teacher, cannot own a class', NEW.teacher_id
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_teacher_groups_role ON teacher_groups;
CREATE TRIGGER trg_teacher_groups_role
    BEFORE INSERT OR UPDATE OF teacher_id ON teacher_groups
    FOR EACH ROW EXECUTE FUNCTION trg_check_teacher_role();

-- 2. BR17, BR13: báo cáo một lớp cho giáo viên, gộp R4.Q7 và R4.Q8, trả về jsonb
-- Sai lớp hoặc không phải chủ lớp thì trả về NULL
--   subs: các lượt đã nộp của học sinh trong lớp, chỉ lấy đề được giao
--   first_sub: lần nộp đầu của mỗi học sinh với mỗi đề, để xét đúng hạn
--   weak: 3 kỹ năng sai nhiều nhất
-- Thử:
--   SELECT jsonb_pretty(get_teacher_class_analytics(
--       '66666666-6666-6666-6666-666666666666',   -- p_group_id
--       '77777777-7777-7777-7777-777777777777')); -- p_teacher_id
CREATE OR REPLACE FUNCTION get_teacher_class_analytics(
    p_group_id   uuid,
    p_teacher_id uuid
)
RETURNS jsonb
LANGUAGE sql
STABLE
AS $$
WITH members AS (
    SELECT user_id
    FROM group_memberships
    WHERE group_id = p_group_id
),
assignments AS (
    SELECT test_id, due_date
    FROM test_group_assignments
    WHERE group_id = p_group_id
),
subs AS (
    SELECT ta.id, ta.user_id, ta.test_id, ta.submitted_at, ta.total_score
    FROM test_attempts ta
    JOIN members m     ON m.user_id = ta.user_id
    JOIN assignments a ON a.test_id = ta.test_id
    WHERE ta.submitted_at IS NOT NULL
),
first_sub AS (
    SELECT user_id, test_id, MIN(submitted_at) AS first_submitted_at
    FROM subs
    GROUP BY user_id, test_id
),
weak AS (
    SELECT q.domain, q.skill, COUNT(*) AS wrong_answers
    FROM subs s
    JOIN attempt_answers aa ON aa.attempt_id = s.id
    JOIN questions q        ON q.id = aa.question_id
    WHERE aa.is_correct IS FALSE
    GROUP BY q.domain, q.skill
    ORDER BY wrong_answers DESC, q.domain, q.skill
    LIMIT 3
)
SELECT jsonb_build_object(
    'group_name',     tg.name,
    'student_count',  (SELECT COUNT(*) FROM members),
    'assigned_tests', (SELECT COUNT(*) FROM assignments),
    'on_time_rate',   ROUND(
        (SELECT COUNT(*)
         FROM first_sub fs
         JOIN assignments a ON a.test_id = fs.test_id
         WHERE fs.first_submitted_at <= a.due_date)::numeric
        / NULLIF((SELECT COUNT(*) FROM members)
                 * (SELECT COUNT(*) FROM assignments), 0), 4),
    'avg_score',      (SELECT ROUND(AVG(total_score), 2) FROM subs),
    'max_score',      (SELECT MAX(total_score) FROM subs),
    'weak_skills',    (SELECT COALESCE(
                           jsonb_agg(to_jsonb(w) ORDER BY w.wrong_answers DESC, w.domain, w.skill),
                           '[]'::jsonb)
                       FROM weak w)
)
FROM teacher_groups tg
WHERE tg.id = p_group_id
  AND tg.teacher_id = p_teacher_id;
$$;
