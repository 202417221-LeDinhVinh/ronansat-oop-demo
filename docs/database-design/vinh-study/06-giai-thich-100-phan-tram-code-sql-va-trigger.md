# File 06: Giải Thích 100% Code SQL, Function, Trigger, Index & Script Kiểm Tra

Tài liệu này mổ xẻ **từng dòng code SQL / PL/pgSQL thật trong repo** bằng tiếng Việt dễ hiểu, kèm ví dụ trực quan, **lý do thiết kế**, và **chuyện gì hỏng nếu sửa khác đi**. Đọc hết file này là bạn tự tin chỉ thẳng vào bất kỳ dòng SQL nào trên màn hình khi cô Vũ Tuyết Trinh hỏi vấn đáp!

> **Phạm vi:**
> - **Phần 1:** Toàn bộ 14 query **`R1.Q1` – `R1.Q14`** ([R1-exam-question-bank.sql](../../../database/queries/R1-exam-question-bank.sql))
> - **Phần 2:** Cả 2 hàm PL/pgSQL & 5 trigger của Vĩnh ([schema.sql](../../../database/schema.sql) dòng 475–585 & [vinh_question_bank.sql](../../../database/functions-triggers/vinh_question_bank.sql))
> - **Phần 3:** 3 index phụ, toàn bộ script benchmark ([r1-question-filter-index.sql](../../../database/benchmarks/r1-question-filter-index.sql)) & 9 khối `ASSERT` ([verification-checks.sql](../../../database/demo/verification-checks.sql))
> - **Phần 4:** Tóm tắt code từng phần của **Long** (`long_users_classrooms.sql`) và **Vĩ** (`vi_attempts_scoring.sql`) để cô hỏi chéo cũng không bị bất ngờ
> - **Phần 5:** Từ điển nhanh 25 từ khóa PostgreSQL / PL/pgSQL hay bị hỏi

---

## Phần 1 — Giải phẫu từng dòng 14 query R1 (`database/queries/R1-exam-question-bank.sql`)

### Quy ước chung đầu file
- Các UUID như `'33333333-3333-3333-3333-333333333333'::uuid` là **giá trị mẫu (literal)** để chạy trực tiếp bằng `psql -f` mà không bị báo thiếu biến. Toán tử `::uuid` là cú pháp **ép kiểu của PostgreSQL** (tương đương `CAST(... AS uuid)`).
- Trong thực tế app hoặc khi test tay, bạn thay UUID mẫu bằng UUID thật của bản ghi cần thao tác (ghi chú ngay sau `-- :ten_tham_so`).

---

### `R1.Q1` — Danh sách đề `published` kèm module và số câu mỗi module
```sql
SELECT
    t.id                AS test_id,
    t.title,
    t.status,
    t.created_at,
    ts.id               AS test_section_id,
    ts.section_name,
    ts.module_number,
    ts.time_limit_minutes,
    COUNT(tq.question_id) AS question_count
FROM tests t
LEFT JOIN test_sections ts ON ts.test_id = t.id
LEFT JOIN test_questions tq ON tq.test_section_id = ts.id
WHERE t.status = 'published'
GROUP BY t.id, ts.id
ORDER BY t.title, ts.section_name, ts.module_number;
```
**Giải thích từng dòng:**
- `FROM tests t` — lấy bảng `tests` làm gốc (đặt bí danh ngắn `t`).
- `LEFT JOIN test_sections ts ON ts.test_id = t.id` — **tại sao `LEFT JOIN`?** Để nếu có 1 đề `published` chưa có module nào (vd dữ liệu seed hoặc test đặc biệt), đề đó **vẫn hiện ra** với `ts.* = NULL` thay vì bị rơi mất.
- `LEFT JOIN test_questions tq ON tq.test_section_id = ts.id` — **tại sao lại `LEFT JOIN` tiếp?** Nếu dùng `INNER JOIN`, bất kỳ module nào vừa tạo còn trống **0 câu hỏi** sẽ bị lọc bỏ mất luôn! Với `LEFT JOIN`, module rỗng vẫn giữ 1 dòng, chỉ có các cột `tq.*` là `NULL`.
- `WHERE t.status = 'published'` — lọc bỏ đề `draft` (nháp) và `archived` (đã lưu trữ). *(Lưu ý: lọc điều kiện của bảng gốc bên trái nên không làm hỏng `LEFT JOIN`. Nếu lỡ đặt điều kiện lọc cột của `ts` hoặc `tq` trong `WHERE` mà không cho `IS NULL`, nó sẽ âm thầm biến `LEFT JOIN` thành `INNER JOIN`!)*
- `GROUP BY t.id, ts.id` — tại sao không cần ghi `t.title, t.status, ts.section_name...` vào `GROUP BY` như giáo trình cũ? Vì `t.id` và `ts.id` là **Primary Key**, PostgreSQL tự hiểu **phụ thuộc hàm `PK → mọi cột còn lại của bảng đó`** (đúng chuẩn SQL:1999+), nên gom theo `(t.id, ts.id)` là đủ duy nhất!
- `COUNT(tq.question_id)` — **câu "ăn điểm" nhất!** Vì module rỗng vẫn tạo 1 dòng có `tq.question_id = NULL`:
  - Nếu viết `COUNT(*)` → nó đếm cả dòng `NULL` → trả sai thành **`1`**.
  - Viết `COUNT(tq.question_id)` → SQL bỏ qua `NULL` → trả đúng **`0`**.
- `ORDER BY t.title, ts.section_name, ts.module_number` — sắp gọn theo tên đề, rồi `MATH`/`READING_WRITING`, rồi module 1, 2.

---

### `R1.Q2` — Lấy danh sách câu hỏi trong 1 module, sắp theo `position`
```sql
SELECT
    tq.position,
    q.id            AS question_id,
    q.question_type,
    CASE q.question_type
        WHEN 'MCQ' THEN 'multiple_choice'
        WHEN 'SPR' THEN 'student_produced_response'
    END             AS answer_input_kind,
    q.question_text, q.passage, q.difficulty, q.points, q.domain, q.skill
FROM test_questions tq
JOIN test_sections ts ON ts.id = tq.test_section_id
JOIN questions q      ON q.id = tq.question_id
WHERE ts.id = '33333333-3333-3333-3333-333333333333'::uuid
ORDER BY tq.position;
```
**Giải thích từng dòng:**
- `CASE q.question_type WHEN 'MCQ' THEN ... WHEN 'SPR' THEN ... END` — dạng **Simple CASE** (so sánh bằng với 1 biểu thức) để đổi mã ngắn `'MCQ'`/`'SPR'` sang nhãn UI dễ hiểu hơn mà không cần thêm cột thừa trong DB.
- `JOIN` (tức `INNER JOIN`) qua 3 bảng: từ `test_questions` (giữ `position`) → `test_sections` (xác thực đúng module) → `questions` (lấy nội dung câu hỏi).
- `ORDER BY tq.position` — nhờ ràng buộc `UNIQUE (test_section_id, position)`, thứ tự câu trong module **luôn xác định duy nhất**, không bao giờ bị nhảy lộn xộn giữa các lần chạy.

---

### `R1.Q3` — Lấy 4 lựa chọn câu MCQ & **ẩn đáp án đúng khi đang thi (`exam_mode`)**
```sql
WITH params AS (
    SELECT TRUE AS exam_mode  -- :exam_mode
)
SELECT
    q.id            AS question_id,
    qo.option_code,
    qo.option_text,
    qo.display_order,
    CASE
        WHEN p.exam_mode            THEN NULL  -- đang thi: không lộ đáp án
        WHEN qo.id = qco.option_id THEN TRUE
        ELSE FALSE
    END             AS is_correct
FROM params p
CROSS JOIN questions q
JOIN question_options qo ON qo.question_id = q.id
LEFT JOIN question_correct_options qco
       ON qco.question_id = q.id
      AND NOT p.exam_mode
WHERE q.id = '44444444-4444-4444-4444-444444444444'::uuid
  AND q.question_type = 'MCQ'
ORDER BY qo.display_order, qo.option_code;
```
**Giải thích từng dòng:**
- `WITH params AS (SELECT TRUE AS exam_mode)` — **CTE (Common Table Expression)** giả lập 1 bảng tạm có đúng **1 dòng, 1 cột** chứa cờ `:exam_mode`, giúp bạn đổi `TRUE ↔ FALSE` ở **đúng 1 chỗ** thay vì sửa ở cả `ON` và `CASE`.
- `CROSS JOIN questions q` — tích Đề-các với bảng 1 dòng `params`, tức là gắn thêm cột `p.exam_mode` vào từng dòng câu hỏi (không nhân bản số dòng vì `params` chỉ có 1 dòng!).
- `LEFT JOIN question_correct_options qco ON qco.question_id = q.id AND NOT p.exam_mode` — **chiêu bảo mật hay nhất!**
  - Khi `exam_mode = TRUE` → `NOT p.exam_mode` là `FALSE` → **PostgreSQL thậm chí không nối khớp dòng đáp án đúng** (`qco.option_id` luôn là `NULL`). Nhưng vì là `LEFT JOIN` nên cả 4 lựa chọn A/B/C/D vẫn hiện bình thường!
  - Khi `exam_mode = FALSE` (đang review sau nộp bài) → `NOT p.exam_mode` là `TRUE` → nối bình thường để biết option nào đúng.
- `CASE WHEN ... THEN ... END` (**Searched CASE** — mỗi nhánh là 1 điều kiện boolean):
  - Đang thi → trả `NULL` (không tiết lộ gì).
  - Đang review & trùng `qco.option_id` → `TRUE`; còn lại → `FALSE`.
- **Nếu cô hỏi:** *"Sao không SELECT luôn cột `is_correct` rồi ẩn bằng React/CSS ở frontend?"* → Học sinh nhấn F12 mở tab Network là thấy toàn bộ đáp án trong JSON trả về ngay! Chặn ngay tại SQL thì đáp án **không bao giờ rời khỏi database**.

---

### `R1.Q4` — Các đáp án chấp nhận của câu SPR
```sql
SELECT q.id AS question_id, s.accepted_answer, s.created_at
FROM questions q
JOIN question_spr_accepted_answers s ON s.question_id = q.id
WHERE q.id = '44444444-4444-4444-4444-444444444446'::uuid
  AND q.question_type = 'SPR'
ORDER BY s.accepted_answer;
```
- Trả toàn bộ cách viết được chấp nhận của 1 câu tự nhập số (vd `'0.5'`, `'.5'`, `'1/2'`). Điều kiện `q.question_type = 'SPR'` giúp đọc rõ ý định truy vấn (dù trigger cũng đã cấm câu `MCQ` có dòng trong bảng này).

---

### `R1.Q5` — Hoán đổi vị trí `position` 2 câu trong 1 module (Transaction 2 bước!)
```sql
BEGIN;

-- Bước 1: đẩy tạm 2 câu lên trên MAX(position)+1 của chính module đó.
UPDATE test_questions tq
SET position = tq.position + (
        SELECT COALESCE(MAX(tq2.position), 0) + 1
        FROM test_questions tq2
        WHERE tq2.test_section_id = tq.test_section_id
    )
WHERE tq.test_section_id = '33333333-3333-3333-3333-333333333333'::uuid
  AND (
        (tq.question_id = '44444444-4444-4444-4444-444444444444'::uuid AND tq.position = 1)
     OR (tq.question_id = '44444444-4444-4444-4444-444444444446'::uuid AND tq.position = 2)
      );

-- Bước 2: gán chéo lại vị trí gốc 1 <-> 2.
UPDATE test_questions tq
SET position = CASE tq.question_id
        WHEN '44444444-4444-4444-4444-444444444444'::uuid THEN 2
        WHEN '44444444-4444-4444-4444-444444444446'::uuid THEN 1
    END
WHERE tq.test_section_id = '33333333-3333-3333-3333-333333333333'::uuid
  AND tq.question_id IN (
        '44444444-4444-4444-4444-444444444444'::uuid,
        '44444444-4444-4444-4444-444444444446'::uuid
      )
RETURNING tq.test_section_id, tq.question_id, tq.position;

COMMIT;
```
**Mổ xẻ chi tiết:**
- **Tại sao không viết 1 câu `UPDATE ... CASE` trực tiếp?** Vì ràng buộc `UNIQUE (test_section_id, position)` của PostgreSQL mặc định là **kiểm tra tức thì từng dòng** (`NOT DEFERRABLE`). Đổi dòng 1 từ `1 → 2` trong khi dòng 2 vẫn giữ `2` là văng lỗi `unique_violation` ngay lập tức!
- **Tại sao không đặt tạm `position = -1`?** Bị `CHECK (position > 0)` chặn!
- **Bước 1 có gì thông minh?**
  - **Correlated subquery** `SELECT COALESCE(MAX(tq2.position), 0) + 1 ... WHERE tq2.test_section_id = tq.test_section_id`: nếu module có 27 câu (`1..27`), nó tính ra `28`. Câu `1 → 29`, câu `2 → 30` → luôn **phân biệt nhau** (vì cộng cùng một hằng số), luôn **dương** (thoả `CHECK > 0`), và luôn **lớn hơn mọi câu còn lại** (không đụng câu thứ ba!).
  - **`COALESCE(x, 0)`**: phòng hờ module rỗng khiến `MAX` trả `NULL` (cộng `NULL` sẽ ra `NULL`).
  - **Kiểm tra kèm `AND tq.position = 1` / `= 2`**: chốt an toàn lạc quan (*optimistic guard*) — nếu có ai vừa đổi vị trí trước đó thì câu `UPDATE` không tráo nhầm.
- **Bước 2:** Giờ vị trí `1` và `2` đang trống tuyệt đối → dùng `CASE tq.question_id` gán chéo trong 1 lệnh duy nhất, nhận diện bằng `question_id` (PK ổn định). `RETURNING` trả ngay 3 cột kết quả mới để khỏi phải chạy thêm `SELECT`.
- **`BEGIN; ... COMMIT;`:** Gói cả 2 bước thành **1 giao dịch nguyên tử (Atomicity)**. Lỡ mất điện hay lỗi ở Bước 2 → Bước 1 tự `ROLLBACK`, không bao giờ để lại câu lơ lửng ở vị trí 29 hay 30!
- **Ghi chú nâng cao (nếu cô hỏi có cách khác không):** Có thể sửa DDL thành `CONSTRAINT ... UNIQUE (test_section_id, position) DEFERRABLE INITIALLY DEFERRED`, khi đó ràng buộc đợi tới `COMMIT` mới kiểm tra nên đổi trực tiếp trong 1 câu được — nhưng cách 2 bước giữ nguyên DDL đơn giản, chuẩn mực hơn.

---

### `R1.Q6` — Thêm một câu hỏi có sẵn vào module tại `position`
```sql
INSERT INTO test_questions (test_section_id, question_id, position)
VALUES (
    '33333333-3333-3333-3333-333333333333'::uuid,
    '44444444-4444-4444-4444-444444444445'::uuid,
    28
)
RETURNING test_section_id, question_id, position, created_at;
```
- Thể hiện **tái sử dụng câu hỏi**: chỉ chèn 1 dòng nối `(module, câu hỏi, vị trí)`, không nhân bản nội dung câu hỏi.
- PK `(test_section_id, question_id)` chặn thêm trùng cùng 1 câu vào cùng 1 module; `UQ(test_section_id, position)` chặn trùng vị trí `28`. Muốn tự động nối cuối thay vì ghi cứng `28`, thay `28` bằng `(SELECT COALESCE(MAX(position), 0) + 1 FROM test_questions WHERE test_section_id = ...)`.

---

### `R1.Q7` — Lọc ngân hàng câu hỏi (điểm đo index của Vĩnh!)
```sql
SELECT id, question_type, difficulty, domain, skill, points,
       LEFT(question_text, 80) AS question_text_preview
FROM questions
WHERE domain = 'Algebra'
  AND skill = 'Linear equations in one variable'
  AND difficulty = 'easy'
  AND question_type = 'MCQ'
ORDER BY created_at DESC, id
LIMIT 20;
```
- `LEFT(question_text, 80)` — cắt 80 ký tự đầu để xem trước cho nhẹ băng thông khi đổ danh sách câu hỏi trên trang Admin.
- `ORDER BY created_at DESC, id` — mới nhất lên trước; thêm `, id` để **phá vỡ thế hòa (deterministic tie-breaker)** khi 2 câu tạo cùng `timestamptz` (giúp phân trang không nhảy dòng).
- `LIMIT 20` — chỉ lấy 20 câu đầu. *(Giải thích hiệu năng index nằm ở Phần 3.)*

---

### `R1.Q8` & `R1.Q9` — Tạo đề mới (`draft`) & tạo module cho đề
```sql
-- R1.Q8
INSERT INTO tests (id, title, description, owner_user_id, status, visibility)
VALUES ('2222...2223'::uuid, 'Demo Test...', '...', '7777...7777'::uuid, 'draft', 'public')
RETURNING id, title, status, visibility, created_at;

-- R1.Q9
INSERT INTO test_sections (id, test_id, section_name, module_number, time_limit_minutes)
VALUES ('3333...3334'::uuid, '2222...2223'::uuid, 'MATH', 1, 35)
RETURNING id, test_id, section_name, module_number, time_limit_minutes;
```
- Đề mới **luôn bắt đầu ở `'draft'`** — để chưa lọt ra thư viện luyện tập của học sinh (`R1.Q1`) trong lúc admin còn đang soạn.
- `test_sections` có `CHECK (section_name IN ('READING_WRITING', 'MATH'))`, `CHECK (module_number > 0)`, `CHECK (time_limit_minutes > 0)` và `UNIQUE (test_id, section_name, module_number)` (1 đề không thể có 2 "Math Module 1").

---

### `R1.Q10` — Thêm câu **MCQ** mới (3 bảng trong 1 Transaction)
```sql
BEGIN;
INSERT INTO questions (...) VALUES ('4444...4447'::uuid, 'MCQ', ...);
INSERT INTO question_options (id, question_id, option_code, option_text, display_order)
VALUES
    ('8888...8889'::uuid, '4444...4447'::uuid, 'A', '5', 1),
    ('8888...8890'::uuid, '4444...4447'::uuid, 'B', '7', 2),
    ('8888...8891'::uuid, '4444...4447'::uuid, 'C', '9', 3),
    ('8888...8892'::uuid, '4444...4447'::uuid, 'D', '12', 4);
INSERT INTO question_correct_options (question_id, option_id)
VALUES ('4444...4447'::uuid, '8888...8890'::uuid);
COMMIT;
```
- **Multi-row `INSERT ... VALUES (...), (...), (...)`**: chèn 4 lựa chọn trong 1 round-trip thay vì 4 lệnh rời.
- **3 lớp bảo vệ chạy đồng thời:**
  1. **Transaction `BEGIN ... COMMIT`:** lỗi ở bước chèn option hay đáp án đúng thì **cả câu hỏi cũng rollback** — không sinh câu MCQ mồ côi.
  2. **Trigger `enforce_question_type_consistency()`:** kiểm tra câu `4444...4447` đúng là `'MCQ'` mới cho chèn `question_options` và `question_correct_options`.
  3. **Composite FK `(question_id, option_id) → question_options(question_id, id)`:** đảm bảo `8888...8890` thực sự thuộc câu `4444...4447` chứ không phải option của câu khác!
- **Thứ tự chèn bắt buộc:** phải `questions` → `question_options` → `question_correct_options` để thỏa khóa ngoại.

---

### `R1.Q11` — Thêm câu **SPR** mới (2 bảng trong 1 Transaction)
```sql
BEGIN;
INSERT INTO questions (...) VALUES ('4444...4448'::uuid, 'SPR', ...);
INSERT INTO question_spr_accepted_answers (question_id, accepted_answer)
VALUES
    ('4444...4448'::uuid, '7'),
    ('4444...4448'::uuid, '7.0'),
    ('4444...4448'::uuid, '14/2');
COMMIT;
```
- Cùng tư duy Transaction nguyên tử như `R1.Q10`; khác biệt là trigger chặn chèn nếu câu không phải `'SPR'`, và ràng buộc `UNIQUE (question_id, accepted_answer)` chống lưu trùng cùng một chuỗi đáp án.

---

### `R1.Q12` — Gắn 2 câu vừa tạo vào module mới (vị trí 1, 2)
```sql
INSERT INTO test_questions (test_section_id, question_id, position)
VALUES
    ('3333...3334'::uuid, '4444...4447'::uuid, 1),
    ('3333...3334'::uuid, '4444...4448'::uuid, 2)
RETURNING test_section_id, question_id, position;
```
- Gắn đồng thời cả câu MCQ và SPR vào module `MATH 1` của đề `draft` vừa tạo.

---

### `R1.Q13` — Đăng đề: `draft → published` (kích hoạt Publish Guard!)
```sql
UPDATE tests
SET status = 'published',
    updated_at = now()
WHERE id = '22222222-2222-2222-2222-222222222223'::uuid
  AND status = 'draft'
RETURNING id, title, status, visibility;
```
- **`AND status = 'draft'`** — chặn trường hợp gọi nhầm lên đề đã `archived` (không muốn tự động "hồi sinh" đề đã lưu trữ). Nếu sai trạng thái thì `UPDATE` ảnh hưởng `0` dòng chứ không văng lỗi.
- **`updated_at = now()`** — cập nhật dấu thời gian sửa đổi (PostgreSQL trả thời điểm bắt đầu transaction hiện tại).
- **Ngay trước khi dòng được ghi**, trigger **`trg_tests_publish_guard`** bắn lên kiểm tra đủ 3 điều kiện (xem Phần 2)!

---

### `R1.Q14` — Lưu trữ mềm: `published → archived`
```sql
UPDATE tests
SET status = 'archived',
    updated_at = now()
WHERE id = '22222222-2222-2222-2222-222222222223'::uuid
  AND status = 'published'
RETURNING id, title, status, visibility;
```
- **Tại sao không dùng `DELETE FROM tests`?** Vì bảng `test_attempts` giữ `FOREIGN KEY (test_id) REFERENCES tests(id) ON DELETE RESTRICT` — hễ đã có 1 học sinh từng thi đề đó, lệnh `DELETE` sẽ bị chặn để bảo vệ lịch sử điểm và streak! Đổi `status = 'archived'` làm đề biến mất khỏi thư viện `R1.Q1` nhưng lịch sử vẫn nguyên vẹn.

---

## Phần 2 — Giải phẫu 100% 2 hàm PL/pgSQL & 5 Trigger của Vĩnh

### Nền tảng PL/pgSQL trong PostgreSQL (học 1 phút là đọc hiểu mọi trigger!)
Khác Oracle (viết code thẳng trong `CREATE TRIGGER`), PostgreSQL tách thành **2 bước**:
1. `CREATE OR REPLACE FUNCTION ten_ham() RETURNS trigger LANGUAGE plpgsql AS $$ ... $$;`
   - `OR REPLACE`: chạy lại nhiều lần không lỗi (idempotent).
   - `RETURNS trigger`: đánh dấu đây là **hàm trigger**, không gọi lẻ bằng `SELECT` được.
   - `$$ ... $$`: dấu nháy đô-la (*dollar-quoting*) bao toàn bộ thân hàm, giúp bên trong viết nháy đơn `'MCQ'` thoải mái không cần nhân đôi `''`.
   - `DECLARE ... BEGIN ... END;`: vùng khai báo biến cục bộ và vùng thân lệnh.
   - Các biến hệ thống PostgreSQL tự cấp sẵn trong hàm trigger:
     - **`NEW`**: bản ghi *mới* sắp được ghi (dùng trong `INSERT` / `UPDATE`).
     - **`OLD`**: bản ghi *cũ* trước khi sửa/xóa (dùng trong `UPDATE` / `DELETE`).
     - **`TG_TABLE_NAME`**: chuỗi tên bảng vừa kích hoạt trigger (vd `'question_options'`) — nhờ biến này **1 hàm phục vụ được nhiều bảng**!
     - **`TG_OP`**: tên thao tác (`'INSERT'`, `'UPDATE'`, `'DELETE'`).
   - `SELECT col INTO bien FROM ...`: lấy giá trị từ bảng gán vào biến cục bộ.
   - `RAISE EXCEPTION 'nội dung %', bien USING ERRCODE = 'check_violation';`: ném lỗi, `%` là chỗ điền biến; **`ERRCODE`** giúp code ứng dụng và khối `EXCEPTION WHEN check_violation` bắt đúng loại lỗi (SQLSTATE `23514`). Khi `RAISE EXCEPTION`, **cả câu lệnh và transaction hiện tại bị hủy/rollback**!
   - `RETURN NEW;`: cho phép PostgreSQL **tiếp tục** ghi dòng mới xuống bảng (`BEFORE` trigger trả `NULL` thì hủy âm thầm thao tác đó).
2. `DROP TRIGGER IF EXISTS ... ON ...; CREATE TRIGGER ... BEFORE ... ON ... FOR EACH ROW EXECUTE FUNCTION ten_ham();`
   - `BEFORE`: chạy *trước* khi ghi thật xuống đĩa → chuyên dùng để chặn dữ liệu bẩn.
   - `FOR EACH ROW`: chạy 1 lần cho **mỗi dòng** bị tác động (vd `INSERT` 4 options → trigger chạy 4 lần).

---

### Hàm 1: `enforce_question_type_consistency()` — 4 trigger bảo vệ `BR06`
*(Nguồn: [database/schema.sql](../../../database/schema.sql#L475-L533))*

```sql
CREATE OR REPLACE FUNCTION enforce_question_type_consistency()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    qtype text;
BEGIN
    SELECT question_type INTO qtype FROM questions WHERE id = NEW.question_id;
    IF qtype IS NULL THEN
        RAISE EXCEPTION 'question % does not exist', NEW.question_id
            USING ERRCODE = 'foreign_key_violation';
    END IF;

    IF TG_TABLE_NAME = 'attempt_answers' THEN
        IF qtype = 'MCQ' AND NEW.text_answer IS NOT NULL THEN
            RAISE EXCEPTION 'MCQ question % cannot accept text_answer', NEW.question_id
                USING ERRCODE = 'check_violation';
        END IF;
        IF qtype = 'SPR' AND NEW.selected_option_id IS NOT NULL THEN
            RAISE EXCEPTION 'SPR question % cannot accept selected_option_id', NEW.question_id
                USING ERRCODE = 'check_violation';
        END IF;
    ELSIF TG_TABLE_NAME IN ('question_options', 'question_correct_options') THEN
        IF qtype <> 'MCQ' THEN
            RAISE EXCEPTION '% only allowed for MCQ questions (question % is %)',
                TG_TABLE_NAME, NEW.question_id, qtype
                USING ERRCODE = 'check_violation';
        END IF;
    ELSIF TG_TABLE_NAME = 'question_spr_accepted_answers' THEN
        IF qtype <> 'SPR' THEN
            RAISE EXCEPTION 'question_spr_accepted_answers only allowed for SPR questions (question % is %)',
                NEW.question_id, qtype
                USING ERRCODE = 'check_violation';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;
```
**Từng nhánh & chi tiết tinh tế:**
1. Tra `question_type` của `NEW.question_id` vào biến `qtype`. Nếu không tồn tại (`qtype IS NULL`), báo `foreign_key_violation` (`23503`) sớm thay vì để `IF qtype <> 'MCQ'` đánh giá thành `NULL` (trong SQL, `NULL <> 'MCQ'` là `UNKNOWN` → bị bỏ qua!). *Đây là bẫy logic 3 giá trị (TRUE / FALSE / UNKNOWN) kinh điển!*
2. **Nhánh 1 — `attempt_answers` (`BEFORE INSERT OR UPDATE`):**
   - Tại sao có cả `OR UPDATE`? Vì học sinh đang làm bài có thể sửa đáp án — nếu không có `UPDATE`, học sinh chèn dòng rỗng trước rồi `UPDATE` ghi `text_answer` vào câu MCQ sẽ lọt!
   - *Lưu ý thêm:* cho phép cả `selected_option_id` lẫn `text_answer` đều `NULL` (vì đó là câu bỏ qua/`omitted`), và schema đã có `CHECK (selected_option_id IS NULL OR text_answer IS NULL)` chặn việc điền cả 2 cùng lúc.
3. **Nhánh 2 — `question_options` & `question_correct_options` (`BEFORE INSERT`):**
   - Dùng `TG_TABLE_NAME IN (...)` gom chung 2 bảng chỉ dành cho `MCQ`, và in luôn `%` = `TG_TABLE_NAME` vào thông báo lỗi để biết chính xác bảng nào bị vi phạm.
   - *(Câu hỏi phản biện hay: "Sao không thêm `OR UPDATE`?" → Nếu ai `UPDATE question_options SET question_id = <câu SPR>` thì trigger `BEFORE INSERT` chưa chặn! Nếu cô hỏi thì đáp ngay: "đổi thành `BEFORE INSERT OR UPDATE OF question_id` là kín 100%, không làm chậm việc sửa nội dung `option_text`.")*
4. **Nhánh 3 — `question_spr_accepted_answers` (`BEFORE INSERT`):** chỉ cho `'SPR'`.
5. `RETURN NEW;` — mọi kiểm tra đều qua thì cho ghi xuống bảng!
6. **Chi phí thật (Ablation Study — Phụ lục A báo cáo):** chèn 250 đề / 24.500 đáp án chỉ chậm thêm `1.4 ms/đề` (~12%: `11.8 ms` vs `10.4 ms`).

---

### Hàm 2: `ensure_test_publishable()` — Trigger `trg_tests_publish_guard` (`BR05`, `BR07`, `BR08`)
*(Nguồn: [vinh_question_bank.sql](../../../database/functions-triggers/vinh_question_bank.sql#L22-L61), `schema.sql` dòng 546–585, migration `20261226000000`)*

```sql
CREATE OR REPLACE FUNCTION ensure_test_publishable()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.status = 'published' AND OLD.status <> 'published' THEN
        -- Chốt 1: phải có ít nhất 1 module
        IF NOT EXISTS (SELECT 1 FROM test_sections WHERE test_id = NEW.id) THEN
            RAISE EXCEPTION 'cannot publish test %: it has no sections/modules', NEW.id
                USING ERRCODE = 'check_violation';
        END IF;
        -- Chốt 2: phải có ít nhất 1 câu hỏi gắn vào module của đề
        IF NOT EXISTS (
            SELECT 1
            FROM test_questions tq
            JOIN test_sections ts ON ts.id = tq.test_section_id
            WHERE ts.test_id = NEW.id
        ) THEN
            RAISE EXCEPTION 'cannot publish test %: no question is linked to its sections', NEW.id
                USING ERRCODE = 'check_violation';
        END IF;
        -- Chốt 3 (bổ sung 26/12): mọi câu hỏi phải có đáp án
        IF EXISTS (
            SELECT 1
            FROM test_questions tq
            JOIN test_sections ts ON ts.id = tq.test_section_id
            JOIN questions q ON q.id = tq.question_id
            WHERE ts.test_id = NEW.id
              AND NOT EXISTS (SELECT 1 FROM question_correct_options c WHERE c.question_id = q.id)
              AND NOT EXISTS (SELECT 1 FROM question_spr_accepted_answers a WHERE a.question_id = q.id)
        ) THEN
            RAISE EXCEPTION 'cannot publish test %: a question has no answer key', NEW.id
                USING ERRCODE = 'check_violation';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_tests_publish_guard ON tests;
CREATE TRIGGER trg_tests_publish_guard
    BEFORE UPDATE OF status ON tests
    FOR EACH ROW EXECUTE FUNCTION ensure_test_publishable();
```
**Từng dòng đáng chú ý:**
- **`BEFORE UPDATE OF status ON tests`**: thêm `OF status` để admin sửa `title`/`description` thì trigger **không bao giờ chạy thừa**!
- **`IF NEW.status = 'published' AND OLD.status <> 'published'`**: chỉ kiểm tra đúng khoảnh khắc **chuyển trạng thái vào `'published'`** (`draft → published`, hoặc `archived → published`). Nếu đề đang `published` và admin chạy lệnh cập nhật lại cột khác có đụng `status = 'published'`, trigger không chạy lại 3 subquery tốn công.
- **Tại sao trong `EXISTS` viết `SELECT 1`?** Vì `EXISTS` chỉ quan tâm "có ít nhất 1 dòng khớp hay không", không lấy giá trị cột nào — `SELECT 1` là quy ước chuẩn, ngắn gọn và rõ ý.
- **Đọc kỹ Chốt 3 (logic De Morgan!):**
  - Câu **MCQ** có đáp án khi có dòng ở `question_correct_options` (nhưng không bao giờ có ở bảng SPR nhờ trigger loại câu!).
  - Câu **SPR** có đáp án khi có dòng ở `question_spr_accepted_answers` (không bao giờ có ở bảng MCQ!).
  - Vậy một câu **thiếu đáp án** ⇔ **KHÔNG có** trong bảng MCQ **VÀ KHÔNG có** trong bảng SPR (`NOT EXISTS ... AND NOT EXISTS ...`)!
  - Nếu tồn tại (`IF EXISTS`) dù chỉ 1 câu như vậy → `RAISE EXCEPTION` chặn đứng lệnh `UPDATE tests SET status = 'published'`!
- **Hạn chế chủ đích cần nhớ:** trigger gắn `BEFORE UPDATE`, nên script seed `INSERT` thẳng đề với `status = 'published'` sẽ không đi qua trigger này (để nạp được bảng cha `tests` trước rồi mới nạp `test_sections`, `test_questions` sau).
- **Bài tập biến đổi (cô hay hỏi):** *"Giờ mỗi module riêng lẻ phải có ít nhất 10 câu thì mới cho publish?"* → Thay Chốt 2 bằng:
  ```sql
  IF EXISTS (
      SELECT 1
      FROM test_sections ts
      LEFT JOIN test_questions tq ON tq.test_section_id = ts.id
      WHERE ts.test_id = NEW.id
      GROUP BY ts.id
      HAVING COUNT(tq.question_id) < 10
  ) THEN ...
  ```
  *(Lại gặp đúng bộ đôi **`LEFT JOIN` + `COUNT(tq.question_id)`** — nếu lỡ dùng `INNER JOIN`, module 0 câu bị rớt mất và lọt qua guard!)*

---

## Phần 3 — 3 Index phụ, Benchmark `R1.Q7` & 9 khối `ASSERT`

### 3.1. Ba Index phụ trên bảng `questions` (B+-Tree Non-clustered, Dense)
```sql
CREATE INDEX IF NOT EXISTS idx_questions_skill_difficulty_type
    ON questions (skill, difficulty, question_type);
CREATE INDEX IF NOT EXISTS idx_questions_domain_skill
    ON questions (domain, skill);
CREATE INDEX IF NOT EXISTS idx_questions_type_difficulty
    ON questions (question_type, difficulty);
```
- Mặc định PostgreSQL tạo **B+-Tree** (Non-clustered & Dense vì PostgreSQL lưu bảng dạng Heap File).
- **Quy tắc tiền tố trái (*leftmost prefix rule*)** giống danh bạ `(Họ, Đệm, Tên)`:
  - `idx_questions_skill_difficulty_type` phục vụ tìm theo `(skill)`, `(skill, difficulty)`, và `(skill, difficulty, question_type)` — **đây là index tối ưu cho `R1.Q7`**.
  - `idx_questions_domain_skill` phục vụ lọc theo `(domain)` hoặc `(domain, skill)`.
  - `idx_questions_type_difficulty` phục vụ lọc theo `(question_type)` hoặc `(question_type, difficulty)`.

### 3.2. Giải phẫu script Benchmark [r1-question-filter-index.sql](../../../database/benchmarks/r1-question-filter-index.sql)
```sql
BEGIN;
INSERT INTO questions (question_type, question_text, difficulty, points, domain, skill)
SELECT
    CASE WHEN g % 5 = 0 THEN 'SPR' ELSE 'MCQ' END,
    'benchmark question ' || g,
    (ARRAY['easy', 'medium', 'hard'])[1 + (g % 3)],
    1,
    (ARRAY['Algebra', 'Information and Ideas'])[1 + (g % 2)],
    (ARRAY['Linear equations in one variable',
           'Central Ideas and Details',
           'Systems of two linear equations in two variables'])[1 + (g % 3)]
FROM generate_series(1, 60000) AS g;
ANALYZE questions;
```
- `BEGIN; ... ROLLBACK;` — bọc toàn bộ trong 1 transaction và kết thúc bằng **`ROLLBACK`** → bơm 60.000 câu giả lập xong **tự dọn sạch 100%**, không làm bẩn dữ liệu demo!
- `generate_series(1, 60000) AS g` — hàm sinh bảng của PostgreSQL trả về các số nguyên từ `1` đến `60000`.
- `(ARRAY['easy', 'medium', 'hard'])[1 + (g % 3)]` — lưu ý **mảng PostgreSQL đánh chỉ số từ `1`** (không phải `0`!), nên phải viết `1 + (g % 3)` mới ra `1, 2, 3`.
- `'benchmark question ' || g` — toán tử nối chuỗi `||` trong chuẩn SQL/PostgreSQL.
- `ANALYZE questions;` — **cực kỳ quan trọng!** Cập nhật thống kê trong Catalog (`pg_statistic`: số dòng, số trang đĩa, phân bố giá trị) để **Query Optimizer** biết bảng đang có `60.196` dòng chứ không phải `196` dòng. Quên lệnh này thì Optimizer có thể vẫn chọn nhầm `Seq Scan`!
- `\echo --- ... ---` — lệnh meta của `psql` (không phải SQL) để in tiêu đề phân cách kết quả.
- `EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)` — khác `EXPLAIN` thường (chỉ *ước lượng*), `ANALYZE` **chạy thật câu lệnh** và in thời gian thực (`Execution Time`), kế hoạch thật (`Seq Scan` / `Bitmap Heap Scan` / `Bitmap Index Scan` / `Sort`), và **`BUFFERS`** cho thấy số trang đĩa 8 KB đọc từ cache (`shared hit`) hay đĩa (`read`).
- **Số liệu thật (`BENCHMARKS.md`):**
  - `[1a]` không index: `18.8 ms` (`Seq Scan`) → `[2a]` có index: `11.2 ms` (`Bitmap Heap Scan + Sort top-N`, ~1.7×).
  - `[1b]` đếm chọn lọc không index: `16.2 ms` (`Seq Scan`) → `[2b]` có index: `5.7 ms` (`Bitmap Index Scan`, ~2.8×).
- *(Nhớ mẹo từ ghi chú của Long ở Slide 35: sau khi `ROLLBACK` một script benchmark có `ANALYZE`, nên chạy `VACUUM ANALYZE` ngoài transaction nếu cần trả lại thống kê chính xác cho bảng thật.)*

### 3.3. Giải phẫu 9 khối `ASSERT` trong [verification-checks.sql](../../../database/demo/verification-checks.sql)
Tất cả dùng **`DO $$ ... $$;`** (khối lệnh PL/pgSQL ẩn danh, chạy ngay không cần lưu thành function) kết hợp **`ASSERT điều_kiện, thông_báo;`** (nếu sai thì ném lỗi dừng ngay khi chạy với `psql -v ON_ERROR_STOP=1`):

| # | Kiểm tra cái gì? | Kỹ thuật SQL / PL/pgSQL dùng |
| :--- | :--- | :--- |
| **1** | Không ai nộp bài trước lúc tạo tài khoản | `JOIN profiles` + `WHERE ta.submitted_at < p.created_at` → `ASSERT n = 0` |
| **2** | Không ai nộp bài trước lúc vào lớp | `JOIN group_memberships` + `submitted_at < gm.joined_at` → `ASSERT n = 0` |
| **3** | Người giao bài luôn là chủ lớp | `JOIN teacher_groups` + `assigned_by_user_id <> g.teacher_id` → `ASSERT n = 0` |
| **4** | Học sinh mẫu `111...111` có đuôi streak 25–27/12/2026 | `(submitted_at AT TIME ZONE 'UTC')::date` + `COUNT(DISTINCT ...)` → `ASSERT n >= 2` *(tính theo UTC tường minh để không lệch múi giờ server!)* |
| **5** | Trigger loại câu chặn thêm Option cho câu SPR | **Negative test idiom:** bọc `INSERT` sai trong `BEGIN ... RAISE EXCEPTION 'expected...' EXCEPTION WHEN check_violation THEN NULL; END;` — nếu `INSERT` bị chặn đúng như kỳ vọng thì `EXCEPTION` nuốt lỗi và cho qua; nếu lọt qua thì dòng `RAISE EXCEPTION` sẽ dừng toàn bộ script! |
| **6** | Publish guard chặn đề chưa có module | Tạo đề `draft` bằng `INSERT ... RETURNING id INTO empty_test;` → thử `UPDATE status = 'published'` → bắt `check_violation` → xóa đề tạm |
| **7** | Đủ 3 index câu hỏi tồn tại | Tra view hệ thống **`pg_indexes`** (`schemaname = 'public'`) → `ASSERT n = 3` |
| **8** | `R1.Q7` trên dữ liệu mẫu có kết quả thật | `COUNT(*) > 0` cho bộ lọc `Algebra / Linear equations / easy / MCQ` |
| **9** | *(Mới 26/12)* Publish guard chặn câu thiếu đáp án cả MCQ lẫn SPR, và cho đăng khi đã đủ | Dựng đề tạm có 1 MCQ + 1 SPR chưa có đáp án → thử publish (phải lỗi `check_violation`) → thêm đáp án cho MCQ thôi → thử publish tiếp (vẫn phải lỗi vì SPR thiếu!) → thêm accepted answer cho SPR → publish **thành công** → dọn sạch dữ liệu tạm (`DELETE`) |

*(Lưu ý nhỏ: ở check #9, `DELETE FROM questions` chỉ chạy được vì chưa có `attempt_answers` nào tham chiếu tới 2 câu tạm này, và dòng `DELETE FROM tests` xóa đề tạm cùng cascade `test_sections` / `test_questions`.)*

---

## Phần 4 — Tóm tắt nhanh code SQL của Long & Vĩ (phòng cô hỏi chéo!)

### 4.1. Của Long ([long_users_classrooms.sql](../../../database/functions-triggers/long_users_classrooms.sql))
1. **`trg_check_teacher_role()` → trigger `trg_teacher_groups_role` (`BEFORE INSERT OR UPDATE OF teacher_id`):**
   - Kiểm tra `IF NOT EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = NEW.teacher_id AND r.name = 'teacher')` → `RAISE EXCEPTION ... ERRCODE = 'check_violation'`.
   - `UPDATE OF teacher_id` giúp đổi tên lớp (`R3.Q9`) không chạy trigger.
   - Hạn chế đã biết: thu hồi role `teacher` (`R3.Q8`) thì lớp cũ vẫn còn (chỉ chặn lúc tạo/chuyển chủ lớp).
2. **`get_teacher_class_analytics(p_group_id uuid, p_teacher_id uuid) RETURNS jsonb` (`LANGUAGE sql STABLE`):**
   - `STABLE`: báo PostgreSQL hàm **chỉ đọc dữ liệu**, không sửa đổi DB, và trong cùng 1 câu lệnh luôn trả kết quả nhất quán.
   - 5 bước CTE: `members` → `assignments` → `subs` (đã nộp của đúng học sinh & đề lớp đó) → `first_sub` (`MIN(submitted_at)` theo `(user_id, test_id)`) → `weak` (`ORDER BY wrong_answers DESC LIMIT 3`).
   - Dùng **`NULLIF(sĩ_số * số_đề, 0)`** để lớp trống hoặc chưa giao đề **không bị lỗi chia cho 0** (trả `NULL`).
   - Dùng `COALESCE(jsonb_agg(...), '[]'::jsonb)` để nếu lớp chưa có câu sai nào vẫn trả mảng rỗng `[]` thay vì `null`.
   - `WHERE tg.id = p_group_id AND tg.teacher_id = p_teacher_id`: sai giáo viên hoặc sai lớp → trả `NULL`.

### 4.2. Của Vĩ ([vi_attempts_scoring.sql](../../../database/functions-triggers/vi_attempts_scoring.sql))
> ⚠️ **Nhắc an toàn:** File này **chỉ nạp trên DB demo local `psql`**, **tuyệt đối KHÔNG nạp vào Supabase** vì app lưu `submitted_at` trước rồi mới lưu đáp án!

1. **View `v_student_leaderboard`:** đóng gói logic `R4.Q3` thành Virtual View (không lưu vật lý). Dùng kỹ thuật **gaps-and-islands**:
   ```sql
   day - (ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY day))::int AS island_key
   ```
   Các ngày liên tiếp trừ số thứ tự tăng dần sẽ ra **cùng một `island_key`** → `GROUP BY user_id, island_key` đếm ra độ dài từng chuỗi! Cuối cùng xếp hạng bằng `DENSE_RANK() OVER (ORDER BY best_score DESC NULLS LAST, current_streak_days DESC, completed_attempts DESC)` (học sinh chưa thi xếp cuối, đồng hạng không nhảy số).
2. **Function `calc_sat_scaled_score(p_correct int, p_total int) RETURNS int` (`IMMUTABLE`):**
   - `IMMUTABLE`: đầu vào giống nhau thì **mãi mãi trả cùng kết quả**, không đọc bảng nào.
   - Công thức: `LEAST(800, GREATEST(200, (ROUND((200 + 600.0 * COALESCE(p_correct, 0) / p_total) / 10.0) * 10)::int))` — nhân `600.0` (kiểu numeric/float) để tránh phép chia nguyên bị cắt phần lẻ, làm tròn chục, rồi kẹp trong `[200, 800]`.
3. **Procedure `submit_and_grade_attempt(p_attempt_id uuid)` (`LANGUAGE plpgsql`):**
   - Khác `FUNCTION` (dùng trong `SELECT`, bắt buộc trả giá trị), `PROCEDURE` gọi bằng **`CALL submit_and_grade_attempt(...)`** chuyên thực hiện tác vụ ghi/nộp bài.
   - Kiểm tra `IF NOT FOUND` (attempt không tồn tại) và `IF v_submitted_at IS NOT NULL` (đã nộp rồi thì cấm nộp lại).
   - Chấm **MCQ** (so `selected_option_id = qco.option_id`).
   - Chấm **SPR** bằng regex + `SPLIT_PART(..., '/', 1/2)::numeric` **lồng `CASE`** để tránh lỗi ép kiểu chuỗi không phải số và tránh chia cho 0 (`<> 0`).
   - Tổng hợp điểm theo `mode` (`full_length` vs `sectional`), dùng `COUNT(*) FILTER (WHERE aa.is_correct)` và `MAX(scaled_score) FILTER (WHERE section_name = ...)`.
   - *Lưu ý kỹ thuật Long ghi ngày 27/12:* nên thêm `FOR UPDATE` ở câu `SELECT` đầu tiên để khóa dòng tránh hai phiên cùng nộp 1 lượt rỗng cùng lúc!
4. **Trigger `trg_lock_submitted_attempt_answers` (`BEFORE INSERT OR UPDATE OR DELETE`):**
   - Dùng `COALESCE(NEW.attempt_id, OLD.attempt_id)` vì khi `DELETE` thì `NEW` là `NULL` còn khi `INSERT` thì `OLD` là `NULL`!
   - Nếu `v_submitted_at IS NOT NULL`: chặn hết, **trừ đúng 1 ngoại lệ** `TG_OP = 'INSERT'` với 3 cột đáp án/điểm đều `NULL` (để `R4.Q5` Bước 0 tạo dòng trống cho câu bỏ qua rồi gắn nhãn lỗi).
5. **Trigger `trg_validate_attempt_answer_reason` (`BEFORE INSERT OR UPDATE`):**
   - Chặn gắn nhãn lỗi cho câu làm đúng (`IF v_is_correct IS TRUE`).
   - Chặn mượn nhãn của học sinh khác bằng **`IS DISTINCT FROM`** (khác `<>` vì `NULL IS DISTINCT FROM uuid` trả **`TRUE`**, an toàn trước giá trị `NULL`!).

---

## Phần 5 — Từ điển nhanh 25 cú pháp PostgreSQL / PL/pgSQL hay bị hỏi

| Cú pháp | Ý nghĩa ngắn gọn | Gặp ở đâu? |
| :--- | :--- | :--- |
| `::uuid`, `::int`, `::numeric`, `::date` | Ép kiểu nhanh của PostgreSQL | Khắp nơi (`R1`–`R4`) |
| `LEFT JOIN` vs `INNER JOIN` | Giữ cả dòng bảng trái dù không khớp (điền `NULL`) vs chỉ giữ dòng khớp | `R1.Q1`, `R1.Q3`, `R4.Q1–Q4` |
| `COUNT(col)` vs `COUNT(*)` | Bỏ qua `NULL` vs đếm mọi dòng (kể cả dòng `NULL-padded`) | `R1.Q1` |
| `CROSS JOIN` | Tích Đề-các (dùng với CTE 1 dòng để truyền tham số) | `R1.Q3`, `R4.Q7` |
| `WITH cte AS (...)` | CTE — chia query dài thành từng bước dễ đọc như lập trình | `R1.Q3`, `R4`, `get_teacher_class_analytics` |
| `CASE WHEN ... THEN ... ELSE ... END` | Rẽ nhánh ngay trong SQL (giống `if/else`) | `R1.Q2`, `R1.Q3`, `R1.Q5`, `R2.Q4` |
| `COALESCE(a, b)` | Trả về giá trị **khác `NULL` đầu tiên** | `R1.Q5`, `R4.Q1–Q4`, `calc_sat_scaled_score` |
| `NULLIF(a, 0)` | Nếu `a = 0` thì đổi thành `NULL` (tránh lỗi chia cho 0!) | `get_teacher_class_analytics` |
| `FILTER (WHERE cond)` | Đếm/tổng hợp có điều kiện ngay trong hàm aggregate | `R2.Q4`, `R2.Q6`, `R4.Q3` |
| `ROW_NUMBER() OVER (...)` | Đánh số thứ tự từng dòng theo nhóm/thứ tự (window function) | `R4.Q1–Q4` (`gaps-and-islands`) |
| `DENSE_RANK() OVER (...)` | Xếp hạng không tạo khoảng trống khi đồng hạng (`1, 1, 2`) | `R4.Q3`, `R4.Q4`, `v_student_leaderboard` |
| `NULLS LAST` | Đẩy các giá trị `NULL` (vd học sinh 0 bài thi) xuống cuối khi `DESC` | `R2.Q5`, `R4.Q3–Q4` |
| `ON CONFLICT (...) DO NOTHING` | Trùng khóa thì bỏ qua không báo lỗi (*idempotent*) | `R3.Q2`, `R3.Q4`, `R3.Q5`, `R4.Q5` |
| `RETURNING ...` | Trả về dòng vừa `INSERT`/`UPDATE`/`DELETE` khỏi cần `SELECT` lại | `R1.Q5`, `R1.Q6`, `R1.Q8–Q14` |
| `EXISTS` / `NOT EXISTS` | Đúng khi subquery có ít nhất 1 dòng / rỗng (dừng ngay khi gặp dòng đầu!) | `R3.Q13`, `ensure_test_publishable` |
| `IS DISTINCT FROM` | So sánh khác **an toàn với `NULL`** (`NULL` khác `'abc'` → `TRUE`) | `validate_attempt_answer_reason` |
| `AT TIME ZONE 'UTC'` | Đổi `timestamptz` sang giờ UTC tường minh trước khi cắt `::date` | `R4.Q1–Q4`, check #4 |
| `~ 'regex'` | Khớp biểu thức chính quy POSIX trong PostgreSQL | `R2.Q4` / `submit_and_grade_attempt` |
| `generate_series(1, N)` | Sinh bảng gồm các số từ `1` tới `N` | `r1-question-filter-index.sql` |
| `ANALYZE table_name;` | Cập nhật thống kê Catalog cho Query Optimizer | `r1-question-filter-index.sql` |
| `EXPLAIN (ANALYZE, BUFFERS)` | Chạy thật, in kế hoạch thực thi, thời gian và số trang buffer 8 KB | `r1-question-filter-index.sql` |
| `$$ ... $$` | Dollar-quoting bao thân hàm / khối `DO` khỏi cần escape nháy đơn | Mọi function & `DO` block |
| `TG_TABLE_NAME` / `TG_OP` | Biến hệ thống cho biết bảng và lệnh (`INSERT/UPDATE/DELETE`) bắn trigger | `enforce_question_type_consistency`, `lock_submitted_attempt_answers` |
| `IMMUTABLE` / `STABLE` | Khai báo độ "sạch" hàm: thuần toán / chỉ đọc DB (giúp Optimizer tối ưu) | `calc_sat_scaled_score`, `get_teacher_class_analytics` |
| `USING ERRCODE = 'check_violation'` | Gắn mã lỗi SQLSTATE chuẩn (`23514`) để bắt lỗi chính xác | Toàn bộ trigger + `verification-checks.sql` |
