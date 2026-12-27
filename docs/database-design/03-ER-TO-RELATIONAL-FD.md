# Ánh xạ ER khái niệm → Relational, phụ thuộc hàm (FD) và chuẩn hoá

Tài liệu này ánh xạ ER khái niệm Chen trong `02-CONCEPTUAL-ER.md` sang lược đồ quan hệ vật lý, nêu FD chính và luận chứng 1NF/2NF/3NF cho từng bảng.

**Nguồn sự thật là `database/schema.sql`** (PostgreSQL). Mọi tên cột, PK/FK/UQ/CHECK dưới đây được viết theo đúng file đó (sau thay đổi composite FK của `attempt_answers`); chỗ nào docs cũ từng bịa cột không tồn tại (`join_code`, `mode` trên `tests`, `started_at`/`status` trên `test_attempts`, `is_omitted`/`spr_value`…) đều đã bỏ.

**Phạm vi 17 bảng:** 17 bảng vật lý của deliverable SQL này là đủ cho lõi user/role/classroom/test/question/attempt/answer/label. **VocabDeck/VocabCard/CardReview đã bị loại khỏi phạm vi** (không có bảng SQL, không còn trong UI demo — chỉ còn trong `lib/domain/vocab` như ví dụ OOP). Tương tự, "error-log" khử trùng/tự-resolve là hành vi tầng ứng dụng của demo, không có bảng riêng trong 17 bảng; trong lược đồ SQL, phần gắn nhãn lỗi qua `user_review_reasons` + `attempt_answer_reasons` (R4.Q5/Q6) là BR15. Streak không có bảng riêng (BR16, mục 4 dưới đây). Sai loại câu hỏi (MCQ nhận text_answer, SPR nhận option...) bị chặn bằng trigger `enforce_question_type_consistency()` trong `schema.sql`.

## 1. Danh sách 17 bảng vật lý (khớp `schema.sql`)

`id` ở các bảng có surrogate key là `uuid PRIMARY KEY DEFAULT gen_random_uuid()` trừ khi ghi khác.

| # | Bảng | Cột (đúng trong `schema.sql`) | PK | UQ / unique index / CHECK chính |
| --- | --- | --- | --- | --- |
| 1 | `profiles` | `id, username, display_name, email, password_hash, created_at, updated_at` | `id` | unique index biểu thức `(LOWER(username))` mọi dòng; `(LOWER(email)) WHERE email IS NOT NULL` |
| 2 | `roles` | `id, name, created_at` | `id` | `name UNIQUE`, `CHECK name IN ('student','teacher','admin')` |
| 3 | `user_roles` | `user_id, role_id, assigned_at` | `(user_id, role_id)` | FK `user_id→profiles(id)`, `role_id→roles(id)` |
| 4 | `teacher_groups` | `id, teacher_id, name, created_at` | `id` | FK `teacher_id→profiles(id)` |
| 5 | `group_memberships` | `group_id, user_id, joined_at` | `(group_id, user_id)` | FK → `teacher_groups(id)`, → `profiles(id)` |
| 6 | `tests` | `id, title, description, owner_user_id, status, visibility, created_at, updated_at` | `id` | FK `owner_user_id→profiles(id)` (nullable); `CHECK status IN ('draft','published','archived')` mặc định `'draft'`; `CHECK visibility IN ('public','private')` mặc định `'public'` |
| 7 | `test_group_assignments` | `id, group_id, test_id, due_date, assigned_by_user_id, created_at` | `id` | `UQ(group_id, test_id)`; FK → `teacher_groups`, → `tests`, `assigned_by_user_id→profiles(id)` (nullable) |
| 8 | `test_sections` | `id, test_id, section_name, module_number, time_limit_minutes, created_at` | `id` | `UQ(test_id, section_name, module_number)`; `UQ(id, test_id)` (đích composite FK); `CHECK section_name IN ('READING_WRITING','MATH')`, `module_number>0`, `time_limit_minutes>0`; FK `test_id→tests(id)` |
| 9 | `questions` | `id, question_type, question_text, passage, explanation, difficulty, points, domain, skill, created_at, updated_at` | `id` | `CHECK question_type IN ('MCQ','SPR')`; `CHECK difficulty IN ('easy','medium','hard')` mặc định `'medium'`; `CHECK points>=0` mặc định `1`. **Không có `section_id`, không có `position`** |
| 10 | `test_questions` | `test_section_id, question_id, position, created_at` | `(test_section_id, question_id)` | `UQ(test_section_id, position)`; `CHECK position>0`; FK → `test_sections(id)`, → `questions(id)` |
| 11 | `question_options` | `id, question_id, option_code, option_text, display_order` | `id` | `UQ(question_id, option_code)`; `UQ(question_id, id)` (đích composite FK); `CHECK display_order>0`; FK `question_id→questions(id)` |
| 12 | `question_correct_options` | `question_id, option_id` | `question_id` | composite FK `(question_id, option_id)→question_options(question_id, id)`; FK `question_id→questions(id)` |
| 13 | `question_spr_accepted_answers` | `id, question_id, accepted_answer, created_at` | `id` | `UQ(question_id, accepted_answer)`; FK `question_id→questions(id)` |
| 14 | `test_attempts` | `id, user_id, test_id, submitted_at, total_score, reading_score, math_score, created_at` | `id` | `UQ(id, test_id)` (đích composite FK); CHECK điểm (nullable): total 400–1600, reading/math 200–800, và `total = reading + math` khi cả ba không NULL; FK `user_id→profiles(id)`, `test_id→tests(id)`. **Không có `status`, không có `started_at`, không có cột streak** — `submitted_at IS NULL` = đang làm dở |
| 15 | `attempt_answers` | `id, attempt_id, test_id, test_section_id, question_id, selected_option_id, text_answer, is_correct, created_at` (đúng thứ tự này trong `schema.sql`) | `id` | `UQ(attempt_id, question_id)`; CHECK loại trừ `selected_option_id IS NULL OR text_answer IS NULL`; CHECK `is_correct IS NULL OR có đáp án`; FK `question_id→questions(id)` + 4 composite FK (mục 2). **Không có `is_omitted`, không có `spr_value`** — omitted = cả `selected_option_id` lẫn `text_answer` đều NULL |
| 16 | `user_review_reasons` | `id, user_id, label, created_at` | `id` | `UQ(user_id, label)`; FK `user_id→profiles(id)` |
| 17 | `attempt_answer_reasons` | `attempt_answer_id, reason_id, created_at` | `attempt_answer_id` | FK → `attempt_answers(id)`, `reason_id→user_review_reasons(id)` |

**Điểm then chốt về `position`:** `questions` không còn `section_id`/`position`. Thứ tự câu nằm ở `test_questions(test_section_id, question_id, position)` — đúng khái niệm "`position` là thuộc tính của quan hệ *contains*" (BR04): cùng một `question_id` xuất hiện trong nhiều section với position khác nhau là bình thường; trong một section không trùng position.

## 2. Composite FK — thi hành BR10 + BR11 ở tầng vật lý

BR12 cũ (answer-choice ownership) bị loại khỏi danh sách BR riêng vì nó là hệ quả thi hành của BR10+BR11 bằng composite FK thật (không phải ghi chú ứng dụng):

| Composite FK trên `attempt_answers` | Đích | BR được thi hành | ON DELETE |
| --- | --- | --- | --- |
| `(attempt_id, test_id)` | `test_attempts(id, test_id)` — cần `UQ(id, test_id)` mới thêm ở `test_attempts` | Đáp án thuộc đúng attempt của đúng test của attempt đó | **CASCADE** — đáp án thuộc sở hữu của attempt (xoá attempt đang làm dở thì đáp án đi theo, xem R2.Q7) |
| `(test_section_id, test_id)` | `test_sections(id, test_id)` — cần `UQ(id, test_id)` mới thêm ở `test_sections` | Section phải thuộc đúng test của attempt (BR11) | **RESTRICT** — lịch sử không được mất khi section bị gỡ |
| `(test_section_id, question_id)` | `test_questions(test_section_id, question_id)` | Question phải nằm trong section đó của đề (BR11): cấm trả lời câu ngoài đề | **RESTRICT** — không xoá liên kết câu-trong-module mà lịch sử đang tham chiếu tới |
| `(question_id, selected_option_id)` | `question_options(question_id, id)` | Lựa chọn phải thuộc đúng câu được hỏi (BR10) | **RESTRICT** |
| `question_id → questions(id)` (FK đơn giữ nguyên) | `questions(id)` | — | **RESTRICT** (như cũ) |

Hệ quả: INSERT một `attempt_answers` với `question_id` thuộc section khác test của attempt, hoặc với `test_section_id` sai, đều **FAIL ngay ở tầng schema** — đây chính là test âm tính bắt buộc đã chạy kiểm chứng trên PostgreSQL tạm (xem báo cáo của lượt sửa này). `test_id`/`test_section_id` trong `attempt_answers` là cột suy ra nhưng bị cả bốn FK trên khoá chặt nên không thể lệch khỏi attempt/section thật — các query ghi đáp án (R2.Q2/Q3) suy ra hai cột này từ `test_attempts`/`test_questions` thay vì tin literal tuỳ tiện.

`question_correct_options` cũng dùng composite FK `(question_id, option_id)→question_options(question_id, id)`, bảo đảm một correct option luôn là Option của chính câu đó.

**Quy ước ON DELETE chung** (ghi trong comment đầu `schema.sql`): `CASCADE` cho dữ liệu con thuộc sở hữu hoàn toàn; `RESTRICT` cho lịch sử (`test_attempts→tests`, `attempt_answers→questions/test_sections/test_questions/question_options`); `SET NULL` cho sở hữu mềm (`tests.owner_user_id`, `test_group_assignments.assigned_by_user_id`). Riêng nhánh `attempt_answers→test_attempts` là CASCADE như bảng trên.

## 3. FD chính và chuẩn hoá theo từng bảng

Ký hiệu: `X → Y` là FD; ghi chú 1NF/2NF/3NF ngắn gọn. Mọi bảng đều có thuộc tính nguyên tử (giá trị đa trị tách thành bảng con) nên đạt 1NF; luận chứng 2NF/3NF tập trung vào PK ghép và phụ thuộc bắc cầu. Lưu ý có chủ đích: vài UQ dạng `(id, test_id)` / `(question_id, id)` là **superkey không tối tiểu** được thêm chỉ làm đích cho composite FK (mục 2) — chúng không phải candidate key tối tiểu và không được liệt kê như vậy bên dưới.

### 3.1 `profiles(id, username, display_name, email, password_hash, created_at, updated_at)`
- FD: `id → username, display_name, email, password_hash, created_at, updated_at`.
- Unique thật: unique index biểu thức `LOWER(username)` (mọi dòng) ⇒ `LOWER(username) → id`; unique index biểu thức một phần `LOWER(email) WHERE email IS NOT NULL` ⇒ với các dòng có email, `LOWER(email) → id`. Đây là unique trên biểu thức của cột, không phải candidate key dạng cột trần.
- Candidate keys: `{id}` là candidate key dạng cột tối tiểu duy nhất.
- 1NF: nguyên tử. 2NF/3NF: PK đơn nên không có partial dependency; non-key thuộc tính phụ thuộc trực tiếp vào `id`. Đạt 3NF.

### 3.2 `roles(id, name, created_at)`
- FD: `id → name, created_at`; `name → id, created_at` (do `name UNIQUE`).
- Candidate keys: `{id}`, `{name}` — đều tối tiểu. CHECK giới hạn `name` ∈ {student, teacher, admin}.
- PK đơn/`name` đơn → không partial dependency. Đạt 3NF.

### 3.3 `user_roles(user_id, role_id, assigned_at)`
- FD: `(user_id, role_id) → assigned_at`. FK: `user_id→profiles(id)`, `role_id→roles(id)`.
- Candidate key: `{(user_id, role_id)}` (PK); bỏ một thành phần thì mất tính duy nhất của cặp gán role.
- 1NF nguyên tử. 2NF: `assigned_at` phụ thuộc **toàn bộ** PK, không phụ thuộc một phần vào riêng `user_id` hay riêng `role_id`. 3NF: không transitive dependency. Đạt 3NF. (Đúng cấu trúc quan hệ nhiều–nhiều *has-role*, BR02.)

### 3.4 `teacher_groups(id, teacher_id, name, created_at)`
- FD: `id → teacher_id, name, created_at`. FK `teacher_id→profiles(id)`.
- Candidate key: `{id}`. **Không có `join_code`** — ghi danh học sinh do teacher quản lý ở tầng ứng dụng (`group_memberships`, R3.Q4), schema không cấp mã tham gia.
- PK đơn → không partial dependency; thuộc tính phi khóa không phụ thuộc bắc cầu qua khóa khác. Đạt 3NF.

### 3.5 `group_memberships(group_id, user_id, joined_at)`
- FD: `(group_id, user_id) → joined_at`. FK → `teacher_groups(id)`, `profiles(id)`.
- Candidate key: `{(group_id, user_id)}` — tối tiểu: bỏ một phía thì cặp lớp–học sinh không còn xác định.
- 2NF: `joined_at` là mốc của đúng cặp (lớp, học sinh), phụ thuộc cả hai thành phần PK, không phụ thuộc một phần. 3NF: không transitive. Đạt 3NF.

### 3.6 `tests(id, title, description, owner_user_id, status, created_at, updated_at)`
- FD: `id → title, description, owner_user_id, status, created_at, updated_at`. FK `owner_user_id→profiles(id)` ON DELETE SET NULL (nullable).
- Candidate key: `{id}`. **Không có cột `mode`** — "full-length/sectional" là cách hiểu nghiệp vụ từ số section (BR05), không phải cột; `status` ∈ {draft, published, archived}.
- PK đơn → 2NF/3NF đạt; mọi thuộc tính là mô tả của chính Test, không có `position` ở đây (BR03).

### 3.7 `test_group_assignments(id, group_id, test_id, due_date, assigned_by_user_id, created_at)`
- FD: `id → group_id, test_id, due_date, assigned_by_user_id, created_at`; `(group_id, test_id) → id, due_date, assigned_by_user_id, created_at` (do `UQ(group_id, test_id)`).
- Candidate keys: `{id}`, `{(group_id, test_id)}` — đều tối tiểu: `due_date` là thuộc tính của quan hệ *assigned* (một cặp lớp–test một hạn nộp), không xác định được từ riêng một phía.
- 2NF: không partial dependency — cả hai candidate key đều xác định mọi thuộc tính, `due_date` phụ thuộc toàn cặp. 3NF: không có thuộc tính phi khóa nào phụ thuộc qua một khóa khác ngoài candidate key. Đạt 3NF. (Schema chỉ lưu `due_date` và không chặn nộp muộn; R4.Q7 đo tỉ lệ đúng hạn, xem BR13.)

### 3.8 `test_sections(id, test_id, section_name, module_number, time_limit_minutes, created_at)`
- FD: `id → test_id, section_name, module_number, time_limit_minutes, created_at`; `(test_id, section_name, module_number) → id, time_limit_minutes, created_at` (do UQ).
- Candidate keys tối tiểu: `{id}`, `{(test_id, section_name, module_number)}`. Ngoài ra `UQ(id, test_id)` là superkey không tối tiểu, thêm làm đích composite FK từ `attempt_answers` (mục 2) — không tính là candidate key.
- CHECK: `section_name` ∈ {READING_WRITING, MATH}, `module_number>0`, `time_limit_minutes>0`. PK đơn của candidate key `{id}` nên không partial dependency; FK `test_id` không tạo transitive dependency vì không thuộc tính phi khóa nào của bảng này phụ thuộc qua `test_id` ngoài candidate key thứ hai (mà chính nó đã là khóa). Đạt 3NF xét theo hai candidate key tối tiểu.

### 3.9 `questions(id, question_type, question_text, passage, explanation, difficulty, points, domain, skill, created_at, updated_at)`
- FD: `id → question_type, question_text, passage, explanation, difficulty, points, domain, skill, created_at, updated_at`.
- Candidate key: `{id}`. **Không còn `section_id`/`position`** nên một Question dùng lại ở nhiều section mà không lặp dòng hay mâu thuẫn cập nhật. `question_type` phân biệt MCQ/SPR (BR06, disjoint/total: CHECK trên `question_type` cộng trigger `enforce_question_type_consistency()` chặn sai loại ở tầng DB — thêm Option/correct option cho SPR hay accepted answer cho MCQ đều bị chặn).
- FD nghiệp vụ trên dữ liệu hiện tại: `skill → domain` — cả 22 kỹ năng trong bộ sinh dữ liệu (`DOMAIN_SKILLS` trong `scripts/generate-large-dataset.ts`) mỗi kỹ năng chỉ thuộc một domain, dù schema không khai báo FD này thành ràng buộc.
- PK đơn nên không có partial dependency (đạt 2NF), nhưng `domain` là thuộc tính phi khóa phụ thuộc bắc cầu qua `skill` (`id → skill → domain`) nên xét nghiêm ngặt thì chưa đạt 3NF. Nhóm giữ dư thừa có chủ đích: lọc và báo cáo theo domain+skill (R1.Q7, R4.Q6) không cần bảng tra cứu `skill → domain` riêng. Đây là một trong ba bảng chưa đạt 3NF nghiêm ngặt (mục 5).

### 3.10 `test_questions(test_section_id, question_id, position, created_at)` — candidate key tối tiểu
- FD: `(test_section_id, question_id) → position, created_at`; `(test_section_id, position) → question_id, created_at` (do UQ, và `question_id` xác định lại chính dòng đó).
- Candidate keys: `{(test_section_id, question_id)}` (PK) và `{(test_section_id, position)}` — **cả hai đều tối tiểu**:
  - `(test_section_id, question_id)`: bỏ `test_section_id` thì một question xuất hiện ở nhiều section khác nhau, không xác định được position; bỏ `question_id` thì một section chứa nhiều question. Không dư thừa.
  - `(test_section_id, position)`: bỏ `test_section_id`, position trùng nhau giữa các section khác nhau nên không xác định question; bỏ `position`, một section có nhiều question.
- 1NF: nguyên tử. 2NF: thuộc tính phi khóa (`position`, `created_at`) phụ thuộc vào **toàn bộ** PK (không phụ thuộc riêng một thành phần) → đạt 2NF. 3NF: không transitive dependency; FD thứ hai `(test_section_id, position) → question_id` có vế trái là candidate key nên không vi phạm 3NF. **Đạt 3NF.** Đây là bảng vật lý của quan hệ *contains* có thuộc tính `position` ở ER khái niệm (BR04).

### 3.11 `question_options(id, question_id, option_code, option_text, display_order)`
- FD: `id → question_id, option_code, option_text, display_order`; `(question_id, option_code) → id, option_text, display_order` (do UQ).
- Candidate keys tối tiểu: `{id}`, `{(question_id, option_code)}` — `option_text` mô tả đúng cặp (câu, mã phương án) qua candidate key thứ hai và đúng lựa chọn qua `id`, không phụ thuộc riêng `question_id`. `UQ(question_id, id)` là superkey không tối tiểu làm đích composite FK (BR10).
- 2NF/3NF theo hai candidate key tối tiểu: mọi FD không suy diễn đều có vế trái là candidate key. Đạt 3NF.

### 3.12 `question_correct_options(question_id, option_id)`
- FD: `question_id → option_id`. PK là `question_id` đơn; composite FK `(question_id, option_id)→question_options(question_id, id)` bảo đảm correct option thuộc đúng câu (BR07).
- Bảng toàn khóa (không cột phi khóa): đạt 1NF/2NF/3NF hiển nhiên.

### 3.13 `question_spr_accepted_answers(id, question_id, accepted_answer, created_at)`
- FD: `id → question_id, accepted_answer, created_at`; `(question_id, accepted_answer) → id, created_at` (do UQ).
- Candidate keys: `{id}`, `{(question_id, accepted_answer)}` — đều tối tiểu.
- Một AcceptedAnswer chỉ có nghĩa trong một SPR (BR08); giá trị lưu dạng text gốc (`'0.5'`, `'1/2'`…), việc chuẩn hoá so **giá trị số** diễn ra lúc chấm bằng biểu thức SQL thuần trong R2.Q4 (phân số a/b, b≠0 → a::numeric/b::numeric; thập phân/nguyên → ::numeric; còn lại không khớp) — không lưu dạng đã chuẩn hoá vào bảng này.
- Mọi FD qua candidate key: đạt 3NF.

### 3.14 `test_attempts(id, user_id, test_id, submitted_at, total_score, reading_score, math_score, created_at)`
- FD: `id → user_id, test_id, submitted_at, total_score, reading_score, math_score, created_at`.
- Candidate key tối tiểu: `{id}`. `UQ(id, test_id)` là superkey không tối tiểu làm đích composite FK từ `attempt_answers` (mục 2).
- Không có `status`/`started_at`: đang làm dở ⟺ `submitted_at IS NULL`; điểm (khi đã chấm) tuân CHECK 200–800/section, 400–1600 total, `total = reading + math`. Điểm là kết quả đã tính tại lúc nộp (BR12) — kết quả bất biến sau nộp nên lưu, không phải thuộc tính suy ra sống.
- PK đơn nên không partial dependency (đạt 2NF). Nhưng khi cả ba cột điểm đều có giá trị, `total_score = reading_score + math_score` (CHECK trong schema) nên `total_score` phụ thuộc bắc cầu qua hai cột điểm thành phần — đây là transitive dependency, xét nghiêm ngặt thì chưa đạt 3NF. Nhóm giữ dư thừa có chủ đích: điểm tổng là kết quả đã tính tại lúc nộp (BR12), lưu sẵn để truy vấn lịch sử/leaderboard không phải tính lại, và CHECK `total = reading + math` bảo đảm ba cột không lệch nhau. Đây là một trong ba bảng chưa đạt 3NF nghiêm ngặt (mục 5). `submitted_at` là nền cho streak suy ra (mục 4). **Không có cột streak.**

### 3.15 `attempt_answers(id, attempt_id, test_id, test_section_id, question_id, selected_option_id, text_answer, is_correct, created_at)`
- FD: `id → attempt_id, test_id, test_section_id, question_id, selected_option_id, text_answer, is_correct, created_at`; `(attempt_id, question_id) → id, test_id, test_section_id, selected_option_id, text_answer, is_correct, created_at` (do UQ).
- Candidate keys: `{id}`, `{(attempt_id, question_id)}` — đều tối tiểu.
- `is_correct` là kết quả chấm tại lúc nộp (bất biến, như điểm trong 3.14); NULL = chưa chấm. MCQ dùng `selected_option_id`, SPR dùng `text_answer` (CHECK loại trừ, cả hai NULL = omitted) — không có cột `is_omitted` riêng.
- Redundancy có kiểm soát (nêu thẳng thay vì giấu): `test_id` được xác định bởi `attempt_id` (qua `test_attempts`) và `test_section_id` bởi `(attempt_id, question_id)` — hai cột này được đưa vào là đích bắt buộc để bốn composite FK ở mục 2 thi hành BR11/BR10 tại schema, và bị chính các FK đó khoá chặt nên không thể lệch, không tạo dị thường cập nhật trong thực tế (UPDATE attempt/section/test_questions trái phép cũng bị các FK này chặn). Đây là đánh đổi thừa-dữ liệu-có-chủ-đích giống `UQ(question_id, id)` ở 3.11, được ghi rõ ở đây; ngoài hai cột đích FK đó, không thuộc tính phi khóa nào phụ thuộc bắc cầu qua khóa khác. Xét nghiêm ngặt theo candidate key tối thiểu `(attempt_id, question_id)`: `test_id` chỉ phụ thuộc `attempt_id` — một phần của khóa — nên đây là partial dependency, bảng chưa đạt 2NF (và do đó chưa đạt 3NF) theo nghĩa nghiêm ngặt. Đây là một trong ba bảng chưa đạt 3NF nghiêm ngặt (mục 5); phần dư thừa được bốn composite FK khóa chặt nên không tạo dị thường cập nhật trong thực tế.

### 3.16 `user_review_reasons(id, user_id, label, created_at)`
- FD: `id → user_id, label, created_at`; `(user_id, label) → id, created_at` (do UQ).
- Candidate keys: `{id}`, `{(user_id, label)}` — tối tiểu: nhãn "Careless" của user A và user B là hai nhãn khác nhau, nên cần cả hai thành phần.
- Bảng này là kho nhãn tự đặt của từng học sinh (neo theo user), **không** neo theo question và không chứa `note`/`resolved_at`: trạng thái resolved của error-log là derived/app-level (BR15/BR16), không phải cột ở đây.
- Mọi FD qua candidate key, không partial/transitive dependency: đạt 3NF. Việc chỉ gắn nhãn cho câu sai/omitted thi hành ở truy vấn R4.Q5 (câu đúng bị chặn), không biểu diễn bằng FK thuần.

### 3.17 `attempt_answer_reasons(attempt_answer_id, reason_id, created_at)`
- FD: `attempt_answer_id → reason_id, created_at`. PK là `attempt_answer_id` đơn.
- Candidate key: `{attempt_answer_id}` — một attempt_answer mang tối đa một nhãn (PK tự chặn gắn trùng; R4.Q5 dùng thêm ON CONFLICT DO NOTHING cho no-op idempotent).
- Bảng toàn khóa theo PK đơn: đạt 1NF/2NF/3NF. Phân biệt với 3.16: bảng này neo nhãn ở mức attempt–answer cụ thể (lịch sử gắn nhãn), bảng 3.16 là kho nhãn theo user — mức khái niệm chúng đều là MistakeLabel gắn vào AttemptAnswer (BR15), tầng vật lý tách hai neo vì hai cách truy vấn khác nhau (kho nhãn của user vs. lịch sử theo lần làm), không phải "bảng tách 1-1 vì hiệu năng" ở mức khái niệm.

## 4. Streak suy ra — không có bảng `user_streaks`

Theo BR16, streak không được lưu thành bảng riêng. Từ `test_attempts` lấy các ngày nộp **phân biệt** (`(submitted_at AT TIME ZONE 'UTC')::date` — UTC tường minh để không phụ thuộc TimeZone của phiên), sắp xếp tăng dần, rồi dùng truy vấn gaps-and-islands (trừ số thứ tự dòng khỏi ngày → nhóm các ngày liên tiếp thành đảo; chuỗi hiện tại chỉ tính khi ngày nộp gần nhất là hôm nay/hôm qua theo UTC; `longest` là kích thước đảo lớn nhất). Cài đặt đầy đủ: R4.Q1 (một user), R4.Q2 (mọi học sinh), R4.Q3/Q4 (leaderboard). Hệ quả: thêm một ngày nộp bài là tự động tính lại đúng (xem kịch bản thử ở cuối `01-BUSINESS-AND-BR.md`), không có dòng streak để đồng bộ.

Ví dụ dạng truy vấn (Postgres, rút gọn từ R4.Q1):

```sql
-- Các đảo ngày liên tiếp của một user
WITH days AS (
  SELECT DISTINCT submitted_at::date AS d
  FROM test_attempts
  WHERE user_id = :user_id AND submitted_at IS NOT NULL
),
islands AS (
  SELECT d,
         d - (ROW_NUMBER() OVER (ORDER BY d))::int AS grp
  FROM days
)
SELECT COUNT(*)          AS current_streak_candidate,
       MAX(d)            AS last_day
FROM islands
GROUP BY grp
ORDER BY last_day DESC;
-- current streak = kích thước đảo chứa ngày gần nhất (nếu chưa đứt quá 1 ngày);
-- longest = MAX(kích thước mọi đảo)
```

## 5. Kết luận chuẩn hoá

**14 bảng đạt 3NF. Ba bảng `attempt_answers`, `test_attempts`, `questions` giữ dư thừa có chủ đích** (giống slide 13, slide 31 và báo cáo):

- Cả 17 bảng đều ở 1NF (thuộc tính nguyên tử, đa trị tách bảng).
- 16 bảng đạt 2NF (không partial dependency trên PK ghép — kiểm chứng nặng nhất ở `test_questions`, `question_options`, `group_memberships`, `test_group_assignments`). Ngoại lệ duy nhất: `attempt_answers` (3.15) — `test_id` chỉ phụ thuộc một phần của candidate key `(attempt_id, question_id)` do vai trò đích của bốn composite FK.
- 14 bảng đạt 3NF (không transitive dependency ngoài các superkey đích-FK không tối thiểu đã nêu rõ ở 3.8/3.11/3.14/3.15: `UQ(id,test_id)`, `UQ(question_id,id)` — chúng không phải candidate key nên không tính). Ba ngoại lệ có chủ đích: `questions` (3.9, FD nghiệp vụ `skill → domain`), `test_attempts` (3.14, `total_score = reading_score + math_score`), `attempt_answers` (3.15, hai cột đích composite FK). Cả ba đều được ràng buộc chặt (CHECK/FK) nên phần dư thừa không tạo dị thường cập nhật trong thực tế.
