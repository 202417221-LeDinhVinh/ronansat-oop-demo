# File 03: Storage, Index, Query Processing, Dữ Liệu Kiểm Thử & App Supabase

File này gom lý thuyết **Chương 06, 07** của môn IT3292E gắn thẳng vào **Benchmark R1.Q7 (Slide 27)**, **2 bộ dữ liệu (Slide 24)** và **App Next.js nối Supabase (Slide 29)**.

---

## 1. Tổ chức file & Index bằng ví dụ đời thường (Chương 06)

### 3 cách lưu trữ file gốc trên đĩa
- **Heap File** *(cuốn vở ghi nối đuôi, không xếp thứ tự)*: Thêm mới (`INSERT`) cực nhanh vì cứ viết xuống cuối trang. Nhưng tìm (`SELECT`) thì chậm vì phải lật dò từng dòng (**linear search**). Xóa (`DELETE`) thì để lại khoảng trống phải dọn dần. **PostgreSQL lưu bảng thật kiểu Heap!**
- **Sorted File** *(từ điển xếp A→Z)*: Tìm nhanh (tìm kiếm nhị phân), nhưng thêm/xóa giữa chừng cực tốn công vì phải dồn lại.
- **Hash File** *(chia ngăn tủ theo hàm băm)*: Tra đúng bằng `=` cực nhanh, nhưng không tìm theo khoảng được.

### B+-Tree Index vs Hash Index (rất hay bị hỏi!)
| Loại Index | Hình ảnh trực quan | Mạnh nhất khi nào? | Yếu điểm / Lưu ý ở PostgreSQL |
| :--- | :--- | :--- | :--- |
| **B+-Tree** *(mặc định)* | **Mục lục sách nhiều tầng.** Cây luôn cân bằng: các node bên trên chỉ chỉ đường, mọi con trỏ dòng dữ liệu nằm ở **node lá** và nối đuôi ngang với nhau. | Tốt cho cả tìm bằng (`=`), tìm khoảng (`<`, `>`, `BETWEEN`), sắp xếp (`ORDER BY`), khớp đầu chuỗi. | **Loại duy nhất ép được `UNIQUE`** trong PostgreSQL! |
| **Hash Index** | **Công thức nhảy thẳng tới đúng ngăn tủ** (`h(x)` ra địa chỉ bucket). | Hơi nhỉnh hơn B+-Tree khi tìm khớp chính xác 100% (`=`). *(Vd ở Slide 27: `0.01 ms` vs `0.03 ms`.)* | Không hỗ trợ tìm khoảng, không hỗ trợ `ORDER BY`, **không ép được `UNIQUE`** ở PG. |

### 2 cặp khái niệm hay bị hỏi định nghĩa (thuộc 2 câu!)
- **Sparse vs Dense Index:**
  - **Sparse (thưa):** 1 mục lục chỉ trỏ đại diện cho **mỗi trang đĩa** (ít mục hơn số dòng).
  - **Dense (dày):** Mỗi dòng dữ liệu đều có 1 con trỏ riêng trong index.
- **Clustered vs Non-clustered Index:**
  - **Clustered:** Thứ tự index **quy định luôn thứ tự xếp vật lý của dòng trên đĩa** → mỗi bảng tối đa **1** cái.
  - **Non-clustered:** Index nằm riêng, không bắt bảng phải xếp theo mình → 1 bảng có **nhiều** cái và **luôn là Dense**. *(Các index phụ bình thường trong PostgreSQL là Non-clustered & Dense!)*

---

## 2. Query Processing & Tại sao có Index rồi mà DB vẫn lờ đi? (Chương 07)

### Đường đi của 1 câu SQL bên trong DBMS
**Parser** *(kiểm tra cú pháp, tên bảng/cột → đổi sang biểu thức đại số quan hệ)* → **Optimizer** *(chọn kế hoạch chạy rẻ nhất)* → **Code Generator** → **Runtime Executor** *(đọc dữ liệu thật và trả kết quả)*.

Trong bước **Optimizer** có 3 việc chính:
1. **Biến đổi tương đương:** Đổi cách tính ra cùng kết quả nhưng nhanh hơn. Dùng **Heuristics** (luật kinh nghiệm): tách điều kiện `AND`, **đẩy `WHERE` (σ) và `SELECT cột` (Π) xuống sớm nhất có thể** để bảng nhỏ lại trước khi ghép (`JOIN`), và **ghép cặp bảng cho kết quả nhỏ trước**.
2. **Chọn thuật toán chạy:**
   - Quét bảng: `Sequential Scan` (đọc cả bảng từ đầu đến cuối) vs `Index Scan` (đi theo cây B+-Tree) vs `Bitmap Index/Heap Scan` (gom vị trí các trang đĩa khớp từ index rồi đọc mỗi trang đúng 1 lần — rất hợp khi khớp vài nghìn dòng!).
   - 4 thuật toán `JOIN`: **Nested-loop** *(2 vòng `for` lồng nhau, `O(n²)`)*, **Index-based** *(vòng ngoài dò mục lục bảng trong, `O(n log m)`)*, **Sort-merge** *(xếp thứ tự 2 bảng rồi kéo khóa)*, **Partition-hash** *(băm 2 bảng vào các xô rồi ghép từng cặp xô)*.
   - Chiến lược truyền dữ liệu: **Materialization** *(ghi kết quả trung gian ra đĩa tạm, tốn I/O)* vs **Pipelining** *(làm tới đâu chuyền thẳng dòng tới bước sau như dây chuyền, nhưng kẹt với bước cần `ORDER BY`)*.
3. **Ước lượng chi phí (Cost estimation):** Dựa vào **thống kê trong Catalog** (số dòng, số block đĩa, số giá trị phân biệt, histogram phân bố). **Vì vậy sau khi bơm dữ liệu lớn, phải chạy `ANALYZE questions;`** để Catalog không bị cũ!

### 3 lý do "có Index rồi mà PostgreSQL vẫn chạy `Seq Scan`" (câu tủ vấn đáp!)
1. **Bảng quá nhỏ:** *Quyển sổ tay có đúng 2 trang* thì đọc tuốt từ đầu đến cuối nhanh hơn nhiều so với việc lật mục lục rồi nhảy đi nhảy lại! (Đó là lý do bộ demo ~196 câu không đo thấy khác biệt.)
2. **Kết quả lọc chiếm quá nhiều phần trăm bảng:** Ví dụ lọc câu hỏi `difficulty = 'medium'` dính tới 50% bảng → mở index rồi nhảy lung tung đọc heap còn tốn hơn đọc thẳng 1 lượt `Seq Scan`!
3. **Câu truy vấn không khớp biểu thức của Index:** Ví dụ của Long trên Slide 27 — tạo index trên `username`, nhưng query lại tìm `LOWER(username)` → PostgreSQL **bỏ qua index luôn** (`5.71 ms`, thậm chí chậm hơn!).

---

## 3. Phân tích Benchmark R1.Q7 của Vĩnh (Slide 27 & `BENCHMARKS.md`)

### 3 index phụ trong phần của Vĩnh (`vinh_question_bank.sql` & `schema.sql`)
- `idx_questions_skill_difficulty_type` trên `(skill, difficulty, question_type)`
- `idx_questions_domain_skill` trên `(domain, skill)`
- `idx_questions_type_difficulty` trên `(question_type, difficulty)`

### Vì sao phải bơm thêm 60.000 câu rồi `ROLLBACK`? (`r1-question-filter-index.sql`)
Bộ demo thật chỉ có **~196 câu hỏi** (2 đề SAT mẫu) — quá bé, kiểu gì PostgreSQL cũng chạy `Seq Scan`. Nên script benchmark mở `BEGIN`, dùng `generate_series(1, 60000)` bơm thêm 60.000 câu giả lập, gọi `ANALYZE questions;`, chạy `EXPLAIN (ANALYZE, BUFFERS)` khi **xóa index** rồi khi **có index**, cuối cùng **`ROLLBACK`** để dữ liệu thật sạch nguyên không dính 1 dòng rác nào!

### Số liệu đo thật trên PostgreSQL 18 (60.196 câu — khớp Slide 27 & `BENCHMARKS.md`)
| Truy vấn | Không index | Có index `(skill, difficulty, question_type)` | Nhanh hơn | Kế hoạch thực thi |
| :--- | :--- | :--- | :--- | :--- |
| **R1.Q7** (lọc + `ORDER BY created_at DESC LIMIT 20`) | **18.8 ms** | **11.2 ms** | **~1.7×** (~40%) | `Seq Scan` → `Bitmap Heap Scan + Sort (top-N)` |
| **Đếm chọn lọc** theo `(skill, difficulty, question_type)` | **16.2 ms** | **5.7 ms** | **~2.8×** (~65%) | `Seq Scan` → `Bitmap Index Scan` |

### Quy tắc vàng về thứ tự cột Composite Index *(ví dụ danh bạ)*
Tưởng tượng cuốn danh bạ xếp theo **`(Họ, Đệm, Tên)`**:
- Tìm *"Nguyễn Văn An"* → siêu nhanh!
- Tìm *"tất cả người họ Nguyễn"* → vẫn siêu nhanh!
- Tìm *"mọi người tên An"* (không biết Họ) → **chịu thua**, phải dò cả cuốn!

Đó gọi là nguyên tắc **cột bằng (`=`) chọn lọc cao đứng trước, cột sắp xếp (`ORDER BY`) đứng cuối**:
- **Tại sao R1.Q7 mới giảm từ 18.8 ms xuống 11.2 ms (chứ chưa xuống dưới 1 ms)?** Vì index `(skill, difficulty, question_type)` chưa có `domain` (phải đọc thêm heap để kiểm tra) và chưa có `created_at` (nên vẫn phải gom ~8.000 dòng khớp rồi **Sort top-N** lấy 20 dòng mới nhất!).
- **Nếu cô bảo tối ưu tiếp thì làm sao?** Nối thêm `created_at DESC` vào cuối: **`(skill, difficulty, question_type, created_at DESC)`** — đánh đổi là index to hơn và `INSERT`/`UPDATE` câu hỏi chậm thêm chút ít.
- **Nhớ lưu ý khi báo cáo:** Luôn so sánh **hai cột trong cùng một dòng** (chạy trên cùng 1 máy), không đem số ms máy Vĩnh đi so trực tiếp với máy Long!

---

## 4. Chiến lược 2 bộ dữ liệu kiểm thử (Slide 24)

Do script [scripts/generate-large-dataset.ts](../../../scripts/generate-large-dataset.ts) sinh ra. **Nhắc lại: KHÔNG sửa script hay seed 42 trước buổi báo cáo.**

| Bảng | Bộ nhỏ *(dễ soi bằng mắt, demo)* | Bộ lớn *(đo hiệu năng)* |
| :--- | :--- | :--- |
| Users (`profiles`) | **20** | **1.000** |
| Classes (`teacher_groups`) | **2** | **1.894** |
| Memberships (`group_memberships`) | **16** | **2.841** |
| Questions (`questions`) | **197** | **196** |
| Attempts (`test_attempts`) | **47** | **18.940** |
| Answers (`attempt_answers`) | **3.305** | **1.452.859** |

**4 đặc trưng "dữ liệu giống đời thật" (cô rất khen điểm này):**
1. **Tái lập 100% nhờ `seed = 42`:** Dùng bộ sinh số giả ngẫu nhiên `mulberry32` (không dùng `Math.random`), ai chạy lại cũng ra đúng y chang từng dòng dữ liệu và khớp từng con số trên slide.
2. **Thứ tự thời gian nhân quả chặt chẽ:** Khoảng thời gian từ tháng 7 → **27/12/2026**. Không có chuyện học sinh nộp bài trước lúc tạo tài khoản, hay nộp bài của lớp trước lúc vào lớp (check #1, #2 trong `verification-checks.sql` đảm bảo!).
3. **Có dữ liệu "đa dạng & góc cạnh":** Khoảng **1/3 đáp án sai** (37% bộ nhỏ, 34% bộ lớn), có câu bỏ trống (`omitted`), có bài đang làm dở (`submitted_at IS NULL`), có đề `draft` và `archived`, có 2 lớp của 2 giáo viên khác nhau (người giao bài luôn là chủ lớp).
4. **Cài sẵn đuôi streak cuối tháng 12:** Học sinh mẫu `111...111` có bài nộp liên tiếp những ngày 25, 26, 27/12/2026 để khi demo leaderboard luôn hiện streak dương.

- **Thừa nhận thẳng 1 hạn chế (Slide 24 & 30):** Bộ lớn có trung bình chỉ **1.9 học sinh/lớp** (quá ít), nên khi benchmark các query lớp học thì script đo của Long phải bơm tạm 20.000 học sinh và 2.000 lớp trong transaction rồi `ROLLBACK`.
- **Ghi nhớ nhanh `build-demo-database.ts` (4 bước dựng DB demo đúng thứ tự):**
  1. Tạo 17 bảng (`database/schema.sql`).
  2. Nạp bộ dữ liệu nhỏ (`dataset.sql`, seed 42, `--users 20`).
  3. Nạp file trigger/function/index (`vinh_question_bank.sql` + `long_users_classrooms.sql`).
  4. Chạy 2 bộ `ASSERT` (`verification-checks.sql` 9 checks + `long-verification-checks.sql` 10 checks).

---

## 5. App Next.js nối Supabase PostgreSQL thế nào? (Slide 29)

Giải thích cực gọn trong 20 giây nếu cô hỏi kiến trúc ứng dụng:
```
Trình duyệt (React UI: /practice, /test/[id], /results, /error-log, /statistics, /admin)
   ↓  gọi API (Next.js App Router)
Controller (kiểm tra đăng nhập, role, dữ liệu đầu vào)
   ↓
Service (xử lý nghiệp vụ: chấm điểm, quản lý đề/câu hỏi...)
   ↓
Supabase*Repository (dùng @supabase/supabase-js service-role client, chỉ chạy ở server)
   ↓
PostgreSQL trên Supabase (17 bảng OTAS + bảng phụ lục error_log_entries)
```

**2 điểm phân biệt rõ ràng khi cô soi bảng trên Supabase:**
1. **Bảng phụ lục `error_log_entries`:** Nằm trong `schema.sql` mục 18 nhưng **không thuộc 17 bảng ER lõi của môn Database**. Nó chỉ phục vụ màn hình Error Log gọn nhẹ trên app demo (gộp các lần làm sai cùng 1 câu để tăng `times_missed`, tự đánh dấu `resolved` khi làm lại đúng). Trên bản SQL chuẩn hóa OTAS thì việc gắn nhãn lỗi nằm ở `user_review_reasons` + `attempt_answer_reasons` (BR15).
2. **3 cột vận hành trên `test_attempts` (`mode`, `sectional_section_name`, `sectional_module_number`) và `questions.image_url`:** Không vẽ trên ER khái niệm (hoặc là cột hỗ trợ hiển thị), thêm vào bảng vật lý để app biết 1 lượt làm bài là *full-length* hay *sectional* (giúp `R2.Q4` chấm đúng cả bài 1 module) và để hiển thị hình minh họa câu hỏi.
3. **Cách demo mượt:** Lệnh `npm run demo` chạy `scripts/demo.ts` → tự seed 2 đề mẫu (196 câu), tài khoản `student@ronansat.com` (`StudentPassword123!`) và `admin@ronansat.com` (`AdminPassword123!`), rồi bật Next.js tại `http://localhost:3000`. *(Không để lộ `SUPABASE_SERVICE_ROLE_KEY` trong `.env.local` lên git hoặc slide!)*
