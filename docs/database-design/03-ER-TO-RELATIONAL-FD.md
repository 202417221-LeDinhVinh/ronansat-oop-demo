# Ánh xạ ER khái niệm → Relational, phụ thuộc hàm (FD) và chuẩn hoá

Tài liệu này ánh xạ ER khái niệm Chen trong `02-CONCEPTUAL-ER.md` sang lược đồ quan hệ vật lý, nêu FD chính và luận chứng 1NF/2NF/3NF ngắn gọn cho từng bảng.

**Tổng số vẫn 17 bảng vật lý**, nhưng thành phần khác bản cũ: **bỏ `user_streaks`** (streak là giá trị suy ra, không phải bảng — BR19), **thêm `test_questions`** (nơi chứa `position`, xem dưới). Các thực thể VocabDeck/VocabCard/CardReview tồn tại ở mức khái niệm; module từ vựng triển khai vật lý theo cùng nguyên mẫu (deck 1-N card 1-N review) và không làm thay đổi kết luận ánh xạ của lõi test/attempt ở đây.

## 1. Danh sách 17 bảng vật lý

| # | Bảng | Vai trò | PK | Cột liên kết chính (FK) |
| --- | --- | --- | --- | --- |
| 1 | `profiles` | User | `user_id` | — (email unique) |
| 2 | `roles` | Role | `role_name` | — |
| 3 | `user_roles` | quan hệ *has-role* | (`user_id`, `role_name`) | `user_id → profiles`, `role_name → roles` |
| 4 | `teacher_groups` | Classroom | `group_id` | `teacher_user_id → profiles` |
| 5 | `group_memberships` | *has-member* | (`group_id`, `user_id`) | → `teacher_groups`, → `profiles` |
| 6 | `test_group_assignments` | *assigned* (+ deadline) | (`test_id`, `group_id`) | → `tests`, → `teacher_groups` |
| 7 | `tests` | Test | `test_id` | — |
| 8 | `test_sections` | TestSection/Module | `section_id` | `test_id → tests` |
| 9 | `questions` | Question (MCQ/SPR) | `question_id` | — (**không còn `section_id`/`position`**) |
| 10 | `test_questions` | quan hệ *contains* (+ thuộc tính `position`) | (`section_id`, `question_id`) | → `test_sections`, → `questions`; UQ (`section_id`, `position`) |
| 11 | `question_options` | Option | (`question_id`, `option_id`) | `question_id → questions` |
| 12 | `question_correct_options` | correct option của MCQ | (`question_id`, `option_id`) | → `question_options` (composite) |
| 13 | `question_spr_accepted_answers` | AcceptedAnswer của SPR | (`question_id`, `accepted_value`) | `question_id → questions` |
| 14 | `test_attempts` | TestAttempt | `attempt_id` | `user_id → profiles`, `test_id → tests` |
| 15 | `attempt_answers` | AttemptAnswer/response | `attempt_answer_id` | `attempt_id → test_attempts`, `question_id → questions`, `option_id → question_options` (nullable, SPR) |
| 16 | `user_review_reasons` | nhãn lỗi theo user–question | (`user_id`, `question_id`, `reason_code`) | → `profiles`, → `questions` |
| 17 | `attempt_answer_reasons` | MistakeLabel theo attempt–answer | (`attempt_answer_id`, `reason_code`) | → `attempt_answers` |

**Điểm then chốt so với bản cũ:** `questions` **không còn** `section_id` và `position`. Thứ tự câu hỏi chuyển vào `test_questions(section_id, question_id, position)` với `PK(section_id, question_id)` và `UQ(section_id, position)` — đúng khái niệm "`position` là thuộc tính của quan hệ *contains*" (BR04): cùng một `question_id` xuất hiện trong nhiều section với position khác nhau là bình thường; trong một section không trùng position.

## 2. Composite FK — thi hành BR10 + BR11 ở tầng vật lý

BR12 cũ (answer-choice ownership) bị loại khỏi danh sách BR riêng vì nó là hệ quả thi hành của BR10+BR11:

- **BR10:** `attempt_answers` tham chiếu Option bằng cặp (`question_id`, `option_id`) → composite FK tới `question_options(question_id, option_id)`. Database chặn việc ghi một lựa chọn thuộc câu khác vào attempt-answer của câu này.
- **BR11:** `attempt_answers` tham chiếu (`test_id`, `question_id`) qua `test_attempts` → composite FK tới `test_questions(section_id, question_id)` (kèm `test_id` từ `test_sections`): một câu chỉ trả lời được nếu nó nằm trong một section của đúng Test mà attempt đang làm.

`question_correct_options` cũng dùng composite FK tới `question_options`, bảo đảm một correct option luôn là Option của chính câu đó.

## 3. FD chính và chuẩn hoá theo từng bảng

Ký hiệu: `X → Y` là FD; ghi chú 1NF/2NF/3NF ngắn gọn. Mọi bảng đều có khóa nguyên tử (giá trị đa trị tách thành bảng con) nên đạt 1NF; luận chứng 2NF/3NF tập trung vào PK ghép và phụ thuộc bắc cầu.

### 3.1 `profiles(user_id, email, display_name, ...)`
- FD: `user_id → email, display_name, ...`; `email → user_id` (email unique).
- Candidate keys: `{user_id}`, `{email}` — đều tối tiểu.
- 1NF: thuộc tính nguyên tử. 2NF/3NF: PK đơn nên không có partial dependency; mọi thuộc tính phụ thuộc trực tiếp vào khóa định danh. Đạt 3NF.

### 3.2 `roles(role_name)`
- FD: `role_name → role_name` (bảng tham chiếu một cột); không thêm FD nào khác.
- Đạt 1NF/2NF/3NF hiển nhiên.

### 3.3 `user_roles(user_id, role_name)`
- FD: không có FD không suy diễn ngoài khóa (`user_id, role_name` tự nó).
- 1NF: nguyên tử. 2NF: PK gồm toàn bộ cột, không cột phi khóa nào phụ thuộc một phần. 3NF: không transitive dependency. Đạt 3NF. (Cấu trúc đúng cho quan hệ nhiều–nhiều *has-role*.)

### 3.4 `teacher_groups(group_id, teacher_user_id, name, join_code, ...)`
- FD: `group_id → teacher_user_id, name, join_code, ...`.
- PK đơn → không partial; thuộc tính phi khóa không phụ thuộc bắc cầu qua khóa khác. Đạt 3NF.

### 3.5 `group_memberships(group_id, user_id, joined_at)`
- FD: `(group_id, user_id) → joined_at`.
- 2NF: `joined_at` phụ thuộc **cả hai** thành phần PK (mốc tham gia của đúng cặp lớp–học sinh), không phụ thuộc một phần vào riêng `group_id` hay riêng `user_id`. 3NF: không transitive. Đạt 3NF.

### 3.6 `test_group_assignments(test_id, group_id, deadline)`
- FD: `(test_id, group_id) → deadline`.
- Như trên: `deadline` là thuộc tính của **quan hệ** *assigned* (một cặp test–lớp một hạn), phụ thuộc toàn PK. Đạt 2NF/3NF (PK ghép toàn phần, không cột phi khóa bắc cầu).

### 3.7 `tests(test_id, title, mode, ...)`
- FD: `test_id → title, mode, ...`.
- PK đơn; mọi thuộc tính là mô tả của chính Test. Không có `position` ở đây (BR03). Đạt 3NF.

### 3.8 `test_sections(section_id, test_id, name, section_order)`
- FD: `section_id → test_id, name, section_order`.
- PK đơn; `test_id` là FK thuộc đúng section này, không sinh transitive dependency vì không có thuộc tính phi khóa nào phụ thuộc qua `test_id` trong bảng này. Đạt 3NF.

### 3.9 `questions(question_id, kind, stem, passage, domain, skill, difficulty, explanation, ...)`
- FD: `question_id → kind, stem, passage, domain, skill, difficulty, explanation`.
- **Không còn `section_id`/`position`** nên một Question dùng lại ở nhiều section mà không lặp dòng hay mâu thuẫn cập nhật. `kind` phân biệt MCQ/SPR (BR06, disjoint/total thi hành ở tầng ràng buộc). PK đơn → đạt 2NF/3NF.

### 3.10 `test_questions(section_id, question_id, position)` — phân tích candidate key tối tiểu
- FD: `(section_id, question_id) → position`; `(section_id, position) → question_id` (do UQ).
- Candidate keys: `{(section_id, question_id)}` và `{(section_id, position)}` — **cả hai đều tối tiểu**:
  - `(section_id, question_id)`: bỏ `section_id` thì một question xuất hiện ở nhiều section khác nhau, không xác định được position; bỏ `question_id` thì một section chứa nhiều question. Không dư thừa.
  - `(section_id, position)`: bỏ `section_id`, position trùng nhau giữa các section khác nhau nên không xác định question; bỏ `position`, một section có nhiều question.
- 1NF: nguyên tử. 2NF: thuộc tính phi khóa duy nhất là `position`, phụ thuộc vào **toàn bộ** PK (không phụ thuộc riêng `section_id` hay riêng `question_id`) → đạt 2NF. 3NF: không có thuộc tính phi khóa nào khác nên không có transitive dependency; FD thứ hai `(section_id, position) → question_id` xuất phát từ UQ và không vi phạm 3NF vì `(section_id, position)` là candidate key. **Đạt 3NF (thực chất BCNF).** Đây chính là bảng vật lý của quan hệ *contains* có thuộc tính `position` ở ER khái niệm.

### 3.11 `question_options(question_id, option_id, label, content)`
- FD: `(question_id, option_id) → label, content`.
- 2NF: `label`/`content` mô tả đúng cặp (câu, phương án), không phụ thuộc riêng `question_id`. 3NF: không transitive. Đạt 3NF. PK ghép là trung tâm của composite FK cho BR10/BR11.

### 3.12 `question_correct_options(question_id, option_id)`
- Chỉ có PK ghép; không cột phi khóa. Composite FK → `question_options(question_id, option_id)` bảo đảm correct option thuộc đúng câu. Đạt 1NF/2NF/3NF hiển nhiên (bảng toàn khóa).

### 3.13 `question_spr_accepted_answers(question_id, accepted_value, ...)`
- FD: `(question_id, accepted_value) → ...` (nếu có thuộc tính mô tả thì phụ thuộc toàn cặp).
- Một AcceptedAnswer chỉ có nghĩa trong một SPR (BR08); giá trị lưu dạng chuẩn hoá của số để so tương đương (`0.5 = .5 = 1/2`) — hoặc lưu dạng số nguyên/phân số rút gọn. PK ghép, không partial/transitive dependency. Đạt 3NF.

### 3.14 `test_attempts(attempt_id, user_id, test_id, status, started_at, submitted_at, scaled_score, ...)`
- FD: `attempt_id → user_id, test_id, status, started_at, submitted_at, scaled_score`.
- `scaled_score` là kết quả **đã tính tại lúc nộp** (BR12) — kết quả bất biến sau nộp nên lưu để tránh tính lại, không phải thuộc tính suy ra sống. PK đơn → 2NF/3NF đạt. `submitted_at` là nền cho streak suy ra (mục 4).

### 3.15 `attempt_answers(attempt_answer_id, attempt_id, question_id, option_id, spr_value, is_omitted, is_correct, ...)`
- FD: `attempt_answer_id → attempt_id, question_id, option_id, spr_value, is_omitted, is_correct`.
- `is_correct` là kết quả chấm tại lúc nộp (bất biến, như `scaled_score`). Composite FK (mục 2) thi hành BR10/BR11. PK đơn → không partial dependency; không thuộc tính phi khóa nào phụ thuộc qua khóa khác ngoài attempt/question (đã tách quan hệ). Đạt 3NF. SPR dùng `spr_value`, MCQ dùng `option_id` (nullable theo loại câu, BR06).

### 3.16 `user_review_reasons(user_id, question_id, reason_code, note, resolved_at)`
- FD: `(user_id, question_id, reason_code) → note, resolved_at`.
- 2NF: ghi chú/trạng thái gắn với đúng bộ ba (user, câu, loại nhãn), không phụ thuộc một phần. 3NF: không transitive. Bảng này neo nhãn ở mức user–question (error log dedup, BR15/BR16); chỉ chứa nhãn cho câu sai/bỏ trống theo BR17 (thi hành ở tầng ứng dụng + ràng buộc với `attempt_answers` đã chấm).
- Phân biệt với `attempt_answer_reasons`: bảng 16 neo theo user–question để dedup error log; bảng 17 neo theo attempt–answer cụ thể. Đây không phải "bảng tách 1-1 vì hiệu năng" ở ER khái niệm — ở mức khái niệm chúng là cùng một MistakeLabel gắn vào AttemptAnswer; tầng vật lý có hai neo vì hai cách truy vấn khác nhau (dedup theo câu vs lịch sử theo lần làm) — xem ghi chú phạm vi ở đầu tài liệu.

### 3.17 `attempt_answer_reasons(attempt_answer_id, reason_code, note, created_at)`
- FD: `(attempt_answer_id, reason_code) → note, created_at`.
- 2NF/3NF: thuộc tính phi khóa phụ thuộc toàn PK ghép. Đạt 3NF.

## 4. Streak suy ra — không có bảng `user_streaks`

Theo BR19, streak không được lưu thành bảng riêng. Từ `test_attempts` lấy các ngày nộp **phân biệt** (`DATE(submitted_at)`), sắp xếp tăng dần, rồi dùng truy vấn gaps-and-islands (trừ số thứ tự dòng khỏi ngày → nhóm các ngày liên tiếp thành đảo; thêm `gap > 1 ngày` reset streak hiện tại về 1; `longest` là kích thước đảo lớn nhất). Hệ quả: thêm một ngày nộp bài là tự động tính lại đúng (xem kịch bản thử ở cuối `01-BUSINESS-AND-BR.md`), không có dòng streak để đồng bộ.

Ví dụ dạng truy vấn (Postgres):

```sql
-- Các đảo ngày liên tiếp của một user
WITH days AS (
  SELECT DISTINCT DATE(submitted_at) AS d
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
-- current streak = kích thước đảo chứa ngày gần nhất;
-- longest = MAX(kích thước mọi đảo)
```

## 5. Kết luận chuẩn hoá

Cả 17 bảng đều ở 1NF (thuộc tính nguyên tử, đa trị tách bảng), 2NF (không partial dependency trên PK ghép — kiểm chứng nặng nhất ở `test_questions`, `question_options`, `group_memberships`, `test_group_assignments`), và 3NF (không transitive dependency; mọi FD phi khóa suy diễn đều qua một candidate key). `test_questions` đạt BCNF vì mọi FD không suy diễn đều có vế trái là candidate key tối tiểu trong hai candidate key đã liệt kê.
