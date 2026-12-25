# RonanSAT — PostgreSQL schema & query pack

Thư mục này **chỉ chứa SQL thuần** (PostgreSQL 13+): schema, query, function/trigger và script đo index.

| File | Nội dung |
|---|---|
| `schema.sql` | DDL 17 bảng, 3NF. **Không chứa dữ liệu thật.** |
| `queries/R1-exam-question-bank.sql` | 14 query — ngân hàng đề/câu hỏi |
| `queries/R2-attempts-scoring.sql` | 7 query — làm bài & chấm điểm |
| `queries/R3-users-classrooms.sql` | 13 query — người dùng, role, lớp học |
| `queries/R4-personalization-analytics.sql` | 8 query — streak/leaderboard/analytics (dẫn xuất) |
| `functions-triggers/long_users_classrooms.sql` | Trigger `trg_teacher_groups_role` (chỉ teacher được làm chủ lớp) và function `get_teacher_class_analytics` (báo cáo lớp) |
| `benchmarks/r3-classroom-index.sql` | Đo R3.Q1, Q6, Q12 và R4.Q8 khi có và không có index; so sánh hai cách viết R3.Q13. Kết quả: [BENCHMARKS-LONG.md](../docs/database-design/BENCHMARKS-LONG.md) |
| `demo/long-verification-checks.sql` | 10 kiểm tra cho phần lớp học: trigger, username, ghi danh, giao đề, đổi hạn nộp, báo cáo lớp, R3.Q13 |
| `demo/long-isolation-levels.md` | Thí nghiệm hai phiên cùng chạy: Read Committed, Repeatable Read, đăng ký trùng username |

Tổng: **42 query** (R1: 14, R2: 7, R3: 13, R4: 8).

## Phân công nhóm 08

Cập nhật 25/12/2026 theo những gì đang có trong repo. Bảng này **thay cho** phân công trong bản spec v2.0 và file `GUI-NHOM.md` ngày 24/12. Yêu cầu và cách chấm của cô: [00-TEACHER-REQUIREMENTS.md](../docs/database-design/00-TEACHER-REQUIREMENTS.md).

"Phụ trách" nghĩa là giải thích được phần đó trước cô, sửa được khi cô đổi yêu cầu, và làm nốt việc còn lại của phần đó.

| | Vĩnh | Long | Vĩ |
| --- | --- | --- | --- |
| **Phần** | Ngân hàng câu hỏi, đề thi, dữ liệu, ứng dụng | Người dùng, lớp học, báo cáo lớp | Làm bài, chấm điểm, nhãn lỗi, streak, xếp hạng |
| **Query** | R1.Q1–Q14 | R3.Q1–Q13, R4.Q7, R4.Q8 | R2.Q1–Q7, R4.Q1–Q6 |
| **Bảng** | `tests`, `test_sections`, `questions`, `test_questions`, `question_options`, `question_correct_options`, `question_spr_accepted_answers` | `profiles`, `roles`, `user_roles`, `teacher_groups`, `group_memberships`, `test_group_assignments` | `test_attempts`, `attempt_answers`, `user_review_reasons`, `attempt_answer_reasons` |
| **BR** | BR03–BR08 | BR01, BR02, BR13, BR14, BR17 (báo cáo lớp) | BR09–BR12, BR15, BR16, BR17 (xếp hạng, báo cáo cá nhân) |
| **Function, trigger** | `enforce_question_type_consistency` (4 trigger), `ensure_test_publishable` (1 trigger) | `trg_check_teacher_role` (1 trigger), `get_teacher_class_analytics` | Chưa có |
| **Đo index** | R1.Q7 | R3.Q1, Q6, Q12, R4.Q8 | Chưa có |
| **Việc khác** | Script sinh dữ liệu và dựng DB demo, app Next.js và Supabase, chạy demo app | ERD, slide, báo cáo Word, thí nghiệm isolation level | |

Bản đầu của schema và R1–R4 do Vĩnh commit. Long thêm R3.Q8–Q13, trigger và function lớp học, script đo index và file kiểm tra của phần mình.

### Việc còn lại

Hạn nhóm đã đề ra: **22:00 thứ Bảy 26/12**.

**Vĩ** (làm mục 1 trước; nếu không kịp hết thì cần ít nhất một function, trigger hoặc view, và một phép đo index):

1. Sửa R2.Q4: lượt chỉ thi một module đang bị chia cho số câu của cả đề. Cách sửa đã chốt trong [TEAM-DECISIONS.md](../docs/database-design/TEAM-DECISIONS.md): đọc cột `mode` để chỉ tính phần đã thi.
2. Gói R2.Q4 thành function nộp bài.
3. Trigger không cho sửa đáp án sau khi nộp. Tạo trigger sau khi nạp dữ liệu, và vẫn cho R4.Q5 thêm dòng trống cho câu bỏ qua.
4. Query đổi đáp án khi đang thi: R2.Q2 và R2.Q3 chỉ thêm mới, nên trả lời lại cùng một câu thì lỗi trùng.
5. View bảng xếp hạng từ R4.Q3.
6. Ba query: xem lại bài kèm lời giải, tạo nhãn lỗi, lọc câu sai theo nhãn.
7. Đo index cho streak hoặc bảng xếp hạng.

**Vĩnh:**

1. Thêm R1.Q7–Q14, `vinh_question_bank.sql` và `r1-question-filter-index.sql` vào các bảng trong file này.
2. Mục "Thi hành ở tầng ứng dụng" bên dưới còn hai dòng cũ: loại câu hỏi đã có trigger chặn, và số BR của error log, từ vựng không còn đúng.
3. `README.md` ở thư mục gốc chưa nhắc migration `20261222000002_vinh_question_bank.sql`.

**Long:** đã xong các việc được giao. R3.Q4 và R3.Q5 giờ tự kiểm tra role `student` và chủ lớp.

**Cả nhóm:**

- Chốt ai nói slide nào (bảng dưới).
- Chạy thử demo từ đầu đến cuối và in một bản đen trắng.
- `supabase/migrations` chưa có trigger và function lớp học. Demo phần lớp học bằng `psql` trên DB local thì không cần. Muốn demo trên Supabase thì phải thêm.

### Ai nói slide nào (đề xuất, chờ cả nhóm chốt)

Slide và báo cáo: [docs/final-report](../docs/final-report/README.md).

| Người nói | Slide |
| --- | --- |
| Vĩnh | 2–6 bài toán, 9 ERD đề thi, 15–16 ngân hàng câu hỏi, 24 dữ liệu, 27 (hai dòng cuối), 29 demo app |
| Vĩ | 10 ERD lượt thi, 11–14 từ ERD sang bảng, 17 chấm điểm, 22 streak |
| Long | 7–8 ERD, 18–21 lớp học và báo cáo lớp, 26–28 index và isolation level |
| Cả nhóm | 1 mở đầu, 23 đổi yêu cầu, 25 kiểm tra đúng sai, 30 tổng kết |

### Khác gì so với bản phân công cũ

| Bản cũ | Thực tế |
| --- | --- |
| R1 là người dùng, R2 là ngân hàng câu hỏi, R3 là thi và chấm điểm | Theo repo: R1 ngân hàng câu hỏi, R2 thi và chấm điểm, R3 người dùng, R4 cá nhân hóa và thống kê |
| 21 BR (BR01–BR21) | 17 BR (BR01–BR17), đã đánh số lại |
| Trigger tự chấm điểm và trigger cập nhật streak | Không có. Chấm điểm bằng R2.Q4, streak tính bằng R4.Q1 |
| Bảng `user_streaks`, view `v_student_leaderboard` | Đã bỏ bảng. Chưa có view, xếp hạng bằng R4.Q3 và R4.Q4 |
| Vĩnh viết toàn bộ trigger và function | Mỗi người có file riêng trong `functions-triggers/` |
| Long nói phần chuẩn hóa, Vĩ nói phần ánh xạ ER | Vĩ nói cả ánh xạ ER và chuẩn hóa. Long nói phần lớp học, báo cáo lớp và đo index |

File `docs/v3/TEAM-SPLIT-5-MEMBERS.md` là phân công của môn OOP, không áp dụng cho Database Lab.

## Quyết định thiết kế cốt lõi

- **17 bảng vật lý:** `profiles, roles, user_roles, teacher_groups,
  group_memberships, test_group_assignments, tests, test_sections, questions,
  test_questions, question_options, question_correct_options,
  question_spr_accepted_answers, test_attempts, attempt_answers,
  user_review_reasons, attempt_answer_reasons`.
- **Không có bảng `user_streaks`** và không có trigger streak. Streak là
  truy vấn dẫn xuất tính từ `test_attempts.submitted_at` (gaps-and-islands,
  xem R4.Q1–Q4).
- **`questions` không có `section_id`/`position`** — thứ tự câu thuộc về lần
  xuất hiện trong module (`test_questions`). Đổi position chỉ UPDATE
  `test_questions`, **không tạo test mới** (xem R1.Q5).
- `profiles` username unique không phân biệt hoa thường bằng unique index
  biểu thức `((LOWER(username)))`.
- `uuid` + `gen_random_uuid()`, timestamp `timestamptz`, CHECK theo BR
  (position > 0, difficulty enum, points ≥ 0, time limit > 0,
  section score 200–800, total 400–1600, module_number > 0…).
- ON DELETE: `CASCADE` cho dữ liệu con thuộc sở hữu (kể cả
  `attempt_answers → test_attempts` qua composite FK `(attempt_id, test_id)`);
  `RESTRICT` cho lịch sử (`attempt_answers → questions/test_sections/
  test_questions/question_options`, `test_attempts → tests`); `SET NULL` cho
  `tests.owner_user_id`. Lý do ghi trong comment từng chỗ của `schema.sql`.
- **Composite FK thi hành BR10/BR11 tại schema:** `attempt_answers` có cột
  `test_id`, `test_section_id` (NOT NULL) với FK ghép
  `(attempt_id,test_id)→test_attempts`, `(test_section_id,test_id)→test_sections`,
  `(test_section_id,question_id)→test_questions`, giữ nguyên
  `(question_id,selected_option_id)→question_options`. Muốn có các đích FK
  này, `test_attempts` và `test_sections` có thêm `UQ(id, test_id)` (superkey
  có chủ đích). Câu ngoài đề của attempt hoặc `test_section_id` sai đều bị
  INSERT chặn ở tầng schema — xem R2.Q2/Q3 về cách suy ra hai cột này.

## Ánh xạ R → BR → query

| R | Query | BR | Mục đích |
|---|---|---|---|
| R1 | Q1 | BR-EXAM-01 | Danh sách test đã publish kèm sections + số câu/module |
| R1 | Q2 | BR-EXAM-02 | Một module: questions sắp theo position, phân biệt MCQ/SPR |
| R1 | Q3 | BR-EXAM-03 | Choices + đáp án đúng của MCQ; `exam_mode` thì không lộ đáp án (CASE 2 nhánh) |
| R1 | Q4 | BR-EXAM-04 | Accepted answers của câu SPR |
| R1 | Q5 | BR-EXAM-05 | Đổi position 2 câu trong module chỉ bằng UPDATE `test_questions` — không thành test mới |
| R1 | Q6 | BR-EXAM-06 | Thêm question vào module tại position cho trước |
| R2 | Q1 | BR-SCORE-01 | Tạo attempt mới |
| R2 | Q2 | BR-SCORE-02 | Ghi đáp án MCQ |
| R2 | Q3 | BR-SCORE-03 | Ghi đáp án SPR |
| R2 | Q4 | BR-SCORE-04 | Chấm & tổng hợp: scaled = clamp(200 + 600·correct/total) làm tròn 10 |
| R2 | Q5 | BR-SCORE-05 | Lịch sử kết quả của một học sinh |
| R2 | Q6 | BR-SCORE-06 | Phân tích attempt theo domain/skill/difficulty (correct/wrong/omitted) |
| R2 | Q7 | BR-SCORE-07 | Xoá attempt đang làm dở (chưa nộp) |
| R3 | Q1 | BR-USER-01 | Đăng ký profile (chặn trùng username không phân biệt hoa thường) |
| R3 | Q2 | BR-USER-02 | Gán role |
| R3 | Q3 | BR-USER-03 | Giáo viên tạo classroom |
| R3 | Q4 | BR-USER-04 | Ghi danh học sinh (chống trùng bằng PK; không có role student thì thêm 0 dòng) |
| R3 | Q5 | BR-USER-05 | Giao test cho lớp với due_date (chống trùng cặp; không phải chủ lớp thì thêm 0 dòng) |
| R3 | Q6 | BR-USER-06 | Danh sách lớp của giáo viên kèm sĩ số |
| R3 | Q7 | BR-USER-07 | Kiểm tra học sinh có thuộc lớp không |
| R3 | Q8 | BR-USER-08 | Thu hồi role (lớp đang có của người đó vẫn còn) |
| R3 | Q9 | BR-USER-09 | Giáo viên đổi tên lớp của mình |
| R3 | Q10 | BR-USER-10 | Giáo viên đổi hạn nộp của đề đã giao cho lớp |
| R3 | Q11 | BR-USER-11 | Danh sách học sinh của một lớp |
| R3 | Q12 | BR-USER-12 | Các lớp của một học sinh, kèm tên giáo viên |
| R3 | Q13 | BR-USER-13 | Học sinh chưa nộp đề được giao (`NOT EXISTS`) |
| R4 | Q1 | BR-PERS-01 | Streak hiện tại + longest của một user (gaps-and-islands từ `submitted_at`) |
| R4 | Q2 | BR-PERS-02 | Streak mọi học sinh |
| R4 | Q3 | BR-PERS-03 | Leaderboard hệ thống: best score ↓, streak ↓, attempts ↓, `DENSE_RANK`, gồm học sinh 0 attempt |
| R4 | Q4 | BR-PERS-04 | Leaderboard trong một lớp |
| R4 | Q5 | BR-PERS-05 | Gắn nhãn cho attempt_answer sai **hoặc omitted/bỏ trống** (chặn câu đúng/gắn trùng; Bước 0 tạo dòng đáp án trống khi omitted chưa có dòng) |
| R4 | Q6 | BR-PERS-06 | Bỏ nhãn |
| R4 | Q7 | BR-PERS-07 | Analytics giáo viên/lớp: sĩ số, tỉ lệ nộp đúng hạn, avg/max score |
| R4 | Q8 | BR-PERS-08 | 3 kỹ năng sai nhiều nhất của lớp (GROUP BY domain, skill, LIMIT 3) |

### Ánh xạ Query → BR01–BR17 (theo `docs/database-design/01-BUSINESS-AND-BR.md`)

Quy ước số nhóm dùng **theo repo**: R1 = ngân hàng đề/câu hỏi, R2 = làm bài & chấm điểm, R3 = người dùng & lớp học, R4 = cá nhân hoá & phân tích (bản spec chung của nhóm đánh số khác — khi trình bày, thống nhất theo quy ước này).

Mã `BR-EXAM-*` / `BR-SCORE-*` / `BR-USER-*` / `BR-PERS-*` ở trên là mã cũ trong header từng query; cột này ánh xạ tường minh sang số BR01–BR17 hiện hành (một query có thể phụng sự nhiều BR — liệt kê BR chính trước):

| Query | Mã cũ trong header | BR01–BR17 |
| --- | --- | --- |
| R1.Q1 | BR-EXAM-01 | BR05 |
| R1.Q2 | BR-EXAM-02 | BR04, BR05 |
| R1.Q3 | BR-EXAM-03 | BR07 (ẩn đáp án khi thi: tầng ứng dụng) |
| R1.Q4 | BR-EXAM-04 | BR08 |
| R1.Q5 | BR-EXAM-05 | BR03, BR04 |
| R1.Q6 | BR-EXAM-06 | BR04 |
| R2.Q1 | BR-SCORE-01 | BR09 |
| R2.Q2 | BR-SCORE-02 | BR10, BR11 (composite FK) |
| R2.Q3 | BR-SCORE-03 | BR08, BR11 |
| R2.Q4 | BR-SCORE-04 | BR07, BR08, BR12 |
| R2.Q5 | BR-SCORE-05 | BR09 |
| R2.Q6 | BR-SCORE-06 | BR17 (báo cáo cá nhân), BR12 |
| R2.Q7 | BR-SCORE-07 | BR09 |
| R3.Q1 | BR-USER-01 | BR01 |
| R3.Q2 | BR-USER-02 | BR02 |
| R3.Q3 | BR-USER-03 | BR02, BR14 (quan hệ *creates* trong ER khái niệm) |
| R3.Q4 | BR-USER-04 | BR13, BR14 (quan hệ *joins*) |
| R3.Q5 | BR-USER-05 | BR13, BR14 |
| R3.Q6 | BR-USER-06 | BR14 |
| R3.Q7 | BR-USER-07 | BR14 |
| R3.Q8 | BR-USER-08 | BR02 |
| R3.Q9 | BR-USER-09 | BR14 |
| R3.Q10 | BR-USER-10 | BR13, BR14 |
| R3.Q11 | BR-USER-11 | BR14 |
| R3.Q12 | BR-USER-12 | BR14 |
| R3.Q13 | BR-USER-13 | BR13 |
| R4.Q1 | BR-PERS-01 | BR16 |
| R4.Q2 | BR-PERS-02 | BR16 |
| R4.Q3 | BR-PERS-03 | BR17 (leaderboard global), BR16 |
| R4.Q4 | BR-PERS-04 | BR17 (leaderboard classroom), BR16 |
| R4.Q5 | BR-PERS-05 | BR15 |
| R4.Q6 | BR-PERS-06 | BR15 |
| R4.Q7 | BR-PERS-07 | BR17 (tổng hợp lớp), BR13 (on-time theo due_date) |
| R4.Q8 | BR-PERS-08 | BR17 (tổng hợp lớp) |

### Trigger và function của phần lớp học

Cả hai nằm trong `functions-triggers/long_users_classrooms.sql`, chạy lại nhiều lần không lỗi.

| Tên | Loại | BR | Việc làm |
| --- | --- | --- | --- |
| `trg_teacher_groups_role` | Trigger `BEFORE INSERT OR UPDATE OF teacher_id` trên `teacher_groups` | BR14 | Báo lỗi `check_violation` nếu `teacher_id` không có role `teacher`. Thu hồi role (R3.Q8) của người đang có lớp thì không bị chặn |
| `get_teacher_class_analytics(p_group_id, p_teacher_id)` | Function `STABLE`, trả về `jsonb` | BR17, BR13 | Gộp R4.Q7 và R4.Q8 thành một báo cáo lớp. Sai lớp hoặc sai giáo viên thì trả về `NULL` |

### Thi hành ở tầng ứng dụng (schema SQL không biểu diễn được)

Các ràng buộc sau **không** có trong DDL và phải do tầng ứng dụng (hoặc quy ước truy vấn đã ghi ở header R2/R3) bảo đảm — xem thêm chú thích trong header `queries/R2-attempts-scoring.sql` và `queries/R3-users-classrooms.sql`:

- **Kiểm tra role/quyền:** đối tượng thao tác có role phù hợp (thao tác trên lớp của chính mình, admin mới quản trị ngân hàng câu hỏi…). Schema chỉ lưu `user_roles`; FK `teacher_groups.teacher_id → profiles` không kiểm tra profile đó có role `teacher` hay không (riêng luật tạo lớp ⇒ teacher đã được chặn ở tầng DB bằng trigger `trg_teacher_groups_role`, xem mục trên; R3.Q4 tự kiểm tra người được ghi danh có role `student`, R3.Q5 tự kiểm tra người giao là chủ lớp, nhưng INSERT thẳng vào bảng thì không bị chặn). Sai **loại** câu hỏi (MCQ mang text_answer, SPR mang option, options cho SPR...) thì ngược lại đã chặn bằng trigger `enforce_question_type_consistency()` trong `schema.sql`.
- **Hạn nộp (deadline, BR13):** `test_group_assignments.due_date` chỉ là cột lưu hạn; không có CHECK/trigger chặn nộp sau hạn. Chính sách nộp muộn là của ứng dụng; R4.Q7 chỉ *đo* tỉ lệ đúng hạn.
- **Vòng đời attempt (BR09):** nộp đúng một lần, sau nộp không ghi/sửa `attempt_answers` — schema không có CHECK nào chặn UPDATE sau `submitted_at`.
- **Ẩn đáp án khi đang thi** (`exam_mode`, R1.Q3): CASE trong truy vấn, không phải ràng buộc schema.
- **Phân loại MCQ/SPR nhất quán sâu hơn `question_type`:** ví dụ câu MCQ không có SPR accepted answers — schema CHECK `question_type` và tách bảng đáp án, việc nhất quán thuộc tầng ứng dụng.
- **Error-log dedup/`resolved` (BR15/BR16):** derived/app-level, không có bảng/cột riêng trong SQL (xem `01-BUSINESS-AND-BR.md`). **Từ vựng (BR18)** thuộc app Mongo, ngoài 17 bảng này.

## Cách chạy bằng psql (local)

Yêu cầu PostgreSQL 13+ đang chạy local. Các query dùng **literal mẫu**
(UUID tuần tự `1111…`, `2222`… kèm tên tham số `:user_id`, `:test_id`… trong
comment) — thay literal bằng giá trị thật của tham số trước khi chạy.

```powershell
# 1. Tạo DB local trống (tên tùy ý, KHÔNG dùng DB production)
createdb -U postgres ronansat_local

# 2. Dựng schema
psql -U postgres -d ronansat_local -v ON_ERROR_STOP=1 -f database/schema.sql

# 3. Thêm trigger và function của phần lớp học (nếu có nạp dữ liệu mẫu thì nạp trước bước này)
psql -U postgres -d ronansat_local -v ON_ERROR_STOP=1 -f database/functions-triggers/long_users_classrooms.sql

# 4. Chạy từng bộ query (thay các literal mẫu bằng UUID thật của dữ liệu local)
psql -U postgres -d ronansat_local -v ON_ERROR_STOP=1 -f database/queries/R1-exam-question-bank.sql
psql -U postgres -d ronansat_local -v ON_ERROR_STOP=1 -f database/queries/R2-attempts-scoring.sql
psql -U postgres -d ronansat_local -v ON_ERROR_STOP=1 -f database/queries/R3-users-classrooms.sql
psql -U postgres -d ronansat_local -v ON_ERROR_STOP=1 -f database/queries/R4-personalization-analytics.sql

# 5. Kiểm tra phần lớp học (cần dữ liệu mẫu; tự ROLLBACK nên không đổi dữ liệu)
psql -U postgres -d ronansat_local -v ON_ERROR_STOP=1 -f database/demo/long-verification-checks.sql
```

Test nhanh bằng Docker (container tạm, xoá sau khi test):

```powershell
docker run --name ronansat-pg -e POSTGRES_PASSWORD=local -d -p 55432:5432 postgres:16-alpine
# đợi sẵn sàng: docker exec ronansat-pg pg_isready -U postgres
docker exec -i ronansat-pg psql -U postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE ronansat_local;"
docker cp database ronansat-pg:/tmp/database
docker exec ronansat-pg psql -U postgres -d ronansat_local -v ON_ERROR_STOP=1 -f /tmp/database/schema.sql
docker rm -f ronansat-pg
```

## ⚠️ Cảnh báo dữ liệu

- Thư mục này **chỉ commit schema, query, function/trigger và script đo index**. **TUYỆT ĐỐI không commit dữ
  liệu lớn hay dữ liệu production** (dump, JSON ngân hàng câu hỏi, file
  `.sql` chứa dữ liệu thật...).
- Dữ liệu sinh cục bộ để test/chạy thử nằm ở **`data/local-large/`** (ngoài
  thư mục `database/`) — thư mục này phải được gitignore và không bao giờ
  push lên remote. Trước khi chạy `git status`/commit, luôn kiểm tra nó
  xuất hiện trong `.gitignore` của repo; nếu chưa có dòng tương ứng, bổ
  sung ở tầng repo trước khi sinh dữ liệu local.
- Chạy thử chỉ trên database local/container tạm; không dùng lại bất kỳ
  thông tin đăng nhập nào từ dữ liệu thật.
