# File 01: Khóa, Mô Hình ER, Ánh Xạ Sang 7 Bảng & Chuẩn Hóa (1NF → 2NF → 3NF)

File này gom đúng phần lý thuyết **Chương 01, 04, 05.1, 05.2** của môn IT3292E có mặt trong **Slide 4, 6, 7, 9** (bộ 36 slide) và **7 bảng ngân hàng đề/câu hỏi** của bạn. *(Lưu ý: môn mình chỉ học **1NF, 2NF, 3NF**, không học BCNF nên tuyệt đối không nhắc BCNF trước cô.)*

---

## 1. Các loại Khóa & Chính sách `ON DELETE` (Chương 01)

### Hiểu bằng ví dụ đời thường (5 giây nhớ luôn)
Tưởng tượng bảng hồ sơ sinh viên có: `mssv`, `cccd`, `ho_ten`, `lop`.
- **Superkey (Siêu khóa):** Bất kỳ nhóm cột nào đủ để chỉ ra đúng 1 bạn duy nhất. `{mssv}`, `{cccd}`, thậm chí `{mssv, ho_ten}` (dù `ho_ten` thừa vẫn là Superkey!).
- **Candidate Key / Minimal Key (Khóa ứng viên / Khóa tối tiểu):** Superkey nhưng **"bỏ bớt 1 cột nào là hết nhận diện được ngay"** — không thừa gì cả. Ví dụ: `{mssv}` và `{cccd}`.
- **Primary Key (PK — Khóa chính):** Chọn 1 Candidate Key ra làm "mã chính thức" đại diện cho dòng đó (không trùng, không được `NULL`), ví dụ `{mssv}`.
- **Alternate Key (Khóa thay thế):** Các Candidate Key còn lại không được chọn làm PK, ví dụ `{cccd}`.

### Đem áp thẳng vào phần của Vĩnh (cô rất hay chỉ bảng hỏi!)
| Bảng | Có những khóa nào? | Vì sao thiết kế vậy? |
| :--- | :--- | :--- |
| **`test_questions`** | **2 Candidate Key tối tiểu:** `(test_section_id, question_id)` *(PK)* và `(test_section_id, position)` *(UQ)* | Bỏ `test_section_id` thì 1 câu nằm ở nhiều module, vị trí số 1 cũng lặp lại ở mọi module → không nhận diện được dòng. Bỏ `question_id` hoặc `position` thì 1 module có nhiều câu → hỏng. Nên **cả 2 cặp đều tối tiểu**. |
| **`test_sections`** | Candidate Key: `{id}` *(PK)* và `{(test_id, section_name, module_number)}` *(UQ)*. Có thêm **`UQ(id, test_id)`** *(Superkey cố ý thêm!)* | Vì sao thêm `UQ(id, test_id)` dù `id` một mình đã là duy nhất? Vì để làm **đích cho Composite FK** từ `attempt_answers(test_section_id, test_id)`! |
| **`question_options`** | Candidate Key: `{id}` *(PK)* và `{(question_id, option_code)}` *(UQ)*. Có thêm **`UQ(question_id, id)`** *(Superkey cố ý thêm!)* | Để `question_correct_options` và `attempt_answers` dùng **Composite FK** khóa chặt: *"đáp án A phải là của đúng câu hỏi đó"*. |

> **Ví dụ siêu dễ nhớ cho Composite FK (tại sao cố ý thêm Superkey `UQ(question_id, id)`):**
> Giống cái **cuống vé xem phim** ghi cả **(Mã phòng chiếu, Số ghế)**. Bạn chỉ ghi mỗi *Số ghế* thì người cầm vé phòng 1 vẫn chui nhầm vào phòng 2 được. Ghi cả cặp rồi đối chiếu với `(question_id, id)` thì **khỏi có cửa chọn đáp án của câu 1 khi đang trả lời câu 2** (BR10) hoặc **trả lời câu hỏi không nằm trong đề thi đang làm** (BR11)!

### 3 chính sách `ON DELETE` (khi xóa dòng ở bảng cha thì bảng con ra sao?)
| Chính sách | Ví dụ đời thường | Áp vào bảng của Vĩnh trong `schema.sql` |
| :--- | :--- | :--- |
| **`CASCADE`** *(đi theo cha)* | Xóa bài viết Facebook → bình luận dưới bài cũng bay màu theo | `test_sections → tests`, `test_questions → test_sections`, `question_options → questions`, `question_correct_options → questions/options`, `question_spr_accepted_answers → questions`. *(Mất đề thì module của đề vô nghĩa.)* |
| **`RESTRICT`** *(cấm xóa)* | Đã xuất hóa đơn bán cái áo đó rồi → kế toán **cấm** xóa mặt hàng áo khỏi kho | `test_attempts → tests`, `attempt_answers → questions / test_sections / test_questions / question_options`. *(Đề/câu đã có học sinh thi rồi thì cấm xóa để không mất lịch sử! Muốn ẩn đề thì dùng `status = 'archived'` ở R1.Q14.)* |
| **`SET NULL`** *(bỏ trống chủ sở hữu)* | Tác giả nghỉ việc ở nhà xuất bản → sách đã in vẫn bán bình thường, chỉ để trống tên tác giả hiện tại | `tests.owner_user_id → profiles`. *(Xóa tài khoản người tạo đề không được làm mất đề đã `published`.)* |

---

## 2. Mô hình ER khái niệm (Chen) & Câu chuyện `position` (Chương 04 + Slide 9)

### Vì sao phải tách "ER khái niệm" khỏi "Bảng SQL"?
Cô từng góp ý: *bản cũ thiên về implement quá, chưa rõ nghiệp vụ tương tác ra sao.*
- **ER khái niệm (Chen):** Chỉ vẽ đúng những gì đời thật có và cách chúng tương tác — **hình chữ nhật** = Thực thể (đối tượng), **hình thoi** = Quan hệ (hành động nối giữa các đối tượng), **hình oval** = Thuộc tính (thông tin mô tả), **oval nét đứt** = Thuộc tính suy ra (tính được, không lưu). **Tuyệt đối không vẽ cột FK hay bảng trung gian kỹ thuật.**
- **Lược đồ quan hệ (Relational schema):** Mới là lúc biến bản vẽ đó thành các bảng thật trong PostgreSQL (thêm FK, tách bảng m–n, thêm `UNIQUE`, `CHECK`...).

### Câu chuyện "đinh" của phần Vĩnh: `position` nằm ở đâu? (BR03, BR04)
Cô đã hỏi thẳng câu này ở Review 1: *"Đổi `position` của một câu thì có thành một đề mới không?"*

**Ví dụ đời thường — Playlist nhạc:**
- Bài hát *"Chắc ai đó sẽ về"* (tương ứng **Question**) nằm ở **vị trí số 3** trong **Playlist Đi Làm** và nằm ở **vị trí số 8** trong **Playlist Đi Ngủ** (mỗi Playlist tương ứng 1 **TestSection/Module**).
- Nếu bạn kéo bài đó từ vị trí 3 lên vị trí 1 trong Playlist Đi Làm:
  - Playlist Đi Làm **vẫn là Playlist Đi Làm** (không đẻ ra playlist mới → **BR03: `Test` nhận diện bằng `test_id`, không bằng thứ tự câu**).
  - Bài hát đó **vẫn là bài hát cũ** (không đẻ ra bài hát mới → **BR04: `Question` nhận diện bằng `question_id`**).
  - Thứ thay đổi duy nhất là **con số thứ tự trên sợi dây nối** giữa *Playlist* và *Bài hát*!
- Vì vậy trên **Slide 9 (`3-tests-questions.png`)**, oval **`position`** treo ngay dưới hình thoi **`contain` (m–n)** giữa `TestSection` và `Question` — chứ không gắn vào `Test` hay `Question`.

### Kế thừa / Chuyên biệt hóa (Generalization / Specialization) — So sánh 2 cây trong ERD
- **Cây của Vĩnh: `Question` → `MCQ` / `SPR` (`{disjoint, total}`):**
  - **`disjoint`** = *loại trừ nhau*: 1 câu không thể vừa là trắc nghiệm vừa là tự nhập số.
  - **`total`** = *bao phủ hết*: đã là câu hỏi thì **bắt buộc** rơi vào 1 trong 2 loại (không có loại thứ 3 lửng lơ).
- **Cây bên phần Long: `User` → `Student` / `Teacher` / `Admin` (`{overlapping}`):**
  - **`overlapping`** = *được trùng nhau*: 1 người vừa là giáo viên vừa là học sinh tự luyện thi vẫn được!

### Bảng ánh xạ Slide 9 → 7 bảng vật lý của Vĩnh (học thuộc 1 bảng này là cân trọn Slide 9 + 12)
| Trên ERD (Slide 9) | Loại quan hệ / quy tắc ánh xạ (Chương 04) | Biến thành gì trong PostgreSQL? |
| :--- | :--- | :--- |
| **`Test`** *(Strong entity)* | Thực thể có khóa riêng → 1 bảng riêng, giữ nguyên PK | `tests` (`id` PK, `title`, `status`, `visibility`, `owner_user_id` FK) |
| **`Test` — `has (1–n)` — `TestSection`** | Quan hệ **1–n** → đặt FK của bên `1` sang bên `n` | `test_sections` có cột `test_id` FK → `tests(id)` |
| **`Question`** *(Strong entity)* | Thực thể độc lập, tồn tại trước khi gắn vào đề → 1 bảng riêng | `questions` (`id` PK, `question_type`, nội dung, `difficulty`, `domain`, `skill`... **KHÔNG có `section_id`, KHÔNG có `position`**) |
| **`TestSection` — `contain (m–n, position)` — `Question`** | Quan hệ **m–n** → **đẻ ra bảng mới**, mang theo thuộc tính của hình thoi (`position`) | `test_questions(test_section_id, question_id, position)` — PK là cặp 2 FK, thêm `UQ(test_section_id, position)` |
| **`Question` → `MCQ / SPR` (`{disjoint, total}`)** | Chuyên biệt hóa không chồng lấn → **1 bảng chung + 1 cột phân loại + trigger chặn sai loại** | Cột `questions.question_type` (`CHECK IN ('MCQ','SPR')`) + trigger `enforce_question_type_consistency()` |
| **`MCQ` — `has (1–n)` — `Option`** | Quan hệ **1–n** → bảng con giữ FK `question_id` | `question_options` (`id` PK, `question_id` FK, `option_code`, `option_text`, `display_order`) |
| **`MCQ` — `correct (1–1)` — `Option`** | Quan hệ **1–1** → bảng liên kết, khóa của 1 bên làm PK để chặn quá 1 | `question_correct_options(question_id PK, option_id)` + Composite FK `(question_id, option_id)` |
| **`SPR` — `accept (1–n)` — `AcceptedAnswer`** | Quan hệ **1–n** → bảng con giữ FK `question_id` | `question_spr_accepted_answers` (`id` PK, `question_id` FK, `accepted_answer`) |

*(Ghi nhớ thêm từ lý thuyết Chương 04 phòng cô hỏi thêm: **Weak entity** (thực thể yếu, không có khóa riêng) khi ánh xạ thì **gộp PK của thực thể chủ vào làm PK của nó**; **Thuộc tính đa trị** (double oval) thì tách bảng mới gồm `(PK thực thể, giá trị đó)` làm PK kép.)*

---

## 3. Phụ thuộc hàm (FD) & Chuẩn hóa 1NF → 2NF → 3NF (Chương 05.1 & 05.2)

### Phụ thuộc hàm `X → Y` là gì?
Nói cực bình dân: **Biết `X` là suy ra chắc chắn 100% `Y`, không bao giờ có 2 dòng trùng `X` mà khác `Y`.**
- Ví dụ: biết `question_id` = Q7 → chắc chắn biết đề bài *"Solve 2x + 5 = 11"*.
- Nhắc gọn 3 khái niệm Chương 05.1 nếu cô hỏi lý thuyết suông:
  - **Bao đóng `X+`:** từ tập cột `X` ban đầu, áp các mũi tên FD kéo theo ra được tối đa những cột nào (nếu `X+` ra hết bảng ⇒ `X` là Superkey!).
  - **Hệ tiên đề Armstrong:** Phản xạ (*có sẵn thì suy ra được*), Tăng trưởng (*thêm cùng cột vào 2 vế*), Bắc cầu (*A→B, B→C thì A→C*).
  - **Phủ tối tiểu (Minimal cover):** bộ FD gọn nhất nhưng vẫn tương đương bộ gốc (vế phải 1 cột, không thừa cột ở vế trái, không thừa cả FD).

### Vì sao phải chuẩn hóa? 3 "tai nạn" (Anomalies) trên bảng Excel gộp
Giả sử ai đó lười, gom tất cả `(section, question, position, question_text, skill, difficulty)` vào **1 bảng duy nhất** (Slide 31 dự phòng):

| section | question | position | question_text |
| :--- | :--- | :--- | :--- |
| Math 1 | Q7 | 3 | Solve 2x + 5 = 11 |
| Math 2 | Q7 | 8 | Solve 2x + 5 = 11 |
| Math 2 | Q9 | 1 | What is 3/4 of 20? |

Chuyện gì xảy ra?
1. **Update anomaly (Dị thường sửa):** Phát hiện Q7 gõ sai dấu `+` thành `-`. Phải sửa **2 dòng**. Lỡ sửa dòng Math 1 quên Math 2 → 2 nơi nói 2 kiểu khác nhau!
2. **Insertion anomaly (Dị thường thêm):** Admin mới soạn câu Q10 rất hay nhưng **chưa gắn vào module nào**. Không thêm vào được vì cột `section` và `position` nằm trong khóa chính không được để `NULL`!
3. **Deletion anomaly (Dị thường xóa):** Xóa module Math 2 đi → câu Q9 chỉ nằm ở mỗi Math 2 nên **bốc hơi luôn khỏi ngân hàng câu hỏi**!

### 1NF, 2NF, 3NF — thuộc lòng đúng 3 câu!
| Dạng chuẩn | Nói kiểu đời thường | Ví dụ trong dự án |
| :--- | :--- | :--- |
| **1NF** | **Mỗi ô chỉ chứa đúng 1 giá trị đơn** (không nhét cả `"A, B, C, D"` vào 1 ô). | Tách `question_options` và `question_spr_accepted_answers` thành từng dòng riêng → **17/17 bảng đạt 1NF**. |
| **2NF** | Đã 1NF, và **cột không khóa phải phụ thuộc vào *CẢ* khóa chính** (cấm kiểu **phụ thuộc một phần — Partial Dependency**, chỉ nhìn 1 mẩu của khóa ghép). | Ở bảng gộp trên, khóa là `{section, question}`, nhưng `question_text` chỉ phụ thuộc mỗi `question` → **vi phạm 2NF**. Tách ra `questions` và `test_questions` là sạch! |
| **3NF** | Đã 2NF, và **cột không khóa không được phụ thuộc *bắc cầu* qua một cột không khóa khác** (**Transitive Dependency**: PK → A → B). | Trong bảng `questions`: `id → skill → domain` (biết skill là biết domain) → bị phụ thuộc bắc cầu! |

*(Kiểm tra 2 tính chất của phép tách `questions` + `test_questions` theo Chương 05.2:*
- ***Lossless join (nối lại không mất/dư dòng giả):*** *cột chung là `question_id`, mà `question_id` lại là PK của `questions` (`question_id → question_text, skill...`) ⇒ JOIN lại y nguyên dữ liệu gốc!*
- ***Dependency preservation (giữ nguyên mọi FD):*** *`{section, question} → position` nằm ở `test_questions`, `question → question_text...` nằm ở `questions`, không mất quy tắc nào.)*

### Con số vàng phải thuộc lòng (khớp Slide 31, 32 dự phòng & `03-ER-TO-RELATIONAL-FD.md`)
- **Cả 17 bảng đạt 1NF.**
- **16/17 bảng đạt 2NF** (duy nhất `attempt_answers` chưa đạt nghiêm ngặt).
- **14/17 bảng đạt 3NF. Có đúng 3 bảng giữ dư thừa CÓ CHỦ ĐÍCH:**
  1. **`questions` (bảng của Vĩnh!):** `skill → domain` — trong dữ liệu của mình cả 22 kỹ năng SAT mỗi cái chỉ thuộc đúng 1 domain (`id → skill → domain`, vi phạm 3NF nghiêm ngặt). **Vì sao vẫn giữ?** Để lọc câu hỏi `R1.Q7` và làm báo cáo không phải JOIN thêm bảng tra cứu `skills(skill, domain)`.
  2. **`test_attempts`:** `total_score = reading_score + math_score` (phụ thuộc bắc cầu, vi phạm 3NF nghiêm ngặt). **Vì sao vẫn giữ?** Là kết quả chốt lúc nộp bài, lưu sẵn đọc lịch sử/xếp hạng nhanh, có `CHECK (total_score = reading_score + math_score)` khóa không cho lệch.
  3. **`attempt_answers`:** cột `test_id` chỉ phụ thuộc `attempt_id` — 1 phần của khóa `(attempt_id, question_id)` (vi phạm 2NF nghiêm ngặt, kéo theo không đạt 3NF). **Vì sao vẫn giữ?** Bắt buộc có để 4 **Composite FK** khóa chặt BR10/BR11 ngay tại database (câu hỏi phải nằm trong đề đang thi, option phải thuộc đúng câu). Chi phí: tốn thêm khoảng 16 byte/dòng (~22 MB trên bảng 201 MB), nhưng dữ liệu sạch tuyệt đối.
