# Hai phiên cùng chạy: isolation level và UNIQUE (phần của Long)

Hai thí nghiệm này cho thấy PostgreSQL xử lý thế nào khi hai người cùng thao tác trên một lớp hoặc cùng đăng ký một username. Làm trên **DB local** đã nạp bộ dữ liệu nhỏ (`--users 20 --attempts-per-user 3 --seed 42`).

Mở hai cửa sổ `psql` vào cùng database, gọi là phiên A và phiên B. Chạy theo thứ tự số bước.

## 1. Đếm học sinh của lớp hai lần

Phiên A đếm hai lần trong cùng một transaction. Giữa hai lần đếm, phiên B ghi danh thêm một học sinh.

| Bước | Phiên A | Phiên B |
| --- | --- | --- |
| 1 | `BEGIN ISOLATION LEVEL READ COMMITTED;` rồi đếm | |
| 2 | | Ghi danh một học sinh (tự commit) |
| 3 | Đếm lại | |
| 4 | `COMMIT;` rồi đếm lại | |

Câu đếm của phiên A:

```sql
SELECT COUNT(*) FROM group_memberships
WHERE group_id = '66666666-6666-6666-6666-666666666666';
```

Câu ghi danh của phiên B (R3.Q4):

```sql
INSERT INTO group_memberships (group_id, user_id)
SELECT '66666666-6666-6666-6666-666666666666', ur.user_id
FROM user_roles ur
JOIN roles r ON r.id = ur.role_id
WHERE ur.user_id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee' AND r.name = 'student'
ON CONFLICT (group_id, user_id) DO NOTHING;
```

Dọn lại trước khi thử lần hai:

```sql
DELETE FROM group_memberships
WHERE group_id = '66666666-6666-6666-6666-666666666666'
  AND user_id  = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
```

Làm lại từ bước 1, thay bằng `BEGIN ISOLATION LEVEL REPEATABLE READ;`.

| Mức của phiên A | Bước 1 | Bước 3 | Bước 4 |
| --- | --- | --- | --- |
| Read Committed (mặc định) | 9 | **10** | 10 |
| Repeatable Read | 9 | **9** | 10 |

- **Read Committed:** mỗi câu lệnh thấy dữ liệu đã commit tại lúc câu đó bắt đầu, nên lần đếm thứ hai thấy học sinh mới. Đây là hiện tượng *phantom*.
- **Repeatable Read:** cả transaction dùng một ảnh chụp dữ liệu, lấy ở câu lệnh đầu tiên, nên con số không đổi cho tới khi commit.

`get_teacher_class_analytics` đọc nhiều bảng nhưng là **một** câu `SELECT`. Vì vậy mọi con số trong báo cáo lớp lấy từ cùng một ảnh chụp, kể cả ở Read Committed. Nếu ứng dụng chạy R4.Q7 rồi R4.Q8 thành hai câu riêng thì phải dùng Repeatable Read mới chắc hai kết quả khớp nhau.

## 2. Hai người đăng ký `Minh` và `minh` cùng lúc

| Bước | Phiên A | Phiên B |
| --- | --- | --- |
| 1 | `BEGIN;` rồi thêm `Minh` | |
| 2 | | Thêm `minh`: câu lệnh **đứng chờ** |
| 3 | `COMMIT;` | Hết chờ và báo lỗi `duplicate key value violates unique constraint "uq_profiles_username_lower"` |

```sql
-- Phiên A
BEGIN;
INSERT INTO profiles (username, display_name, password_hash) VALUES ('Minh', 'Minh A', 'x');
-- Phiên B
INSERT INTO profiles (username, display_name, password_hash) VALUES ('minh', 'Minh B', 'x');
-- Phiên A
COMMIT;
-- Dọn lại
DELETE FROM profiles WHERE LOWER(username) = 'minh';
```

Phiên B phải chờ vì chưa biết A sẽ commit hay rollback. Nếu A rollback thì `minh` được thêm bình thường.

Kiểm tra bằng `SELECT` trước rồi mới `INSERT` là không đủ: cả hai phiên có thể cùng thấy tên còn trống. Unique index trên `LOWER(username)` mới là chỗ chặn chắc chắn.

## Nếu cô đổi yêu cầu

- **Lớp chỉ được tối đa 30 học sinh:** đếm rồi mới `INSERT` ở Read Committed là không đủ, vì hai phiên có thể cùng đếm ra 29. Cách đơn giản là khóa dòng của lớp trước khi đếm: `SELECT 1 FROM teacher_groups WHERE id = :group_id FOR UPDATE;`. Phiên thứ hai phải chờ phiên thứ nhất commit rồi mới đếm.
- **Báo cáo gồm nhiều câu lệnh:** đặt cả nhóm câu trong một transaction `REPEATABLE READ`.
