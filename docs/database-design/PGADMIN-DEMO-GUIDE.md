# Hướng Dẫn Nạp Database vào pgAdmin 4 & Thao Tác Demo Chi Tiết (Nhóm 08)

Tài liệu này hướng dẫn cách dựng database demo local trên **PostgreSQL 13+ / pgAdmin 4** khớp **100% số liệu Slide 24–27 & Slide 36**, kèm kịch bản thao tác từng bước cho cả 3 thành viên (**Vĩnh, Long, Vĩ**).

---

## 1. Bộ dữ liệu & thứ tự nạp bắt buộc

Luôn demo SQL trên **database local riêng** (ví dụ `ronansat_demo`) dùng bộ nhỏ **seed 42** sinh từ [`scripts/generate-large-dataset.ts`](../../scripts/generate-large-dataset.ts) (`--users 20 --attempts-per-user 3 --seed 42 --out data/local-large`). Dữ liệu sinh cục bộ nằm trong `data/local-large/` (đã được `.gitignore`, **tuyệt đối không commit**).

> [!CAUTION]
> **Cảnh báo đỏ:** **TUYỆT ĐỐI KHÔNG nạp** [`database/functions-triggers/vi_attempts_scoring.sql`](../../database/functions-triggers/vi_attempts_scoring.sql) **vào Supabase Cloud** (nơi web app đang nối). App Next.js ghi `submitted_at` trước rồi mới lưu đáp án, nên trigger khóa bài sẽ chặn bước lưu đáp án (chi tiết ở [ISSUES-VINH.md](ISSUES-VINH.md)). File của Vĩ **chỉ nạp ở PostgreSQL local**.

### Thứ tự nạp file SQL vào `ronansat_demo` (bắt buộc đúng thứ tự)

1. [`database/schema.sql`](../../database/schema.sql) — dựng 18 bảng (17 bảng lõi OTAS + phụ lục `error_log_entries`), 5 trigger và index câu hỏi.
2. `data/local-large/dataset.sql` — nạp bộ dữ liệu nhỏ `seed 42` (sinh local).
3. [`database/functions-triggers/vinh_question_bank.sql`](../../database/functions-triggers/vinh_question_bank.sql) — index lọc `R1.Q7` và publish guard 3 chốt (idempotent).
4. [`database/functions-triggers/long_users_classrooms.sql`](../../database/functions-triggers/long_users_classrooms.sql) — trigger `trg_teacher_groups_role` và function `get_teacher_class_analytics`.
5. [`database/functions-triggers/vi_attempts_scoring.sql`](../../database/functions-triggers/vi_attempts_scoring.sql) — **nạp SAU dữ liệu** (vì trigger khóa bài chặn thêm đáp án cho lượt đã nộp); thêm procedure `submit_and_grade_attempt`, `calc_sat_scaled_score`, 2 trigger và view `v_student_leaderboard`.

### Kiểm chứng sau khi nạp (đã chạy PASS trên PostgreSQL 18)

| Kiểm tra | File | Kết quả kỳ vọng |
| :--- | :--- | :--- |
| Check Vĩnh (nhân quả thời gian, streak, trigger loại câu, publish guard 3 chốt) | [`database/demo/verification-checks.sql`](../../database/demo/verification-checks.sql) | `verification-checks: ALL ASSERTIONS PASSED` (9/9) |
| Check Long (trigger tạo lớp, username, ghi danh, giao đề, báo cáo lớp, `R3.Q13`) | [`database/demo/long-verification-checks.sql`](../../database/demo/long-verification-checks.sql) | `long-verification-checks: ALL 10 CHECKS PASSED` (10/10) |
| Check Vĩ (bọc trong `BEGIN; ... ROLLBACK;` để không để lại user mẫu) | [`database/demo/vi_test_demo.sql`](../../database/demo/vi_test_demo.sql) | Chạy qua toàn bộ `ASSERT` |
| Tổng quan schema & số liệu Slide 27 | Truy vấn `pg_trigger` + `get_teacher_class_analytics` + `v_student_leaderboard` | `tables_count = 18`, `triggers_count = 8`, `views_count = 1`, `class1_students = 9`, `class1_not_submitted = 3`, `class1_on_time_rate = 0.1111`, `student_1111_streak = 3` |

*(Khuyến nghị: tạo thêm một bản clone `CREATE DATABASE ronansat_demo_clean WITH TEMPLATE ronansat_demo;` để reset về sạch nguyên trong ~1 giây nếu cần diễn tập lại.)*

---

## 2. Kết nối pgAdmin 4 & Quy tắc vàng khi chạy Query Tool

### 2.1 Mở sẵn 3 tab Query Tool (SQL thuần cho pgAdmin)

Thư mục [`database/demo/pgadmin/`](../../database/demo/pgadmin/) chứa 3 kịch bản **100% SQL thuần** (đã bỏ toàn bộ lệnh `\echo`, `\set`, `\pset`, `\gset` của `psql` vì pgAdmin Query Tool không hỗ trợ):

1. **Tab 1 — Vĩnh (R1):** [`01_VINH_R1_question_bank.sql`](../../database/demo/pgadmin/01_VINH_R1_question_bank.sql)
2. **Tab 2 — Long (R3/R4):** [`02_LONG_R3_R4_classrooms.sql`](../../database/demo/pgadmin/02_LONG_R3_R4_classrooms.sql)
3. **Tab 3 — Vĩ (R2/R4):** [`03_VI_R2_R4_scoring_streak.sql`](../../database/demo/pgadmin/03_VI_R2_R4_scoring_streak.sql)

Kết nối pgAdmin 4 tới server PostgreSQL local (host, port, user/password cấu hình trên máy demo), mở 3 tab Query Tool trên database **`ronansat_demo`**, chọn **Open File** nạp từng script và phóng to chữ bằng **`Ctrl + =`** (2–3 lần) cho máy chiếu dễ đọc.

### 2.2 Quy tắc vàng trong pgAdmin 4

- **LUÔN bôi đen đúng khối** (ví dụ `[3a]`, `[3b]`) rồi nhấn **`F5`** (Execute). Nếu không bôi đen mà nhấn `F5`, pgAdmin chạy cả file và sẽ dừng ở câu demo lỗi đỏ đầu tiên.
- **Biết nhìn đúng tab kết quả:**
  - `SELECT`, `EXPLAIN`, `RETURNING` → tab **`Data Output`**.
  - `INSERT/UPDATE/DELETE` không `RETURNING`, `NOTICE`, và **lỗi trigger màu đỏ** → tab **`Messages`**.
- **Không gộp 2 lệnh `EXPLAIN` vào một lần bôi đen:** `Data Output` chỉ hiển thị kết quả của câu lệnh cuối cùng.
- **Mẹo `BEGIN ... ROLLBACK`:** Các khối thay đổi dữ liệu đều có sẵn `ROLLBACK;` cuối khối — nhớ chạy để giữ database sạch.

---

## 3. Kịch bản thao tác chi tiết cho TỪNG thành viên

### A. VĨNH — Demo Web App (Slide 3) + Demo SQL R1 (Slide 27 tùy chọn)

#### Phần A1 — Demo sản phẩm chạy thật ở Slide 3 (~5 phút, Supabase Cloud)

- Chạy `npm run demo` ở thư mục gốc repo → mở `http://localhost:3000`.
- Mở sẵn 1 file PDF đề SAT leak nhiều watermark trên máy để `Alt+Tab` so sánh.
- Mở 2 cửa sổ trình duyệt tách session:
  - Cửa sổ 1 (Student): `student@ronansat.com` / `StudentPassword123!`
  - Cửa sổ 2 (ẩn danh, Admin): `admin@ronansat.com` / `AdminPassword123!`
- Thứ tự thao tác:
  1. `Alt+Tab` PDF leak (chỉ watermark che nội dung, không đồng hồ/Desmos).
  2. Home Dashboard (`/`) → điểm gần nhất, cao nhất, xu hướng điểm, số câu sai chờ ôn.
  3. `/practice` → 2 chế độ **Full-length** (4 module) và **Sectional**.
  4. Phòng thi (`/test/[id]`) → R&W chia đôi passage, **Desmos** ở Math, `Mark for review`, làm thử 1 câu MCQ (API ẩn đáp án đúng) & 1 câu SPR (gõ `0.5` hoặc `1/2`).
  5. Nộp bài → `/results/[id]` → mở popup xem lại 1 câu (đáp án mình vs đáp án đúng + lời giải).
  6. `/error-log` (lọc, gắn nhãn + note, **Retry**) → `/statistics` (tách Full-length 400–1600 / Sectional 200–800, heatmap 12 tuần, kỹ năng yếu/mạnh) → lướt `/settings`.
  7. Cửa sổ ẩn danh `/admin` (Admin Studio: CRUD đề, trình soạn MCQ/SPR, phân quyền). *(Nói rõ phần lớp học chưa dựng UI nên Long demo SQL ở Slide 27.)*

#### Phần A2 — Demo SQL R1 trên pgAdmin 4 (**Tab 1**: [`01_VINH_R1_question_bank.sql`](../../database/demo/pgadmin/01_VINH_R1_question_bank.sql))

| Bước | Bôi đen khối nào → `F5` | Màn hình hiện gì (Tab nào) | Ý chính cần nói (1 câu) |
| :---: | :--- | :--- | :--- |
| 1 | **`[1b]`** rồi **`[1c]`** (`ROLLBACK`) | `Data Output`: module `MATH` số `3` mới thêm vẫn hiện với `question_count = 0`, trong khi `count_star_neu_viet_nham = 1` | *"Nhờ `LEFT JOIN` kép và `COUNT(tq.question_id)`, module rỗng 0 câu không bị lọc mất và không bị đếm nhầm thành 1."* |
| 2 | **`[2a]`** rồi **`[2b]`** *(nếu cô hỏi `exam_mode`)* | `[2a]` (`exam_mode=TRUE`): `is_correct` toàn `NULL`. `[2b]` (`FALSE`): **D = `true`**, A/B/C = `false` | *"Điều kiện `AND NOT p.exam_mode` đặt ngay trong `ON` của `LEFT JOIN` nên khi đang thi DB không nối bảng đáp án."* |
| 3 | **`[4a]`** → **`[4b]`** → **`[4c]`** (`ROLLBACK`) | `[4a]`: pos 1 = `444…444` (MCQ), pos 2 = `444…446` (SPR). `[4b]`: đảo thành pos 1 = `444…446`, pos 2 = `444…444`, **`test_id` giữ nguyên `2222…`** | *"Đổi thứ tự câu trong 1 transaction 2 bước (đẩy tạm > `MAX(position) + 1` rồi mới gán chéo), tránh lỗi `UNIQUE` & `CHECK > 0`, không tạo đề mới."* |
| 4 | **`[5b]`** → **`[5c]`** → **`[5d]`** → **`[5e]`** (`ROLLBACK`) | `[5b]`: `Seq Scan on questions`. `[5c]`: `Bitmap Heap Scan` + `Sort`. `[5d]`: `Bitmap Index Scan` | *"Sinh tạm 60.000 câu rồi `ANALYZE` trong `BEGIN…ROLLBACK`: có composite index `(skill, difficulty, question_type)` giảm ~1,7 lần (lọc) và ~2,8 lần (đếm)."* |
| 5 | **`[6a]`** *(lỗi đỏ)* hoặc **`[6c]`** *(đủ 5 NOTICE)* | `[6a]` tab `Messages`: đỏ `question_options only allowed for MCQ questions`. `[6c]` tab `Messages`: `[PASS 1]` đến `[PASS 5]` | *"Hàm `enforce_question_type_consistency()` dùng `TG_TABLE_NAME` cho 4 trigger, còn publish guard chặn đủ 3 chốt: thiếu module, thiếu câu, và thiếu đáp án."* |
| 6 | **`BƯỚC 7`** *(cả khối 9/9 ASSERT)* | `Data Output`: `verification-checks: ALL ASSERTIONS PASSED (9/9)` | *"Toàn bộ 9 kiểm tra `ASSERT` của nhóm đều qua sạch."* |

---

### B. LONG — Demo SQL Slide 27 (#1, #2, #3, #5) & Slide 36 dự phòng (**Tab 2**: [`02_LONG_R3_R4_classrooms.sql`](../../database/demo/pgadmin/02_LONG_R3_R4_classrooms.sql))

> [!TIP]
> **ID dễ nhầm:** Lớp `Local Class 1` (`6666…`) đang được giao **`Local Sample Test 2` (`00000000-0000-4000-8000-000000000487`)** — **không phải `2222…`**. Script `02_LONG_R3_R4_classrooms.sql` đã gắn đúng ID `0000…0487`.

#### Phần B1 — Luồng chính Slide 27 (~1,5 phút)

| # Slide 27 | Bôi đen khối nào → `F5` | Màn hình hiện gì (Tab nào) | Ý chính cần nói |
| :---: | :--- | :--- | :--- |
| **#1** | **`[1a]`** *(tùy chọn thêm `[1b]`)* | Tab **`Messages`** lỗi đỏ: `ERROR: user 11111111-1111-1111-1111-111111111111 does not have role teacher, cannot own a class` (`SQL state: 23514`) | *"FK chỉ kiểm tra user tồn tại, còn `CHECK` không cho subquery đọc `user_roles`, nên trigger `trg_teacher_groups_role` chặn trực tiếp tại tầng DB (BR14)."* |
| **#2** | **`BƯỚC 2`** (`R3.Q13`) | Tab **`Data Output`**: **đúng 3 dòng**: `local_user_8`, `local_user_12`, `local_user_16` (đề `Local Sample Test 2`, hạn `2026-09-02`) | *"Dùng `NOT EXISTS` lọc học sinh chưa có lượt nộp `submitted_at IS NOT NULL` — ai đang làm dở vẫn tính là chưa nộp."* |
| **#3a** | **`[3a]`** | Tab **`Data Output`**: JSON đẹp (`jsonb_pretty`), **`"on_time_rate": 0.1111`**, `"student_count": 9`, `"assigned_tests": 1` | *"Chỉ 1/9 học sinh nộp trước hạn `02/09/2026`, nên tỉ lệ đúng hạn là `0.1111`."* |
| **#3b** | **`[3b]`** | Tab **`Data Output`**: `RETURNING` 1 dòng với `due_date = 2026-12-31 23:59:59+07` | *"Giáo viên chủ lớp `7777…` gọi `R3.Q10` gia hạn deadline đến cuối năm."* |
| **#3c** | **`[3c]`** | Tab **`Data Output`**: **`"on_time_rate": 0.6667`** (6/9) | *"Vì `R4.Q7` và function báo cáo lớp đều tính trực tiếp từ dữ liệu gốc nên đổi hạn nộp là báo cáo cập nhật ngay, không lo lệch cache."* |
| **#3d** | **`[3d]`** *(chạy sau khi nói xong)* | Trả lại `due_date = 2026-09-02 07:00:51.106+00` | *(Để DB sạch lại cho câu hỏi vấn đáp.)* |
| **#5** | **`[4a]`** → **`[4b]`** → *(tùy chọn `[4c]`)* → **`[4d]`** (`ROLLBACK`) | `[4a]`: `Seq Scan on profiles`. `[4b]`: `Index Scan using uq_profiles_username_lower`. `[4c]`: index `username` thường **không được dùng** (`Seq Scan`) | *"Sinh tạm 20.000 user + `ANALYZE` trong transaction: query `LOWER(username)` chỉ dùng được expression index `LOWER(username)` — index trên `username` thường không dùng được vì lệch biểu thức."* |

*(Dự phòng thêm: `[5a]` lớp của giáo viên, `[5b]` lớp của học sinh, `[5c]` top 3 kỹ năng sai lớp 1, `[5d]` không phải chủ lớp gọi hàm → `NULL`.)*

#### Phần B2 — Thí nghiệm 2 phiên song song cho Slide 36

Mở thêm **1 tab Query Tool mới** trên `ronansat_demo`, kéo cạnh Tab 2 → bên trái là **`TAB A`**, bên phải là **`TAB B`**:
1. **Read Committed (khối `6.1`):** `TAB A - bước 1` (`9`) → `TAB B - bước 2` (ghi danh `eeee…`) → `TAB A - bước 3` (**`10`**, phantom read) → `TAB A - bước 4` (`COMMIT`, **`10`**) → chạy `[DỌN TRƯỚC KHI CHẠY 6.2]`.
2. **Repeatable Read (khối `6.2`):** `TAB A - bước 1` (`9`) → `TAB B - bước 2` → `TAB A - bước 3` (**vẫn `9`**, snapshot cố định) → `TAB A - bước 4` (`COMMIT`, **`10`**) → chạy `[DỌN SAU 6.2]`.
3. **Đăng ký trùng `Minh` và `minh` (khối `6.3`):** `TAB A - bước 1` (`BEGIN; INSERT 'Minh'`) → `TAB B - bước 2` (`INSERT 'minh'` — quay vòng chờ) → `TAB A - bước 3` (`COMMIT;` — `TAB B` lập tức báo lỗi đỏ `uq_profiles_username_lower`) → chạy `[DỌN SAU 6.3]`.

---

### C. VĨ — Demo SQL Slide 27 (#4) + Chấm điểm, Trigger & Leaderboard (**Tab 3**: [`03_VI_R2_R4_scoring_streak.sql`](../../database/demo/pgadmin/03_VI_R2_R4_scoring_streak.sql))

> [!NOTE]
> - Dùng attempt **`00000000-0000-4000-8000-000000000938`** (98 câu: 55 đúng, 37 sai, 6 bỏ trống) cho `R2.Q6` và demo trigger — **không dùng `5555…555`** vì lượt đó có 0 dòng đáp án.
> - Khối `[3a]`/`[3b]` chạy trong **`BEGIN … ROLLBACK`** vì trigger `trg_lock_submitted_attempt_answers` chặn luôn `DELETE` đáp án của lượt đã nộp (kể cả `DELETE … CASCADE` từ `test_attempts`).

| # | Bôi đen khối nào → `F5` | Màn hình hiện gì (Tab nào) | Ý chính cần nói |
| :---: | :--- | :--- | :--- |
| **Slide 27 #4** | **`[1a]`** rồi **`[1b]`** | `[1a]`: **4 ngày UTC**: `2026-12-20`, `2026-12-25`, `2026-12-26`, `2026-12-27`. `[1b]`: `longest_streak_days = 3`, **`current_streak_days = 3`** | *"Không cần bảng `user_streaks` hay trigger đồng bộ — `R4.Q1` dùng kỹ thuật `gaps-and-islands` (`day - ROW_NUMBER()`) tính thẳng từ `submitted_at`."* |
| Bonus 1 | **`BƯỚC 2`** (`v_student_leaderboard`) | Bảng xếp hạng đủ học sinh (gồm bạn 0 attempt ở cuối, đồng hạng dùng `DENSE_RANK`) | *"View `v_student_leaderboard` khớp hệt `R4.Q3`, ưu tiên `best_score → streak → completed_attempts`."* |
| Bonus 2 | **`[3a]`** → *(tùy chọn `[3b]`)* → **`[3c]`** (`ROLLBACK`) | `[3a]`: MCQ (option D) & SPR (**`'10/4'`** khớp accepted `'2.5'`, `'5/2'`) đều **`is_correct = true`**. `[3b]` (tab `Messages`): đỏ `Attempt ... was already submitted` | *"Procedure `submit_and_grade_attempt` chấm MCQ và SPR theo giá trị số học, chặn nộp lần 2. (Hạn chế đã biết: cần thêm `FOR UPDATE` để chặn race condition 2 phiên nộp cùng lúc.)"* |
| Bonus 3 | **`[4a]`** *(Trigger 1)* | Tab `Messages` đỏ: `ERROR: Cannot modify answers of a submitted attempt (0000…0938)` | *"Trigger khóa bài không cho thêm/sửa/xóa đáp án sau khi nộp (chỉ chừa ngoại lệ dòng trống cho câu bỏ qua)."* |
| Bonus 4 | **`[4b]`** & **`[4c]`** *(Trigger 2)* | `[4b]` đỏ: `Cannot tag a review reason on a correct answer`. `[4c]` đỏ: `Review reason ... does not belong to attempt owner` | *"Trigger `trg_validate_attempt_answer_reason` chặn gắn nhãn câu đúng và nhãn của học sinh khác; `[4d]` gắn nhãn hợp lệ thành công."* |
| Bonus 5 | **`BƯỚC 5`** (`R2.Q6`) | Phân tích 98 câu của attempt `0000…0938` (55 đúng, 37 sai, 6 bỏ trống) | *"Dùng `LEFT JOIN` từ `test_questions` kèm `COUNT(*) FILTER (WHERE ...)` để tách bạch đúng/sai/bỏ trống."* |
| Bonus 6 | **`BƯỚC 6`** (`vi_test_demo` bọc `ROLLBACK`) | Tab `Messages`: `vi_test_demo: ALL CHECKS PASSED!` | *"Chạy lại toàn bộ kịch bản kiểm thử full-length + sectional + 2 trigger mà không để lại rác."* |

---

## 4. Bảng xử lý sự cố nhanh trên bục thuyết trình

| Tình huống | Nguyên nhân | Cách xử lý trong 3 giây |
| :--- | :--- | :--- |
| Lỗi `could not connect` / sai mật khẩu | Chọn nhầm server PostgreSQL cũ trong pgAdmin | Đóng tab đó, chọn đúng server demo đang chạy `ronansat_demo` |
| `ERROR: current transaction is aborted, commands ignored until end of transaction block` | Vừa chạy câu cố tình lỗi đỏ khi đang mở `BEGIN` | Bôi đen/gõ **`ROLLBACK;`** rồi nhấn `F5`, chạy lại khối cần demo |
| `syntax error at or near "\"` | Mở nhầm file trong `database/queries/` hoặc `database/benchmarks/` | Chỉ dùng 3 file thuần SQL trong `database/demo/pgadmin/` |
| `R3.Q10` báo `UPDATE 0` | Nhầm `test_id = 2222…` thay vì `0000…0487` | Dùng đúng khối `[3b]` trong Tab 2 (`test_id = 00000000-0000-4000-8000-000000000487`) |
| `on_time_rate` ban đầu ra `0.6667` thay vì `0.1111` | Quên chạy `[3d]` sau lần diễn tập trước | Chạy khối `[3d]` (hoặc khôi phục từ template `ronansat_demo_clean`) |
| `EXPLAIN ANALYZE` không thấy plan đầu tiên | Bôi đen cả `[4a]` + `[4b]` cùng lúc nên `Data Output` chỉ hiện câu cuối | Bôi đen **riêng** `[4a]` → `F5`, rồi **riêng** `[4b]` → `F5`, rồi `[4d]` |
