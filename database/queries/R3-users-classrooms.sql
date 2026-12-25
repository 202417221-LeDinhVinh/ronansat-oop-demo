-- ============================================================================
-- R3 - Users / Roles / Classrooms (thuần SQL, tự chứa)
-- ============================================================================
-- Quy ước tham số: literal mẫu kèm tên tham số (:user_id…) ngay tại chỗ.
-- THI HÀNH Ở TẦNG ỨNG DỤNG (schema không biểu diễn được, xem database/README.md):
--   * role của đối tượng thao tác. Riêng "người tạo lớp phải có role teacher"
--     (Q3) do trigger trg_teacher_groups_role chặn ở tầng DB, xem
--     database/functions-triggers/long_users_classrooms.sql;
--   * Q4 tự kiểm tra người được ghi danh có role student, nhưng không biết ai
--     đang gọi; INSERT thẳng vào bảng, không qua Q4, thì vẫn lọt;
--   * quyền sở hữu lớp: chỉ teacher chủ lớp mới quản lý/giao bài cho lớp
--     của mình (Q5, Q6, Q9, Q10 và R4.Q7 tự lọc theo teacher_id, nhưng chặn thao tác
--     trái phép là trách nhiệm của app);
--   * ghi danh do teacher quản lý (không có join_code trong schema);
--   * hạn nộp due_date (Q5) chỉ được lưu ở schema - việc chặn nộp muộn
--     theo chính sách bài giao là tầng ứng dụng (BR13, R4.Q7 đo on-time).
-- Schema thi hành thay: trùng username/email không phân biệt hoa thường,
-- PK chống ghi danh/gán role trùng, UQ chống giao trùng cặp (group, test).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- R3.Q1 | BR-USER-01 | Đăng ký profile.
-- Trùng username không phân biệt hoa thường bị unique index biểu thức
-- uq_profiles_username_lower (LOWER(username)) chặn ở tầng schema - INSERT
-- trùng sẽ lỗi unique_violation thay vì âm thầm tạo tài khoản thứ hai.
-- password_hash phải là hash do tầng ứng dụng tạo (vd bcrypt), KHÔNG bao
-- giờ truyền plaintext vào đây.
-- Tham số: :username      = 'new_student'
--          :display_name  = 'New Student'
--          :email         = 'new_student@example.com'
--          :password_hash = '$2b$12$REPLACE_WITH_REAL_BCRYPT_HASH'
-- ----------------------------------------------------------------------------
INSERT INTO profiles (username, display_name, email, password_hash)
VALUES (
    'new_student',                                   -- :username
    'New Student',                                   -- :display_name
    'new_student@example.com',                       -- :email
    '$2b$12$REPLACE_WITH_REAL_BCRYPT_HASH'           -- :password_hash
)
RETURNING id, username, display_name, email, created_at;

-- ----------------------------------------------------------------------------
-- R3.Q2 | BR-USER-02 | Gán role cho user (idempotent: gán lại không lỗi,
-- nhờ PK (user_id, role_id) + ON CONFLICT DO NOTHING).
-- Tham số: :user_id = 'cccccccc-cccc-cccc-cccc-cccccccccccc'
--          :role_id = '99999999-9999-9999-9999-999999999999'  (role student)
-- ----------------------------------------------------------------------------
INSERT INTO user_roles (user_id, role_id)
VALUES (
    'cccccccc-cccc-cccc-cccc-cccccccccccc'::uuid,  -- :user_id
    '99999999-9999-9999-9999-999999999999'::uuid    -- :role_id
)
ON CONFLICT (user_id, role_id) DO NOTHING
RETURNING user_id, role_id, assigned_at;

-- ----------------------------------------------------------------------------
-- R3.Q3 | BR-USER-03 | Giáo viên tạo classroom (teacher group)
-- Tham số: :teacher_id = '77777777-7777-7777-7777-777777777777'
--          :name        = 'SAT Weekend A'
-- ----------------------------------------------------------------------------
INSERT INTO teacher_groups (teacher_id, name)
VALUES (
    '77777777-7777-7777-7777-777777777777'::uuid,  -- :teacher_id (profile giáo viên)
    'SAT Weekend A'                                 -- :name
)
RETURNING id, teacher_id, name, created_at;

-- ----------------------------------------------------------------------------
-- R3.Q4 | BR-USER-04 | Ghi danh học sinh vào lớp.
-- Chống ghi danh trùng bằng PK (group_id, user_id): ghi danh lại là no-op
-- nhờ ON CONFLICT DO NOTHING.
-- INSERT ... SELECT thay cho VALUES: user không có role student thì SELECT
-- không ra dòng nào, nên thêm 0 dòng. Người vừa dạy vừa học vẫn ghi danh được.
-- Tham số: :group_id = '66666666-6666-6666-6666-666666666666'
--          :user_id  = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'
-- ----------------------------------------------------------------------------
INSERT INTO group_memberships (group_id, user_id)
SELECT
    '66666666-6666-6666-6666-666666666666'::uuid,  -- :group_id
    ur.user_id
FROM user_roles ur
JOIN roles r ON r.id = ur.role_id
WHERE ur.user_id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'::uuid  -- :user_id (học sinh)
  AND r.name = 'student'
ON CONFLICT (group_id, user_id) DO NOTHING
RETURNING group_id, user_id, joined_at;

-- ----------------------------------------------------------------------------
-- R3.Q5 | BR-USER-05 | Giáo viên giao test cho lớp kèm due_date.
-- Chống trùng cặp (group_id, test_id) bằng UNIQUE
-- uq_test_group_assignments_group_test: giao lần hai là no-op
-- (ON CONFLICT DO NOTHING) thay vì nhân đôi hạn nộp.
-- INSERT ... SELECT từ teacher_groups: người giao không phải chủ lớp thì
-- SELECT không ra dòng nào, nên thêm 0 dòng (cùng cách với Q9, Q10).
-- 0 dòng có hai nghĩa: không phải chủ lớp, hoặc đề này đã giao rồi.
-- Tham số: :group_id          = '66666666-6666-6666-6666-666666666666'
--          :test_id           = '22222222-2222-2222-2222-222222222222'
--          :due_date          = '2026-12-31 23:59:59+07'
--          :assigned_by_user_id = '77777777-7777-7777-7777-777777777777'
-- ----------------------------------------------------------------------------
INSERT INTO test_group_assignments (group_id, test_id, due_date, assigned_by_user_id)
SELECT
    tg.id,
    '22222222-2222-2222-2222-222222222222'::uuid,  -- :test_id
    '2026-12-31 23:59:59+07'::timestamptz,         -- :due_date
    tg.teacher_id
FROM teacher_groups tg
WHERE tg.id = '66666666-6666-6666-6666-666666666666'::uuid          -- :group_id
  AND tg.teacher_id = '77777777-7777-7777-7777-777777777777'::uuid  -- :assigned_by_user_id
ON CONFLICT (group_id, test_id) DO NOTHING
RETURNING id, group_id, test_id, due_date, created_at;

-- ----------------------------------------------------------------------------
-- R3.Q6 | BR-USER-06 | Danh sách lớp của giáo viên kèm sĩ số
-- (kể cả lớp chưa có học sinh - sĩ số 0, nhờ LEFT JOIN).
-- Tham số: :teacher_id = '77777777-7777-7777-7777-777777777777'
-- ----------------------------------------------------------------------------
SELECT
    tg.id        AS group_id,
    tg.name      AS group_name,
    tg.created_at,
    COUNT(gm.user_id) AS student_count
FROM teacher_groups tg
LEFT JOIN group_memberships gm ON gm.group_id = tg.id
WHERE tg.teacher_id = '77777777-7777-7777-7777-777777777777'::uuid  -- :teacher_id
GROUP BY tg.id
ORDER BY tg.created_at, tg.name;

-- ----------------------------------------------------------------------------
-- R3.Q7 | BR-USER-07 | Kiểm tra một học sinh có thuộc lớp không (boolean).
-- Tham số: :group_id = '66666666-6666-6666-6666-666666666666'
--          :user_id  = '11111111-1111-1111-1111-111111111111'
-- ----------------------------------------------------------------------------
SELECT EXISTS (
    SELECT 1
    FROM group_memberships gm
    WHERE gm.group_id = '66666666-6666-6666-6666-666666666666'::uuid  -- :group_id
      AND gm.user_id  = '11111111-1111-1111-1111-111111111111'::uuid  -- :user_id
) AS is_member;

-- ----------------------------------------------------------------------------
-- R3.Q8 | BR-USER-08 | Thu hồi role của user (ngược với Q2).
-- User không có role đó thì không xoá dòng nào và không lỗi.
-- Tham số: :user_id = '00000000-0000-4000-8000-000000000017'
--          :role_id = '00000000-0000-4000-8000-000000000002'  (role teacher)
-- ----------------------------------------------------------------------------
DELETE FROM user_roles
WHERE user_id = '00000000-0000-4000-8000-000000000017'::uuid  -- :user_id
  AND role_id = '00000000-0000-4000-8000-000000000002'::uuid  -- :role_id
RETURNING user_id, role_id;

-- ----------------------------------------------------------------------------
-- R3.Q9 | BR-USER-09 | Giáo viên đổi tên lớp của mình.
-- Điều kiện teacher_id: người khác gọi thì không sửa dòng nào.
-- Tham số: :group_id   = '66666666-6666-6666-6666-666666666666'
--          :teacher_id = '77777777-7777-7777-7777-777777777777'
--          :name       = 'SAT Evening A'
-- ----------------------------------------------------------------------------
UPDATE teacher_groups
SET name = 'SAT Evening A'                                        -- :name
WHERE id = '66666666-6666-6666-6666-666666666666'::uuid           -- :group_id
  AND teacher_id = '77777777-7777-7777-7777-777777777777'::uuid   -- :teacher_id
RETURNING id, teacher_id, name;

-- ----------------------------------------------------------------------------
-- R3.Q10 | BR-USER-10 | Giáo viên đổi hạn nộp của một đề đã giao cho lớp.
-- Q5 giao lại cùng đề thì bị bỏ qua (ON CONFLICT DO NOTHING), nên muốn gia
-- hạn phải dùng câu này. Nối teacher_groups để chỉ chủ lớp mới sửa được.
-- R4.Q7 so với due_date hiện tại, nên đổi hạn sẽ đổi cả tỉ lệ đúng hạn cũ.
-- Tham số: :group_id     = '66666666-6666-6666-6666-666666666666'
--          :test_id      = '22222222-2222-2222-2222-222222222222'
--          :teacher_id   = '77777777-7777-7777-7777-777777777777'
--          :new_due_date = '2027-01-15 23:59:59+07'
-- ----------------------------------------------------------------------------
UPDATE test_group_assignments tga
SET due_date = '2027-01-15 23:59:59+07'::timestamptz                -- :new_due_date
FROM teacher_groups tg
WHERE tg.id = tga.group_id
  AND tg.teacher_id = '77777777-7777-7777-7777-777777777777'::uuid  -- :teacher_id
  AND tga.group_id  = '66666666-6666-6666-6666-666666666666'::uuid  -- :group_id
  AND tga.test_id   = '22222222-2222-2222-2222-222222222222'::uuid  -- :test_id
RETURNING tga.group_id, tga.test_id, tga.due_date;

-- ----------------------------------------------------------------------------
-- R3.Q11 | BR-USER-11 | Danh sách học sinh của một lớp.
-- Tham số: :group_id = '66666666-6666-6666-6666-666666666666'
-- ----------------------------------------------------------------------------
SELECT
    p.id AS user_id,
    p.username,
    p.display_name,
    gm.joined_at
FROM group_memberships gm
JOIN profiles p ON p.id = gm.user_id
WHERE gm.group_id = '66666666-6666-6666-6666-666666666666'::uuid  -- :group_id
ORDER BY p.username;

-- ----------------------------------------------------------------------------
-- R3.Q12 | BR-USER-12 | Các lớp mà một học sinh đang tham gia, kèm giáo viên.
-- PK của group_memberships là (group_id, user_id) nên gần như không giúp tìm theo
-- user_id; câu này dùng index riêng idx_group_memberships_user_id.
-- Tham số: :user_id = '11111111-1111-1111-1111-111111111111'
-- ----------------------------------------------------------------------------
SELECT
    tg.id           AS group_id,
    tg.name         AS group_name,
    t.display_name  AS teacher_name,
    gm.joined_at
FROM group_memberships gm
JOIN teacher_groups tg ON tg.id = gm.group_id
JOIN profiles t        ON t.id = tg.teacher_id
WHERE gm.user_id = '11111111-1111-1111-1111-111111111111'::uuid  -- :user_id
ORDER BY gm.joined_at, tg.name;

-- ----------------------------------------------------------------------------
-- R3.Q13 | BR-USER-13 | Học sinh chưa nộp đề được giao cho lớp.
-- Mỗi dòng là một cặp (học sinh, đề) phải nộp mà chưa có lượt nào đã nộp;
-- lượt đang làm dở (submitted_at IS NULL) vẫn tính là chưa nộp.
-- Cách viết thứ hai bằng LEFT JOIN ... IS NULL cho cùng kết quả, được so
-- sánh trong database/benchmarks/r3-classroom-index.sql.
-- Tham số: :group_id = '66666666-6666-6666-6666-666666666666'
-- ----------------------------------------------------------------------------
SELECT
    p.username,
    p.display_name,
    t.title AS test_title,
    tga.due_date
FROM test_group_assignments tga
JOIN group_memberships gm ON gm.group_id = tga.group_id
JOIN profiles p           ON p.id = gm.user_id
JOIN tests t              ON t.id = tga.test_id
WHERE tga.group_id = '66666666-6666-6666-6666-666666666666'::uuid  -- :group_id
  AND NOT EXISTS (
      SELECT 1
      FROM test_attempts ta
      WHERE ta.user_id = gm.user_id
        AND ta.test_id = tga.test_id
        AND ta.submitted_at IS NOT NULL
  )
ORDER BY tga.due_date, t.title, p.username;
