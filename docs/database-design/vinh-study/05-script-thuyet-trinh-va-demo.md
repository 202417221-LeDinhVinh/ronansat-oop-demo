# Kịch Bản Demo & Thuyết Trình Database Lab — Lê Đình Vĩnh (Nhóm 08)

Kịch bản được viết đúng theo thứ tự buổi thuyết trình bạn chốt:
1. **Mở đầu, nêu big picture & Demo sản phẩm chạy trực tiếp** (giúp cô và cả lớp hiểu ngay bài toán trước khi nghe chi tiết DB).
2. **Chuyển sang phần phân tích Database theo phân công từng người** — dưới đây có sẵn trọn bộ lời thoại phần của Vĩnh (Slides 4–6, 9, 15–16, 24, 27 hai dòng cuối).

> **Mẹo đọc:** Phần nằm trong dấu `>` là **lời thoại sạch** để bạn nhìn nhanh và nói tự nhiên — không có ký hiệu rối mắt. Chỗ `[Hành động]` là nhắc thao tác bấm chuột/chuyển slide.

---

## Checklist chuẩn bị trước khi lên bục (làm sẵn từ chỗ ngồi)

- [ ] Chạy `npm run demo` ở thư mục gốc repo, chờ thấy server chạy ở `http://localhost:3000` (dữ liệu đã kết nối PostgreSQL trên Supabase).
- [ ] Mở sẵn 2 cửa sổ/tab trình duyệt:
  - Tab 1: `http://localhost:3000/auth` (sẵn tài khoản Student: `student@ronansat.com` / `StudentPassword123!`).
  - Tab 2 (ẩn danh để không đụng session Student): sẵn tài khoản Admin: `admin@ronansat.com` / `AdminPassword123!`.
- [ ] Mở sẵn slide `docs/final-report/OTAS-Final-Report.pdf` ở chế độ toàn màn hình.
- [ ] Có **1 bản in đen trắng** slide/báo cáo để gửi cô ghi nhận xét.
- [ ] *(Phòng hờ cô đòi xem SQL trực tiếp):* mở sẵn 1 cửa sổ terminal hoặc VS Code tới `database/queries/R1-exam-question-bank.sql`, `database/functions-triggers/vinh_question_bank.sql` và `database/demo/verification-checks.sql`.

---

## PHẦN 1 — Mở đầu, Big Picture & Demo sản phẩm (~4–5 phút)

### 1.1 Chào hỏi & Bức tranh tổng thể `[Slide 1 → Slide 2 → Slide 3]`

> `[Slide 1]` Em chào cô Vũ Tuyết Trinh và các bạn. Hôm nay nhóm 08 tụi em gồm em là Lê Đình Vĩnh, cùng hai bạn Hoàng Bảo Long và Nguyễn Phan Vĩ, xin trình bày đồ án môn Database Lab với đề tài OTAS — hệ thống cơ sở dữ liệu cho nền tảng luyện thi Digital SAT mang tên RonanSAT.
>
> Để cô và cả lớp dễ hình dung bức tranh lớn ngay từ đầu, em xin nói nhanh lý do tụi em cần bài toán này, rồi demo sản phẩm chạy thật trước khi từng thành viên đi sâu vào phần cơ sở dữ liệu mình phụ trách.
>
> `[Slide 2]` Nói ngắn gọn thì một bạn ôn thi Digital SAT sẽ làm rất nhiều đề luyện tập. Nếu chỉ làm trên giấy hay Google Form rồi ghi mỗi tổng điểm như 1150 hay 1360 thì chẳng giải quyết được ba câu hỏi quan trọng nhất: học sinh đang yếu kỹ năng nào, có chịu khó luyện đều mỗi ngày hay không, và bài thầy cô giao cho cả lớp có nộp đúng hạn không. Giáo viên cũng cần nhìn đúng những câu trả lời đó ở quy mô cả lớp chứ không chỉ một điểm số rời rạc.
>
> Vì vậy cơ sở dữ liệu của tụi em xoay quanh 4 mục tiêu: giữ một ngân hàng câu hỏi chung để dùng lại cho nhiều đề; lưu lại từng lần làm bài và từng câu trả lời kể cả khi làm lại; cho phép giáo viên giao bài theo lớp kèm hạn nộp; và tính điểm, chuỗi ngày học streak, bảng xếp hạng lẫn kỹ năng yếu trực tiếp từ dữ liệu đã lưu mà không phải ôm thêm mấy bản copy dễ bị lệch.
>
> `[Slide 3]` Nhìn lướt qua các đối tượng chính ngoài đời: một người dùng có thể là học sinh, giáo viên, admin hoặc giữ nhiều vai trò cùng lúc. Admin soạn câu hỏi vào ngân hàng — gồm trắc nghiệm MCQ và tự điền số SPR — rồi ghép thành đề thi theo từng module. Giáo viên lập lớp và giao đề có deadline. Học sinh vào làm bài tạo ra từng lượt thi TestAttempt và từng câu trả lời AttemptAnswer, sau đó tự gắn nhãn lỗi MistakeLabel cho các câu sai. Toàn bộ phần lưu trữ này nằm trên PostgreSQL gồm 17 bảng, 42 câu query, 6 trigger và 1 hàm báo cáo lớp.

---

### 1.2 Demo sản phẩm chạy trực tiếp trên Supabase PostgreSQL `[Chuyển sang trình duyệt — Slide 29]`

> Bây giờ em xin demo nhanh sản phẩm thật đang chạy bằng Next.js và kết nối thẳng với PostgreSQL trên Supabase.
>
> `[Hành động 1: Đăng nhập Student student@ronansat.com → Dashboard → vào trang Practice]`
> Đây là màn hình trang chủ của học sinh, dữ liệu được kéo thật từ database lên gồm điểm gần nhất, điểm cao nhất và các bài đã làm. Khi em mở thư viện luyện tập Practice, các đề hiển thị ở đây chính là những đề đã ở trạng thái published và phạm vi public trong bảng tests.
>
> `[Hành động 2: Mở 1 đề hoặc 1 module sectional → làm thử 1 câu MCQ + 1 câu SPR (vd nhập 0.5 hoặc 1/2 nếu gặp câu phân số) → bấm Nộp bài]`
> Trong phòng thi, hệ thống bám sát format Bluebook: có đồng hồ đếm giờ theo từng module, danh sách câu hỏi và đánh dấu xem lại. Với câu trắc nghiệm MCQ thì học sinh chọn một phương án, và điều quan trọng là lúc đang thi đáp án đúng không hề được gửi xuống trình duyệt. Còn câu tự điền số SPR thì học sinh có thể nhập dạng phân số hay số thập phân tương đương nhau đều chấm được. Em bấm nộp bài nhé — điểm quy đổi hiện ra ngay lập tức và được lưu xuống bảng test_attempts.
>
> `[Hành động 3: Mở trang Results chi tiết → sang Error Log gắn 1 nhãn lý do sai → mở Statistics]`
> Ở trang chi tiết kết quả, học sinh xem lại được từng câu đúng, sai, bỏ trống kèm lời giải. Các câu sai sẽ chảy sang trang Error Log để học sinh gắn nhãn lý do như đọc nhầm đề hoặc thiếu kiến thức rồi làm lại. Sang trang Statistics là xu hướng điểm theo thời gian, độ chính xác theo từng domain và skill, cùng bản đồ nhiệt lịch học 12 tuần — tất cả đều tính ra từ các câu trả lời đã lưu.
>
> `[Hành động 4: Chuyển sang Tab 2 (tài khoản Admin admin@ronansat.com) → vào Admin Studio → tab Quản lý đề & Câu hỏi, mở form thêm câu hỏi MCQ/SPR]`
> Cuối cùng ở góc nhìn Admin, đây là trang quản trị để tạo đề thi, thêm câu hỏi MCQ hoặc SPR và phân quyền người dùng.
>
> Riêng phần quản lý lớp học của giáo viên thì app demo chưa kịp dựng giao diện riêng, nên lát nữa bạn Long sẽ demo trực tiếp bằng SQL trên PostgreSQL. Còn ngay sau đây, tụi em sẽ chuyển sang phần chính của môn học: từng thành viên giải thích thiết kế và các tính năng database gắn với đúng phần nghiệp vụ mình phụ trách.

---

## PHẦN 2 — Phần Database của Vĩnh (Ngân hàng đề & câu hỏi, dữ liệu, benchmark) (~4–5 phút)

### 2.1 Phạm vi phân công & Chỉnh sửa sau góp ý của cô `[Slide 4 → Slide 5 → Slide 6]`

> `[Slide 4 & Slide 5]` Về phân công nhóm 08, nhóm tụi em chia làm 3 mảng dọc rõ ràng: em phụ trách ngân hàng câu hỏi và đề thi nhóm R1 gồm 14 query, hai hàm trigger, benchmark lọc câu hỏi, dữ liệu kiểm thử và phần ứng dụng nối Supabase. Bạn Vĩ phụ trách làm bài, chấm điểm, streak, xếp hạng và nhãn lỗi. Bạn Long phụ trách người dùng, lớp học, báo cáo lớp, ERD và thí nghiệm giao dịch đồng thời.
>
> Trong phần nghiệp vụ của em có 6 luật chính từ BR03 đến BR08: đề và câu hỏi có mã định danh riêng, thứ tự câu không tạo ra đề mới; đề đi theo vòng đời draft, published, archived; câu hỏi bắt buộc chỉ là MCQ hoặc SPR chứ không lai tạp; MCQ có đúng một đáp án đúng; còn SPR thì chấm theo giá trị số tương đương.
>
> `[Slide 6]` Có một điểm tụi em muốn nhấn mạnh là ở lần góp ý đầu tiên, cô có nhắc nhóm khá nhiều lỗi thiết kế. Em đã bám sát từng ý đó để sửa lại cùng nhóm: đưa phần mô tả đối tượng và luồng nghiệp vụ lên trước rồi mới rút ra Business Rules; tách rõ position ra khỏi câu hỏi và đề thi; bỏ hẳn bảng user_streaks vì streak tính được; gộp BR12 thừa thành composite foreign key; và bổ sung trigger chặn sai loại câu hỏi lẫn chặn đăng đề rỗng.

### 2.2 ERD Đề thi & Ngân hàng câu hỏi `[Slide 9]`

> `[Slide 9 — chỉ vào hình 3-tests-questions.png]`
> Đây là sơ đồ ER khái niệm theo ký hiệu Chen cho đúng mảng em phụ trách. Có hai chỗ thiết kế quan trọng nhất em muốn chỉ thẳng trên hình:
>
> Thứ nhất là vị trí của thuộc tính position. Cô từng hỏi tụi em là đổi vị trí câu hỏi thì có thành một đề mới không. Câu trả lời là không. Em hay hình dung nó giống như một bài hát có thể nằm ở vị trí số 3 trong playlist đi làm và vị trí số 8 trong playlist đi ngủ: kéo đổi thứ tự không biến bài hát thành bài mới, cũng không tạo playlist mới. Vì vậy position nằm ngay dưới hình thoi contain giữa TestSection và Question. Khi chuyển thành bảng thì nó sinh ra bảng liên kết test_questions có hai khóa ứng viên tối tiểu là cặp (module, câu hỏi) và cặp (module, vị trí). Nhờ tách vậy mà một câu dùng lại được ở nhiều đề và tránh hẳn lỗi vi phạm 2NF, sửa một chỗ lỗi chính tả là mọi đề dùng câu đó đều đúng theo.
>
> Thứ hai là cây kế thừa của Question xuống MCQ và SPR. Khác với User có thể vừa là giáo viên vừa là học sinh nên là overlapping, một câu hỏi bắt buộc phải là MCQ hoặc SPR chứ không bao giờ là cả hai — nên ở đây là disjoint và total. Khi ánh xạ sang bảng vật lý, tụi em gộp chung thành một bảng questions kèm cột question_type, rồi đặt trigger bảo vệ để không trộn lẫn dữ liệu hai loại. Ngoài ra bảng questions còn một chỗ giữ dư thừa có chủ đích là cặp skill và domain — vì 22 kỹ năng SAT mỗi cái chỉ thuộc đúng 1 domain, nên xét khắt khe thì còn phụ thuộc bắc cầu, nhưng tụi em giữ lại để lọc nhanh khỏi phải nối thêm bảng phụ skills.

### 2.3 14 Query R1 & 5 Trigger bảo vệ ngân hàng đề `[Slide 15 → Slide 16]`

> `[Slide 15]` Sang phần thao tác dữ liệu, trong tổng số 42 câu SQL của nhóm thì mảng R1 của em có 14 câu, đi trọn vòng đời: xem danh sách đề và câu hỏi từ Q1 đến Q4, xếp câu và lọc ngân hàng từ Q5 đến Q7, soạn đề và câu MCQ/SPR mới từ Q8 đến Q12, đăng đề ở Q13 và lưu trữ đề ở Q14.
>
> Trong đó có ba câu em thấy đáng chú ý nhất:
> Ở R1.Q1 tụi em dùng LEFT JOIN và đếm COUNT(tq.question_id) thay vì COUNT(*) để nếu một module chưa có câu nào thì vẫn hiện ra với số câu bằng 0 chứ không bị mất dòng hay đếm nhầm thành 1.
> Ở R1.Q3 khi cờ exam_mode bật lên là đang thi, câu lệnh chủ động không nối bảng đáp án đúng và trả NULL bằng CASE, đảm bảo học sinh có mở DevTools cũng không thấy đáp án.
> Còn ở R1.Q5 khi đổi chỗ hai câu trong cùng một module, vì ràng buộc UNIQUE (test_section_id, position) kiểm tra ngay từng dòng và CHECK cấm số âm, nên không cập nhật chéo trực tiếp được. Em làm theo kiểu tráo nước giữa hai cái cốc: bọc một transaction hai bước, bước một đẩy tạm hai câu lên trên mức MAX + 1 cho trống chỗ, bước hai mới gán chéo lại vị trí gốc. Lỗi giữa chừng thì tự rollback sạch. Và khi muốn gỡ đề cũ ở R1.Q14 thì em chuyển trạng thái sang archived thay vì DELETE, vì khóa ngoại từ bảng lịch sử thi để chế độ ON DELETE RESTRICT để không làm mất điểm cũ của học sinh.
>
> `[Slide 16]` Để bảo vệ ngân hàng câu hỏi ngay từ tầng database thay vì chỉ tin tầng ứng dụng, em viết hai hàm PL/pgSQL phục vụ năm trigger:
>
> Bốn trigger đầu dùng chung một hàm enforce_question_type_consistency(), nhờ biến TG_TABLE_NAME của PostgreSQL để biết đang chạy trên bảng nào. Nó chặn cứng mọi thao tác sai loại: thêm lựa chọn A B C D vào câu SPR, thêm đáp án số vào câu MCQ, hay ghi chữ vào câu trả lời của câu MCQ. Trong báo cáo phụ lục, tụi em có đo chi phí của trigger này khi chèn 250 đề tức khoảng 24.500 đáp án: chỉ chậm hơn 1,4 ms mỗi đề, khoảng 12%, đổi lại dữ liệu sạch hoàn toàn.
>
> Trigger thứ năm là trg_tests_publish_guard, gắn BEFORE UPDATE OF status trên bảng tests nên khi sửa tiêu đề hay mô tả thì trigger không chạy thừa. Em xin cập nhật thêm một chi tiết mới so với bản slide xuất ngày 25 tháng 12: trên slide lúc đó trigger mới chặn hai lỗi là đề chưa có module và đề chưa có câu hỏi; sang ngày 26 tháng 12 em đã bổ sung thêm chốt chặn thứ ba — bắt buộc mọi câu MCQ phải có đáp án đúng và mọi câu SPR phải có ít nhất một đáp án chấp nhận thì mới cho publish. Em cũng đã viết thêm bài test số 9 trong file verification-checks.sql để kiểm chứng trường hợp này chạy đúng.

### 2.4 Hai bộ dữ liệu kiểm thử & Đo hiệu năng Index lọc câu hỏi `[Slide 24 → Slide 27]`

> `[Slide 24]` Về dữ liệu kiểm thử, em viết script generate-large-dataset.ts dùng bộ sinh số ngẫu nhiên có seed cố định là 42 để ai chạy lại cũng ra y chang từng dòng. Nhóm chuẩn bị hai bộ: bộ nhỏ gồm 20 người dùng, 2 lớp và hơn 3.300 câu trả lời để demo và soi bằng mắt được; bộ lớn gồm 1.000 người dùng và khoảng 1,45 triệu câu trả lời để đo hiệu năng. Toàn bộ thời gian đều đúng nhân quả từ tháng 7 đến 27 tháng 12 năm 2026 — không ai nộp bài trước lúc tạo tài khoản hay trước lúc vào lớp — có khoảng một phần ba câu trả lời sai, có câu bỏ trống, bài làm dở và cài sẵn streak cuối tháng 12. Nhóm cũng thẳng thắn ghi nhận một hạn chế là ở bộ lớn mỗi lớp mới có trung bình 1,9 học sinh nên phần benchmark lớp học của bạn Long có bơm tạm thêm học sinh rồi rollback.
>
> `[Slide 27 — chỉ vào 2 dòng cuối bảng]` Cuối cùng là phần đo index của mảng câu hỏi cho câu R1.Q7. Vì bộ demo thực tế mới bám theo hai đề SAT mẫu khoảng 196 câu — quá nhỏ để PostgreSQL dùng index — nên script benchmark của em mở một transaction, bơm tạm thêm 60.000 câu hỏi, chạy ANALYZE cập nhật thống kê, đo bằng EXPLAIN ANALYZE rồi rollback sạch. Kết quả với index tổng hợp ba cột (skill, difficulty, question_type): câu lọc R1.Q7 giảm từ 18,8 ms xuống 11,2 ms, nhanh hơn khoảng 1,7 lần khi chuyển từ quét cả bảng sang Bitmap Heap Scan; còn câu đếm chọn lọc giảm từ 16,2 ms xuống 5,7 ms, nhanh hơn 2,8 lần. Phần thời gian còn lại nằm ở bước sắp xếp top 20 dòng mới nhất theo created_at và kiểm tra thêm cột domain. Nếu sau này muốn nhanh hơn nữa thì chỉ cần nối thêm created_at DESC vào cuối index theo nguyên tắc cột bằng đứng trước, cột sắp xếp đứng cuối — không cần sửa câu SQL.

---

### Câu chuyển mic (chọn 1 trong 2 tùy thứ tự nhóm chốt!)

- **Nếu nhường cho Vĩ nói tiếp (luồng Làm bài & Chấm điểm):**
  > Đó là toàn bộ phần ngân hàng đề, câu hỏi, dữ liệu và hiệu năng lọc của em. Tiếp theo xin mời bạn Vĩ trình bày phần làm bài, chấm điểm, ánh xạ chuẩn hóa, streak và bảng xếp hạng.

- **Nếu nhường cho Long nói tiếp (luồng Người dùng, Lớp học & Báo cáo lớp):**
  > Đó là toàn bộ phần ngân hàng đề, câu hỏi, dữ liệu và hiệu năng lọc của em. Tiếp theo xin mời bạn Long trình bày phần người dùng, lớp học, trigger kiểm tra vai trò, báo cáo lớp và thí nghiệm giao dịch đồng thời.
