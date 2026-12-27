# Tổng Quan Cập Nhật Sau 24/12 & Bản Đồ Ôn Tập Phần Của Vĩnh

Bộ **7 file** này lọc đúng **100% những gì Lê Đình Vĩnh cần nắm** cho buổi bảo vệ **Database Lab (IT3290E / lý thuyết IT3292E)** ngày **28/12/2026** trước cô **Vũ Tuyết Trinh**. Mọi khái niệm được giảng bằng tiếng Việt nói chuyện bình thường kèm ví dụ đời thường, nhưng giữ nguyên tên chuẩn tiếng Anh/SQL để bạn nói đúng thuật ngữ.

> **Quy tắc tối nay (đã hơn 23h):** Không đọc lan man sang phần OOP cũ (`docs/v2`, `docs/v3`, `slides/`). Cũng không cần học thuộc từng dòng phần của Long và Vĩ — chỉ nắm bức tranh chung ở những chỗ liên quan trực tiếp đến bài của mình.

---

## 1. Từ sau commit `ee2aeae` (24/12/2026) tới giờ, repo có thêm những gì?

### A. Long đã thêm (tối 24/12 – chiều 25/12, 18 commits từ `f5f3280` đến `6f7d18f`)
- **Chốt luật chơi & thang chấm của cô:** [00-TEACHER-REQUIREMENTS.md](../00-TEACHER-REQUIREMENTS.md) — Presentation **35%**, Teamwork **15%**, Database design **15%**, Manipulation (query + function) **10% + 10%**, Evaluation (đúng đắn + hiệu năng) **5% + 5%**, Description **5%**, App/UI là **điểm thưởng tối đa 0.5/mục**. Phải có **1 bản in đen trắng** slide hoặc báo cáo mang đi.
- **Chốt phân công Nhóm 08 chính thức:** [database/README.md](../../../database/README.md) — thay thế bản spec v2.0 và `GUI-NHOM.md`. Tổng cộng **42 query** (R1: 14, R2: 7, R3: 13, R4: 8), ánh xạ sang **BR01–BR17**, chia rõ người nói từng slide.
- **Bộ hình Chen ERD chính thức:** 4 hình vẽ dùng trong slide và báo cáo nằm ở `docs/database-design/er/` (`1-overview.png` → `4-attempts-labels.png`, có cả `ERD-OTAS.pdf/.pptx`) và cập nhật [02-CONCEPTUAL-ER.md](../02-CONCEPTUAL-ER.md). Gồm **15 thực thể, 16 quan hệ, 2 cây kế thừa**. Lưu ý: hình đã sửa "1 đáp án gắn tối đa 1 nhãn lỗi" và chốt nguyên tắc *"chỗ nào hình với chữ cũ khác nhau thì theo hình"*.
- **Slide (36 trang, cập nhật 28/12) & Báo cáo (13 trang):** thư mục [docs/final-report/](../../final-report/README.md) — có `OTAS-Final-Report.pdf/.pptx` và `OTAS-Report.pdf/.docx`. Cuối báo cáo có **Phụ lục A (Ablation Study)** cực hay: thử gỡ từng trigger/constraint/FK ra xem chuyện gì hỏng và đo thời gian chèn 250 đề (24.500 đáp án).
- **Danh sách việc cần Vĩnh rà soát:** [ISSUES-VINH.md](../ISSUES-VINH.md) — các mục kiểm tra trên code (kèm cảnh báo **mục 0: KHÔNG nạp `vi_attempts_scoring.sql` vào Supabase**) + lời dặn **không sửa `scripts/generate-large-dataset.ts` và seed 42 trước 28/12** để không lệch số liệu trên slide.
- **Phần SQL/benchmark/thí nghiệm riêng của Long:** thêm R3.Q8–Q13 (sửa R3.Q4 chỉ ghi danh role `student`, R3.Q5 chỉ chủ lớp giao đề), `long_users_classrooms.sql` (trigger `trg_teacher_groups_role` + function `get_teacher_class_analytics`), đo index [BENCHMARKS-LONG.md](../BENCHMARKS-LONG.md), file kiểm tra `long-verification-checks.sql`, và thí nghiệm 2 phiên đồng thời [long-isolation-levels.md](../../../database/demo/long-isolation-levels.md).
- **Sửa lại câu chữ cho khớp code thật:** BR13 ghi rõ nộp muộn vẫn nhận và vẫn chấm (R4.Q7 chỉ không tính là đúng hạn); BR14 ghi rõ trigger chỉ chặn *ai tạo lớp*, còn giao bài và đổi hạn kiểm tra trong `WHERE` của R3.Q5 và R3.Q10.
- **Cập nhật `scripts/build-demo-database.ts`:** nạp luôn trigger + function lớp học của Long và chạy cả 2 file kiểm tra.

### B. Vĩ đã thêm (tối 26/12, 3 commits: `c42db4f`, `26d7caf`, `ae49be7`)
- Sửa `R2.Q4` trong `database/queries/R2-attempts-scoring.sql` để chấm đúng cả chế độ thi 1 module (`sectional`).
- Thêm `database/functions-triggers/vi_attempts_scoring.sql`: 2 index chấm điểm/leaderboard, view `v_student_leaderboard`, function `calc_sat_scaled_score`, procedure `submit_and_grade_attempt`, và 2 trigger (khóa sửa/xóa đáp án sau khi nộp; chặn gắn nhãn cho câu đúng).
- Thêm file test `database/demo/vi_test_demo.sql`.

### C. Phần Vĩnh đã cập nhật ngày 26/12 & 28/12 (đã đồng bộ lên bộ 36 slide và Git)
- Đã xử lý mục 1, 2, 3, 4, 6, 7, 8 trong [ISSUES-VINH.md](../ISSUES-VINH.md):
  - Nâng cấp `ensure_test_publishable()` để chặn luôn đề có câu **thiếu đáp án** (MCQ thiếu `question_correct_options`, SPR thiếu `question_spr_accepted_answers`) ở `schema.sql`, `vinh_question_bank.sql`, hai migration cũ và thêm migration mới `20261226000000_publish_guard_answer_key.sql`. Thêm luôn bài kiểm tra **#9** trong `verification-checks.sql`.
  - Sửa [03-ER-TO-RELATIONAL-FD.md](../03-ER-TO-RELATIONAL-FD.md) cho khớp slide: **14 bảng đạt 3NF, 3 bảng giữ dư thừa có chủ đích (`questions`, `test_attempts`, `attempt_answers`), bỏ nhắc BCNF**.
  - Thêm migration `20261226000001_long_users_classrooms.sql` để Supabase cũng có trigger/function lớp học của Long.
  - Sửa `@types/node` lên `^22` trong `package.json` / `package-lock.json` để `npm ci` sạch; cập nhật `README.md`, `database/README.md`, thêm ghi chú lịch sử đầu `APP-QUERY-AUDIT.md`.
- **Nâng cấp ngày 28/12 (khớp `origin/main` `cf6a6eb`):** đưa Demo sản phẩm từ đề PDF leak nhiều watermark lên **Slide 3**, thêm **Slide 16** (5 kỹ thuật SQL đặc sắc R1), cập nhật **Slide 17/25/27/29** (3 chốt publish guard, 10/10 chặn, 9/9 checks), thêm **Slide 28** (đối chiếu trọn 8 chương đề cương IT3292E), viết lại kịch bản 30 phút (`05-script-thuyet-trinh-va-demo.md`), và bổ sung hướng dẫn 100% code SQL/trigger (`06-giai-thich-100-phan-tram-code-sql-va-trigger.md`).

> [!WARNING]
> **Lưu ý quan trọng khi demo ngày 28/12:**
> 1. **Tuyệt đối KHÔNG nạp `vi_attempts_scoring.sql` vào Supabase** — app lưu `submitted_at` trước khi lưu đáp án nên trigger khóa bài sẽ chặn làm mất đáp án (xem `ISSUES-VINH.md` mục 0).
> 2. **Báo cáo PDF/Word (`OTAS-Report.pdf`)** do Long xuất ngày 27/12 có thể chưa cập nhật chốt thứ 3 của publish guard — khi trình bày trên Slide 17 & 25 (đã cập nhật 28/12) bạn nói tự nhiên là đã bổ sung sau bản báo cáo và chứng minh bằng check #9.
> 3. **Giữ nguyên `scripts/generate-large-dataset.ts` và seed `42`** trước khi bảo vệ xong để số liệu trên slide khớp 100%.

---

## 2. Phân công của Vĩnh & Bản đồ Slide → File ôn tập

**Bạn phụ trách:** Ngân hàng câu hỏi & Đề thi (**R1.Q1–Q14**), **7 bảng** (`tests`, `test_sections`, `questions`, `test_questions`, `question_options`, `question_correct_options`, `question_spr_accepted_answers`), **BR03–BR08**, **2 hàm / 5 trigger**, **3 index phụ + benchmark R1.Q7**, **script sinh dữ liệu & dựng DB demo**, **ứng dụng Next.js nối Supabase**, và **chạy demo app**. *(Nắm thêm bảng phụ lục `error_log_entries` và 3 cột `mode`, `sectional_section_name`, `sectional_module_number` của `test_attempts` vì đây là phần phục vụ app demo bạn dựng.)*

| Slide (bản 36 slide) | Nội dung Vĩnh nói | Đọc file nào? |
| :--- | :--- | :--- |
| **Slide 1–2** | Mở đầu, bài toán đề PDF leak watermark, 4 mục tiêu CSDL | **File 05** |
| **Slide 3** | **Demo sản phẩm trực tiếp** (PDF leak trên Desktop → toàn bộ 6 khu vực RonanSAT) | **File 05** & **File 03** |
| **Slide 4–7** | Đối tượng nghiệp vụ, workflow, BR03–BR08, sửa sau review 1 | **File 01** & **File 05** |
| **Slide 9** | ERD chi tiết 2: Đề thi & Ngân hàng câu hỏi (`3-tests-questions.png`) | **File 01** |
| **Slide 15–17** | Tổng quan 42 query, **5 kỹ thuật SQL đặc sắc R1**, 5 trigger bảo vệ ngân hàng câu hỏi | **File 02** & **File 06** |
| **Slide 24–25** | 2 bộ dữ liệu kiểm thử (seed 42), đúng đắn (10/10 chặn, 9/9 checks) | **File 03** & **File 06** |
| **Slide 26** *(2 dòng cuối)* | Benchmark index lọc câu hỏi R1.Q7 (60.196 câu) | **File 03** & **File 06** |
| **Slide 28–29** | Đối chiếu trọn đề cương IT3292E, phân công nhóm & cảm ơn | **File 05** |
| **Phản biện / Q&A** | Cô hỏi xoáy, đổi yêu cầu, bắt "xóa đi viết lại" | **File 04** & **File 06** |

**Thứ tự đọc nhanh:**
1. [01-er-anh-xa-bang-va-chuan-hoa.md](./01-er-anh-xa-bang-va-chuan-hoa.md) — Khóa, `ON DELETE`, ERD → 7 bảng, `position`, FD & 1NF/2NF/3NF.
2. [02-sql-rang-buoc-trigger-va-transaction.md](./02-sql-rang-buoc-trigger-va-transaction.md) — Tổng quan R1.Q1–Q14, thang chọn Constraint vs Trigger, 5 trigger của Vĩnh, ACID & Isolation.
3. [03-index-toi-uu-truy-van-du-lieu-va-app.md](./03-index-toi-uu-truy-van-du-lieu-va-app.md) — Heap/B+-tree/Hash, Optimizer, benchmark R1.Q7, 2 bộ dữ liệu, luồng App → Supabase.
4. [04-doi-dap-xoa-di-viet-lai-qa.md](./04-doi-dap-xoa-di-viet-lai-qa.md) — 8 bài đổi yêu cầu + 10 câu cô dễ bắn thẳng vào Vĩnh.
5. [05-script-thuyet-trinh-va-demo.md](./05-script-thuyet-trinh-va-demo.md) — Kịch bản end-to-end 30 phút (demo đưa lên đầu, lời thoại tự nhiên từng slide).
6. [06-giai-thich-100-phan-tram-code-sql-va-trigger.md](./06-giai-thich-100-phan-tram-code-sql-va-trigger.md) — **Mổ xẻ 100% từng dòng code SQL R1, 5 trigger, benchmark, 9 `ASSERT` & tóm tắt code của Long/Vĩ.**

---

## 3. Tất cả đường dẫn trong repo liên quan tới phần việc của Vĩnh

### Nhóm 1 — Đọc kỹ tối nay (Cốt lõi Database Lab của Vĩnh)
- [database/README.md](../../../database/README.md) — Bảng phân công nhóm 08, danh sách 42 query, mapping BR cũ ↔ BR01–BR17.
- [docs/database-design/00-TEACHER-NOTES.md](../00-TEACHER-NOTES.md) — Nguyên văn góp ý của cô sau review 1 (`position`, streak, BR12, ER).
- [docs/database-design/00-TEACHER-REQUIREMENTS.md](../00-TEACHER-REQUIREMENTS.md) — Yêu cầu trình bày, cách chấm và vấn đáp của cô.
- [docs/database-design/01-BUSINESS-AND-BR.md](../01-BUSINESS-AND-BR.md) — Tập trung Phần A (nghiệp vụ) + BR03–BR08 + Kịch bản 1 (đổi `position`).
- [docs/database-design/02-CONCEPTUAL-ER.md](../02-CONCEPTUAL-ER.md) + [3-tests-questions.png](../er/3-tests-questions.png) + [1-overview.png](../er/1-overview.png) — Hình ERD chính thức bạn sẽ chiếu ở Slide 9.
- [docs/database-design/03-ER-TO-RELATIONAL-FD.md](../03-ER-TO-RELATIONAL-FD.md) — Tập trung mục 1, 2 (Composite FK), 3.6, 3.8–3.13 và kết luận mục 5 (14 đạt 3NF, 3 ngoại lệ).
- [database/schema.sql](../../../database/schema.sql) — Nguồn sự thật DDL: dòng 1–45 (quy ước `ON DELETE`), bảng 6 & 8–13 (phần của Vĩnh), bảng 18 phụ lục (`error_log_entries`), dòng 468–587 (2 hàm trigger + 3 index câu hỏi).
- [database/queries/R1-exam-question-bank.sql](../../../database/queries/R1-exam-question-bank.sql) — Toàn bộ 14 query R1.Q1–Q14 của bạn.
- [database/functions-triggers/vinh_question_bank.sql](../../../database/functions-triggers/vinh_question_bank.sql) — File riêng chứa 3 index câu hỏi và trigger publish guard `ensure_test_publishable()`.
- [database/benchmarks/r1-question-filter-index.sql](../../../database/benchmarks/r1-question-filter-index.sql) — Script bơm 60.000 câu trong transaction, chạy `EXPLAIN ANALYZE`, rồi `ROLLBACK`.
- [docs/database-design/BENCHMARKS.md](../BENCHMARKS.md) — Kết quả đo R1.Q7 của Vĩnh (18.8 ms → 11.2 ms; đếm chọn lọc 16.2 ms → 5.7 ms).
- [database/demo/verification-checks.sql](../../../database/demo/verification-checks.sql) — 9 khối `ASSERT` kiểm tra dữ liệu mẫu, trigger loại câu, publish guard (kể cả câu thiếu đáp án), index và R1.Q7.

### Nhóm 2 — Đọc lướt để khớp số liệu & đối đáp (Báo cáo, Slide, Quyết định nhóm)
- [docs/final-report/OTAS-Final-Report.pdf](../../final-report/OTAS-Final-Report.pdf) — Bộ **36 slide** (phần của Vĩnh: 1–7, 9, 15–17, 24–25, 26 hai dòng cuối, 28–29).
- [docs/final-report/OTAS-Report.pdf](../../final-report/OTAS-Report.pdf) — Báo cáo 12 trang, đặc biệt xem Phụ lục A (*Ablation study*: Table 13, Table 14) và phần *Short answers*.
- [docs/database-design/ISSUES-VINH.md](../ISSUES-VINH.md) — Checklist 8 việc của Vĩnh (đã xử lý 7/8 ngày 26/12) + lưu ý giữ nguyên seed 42.
- [docs/database-design/TEAM-DECISIONS.md](../TEAM-DECISIONS.md) — Chốt quy ước đánh số R1–R4, giữ cột `mode` cho sectional, cột `visibility`.
- [docs/database-design/BENCHMARKS-LONG.md](../BENCHMARKS-LONG.md) — Đọc lướt để biết bức tranh chung phần đo index của Long (Slide 26–27).
- [database/demo/long-isolation-levels.md](../../../database/demo/long-isolation-levels.md) — Thí nghiệm 2 phiên đồng thời (Slide 28) để nhớ nếu cô hỏi chéo.

### Nhóm 3 — Dữ liệu, Migration & App Next.js nối Supabase (biết file nào làm gì)
- **Script sinh dữ liệu & dựng DB:**
  - [scripts/generate-large-dataset.ts](../../../scripts/generate-large-dataset.ts) — Sinh bộ nhỏ và bộ lớn với PRNG `mulberry32` (seed cố định 42). **Không sửa trước 28/12.**
  - [scripts/build-demo-database.ts](../../../scripts/build-demo-database.ts) — Tự động dựng DB demo đúng 4 bước: schema → data nhỏ → trigger/function Vĩnh & Long → kiểm tra.
  - [scripts/demo.ts](../../../scripts/demo.ts) — Lệnh `npm run demo`: seed Supabase rồi mở Next.js ở `http://localhost:3000`.
  - [scripts/verify-endpoints.ts](../../../scripts/verify-endpoints.ts) — Kiểm tra 27 endpoint/trang hoạt động trên Supabase.
- **Migration Supabase (`supabase/migrations/`):**
  - [20261222000000_otas_schema.sql](../../../supabase/migrations/20261222000000_otas_schema.sql) — Bản đầy đủ cho DB mới (khớp `database/schema.sql`).
  - [20261222000001_visibility_and_question_type_trigger.sql](../../../supabase/migrations/20261222000001_visibility_and_question_type_trigger.sql) — Nâng cấp DB cũ: thêm `tests.visibility` + trigger loại câu.
  - [20261222000002_vinh_question_bank.sql](../../../supabase/migrations/20261222000002_vinh_question_bank.sql) — Nâng cấp DB cũ: 3 index lọc câu hỏi + publish guard.
  - [20261226000000_publish_guard_answer_key.sql](../../../supabase/migrations/20261226000000_publish_guard_answer_key.sql) — Nâng cấp DB cũ: thêm check câu thiếu đáp án vào publish guard.
  - [20261226000001_long_users_classrooms.sql](../../../supabase/migrations/20261226000001_long_users_classrooms.sql) — Đưa trigger + function lớp học của Long lên Supabase.
- **Kết nối Supabase & Repository (cầu nối App ↔ PostgreSQL):**
  - [lib/supabase/env.ts](../../../lib/supabase/env.ts) & [lib/supabase/admin.ts](../../../lib/supabase/admin.ts) — Đọc biến môi trường và tạo client service-role (chỉ chạy ở server).
  - [lib/infrastructure/persistence/supabase/SupabaseRepository.ts](../../../lib/infrastructure/persistence/supabase/SupabaseRepository.ts) & [mappers.ts](../../../lib/infrastructure/persistence/supabase/mappers.ts) — Lớp cha CRUD và hàm đổi kiểu dữ liệu giữa DB ↔ Domain.
  - [SupabaseTestRepository.ts](../../../lib/infrastructure/persistence/supabase/SupabaseTestRepository.ts), [SupabaseQuestionRepository.ts](../../../lib/infrastructure/persistence/supabase/SupabaseQuestionRepository.ts), [SupabaseAttemptRepository.ts](../../../lib/infrastructure/persistence/supabase/SupabaseAttemptRepository.ts), [SupabaseErrorLogRepository.ts](../../../lib/infrastructure/persistence/supabase/SupabaseErrorLogRepository.ts), [SupabaseUserRepository.ts](../../../lib/infrastructure/persistence/supabase/SupabaseUserRepository.ts) — Ánh xạ từng đối tượng sang 17 bảng OTAS + bảng phụ lục `error_log_entries`.
  - [lib/infrastructure/seed/DemoSeeder.ts](../../../lib/infrastructure/seed/DemoSeeder.ts) & [ProdSampleImporter.ts](../../../lib/infrastructure/seed/ProdSampleImporter.ts) — Nạp dữ liệu demo (2 đề / 196 câu, 8 lượt làm mẫu) vào Supabase.
- **Bản query TypeScript thuần (bổ trợ môn học):**
  - [lib/database/manualQueries.ts](../../../lib/database/manualQueries.ts) & [tests/unit/database/manual-queries.test.ts](../../../tests/unit/database/manual-queries.test.ts) — Tự viết hàm xử lý dữ liệu mảng thuần để kiểm chứng logic R1–R4.
- **Các trang giao diện bạn sẽ bấm lúc Demo (Slide 29):**
  - [app/practice/page.tsx](../../../app/practice/page.tsx) — Thư viện đề thi (lọc đề `published`).
  - [app/test/[id]/page.tsx](../../../app/test/[id]/page.tsx) — Phòng thi bấm giờ (MCQ & SPR).
  - [app/results/[id]/page.tsx](../../../app/results/[id]/page.tsx) — Chi tiết kết quả & xem lại lời giải.
  - [app/error-log/page.tsx](../../../app/error-log/page.tsx) — Sổ câu sai & gắn nhãn lý do sai.
  - [app/statistics/page.tsx](../../../app/statistics/page.tsx) — Thống kê điểm, kỹ năng yếu, heatmap.
  - [app/admin/page.tsx](../../../app/admin/page.tsx) — Trang Admin quản lý đề, câu hỏi MCQ/SPR và phân quyền.

---

## 4. Từ điển vỡ lòng 1 phút (để đọc các file sau mượt ngay)

| Từ chuyên ngành | Nói kiểu đời thường | Ví dụ trong RonanSAT |
| :--- | :--- | :--- |
| **Relation / Table** | Cái bảng Excel có hàng và cột rõ ràng | Bảng `questions` |
| **Tuple / Row** | 1 dòng dữ liệu cụ thể trong bảng | 1 câu hỏi Toán cụ thể |
| **Attribute / Column** | 1 cột thông tin của bảng | `difficulty`, `domain`, `skill` |
| **Domain** (miền giá trị) | Những giá trị *được phép* điền vào cột đó | `difficulty` chỉ nhận `easy`/`medium`/`hard` |
| **Cardinality / Degree** | Số dòng / Số cột hiện có của bảng | Bộ lớn: `attempt_answers` có ~1,45 triệu dòng (cardinality), 9 cột (degree) |
| **PK** (`PRIMARY KEY`) | Số CCCD của từng dòng — không trùng, không được bỏ trống | `tests.id`, hoặc cặp `(test_section_id, question_id)` |
| **FK** (`FOREIGN KEY`) | Mũi tên "chỉ tay" sang PK/UQ bảng khác để chắc chắn nó có thật | `test_sections.test_id → tests.id` |
| **UQ** (`UNIQUE`) | Luật cấm trùng giá trị (cho phép trống nếu không `NOT NULL`) | `UNIQUE (test_section_id, position)` |
| **CHECK** | Luật tự kiểm tra giá trị *ngay trên dòng đang ghi* (không nhìn bảng khác) | `CHECK (position > 0)` |
| **DDL / DML / DCL** | **DDL** = xây khung (`CREATE/ALTER/DROP`); **DML** = thao tác dữ liệu (`SELECT/INSERT/UPDATE/DELETE`); **DCL** = phân quyền (`GRANT/REVOKE`) | `schema.sql` là DDL; `R1-exam-question-bank.sql` là DML |
| **Trigger** | "Bảo vệ tự động" đứng canh bảng: cứ ai `INSERT/UPDATE/DELETE` là chạy hàm kiểm tra ngay | `trg_tests_publish_guard` |
| **Index** | Mục lục sách giúp khỏi phải lật từng trang tìm từ khóa | `idx_questions_skill_difficulty_type` |
| **Transaction** | "Gói công việc trọn gói" — hoặc xong hết 100%, hoặc hủy sạch quay về như cũ | `R1.Q5` đổi vị trí 2 câu; `R1.Q10` tạo câu MCQ kèm 4 lựa chọn |
