# Đo hiệu năng index (phần Vĩnh) — R1.Q7 lọc câu hỏi

Script đo: `database/benchmarks/r1-question-filter-index.sql` (chạy trong transaction rồi `ROLLBACK`, không đổi dữ liệu thật; sinh thêm 60.000 câu tổng hợp trong lúc đo vì bộ demo chỉ có ~200 câu thì chưa thấy khác biệt).

Cách chạy lại:

```bash
psql -v ON_ERROR_STOP=1 -f database/benchmarks/r1-question-filter-index.sql
```

## Kết quả đo thật (PostgreSQL 18 local, 2026-12, dữ liệu 196 câu demo + 60.000 câu benchmark)

| Truy vấn | Không index phụ | Có index `(skill, difficulty, question_type)` | Kế hoạch |
| --- | --- | --- | --- |
| R1.Q7 (lọc + `ORDER BY created_at DESC LIMIT 20`) | **18.8 ms** | **11.2 ms** | Seq Scan → Bitmap Heap Scan + Sort (top-N) |
| Đếm chọn lọc theo (skill, difficulty, type) | **16.2 ms** | **5.7 ms** | Seq Scan → Bitmap Index Scan |

## Kết luận để trình bày

1. Khi bảng đủ lớn (~60k dòng), index tổng hợp giúp R1.Q7 nhanh hơn ~40% và truy vấn đếm chọn lọc nhanh hơn ~65%; planner tự chọn Bitmap Index Scan thay Seq Scan.
2. Phần còn chậm chủ yếu là `ORDER BY created_at DESC` (Sort top-N trên ~8.000 dòng khớp) và việc phải đọc heap để lấy `domain` (cột lọc thứ tư không nằm trong index này). Muốn nhanh hơn nữa: đưa `created_at` vào cuối index `(skill, difficulty, question_type, created_at DESC)` để planner tránh sort, hoặc chấp nhận đánh đổi dung lượng index.
3. Nếu yêu cầu lọc thay đổi (ví dụ lọc theo `domain` trước `skill`), phải đổi thứ tự cột index theo nguyên tắc cột equality đứng trước, cột sắp xếp đứng cuối — đó là chỗ sửa duy nhất, không phải sửa truy vấn.
