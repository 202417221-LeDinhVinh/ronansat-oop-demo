# File 04: Tủ Đối Đáp Vấn Đáp & 8 Kịch Bản "Xóa Đi Viết Lại"

Cô Vũ Tuyết Trinh dặn rất rõ: *"Cô sẽ đổi yêu cầu hoặc dữ liệu rồi hỏi: còn chạy không, vì sao, sửa chỗ nào."* Đọc kỹ file này để mai cô có xoay kiểu gì cũng trả lời ngay được, gọn gàng, trúng tim đen.

---

## Phần A — 8 Kịch bản cô đổi yêu cầu / bắt "xóa đi viết lại"

### 1. "Đổi vị trí 2 câu trong 1 module (R1.Q5): xóa bước 1 đi, chỉ chạy 1 lệnh `UPDATE ... CASE` thôi có được không?"
- **Trả lời:** **Không được**, PostgreSQL báo lỗi trùng `UNIQUE (test_section_id, position)` ngay giữa chừng! Vì ràng buộc này kiểm tra tức thì từng dòng (không khai báo `DEFERRABLE`). Gán tạm `-1` cũng lỗi vì `CHECK (position > 0)`.
- **Cách làm đúng:** Bọc 2 bước trong `BEGIN ... COMMIT` (như ví dụ tráo nước 2 cái cốc qua cốc thứ 3):
  ```sql
  BEGIN;
  -- Bước 1: đẩy tạm 2 câu lên trên MAX(position)+1
  UPDATE test_questions tq
  SET position = tq.position + (
      SELECT COALESCE(MAX(tq2.position), 0) + 1
      FROM test_questions tq2
      WHERE tq2.test_section_id = tq.test_section_id
  )
  WHERE tq.test_section_id = :section_id
    AND ((tq.question_id = :q_a AND tq.position = :pos_a)
      OR (tq.question_id = :q_b AND tq.position = :pos_b));

  -- Bước 2: giờ vị trí gốc đã trống, gán chéo lại
  UPDATE test_questions
  SET position = CASE question_id
      WHEN :q_a THEN :pos_b
      WHEN :q_b THEN :pos_a
  END
  WHERE test_section_id = :section_id
    AND question_id IN (:q_a, :q_b);
  COMMIT;
  ```
- **Chốt:** Danh tính đề (`tests.id`) và câu hỏi (`questions.id`) **không hề đổi**, không tạo đề mới (BR03, BR04).

### 2. "Bỏ bảng `test_questions` đi, nhét `section_id` và `position` quay lại vào bảng `questions` thì sao?"
- **Trả lời:** **Hỏng cả 3 mặt:**
  1. **Không dùng lại được 1 câu hỏi cho nhiều đề/module** (phải copy cả dòng câu hỏi ra nhiều lần).
  2. **Vi phạm 2NF:** khóa thành `{section_id, question_id}` nhưng `question_text`, `skill`, `difficulty` chỉ phụ thuộc `question_id` (phụ thuộc một phần).
  3. **Dính đủ 3 dị thường:** sửa chính tả phải sửa nhiều dòng (**Update**), soạn câu mới chưa gắn đề không lưu được (**Insertion**), xóa module duy nhất mất luôn câu hỏi (**Deletion**).

### 3. "Giờ đề đổi sang dạng MCQ có thể có **NHIỀU đáp án đúng** (multi-select) thì em sửa chỗ nào?"
- **Chỉ đúng 2 chỗ:**
  1. **Bảng `question_correct_options`:** Hiện tại `PK` là `(question_id)` nên chặn mỗi câu tối đa 1 đáp án đúng. Sửa thành **PK kép `(question_id, option_id)`** — Composite FK `(question_id, option_id) → question_options` giữ nguyên!
  2. **Logic chấm MCQ (bên R2.Q4):** Không so bằng 1-1 nữa (`selected_option_id = qco.option_id`), mà phải cho học sinh lưu nhiều lựa chọn (đổi `attempt_answers`) rồi so 2 tập hợp đáp án bằng nhau hoàn toàn. *(Trigger `ensure_test_publishable()` không cần sửa vì nó chỉ kiểm tra `EXISTS` ít nhất 1 đáp án đúng!)*

### 4. "Cô đổi luật: muốn publish đề thì phải có **ít nhất 2 module** và **mỗi module phải có ít nhất 10 câu**."
- **Trả lời:** **Không phải sửa bảng, không phải sửa query R1.Q13**, chỉ sửa hàm `ensure_test_publishable()`:
  ```sql
  -- 1. Phải có ít nhất 2 module
  IF (SELECT COUNT(*) FROM test_sections WHERE test_id = NEW.id) < 2 THEN
      RAISE EXCEPTION 'cannot publish test %: need at least 2 modules', NEW.id
          USING ERRCODE = 'check_violation';
  END IF;

  -- 2. Mọi module đều phải có ít nhất 10 câu (LEFT JOIN để bắt cả module 0 câu!)
  IF EXISTS (
      SELECT 1
      FROM test_sections ts
      LEFT JOIN test_questions tq ON tq.test_section_id = ts.id
      WHERE ts.test_id = NEW.id
      GROUP BY ts.id
      HAVING COUNT(tq.question_id) < 10
  ) THEN
      RAISE EXCEPTION 'cannot publish test %: every module needs at least 10 questions', NEW.id
          USING ERRCODE = 'check_violation';
  END IF;
  ```
- **Điểm tinh tế để ghi điểm:** Nếu dùng `INNER JOIN` ở bước 2 thì module **0 câu** bị rớt mất, trigger sẽ bỏ sót! Dùng `LEFT JOIN` + `COUNT(tq.question_id)` mới bắt sạch.

### 5. "Xóa trigger `enforce_question_type_consistency()` đi, thay bằng `CHECK` trong bảng `question_options` được không?"
- **Trả lời:** **Không được**, vì trong PostgreSQL `CHECK` chỉ nhìn được các cột của **chính dòng đang ghi** ở bảng `question_options`, **không được viết subquery** sang bảng `questions` để xem câu đó là `MCQ` hay `SPR`.
- **Hậu quả nếu xóa trigger (Ablation Table 13 báo cáo):** Người dùng gõ `text_answer` cho câu MCQ hoặc thêm option A/B/C/D cho câu SPR đều **lọt vào DB hết** — lưu được nhưng lúc chấm bài `R2.Q4` không bao giờ chấm ra điểm câu đó!

### 6. "Admin muốn **xóa hẳn** một đề thi cũ đã có học sinh thi rồi. Sao không đổi `test_attempts.test_id` sang `ON DELETE CASCADE`?"
- **Trả lời:** **Không nên dùng `CASCADE`**, vì lỡ tay xóa 1 đề là **bốc hơi sạch lịch sử thi và điểm của hàng nghìn học sinh** (làm sai luôn cả streak và bảng xếp hạng!).
- **Cách nhóm chọn:** Để `ON DELETE RESTRICT` để khóa chặt lịch sử; muốn gỡ đề khỏi thư viện thì dùng **xóa mềm bằng `status = 'archived'` (`R1.Q14`)** — học sinh không thấy đề nữa, nhưng điểm cũ vẫn còn nguyên.

### 7. "Khử luôn phụ thuộc bắc cầu `skill → domain` trong bảng `questions` để cả bảng đạt chuẩn 3NF nghiêm ngặt thì sửa sao?"
- **Trả lời:** Tách bảng tra cứu:
  ```sql
  CREATE TABLE skills (
      skill  text PRIMARY KEY,
      domain text NOT NULL
  );
  ```
  Sau đó bỏ cột `domain` khỏi `questions` và cho `questions.skill` tham chiếu FK tới `skills(skill)`.
- **Đánh đổi:** Đẹp 3NF tuyệt đối và không lo 2 dòng cùng skill nhưng khác domain (hết Update anomaly); nhưng mọi câu lọc/báo cáo như `R1.Q7` hay `R4.Q8` đều phải `JOIN` thêm bảng `skills`. Nhóm giữ dư thừa có chủ đích và ghi rõ ở Slide 31 dự phòng & `03-ER-TO-RELATIONAL-FD.md`.

### 8. "Giờ người dùng chủ yếu lọc theo `domain` trước rồi mới tới `difficulty`, và hay lấy 20 câu mới nhất (`ORDER BY created_at DESC LIMIT 20`). Em sửa gì?"
- **Trả lời:** **Không cần sửa câu SQL `R1.Q7`**, chỉ tạo lại index đúng thứ tự cột: cột lọc bằng (`=`) đứng trước, cột sắp xếp đứng cuối!
  ```sql
  CREATE INDEX idx_questions_domain_difficulty_created
      ON questions (domain, difficulty, created_at DESC);
  ```
- Lúc đó PostgreSQL **bỏ luôn được bước `Sort (top-N)`** mà mình đã thấy tốn thời gian nhất ở `BENCHMARKS.md` (11.2 ms sẽ còn nhanh hơn nữa).

---

## Phần B — 10 câu hỏi nhanh cô dễ bắn thẳng vào Vĩnh

1. **Tại sao `R1.Q1` phải dùng `LEFT JOIN` và `COUNT(tq.question_id)` thay vì `INNER JOIN` và `COUNT(*)`?**
   > Vì `INNER JOIN` làm mất các đề/module mới tạo chưa có câu nào. Còn khi dùng `LEFT JOIN`, module rỗng vẫn sinh 1 dòng có `tq.question_id = NULL` — nếu dùng `COUNT(*)` sẽ ra `1` (sai), phải dùng `COUNT(tq.question_id)` mới bỏ qua `NULL` và trả đúng `0`.

2. **Tại sao `R1.Q3` lại giấu đáp án đúng bằng `CASE` ở SQL mà không lấy hết về rồi ẩn ở giao diện?**
   > Vì nếu API gửi cả đáp án đúng xuống trình duyệt lúc đang thi, học sinh chỉ cần mở DevTools (F12 → tab Network) là thấy sạch đáp án. Chặn ngay từ câu SQL với `AND NOT p.exam_mode` thì đáp án không bao giờ rời khỏi database!

3. **Tại sao `trg_tests_publish_guard` dùng `BEFORE UPDATE OF status` mà không dùng `AFTER UPDATE` hay `BEFORE UPDATE` chung chung?**
   > Dùng `BEFORE` để chặn *trước khi* trạng thái `'published'` kịp ghi vào bảng. Thêm `OF status` để admin sửa tiêu đề/mô tả không kích hoạt trigger thừa, đỡ tốn tài nguyên. *(Còn `INSERT` thẳng `'published'` là chừa đường cho script seed dữ liệu.)*

4. **Báo cáo PDF ngày 27/12 nói chưa chặn câu thiếu đáp án, sao Slide 17 và code của em lại có?**
   > Dạ bản báo cáo PDF cũ chưa kịp cập nhật phần bổ sung ngày 26/12 trong `ISSUES-VINH.md`. Hiện Slide 17, Slide 25, `schema.sql`, `vinh_question_bank.sql` và migration `20261226000000` đều đã bổ sung điều kiện thứ 3 vào `ensure_test_publishable()` (kiểm tra mỗi MCQ có correct option và mỗi SPR có ít nhất 1 accepted answer) kèm bài test #9 trong `verification-checks.sql` để khóa chặt BR07/BR08.

5. **Sao trong `database/schema.sql` lại có bảng `error_log_entries` và cột `test_attempts.mode` không thấy trên ERD?**
   > Đó là phần phụ lục vận hành của **app demo** chứ không nằm trong 17 bảng ER lõi của môn Database — trong `schema.sql` và `README.md` tụi em ghi chú rõ ranh giới này. App cần `mode` để biết bài làm là *full-length* hay *sectional* (giúp chấm đúng 1 module), còn `error_log_entries` phục vụ màn hình sổ câu sai gọn trên UI.

6. **File `verification-checks.sql` của em kiểm tra những gì?**
   > Có **9 khối `ASSERT`** tự động dừng ngay nếu sai: (1–2) thứ tự thời gian nhân quả (không nộp trước khi tạo tài khoản/vào lớp), (3) người giao bài luôn là chủ lớp, (4) học sinh mẫu có streak dương cuối 25–27/12, (5) trigger loại câu chặn thêm Option cho SPR, (6 & 9) publish guard chặn đề rỗng và đề có câu thiếu đáp án, (7–8) đủ 3 index câu hỏi và `R1.Q7` trả về dữ liệu thật.

7. **Sao bộ dữ liệu lớn chỉ có 196 câu hỏi giống bộ nhỏ, rồi đo `R1.Q7` lại bảo 60.196 câu?**
   > Vì bộ dữ liệu demo bám theo 2 đề SAT mẫu thật (196 câu). Khi đo hiệu năng bảng `questions` thì 196 câu quá bé nên PostgreSQL toàn chọn `Seq Scan`; vì vậy script `r1-question-filter-index.sql` mở `BEGIN`, bơm tạm thêm **60.000 câu**, `ANALYZE`, đo bằng `EXPLAIN ANALYZE`, rồi `ROLLBACK` sạch — không làm bẩn bộ dữ liệu chuẩn của nhóm.

8. **Bảng `test_questions` có mấy Candidate Key? Bảng `questions` có đạt 3NF không?**
   > `test_questions` có **2 Candidate Key tối tiểu**: `(test_section_id, question_id)` và `(test_section_id, position)`. Còn `questions` đạt 2NF nhưng **chưa đạt 3NF nghiêm ngặt** vì trong dữ liệu hiện tại mỗi kỹ năng (`skill`) chỉ thuộc 1 `domain` (`id → skill → domain`). Nhóm giữ dư thừa có chủ đích để lọc nhanh, và toàn schema là **14/17 bảng đạt 3NF**.

9. **Tại sao nhóm không tạo bảng `user_streaks` lưu sẵn streak cho nhanh?** *(câu hỏi chung cả nhóm hay bị dính)*
   > Vì streak bị đứt ngay khi học sinh **không làm gì cả** — lúc đó chẳng có lệnh `INSERT/UPDATE` nào chạy để mà reset cột streak về 0! Tính trực tiếp bằng `gaps-and-islands` trên `test_attempts.submitted_at` vừa luôn đúng, vừa chỉ tốn **0.3 ms** cho 1 học sinh (và 83 ms cho cả bảng xếp hạng).

10. **Em có dùng AI để dựng dự án này không? Em kiểm soát cái gì?**
    > Dạ có, nhóm có dùng AI hỗ trợ viết khung app và sinh code nhanh hơn như cô cho phép, nhưng **em tự nắm và kiểm chứng bài toán**: tự đối chiếu góp ý review 1 của cô để sửa ERD/`position`/BR, tự tái hiện lỗi trong `ISSUES-VINH.md` (ví dụ sửa publish guard thiếu đáp án, sửa `03-ER-TO-RELATIONAL-FD.md` bỏ BCNF cho khớp giáo trình), tự kiểm tra 9 khối `ASSERT` và đọc kế hoạch `EXPLAIN ANALYZE` để giải thích được *vì sao* giữ hay bỏ từng index và trigger.
