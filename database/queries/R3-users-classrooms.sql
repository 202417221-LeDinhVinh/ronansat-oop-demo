-- R3: người dùng, role, lớp học
-- Giá trị trong các câu chỉ là ví dụ, tên tham số ghi ở cuối dòng (:user_id, :group_id...)
--
-- Những chỗ database không tự chặn, app phải lo:
--   - Ai đang gọi. Q5, Q6, Q9, Q10 và R4.Q7 có lọc theo teacher_id nhưng teacher_id là do app truyền vào
--   - INSERT thẳng vào bảng, không qua Q4 và Q5, thì không ai kiểm tra role student và chủ lớp
-- Không có mã vào lớp, giáo viên tự thêm học sinh bằng Q4
-- Nộp trễ vẫn nhận bài và vẫn tính điểm (BR13), chỉ là R4.Q7 không tính đúng hạn

-- R3.Q1 | BR-USER-01 | Đăng ký tài khoản
-- Username, email trùng (kể cả chỉ khác hoa thường) thì unique index báo lỗi
-- Lưu ý: password_hash là hash app tạo sẵn (bcrypt), không truyền mật khẩu thật vào đây
INSERT INTO profiles (username, display_name, email, password_hash)
VALUES (
    'new_student',                                   -- :username
    'New Student',                                   -- :display_name
    'new_student@example.com',                       -- :email
    '$2b$12$REPLACE_WITH_REAL_BCRYPT_HASH'           -- :password_hash
)
RETURNING id, username, display_name, email, created_at;

-- R3.Q2 | BR-USER-02 | Gán role cho user, ví dụ này gán role student
-- Có role đó rồi thì bỏ qua, không lỗi
INSERT INTO user_roles (user_id, role_id)
VALUES (
    'cccccccc-cccc-cccc-cccc-cccccccccccc'::uuid,  -- :user_id
    '99999999-9999-9999-9999-999999999999'::uuid    -- :role_id
)
ON CONFLICT (user_id, role_id) DO NOTHING
RETURNING user_id, role_id, assigned_at;

-- R3.Q3 | BR-USER-03 | Giáo viên tạo lớp
-- Không có role teacher thì bị trigger chặn, xem functions-triggers/long_users_classrooms.sql
INSERT INTO teacher_groups (teacher_id, name)
VALUES (
    '77777777-7777-7777-7777-777777777777'::uuid,  -- :teacher_id (profile giáo viên)
    'SAT Weekend A'                                 -- :name
)
RETURNING id, teacher_id, name, created_at;

-- R3.Q4 | BR-USER-04 | Thêm học sinh vào lớp
-- INSERT ... SELECT để kiểm tra role luôn: không có role student thì SELECT rỗng, thêm 0 dòng
-- Đã ở trong lớp rồi thì cũng 0 dòng. Người vừa dạy vừa học vẫn thêm được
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

-- R3.Q5 | BR-USER-05 | Giáo viên giao đề cho lớp, kèm hạn nộp
-- Lấy từ teacher_groups nên không phải chủ lớp thì thêm 0 dòng
-- Lưu ý: đề đã giao rồi cũng ra 0 dòng, muốn đổi hạn thì dùng Q10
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

-- R3.Q6 | BR-USER-06 | Các lớp của một giáo viên và sĩ số
-- LEFT JOIN để lớp chưa có học sinh vẫn hiện ra với sĩ số 0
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

-- R3.Q7 | BR-USER-07 | Học sinh có trong lớp không (true / false)
SELECT EXISTS (
    SELECT 1
    FROM group_memberships gm
    WHERE gm.group_id = '66666666-6666-6666-6666-666666666666'::uuid  -- :group_id
      AND gm.user_id  = '11111111-1111-1111-1111-111111111111'::uuid  -- :user_id
) AS is_member;

-- R3.Q8 | BR-USER-08 | Thu hồi role, ngược với Q2. Ví dụ này thu hồi role teacher
-- User không có role đó thì xóa 0 dòng, không lỗi
DELETE FROM user_roles
WHERE user_id = '00000000-0000-4000-8000-000000000017'::uuid  -- :user_id
  AND role_id = '00000000-0000-4000-8000-000000000002'::uuid  -- :role_id
RETURNING user_id, role_id;

-- R3.Q9 | BR-USER-09 | Giáo viên đổi tên lớp
-- Có điều kiện teacher_id nên người khác gọi thì sửa 0 dòng
UPDATE teacher_groups
SET name = 'SAT Evening A'                                        -- :name
WHERE id = '66666666-6666-6666-6666-666666666666'::uuid           -- :group_id
  AND teacher_id = '77777777-7777-7777-7777-777777777777'::uuid   -- :teacher_id
RETURNING id, teacher_id, name;

-- R3.Q10 | BR-USER-10 | Đổi hạn nộp của đề đã giao, chỉ chủ lớp sửa được
-- Lưu ý: R4.Q7 so với hạn hiện tại, nên đổi hạn thì tỉ lệ đúng hạn trước đó cũng đổi theo
UPDATE test_group_assignments tga
SET due_date = '2027-01-15 23:59:59+07'::timestamptz                -- :new_due_date
FROM teacher_groups tg
WHERE tg.id = tga.group_id
  AND tg.teacher_id = '77777777-7777-7777-7777-777777777777'::uuid  -- :teacher_id
  AND tga.group_id  = '66666666-6666-6666-6666-666666666666'::uuid  -- :group_id
  AND tga.test_id   = '22222222-2222-2222-2222-222222222222'::uuid  -- :test_id
RETURNING tga.group_id, tga.test_id, tga.due_date;

-- R3.Q11 | BR-USER-11 | Danh sách học sinh của một lớp
SELECT
    p.id AS user_id,
    p.username,
    p.display_name,
    gm.joined_at
FROM group_memberships gm
JOIN profiles p ON p.id = gm.user_id
WHERE gm.group_id = '66666666-6666-6666-6666-666666666666'::uuid  -- :group_id
ORDER BY p.username;

-- R3.Q12 | BR-USER-12 | Các lớp mà một học sinh đang học, kèm tên giáo viên
-- PK là (group_id, user_id), tìm theo user_id thì gần như không giúp được
-- nên câu này dùng idx_group_memberships_user_id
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

-- R3.Q13 | BR-USER-13 | Học sinh chưa nộp đề được giao
-- Đang làm dở (submitted_at NULL) vẫn tính là chưa nộp
-- Viết bằng LEFT JOIN ... IS NULL cũng ra như vậy, so sánh ở benchmarks/r3-classroom-index.sql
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
