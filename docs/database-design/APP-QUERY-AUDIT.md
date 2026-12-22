# APP-QUERY-AUDIT — Mapping truy vấn Mongo hiện tại → SQL viết tay / hàm thuần

## Kết luận (đọc phần này trước)

- **Deliverable của phần database là bản viết tay không dùng Framework:**
  schema + query SQL thuần ở `database/schema.sql` và `database/queries/R1–R4`,
  cùng bản TS thuần trên mảng thường ở `lib/database/manualQueries.ts`
  (không import mongoose/next/react, không gọi hàm query có sẵn nào,
  không mutate input) và test ở `tests/unit/database/manual-queries.test.ts`.
- **App Mongo hiện tại giữ nguyên, không sửa** (`lib/infrastructure/persistence/**`,
  các service trong `lib/application/services/**`) để không phá demo đang chạy.
- Tài liệu này là **lộ trình thay thế**: mỗi truy vấn Framework đang dùng được
  map sang đúng một query SQL (`R?.Q?`) và/hoặc một hàm thuần tương ứng.
  Khi chuyển thật, chỉ cần thay các implementation `Mongo*Repository` bằng
  bản SQL đằng sau cùng các interface port hiện có
  (`lib/application/ports/repositories/I*Repository.ts`); tầng trên không đổi.

## 1. Các hàm Framework đang dùng trong `lib/infrastructure/persistence/**`

| File:line | Lời gọi | Ý nghĩa nghiệp vụ |
|---|---|---|
| `MongoRepository.ts:34` | `model.findById(id)` | Lấy 1 entity theo id (mọi repository kế thừa) |
| `MongoRepository.ts:50` | `model.findByIdAndUpdate(...)` | Cập nhật theo id khi entity đã tồn tại (`save`) |
| `MongoRepository.ts:59` | `new this.model(data).save()` | Tạo mới khi lưu entity chưa có |
| `MongoRepository.ts:72` | `model.findByIdAndDelete(id)` | Xoá theo id |
| `MongoUserRepository.ts:69` | `findById(id).select("+password")` | Lấy user kèm password hash (field bị ẩn mặc định) |
| `MongoUserRepository.ts:79` | `findOne({ email }).select("+password")` | Đăng nhập/tìm user theo email |
| `MongoUserRepository.ts:85` | `find().sort({ createdAt: -1 })` | Danh sách user mới nhất trước |
| `MongoUserRepository.ts:91` | `findByIdAndUpdate(...)` | Đổi role |
| `MongoUserRepository.ts:101` | `countDocuments()` | Đếm user |
| `MongoTestRepository.ts:54` | `find().sort({ createdAt: -1 })` | Danh sách test mới nhất trước |
| `MongoTestRepository.ts:59` | `countDocuments()` | Đếm test |
| `MongoQuestionRepository.ts:71` | `find({ _id: { $in: ids } })` | Lấy nhiều question theo danh sách id |
| `MongoQuestionRepository.ts:77` | `find({ testId }).sort({ module: 1, _id: 1 })` | Question của một test, sort module rồi `_id` |
| `MongoQuestionRepository.ts:87` | `find({ testId, section: RegExp, module })` | Question theo section (regex không phân biệt hoa thường) + module |
| `MongoQuestionRepository.ts:96` | `countDocuments()` | Đếm question |
| `MongoAttemptRepository.ts:78` | `find({ userId }).sort({ createdAt: -1 })` | Lịch sử attempt của user |
| `MongoAttemptRepository.ts:84` | `countDocuments({ userId })` | Đếm attempt của user |
| `MongoAttemptRepository.ts:89` | `find({ userId }).sort({ createdAt: -1 }).limit(limit)` | `limit` attempt gần nhất của user |
| `MongoAttemptRepository.ts:94` | `countDocuments()` | Đếm attempt toàn hệ thống |
| `MongoErrorLogRepository.ts:55` | `findOne({ userId, questionId })` | Entry sai theo cặp (user, question) |
| `MongoErrorLogRepository.ts:74` | `find(query).sort({ lastAttemptedAt: -1 })` | Error log của user theo filter, mới sai nhất trước |
| `MongoErrorLogRepository.ts:80` | `countDocuments({ userId, status: "open" })` | Đếm entry đang mở |
| `MongoVocabDeckRepository.ts:45` | `find(query).sort({ isSystem: -1, createdAt: -1 })` | Deck khả dụng (hệ thống trước) |
| `MongoVocabDeckRepository.ts:50` | `find({ isSystem: true }).sort({ createdAt: -1 })` | Deck hệ thống |
| `MongoVocabDeckRepository.ts:55` | `countDocuments()` | Đếm deck |
| `MongoVocabCardRepository.ts:50` | `find({ deckId }).sort({ box: 1, createdAt: 1 })` | Card trong deck theo Leitner box |
| `MongoVocabCardRepository.ts:62` | `find({ deckId: $in, nextReviewDate: $lte }).sort({ nextReviewDate: 1 })` | Card đến hạn ôn |
| `MongoVocabCardRepository.ts:78` | `countDocuments({ deckId: $in, nextReviewDate: $lte })` | Đếm card đến hạn |
| `inmemory/InMemoryRepositories.ts:88` | `this.all().find(...)` (Array) | Tìm user theo email (bản in-memory cho test) |
| `inmemory/InMemoryRepositories.ts:162` | `.sort(...)` (Array) | Attempt mới nhất trước (bản in-memory) |
| `inmemory/InMemoryRepositories.ts:181` | `this.all().find(...)` (Array) | Tìm attempt theo trạng thái (bản in-memory) |

Không có chỗ nào trong `persistence/**` dùng `.select(...)` ngoài hai dòng
`+password` ở `MongoUserRepository.ts:69,79`, và không có aggregate pipeline.

## 2. Mapping: query Mongo hiện tại → SQL viết tay / hàm thuần

| Query Mongo hiện tại (file:line) | SQL viết tay tương ứng | Hàm thuần trong `manualQueries.ts` |
|---|---|---|
| `MongoRepository.ts:34` `findById` | PK lookup: `SELECT ... WHERE id = $1` trên bảng đích (`profiles`/`tests`/`questions`/`test_attempts`…) | — (tra mảng bằng vòng lặp; xem `questionLookup` nội bộ) |
| `MongoRepository.ts:50` `findByIdAndUpdate` (save khi đã có) | `UPDATE <table> SET ... WHERE id = $1` — ví dụ nghiệp vụ gần nhất: R3.Q2 (gán role), R2.Q4 (ghi điểm attempt) | — (hàm thuần không mutate; `moveQuestionPosition` trả về list mới thay vì UPDATE tại chỗ) |
| `MongoRepository.ts:59` tạo mới + `save()` | `INSERT INTO <table> (...) VALUES (...)` — R2.Q1 (tạo attempt), R3.Q1 (đăng ký profile), R1.Q6 (thêm question vào module) | — |
| `MongoRepository.ts:72` `findByIdAndDelete` | `DELETE ... WHERE id = $1` — R2.Q7 (xoá attempt chưa nộp) | — |
| `MongoUserRepository.ts:69` `findById + select("+password")` | `SELECT id, username, ..., password_hash FROM profiles WHERE id = $1` — cột nhạy cảm phải được select tường minh | — |
| `MongoUserRepository.ts:79` `findOne({ email }) + select` | `SELECT ... WHERE LOWER(email) = LOWER($1)` (unique index biểu thức ở schema) | — |
| `MongoUserRepository.ts:85` `find().sort(createdAt -1)` | `SELECT ... FROM profiles ORDER BY created_at DESC` (chưa có R?.Q? riêng cho danh sách user) | — |
| `MongoUserRepository.ts:91` `findByIdAndUpdate` đổi role | R3.Q2 (gán role idempotent vào `user_roles`) | — |
| `MongoUserRepository.ts:101` `countDocuments()` | `SELECT COUNT(*) FROM profiles` | — |
| `MongoTestRepository.ts:54` `find().sort(createdAt -1)` | R1.Q1 — danh sách test `published` kèm sections + số câu/module | — |
| `MongoTestRepository.ts:59` `countDocuments()` | `SELECT COUNT(*) FROM tests` | — |
| `MongoQuestionRepository.ts:71` `find({ _id: $in })` | `SELECT ... FROM questions WHERE id = ANY($1)` | — (các hàm R4 nhận `questions` đã tải sẵn) |
| `MongoQuestionRepository.ts:77` `find({ testId }).sort({ module, _id })` | R1.Q2 — question trong một module **sắp theo `test_questions.position`** | `questionsInSectionOrder` (R1) |
| `MongoQuestionRepository.ts:87` `find({ testId, section: regex-i, module })` | R1.Q2 với `test_sections.section_name` (enum `READING_WRITING`/`MATH`) + `module_number` — regex theo tên tự do được thay bằng enum | `questionsInSectionOrder` (theo `sectionId`) |
| `MongoQuestionRepository.ts:96` `countDocuments()` | `SELECT COUNT(*) FROM questions` | — |
| `MongoAttemptRepository.ts:78` `find({ userId }).sort(createdAt -1)` | R2.Q5 — lịch sử kết quả của học sinh, mới nhất trước | — (lọc/sắp xếp trong service hiện tại; không có hàm thuần riêng) |
| `MongoAttemptRepository.ts:84` `countDocuments({ userId })` | `SELECT COUNT(*) FROM test_attempts WHERE user_id = $1` | `leaderboard` đếm attempt đã nộp bằng vòng lặp (R4) |
| `MongoAttemptRepository.ts:89` `find + sort + limit` | R2.Q5 kèm `LIMIT $n` | — |
| `MongoAttemptRepository.ts:94` `countDocuments()` | `SELECT COUNT(*) FROM test_attempts` | — |
| `MongoErrorLogRepository.ts:55` `findOne({ userId, questionId })` | Không có bảng `error_logs` trong schema 17 bảng — gần nhất là truy vấn `attempt_answers` theo (user qua attempt, question) + `attempt_answer_reasons` (R4.Q5 gắn nhãn, R4.Q8 tổng hợp theo lớp) | `mistakeCountsBySkill` tổng hợp theo skill chứ không theo từng question — xem §4 |
| `MongoErrorLogRepository.ts:74` `find(query).sort(lastAttemptedAt -1)` | `... WHERE a.is_correct = FALSE ORDER BY attempted-at DESC` trên `attempt_answers` join `test_attempts` (logic gắn nhãn ở R4.Q5) | — |
| `MongoErrorLogRepository.ts:80` `countDocuments({ status: "open" })` | Đếm `attempt_answer_reasons` chưa xử lý — schema không có cột trạng thái open/resolved như Mongo `ErrorLog` | — |
| `MongoVocabDeckRepository.ts:45,50,55` | **Chưa có** trong R1–R4/17 bảng (vocab nằm ngoài phạm vi này) | — |
| `MongoVocabCardRepository.ts:50,62,78` | **Chưa có** trong R1–R4/17 bảng (cần bảng `vocab_*` riêng nếu chuyển) | — |
| `inmemory/InMemoryRepositories.ts:88,162,181` (Array `find`/`sort`) | Mẫu vòng lặp tay — chính là phong cách của `manualQueries.ts` | Toàn bộ file `manualQueries.ts` |

## 3. Vùng tính in-memory trong các service

Các service không chỉ đọc dữ liệu: chúng tải cả tập lớn về rồi tính bằng
JavaScript. Đây là phần cần thay bằng SQL aggregate (hoặc giữ nguyên logic
đã được kiểm chứng bằng test ở `manualQueries.ts`).

### StatisticsService (`lib/application/services/StatisticsService.ts`)

| Vùng in-memory | File:line | SQL / hàm thuần tương ứng |
|---|---|---|
| Tải attempt của user, lọc submitted, sort theo thời gian | `:61`, `:62-64` | R2.Q5 (đã có điều kiện `submitted_at IS NOT NULL` ở tầng query) |
| Tải user + các test đã làm (`findById`) và question của từng test (`findByTestId`) | `:69`, `:72`, `:89-91` | JOIN `test_attempts → tests → test_questions → questions` |
| Đếm theo ngày (heatmap theo `startedAt`), theo section và theo skill trên mọi answer | `:112-140` | R2.Q6 (phân tích một attempt), R4.Q7 (analytics theo lớp), R4.Q8; hàm thuần `accuracyByDomainSkill` (R4) |
| Trend điểm full-length/sectional, điểm cao nhất/trung bình/gần nhất | `:142-195` | `MAX/AVG` trên `test_attempts` đã nộp theo `mode` tương đương (schema 17 bảng không có cột mode — full-length là attempt có cả `reading_score` và `math_score`, sectional là attempt chỉ có một trong hai, `total_score` NULL) |
| Phân rã correct/wrong/omitted theo domain, skill, difficulty; weak skills; score distribution | `:215-444` (đặc biệt `:337-392`) | R2.Q6, R4.Q7, R4.Q8; `mistakeCountsBySkill` + `accuracyByDomainSkill` (R4) |
| Study heatmap theo giờ + trend tuần + ngày hoạt động (dịch GMT+7) | `:293-426` | Chưa có R?.Q? tương ứng; lưu ý heatmap hiện dùng `startedAt` (`:115`) và múi giờ GMT+7 (`:46`, `:295-307`), lệch với quy ước streak = ngày UTC của `submittedAt` |
| `SkillMasteryCalculator.analyze(weightedAnswers)` | `:444` | Chưa có SQL tương ứng trong R1–R4 (thuật toán mastery ở tầng domain) |

### ResultService (`lib/application/services/ResultService.ts`)

| Vùng in-memory | File:line | SQL / hàm thuần tương ứng |
|---|---|---|
| Lấy attempt, test, toàn bộ question của test | `:75`, `:83`, `:88` | R2.Q4 (chấm + tổng hợp điểm một attempt) |
| Phân tích một attempt: section×module, domain×skill, difficulty (correct/wrong/omitted) | `:97-230` | R2.Q6; hàm thuần `accuracyByDomainSkill` (R4) |
| Danh sách kết quả đã nộp của một user + map tên test | `:232-254` | R2.Q5; `scoreAttempt` (R2) cho phần đếm đúng/sai |

### ErrorLogService (`lib/application/services/ErrorLogService.ts`)

| Vùng in-memory | File:line | SQL / hàm thuần tương ứng |
|---|---|---|
| Lấy entry theo user rồi tải question/test để hiển thị | `:31`, `:35`, `:42` | JOIN `attempt_answers → questions → test_sections/tests` |
| Lọc in-memory theo section/domain/skill của question | `:53-62` | `WHERE` trên `questions.section-agnostic` cột `domain`/`skill` + `test_sections.section_name` ở tầng query (hiện Mongo phải lọc sau khi tải vì filter nằm trên document question, không nằm trên entry) |
| Cập nhật reason/note/trạng thái, retry (chấm lại trong bộ nhớ) | `:80-100`, `:108-124` | R4.Q5 (gắn nhãn câu sai) / R4.Q6 (bỏ nhãn); việc chấm lại là logic ứng dụng (`question.isCorrect`) — phía SQL chỉ lưu `is_correct` đã chấm (R2.Q2/Q3/Q4) |

## 4. Hàm thuần trong `manualQueries.ts` ↔ SQL

| Hàm (`lib/database/manualQueries.ts`) | Nhóm | SQL tương ứng | Ghi chú khác biệt cần biết |
|---|---|---|---|
| `questionsInSectionOrder(testQuestions, questions, sectionId)` | R1 | R1.Q2 | Thứ tự chuẩn là `position` trong `test_questions`, không phải sort theo `module, _id` như `MongoQuestionRepository.ts:77` |
| `moveQuestionPosition(list, sectionId, questionId, newPosition)` | R1 | R1.Q5 | Cả hai đều chỉ hoán đổi 2 `position`, **không tạo test/question mới**. SQL cần transaction 2 bước vì `UQ(test_section_id, position)` không `DEFERRABLE`; bản TS trả list mới và ném lỗi khi trùng position/sai section/không có vị trí đích; bản SQL chặn bằng ràng buộc + bước đẩy offset |
| `scoreAttempt(answers, questionsById)` | R2 | R2.Q4 (đếm đúng theo section) | Hàm này chỉ đếm correct/total theo section; công thức scaled 200–800 nằm ở R2.Q4 và ở các strategy hiện tại của app |
| `submittedDaysByUser(attempts)` | R2 | Đầu vào của R4.Q1/Q2 (`submitted_at::date` phân biệt) | Chỉ tính attempt có `submitted_at != null`; nhiều attempt cùng ngày gộp một ngày (UTC) |
| `computeStreaks(days)` | R4 | R4.Q1/Q2 (gaps-and-islands) | Streak **không lưu trữ** ở cả hai bản. Khác biệt: SQL R4.Q1–Q4 đặt `current_streak = 0` nếu ngày hoạt động cuối < `CURRENT_DATE - 1`; hàm thuần không có đồng hồ nên `current` = chuỗi liên tiếp kết thúc ở `lastActivity` — muốn khớp 100% với SQL thì tầng gọi phải tự áp điều kiện recency |
| `leaderboard(users, attempts)` | R4 | R4.Q3 (toàn hệ thống), R4.Q4 (trong lớp) | Thứ tự: `bestScore desc, currentStreak desc, completedAttempts desc`, rank **DENSE**. SQL dùng `DENSE_RANK()` và trả `best_score = NULL` cho user 0 attempt; bản TS trả `0` để tiện hiển thị. R4.Q4 (theo lớp) = gọi hàm này với `users` đã lọc theo thành viên lớp qua `group_memberships` |
| `mistakeCountsBySkill(answers, questions, topN)` | R4 | R4.Q8 (3 skill sai nhiều nhất của lớp) | Bản TS tính trên mọi answer được truyền vào; R4.Q8 giới hạn trong lớp + test được giao |
| `accuracyByDomainSkill(answers, questions)` | R4 | R2.Q6 (một attempt), R4.Q7 (một lớp) | Omitted (answer rỗng) tách riêng khỏi wrong — khớp cách tính của StatisticsService/ResultService |

Quyết định chung đã thống nhất: **R1** Exam & Question Bank · **R2** Attempts &
Scoring · **R3** Users/Classrooms · **R4** Personalization & Analytics.
Streak luôn dẫn xuất từ các ngày `submittedAt` phân biệt; leaderboard xếp theo
`bestScore desc → currentStreak desc → completedAttempts desc` với rank DENSE.

## 5. Dữ liệu kiểm thử cục bộ (`scripts/generate-large-dataset.ts`)

- Sinh deterministic bằng PRNG tự cài có seed (`mulberry32`); cùng tham số luôn
  cho file giống hệt từng byte. Không dùng `Math.random`, không đọc dữ liệu prod.
- Nội dung câu hỏi/đề là mẫu tự viết ngắn gọn; chỉ mượn tên domain/skill ngắn hợp lệ
  theo cấu trúc 2 test / 196 câu của `data/prod-sample-tests.json` (không nhúng dữ liệu đó).
- Chạy: `npx tsx scripts/generate-large-dataset.ts --users 1000 --attempts-per-user 20 --seed 42 --out data/local-large`
- Xuất `dataset.sql` (INSERT đúng 17 bảng trong `database/schema.sql`, đúng thứ tự FK,
  dòng đầu ghi `LOCAL ONLY — DO NOT COMMIT`) và `dataset.json` (cùng dữ liệu dạng rows).
- Thư mục đích mặc định `data/local-large/` và `*.local.sql` đã được gitignore;
  **dữ liệu sinh ra chỉ ở local, tuyệt đối không commit** (kể cả không commit dữ liệu lấy từ DB prod).
- Kiểm chứng đã chạy ở quy mô nhỏ (`--users 20 --attempts-per-user 3 --seed 42`):
  sinh 6.451 dòng / 17 bảng, `git status --short` không hiện `data/local-large/`,
  chạy lại cùng seed cho hash giống hệt, kiểm tra FK/unique/score bằng script tay đều đạt,
  sau đó đã xoá thư mục dữ liệu (repo chỉ giữ lại script).

## 6. Lộ trình thay thế (khi muốn chuyển app sang SQL thật)

1. Triển khai các repository SQL đằng sau đúng các port `I*Repository`
   (`lib/application/ports/repositories/*`), giữ nguyên chữ ký `findByUserId`,
   `findByTestId`… để service không phải đổi.
2. Thay các vòng lặp tính trong StatisticsService/ResultService bằng R2.Q5/Q6,
   R4.Q7/Q8 (hoặc giữ logic đã kiểm chứng ở `manualQueries.ts` nếu muốn thuần TS).
3. Bổ sung bảng/đường truy vấn cho vocab (`MongoVocab*Repository`) và cho
   error-log tổng hợp theo (user, question) nếu cần tương đương 1-1 với Mongo hiện tại.
4. Chốt các khác biệt đã ghi ở §3–§4 (múi giờ heatmap GMT+7 theo `startedAt`
   vs streak UTC theo `submittedAt`; recency của `current_streak` trong SQL;
   `best_score` NULL vs 0) trước khi cắt đổi dữ liệu thật.
