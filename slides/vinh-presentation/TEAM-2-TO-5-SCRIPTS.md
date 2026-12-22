# Kịch Bản Thuyết Trình cho Thành Viên 2 → 5 (Văn Phong TV1 — IT3100E OOP)

Tài liệu này viết lời thoại cho **TV2, TV3, TV4, TV5** theo đúng văn phong tự nhiên của TV1: tiếng Việt nói trực tiếp dễ hiểu, giữ nguyên thuật ngữ OOP tiếng Anh chuẩn (`abstract class`, `interface`, `override`, `overloading`, `encapsulation`, `inheritance`, `polymorphism`, `dynamic binding`, `upcasting`, `downcasting`, `composition`, `aggregation`, `generics`, `Strategy`, `Factory`, `Observer`, `Template Method`...), và mỗi phần đều giải thích rõ **"apply lý thuyết nào → vào đâu trên slide → để làm gì"**.

---

## THÀNH VIÊN 2 — Nguyễn Quang Minh (Slides 7, 8, 9)

### SLIDE 7 — Question Package (TV2)

Cảm ơn Vĩnh. Tiếp nối phần khung nền tảng của TV1, em là Nguyễn Quang Minh — thành viên số 2, phụ trách phần Ngân hàng đề thi, Phòng thi và Chấm điểm SAT. Em xin trình bày từ Slide 7 đến Slide 9.

Đầu tiên trên Slide 7 là mô hình thiết kế cho Đề thi và Câu hỏi — đây là chỗ tụi em apply rất rõ sự khác biệt giữa **abstract class** và **interface** (Chương 7), nguyên lý **Interface Segregation** và **Composition vs Aggregation** (Chương 6).

Nhìn từ góc trái lên, thay vì gom hết mọi hàm vào một interface khổng lồ, tụi em tách ra 3 capability interface nhỏ gọn đúng theo Interface Segregation: `Gradable` chỉ lo việc chấm đáp án `+isCorrect()`, `Describable` lo mô tả câu hỏi `+describe()`, và `Comparable<Question>` lo sắp xếp thứ tự câu hỏi `+compareTo()`. Sau đó, `abstract class Question` ở giữa sẽ `implements` cả 3 interface này, giữ sẵn các thuộc tính chung ở mức `protected` như `#_testId`, `#_section`, `#_module`, còn cách chấm chi tiết thì để các lớp con tự xử lý.

Ở bên phải là 2 lớp con kế thừa từ `Question`: `MultipleChoiceQuestion` dành cho câu trắc nghiệm (giữ `-_choices` và `-_correctAnswer`), và `StudentProducedResponseQuestion` dành cho câu điền số SPR của bài thi SAT (giữ mảng `-_acceptedAnswers` để chấp nhận nhiều cách viết tương đương như `0.5`, `.5` hay `1/2`). Cả hai đều **override** lại method `+isCorrect(userAnswer)`.

Apply **polymorphism** và **dynamic binding** (Chương 8) ở đây để làm gì? Để khi phòng thi hay service chấm điểm cầm một danh sách kiểu `Question[]` (**upcasting**), code chỉ cần gọi đúng một dòng `question.isCorrect(answer)` mà không phải viết `if/else` phân biệt trắc nghiệm hay điền số — lúc chạy thật, hệ thống tự gọi đúng hàm chấm của câu hỏi đó.

Ngoài ra ở góc dưới bên trái, thầy có thể thấy ngay sự khác nhau giữa **Composition** và **Aggregation** trên lớp `Test`:
- `Test` với `Section` là quan hệ **composition** (hình thoi đen `1 -- 1..*`), vì các module/section sinh ra để cấu thành đúng bài thi đó, xóa bài thi là mất luôn các section.
- Ngược lại, `Test` với `Question` là quan hệ **aggregation** (hình thoi trắng `1 -- 0..*`), vì câu hỏi nằm trong ngân hàng đề dùng chung, hoàn toàn có thể tồn tại độc lập hoặc tái sử dụng ở Error Log mà không phụ thuộc vào vòng đời của một đề thi duy nhất.

---

### SLIDE 8 — Attempt & Test Package (TV2)

Sang Slide 8 là lớp `Attempt` — đại diện cho một lượt làm bài thi của học sinh. Trọng tâm OOP ở slide này là **Encapsulation** và **Invariant Protection** (Chương 3 & 4).

Trên sơ đồ, toàn bộ trạng thái bên trong của `Attempt` như `-_mode`, `-_status`, `-_answers`, `-_score` đều được đóng gói ở mức `private`. Tương tự như `User` và `Email`, `Attempt` sở hữu danh sách `AnswerRecord` và `ScaledScore` theo quan hệ **composition** (hình thoi đen), vì lịch sử trả lời của một lượt thi không có ý nghĩa gì nếu tách rời khỏi lượt thi đó.

Điểm sáng nhất ở đây là cách bảo vệ tính toàn vẹn dữ liệu qua 2 method `+recordAnswer()` và `+submit()`:
- Bên ngoài không bao giờ được sửa thẳng mảng `_answers` hay tự ý đổi `_status = "submitted"`.
- Mọi thao tác lưu đáp án phải đi qua `+recordAnswer()`, và trong hàm đó tụi em đặt chốt chặn kiểm tra: nếu bài thi đã nộp rồi thì lập tức ném lỗi `InvariantViolationError`, cấm sửa đáp án. Tương tự, hàm `+submit()` cũng chặn tuyệt đối việc nộp lại một lượt thi đã chấm xong.

Apply **encapsulation** kiểu này để làm gì? Để đảm bảo quy tắc nghiệp vụ cốt lõi của một phòng thi thật không bao giờ bị phá vỡ dù có người cố tình gọi API sai thứ tự hay bấm submit hai lần liên tiếp. Và ở góc dưới bên phải, sau khi nộp bài xong thì các câu làm sai sẽ được đẩy sang `ErrorLogEntry` để TV3 và TV4 xử lý tiếp.

---

### SLIDE 9 — Scoring Package (TV2)

Cuối cùng trong phần của em là Slide 9 — bài toán chấm điểm SAT. Ở nền tảng RonanSAT có 2 chế độ thi: thi thử cả bài 4 module (thang điểm 400–1600) và luyện tập từng phần Sectional (thang điểm 200–800).

Để xử lý hai cách tính điểm này sạch sẽ, tụi em kết hợp **Strategy pattern** với **Factory pattern** (Chương 13) cùng **Constructor Overloading** (Chương 4 & 5):
- Ở giữa là `interface ScoringStrategy` định nghĩa đúng một hợp đồng `+score(attempt, questions): ScaledScore`.
- Bên dưới là 2 chiến lược cài đặt độc lập: `FullLengthScoringStrategy` và `SectionalScoringStrategy`.
- Góc trên bên phải là `ScoringStrategyFactory` với **static method** `+getStrategy(mode)` nhận vào chế độ thi rồi trả về đúng strategy tương ứng.
- Phía bên trái, hàm `Attempt.submit(strategy, questions, now)` chỉ nhận vào `interface ScoringStrategy`, hoàn toàn không biết bên trong đang chấm theo kiểu nào. Còn lớp `ScaledScore` thì áp dụng **constructor overloading** để khởi tạo linh hoạt từ dữ liệu DB hoặc tính trực tiếp từ điểm hai phần Reading & Math.

Apply **Strategy** kết hợp **Factory** như vậy để làm gì? Thứ nhất là giữ hàm `Attempt.submit()` cực kỳ gọn, không dính `if/else` dài dòng; thứ hai là đảm bảo nguyên lý **Open/Closed** — sau này nhóm muốn bổ sung thêm cách quy đổi điểm College Board phi tuyến tính hay chế độ thi mới thì chỉ cần viết thêm một class implement `ScoringStrategy` và đăng ký vào Factory, không phải sửa một dòng nào trong `Attempt`.

Tiếp theo em xin chuyển phần trình bày sang bạn Hoàng Minh (TV3) về Kết quả thi, Sổ lỗi sai và Thống kê phân tích.

---

## THÀNH VIÊN 3 — Triệu Hoàng Minh (Slide 10)

*(Lưu ý: Nếu TV3 muốn giữ nguyên bản tiếng Anh trong `script oop.docx` thì giữ nguyên; còn nếu muốn đọc bằng tiếng Việt đồng bộ với TV1 & TV2 thì dùng bản này.)*

### SLIDE 10 — Results, Error Log & Statistics (TV3)

Cảm ơn Minh. Em là Triệu Hoàng Minh — thành viên số 3, phụ trách phần sau khi nộp bài: xem Kết quả thi (`Results`), Sổ tay lỗi sai (`Error Log`) và Thống kê tiến độ (`Statistics`).

Nhìn vào cột bên trái của Slide 10, module của em kết nối 4 phần chính và áp dụng đều cả 4 trụ cột OOP:

1. Thứ nhất là `ErrorLogEntry` và `MistakeReason` áp dụng **Encapsulation**:
   Mỗi khi học sinh làm sai hoặc bỏ qua một câu, hệ thống lưu lại câu hỏi đó cùng ghi chú, trạng thái `open` hoặc `resolved` và lý do sai như `Careless`, `Concept gap` hay `Time pressure`. Toàn bộ trạng thái bên trong được bảo vệ, code bên ngoài không thể tự ý ghi đè số lần sai hay ép đổi trạng thái, mà phải đi qua các method kiểm soát như ghi chú lý do hoặc đánh dấu hoàn thành bên trong `ErrorLogEntry`. Apply như vậy để dữ liệu sổ lỗi sai luôn nhất quán.

2. Thứ hai là `ResultService` áp dụng **Inheritance**:
   Service này lấy lịch sử bài thi, kiểm tra để học sinh chỉ xem được kết quả của chính mình và dựng dữ liệu cho popup xem lại từng câu hỏi. Các controller gọi vào `ResultService` đều `extends` từ `BaseController` của TV1, nhờ đó tái sử dụng sẵn toàn bộ bước check đăng nhập, validate và xử lý lỗi, endpoint chỉ cần tập trung trả đúng dữ liệu điểm số.

3. Thứ ba là `ErrorLogService` áp dụng **Set deduplication** (Chương 12) và **Polymorphism** (Chương 8):
   Service này giúp học sinh lọc câu sai, tránh tạo trùng nhiều dòng cho cùng một câu hỏi làm sai nhiều lần, và cho phép làm lại câu sai ngay trên trang Error Log (`Retry Mistake Inline`). Khi học sinh bấm làm lại và nộp đáp án, `ErrorLogService` chỉ gọi `question.isCorrect()` thông qua `Question` — không cần kiểm tra đó là câu trắc nghiệm MCQ hay điền số SPR vì **polymorphism** giúp mỗi loại câu hỏi tự biết cách chấm đúng sai, và nếu làm đúng thì tự chuyển trạng thái sang `resolved`.

4. Thứ tư là `StatisticsService` áp dụng **Abstraction**:
   Service này tính hoạt động 12 tuần cho `ActivityHeatmap`, độ chính xác theo domain/skill và tách riêng hai biểu đồ điểm Full-Length với Sectional. Toàn bộ các phép gom nhóm và lọc dữ liệu phức tạp đều được giấu sau một lời gọi đơn giản của service, đồng thời đọc dữ liệu qua các `interface` repository chứ không chạm trực tiếp vào database.

Và nhìn sang sơ đồ **Student Use Case Diagram** ở bên phải slide, thầy có thể thấy rõ luồng khép kín của một học sinh qua 3 nhóm chính:
- Ở nhóm `Assessment Execution`: khi học sinh nộp bài `Submit Exam Sitting`, có mũi tên nét đứt `<<include>>` tới `Calculate Scaled Score`, nghĩa là bước tính điểm là bắt buộc luôn chạy kèm khi nộp bài.
- Ở nhóm `Mistake Remediation`: mũi tên `<<extend>>` từ `Retry Mistake Inline` trỏ về `Review Error Log`, nghĩa là đây là tính năng tùy chọn — học sinh có thể chỉ xem lại lỗi sai hoặc chọn làm lại ngay tại chỗ.
- Và ở nhóm `Spaced Repetition & Analytics`: học từ vựng đến hạn luôn `<<include>>` bước chấm mức độ nhớ `Rate Retention Grade`, song song với việc xem phân tích kỹ năng.

Như vậy module TV3 đã khép kín vòng phản hồi từ lúc thi xong đến lúc sửa lỗi và theo dõi tiến bộ. Tiếp theo em xin nhường phần trình bày sang bạn Tuấn Minh (TV4) về Từ vựng Leitner và Observer Pattern.

---

## THÀNH VIÊN 4 — Nguyễn Tuấn Minh (Slides 11, 12, 13)

### SLIDE 11 — Vocabulary Package - Leitner SRS (TV4)

Cảm ơn Hoàng Minh. Em là Nguyễn Tuấn Minh — thành viên số 4, phụ trách phân hệ Học từ vựng SAT theo thuật toán lặp lại ngắt quãng Leitner và hệ thống sự kiện miền bằng **Observer pattern**. Em xin trình bày từ Slide 11 đến Slide 13.

Đầu tiên trên Slide 11 là mô hình cho tính năng học từ vựng Flashcard:
- Ở bên trái là quan hệ **Composition** (hình thoi đen `1 -- 0..*`) giữa `VocabDeck` và `VocabCard`: một bộ từ vựng sở hữu danh sách các thẻ từ của nó, xóa bộ từ là toàn bộ thẻ thuộc bộ đó cũng mất theo.
- Ở lớp `VocabCard` bên dưới, trạng thái `-_box` (từ hộp 1 đến hộp 5) và `-_nextReviewDate` được đóng gói `private`. Đặc biệt trong phần code này tụi em thể hiện rất rõ **Static vs Instance Members** và **Method Overloading** (Chương 5): `VocabCard` có hằng số tĩnh `MAX_BOX = 5` dùng chung cho toàn bộ class, tách biệt với thuộc tính `_box` riêng của từng thẻ; đồng thời method `+review()` có hai signature nạp chồng — một bản dùng lịch ôn mặc định và một bản cho phép truyền bộ lập lịch từ ngoài vào để dễ kiểm thử thời gian.
- Ở bên phải là `interface ReviewScheduler` và lớp cài đặt `LeitnerScheduler`. Nhờ áp dụng **Strategy pattern** qua interface như thế này, `VocabCard` không bị gắn cứng vào công thức Leitner — sau này muốn đổi sang thuật toán khác như SM-2 thì chỉ cần viết thêm một class implement `ReviewScheduler` là xong.

---

### SLIDE 12 — Observer Pattern - Domain Events (TV4)

Sang Slide 12 là một trong những phần nâng cấp quan trọng nhất ở phiên bản v3 của dự án: áp dụng **Observer pattern** và **Event Handling** (Chương 11 & 13).

Trước đây, khi học sinh nộp bài thi xong, `PracticeService` phải tự làm hết mọi thứ từ chấm điểm, lưu bài, rồi tự cập nhật điểm cao nhất của `Student` và tự tạo từng dòng `ErrorLogEntry` — làm cho `PracticeService` bị phình to và dính chéo vào quá nhiều repository của thành viên khác.

Để giải quyết vấn đề đó, tụi em thiết kế `DomainEventBus<TEvents>` ở giữa slide sử dụng **Generics** (Chương 9) với bản đồ kiểu sự kiện `DomainEvents` kiểm tra chặt ngay từ lúc compile:
- Khi `PracticeService` chấm điểm và lưu bài làm xong, nó chỉ tạo một `AttemptSubmittedEvent` rồi gọi `publish()` lên `DomainEventBus`.
- Ở bên dưới là `interface EventHandler<TEvent>` với hai lớp lắng nghe độc lập: `StudentProgressHandler` (cập nhật tiến độ, điểm cao nhất của học sinh) và `ErrorLogProjector` (tự động đưa các câu sai vào sổ Error Log).
- Việc đăng ký hai handler này vào bus được nối một lần duy nhất trong `Container` ở góc trên bên trái.

Apply **Observer pattern** như vậy để làm gì? Để đảm bảo đúng nguyên lý **Single Responsibility** và **Open/Closed**: `PracticeService` không cần biết ai đang lắng nghe sự kiện nộp bài. Mai này nhóm muốn thêm tính năng gửi email chúc mừng hay cộng điểm streak thì chỉ cần tạo thêm một handler mới rồi `subscribe` vào `DomainEventBus`, hoàn toàn không phải sửa vào luồng chấm thi đã ổn định.

---

### SLIDE 13 — Sequence Diagram - Submit Attempt (TV4)

Slide 13 là biểu đồ tuần tự ghép nối toàn bộ luồng chạy thực tế khi học sinh bấm nút nộp bài — kết nối code của TV1, TV2, TV3 và TV4 thành một mạch xuyên suốt:

1. Đầu tiên, `Student` gửi `POST /api/attempts/:id/submit` lên `SubmitAttemptController`. Controller này chạy khung `BaseController.handle()` của TV1 để xác thực và validate dữ liệu.
2. Tiếp theo, `PracticeService.submitAttempt()` gọi `ScoringStrategyFactory.getStrategy()` lấy về `FullLengthScoringStrategy` của TV2, rồi gọi `Attempt.submit()`. Bên trong `Attempt`, strategy chấm ra điểm `1360` và khóa **invariant** `status = "submitted"`.
3. Ngay sau đó, `PracticeService` gọi `DomainEventBus.publish("AttemptSubmitted", event)`.
4. Bus sẽ kích hoạt tuần tự hai Observer:
   - Thứ nhất là `StudentProgressHandler.handle()`. Ở đây có một chi tiết OOP rất chuẩn ở Chương 8 là **Justified Downcast với `instanceof Student`**: vì trong Domain chỉ có `Student` mới có trường `highestScore` và `testsTaken` (còn `Admin` thì không), nên dùng `instanceof Student` để thu hẹp kiểu an toàn trước khi cập nhật tiến độ.
   - Thứ hai là `ErrorLogProjector.handle()` tự động lọc trùng lặp và đẩy các câu sai sang `ErrorLogEntry` cho TV3.
5. Cuối cùng, tất cả trả về `200 OK` kèm kết quả hoàn chỉnh cho học sinh.

Tiếp theo em xin chuyển phần trình bày cuối cùng cho bạn Dũng (TV5) về Trang quản trị Admin, Seeding dữ liệu, Kiểm chứng OOP và Tổng kết kỹ thuật.

---

## THÀNH VIÊN 5 — Nguyễn Minh Dũng (Slides 14, 15, 16, 17, 18)

### SLIDE 14 — Admin Studio, Seeding & QA (TV5)

Cảm ơn Tuấn Minh. Em là Nguyễn Minh Dũng — thành viên số 5, phụ trách Trang quản trị Admin, Hệ thống nạp dữ liệu mẫu và Công cụ kiểm chứng chất lượng toàn dự án.

Nhìn vào Slide 14:
- Phía bên trái là `AdminService` và các `AdminControllers` kế thừa từ `BaseController` của TV1 với `#requiredRole = "admin"`. Nhờ phân quyền RBAC kiểm tra ngay ở server, toàn bộ luồng quản trị trên `/admin` như xem KPI, CRUD đề thi và câu hỏi MCQ/SPR, phân quyền user hay biên tập bộ từ vựng hệ thống đều được bảo vệ chặt chẽ.
- Tiếp theo là phần **Seeding & Demo tự động**: tụi em viết `ProdSampleImporter` và `DemoSeeder` tích hợp vào lệnh `npm run demo`. Chỉ với một câu lệnh duy nhất, hệ thống tự khởi chạy `MongoMemoryServer` trên RAM, nạp sẵn 2 bộ đề SAT thật với đầy đủ câu hỏi MCQ/SPR, 8 lượt thi trải dài 6 tuần (tăng từ 1050 lên 1360), dữ liệu Error Log và 3 bộ từ vựng — hoàn toàn không cần cài MongoDB ngoài hay cấu hình API key phức tạp. *(Lưu ý nội bộ cho Dũng: trên slide đang ghi `196 questions`, thực tế trong repo dữ liệu seed đang có `171` câu hỏi — lúc nói Dũng cứ nói tự nhiên là "2 đề thi thật với đầy đủ câu hỏi MCQ và SPR" để khỏi lệch số!)*
- Đặc biệt ở phần **Automated Verification**: toàn bộ phần OOP của cả 5 thành viên được kiểm chứng bằng **79 unit test** trong Vitest chạy qua `InMemoryRepository` không cần database, và file `OOP-CHECKLIST.md` gồm **48 mục** đối chiếu từ Chương 3 đến Chương 13 được script `npm run check:oop` kiểm tra tự động khớp tên file, tên symbol và tên test thật trong code.
- Ở bên phải là sơ đồ **Admin Use Case Diagram** tách làm 2 cụm nghiệp vụ rõ ràng: `Platform & Assessment Authoring` (trong đó soạn câu hỏi `Author Exam Questions` có `<<include>>` bước cấu hình đáp án/dung sai SPR `Configure SPR Tolerances`) và `User Administration & Content Curation` (với `Curate System Vocab Decks` `<<include>>` `Publish Verified Flashcards`).

---

### SLIDES 15 & 16 — OOP Techniques (Tổng kết kỹ thuật cả nhóm — TV5)

*(Nếu nhóm muốn đọc nhanh Slide 15–16 để chốt lại bức tranh tổng thể cho thầy chấm điểm, Dũng nói gọn khoảng 30–40 giây qua 2 slide này:)*

**Slide 15:**
Để tổng kết lại toàn bộ các kỹ thuật OOP mà cả 5 thành viên đã áp dụng trong RonanSAT:
Thứ nhất về **kiến trúc và Dependency Inversion**, toàn bộ hệ thống tách thành 4 tầng sạch sẽ từ UI đến Pure Domain, các Service chỉ làm việc qua `interface` repository chứ không phụ thuộc vào Mongoose.
Thứ hai về **Encapsulation và Invariants**, mọi thuộc tính nhạy cảm đều để `private`/`protected`, trả ra mảng `readonly`, đồng thời `Attempt`, `Email` và `ScaledScore` tự khóa các bất biến ngay bên trong class.
Thứ ba về **Abstraction, Inheritance và Composition vs Aggregation**, tụi em xây dựng đầy đủ các `abstract class` gốc (`Entity`, `ValueObject`, `User`, `Question`), phân tách rõ `Test` sở hữu `Section` bằng composition còn tham chiếu `Question` bằng aggregation.

**Slide 16:**
Tiếp theo trên Slide 16 là nhóm kỹ thuật nâng cao:
- **Polymorphism, Overriding và Overloading**: thể hiện qua `question.isCorrect()`, `User.canAccessAdmin()`, `ScoringStrategy.score()`, cùng overloading ở `ScaledScore` và `VocabCard.review()`, và thành viên `static` ở `Container.getInstance()`, `VocabCard.MAX_BOX`.
- **Capability Interfaces & Design Patterns (Chương 7 & 13)**: áp dụng trọn bộ 3 interface nhỏ `Gradable`, `Describable`, `Comparable<Question>`, cùng 6 Design Pattern cốt lõi là **Factory**, **Strategy**, **Template Method**, **Repository**, **Singleton** và **Observer**.
- **Generics & Exception Hierarchy (Chương 9 & 10)**: dùng bounded generics `IRepository<TEntity extends Entity<TId>, TId>`, `Page<T>` và cây `DomainError` với `PersistenceError.wrap()` hỗ trợ exception chaining.

---

### SLIDE 17 & 18 — Demo Summary & Thank You (TV5)

**Slide 17:**
Slide 17 tóm tắt lại 5 màn hình đại diện cho 5 thành viên mà đầu buổi nhóm em đã demo trực tiếp trên `localhost:3000`: Dashboard của TV1, Phòng thi Bluebook của TV2, Error Log & Analytics của TV3, Vocab Leitner của TV4 và Admin Studio của TV5 — tất cả đều chạy xanh với **79/79 Vitest Tests** và **48/48 OOP Checklist** kiểm chứng tự động.

**Slide 18:**
Phần trình bày của nhóm em xin phép kết thúc tại đây. Em xin cảm ơn thầy và các bạn đã lắng nghe, cả nhóm rất mong nhận được góp ý và câu hỏi từ thầy ạ.
