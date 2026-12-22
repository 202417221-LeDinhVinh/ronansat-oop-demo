-- ============================================================================
-- R3 - Users / Roles / Classrooms (thuần SQL, tự chứa)
-- ============================================================================
-- Quy ước tham số: literal mẫu kèm tên tham số (:user_id…) ngay tại chỗ.
-- THI HÀNH Ở TẦNG ỨNG DỤNG (schema không biểu diễn được, xem database/README.md):
--   * role của đối tượng thao tác: người tạo lớp phải có role teacher
--     (Q3: teacher_groups.teacher_id chỉ là FK tới profiles, schema không
--     kiểm tra profile đó có role 'teacher' không), người ghi danh phải có
--     role student (Q4), người giao bài phải là chủ lớp (Q5);
--   * quyền sở hữu lớp: chỉ teacher chủ lớp mới quản lý/giao bài cho lớp
--     của mình (Q6/Q7 và R4.Q7 tự lọc theo teacher_id, nhưng chặn thao tác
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
-- Tham số: :group_id = '66666666-6666-6666-6666-666666666666'
--          :user_id  = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'
-- ----------------------------------------------------------------------------
INSERT INTO group_memberships (group_id, user_id)
VALUES (
    '66666666-6666-6666-6666-666666666666'::uuid,  -- :group_id
    'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'::uuid   -- :user_id (học sinh)
)
ON CONFLICT (group_id, user_id) DO NOTHING
RETURNING group_id, user_id, joined_at;

-- ----------------------------------------------------------------------------
-- R3.Q5 | BR-USER-05 | Giáo viên giao test cho lớp kèm due_date.
-- Chống trùng cặp (group_id, test_id) bằng UNIQUE
-- uq_test_group_assignments_group_test: giao lần hai là no-op
-- (ON CONFLICT DO NOTHING) thay vì nhân đôi hạn nộp.
-- Tham số: :group_id          = '66666666-6666-6666-6666-666666666666'
--          :test_id           = '22222222-2222-2222-2222-222222222222'
--          :due_date          = '2026-12-31 23:59:59+07'
--          :assigned_by_user_id = '77777777-7777-7777-7777-777777777777'
-- ----------------------------------------------------------------------------
INSERT INTO test_group_assignments (group_id, test_id, due_date, assigned_by_user_id)
VALUES (
    '66666666-6666-6666-6666-666666666666'::uuid,  -- :group_id
    '22222222-2222-2222-2222-222222222222'::uuid,  -- :test_id
    '2026-12-31 23:59:59+07'::timestamptz,         -- :due_date
    '77777777-7777-7777-7777-777777777777'::uuid   -- :assigned_by_user_id
)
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
