# RonanSAT — PostgreSQL schema & query pack

Thư mục này **chỉ chứa SQL thuần** (PostgreSQL 13+): schema, query, function/trigger và script đo index.

| File | Nội dung |
|---|---|
| `schema.sql` | DDL 17 bảng (14 bảng đạt 3NF; `attempt_answers`, `test_attempts`, `questions` giữ dư thừa có chủ đích — xem [03-ER-TO-RELATIONAL-FD.md](../docs/database-design/03-ER-TO-RELATIONAL-FD.md)). **Không chứa dữ liệu thật.** |
| `queries/R1-exam-question-bank.sql` | 14 query — ngân hàng đề/câu hỏi |
| `queries/R2-attempts-scoring.sql` | 7 query — làm bài & chấm điểm |
| `queries/R3-users-classrooms.sql` | 13 query — người dùng, role, lớp học |
| `queries/R4-personalization-analytics.sql` | 8 query — streak/leaderboard/analytics (dẫn xuất) |
| `functions-triggers/long_users_classrooms.sql` | Trigger `trg_teacher_groups_role` (chỉ teacher được làm chủ lớp) và function `get_teacher_class_analytics` (báo cáo lớp) |
| `functions-triggers/vinh_question_bank.sql` | Index lọc R1.Q7 và publish guard `ensure_test_publishable()` (chặn đăng đề thiếu module/câu/đáp án); cùng nội dung nằm trong `schema.sql` và các migration `20261222000002`, `20261226000000` |
| `functions-triggers/vi_attempts_scoring.sql` | Procedure nộp bài và chấm điểm, trigger khóa đáp án đã nộp, trigger kiểm tra nhãn lỗi, view xếp hạng, hai index. **Không nạp vào Supabase**, xem [mục bên dưới](#trigger-procedure-và-view-của-phần-chấm-điểm) |
| `benchmarks/r1-question-filter-index.sql` | Đo R1.Q7 khi có và không có index (sinh thêm 60.000 câu trong transaction rồi ROLLBACK). Kết quả: [BENCHMARKS.md](../docs/database-design/BENCHMARKS.md) |
| `benchmarks/r3-classroom-index.sql` | Đo R3.Q1, Q6, Q12 và R4.Q8 khi có và không có index; so sánh hai cách viết R3.Q13. Kết quả: [BENCHMARKS-LONG.md](../docs/database-design/BENCHMARKS-LONG.md) |
| `demo/verification-checks.sql` | 9 kiểm tra trên DB demo: thời gian nộp, chủ lớp giao bài, streak, trigger loại câu, publish guard (gồm đề có câu thiếu đáp án), index R1.Q7 |
| `demo/long-verification-checks.sql` | 10 kiểm tra cho phần lớp học: trigger, username, ghi danh, giao đề, đổi hạn nộp, báo cáo lớp, R3.Q13 |
| `demo/vi_test_demo.sql` | Kiểm tra procedure, hai trigger và view của phần chấm điểm. File không tự `ROLLBACK`, để lại 2 tài khoản và 1 đề |
| `demo/long-isolation-levels.md` | Thí nghiệm hai phiên cùng chạy: Read Committed, Repeatable Read, đăng ký trùng username |

Tổng: **42 query** (R1: 14, R2: 7, R3: 13, R4: 8).

## Phân công nhóm 08

Cập nhật 27/12/2026 theo những gì đang có trong repo. Bảng này **thay cho** phân công trong bản spec v2.0 và file `GUI-NHOM.md` ngày 24/12. Yêu cầu và cách chấm của cô: [00-TEACHER-REQUIREMENTS.md](../docs/database-design/00-TEACHER-REQUIREMENTS.md).

"Phụ trách" nghĩa là giải thích được phần đó trước cô, sửa được khi cô đổi yêu cầu, và làm nốt việc còn lại của phần đó.

| | Vĩnh | Long | Vĩ |
| --- | --- | --- | --- |
| **Phần** | Ngân hàng câu hỏi, đề thi, dữ liệu, ứng dụng | Người dùng, lớp học, báo cáo lớp | Làm bài, chấm điểm, nhãn lỗi, streak, xếp hạng |
| **Query** | R1.Q1–Q14 | R3.Q1–Q13, R4.Q7, R4.Q8 | R2.Q1–Q7, R4.Q1–Q6 |
| **Bảng** | `tests`, `test_sections`, `questions`, `test_questions`, `question_options`, `question_correct_options`, `question_spr_accepted_answers` | `profiles`, `roles`, `user_roles`, `teacher_groups`, `group_memberships`, `test_group_assignments` | `test_attempts`, `attempt_answers`, `user_review_reasons`, `attempt_answer_reasons` |
| **BR** | BR03–BR08 | BR01, BR02, BR13, BR14, BR17 (báo cáo lớp) | BR09–BR12, BR15, BR16, BR17 (xếp hạng, báo cáo cá nhân) |
| **Function, trigger** | `enforce_question_type_consistency` (4 trigger), `ensure_test_publishable` (1 trigger) | `trg_check_teacher_role` (1 trigger), `get_teacher_class_analytics` | `submit_and_grade_attempt`, `calc_sat_scaled_score`, `lock_submitted_attempt_answers` (1 trigger), `validate_attempt_answer_reason` (1 trigger), view `v_student_leaderboard` |
| **Đo index** | R1.Q7 | R3.Q1, Q6, Q12, R4.Q8 | Có 2 index, chưa có script đo |
| **File kiểm tra** | `demo/verification-checks.sql` | `demo/long-verification-checks.sql` | `demo/vi_test_demo.sql` |
| **Việc khác** | Script sinh dữ liệu và dựng DB demo, app Next.js và Supabase, chạy demo app | Slide, báo cáo Word, thí nghiệm isolation level | |

**ERD là việc chung của cả ba người.** Khi trình bày, mỗi người giải thích hình của phần mình: Long slide 8, Vĩnh slide 9, Vĩ slide 10.

Bản đầu của schema và R1–R4 do Vĩnh commit. Long thêm R3.Q8–Q13, trigger và function lớp học, script đo index và file kiểm tra của phần mình. Vĩ sửa R2.Q4, thêm procedure, trigger, view và file kiểm tra của phần chấm điểm.

### Việc còn lại

**Vĩ:** đã xong bản sửa R2.Q4, procedure nộp bài, trigger khóa đáp án, trigger nhãn lỗi và view xếp hạng. Long đã chạy thử ngày 27/12, kết quả ở [mục bên dưới](#trigger-procedure-và-view-của-phần-chấm-điểm). Còn lại:

1. Thêm `FOR UPDATE` vào lệnh `SELECT` đầu tiên của `submit_and_grade_attempt`. Hiện nay hai phiên cùng nộp một lượt **chưa có câu trả lời nào** thì cả hai đều thành công, nên lượt đó bị nộp hai lần. Đã thử: thêm `FOR UPDATE` thì phiên thứ hai báo lỗi đã nộp.
2. Bọc `vi_test_demo.sql` trong `BEGIN` … `ROLLBACK`. Đã thử: file vẫn đạt và dữ liệu không đổi.
3. Index `idx_test_attempts_test_submitted` không được dùng trong các query đã đo (chấm điểm, R2.Q6, xếp hạng, báo cáo lớp). Tìm query cần nó, hoặc bỏ đi.
4. Query đổi đáp án khi đang thi: R2.Q2 và R2.Q3 chỉ thêm mới, nên trả lời lại cùng một câu thì lỗi trùng.
5. Ba query: xem lại bài kèm lời giải, tạo nhãn lỗi, lọc câu sai theo nhãn.

**Vĩnh:** xem [ISSUES-VINH.md](../docs/database-design/ISSUES-VINH.md). Các mục 1, 2, 3, 4, 6, 7, 8 đã xử lý ngày 26/12/2026; **lưu ý mục 0**: tuyệt đối không nạp trigger khóa bài của Vĩ vào Supabase khi app đang dùng. Mục 9 (cập nhật 2 script) chưa sửa để giữ nguyên dữ liệu demo trước buổi báo cáo.

**Long:** đã xong các việc được giao. R3.Q4 và R3.Q5 giờ tự kiểm tra role `student` và chủ lớp.

**Cả nhóm:**

- Chốt ai nói slide nào (bảng dưới).
- Chạy thử demo từ đầu đến cuối và in một bản đen trắng.
- Trigger và function lớp học đã có trên Supabase ở `supabase/migrations/20261226000001_long_users_classrooms.sql` (áp sau `20261222000000_otas_schema.sql`); demo local bằng `psql` vẫn dùng `database/functions-triggers/long_users_classrooms.sql`.

### Ai nói slide nào (đề xuất, chờ cả nhóm chốt)

Slide và báo cáo: [docs/final-report](../docs/final-report/README.md).

| Người nói | Slide (bản 36 slide, 28/12) |
| --- | --- |
| Vĩnh | 1–3 mở đầu, bài toán & **demo sản phẩm trực tiếp** (từ PDF leak sang RonanSAT), 4–7 đối tượng/luồng/BR/sửa sau review 1, 9 ERD đề thi, 15–17 ngân hàng câu hỏi (42 query, **kỹ thuật SQL đặc sắc R1**, 5 trigger), 24 dữ liệu kiểm thử, 26 (2 dòng cuối) index R1.Q7, 28 đối chiếu đề cương IT3292E |
| Vĩ | 10 ERD lượt thi, 13–14 các bảng và ràng buộc, 18 chấm điểm, 23 streak |
| Long | 8 ERD lớp học, 11 ERD tổng quan, 12 từ ERD sang bảng, 19–22 lớp học và báo cáo lớp, 26 (6 dòng đầu) index |
| Cả nhóm | 25 kiểm tra đúng sai (10/10 chặn, 9/9 kiểm tra), 27 demo SQL trực tiếp (Long & Vĩ; Vĩnh sẵn sàng R1 tùy chọn), 29 phân công |
| Dự phòng | 30 đổi yêu cầu, 31 chuẩn hóa, 32 khóa của 17 bảng, 33 xếp hạng và báo cáo, 34 so sánh loại index, 35 cách đo index, 36 hai phiên cùng chạy. Chỉ mở khi cô hỏi |

### Khác gì so với bản phân công cũ

| Bản cũ | Thực tế |
| --- | --- |
| R1 là người dùng, R2 là ngân hàng câu hỏi, R3 là thi và chấm điểm | Theo repo: R1 ngân hàng câu hỏi, R2 thi và chấm điểm, R3 người dùng, R4 cá nhân hóa và thống kê |
| 21 BR (BR01–BR21) | 17 BR (BR01–BR17), đã đánh số lại |
| Trigger tự chấm điểm và trigger cập nhật streak | Không có. Chấm điểm bằng R2.Q4 hoặc procedure `submit_and_grade_attempt`, streak tính bằng R4.Q1 |
| Bảng `user_streaks`, view `v_student_leaderboard` | Đã bỏ bảng `user_streaks`. View có ở `vi_attempts_scoring.sql` (`v_student_leaderboard`, kết quả giống R4.Q3) |
| Vĩnh viết toàn bộ trigger và function | Mỗi người có file riêng trong `functions-triggers/` |
| Long nói phần chuẩn hóa, Vĩ nói phần ánh xạ ER | Long nói phần ánh xạ ER, lớp học, báo cáo lớp và đo index. Chuẩn hóa chuyển xuống slide dự phòng |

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
| R1 | Q7 | BR-EXAM-07 | Lọc câu hỏi theo domain/skill/độ khó/loại câu |
| R1 | Q8 | BR-EXAM-08 | Tạo đề mới ở trạng thái draft (chưa đăng) |
| R1 | Q9 | BR-EXAM-09 | Tạo một module (section) cho đề vừa tạo |
| R1 | Q10 | BR-EXAM-10 | Thêm câu MCQ mới vào ngân hàng (câu + 4 lựa chọn + đáp án đúng) trong một transaction |
| R1 | Q11 | BR-EXAM-11 | Thêm câu SPR mới vào ngân hàng (câu + các dạng chấp nhận tương đương) trong một transaction |
| R1 | Q12 | BR-EXAM-12 | Đưa hai câu vừa tạo vào module mới (position 1, 2) |
| R1 | Q13 | BR-EXAM-13 | Đăng đề: draft → published (publish guard chặn đề thiếu module/câu/đáp án) |
| R1 | Q14 | BR-EXAM-14 | Lưu trữ đề: published → archived |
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
| R1.Q7 | BR-EXAM-07 | BR06 |
| R1.Q8 | BR-EXAM-08 | BR05 |
| R1.Q9 | BR-EXAM-09 | BR05 |
| R1.Q10 | BR-EXAM-10 | BR06, BR07 |
| R1.Q11 | BR-EXAM-11 | BR06, BR08 |
| R1.Q12 | BR-EXAM-12 | BR04 |
| R1.Q13 | BR-EXAM-13 | BR05, BR07, BR08 |
| R1.Q14 | BR-EXAM-14 | BR05 |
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

### Trigger, procedure và view của phần chấm điểm

Tất cả nằm trong `functions-triggers/vi_attempts_scoring.sql`, chạy lại nhiều lần không lỗi. Nạp **sau** khi nạp dữ liệu, vì trigger khóa bài chặn việc thêm đáp án cho lượt đã nộp.

| Tên | Loại | BR | Việc làm |
| --- | --- | --- | --- |
| `submit_and_grade_attempt(p_attempt_id)` | Procedure | BR08, BR09, BR12 | Chấm và nộp một lượt trong một lời gọi, theo cùng cách tính với R2.Q4. Lượt đã nộp thì báo lỗi |
| `calc_sat_scaled_score(p_correct, p_total)` | Function | BR12 | Đổi số câu đúng ra thang 200–800 |
| `trg_lock_submitted_attempt_answers` | Trigger trên `attempt_answers` | BR09 | Không cho thêm, sửa, xóa đáp án của lượt đã nộp. Vẫn cho thêm dòng trống để gắn nhãn câu bỏ qua (R4.Q5) |
| `trg_validate_attempt_answer_reason` | Trigger trên `attempt_answer_reasons` | BR15 | Chặn gắn nhãn cho câu đúng, hoặc nhãn của học sinh khác |
| `v_student_leaderboard` | View | BR16, BR17 | Bảng xếp hạng, cùng kết quả với R4.Q3 |

Kết quả chạy thử ngày 27/12 trên PostgreSQL 18:

- **Chấm điểm:** bộ lớn có 16.087 lượt đã nộp. Cả R2.Q4 lẫn procedure cho đúng điểm đã lưu ở 12.824 lượt đủ hai phần. 3.263 lượt chỉ thi một module chỉ đúng sau khi điền cột `mode`, vì script sinh dữ liệu không ghi cột này (mặc định là `full_length`).
- **Index `(attempt_id, is_correct)`:** 11 MB. Báo cáo lớp trung bình 300 lớp giảm từ 2,49 ms xuống 1,63 ms.
- **Chưa chặn:** `UPDATE` thẳng điểm hoặc `submitted_at` trong `test_attempts`.

**Không nạp file này vào Supabase khi app đang dùng.** App ghi `submitted_at` trước rồi mới ghi đáp án, nên trigger khóa bài sẽ chặn bước sau. Đã mô phỏng bằng SQL: lượt thi có điểm nhưng còn 0 đáp án. Cách sửa nằm trong [ISSUES-VINH.md](../docs/database-design/ISSUES-VINH.md).

### Thi hành ở tầng ứng dụng (schema SQL không biểu diễn được)

Các ràng buộc sau **không** có trong DDL thuần và phải do tầng ứng dụng, quy ước truy vấn (header R2/R3) hoặc trigger kèm theo bảo đảm — xem thêm chú thích trong header `queries/R2-attempts-scoring.sql` và `queries/R3-users-classrooms.sql`:

- **Kiểm tra role/quyền:** đối tượng thao tác có role phù hợp (thao tác trên lớp của chính mình, admin mới quản trị ngân hàng câu hỏi…). Schema chỉ lưu `user_roles`; FK `teacher_groups.teacher_id → profiles` không kiểm tra profile đó có role `teacher` hay không (riêng luật tạo lớp ⇒ teacher đã được chặn ở tầng DB bằng trigger `trg_teacher_groups_role`, xem mục trên; R3.Q4 tự kiểm tra người được ghi danh có role `student`, R3.Q5 tự kiểm tra người giao là chủ lớp, nhưng INSERT thẳng vào bảng thì không bị chặn). Sai **loại** câu hỏi (MCQ mang text_answer, SPR mang option, options cho SPR...) thì ngược lại đã chặn bằng trigger `enforce_question_type_consistency()` trong `schema.sql`. Khi đăng đề, publish guard `ensure_test_publishable()` (trigger `trg_tests_publish_guard`) chặn đề có câu chưa có đáp án — MCQ phải có correct option, SPR phải có accepted answer (insert thẳng `published` kiểu seed thì không qua guard này).
- **Hạn nộp (deadline, BR13):** `test_group_assignments.due_date` chỉ là cột lưu hạn; cả schema lẫn ứng dụng đều không chặn nộp sau hạn. Bài nộp muộn vẫn được nhận và tính điểm, R4.Q7 chỉ không tính là đúng hạn.
- **Vòng đời attempt (BR09):** đáp án của lượt đã nộp được khóa bằng trigger `trg_lock_submitted_attempt_answers` khi đã nạp `vi_attempts_scoring.sql` (ngoại lệ duy nhất: INSERT dòng trống cho câu bỏ qua để R4.Q5 gắn nhãn). Riêng `schema.sql` thì chưa chặn, và điểm / `submitted_at` trong `test_attempts` chưa có trigger chặn UPDATE. **Không nạp `vi_attempts_scoring.sql` vào Supabase khi app đang dùng.**
- **Ẩn đáp án khi đang thi** (`exam_mode`, R1.Q3): CASE trong truy vấn, không phải ràng buộc schema.
- **Phân loại MCQ/SPR nhất quán sâu hơn `question_type`:** ở mức từng thao tác ghi đã có trigger `enforce_question_type_consistency()` chặn (options/correct option chỉ cho MCQ, accepted answers chỉ cho SPR); ở mức đăng đề, publish guard chặn câu thiếu đáp án như trên.
- **Error-log dedup/`resolved` (hành vi app):** derived/app-level, không có bảng/cột riêng trong SQL (xem `01-BUSINESS-AND-BR.md`); BR15 là luật chỉ gắn nhãn cho câu sai/bỏ trống (nay còn có trigger `trg_validate_attempt_answer_reason` trong `vi_attempts_scoring.sql` chặn gắn nhãn câu đúng), BR16 là streak suy ra. **Từ vựng (VocabDeck/VocabCard)** chỉ là ví dụ OOP trong `lib/domain/vocab`, không có bảng SQL và không thuộc BR01–BR17.

## Cách chạy bằng psql (local)

Yêu cầu PostgreSQL 13+ đang chạy local. Các query dùng **literal mẫu**
(UUID tuần tự `1111…`, `2222`… kèm tên tham số `:user_id`, `:test_id`… trong
comment) — thay literal bằng giá trị thật của tham số trước khi chạy.

```powershell
# 1. Tạo DB local trống (tên tùy ý, KHÔNG dùng DB production)
createdb -U postgres ronansat_local

# 2. Dựng schema
psql -U postgres -d ronansat_local -v ON_ERROR_STOP=1 -f database/schema.sql

# 3. Thêm trigger, function, procedure và view (nếu có nạp dữ liệu mẫu thì nạp trước bước này)
psql -U postgres -d ronansat_local -v ON_ERROR_STOP=1 -f database/functions-triggers/long_users_classrooms.sql
psql -U postgres -d ronansat_local -v ON_ERROR_STOP=1 -f database/functions-triggers/vi_attempts_scoring.sql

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
