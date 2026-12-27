# Kịch Bản Thuyết Trình & Demo End-to-End — Database Lab (30 Phút, Nhóm 08)

Bộ kịch bản này khớp **100% với bộ 36 slide mới** (`docs/final-report/OTAS-Final-Report.pptx` / `.pdf`) và được viết theo **văn phong nói tự nhiên, mạch lạc, đọc thẳng từ đầu đến cuối vẫn mượt** — đồng thời lồng sâu tư duy thiết kế CSDL (lý do chọn, đánh đổi, thứ gì bị hỏng nếu viết khác) để cô Vũ Tuyết Trinh thấy rõ nhóm hiểu bản chất môn học IT3292E / IT3290E chứ không chỉ chép code chạy được.

> **Cách đọc nhanh trên sân khấu:**
> - Đoạn nằm trong dấu `>` là **lời thoại sạch để đọc/nói tự nhiên** (gạch đầu dòng ý phụ chỉ để liếc mắt).
> - Chỗ `[Hành động: ...]` là thao tác chuyển slide / bấm chuột / mở app / chuyển mic.
> - Tuyệt đối **không nhắc BCNF** (môn IT3292E chỉ dạy 1NF, 2NF, 3NF).

---

## 1. Phân bổ thời gian chuẩn 30 phút cho cả nhóm (3 người)

| Thời gian | Slide | Người nói | Nội dung chính | Thời lượng |
| :--- | :--- | :--- | :--- | :--- |
| `00:00 – 01:30` | **Slide 1–2** | **Vĩnh** | Mở đầu, bài toán thực tế (đề PDF leak nhiều watermark), 4 mục tiêu CSDL | `1.5 phút` |
| `01:30 – 06:30` | **Slide 3** | **Vĩnh** | **DEMO ĐẦU TIÊN:** PDF leak trên Desktop → toàn bộ 6 khu vực tính năng RonanSAT trên Supabase | `5.0 phút` |
| `06:30 – 09:00` | **Slide 4–7** | **Vĩnh** | Đối tượng nghiệp vụ, luồng 3 vai trò, BR01–BR17 (nhấn BR03–BR08), sửa sau Review 1 | `2.5 phút` |
| `09:00 – 10:30` | **Slide 8** | Long | ERD chi tiết 1: `profiles`, `teacher_groups`, `roles/user_roles` | `1.5 phút` |
| `10:30 – 12:00` | **Slide 9** | **Vĩnh** | ERD chi tiết 2: `position` trên `contain`, `{disjoint, total}`, Composite FK & 3NF | `1.5 phút` |
| `12:00 – 13:30` | **Slide 10** | Vĩ | ERD chi tiết 3: `test_attempts`, `attempt_answers`, `MistakeLabel` | `1.5 phút` |
| `13:30 – 15:30` | **Slide 11–12** | Long | ERD tổng quan + quy tắc ánh xạ ER → 17 bảng | `2.0 phút` |
| `15:30 – 17:00` | **Slide 13–14** | Vĩ | 17 bảng vật lý + thang chọn cơ chế ràng buộc (PK/UQ/CHECK/Composite FK/Trigger) | `1.5 phút` |
| `17:00 – 20:30` | **Slide 15–17** | **Vĩnh** | 42 query + **5 kỹ thuật SQL đặc sắc R1** + **5 trigger PL/pgSQL** (3 chốt publish guard) | `3.5 phút` |
| `20:30 – 22:00` | **Slide 18** | Vĩ | Chấm điểm `R2.Q4` / `submit_and_grade_attempt` trong 1 transaction (MCQ + SPR) | `1.5 phút` |
| `22:00 – 24:30` | **Slide 19–22** | Long | 13 query R3, trigger `trg_teacher_groups_role`, `R3.Q13` (`NOT EXISTS`), `get_teacher_class_analytics` | `2.5 phút` |
| `24:30 – 25:30` | **Slide 23** | Vĩ | Streak dẫn xuất bằng `gaps-and-islands` & `v_student_leaderboard` | `1.0 phút` |
| `25:30 – 27:30` | **Slide 24–26** | **Vĩnh** + Long | 2 bộ dữ liệu (seed 42), Đúng đắn (10/10 chặn, 9/9 checks), Benchmark Index (Long 6 dòng, Vĩnh 2 dòng) | `2.0 phút` |
| `27:30 – 29:30` | **Slide 27** | Long & Vĩ | Demo SQL trực tiếp trên bộ nhỏ (Vĩnh sẵn sàng mở R1 nếu cô hỏi) | `2.0 phút` |
| `29:30 – 30:30` | **Slide 28–29** | **Vĩnh** + Cả nhóm | Đối chiếu trọn đề cương IT3292E, phân công nhóm & cảm ơn / Q&A | `1.0 phút` |

*(Tổng thời lượng mục tiêu ~29–30 phút. Vĩnh chiếm ~15.5 phút vì gánh cả Mở đầu + Demo toàn sản phẩm + phần nghiệp vụ R1 + tổng kết đề cương; Long ~7.5 phút; Vĩ ~6 phút.)*

---

## 2. Checklist chuẩn bị trước giờ lên bục

- [ ] **File PDF đề SAT leak trên Desktop:** để sẵn 1 file PDF đề leak có nhiều logo/watermark chằng chịt, mở sẵn trên tab/cửa sổ riêng để bấm `Alt+Tab` phát hiện ngay.
- [ ] **App chạy thật:** chạy `npm run demo` ở thư mục gốc repo, đợi hiện `http://localhost:3000` (đã kết nối PostgreSQL trên Supabase).
  - ⚠️ **Tuyệt đối KHÔNG nạp `database/functions-triggers/vi_attempts_scoring.sql` vào Supabase** (app ghi `submitted_at` trước khi lưu đáp án nên trigger khóa bài sẽ chặn — chi tiết ở `ISSUES-VINH.md` mục 0).
- [ ] **2 cửa sổ trình duyệt tách session:**
  - Cửa sổ 1 (Student): `http://localhost:3000/auth` — sẵn `student@ronansat.com` / `StudentPassword123!`
  - Cửa sổ 2 (ẩn danh, Admin): `http://localhost:3000/auth` — sẵn `admin@ronansat.com` / `AdminPassword123!`
- [ ] **Slide mới 36 trang:** mở `docs/final-report/OTAS-Final-Report.pdf` toàn màn hình (hoặc `.pptx` chế độ Presenter View để nhìn notes).
- [ ] **1 bản in đen trắng** slide/báo cáo nộp cô ghi nhận xét.
- [ ] **Dự phòng SQL (nếu cô hỏi soi code R1):** mở sẵn VS Code hoặc `psql` tới:
  - `database/queries/R1-exam-question-bank.sql`
  - `database/functions-triggers/vinh_question_bank.sql`
  - `database/demo/verification-checks.sql`

---

## 3. Lời thoại End-to-End từng phần của Vĩnh

### PHẦN A — Mở đầu, Nỗi đau thực tiễn & Demo toàn bộ sản phẩm (`Slide 1 → Slide 3`, ~6.5 phút)

#### Slide 1 — Trang bìa
> `[Slide 1]` Em chào cô Vũ Tuyết Trinh và các bạn. Hôm nay nhóm 08 tụi em gồm em là Lê Đình Vĩnh, cùng hai bạn Hoàng Bảo Long và Nguyễn Phan Vĩ, xin trình bày đồ án môn Database Lab với đề tài **OTAS — Hệ thống cơ sở dữ liệu cho nền tảng luyện thi Digital SAT mang tên RonanSAT**.
>
> Để cô và cả lớp dễ theo dõi bức tranh tổng thể, nhóm tụi em xin phép đi theo trình tự hơi khác một chút: tụi em sẽ nêu nhanh bài toán thực tế rồi **demo ngay sản phẩm chạy thật từ đầu**, để mọi người nhìn thấy tận mắt lý do vì sao cần hệ thống này và các tính năng hoạt động ra sao. Sau đó, từng thành viên sẽ đi sâu giải thích kiến trúc cơ sở dữ liệu, các thiết kế đặc sắc và đánh giá hiệu năng gắn với đúng mảng mình phụ trách.

#### Slide 2 — Bài toán & Mục tiêu
> `[Slide 2]` Nói từ thực tế ôn thi của tụi em và rất nhiều bạn thi Digital SAT hiện nay: nguồn đề phổ biến nhất trên mạng lại là các file PDF đề leak trôi nổi, chằng chịt logo và watermark phủ kín cả đoạn văn lẫn hình vẽ. Đọc đề kiểu đó vừa mỏi mắt, rất dễ mất tập trung, vừa hoàn toàn không giống trải nghiệm thi trên máy tính của Bluebook.
>
> Chưa hết, kể cả khi tự chấm xong bằng file PDF hay Google Form, học sinh vẫn chỉ cầm trên tay một con điểm tổng — kiểu 1150 hay 1360 — chứ **không trả lời được ba câu hỏi cốt lõi nhất**: mình đang yếu kỹ năng nào để ôn trúng đích, mình có luyện đều mỗi ngày hay không, và bài thầy cô giao cho cả lớp có nộp đúng hạn không. Phía giáo viên cũng không có dữ liệu từng câu trả lời của cả lớp để biết cần dạy lại phần nào.
>
> Vì vậy cơ sở dữ liệu OTAS của tụi em xoay quanh 4 mục tiêu rõ ràng: một, giữ **một ngân hàng câu hỏi duy nhất** để tái sử dụng cho nhiều đề; hai, lưu trọn **mỗi lượt làm bài và từng câu trả lời**, kể cả khi học sinh làm lại nhiều lần; ba, hỗ trợ **giáo viên lập lớp, giao đề kèm deadline** và theo dõi ai nộp trễ; bốn, **tính điểm, chuỗi ngày học streak, bảng xếp hạng và kỹ năng yếu trực tiếp từ dữ liệu gốc** mà không phải tạo thêm mấy bảng copy dễ lệch nhau. Toàn bộ thiết kế gói gọn trong **17 bảng lõi**, **42 câu query SQL thuần**, **8 trigger dùng 5 hàm trigger** kèm **3 function/procedure**, và được kiểm chứng hiệu năng trên bộ dữ liệu lớn hơn **1,45 triệu câu trả lời**.

#### Slide 3 — Demo sản phẩm chạy trực tiếp (ĐƯA LÊN ĐẦU!)
> `[Slide 3 — rồi Alt+Tab mở file PDF đề SAT leak trên Desktop]`
> Trước khi vào ứng dụng, em xin mở nhanh một file PDF đề SAT leak mà học sinh vẫn hay phải tải về làm hiện nay. Cô và các bạn thấy đấy: logo với watermark đóng dấu chồng chéo ngay giữa đoạn đọc hiểu và cả trên bảng số liệu. Khi ngồi làm 2 tiếng đồng hồ mà mắt cứ phải lọc chữ qua một lớp logo như vậy thì rất khó chịu, phân tâm, mà cũng không có đồng hồ đếm giờ theo module hay máy tính Desmos tích hợp như phòng thi thật. Làm xong thì lại tự dò đáp án bằng tay, sai câu nào hôm sau quên mất vì không có chỗ gom lại.
>
> `[Alt+Tab sang cửa sổ trình duyệt http://localhost:3000 — đăng nhập sẵn student@ronansat.com]`
> Đó là lý do tụi em xây **RonanSAT**, chạy bằng Next.js và kết nối trực tiếp xuống **PostgreSQL trên Supabase** theo đúng lược đồ 17 bảng OTAS. Em xin đi nhanh qua trọn bộ 6 khu vực tính năng của sản phẩm:
>
> `[Hành động 1 — Trang chủ / (Home Dashboard)]`
> Đầu tiên là **Home Dashboard**: học sinh nhìn ngay được điểm gần nhất, điểm cao nhất, biểu đồ sparkline xu hướng điểm, hoạt động luyện tập trong tuần và số câu sai đang chờ ôn lại. Mọi con số đều được tổng hợp trực tiếp từ lịch sử làm bài trong database.
>
> `[Hành động 2 — Thư viện /practice]`
> Sang trang **Practice Library**: ở đây chia hai chế độ rất sát thực tế ôn thi là **Full-length** — làm trọn 4 module liên tiếp đúng thời gian thi thật — và **Sectional** — luyện riêng từng section hoặc từng module để cày điểm yếu. Các đề xuất hiện ở đây chính là những đề có `status = 'published'` và `visibility = 'public'` trong bảng `tests`.
>
> `[Hành động 3 — Phòng thi /test/[id]: mở 1 module, chỉ R&W chia đôi passage, Desmos ở Math, mark-for-review, navigator; làm thử 1 câu MCQ và 1 câu SPR ví dụ 0.5 hoặc 1/2]`
> Đây là **Phòng thi mô phỏng Bluebook**: giao diện sạch tuyệt đối, không một watermark nào gây nhiễu. Với Reading & Writing thì màn hình chia đôi — một bên đoạn văn, một bên câu hỏi. Sang phần Math có sẵn **máy tính Desmos** nhúng ngay trong phòng thi. Học sinh có đồng hồ đếm ngược theo từng module, bảng điều hướng câu hỏi, và nút **Mark for review** để đánh dấu câu phân vân quay lại sau.
> Ở đây có đủ hai dạng câu hỏi của Digital SAT: câu **trắc nghiệm MCQ** — chọn một phương án, và điều rất quan trọng về bảo mật là **lúc đang thi đáp án đúng thậm chí không rời khỏi SQL**, nên học sinh có mở DevTools F12 cũng không thấy đáp án. Còn với câu **tự điền số SPR**, học sinh gõ `0.5`, `.5` hay `1/2` đều được so khớp theo **giá trị số học tương đương** chứ không so chuỗi cứng.
>
> `[Hành động 4 — Bấm Nộp bài → /results/[id] và bấm mở popup xem lại 1 câu]`
> Em bấm nộp bài nhé — điểm quy đổi (thang **400–1600** cho Full-length hoặc **200–800** cho Sectional) xuất hiện ngay lập tức. Ở trang **Results chi tiết**, tụi em có số câu đúng từng module, lưới phân màu câu đúng — sai — bỏ trống, và bấm vào bất kỳ câu nào cũng mở ra popup so sánh đáp án của mình, đáp án đúng kèm lời giải chi tiết.
>
> `[Hành động 5 — Mở /error-log: lọc câu sai, gắn 1 nhãn lý do + note, bấm Retry → mở /statistics]`
> Toàn bộ câu sai hoặc bỏ trống sẽ chảy sang **Error Log**. Học sinh lọc được theo section, domain, skill, lý do sai hay trạng thái; tự gắn nhãn lý do như đọc nhầm đề hoặc thiếu kiến thức, ghi chú cách rút kinh nghiệm, và có thể bấm **Retry làm lại ngay tại chỗ** — làm đúng lại thì mục đó tự chuyển sang `resolved`.
> Tiếp theo là trang **Statistics**: tách riêng xu hướng điểm **Full-length (400–1600)** và **Sectional (200–800)** để khỏi làm méo biểu đồ, độ chính xác theo từng domain và skill, bản đồ nhiệt **12 tuần luyện tập**, phân bổ độ khó, khung giờ hay học và danh sách kỹ năng mạnh nhất — yếu nhất.
>
> `[Hành động 6 — Mở nhanh /settings rồi chuyển sang Cửa sổ ẩn danh đăng nhập admin@ronansat.com → vào /admin]`
> Ngoài trang **Settings** quản lý hồ sơ, ở góc nhìn **Admin Studio**, quản trị viên có dashboard tổng quan, CRUD đề thi theo vòng đời `draft → published → archived`, trình soạn câu hỏi **MCQ/SPR** (kể cả công thức LaTeX KaTeX và hình minh họa), và bảng phân quyền người dùng. Mọi quyền truy cập admin đều được kiểm tra ở phía server tại tầng controller chứ không chỉ ẩn nút trên giao diện.
>
> Riêng phần quản lý lớp học của giáo viên thì ứng dụng demo chưa dựng UI riêng, nên lát nữa tới Slide 27 bạn Long sẽ demo trực tiếp bằng SQL trên PostgreSQL. Còn bây giờ, tụi em quay lại phần trọng tâm của môn học: **phân tích nghiệp vụ, thiết kế CSDL và các kỹ thuật SQL/trigger đằng sau sản phẩm vừa rồi**.

---

### PHẦN B — Đối tượng nghiệp vụ, Workflow, BR & Sửa sau Review 1 (`Slide 4 → Slide 7`, ~2.5 phút)

#### Slide 4 — Các đối tượng nghiệp vụ
> `[Slide 4]` Đúng theo góp ý lần trước của cô là phải nói rõ các thực thể nghiệp vụ là gì *trước* rồi mới rút ra luật, em xin điểm nhanh 8 đối tượng cốt lõi trong bài toán:
> - Một **User** có thể mang vai trò Student, Teacher, Admin, hoặc nhiều vai trò cùng lúc — ví dụ thầy giáo vẫn có thể tự luyện đề.
> - **Question** là một câu hỏi nằm độc lập trong ngân hàng, có domain, skill và độ khó — **nó tồn tại trước khi bất kỳ đề thi nào dùng tới nó**. Câu hỏi chỉ thuộc một trong hai loại: **MCQ** (chọn 1, đúng 1 đáp án đúng) hoặc **SPR** (tự nhập số, so tương đương `0.5 = .5 = 1/2`).
> - **Test** gồm nhiều module **TestSection**, mỗi module có môn, số thứ tự và thời gian riêng.
> - **TestAttempt** là *một lần ngồi làm bài* của một học sinh trên một đề — làm lại sẽ tạo một attempt mới; bên trong có từng **AttemptAnswer** (có thể để trống).
> - **Class** do đúng một giáo viên sở hữu để ghi danh học sinh và giao đề có hạn; cuối cùng **MistakeLabel** là nhãn lý do sai do chính học sinh tự đặt.

#### Slide 5 — Luồng tương tác 3 vai trò
> `[Slide 5]` Nhìn theo từng hàng, mỗi hành động nghiệp vụ đều gắn thẳng với mã query SQL phía dưới: **Admin** soạn câu MCQ/SPR, ghép vào các module rồi đăng đề (`R1.Q8–Q13`). Khi đề đã `published`, **Teacher** tạo lớp, ghi danh học sinh, giao đề kèm hạn nộp và xem báo cáo cả lớp (`R3.Q3–Q5`, `R4.Q7–Q8`). Còn **Student** mở lượt thi, ghi câu trả lời, nộp bài chấm điểm, gắn nhãn câu sai rồi xem streak và bảng xếp hạng (`R2.Q1–Q4`, `R4.Q1, Q3, Q5`).

#### Slide 6 — Business Rules (BR01–BR17)
> `[Slide 6]` Từ luồng nghiệp vụ đó tụi em rút ra **17 Business Rules**, không đọc hết mà chỉ dừng ở 4 luật trọng yếu nhất: **BR03 & BR04** — đề được nhận diện bằng `id` riêng chứ không bằng thứ tự câu, `position` chỉ thuộc cặp `(module, câu hỏi)`; **BR09** — một attempt thuộc 1 học sinh, 1 đề và nộp đúng 1 lần; **BR14** — chỉ user có role `teacher` mới được tạo lớp; và **BR16** — streak không phải bảng độc lập mà suy ra từ các ngày nộp bài. Phần mảng em phụ trách là **BR03 đến BR08** xoay quanh định danh đề, `position`, vòng đời `draft/published/archived`, phân loại MCQ/SPR và đáp án đúng.

#### Slide 7 — Những gì đã sửa sau góp ý lần 1
> `[Slide 7]` Slide này ghi lại thẳng toàn bộ những điểm cô từng góp ý ở lần review đầu tiên và vị trí tụi em đã sửa trong bộ 36 slide mới: đưa mô tả nghiệp vụ lên trước BR (Slide 4–6); tách rõ `position` sang quan hệ `contain` (Slide 9 & 31); giải thích rõ BR7 cũ là trạng thái đề `draft/published/archived` có trigger bảo vệ (Slide 17); định nghĩa lại `TestAttempt` là 1 lần ngồi làm (Slide 4 & 10); thêm trigger chặn sai loại câu hỏi (Slide 17 & 25); gộp BR12 thừa thành Composite FK (Slide 14); bỏ hẳn bảng `user_streaks` (Slide 23); vẽ chuyên biệt hóa cho cả `profiles` lẫn `questions` (Slide 8, 9, 11); và tách bạch rõ 2 loại bảng xếp hạng, 2 loại báo cáo (Slide 33).
>
> Tiếp theo em xin mời bạn **Long** trình bày phần ERD chi tiết 1 về người dùng và lớp học ở Slide 8.

`[Chuyển mic sang Long — Slide 8 (~1.5 phút)]`

---

### PHẦN C — ERD chi tiết mảng Đề thi & Ngân hàng câu hỏi (`Slide 9`, ~1.5 phút)

> `[Slide 9 — nhận lại mic sau Long]`
> Cảm ơn Long. Đây là hình ERD khái niệm ký hiệu Chen cho mảng **Đề thi & Ngân hàng câu hỏi** của em. Trên hình có **ba quyết định thiết kế thú vị nhất** em muốn nói kỹ lý do:
>
> **Thứ nhất là vị trí của thuộc tính `position`.** Lần trước cô có hỏi: *"Đổi `position` đi thì có thành đề mới không?"* Câu trả lời là **không**. Tụi em hay ví nó giống như một bài hát: bài hát đó nằm ở vị trí số 3 trong playlist Đi Làm và vị trí số 8 trong playlist Đi Ngủ. Khi mình kéo đổi thứ tự bài hát trong playlist, bài hát không biến thành bài mới mà playlist cũng không biến thành playlist mới — thứ duy nhất đổi là **con số thứ tự trên sợi dây nối**. Vì vậy `position` nằm ngay dưới hình thoi `contain` (quan hệ m–n) giữa `test_sections` và `questions`.
> Khi ánh xạ xuống bảng vật lý, nó đẻ ra bảng `test_questions(test_section_id, question_id, position)` có **hai khóa ứng viên tối tiểu** là `{test_section_id, question_id}` và `{test_section_id, position}`. Nhờ tách vậy mà một câu dùng lại được ở nhiều đề, **tránh vi phạm 2NF** (sửa một lỗi chính tả là mọi đề dùng câu đó đều đúng theo), không dính dị thường thêm/sửa/xóa, và khi kiểm chứng theo lý thuyết phân rã thì cả phép tách **nối lại không mất/dư thông tin (lossless join)** lẫn **bảo toàn trọn vẹn phụ thuộc hàm (dependency preservation)**.
>
> **Thứ hai là cây kế thừa `questions → MCQ / SPR` dạng `{disjoint, total}`.** Khác với `profiles` bên phần Long là `{overlapping}` (một người vừa dạy vừa học được), một câu hỏi SAT **bắt buộc** chỉ là MCQ hoặc SPR chứ không thể lai tạp cả hai và cũng không có loại thứ ba. Khi chuyển sang bảng vật lý, thay vì tách thành 2 bảng rồi `UNION` mệt mỏi mỗi lần duyệt đề, tụi em gộp chung thành **1 bảng `questions` kèm cột `question_type`**, rồi đặt **4 trigger bảo vệ** để không bao giờ nhét nhầm lựa chọn A/B/C/D vào câu SPR hay đáp án số vào câu MCQ.
>
> **Thứ ba là hai điểm thiết kế có chủ đích ở tầng vật lý:** một là trên bảng `question_options`, tụi em cố ý thêm superkey **`UNIQUE(question_id, id)`** dù `id` đã là PK — nó giống **cuống vé xem phim ghi cả (Phòng chiếu, Số ghế)** để `question_correct_options` và `attempt_answers` dùng **Composite FK** khóa chặt BR10, khỏi có chuyện chọn đáp án của câu 1 cho câu 2. Hai là trên bảng `questions`, cả 22 kỹ năng SAT đều suy ra duy nhất 1 `domain` (`id → skill → domain` là phụ thuộc bắc cầu) — tụi em vẫn **giữ dư thừa có chủ đích** cột `domain` để câu lọc ngân hàng `R1.Q7` chạy nhanh mà khỏi phải `JOIN` thêm bảng phụ `skills`. Chính vì vậy trong toàn hệ thống có **14/17 bảng đạt chuẩn 3NF nghiêm ngặt** và 3 bảng ngoại lệ đều có lý do đo đếm rõ ràng (Slide 31–32 ghi đủ cả).
>
> Tiếp theo em xin mời bạn **Vĩ** trình bày phần ERD chi tiết 3 về lượt thi và nhãn lỗi ở Slide 10.

`[Chuyển mic sang Vĩ (Slide 10) → Long (Slide 11–12) → Vĩ (Slide 13–14) (~6.5 phút)]`

---

### PHẦN D — 42 Query, 5 Kỹ Thuật SQL Đặc Sắc R1 & 5 Trigger PL/pgSQL (`Slide 15 → Slide 17`, ~3.5 phút)

#### Slide 15 — Tổng quan 42 query
> `[Slide 15 — nhận lại mic sau Vĩ]`
> Cảm ơn Vĩ. Bước sang **Phần 3 — Thao tác dữ liệu và function**. Toàn bộ 42 câu SQL thuần của nhóm nằm trong `database/queries/`, chạy được trực tiếp bằng `psql` và chia làm 4 nhóm đúng theo phân công: **R1** (14 câu ngân hàng đề & câu hỏi, em phụ trách), **R2** (7 câu làm bài & chấm điểm, Vĩ), **R3** (13 câu người dùng & lớp học, Long), và **R4** (8 câu streak, bảng xếp hạng, nhãn lỗi, báo cáo lớp, Vĩ & Long). Ở phía dưới là danh sách các tính năng PostgreSQL tụi em dùng thật trong code như `WITH` CTE, Window functions, `FILTER`, `ON CONFLICT`, `RETURNING`, `jsonb`, PL/pgSQL và Expression Index.

#### Slide 16 — 5 kỹ thuật SQL đặc sắc & độc đáo trong phần R1 (SLIDE "ĐINH"!)
> `[Slide 16]` Trong 14 câu `R1.Q1–Q14`, tụi em không viết CRUD kiểu cho có mà cố tình xử lý triệt để các tình huống biên ngay trong SQL. Em xin nhấn vào **5 điểm thú vị và độc đáo nhất**:
>
> **Một — `R1.Q1` dùng `LEFT JOIN` kép kèm `COUNT(tq.question_id)` thay vì `INNER JOIN` và `COUNT(*)`.**
> Tại sao lại thiết kế như vậy? Vì khi admin vừa tạo một đề `published` mới hoặc thêm một module còn trống **0 câu hỏi**, nếu dùng `INNER JOIN` thì đề hay module 0 câu đó sẽ bị **lọc bay mất luôn** khỏi danh sách, không còn hiển thị để quản trị viên thấy mà bổ sung câu hỏi! Dùng `LEFT JOIN` sẽ giữ lại tất cả các đề và các module. Nhưng có một cái bẫy rất dễ dính khi dùng `LEFT JOIN`: một module rỗng vẫn sinh ra 1 dòng có `tq.question_id = NULL`. Nếu ai quen tay viết `COUNT(*)` thì nó sẽ đếm thành **1 câu** — sai hoàn toàn! Phải viết **`COUNT(tq.question_id)`** thì SQL mới bỏ qua `NULL` và trả đúng **`0`**.
>
> **Hai — `R1.Q3` ẩn đáp án đúng ngay trong câu lệnh `SELECT` bằng cờ `:exam_mode`.**
> Tụi em đặt điều kiện `AND NOT p.exam_mode` **ngay trong mệnh đề `ON` của `LEFT JOIN question_correct_options`**, kết hợp `CASE WHEN p.exam_mode THEN NULL`. Nghĩa là khi học sinh đang thi thật, database **thậm chí không nối bảng đáp án đúng**. So với việc lấy hết về backend rồi ẩn ở giao diện, cách này chặn rò rỉ từ gốc — học sinh có bật DevTools soi Network JSON cũng không bao giờ thấy đáp án.
>
> **Ba — `R1.Q5` hoán đổi vị trí `position` của 2 câu hỏi bằng transaction 2 bước.**
> Đây chính là minh họa trực tiếp cho BR03/BR04: đổi thứ tự câu không tạo đề mới. Nhưng nếu mình viết một câu `UPDATE ... CASE` đổi trực tiếp vị trí `1 ↔ 2` thì PostgreSQL sẽ **báo lỗi trùng `UNIQUE (test_section_id, position)` ngay tức thì**, vì ràng buộc này không khai báo `DEFERRABLE` nên kiểm tra ngay từng dòng; còn gán tạm `-1` thì lại bị `CHECK (position > 0)` chặn. Tụi em giải quyết giống như **tráo nước giữa hai cái cốc qua một chỗ trống thứ ba**: bọc trong **`BEGIN ... COMMIT`**, bước 1 đẩy tạm cả hai câu lên trên mức `MAX(position) + 1` (ví dụ module 27 câu thì đẩy tạm lên 29 và 30, chắc chắn không đụng ai), bước 2 mới dùng `UPDATE ... CASE` gán chéo lại vị trí gốc `1 ↔ 2`. Nếu bước 2 lỗi thì bước 1 tự `ROLLBACK` sạch — không bao giờ để lại câu lơ lửng ở vị trí 29.
>
> **Bốn — `R1.Q10` và `R1.Q11` thêm câu hỏi đa bảng trong 1 transaction + Composite FK.**
> Tạo câu MCQ phải ghi cả 3 bảng (`questions`, `question_options`, `question_correct_options`); tạo câu SPR ghi 2 bảng (`questions`, `question_spr_accepted_answers`). Bọc trong `BEGIN ... COMMIT` để đảm bảo **Atomicity**: hoặc xong trọn gói, hoặc không có gì — không bao giờ lọt ra câu MCQ cụt mất đáp án đúng. Đồng thời Composite FK `(question_id, option_id)` ở tầng schema chặn luôn lỗi trỏ nhầm đáp án đúng sang option của câu hỏi khác.
>
> **Năm — `R1.Q14` lưu trữ mềm (`archived`) thay vì `DELETE` cứng.**
> Trong schema tụi em áp rõ 3 chính sách `ON DELETE`: `CASCADE` cho dữ liệu con sở hữu hoàn toàn (như xóa đề thì xóa module), `SET NULL` cho chủ sở hữu mềm (`tests.owner_user_id`), và **`RESTRICT` cho lịch sử thi** (`test_attempts.test_id`). Nên một đề đã có học sinh thi thì không thể `DELETE` — muốn gỡ khỏi thư viện luyện tập thì `R1.Q14` chỉ chuyển `status = 'archived'`, đề tự biến mất khỏi `R1.Q1` nhưng điểm cũ và streak của học sinh vẫn nguyên vẹn.
>
> Tư duy chung của phần R1 này là: **đẩy tính đúng đắn, xử lý biên 0 dòng, chống lộ đáp án và tính nguyên tử xuống ngay tầng SQL và ràng buộc**, thay vì vá víu ở giao diện.

#### Slide 17 — 5 Trigger PL/pgSQL bảo vệ ngân hàng câu hỏi
> `[Slide 17]` Tiếp theo là tầng bảo vệ chủ động bằng trigger. Tụi em luôn tuân thủ nguyên tắc của môn học: **ưu tiên dùng constraint có sẵn trước** (`PK`, `UNIQUE`, `FK`, `CHECK`), và chỉ viết trigger khi luật bắt buộc phải **nhìn sang bảng khác** — vì `CHECK` trong PostgreSQL chỉ nhìn được một dòng đang ghi và **không cho phép viết subquery**.
>
> Em viết **2 hàm PL/pgSQL phục vụ 5 trigger**:
>
> Bên phải là **4 trigger bảo vệ loại câu hỏi (`BR06`)** gắn trên `question_options`, `question_correct_options`, `question_spr_accepted_answers` và `attempt_answers`. Thay vì copy-paste thành 4 hàm rời nhau, tụi em gom vào **một hàm duy nhất `enforce_question_type_consistency()`**, dùng biến đặc biệt **`TG_TABLE_NAME`** của PostgreSQL để biết bảng nào vừa bắn trigger mà kiểm tra đúng luật. Có một chi tiết nhỏ nhưng rất có chủ đích: riêng `attempt_answers` dùng `BEFORE INSERT OR UPDATE` vì học sinh có thể *sửa* câu trả lời khi đang thi; còn 3 bảng kia dùng `BEFORE INSERT`. Trong Phụ lục A báo cáo, tụi em có chạy **Ablation Study** đo chi phí thật khi chèn 250 đề tương đương 24.500 đáp án: có trigger là **11,8 ms/đề**, gỡ ra là **10,4 ms/đề** — chỉ chênh **1,4 ms mỗi đề (~12%)**, đổi lại dữ liệu sạch tuyệt đối, không bao giờ có câu MCQ mang `text_answer` mà hàm chấm bỏ sót.
>
> Bên trái là trigger thứ năm **`trg_tests_publish_guard`** (`BR05`, `BR07`, `BR08`), gắn **`BEFORE UPDATE OF status ON tests`**. Tại sao thêm **`OF status`**? Để khi admin chỉ sửa tiêu đề hay mô tả đề thì trigger **không chạy thừa**, tiết kiệm chi phí. Bên trong tụi em kiểm tra **đủ 3 chốt chặn** khi chuyển sang `'published'`:
> 1. Đề phải có ít nhất 1 module (`test_sections`).
> 2. Phải có ít nhất 1 câu hỏi được gắn vào module (`test_questions`).
> 3. **Bản cập nhật ngày 26/12:** mọi câu hỏi trong đề phải có đáp án — câu MCQ phải có dòng trong `question_correct_options`, câu SPR phải có ít nhất 1 dòng trong `question_spr_accepted_answers`. Em cũng đã bổ sung bài test **#9** trong `verification-checks.sql` để chứng minh chốt thứ 3 chạy đúng như dòng thông báo lỗi ở dưới cùng. *(Ngoài ra, vì trigger canh `UPDATE` nên script seed `INSERT` thẳng trạng thái `'published'` vẫn nạp được bảng cha trước rồi mới nạp module và câu hỏi sau.)*
>
> Tiếp theo em xin mời bạn **Vĩ** trình bày phần chấm điểm trong một transaction ở Slide 18.

`[Chuyển mic sang Vĩ (Slide 18) → Long (Slide 19–22) → Vĩ (Slide 23) (~6 phút)]`

---

### PHẦN E — Dữ liệu kiểm thử, Đúng đắn & Hiệu năng Index R1.Q7 (`Slide 24 → Slide 26`, ~2 phút phần Vĩnh)

#### Slide 24 — Hai bộ dữ liệu kiểm thử
> `[Slide 24 — nhận lại mic sau Vĩ]`
> Cảm ơn Vĩ. Bước sang **Phần 4 — Đánh giá**, đúng yêu cầu của cô, tụi em chuẩn bị hai bộ dữ liệu sinh bằng script `generate-large-dataset.ts` dùng bộ sinh số giả ngẫu nhiên `mulberry32` với **seed cố định là `42`** — nhờ vậy ai chạy lại cũng ra y chang từng dòng:
> - **Bộ nhỏ** (20 user, 2 lớp, 47 attempt, 3.305 câu trả lời): đủ gọn để soi bằng mắt khi demo và kiểm tra đúng/sai từng con số.
> - **Bộ lớn** (1.000 user, 1.894 lớp, 18.940 attempt, **1,45 triệu câu trả lời**): dùng để đo hiệu năng query và index thực tế.
>
> Điều tụi em kỹ tính nhất là **tính hợp lý và nhân quả thời gian**: ngày từ tháng 7 đến **27/12/2026**, không có ai nộp bài trước lúc tạo tài khoản hay trước lúc vào lớp; có khoảng **1/3 câu sai**, có câu bỏ trống, có lượt đang làm dở, và cài sẵn đuôi streak cuối tháng 12 cho học sinh mẫu. Tụi em cũng thẳng thắn ghi nhận một hạn chế là trung bình mỗi lớp ở bộ lớn chỉ có **1,9 học sinh**, nên khi benchmark phần lớp học bạn Long có bơm tạm thêm 20.000 học sinh và 2.000 lớp rồi `ROLLBACK`.

#### Slide 25 — Kiểm tra đúng đắn
> `[Slide 25]` Về tính đúng đắn, bên trái là **10 kịch bản cố tình ghi dữ liệu sai** trên bộ nhỏ — từ student tạo lớp, đăng đề rỗng, thêm option cho SPR, ghi chữ cho MCQ, trùng username khác hoa thường, trùng `position`, chọn option câu khác, trả lời câu ngoài đề, tổng điểm lệch, và **kịch bản thứ 10** là đăng đề có câu thiếu đáp án — **cả 10 đều bị PostgreSQL chặn cứng**.
> Bên phải là kết quả tính chéo bằng **hai cách độc lập**: `300/300` lớp khớp giữa function báo cáo của Long và R4.Q7/Q8; `12.824/12.824` lượt thi đủ 2 phần khớp điểm giữa SQL và TypeScript; `1.036.520/1.036.520` câu MCQ khớp đáp án đúng; và **`9/9` khối `ASSERT`** trong file `verification-checks.sql` của em đều chạy qua không lỗi. *(Thêm lưu ý ngắn: sau ngày 25/12 bạn Vĩ cũng đã sửa xong `R2.Q4` để chấm đúng cả chế độ `sectional`.)*

#### Slide 26 — Đánh giá hiệu năng Index (Long nói 6 dòng đầu → Vĩnh nói 2 dòng cuối)
`[Nhường Long nói nhanh 6 dòng đầu của bảng (~1 phút), rồi Vĩnh chốt 2 dòng cuối (~1 phút)]`
> `[Slide 26 — chỉ vào 2 dòng cuối bảng]`
> Em xin nói nốt 2 dòng cuối là phần đo index lọc ngân hàng câu hỏi **`R1.Q7`**. Vì dữ liệu demo bám theo 2 đề SAT thật chỉ có khoảng **196 câu** — quá nhỏ như cuốn sổ tay vài trang nên PostgreSQL luôn chạy `Seq Scan` — nên script `r1-question-filter-index.sql` của em mở một **`BEGIN`**, bơm tạm thêm **60.000 câu hỏi**, chạy **`ANALYZE questions`** để cập nhật thống kê trong Catalog cho Query Optimizer không bị đoán sai, đo bằng `EXPLAIN (ANALYZE, BUFFERS)`, rồi **`ROLLBACK`** sạch không để lại rác.
>
> Kết quả trên 60.196 câu khi có composite index **`(skill, difficulty, question_type)`**: câu lọc `R1.Q7` giảm từ **18,8 ms xuống 11,2 ms** (~1,7 lần, đổi từ `Seq Scan` sang `Bitmap Heap Scan`), còn câu đếm chọn lọc giảm từ **16,2 ms xuống 5,7 ms** (~2,8 lần, chạy `Bitmap Index Scan`). Phần thời gian còn lại ở `R1.Q7` nằm ở bước kiểm tra thêm cột `domain` và **`Sort (top-N)`** gom ~8.000 dòng khớp để lấy 20 câu mới nhất theo `created_at DESC`. Nếu sau này cần nhanh hơn nữa thì tụi em **không cần sửa câu SQL**, chỉ cần nối thêm `created_at DESC` vào cuối index theo đúng nguyên tắc **cột bằng (`=`) đứng trước, cột sắp xếp (`ORDER BY`) đứng cuối**, chấp nhận đánh đổi index nặng hơn một chút và thao tác ghi chậm thêm tí xíu.
>
> Tiếp theo em xin chuyển sang Slide 27 để bạn **Long và Vĩ demo SQL trực tiếp** trên bộ dữ liệu nhỏ.

---

### PHẦN F — Demo SQL, Đối chiếu đề cương IT3292E & Tổng kết (`Slide 27 → Slide 29`, ~3 phút)

#### Slide 27 — Demo SQL trực tiếp (Long & Vĩ demo; Vĩnh đứng sẵn dự phòng)
`[Long & Vĩ chạy 5 bước SQL trên psql (~2 phút). Nếu cô đòi xem thêm R1, Vĩnh mở psql chạy ngay:]`
- Kiểm tra `R1.Q1`: tạo tạm 1 đề `published` có 1 module 0 câu → thấy vẫn hiện ra với `question_count = 0` (nhờ `LEFT JOIN` + `COUNT(tq.question_id)`).
- Kiểm tra `R1.Q5`: đổi vị trí câu 1 ↔ 2 trong transaction 2 bước → `tests.id` không đổi.
- Chạy `psql -v ON_ERROR_STOP=1 -f database/demo/verification-checks.sql` → in ra `verification-checks: ALL ASSERTIONS PASSED` (9/9).

#### Slide 28 — Đối chiếu toàn bộ đề cương IT3292E áp dụng trong OTAS
> `[Slide 28 — nhận lại mic sau demo SQL]`
> Trước khi kết thúc, em xin chiếu một slide tổng hợp nhanh để đối chiếu **trọn bộ 8 chương đề cương môn Cơ sở dữ liệu (IT3292E)** mà nhóm đã áp dụng thật vào sản phẩm OTAS chứ không dừng ở lý thuyết suông:
> - **Chương 1–2 (Mô hình quan hệ & toàn vẹn):** 17 bảng rõ ràng, `CHECK` miền giá trị, đủ 3 chính sách `CASCADE / RESTRICT / SET NULL`, và các **Composite FK** khóa chặt BR10–BR11.
> - **Chương 3 (Đại số quan hệ, SQL & View):** 42 query thuần gồm `LEFT JOIN` + `COUNT(cột)`, `NOT EXISTS` anti-join, CTE `WITH`, Window functions (`ROW_NUMBER`, `DENSE_RANK`), `FILTER`, `ON CONFLICT`, `RETURNING`, và view `v_student_leaderboard`.
> - **Chương 4 (Thiết kế ER, FD & 3NF):** đi đủ cả hai hướng **Top-down** (Chen ERD 15 thực thể, 16 quan hệ, 2 cây kế thừa `overlapping` / `disjoint`) và **Bottom-up** (14/17 bảng đạt 3NF nghiêm ngặt, 3 ngoại lệ có lý do đánh đổi rõ ràng).
> - **Chương 5–6 (Lưu trữ, Index & Xử lý truy vấn):** tận dụng B+-tree, so sánh Hash/GiST, Expression unique index `LOWER(username)`, composite index, cập nhật Catalog bằng `ANALYZE`, và phân tích trực tiếp `EXPLAIN ANALYZE` (`Seq Scan` → `Index/Bitmap Scan`, nhanh tới 160 lần; `NOT EXISTS` vs `LEFT JOIN`).
> - **Chương 7 (Bảo mật & Trigger toàn vẹn):** tuân thủ thang chọn constraint trước trigger, 8 trigger ECA `BEFORE ... FOR EACH ROW` bằng PL/pgSQL, ẩn đáp án ngay trong SQL bằng `exam_mode` và băm mật khẩu bằng bcrypt.
> - **Chương 8 (Giao dịch & Điều khiển đồng thời):** bọc giao dịch ACID cho các thao tác đa bước (`R1.Q5`, `R1.Q10–Q11`, `R2.Q4`/procedure) và kiểm chứng trực tiếp MVCC của PostgreSQL qua thí nghiệm 2 phiên `Read Committed` vs `Repeatable Read` ở Slide 36 dự phòng.

#### Slide 29 — Phân công nhóm & Cảm ơn
> `[Slide 29]`
> Cuối cùng là bảng phân công rõ ràng của nhóm 08 trên cùng một kho Git. Về phần em (Lê Đình Vĩnh), em phụ trách 7 bảng và 14 query ngân hàng đề & câu hỏi (`R1`), 2 hàm / 5 trigger bảo vệ loại câu và đăng đề, bộ script sinh dữ liệu & dựng DB demo, **9 kiểm tra `ASSERT`**, benchmark index `R1.Q7`, cùng ứng dụng web nối Supabase mà em đã demo ở đầu buổi. *(Mời Vĩ nói nhanh 1 câu cột của Vĩ, mời Long nói nhanh 1 câu cột của Long — lưu ý ERD là công việc chung của cả ba người.)*
>
> Nhóm 08 tụi em xin cảm ơn cô Vũ Tuyết Trinh và các bạn đã lắng nghe. Tụi em đã chuẩn bị sẵn các slide dự phòng (30–36) và SQL trên máy, xin mời cô đặt câu hỏi vấn đáp ạ!

---

## 4. Nhắc nhanh câu chuyển mic cho cả nhóm (giữ nhịp 30 phút)

| Điểm chuyển | Câu chốt ngắn để không bị khựng |
| :--- | :--- |
| Slide 7 → Slide 8 | Vĩnh → **Long:** *"Tiếp theo xin mời bạn Long trình bày hình ERD chi tiết 1 về người dùng và lớp học."* |
| Slide 9 → Slide 10 | Vĩnh → **Vĩ:** *"Tiếp theo xin mời bạn Vĩ trình bày hình ERD chi tiết 3 về lượt thi và nhãn lỗi."* |
| Slide 10 → Slide 11 | Vĩ → **Long:** *"Mời bạn Long ghép lại bức tranh tổng quan và quy tắc ánh xạ ER sang bảng."* |
| Slide 12 → Slide 13 | Long → **Vĩ:** *"Mời bạn Vĩ điểm nhanh 17 bảng vật lý và thang chọn cơ chế ràng buộc."* |
| Slide 14 → Slide 15 | Vĩ → **Vĩnh:** *"Phần 3 về truy vấn và trigger, xin mời bạn Vĩnh bắt đầu với 42 query và phần R1."* |
| Slide 17 → Slide 18 | Vĩnh → **Vĩ:** *"Tiếp theo mời bạn Vĩ nói về transaction chấm điểm `R2.Q4` và procedure nộp bài."* |
| Slide 18 → Slide 19 | Vĩ → **Long:** *"Mời bạn Long trình bày phần người dùng, lớp học, trigger và hàm báo cáo lớp."* |
| Slide 22 → Slide 23 | Long → **Vĩ:** *"Mời bạn Vĩ chốt phần tính streak `gaps-and-islands` không cần bảng riêng."* |
| Slide 23 → Slide 24 | Vĩ → **Vĩnh:** *"Sang Phần 4 đánh giá, mời bạn Vĩnh giới thiệu 2 bộ dữ liệu và kiểm tra đúng đắn."* |
| Slide 26 (giữa bảng) | Long → **Vĩnh:** *"Hai dòng cuối là benchmark lọc câu hỏi `R1.Q7` của bạn Vĩnh."* |
| Slide 26 → Slide 27 | Vĩnh → **Long & Vĩ:** *"Tiếp theo mời Long và Vĩ chạy demo SQL trực tiếp trên bộ dữ liệu nhỏ."* |
| Slide 27 → Slide 28 | Long/Vĩ → **Vĩnh:** *"Mời Vĩnh tổng kết đối chiếu đề cương IT3292E và phân công nhóm."* |
