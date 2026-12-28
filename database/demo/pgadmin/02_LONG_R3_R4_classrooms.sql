-- ============================================================================
-- KỊCH BẢN DEMO SQL — LONG (MẢNG R3 & R4: NGƯỜI DÙNG, LỚP HỌC, BÁO CÁO & INDEX)
-- Chạy trong pgAdmin 4 Query Tool (100% SQL thuần, KHÔNG có lệnh \echo/\set của psql)
-- Database: ronansat_demo (seed 42 — khớp 100% số liệu Slide 25–27 & Slide 36)
--
-- ID MẪU QUAN TRỌNG:
--   * Local Class 1:      66666666-6666-6666-6666-666666666666 (9 học sinh)
--   * Giáo viên chủ lớp:  77777777-7777-7777-7777-777777777777 (local_user_2)
--   * Học sinh mẫu:       11111111-1111-1111-1111-111111111111 (local_user_4)
--   * Đề ĐÃ GIAO lớp 1:   00000000-0000-4000-8000-000000000487 (Local Sample Test 2)
--     (CHÚ Ý: Test 2222... CHƯA được giao cho lớp 1! Đừng nhầm test_id ở R3.Q10!)
-- ============================================================================

-- ============================================================================
-- BƯỚC 1 (Slide 27 #1): Học sinh cố tạo lớp -> trigger trg_teacher_groups_role chặn
-- ============================================================================

-- [1a] Bôi đen rồi F5 -> Kỳ vọng lỗi ĐỎ ở tab Messages:
--      ERROR: user 11111111-1111-1111-1111-111111111111 does not have role teacher, cannot own a class
INSERT INTO teacher_groups (teacher_id, name)
VALUES ('11111111-1111-1111-1111-111111111111'::uuid, 'Illegal Student Class');

-- [1b] (Tùy chọn) Giáo viên thật 7777... tạo lớp thì ĐƯỢC (bọc BEGIN...ROLLBACK)
BEGIN;
INSERT INTO teacher_groups (teacher_id, name)
VALUES ('77777777-7777-7777-7777-777777777777'::uuid, 'SAT Weekend A')
RETURNING id, teacher_id, name, created_at;
-- Dọn sạch sau khi xem xong:
ROLLBACK;


-- ============================================================================
-- BƯỚC 2 (Slide 27 #2): R3.Q13 — Liệt kê học sinh chưa nộp đề được giao (NOT EXISTS)
-- Kỳ vọng: ĐÚNG 3 dòng: local_user_8, local_user_12, local_user_16
-- ============================================================================
SELECT
    p.username,
    p.display_name,
    t.title AS test_title,
    tga.due_date
FROM test_group_assignments tga
JOIN group_memberships gm ON gm.group_id = tga.group_id
JOIN profiles p           ON p.id = gm.user_id
JOIN tests t              ON t.id = tga.test_id
WHERE tga.group_id = '66666666-6666-6666-6666-666666666666'::uuid
  AND NOT EXISTS (
      SELECT 1
      FROM test_attempts ta
      WHERE ta.user_id = gm.user_id
        AND ta.test_id = tga.test_id
        AND ta.submitted_at IS NOT NULL
  )
ORDER BY tga.due_date, t.title, p.username;


-- ============================================================================
-- BƯỚC 3 (Slide 27 #3): Báo cáo lớp -> gia hạn deadline -> chạy lại báo cáo
-- Kỳ vọng: on_time_rate nhảy từ 0.1111 (1/9) lên 0.6667 (6/9)!
-- ============================================================================

-- [3a] Chạy báo cáo ban đầu (bôi đen 3a rồi F5) -> on_time_rate = 0.1111
SELECT jsonb_pretty(
    get_teacher_class_analytics(
        '66666666-6666-6666-6666-666666666666'::uuid,
        '77777777-7777-7777-7777-777777777777'::uuid
    )
) AS class_report_before;

-- [3b] Gia hạn deadline cho Local Sample Test 2 (0000...0487) bằng R3.Q10
--      (bôi đen 3b rồi F5) -> RETURNING 1 dòng
UPDATE test_group_assignments tga
SET due_date = '2026-12-31 23:59:59+07'::timestamptz
FROM teacher_groups tg
WHERE tg.id = tga.group_id
  AND tg.teacher_id = '77777777-7777-7777-7777-777777777777'::uuid
  AND tga.group_id  = '66666666-6666-6666-6666-666666666666'::uuid
  AND tga.test_id   = '00000000-0000-4000-8000-000000000487'::uuid
RETURNING tga.group_id, tga.test_id, tga.due_date;

-- [3c] Chạy lại báo cáo (bôi đen 3c rồi F5) -> on_time_rate = 0.6667!
SELECT jsonb_pretty(
    get_teacher_class_analytics(
        '66666666-6666-6666-6666-666666666666'::uuid,
        '77777777-7777-7777-7777-777777777777'::uuid
    )
) AS class_report_after;

-- [3d] Trả lại deadline gốc để lần sau demo lại vẫn ra 0.1111 (bôi đen 3d rồi F5)
UPDATE test_group_assignments tga
SET due_date = '2026-09-02 07:00:51.106+00'::timestamptz
WHERE tga.group_id = '66666666-6666-6666-6666-666666666666'::uuid
  AND tga.test_id  = '00000000-0000-4000-8000-000000000487'::uuid
RETURNING tga.group_id, tga.test_id, tga.due_date;


-- ============================================================================
-- BƯỚC 4 (Slide 27 #5): EXPLAIN (ANALYZE, BUFFERS) không index vs có index
-- So sánh tìm LOWER(username) trên 20.020 dòng profiles (bọc BEGIN ... ROLLBACK)
-- LƯU Ý PGADMIN: chạy lần lượt 4a -> 4b -> 4c -> 4d!
-- ============================================================================

-- [4a] Bắt đầu transaction, bơm tạm 20.000 user, bỏ index, đo lần 1 (bôi đen 4a -> F5)
--      Kỳ vọng ở Data Output: "Seq Scan on profiles" (~ vài ms)
BEGIN;

INSERT INTO profiles (id, username, display_name, password_hash)
SELECT md5('bm-student-' || g)::uuid, 'bm_student_' || g, 'Bench Student ' || g, 'x'
FROM generate_series(1, 20000) AS g;

ANALYZE profiles;
DROP INDEX uq_profiles_username_lower;

EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
SELECT id FROM profiles WHERE LOWER(username) = 'bm_student_777';

-- [4b] Tạo lại expression unique index LOWER(username), đo lần 2 (bôi đen 4b -> F5)
--      Kỳ vọng: "Index Scan using uq_profiles_username_lower" (~ 0.03 ms, nhanh hơn >100 lần!)
CREATE UNIQUE INDEX uq_profiles_username_lower ON profiles ((LOWER(username)));
ANALYZE profiles;

EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
SELECT id FROM profiles WHERE LOWER(username) = 'bm_student_777';

-- [4c] (Tùy chọn) Thử index trên username thường (KHÔNG LOWER) -> KHÔNG được dùng!
DROP INDEX uq_profiles_username_lower;
CREATE INDEX idx_demo_plain_username ON profiles (username);
ANALYZE profiles;

EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
SELECT id FROM profiles WHERE LOWER(username) = 'bm_student_777';

-- [4d] ROLLBACK sạch 20.000 dòng tạm & khôi phục index gốc (bôi đen 4d -> F5)
ROLLBACK;


-- ============================================================================
-- BƯỚC 5 (Dự phòng): Các query R3 / R4 tiêu biểu khác của Long
-- ============================================================================

-- [5a] R3.Q6 — Các lớp của giáo viên 7777... kèm sĩ số (LEFT JOIN + COUNT cột)
SELECT
    tg.id AS group_id,
    tg.name AS group_name,
    tg.created_at,
    COUNT(gm.user_id) AS student_count
FROM teacher_groups tg
LEFT JOIN group_memberships gm ON gm.group_id = tg.id
WHERE tg.teacher_id = '77777777-7777-7777-7777-777777777777'::uuid
GROUP BY tg.id
ORDER BY tg.created_at, tg.name;

-- [5b] R3.Q12 — Các lớp học sinh 1111... đang học kèm tên giáo viên
SELECT
    tg.id AS group_id,
    tg.name AS group_name,
    t.display_name AS teacher_name,
    gm.joined_at
FROM group_memberships gm
JOIN teacher_groups tg ON tg.id = gm.group_id
JOIN profiles t        ON t.id = tg.teacher_id
WHERE gm.user_id = '11111111-1111-1111-1111-111111111111'::uuid
ORDER BY gm.joined_at, tg.name;

-- [5c] R4.Q8 — Top 3 kỹ năng sai nhiều nhất của Local Class 1
SELECT
    q.domain,
    q.skill,
    COUNT(*) AS wrong_answers,
    COUNT(DISTINCT aa.attempt_id) AS attempts_affected
FROM attempt_answers aa
JOIN test_attempts ta
  ON ta.id = aa.attempt_id AND ta.submitted_at IS NOT NULL
JOIN group_memberships gm
  ON gm.user_id = ta.user_id
 AND gm.group_id = '66666666-6666-6666-6666-666666666666'::uuid
JOIN test_group_assignments tga
  ON tga.test_id = ta.test_id
 AND tga.group_id = '66666666-6666-6666-6666-666666666666'::uuid
JOIN questions q ON q.id = aa.question_id
WHERE aa.is_correct IS FALSE
GROUP BY q.domain, q.skill
ORDER BY wrong_answers DESC, q.domain, q.skill
LIMIT 3;

-- [5d] Không phải chủ lớp gọi báo cáo -> trả về NULL
SELECT get_teacher_class_analytics(
    '66666666-6666-6666-6666-666666666666'::uuid,
    '11111111-1111-1111-1111-111111111111'::uuid
) AS non_owner_result;


-- ============================================================================
-- BƯỚC 6 (Slide 36 — DỰ PHÒNG 2 TAB QUERY TOOL SONG SONG: ISOLATION & LOCK)
-- Cách mở: mở thêm 1 tab Query Tool mới trên ronansat_demo (gọi là TAB A và TAB B),
--          kéo 2 tab cạnh nhau rồi chạy theo đúng thứ tự A1 -> B2 -> A3 -> A4.
-- ============================================================================

-- --- THÍ NGHIỆM 6.1: READ COMMITTED (9 -> 10 -> 10) ---
-- [TAB A - bước 1]:
BEGIN ISOLATION LEVEL READ COMMITTED;
SELECT COUNT(*) AS count_step_1 FROM group_memberships
WHERE group_id = '66666666-6666-6666-6666-666666666666'::uuid;

-- [TAB B - bước 2]: (tự commit -> ghi danh thêm học sinh eeee...)
INSERT INTO group_memberships (group_id, user_id)
SELECT '66666666-6666-6666-6666-666666666666'::uuid, ur.user_id
FROM user_roles ur JOIN roles r ON r.id = ur.role_id
WHERE ur.user_id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'::uuid AND r.name = 'student'
ON CONFLICT (group_id, user_id) DO NOTHING;

-- [TAB A - bước 3]: đếm lại -> ra 10 (phantom read!)
SELECT COUNT(*) AS count_step_3 FROM group_memberships
WHERE group_id = '66666666-6666-6666-6666-666666666666'::uuid;

-- [TAB A - bước 4]:
COMMIT;
SELECT COUNT(*) AS count_step_4 FROM group_memberships
WHERE group_id = '66666666-6666-6666-6666-666666666666'::uuid;

-- [DỌN TRƯỚC KHI CHẠY 6.2]:
DELETE FROM group_memberships
WHERE group_id = '66666666-6666-6666-6666-666666666666'::uuid
  AND user_id  = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'::uuid;

-- --- THÍ NGHIỆM 6.2: REPEATABLE READ (9 -> 9 -> 10) ---
-- [TAB A - bước 1]:
BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT COUNT(*) AS count_step_1 FROM group_memberships
WHERE group_id = '66666666-6666-6666-6666-666666666666'::uuid;

-- [TAB B - bước 2]:
INSERT INTO group_memberships (group_id, user_id)
SELECT '66666666-6666-6666-6666-666666666666'::uuid, ur.user_id
FROM user_roles ur JOIN roles r ON r.id = ur.role_id
WHERE ur.user_id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'::uuid AND r.name = 'student'
ON CONFLICT (group_id, user_id) DO NOTHING;

-- [TAB A - bước 3]: đếm lại -> VẪN ra 9 (snapshot cố định!)
SELECT COUNT(*) AS count_step_3 FROM group_memberships
WHERE group_id = '66666666-6666-6666-6666-666666666666'::uuid;

-- [TAB A - bước 4]: commit xong mới thấy 10
COMMIT;
SELECT COUNT(*) AS count_step_4 FROM group_memberships
WHERE group_id = '66666666-6666-6666-6666-666666666666'::uuid;

-- [DỌN SAU 6.2]:
DELETE FROM group_memberships
WHERE group_id = '66666666-6666-6666-6666-666666666666'::uuid
  AND user_id  = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'::uuid;

-- --- THÍ NGHIỆM 6.3: Đăng ký trùng 'Minh' và 'minh' đồng thời ---
-- [TAB A - bước 1]:
BEGIN;
INSERT INTO profiles (username, display_name, password_hash)
VALUES ('Minh', 'Minh A', 'x');

-- [TAB B - bước 2]: (sẽ QUAY VÒNG CHỜ Tab A!)
INSERT INTO profiles (username, display_name, password_hash)
VALUES ('minh', 'Minh B', 'x');

-- [TAB A - bước 3]: vừa COMMIT xong -> Tab B bật lỗi đỏ uq_profiles_username_lower!
COMMIT;

-- [DỌN SAU 6.3]:
DELETE FROM profiles WHERE LOWER(username) = 'minh';
