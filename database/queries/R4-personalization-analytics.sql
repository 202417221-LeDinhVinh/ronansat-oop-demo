-- ============================================================================
-- R4 - Personalization & Analytics (TRUY VẤN DẪN XUẤT, thuần SQL viết tay)
-- ============================================================================
-- Nguyên tắc xuyên suốt file này:
--   * KHÔNG có bảng user_streaks, KHÔNG trigger, KHÔNG cột streak ở đâu cả.
--     Mọi streak/leaderboard đều tính lại tại chỗ từ
--     test_attempts.submitted_at bằng kỹ thuật gaps-and-islands viết tay:
--     các ngày nộp phân biệt -> ROW_NUMBER() -> (ngày - row_number) là khóa
--     đảo (island key): các ngày liên tiếp cho cùng island key, ngày đứt
--     quãng cho island key khác -> GROUP BY island key đếm độ dài chuỗi.
--   * Q1 và Q3 TỰ CHỨA logic gaps-and-islands viết lại trong chính query,
--     không tham chiếu bảng streak hay một CTE dùng chung ở file khác.
--   * Chỉ tính ngày ĐÃ NỘP (submitted_at IS NOT NULL).
--   * Ngày/streak tính theo UTC tường minh ((submitted_at AT TIME ZONE
--     'UTC')::date, (now() AT TIME ZONE 'UTC')::date), không phụ thuộc
--     TimeZone của phiên PostgreSQL; khớp lib/database/manualQueries.ts.
-- Quy ước tham số: literal mẫu kèm tên tham số (:user_id, :group_id…).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- R4.Q1 | BR-PERS-01 | Streak hiện tại + longest của một user (gaps-and-islands)
-- Định nghĩa "hiện tại": chuỗi kết thúc vào ngày nộp gần nhất; chuỗi chỉ còn
-- hiệu lực nếu ngày nộp gần nhất là hôm nay hoặc hôm qua (chưa đứt) - nếu
-- đã đứt quá 1 ngày thì streak hiện tại = 0, longest vẫn giữ nguyên.
-- User chưa từng nộp attempt nào vẫn trả một dòng với cả hai giá trị = 0.
-- Tham số: :user_id = '11111111-1111-1111-1111-111111111111'
-- ----------------------------------------------------------------------------
WITH distinct_days AS (
    SELECT DISTINCT (ta.submitted_at AT TIME ZONE 'UTC')::date AS day
    FROM test_attempts ta
    WHERE ta.user_id = '11111111-1111-1111-1111-111111111111'::uuid  -- :user_id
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
    p.id       AS user_id,
    p.username,
    COALESCE((SELECT MAX(run_length) FROM runs), 0) AS longest_streak_days,
    COALESCE((
        SELECT r.run_length
        FROM runs r, bounds b
        WHERE r.run_end_day = b.last_day
          AND b.last_day >= (now() AT TIME ZONE 'UTC')::date - 1  -- chuỗi chưa đứt quá 1 ngày
    ), 0) AS current_streak_days
FROM profiles p
WHERE p.id = '11111111-1111-1111-1111-111111111111'::uuid;  -- :user_id

-- ----------------------------------------------------------------------------
-- R4.Q2 | BR-PERS-02 | Streak của mọi học sinh (cùng logic gaps-and-islands,
-- chia theo user; học sinh 0 attempt vẫn xuất hiện với streak = 0).
-- "Học sinh" = profile có role 'student'.
-- Tham số: không có (toàn bộ profile có role 'student').
-- ----------------------------------------------------------------------------
WITH students AS (
    SELECT p.id AS user_id, p.username
    FROM profiles p
    JOIN user_roles ur ON ur.user_id = p.id
    JOIN roles r       ON r.id = ur.role_id AND r.name = 'student'
),
distinct_days AS (
    SELECT DISTINCT ta.user_id, (ta.submitted_at AT TIME ZONE 'UTC')::date AS day
    FROM test_attempts ta
    JOIN students s ON s.user_id = ta.user_id
    WHERE ta.submitted_at IS NOT NULL
),
islands AS (
    SELECT
        user_id,
        day,
        day - (ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY day))::int AS island_key
    FROM distinct_days
),
runs AS (
    SELECT
        user_id,
        island_key,
        COUNT(*) AS run_length,
        MAX(day) AS run_end_day
    FROM islands
    GROUP BY user_id, island_key
),
last_day AS (
    SELECT user_id, MAX(day) AS max_day
    FROM distinct_days
    GROUP BY user_id
),
longest_per_user AS (
    SELECT user_id, MAX(run_length) AS longest_streak_days
    FROM runs
    GROUP BY user_id
),
current_per_user AS (
    SELECT r.user_id, r.run_length AS current_streak_days
    FROM runs r
    JOIN last_day ld
      ON ld.user_id = r.user_id AND r.run_end_day = ld.max_day
    WHERE ld.max_day >= (now() AT TIME ZONE 'UTC')::date - 1
)
SELECT
    s.user_id,
    s.username,
    COALESCE(c.current_streak_days, 0) AS current_streak_days,
    COALESCE(l.longest_streak_days, 0) AS longest_streak_days,
    ld.max_day                         AS last_submitted_day
FROM students s
LEFT JOIN longest_per_user l ON l.user_id = s.user_id
LEFT JOIN current_per_user c ON c.user_id = s.user_id
LEFT JOIN last_day ld        ON ld.user_id = s.user_id
ORDER BY current_streak_days DESC, longest_streak_days DESC, s.username;

-- ----------------------------------------------------------------------------
-- R4.Q3 | BR-PERS-03 | Leaderboard toàn hệ thống.
-- Thứ tự: best_score giảm dần, current_streak giảm dần, số attempt hoàn
-- thành giảm dần; bằng nhau hoàn toàn xếp cùng hạng theo DENSE_RANK
-- (không khoảng trống: 1, 1, 2…). Học sinh 0 attempt vẫn có mặt ở cuối
-- bảng (LEFT JOIN, best_score NULL, streak/attempts = 0) nhờ dựa trên tập
-- students chứ không phải tập attempts.
-- Logic gaps-and-islands tính lại NGAY trong query này (không bảng streak).
-- Tham số: không có (toàn bộ profile có role 'student').
-- ----------------------------------------------------------------------------
WITH students AS (
    SELECT p.id AS user_id, p.username
    FROM profiles p
    JOIN user_roles ur ON ur.user_id = p.id
    JOIN roles r       ON r.id = ur.role_id AND r.name = 'student'
),
attempt_stats AS (
    SELECT
        ta.user_id,
        MAX(ta.total_score) AS best_score,
        COUNT(*) FILTER (WHERE ta.submitted_at IS NOT NULL) AS completed_attempts
    FROM test_attempts ta
    JOIN students s ON s.user_id = ta.user_id
    GROUP BY ta.user_id
),
distinct_days AS (
    SELECT DISTINCT ta.user_id, (ta.submitted_at AT TIME ZONE 'UTC')::date AS day
    FROM test_attempts ta
    JOIN students s ON s.user_id = ta.user_id
    WHERE ta.submitted_at IS NOT NULL
),
islands AS (
    SELECT
        user_id,
        day,
        day - (ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY day))::int AS island_key
    FROM distinct_days
),
runs AS (
    SELECT
        user_id,
        island_key,
        COUNT(*) AS run_length,
        MAX(day) AS run_end_day
    FROM islands
    GROUP BY user_id, island_key
),
last_day AS (
    SELECT user_id, MAX(day) AS max_day
    FROM distinct_days
    GROUP BY user_id
),
current_streak_per_user AS (
    SELECT r.user_id, r.run_length AS current_streak_days
    FROM runs r
    JOIN last_day ld
      ON ld.user_id = r.user_id AND r.run_end_day = ld.max_day
    WHERE ld.max_day >= (now() AT TIME ZONE 'UTC')::date - 1
),
base AS (
    SELECT
        s.user_id,
        s.username,
        a.best_score,
        COALESCE(cs.current_streak_days, 0) AS current_streak_days,
        COALESCE(a.completed_attempts, 0)   AS completed_attempts
    FROM students s
    LEFT JOIN attempt_stats a          ON a.user_id = s.user_id
    LEFT JOIN current_streak_per_user cs ON cs.user_id = s.user_id
)
SELECT
    user_id,
    username,
    best_score,
    current_streak_days,
    completed_attempts,
    DENSE_RANK() OVER (
        ORDER BY best_score DESC NULLS LAST,
                 current_streak_days DESC,
                 completed_attempts DESC
    ) AS rank
FROM base
ORDER BY best_score DESC NULLS LAST,
         current_streak_days DESC,
         completed_attempts DESC,
         username;

-- ----------------------------------------------------------------------------
-- R4.Q4 | BR-PERS-04 | Leaderboard trong một lớp.
-- Cohort là thành viên của lớp (group_memberships) - gồm cả học sinh 0
-- attempt trong lớp. Điểm/streak tính trên TOÀN BỘ attempt đã nộp của học
-- sinh (bảng xếp hạng là của học sinh trong lớp, không giới hạn theo test
-- được giao). Logic gaps-and-islands viết lại trong chính query.
-- Tham số: :group_id = '66666666-6666-6666-6666-666666666666'
-- ----------------------------------------------------------------------------
WITH members AS (
    SELECT gm.user_id
    FROM group_memberships gm
    WHERE gm.group_id = '66666666-6666-6666-6666-666666666666'::uuid  -- :group_id
),
attempt_stats AS (
    SELECT
        ta.user_id,
        MAX(ta.total_score) AS best_score,
        COUNT(*) FILTER (WHERE ta.submitted_at IS NOT NULL) AS completed_attempts
    FROM test_attempts ta
    JOIN members m ON m.user_id = ta.user_id
    GROUP BY ta.user_id
),
distinct_days AS (
    SELECT DISTINCT ta.user_id, (ta.submitted_at AT TIME ZONE 'UTC')::date AS day
    FROM test_attempts ta
    JOIN members m ON m.user_id = ta.user_id
    WHERE ta.submitted_at IS NOT NULL
),
islands AS (
    SELECT
        user_id,
        day,
        day - (ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY day))::int AS island_key
    FROM distinct_days
),
runs AS (
    SELECT
        user_id,
        island_key,
        COUNT(*) AS run_length,
        MAX(day) AS run_end_day
    FROM islands
    GROUP BY user_id, island_key
),
last_day AS (
    SELECT user_id, MAX(day) AS max_day
    FROM distinct_days
    GROUP BY user_id
),
current_streak_per_user AS (
    SELECT r.user_id, r.run_length AS current_streak_days
    FROM runs r
    JOIN last_day ld
      ON ld.user_id = r.user_id AND r.run_end_day = ld.max_day
    WHERE ld.max_day >= (now() AT TIME ZONE 'UTC')::date - 1
),
base AS (
    SELECT
        m.user_id,
        p.username,
        a.best_score,
        COALESCE(cs.current_streak_days, 0) AS current_streak_days,
        COALESCE(a.completed_attempts, 0)   AS completed_attempts
    FROM members m
    JOIN profiles p ON p.id = m.user_id
    LEFT JOIN attempt_stats a            ON a.user_id = m.user_id
    LEFT JOIN current_streak_per_user cs ON cs.user_id = m.user_id
)
SELECT
    user_id,
    username,
    best_score,
    current_streak_days,
    completed_attempts,
    DENSE_RANK() OVER (
        ORDER BY best_score DESC NULLS LAST,
                 current_streak_days DESC,
                 completed_attempts DESC
    ) AS rank
FROM base
ORDER BY best_score DESC NULLS LAST,
         current_streak_days DESC,
         completed_attempts DESC,
         username;

-- ----------------------------------------------------------------------------
-- R4.Q5 | BR-PERS-05 | Gắn nhãn sai cho một attempt_answer SAI hoặc BỎ TRỐNG.
-- Điều kiện gắn nhãn được nới từ "chỉ is_correct = FALSE" thành:
--   (aa.is_correct IS FALSE
--    OR (aa.selected_option_id IS NULL AND aa.text_answer IS NULL))
-- tức câu sai (đã chấm) HOẶC câu omitted/bỏ trống (dòng đáp án trống,
-- is_correct vẫn NULL theo CHECK correct_requires_answer). Câu đúng
-- (is_correct = TRUE, có đáp án) vẫn bị chặn trong cả hai nhánh.
-- Lưu ý omitted: nếu câu omitted chưa có dòng attempt_answers nào (học
-- sinh bỏ qua câu mà app không tạo dòng trống) thì chưa có gì để gắn nhãn
-- - phải tạo dòng đáp án trống trước (Bước 0 dưới đây, cùng cơ chế suy ra
-- test_id/test_section_id như R2.Q2/Q3). Bước 0 chỉ tạo dòng khi attempt
-- chưa có dòng nào cho question đó (NOT EXISTS); nếu dòng đã tồn tại
-- (đã trả lời hoặc đã là omitted) thì bỏ qua bước này và gắn nhãn trực
-- tiếp bằng id của dòng hiện có.
-- Ba lớp chặn:
--   (1) điều kiện sai/omitted ở trên (câu đúng không gắn được) VÀ reason
--       phải thuộc đúng chủ sở hữu của attempt (WHERE EXISTS thứ hai);
--   (2) PK(attempt_answer_id) + ON CONFLICT DO NOTHING: gắn trùng là no-op.
-- Nếu điều kiện (1) không thỏa, INSERT SELECT không sinh dòng nào - không
-- lỗi, không gắn nhầm (giống semantics "không đủ điều kiện thì bỏ qua").
-- Tham số: :attempt_answer_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
--          :reason_id         = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
--          (Bước 0) :attempt_id      = '55555555-5555-5555-5555-555555555555'
--                     :test_id         = '22222222-2222-2222-2222-222222222222'
--                     :test_section_id = '33333333-3333-3333-3333-333333333333'
--                     :question_id     = '44444444-4444-4444-4444-444444444445'
-- ----------------------------------------------------------------------------
-- Bước 0: tạo dòng đáp án trống (omitted, taggable) nếu chưa có dòng nào
-- cho (attempt, question) này - chỉ cần khi app chưa tạo sẵn dòng trống.
INSERT INTO attempt_answers (id, attempt_id, test_id, test_section_id, question_id)
SELECT
    'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::uuid,     -- :attempt_answer_id
    ta.id,                                            -- :attempt_id
    ta.test_id,                                       -- suy ra từ attempt
    tq.test_section_id,                               -- suy ra từ test_questions
    tq.question_id                                    -- :question_id
FROM test_attempts ta
JOIN test_sections ts
  ON ts.id = '33333333-3333-3333-3333-333333333333'::uuid  -- :test_section_id
 AND ts.test_id = ta.test_id
JOIN test_questions tq
  ON tq.test_section_id = ts.id
 AND tq.question_id = '44444444-4444-4444-4444-444444444445'::uuid  -- :question_id
WHERE ta.id = '55555555-5555-5555-5555-555555555555'::uuid  -- :attempt_id
  AND ta.test_id = '22222222-2222-2222-2222-222222222222'::uuid  -- :test_id
  AND NOT EXISTS (
        SELECT 1 FROM attempt_answers aa0
        WHERE aa0.attempt_id = ta.id AND aa0.question_id = tq.question_id
  )
RETURNING id, attempt_id, test_id, test_section_id, question_id, selected_option_id, text_answer, is_correct, created_at;

INSERT INTO attempt_answer_reasons (attempt_answer_id, reason_id)
SELECT aa.id, 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid  -- :reason_id
FROM attempt_answers aa
WHERE aa.id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::uuid  -- :attempt_answer_id
  AND EXISTS (
        SELECT 1
        FROM test_attempts ta
        WHERE ta.id = aa.attempt_id
          AND (
                aa.is_correct IS FALSE  -- đáp án sai đã chấm
                OR (aa.selected_option_id IS NULL AND aa.text_answer IS NULL)  -- omitted/bỏ trống
              )
  )
  AND EXISTS (
        SELECT 1
        FROM user_review_reasons urr
        JOIN test_attempts ta ON ta.id = aa.attempt_id
        WHERE urr.id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid  -- :reason_id
          AND urr.user_id = ta.user_id  -- nhãn phải của chủ attempt
  )
ON CONFLICT (attempt_answer_id) DO NOTHING
RETURNING attempt_answer_id, reason_id, created_at;

-- ----------------------------------------------------------------------------
-- R4.Q6 | BR-PERS-06 | Bỏ nhãn khỏi một attempt_answer.
-- Tham số: :attempt_answer_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
-- ----------------------------------------------------------------------------
DELETE FROM attempt_answer_reasons
WHERE attempt_answer_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::uuid  -- :attempt_answer_id
RETURNING attempt_answer_id, reason_id;

-- ----------------------------------------------------------------------------
-- R4.Q7 | BR-PERS-07 | Analytics của giáo viên cho một lớp:
-- sĩ số, tỉ lệ nộp đúng hạn (lần nộp đầu tiên <= due_date trên tổng số lượt
-- "phải nộp" = sĩ số × số test được giao), avg/max score trên các attempt
-- đã nộp của học sinh trong lớp với các test được giao cho lớp.
-- Lớp phải thuộc đúng giáo viên (:teacher_id) - sai chủ là không ra dòng.
-- Tham số: :group_id   = '66666666-6666-6666-6666-666666666666'
--          :teacher_id = '77777777-7777-7777-7777-777777777777'
-- ----------------------------------------------------------------------------
WITH members AS (
    SELECT gm.user_id
    FROM group_memberships gm
    WHERE gm.group_id = '66666666-6666-6666-6666-666666666666'::uuid  -- :group_id
),
assignments AS (
    SELECT tga.test_id, tga.due_date
    FROM test_group_assignments tga
    WHERE tga.group_id = '66666666-6666-6666-6666-666666666666'::uuid  -- :group_id
),
expected AS (
    SELECT (SELECT COUNT(*) FROM members) * (SELECT COUNT(*) FROM assignments)
           AS expected_submissions
),
first_submissions AS (
    SELECT
        ta.user_id,
        ta.test_id,
        MIN(ta.submitted_at) AS first_submitted_at
    FROM test_attempts ta
    JOIN members m     ON m.user_id = ta.user_id
    JOIN assignments a ON a.test_id = ta.test_id
    WHERE ta.submitted_at IS NOT NULL
    GROUP BY ta.user_id, ta.test_id
),
on_time AS (
    SELECT COUNT(*) AS on_time_submissions
    FROM first_submissions fs
    JOIN assignments a ON a.test_id = fs.test_id
    WHERE fs.first_submitted_at <= a.due_date
),
score_agg AS (
    SELECT
        ROUND(AVG(ta.total_score), 2) AS avg_score,
        MAX(ta.total_score)           AS max_score
    FROM test_attempts ta
    JOIN members m     ON m.user_id = ta.user_id
    JOIN assignments a ON a.test_id = ta.test_id
    WHERE ta.submitted_at IS NOT NULL
      AND ta.total_score IS NOT NULL
)
SELECT
    tg.id        AS group_id,
    tg.name      AS group_name,
    (SELECT COUNT(*) FROM members)     AS student_count,
    (SELECT COUNT(*) FROM assignments) AS assigned_tests,
    e.expected_submissions,
    ot.on_time_submissions,
    CASE WHEN e.expected_submissions = 0 THEN NULL
         ELSE ROUND(ot.on_time_submissions::numeric / e.expected_submissions, 4)
    END AS on_time_rate,
    sa.avg_score,
    sa.max_score
FROM teacher_groups tg
CROSS JOIN expected e
CROSS JOIN on_time ot
CROSS JOIN score_agg sa
WHERE tg.id = '66666666-6666-6666-6666-666666666666'::uuid  -- :group_id
  AND tg.teacher_id = '77777777-7777-7777-7777-777777777777'::uuid;  -- :teacher_id

-- ----------------------------------------------------------------------------
-- R4.Q8 | BR-PERS-08 | 3 kỹ năng sai nhiều nhất của lớp
-- (attempt đã nộp của thành viên lớp trên các test được giao cho lớp,
-- chỉ đếm attempt_answers có is_correct = FALSE).
-- Tham số: :group_id = '66666666-6666-6666-6666-666666666666'
-- ----------------------------------------------------------------------------
SELECT
    q.domain,
    q.skill,
    COUNT(*)                  AS wrong_answers,
    COUNT(DISTINCT aa.attempt_id) AS attempts_affected
FROM attempt_answers aa
JOIN test_attempts ta
  ON ta.id = aa.attempt_id
 AND ta.submitted_at IS NOT NULL
JOIN group_memberships gm
  ON gm.user_id = ta.user_id
 AND gm.group_id = '66666666-6666-6666-6666-666666666666'::uuid  -- :group_id
JOIN test_group_assignments tga
  ON tga.test_id = ta.test_id
 AND tga.group_id = '66666666-6666-6666-6666-666666666666'::uuid  -- :group_id
JOIN questions q ON q.id = aa.question_id
WHERE aa.is_correct IS FALSE
GROUP BY q.domain, q.skill
ORDER BY wrong_answers DESC, q.domain, q.skill
LIMIT 3;
