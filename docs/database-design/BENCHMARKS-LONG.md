# Đo hiệu năng index (phần Long): lớp học và báo cáo lớp

Script đo: [`database/benchmarks/r3-classroom-index.sql`](../../database/benchmarks/r3-classroom-index.sql). Script chạy trong một transaction rồi `ROLLBACK`, nên dữ liệu và index không đổi. Chỉ chạy trên DB local.

```powershell
psql -v ON_ERROR_STOP=1 -f database/benchmarks/r3-classroom-index.sql
```

**Điều kiện đo:** PostgreSQL 18 local, tháng 12/2026, bộ dữ liệu lớn (`--users 1000 --attempts-per-user 20 --seed 42`, khoảng 1,45 triệu câu trả lời). Mỗi trường hợp chạy một lần làm nóng, sau đó lấy trung bình 3 lần. Với ba query về username và lớp học, script sinh thêm 20.000 học sinh, 400 giáo viên và 2.000 lớp trong lúc đo.

Đây là số đang dùng trong slide và báo cáo. Đo trên máy khác sẽ ra số khác, nên chỉ so các cột trong cùng một dòng.

## Kết quả (ms)

| Query | Số dòng của bảng | Không index | B-tree | Hash | GiST |
| --- | --- | --- | --- | --- | --- |
| R4.Q8: 3 kỹ năng sai nhiều nhất, index `attempt_id` | 1.452.859 | 162.1 | 9.6 | 11.0 | 12.3 |
| R3.Q1: tìm username, index `LOWER(username)` | 21.400 | 4.47 | 0.03 | 0.01 | 0.07 |
| R3.Q12: các lớp của một học sinh, index `user_id` | 62.841 | 6.38 | 0.12 | 0.10 | 0.10 |
| R3.Q6: các lớp của một giáo viên, index `teacher_id` | 3.894 | 0.61 | 0.38 | 0.43 | 0.36 |

Các phép so sánh khác:

| So sánh | Kết quả |
| --- | --- |
| R4.Q8 dùng B-tree có sẵn của `UNIQUE (attempt_id, question_id)` | 9.8 ms, ngang với index mới tạo |
| Báo cáo lớp có và không có index `(attempt_id, is_correct)` của Vĩ, trung bình 300 lớp | 1.63 ms / 2.49 ms (đo ngày 27/12) |
| R3.Q1 với index đặt trên `username` thay vì `LOWER(username)` | 5.71 ms, không được dùng |
| R3.Q13 viết bằng `NOT EXISTS` / bằng `LEFT JOIN ... IS NULL` | 0.16 ms / 0.23 ms, cùng kết quả |

## Quyết định

1. **R4.Q8: không thêm index riêng trên `attempt_id`.** Ràng buộc `UNIQUE (attempt_id, question_id)` đã tạo sẵn một B-tree bắt đầu bằng `attempt_id`. Số trang phải đọc giảm từ 25.939 xuống 658. Thêm một index như vậy chỉ tốn khoảng 10 MB. Index `(attempt_id, is_correct)` trong `vi_attempts_scoring.sql` thì khác: nó giúp chỉ đọc các câu sai, nên báo cáo lớp nhanh hơn khoảng 1,5 lần. Index này chiếm 11 MB.
2. **Username: giữ unique index trên `LOWER(username)`.** Query phải viết đúng biểu thức của index. Hash nhanh hơn một chút, nhưng chỉ B-tree hỗ trợ `UNIQUE`, mà BR01 cần `UNIQUE`.
3. **Lớp của học sinh: giữ index `user_id`.** Khóa chính `(group_id, user_id)` bắt đầu bằng `group_id` nên gần như không giúp tìm theo `user_id`.
4. **Lớp của giáo viên: lợi ít** vì bảng nhỏ. Vẫn giữ, vì bảng lớp hiếm khi ghi nên index gần như không tốn thêm gì.

## Nếu cô hỏi "không có index thì PostgreSQL làm gì"

PostgreSQL đọc cả bảng (`Seq Scan`) rồi lọc từng dòng. Với bảng vài trăm dòng thì cách này vẫn nhanh, và PostgreSQL có thể bỏ qua index dù có. Trên bộ dữ liệu nhỏ, R4.Q8 chạy `Seq Scan` ở mọi trường hợp.
