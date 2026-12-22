# RonanSAT — PostgreSQL schema & query pack

Thư mục này chứa **chỉ schema + query thuần SQL** (PostgreSQL 13+):

| File | Nội dung |
|---|---|
| `schema.sql` | DDL 17 bảng, 3NF. **Không chứa dữ liệu thật.** |
| `queries/R1-exam-question-bank.sql` | 6 query — ngân hàng đề/câu hỏi |
| `queries/R2-attempts-scoring.sql` | 7 query — làm bài & chấm điểm |
| `queries/R3-users-classrooms.sql` | 7 query — người dùng, role, lớp học |
| `queries/R4-personalization-analytics.sql` | 8 query — streak/leaderboard/analytics (dẫn xuất) |

Tổng: **28 query** (R1: 6, R2: 7, R3: 7, R4: 8).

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
- ON DELETE: `CASCADE` cho dữ liệu con thuộc sở hữu; `RESTRICT` cho lịch sử
  (`attempt_answers → questions`, `test_attempts → tests`); `SET NULL` cho
  `tests.owner_user_id`. Lý do ghi trong comment từng chỗ của `schema.sql`.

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
| R3 | Q4 | BR-USER-04 | Ghi danh học sinh (chống trùng bằng PK) |
| R3 | Q5 | BR-USER-05 | Giao test cho lớp với due_date (chống trùng cặp) |
| R3 | Q6 | BR-USER-06 | Danh sách lớp của giáo viên kèm sĩ số |
| R3 | Q7 | BR-USER-07 | Kiểm tra học sinh có thuộc lớp không |
| R4 | Q1 | BR-PERS-01 | Streak hiện tại + longest của một user (gaps-and-islands từ `submitted_at`) |
| R4 | Q2 | BR-PERS-02 | Streak mọi học sinh |
| R4 | Q3 | BR-PERS-03 | Leaderboard hệ thống: best score ↓, streak ↓, attempts ↓, `DENSE_RANK`, gồm học sinh 0 attempt |
| R4 | Q4 | BR-PERS-04 | Leaderboard trong một lớp |
| R4 | Q5 | BR-PERS-05 | Gắn nhãn sai cho attempt_answer sai (chặn câu đúng/gắn trùng bằng WHERE EXISTS + PK) |
| R4 | Q6 | BR-PERS-06 | Bỏ nhãn |
| R4 | Q7 | BR-PERS-07 | Analytics giáo viên/lớp: sĩ số, tỉ lệ nộp đúng hạn, avg/max score |
| R4 | Q8 | BR-PERS-08 | 3 kỹ năng sai nhiều nhất của lớp (GROUP BY domain, skill, LIMIT 3) |

## Cách chạy bằng psql (local)

Yêu cầu PostgreSQL 13+ đang chạy local. Các query dùng **literal mẫu**
(UUID tuần tự `1111…`, `2222`… kèm tên tham số `:user_id`, `:test_id`… trong
comment) — thay literal bằng giá trị thật của tham số trước khi chạy.

```powershell
# 1. Tạo DB local trống (tên tùy ý, KHÔNG dùng DB production)
createdb -U postgres ronansat_local

# 2. Dựng schema
psql -U postgres -d ronansat_local -v ON_ERROR_STOP=1 -f database/schema.sql

# 3. Chạy từng bộ query (thay các literal mẫu bằng UUID thật của dữ liệu local)
psql -U postgres -d ronansat_local -v ON_ERROR_STOP=1 -f database/queries/R1-exam-question-bank.sql
psql -U postgres -d ronansat_local -v ON_ERROR_STOP=1 -f database/queries/R2-attempts-scoring.sql
psql -U postgres -d ronansat_local -v ON_ERROR_STOP=1 -f database/queries/R3-users-classrooms.sql
psql -U postgres -d ronansat_local -v ON_ERROR_STOP=1 -f database/queries/R4-personalization-analytics.sql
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

- Thư mục này **chỉ commit schema + query**. **TUYỆT ĐỐI không commit dữ
  liệu lớn hay dữ liệu production** (dump, JSON ngân hàng câu hỏi, file
  `.sql` chứa dữ liệu thật...).
- Dữ liệu sinh cục bộ để test/chạy thử nằm ở **`data/local-large/`** (ngoài
  thư mục `database/`) — thư mục này phải được gitignore và không bao giờ
  push lên remote. Trước khi chạy `git status`/commit, luôn kiểm tra nó
  xuất hiện trong `.gitignore` của repo; nếu chưa có dòng tương ứng, bổ
  sung ở tầng repo trước khi sinh dữ liệu local.
- Chạy thử chỉ trên database local/container tạm; không dùng lại bất kỳ
  thông tin đăng nhập nào từ dữ liệu thật.
