# File 02: SQL (R1.Q1–Q14), Ràng Buộc vs Trigger & Transaction/ACID

File này gom trọn lý thuyết **Chương 02, 03, 07, 08** của môn IT3292E gắn thẳng vào **14 câu query `R1.Q1–Q14`** và **2 hàm / 5 trigger** của Vĩnh (**Slide 14, 15, 16, 17**). *(Muốn đọc mổ xẻ 100% từng dòng code SQL, xem [06-giai-thich-100-phan-tram-code-sql-va-trigger.md](./06-giai-thich-100-phan-tram-code-sql-va-trigger.md).)*

---

## 1. Đại số quan hệ (nói nhanh 30 giây nếu cô hỏi — Chương 02)

Trong SQL bạn gõ *mình muốn lấy cái gì*, còn **Đại số quan hệ (Relational Algebra)** là ngôn ngữ gốc đằng sau mô tả *lọc và ghép bảng theo từng bước*:
- **Selection (`σ`):** Lọc **dòng** đúng điều kiện → chính là mệnh đề `WHERE` (vd: `WHERE status = 'published'`).
- **Projection (`Π`):** Chọn **cột** cần lấy → chính là danh sách cột sau `SELECT` (khác nhỏ: đại số quan hệ tự bỏ dòng trùng, SQL muốn bỏ trùng phải thêm `DISTINCT`).
- **Join (`⋈`):** Ghép 2 bảng theo cột chung → `INNER JOIN`.
- **Left Outer Join (`⟕`):** Giữ **toàn bộ dòng bảng bên trái**, dù bảng bên phải không có gì khớp (chỗ thiếu điền `NULL`) → `LEFT JOIN`.
- **Aggregation (`G`):** Gom nhóm rồi đếm/tính tổng → `GROUP BY` + `COUNT/SUM/AVG/MAX/MIN`.
- *(Nhớ tên thêm 4 phép tập hợp nếu cô hỏi suông: `UNION` hợp, `INTERSECT` giao, `EXCEPT` hiệu, `×` tích Đề-các; và phép **Division `÷`** dùng cho câu kiểu "học sinh đã làm TẤT CẢ các đề".)*

---

## 2. Toàn bộ 14 query R1 của Vĩnh (`database/queries/R1-exam-question-bank.sql`)

Chia thành **4 cụm siêu dễ thuộc**:

| Cụm | Query | Làm gì? |
| :--- | :--- | :--- |
| **Xem đề & câu hỏi** | **R1.Q1** | Liệt kê đề `published` kèm các module và số câu trong từng module |
| | **R1.Q2** | Lấy danh sách câu hỏi của 1 module, sắp xếp theo `position`, phân loại `MCQ`/`SPR` |
| | **R1.Q3** | Lấy 4 lựa chọn của câu MCQ; có cờ `:exam_mode` để **giấu đáp án khi đang thi** |
| | **R1.Q4** | Lấy danh sách đáp án chấp nhận của câu SPR (vd `0.5`, `.5`, `1/2`) |
| **Xếp đề & lọc câu** | **R1.Q5** | **Đổi chỗ `position` 2 câu** trong 1 module *(Transaction 2 bước!)* |
| | **R1.Q6** | Gắn 1 câu có sẵn trong ngân hàng vào 1 module tại vị trí `position` |
| | **R1.Q7** | Lọc ngân hàng câu hỏi theo `domain`, `skill`, `difficulty`, `question_type` *(điểm đo index!)* |
| **Soạn đề & câu mới** | **R1.Q8** | Tạo đề mới ở trạng thái `draft` |
| | **R1.Q9** | Tạo 1 module (`test_sections`) cho đề vừa tạo |
| | **R1.Q10** | Tạo câu **MCQ** (câu hỏi + 4 lựa chọn + đáp án đúng) *trong 1 Transaction* |
| | **R1.Q11** | Tạo câu **SPR** (câu hỏi + các đáp án số tương đương) *trong 1 Transaction* |
| | **R1.Q12** | Gắn 2 câu vừa tạo vào module mới (vị trí 1, 2) |
| **Vòng đời đề** | **R1.Q13** | Đăng đề: `draft → published` *(trigger `trg_tests_publish_guard` canh gác!)* |
| | **R1.Q14** | Lưu trữ đề: `published → archived` *(thay cho xóa cứng vì `RESTRICT`!)* |

### 4 kỹ thuật "ăn điểm" trong R1 (hiểu kỹ 4 chỗ này là mai chém mượt!)

1. **R1.Q1 — Tại sao phải dùng `LEFT JOIN` và `COUNT(tq.question_id)`?**
   - Ví dụ đời thường: *Điểm danh các lớp học để in danh sách sĩ số*. Nếu dùng `INNER JOIN`, lớp mới mở **chưa có học sinh nào** sẽ **tàng hình mất luôn**.
   - Dùng `LEFT JOIN` thì đề/module rỗng vẫn hiện ra. Và **bắt buộc** đếm `COUNT(tq.question_id)` chứ không được đếm `COUNT(*)`! Vì một module rỗng khi `LEFT JOIN` vẫn sinh ra 1 dòng có `tq.question_id = NULL`: `COUNT(*)` đếm thành **`1`** (sai bét!), còn `COUNT(tq.question_id)` bỏ qua `NULL` nên trả đúng **`0`**.

2. **R1.Q3 — Ẩn đáp án khi đang thi ngay tại SQL (`exam_mode`)**
   - Dùng `WITH params AS (SELECT TRUE AS exam_mode)` rồi:
     - `LEFT JOIN question_correct_options qco ON qco.question_id = q.id AND NOT p.exam_mode` (đang thi thì **không thèm nối bảng đáp án** luôn!).
     - `CASE WHEN p.exam_mode THEN NULL WHEN qo.id = qco.option_id THEN TRUE ELSE FALSE END`.
   - **Vì sao làm vậy ở backend/SQL mà không lấy về rồi ẩn bằng UI?** Vì gửi đáp án xuống trình duyệt thì học sinh nhấn F12 mở tab Network là thấy sạch đáp án đúng!

3. **R1.Q5 — Đổi vị trí 2 câu: ví dụ "tráo nước giữa 2 cái cốc"**
   - Muốn tráo nước cam ở **cốc A** và nước lọc ở **cốc B**, bạn không đổ thẳng A sang B được vì nó tràn/lẫn — phải đổ ra **một vị trí tạm** trước!
   - Trong PostgreSQL cũng y chang: `UQ(test_section_id, position)` kiểm tra **ngay tức thì** (chứ không đợi cuối câu lệnh vì mình không khai báo `DEFERRABLE`). Nếu viết 1 câu `UPDATE ... CASE` đổi trực tiếp 1 ↔ 2, ngay lúc dòng đầu tiên đổi từ 1 thành 2 thì đã đụng ngay dòng kia đang giữ 2 → **báo lỗi trùng `UNIQUE`!** Còn gán tạm `-1` thì lại bị `CHECK (position > 0)` chặn!
   - **Cách giải an toàn (bọc trong `BEGIN ... COMMIT`):**
     - **Bước 1:** Đẩy cả 2 câu lên vùng trống phía trên: `position = position + (MAX(position) + 1)` (ví dụ module có 27 câu → đẩy tạm lên `29` và `30`, chắc chắn không đụng ai).
     - **Bước 2:** Giờ vị trí `1` và `2` đang trống tuyệt đối → dùng 1 lệnh `UPDATE ... CASE` gán chéo lại (`câu A → 2`, `câu B → 1`).
     - Bọc cả 2 bước trong **Transaction**: lỡ bước 2 lỗi thì bước 1 tự hủy (`ROLLBACK`), không bao giờ để lại câu lơ lửng ở vị trí 29!

4. **R1.Q10 / R1.Q11 & R1.Q14:**
   - **R1.Q10 / R1.Q11** bọc `BEGIN ... COMMIT` để câu hỏi, 4 lựa chọn và đáp án đúng cùng được lưu *trọn gói* — không bao giờ xảy ra cảnh lỗi mạng giữa chừng tạo ra câu MCQ cụt mất đáp án đúng.
   - **R1.Q14** đổi `status = 'archived'` thay vì chạy `DELETE FROM tests`, vì các bài đã thi (`test_attempts`) đang giữ `ON DELETE RESTRICT` tới `tests` để bảo vệ lịch sử thi. Đề `archived` sẽ biến mất khỏi `R1.Q1` (chỉ lọc `published`), nhưng lịch sử điểm cũ của học sinh vẫn nguyên vẹn!

---

## 3. Khi nào dùng Constraint vs Trigger? (Chương 07 + Slide 14)

### Ví dụ đời thường: "Khóa từ tại chỗ" vs "Bảo vệ chạy đi hỏi phòng khác"
- **Khóa từ tại chỗ (`PK`, `UNIQUE`, `FOREIGN KEY`, `CHECK`):** Rẻ, cực nhanh, không phải viết code. Cứ dùng cái này trước tiên!
  - `CHECK` chỉ kiểm tra được **1 dòng đang ghi** (vd: `position > 0`, `status IN ('draft','published','archived')`, `total_score = reading_score + math_score`). Trong PostgreSQL, **`CHECK` KHÔNG được chứa câu truy vấn con (`SELECT`) nhìn sang bảng khác**.
  - `FOREIGN KEY` chỉ kiểm tra được *"ID này có tồn tại ở bảng kia không"* (kể cả **Composite FK** kiểm tra được cả cặp cột!).
- **Bảo vệ chạy đi hỏi phòng khác (`Trigger`):** Chỉ dùng khi luật **bắt buộc phải nhìn sang bảng khác** mà `FK` thuần không diễn tả nổi, hoặc cần kiểm soát đúng thời điểm chuyển trạng thái.
  - **Nguyên tắc vàng từ slide bài giảng:** *Không viết trigger thay cho `CHECK`/`FK` đơn giản, tránh viết trigger đệ quy tự gọi chính nó, và cẩn trọng với trigger mức toàn DB.*

### Giải phẫu nhanh Trigger PostgreSQL (Mô hình ECA: Event – Condition – Action)
- **Thời điểm:**
  - **`BEFORE`:** Chạy *trước* khi dòng được ghi thật xuống bảng → chuyên dùng để **chặn dữ liệu xấu** (sai là `RAISE EXCEPTION`, dòng rác không bao giờ lọt vào bảng).
  - **`AFTER`:** Chạy *sau* khi dòng đã ghi → hay dùng để ghi lịch sử/log hoặc cập nhật bảng khác.
  - **`INSTEAD OF`:** **Chỉ dùng cho View** (để biến lệnh sửa trên View thành lệnh sửa lên bảng gốc).
- **Mức chạy:** **`FOR EACH ROW`** (chạy cho từng dòng bị đụng) vs **`FOR EACH STATEMENT`** (chạy đúng 1 lần cho cả câu lệnh dù sửa 100 dòng).
- **Biến đặc biệt:** **`NEW`** (giá trị mới khi `INSERT`/`UPDATE`), **`OLD`** (giá trị cũ khi `UPDATE`/`DELETE`), **`TG_TABLE_NAME`** (tên bảng vừa bắn trigger — nhờ biến này 1 hàm dùng chung cho nhiều bảng!).
- **Cú pháp đặc trưng PostgreSQL:** Khác Oracle viết luôn code trong trigger, PostgreSQL tách 2 bước: (1) tạo hàm `PL/pgSQL` có `RETURNS trigger` và `RETURN NEW;`, rồi (2) gắn hàm đó bằng `CREATE TRIGGER ... EXECUTE FUNCTION ...`.

### Thuộc lòng 2 hàm / 5 trigger của Vĩnh (Slide 17)

#### Hàm 1: `enforce_question_type_consistency()` — phục vụ **4 trigger** (BR06)
Dùng chung 1 hàm duy nhất (kiểm tra `TG_TABLE_NAME`!) thay vì chép 4 hàm giống nhau. Trước tiên nó tra `question_type` của `NEW.question_id` trong bảng `questions`, sau đó chia nhánh:

| Trigger gắn trên bảng | Sự kiện | Chặn cái gì? |
| :--- | :--- | :--- |
| `trg_attempt_answers_question_type` | `BEFORE INSERT OR UPDATE` | Câu **MCQ** mà nhét `text_answer` → chặn; câu **SPR** mà nhét `selected_option_id` → chặn |
| `trg_question_options_type` | `BEFORE INSERT` | Thêm lựa chọn A/B/C/D cho câu **SPR** → chặn |
| `trg_question_correct_options_type` | `BEFORE INSERT` | Đặt đáp án đúng dạng option cho câu **SPR** → chặn |
| `trg_spr_answers_type` | `BEFORE INSERT` | Thêm đáp án số chấp nhận cho câu **MCQ** → chặn |

- **Đo đánh đổi (Ablation — Phụ lục A báo cáo):** Chèn 250 đề (24.500 đáp án): **có trigger = 11.8 ms/đề**, **gỡ trigger = 10.4 ms/đề** (chênh đúng 1.4 ms/đề, ~12%). Đổi 1.4 ms lấy dữ liệu không bao giờ sai loại câu → **rất đáng giữ!** (Bỏ trigger thì gõ text vào câu MCQ vẫn lưu được nhưng R2.Q4 không bao giờ chấm được.)

#### Hàm 2: `ensure_test_publishable()` — trigger `trg_tests_publish_guard` (BR05, BR07, BR08)
Gắn `BEFORE UPDATE OF status ON tests FOR EACH ROW`.
- **Chỉ chạy khi chuyển trạng thái sang `'published'`** (`IF NEW.status = 'published' AND OLD.status <> 'published'`).
- **Nhờ `UPDATE OF status`:** admin sửa tiêu đề hay mô tả đề thì trigger **không thèm chạy** → không tốn thêm chi phí!
- **3 chốt chặn bên trong (nhớ nói rõ chốt số 3 mới thêm ngày 26/12!):**
  1. Đề **chưa có module nào** (`test_sections`) → `RAISE EXCEPTION`.
  2. Đề **chưa có câu hỏi nào** gắn vào module (`test_questions`) → `RAISE EXCEPTION`.
  3. *(Bổ sung ngày 26/12, check #9 trong `verification-checks.sql`)* Có câu hỏi **thiếu đáp án** (MCQ không có dòng trong `question_correct_options` VÀ SPR không có dòng trong `question_spr_accepted_answers`) → `RAISE EXCEPTION`.
- **Lưu ý trung thực nếu cô hỏi:** Trigger này canh `BEFORE UPDATE OF status`, nên nếu script seed `INSERT` thẳng một đề với `status = 'published'` ngay từ đầu thì nó không đi qua trigger (đây là chủ đích để script seed nạp bảng cha trước rồi mới nạp module/câu).

---

## 4. Transaction, ACID & Isolation Levels (Chương 08 + Slide 36 dự phòng)

### ACID qua ví dụ chuyển khoản ngân hàng 500k (4 chữ thuộc trong 15 giây)
- **A — Atomicity** *(Trọn gói: hoặc tất cả, hoặc không gì cả)*: Trừ tiền tài khoản A và cộng tiền tài khoản B phải đi chung. Lỗi ở bước cộng thì bước trừ phải quay xe (`ROLLBACK`). → *Áp ở `R1.Q5`, `R1.Q10`, `R1.Q11`, và `R2.Q4` của Vĩ.*
- **C — Consistency** *(Nhất quán trước & sau)*: Tổng tiền A + B không tự sinh ra hay biến mất; mọi ràng buộc (`CHECK`, `FK`, `UNIQUE`, trigger) đều được giữ nguyên sau transaction.
- **I — Isolation** *(Cô lập khi chạy đồng thời)*: Hai người cùng chuyển tiền không được nhìn thấy số tiền đang xử lý dở của nhau.
- **D — Durability** *(Bền vững)*: App đã báo "Thành công / Đã nộp bài" rồi thì dù server sập nguồn ngay giây sau, dữ liệu vẫn còn nguyên trên ổ cứng.

*(5 trạng thái sống của một Transaction từ lý thuyết: `Active` → `Partially committed` → `Committed`; hoặc nếu lỗi thì `Failed` → `Aborted`.)*

### 3 "bệnh" khi nhiều người chạy cùng lúc (Anomalies)
- **Dirty Read (Đọc bẩn):** Đọc trúng dữ liệu người kia sửa **chưa commit** (lát nữa người kia rollback → bạn đọc phải thứ chưa từng tồn tại!).
- **Non-Repeatable Read (Đọc không lặp lại):** Trong 1 transaction, bạn đọc *cùng 1 dòng* 2 lần mà ra 2 số khác nhau (do người kia vừa `UPDATE`/`DELETE` xong và commit).
- **Phantom Read (Bóng ma):** Trong 1 transaction, bạn đếm *cùng 1 điều kiện `WHERE`* 2 lần mà thấy lòi thêm/mất dòng mới (do người kia vừa `INSERT` thêm và commit). *(Ngoài ra còn Lost Update — ghi đè mất nhau, Inconsistent Retrieval, Serialization Anomaly.)*

### Điểm "ăn tiền" của PostgreSQL MVCC (thầy cô HUST rất hay hỏi!)
Nhờ **MVCC (Multi-Version Concurrency Control)** — mỗi dòng có thể giữ nhiều phiên bản theo thời điểm, người đọc không chặn người ghi:
1. **`Read Uncommitted` bị PostgreSQL đổi luôn thành `Read Committed`** (mức mặc định) ⇒ **Dirty Read KHÔNG BAO GIỜ xảy ra** ở PostgreSQL!
2. Từ **`Repeatable Read`**, PostgreSQL giữ cố định **1 ảnh chụp dữ liệu (snapshot)** cho toàn bộ transaction từ câu lệnh đầu tiên ⇒ **chặn luôn cả Phantom Read** (chặt hơn chuẩn SQL thường!). Chỉ còn *Serialization Anomaly* mới cần lên tới **`Serializable`**.

**Liên hệ thẳng thí nghiệm 2 phiên của nhóm (Slide 36 dự phòng):**
- Phiên A đếm sĩ số lớp 2 lần, giữa chừng phiên B thêm 1 học sinh và commit:
  - Ở `Read Committed`: đếm được **9 → 10** (vì mỗi câu `SELECT` lấy ảnh chụp mới nhất).
  - Ở `Repeatable Read`: đếm được **9 → 9**, chỉ sau khi A `COMMIT` rồi đếm lại mới ra **10**.
- Hai phiên cùng đăng ký `'Minh'` và `'minh'`: Phiên B phải **đứng chờ** phiên A (vì A chưa biết commit hay rollback); khi A commit, B văng lỗi `uq_profiles_username_lower`. Bài học: **dùng `SELECT` kiểm tra trước rồi mới `INSERT` vẫn hở**, `UNIQUE INDEX` ở tầng DB mới là chốt chặn cuối cùng!
