# Hướng Dẫn Demo End-Product & Lời Thoại Thuyết Trình (Lê Đình Vĩnh — TV1)

Tài liệu này gồm 2 phần để bạn chuẩn bị buổi demo và thuyết trình ngày mai:
1. **Đánh giá & bản speech tiếng Việt đã tinh chỉnh** (đã nạp vào Speaker Notes Slides 1–6 của `D:\Downloads\RonanSAT_HUST_Project_Slides_v2.pptx`).
2. **Kịch bản demo từng bước mọi tính năng của RonanSAT** (từ lúc khởi chạy đến hết các màn hình Student & Admin).

---

## Phần A — Đánh giá bản speech & các điểm đã fix

Khi rà soát lại bản speech trước đó theo góc nhìn đứng đọc trực tiếp trước thầy giáo và lớp, có **4 chỗ chưa ổn** đã được sửa sạch trong bản mới (`_v2.pptx`):
1. **Bỏ toàn bộ ký hiệu Markdown (`**`, `` ` ``):** Ở bản trước, các ký tự như `` `BaseController` `` hay `**Template Method**` dễ làm rối mắt khi nhìn nhanh trong PowerPoint Presenter View. Bản mới đã bỏ sạch để đọc trôi chảy.
2. **Chuyển từ văn viết liệt kê sang văn nói tự nhiên:** Thay các cụm hơi cứng kiểu *"nhấn mạnh điểm sáng..."*, *"tổng thể bài toán đặt ra..."*, *"đảm bảo bất biến dữ liệu"* bằng cách nói tự nhiên (*"Nói dễ hiểu thì..."*, *"Nếu thầy nhìn vào hình UML này..."*, *"Apply như vậy để làm gì?"*).
3. **Nối rõ mạch "Lý thuyết OOP nào → Apply vào đâu → Để làm gì" trên từng slide:** Mọi điểm nhấn OOP (`Separation of Concerns`, `Open/Closed`, `Dependency Inversion`, `Template Method`, `abstract class`, `inheritance`, `override`, `encapsulation`, `constructor`, `private`/`protected`, `composition`, `polymorphism`, `dynamic binding`, `exception chaining`, `generics`, `wildcard`, `Repository pattern`, `Singleton`, `Dependency Injection`) đều giữ nguyên tiếng Anh chuẩn và có câu giải thích tác dụng thực tế đi kèm.
4. **Chỉ nhắc đúng thứ có trên hình UML từng slide:** Đề cập chi tiết ký hiệu `-value` (`private`) của `Email`, `#_email/#_name/#_role` (`protected`) của `User`, quan hệ hình thoi đen `composition`, 7 subclass của `DomainError`, và ghi chú rõ khi nói sang `Page<T>` / `collectEntityIds(Entity<unknown>[])` ở tầng shared.

---

## Phần B — Lời thoại đọc trực tiếp (Slides 1–6)

### Slide 1 — Cover
> Em chào thầy và các bạn. Vừa rồi em đã demo xong toàn bộ các tính năng chạy thực tế của nền tảng RonanSAT. Tiếp theo, em xin phép đại diện nhóm mở đầu phần trình bày kiến trúc bên dưới, để giải thích xem đằng sau giao diện vừa rồi thì nhóm đã tổ chức code và apply các kiến thức OOP của môn IT3100E như thế nào.
>
> Em là Lê Đình Vĩnh, thành viên số 1, phụ trách phần Core Foundation, Auth và UI Shell. Khi làm việc nhóm 5 người, bọn em chia dự án thành 5 nhánh dọc độc lập từ TV1 đến TV5 để không ai giẫm chân lên code của ai. Em sẽ nói liền mạch từ Slide 1 đến Slide 6 về tổng quan bài toán và toàn bộ phần khung lõi OOP nền tảng của TV1, sau đó các bạn còn lại sẽ trình bày tiếp từng module nghiệp vụ của mình.

### Slide 2 — `Problem Statement`
> Nhìn vào bức tranh bài toán trên slide, nền tảng luyện thi Digital SAT của tụi em giải quyết 5 mảng việc chính:
> - TV1 là phần của em: dựng phần lõi nền tảng, hệ thống đăng nhập phân quyền Student/Admin và bộ khung giao diện Warm Studio dùng chung cho cả app.
> - TV2 làm phòng thi bấm giờ 4 module, hỗ trợ trắc nghiệm MCQ, điền đáp án SPR và chấm điểm theo thang SAT.
> - TV3 làm trang xem kết quả, Error Log tự lọc trùng lặp và thống kê tiến độ 12 tuần.
> - TV4 làm học từ vựng theo thuật toán Leitner 5 hộp và đồng bộ dữ liệu sau khi nộp bài bằng Observer pattern.
> - Cuối cùng TV5 làm trang Admin Studio, bộ nạp dữ liệu mẫu chạy offline không cần cài MongoDB ngoài, và công cụ kiểm chứng chuẩn OOP.
>
> Ở đây có một điểm rất quan trọng gắn với tư duy thiết kế hướng đối tượng ở Chương 13, đó là nguyên lý Separation of Concerns và Open/Closed:
> Thay vì mỗi người tự viết một kiểu rồi ghép lại rất dễ conflict, phần TV1 của em đóng vai trò làm bộ khung xương: định nghĩa sẵn các abstract class, interface và base class chuẩn ở lõi.
> Apply như vậy để làm gì? Để 4 bạn còn lại khi làm tính năng của mình chỉ việc kế thừa từ base class hoặc implement các interface có sẵn từ phần của em, giúp code cả 5 người cắm vào nhau rất khớp mà không phải sửa đè lên file của nhau.

### Slide 3 — `Use Case Diagram`
> Slide 3 là sơ đồ Use Case để chốt ranh giới các chức năng chính với 2 actor là Student và Admin.
> Bên trái là Student với các luồng: vào làm bài thi, lưu từng câu trả lời, và khi bấm nộp bài Submit Exam Sitting thì luôn đi kèm (include) bước tính điểm quy đổi Calculate Scaled Score; xem Error Log với luồng mở rộng (extend) là làm lại câu sai ngay tại chỗ; và ôn tập từ vựng đến hạn. Bên phải là Admin quản lý KPI, phân quyền user và biên tập ngân hàng câu hỏi.
>
> Với sơ đồ này, phần TV1 của em phụ trách toàn bộ cổng vào cho 2 actor đó: từ đăng ký, đăng nhập, đổi mật khẩu/thông tin cá nhân, cho tới toàn bộ lớp vỏ giao diện AppShell và 16 UI component dùng chung.
> Ở tầng giao diện này, tụi em apply tư duy lập trình GUI và Event-driven model ở Chương 11:
> Toàn bộ các trang React chỉ làm đúng nhiệm vụ hiển thị state ra màn hình và bắt sự kiện người dùng bấm nút để gửi request lên server, tuyệt đối không viết lẫn logic tính điểm hay gọi thẳng database ở trong UI.
> Apply như vậy để làm gì? Để tách biệt rạch ròi phần nhìn và phần xử lý. Nhờ vậy khi em chỉnh lại giao diện để chạy mượt trên cả màn hình máy tính lẫn điện thoại 375px như lúc nãy em demo, toàn bộ logic nghiệp vụ bên dưới không bị ảnh hưởng hay lỗi theo.

### Slide 4 — `General Architecture (TV1)`
> Từ Slide 4 trở đi là phần cốt lõi về kiến trúc OOP của TV1.
> Nhìn tổng thể, dự án được chia làm 4 tầng: UI -> HTTP Adapter -> Application -> Domain, tuân thủ nguyên lý Dependency Inversion trong SOLID (Chương 13). Nghĩa là tầng Domain ở trong cùng chỉ viết bằng TypeScript thuần, hoàn toàn không import Next.js hay Mongoose, còn mọi phụ thuộc bên ngoài đều phải trỏ ngược vào trong qua interface.
> Apply Dependency Inversion như vậy để làm gì? Để phần quy tắc nghiệp vụ quan trọng nhất của sản phẩm không bị trói chết vào một framework web hay một loại database cụ thể nào.
>
> Và nếu thầy nhìn ngay vào hình UML trên slide, đây là cách TV1 apply abstract class, inheritance (Chương 6, 7) và Template Method pattern (Chương 13) vào tầng HTTP:
> Bình thường mỗi API trên server đều phải lặp đi lặp lại mấy bước y hệt nhau: kiểm tra xem user đăng nhập chưa (authenticate), kiểm tra đúng role Student hay Admin chưa (authorize), kiểm tra dữ liệu gửi lên có hợp lệ không (parseAndValidate bằng Zod), rồi mới chạy logic chính (execute) và cuối cùng là bắt lỗi.
> Thay vì để 20–30 file API tự copy-paste đoạn code đó, em gom cố định toàn bộ quy trình 4 bước vào method +handle() của abstract class BaseController. Các controller con như RegisterController hay SubmitAttemptController chỉ cần extends BaseController, khai báo #requiredRole, nhận Service tương ứng qua constructor (Dependency Injection), rồi override đúng hàm #execute() cho nghiệp vụ riêng của nó.
> Apply Template Method như vậy để làm gì? Thứ nhất là không bị lặp code ở hàng chục API; thứ hai quan trọng hơn là đảm bảo an toàn tuyệt đối — không bao giờ có chuyện lập trình viên quên check đăng nhập hay quên check quyền Admin ở một API nào đó, vì khung bảo mật đã được ép chạy từ lớp cha.

### Slide 5 — `Domain Users & Exceptions (TV1)`
> Sang Slide 5 là hai sơ đồ UML thể hiện rất rõ các khái niệm OOP từ Chương 3 đến Chương 10 trong phần code của TV1.
>
> Đầu tiên nhìn sang sơ đồ bên trái về mô hình User:
> 1. Abstraction và Object Comparison (Chương 3 & 4): Em tạo 2 abstract class gốc là Entity<TId> và ValueObject. Lý do phải tách hai loại này là vì cách so sánh đối tượng khác nhau: một User là Entity có vòng đời lâu dài, nên dù đổi tên thì vẫn là user đó — hàm equals() sẽ so sánh theo _id. Ngược lại, Email là ValueObject chỉ đại diện cho một giá trị, nên hàm equals() so sánh theo giá trị chuỗi bên trong và là bất biến.
> 2. Encapsulation và Constructor Validation (Chương 3 & 4): Trên hình thầy có thể thấy thuộc tính -value của Email để private, còn các trường như #_email, #_name, #_role của User để protected. Toàn bộ việc chuẩn hóa chữ thường và check đúng định dạng email được đưa thẳng vào constructor của Email. Apply encapsulation kiểu này để làm gì? Để bảo vệ tính đúng đắn của dữ liệu ngay từ lúc tạo object: không một đoạn code nào bên ngoài có thể tự ý sửa bậy thành một email sai định dạng rồi lọt vào hệ thống.
> 3. Composition vs Inheritance và Dynamic Binding (Chương 6, 7, 8): User sở hữu Email theo quan hệ composition (ký hiệu hình thoi đen — mất User thì Email cũng không tồn tại riêng lẻ). Từ abstract class User, em cho 2 class Student và Admin inheritance xuống: Student thêm trạng thái điểm cao nhất và danh sách bài đã làm, còn cả hai cùng override method +canAccessAdmin(). Lúc chạy thật, dù code chỉ giữ biến kiểu cha là User, nhờ polymorphism và dynamic binding mà hệ thống tự gọi đúng hàm của Student (trả về false) hoặc Admin (trả về true).
>
> Tiếp theo nhìn sang sơ đồ bên phải về xử lý ngoại lệ (Chương 10: Exceptions):
> Tụi em tự định nghĩa một cây class kế thừa từ abstract class DomainError gồm 7 loại lỗi cụ thể như ValidationError, UnauthorizedError, ConflictError hay PersistenceError.
> Điểm hay nhất ở đây là kỹ thuật exception chaining: khi database gặp lỗi bất ngờ, hàm PersistenceError.wrap(operation, cause) sẽ bọc lỗi driver gốc vào thuộc tính cause để dev xem log nội bộ, rồi ném lên cho HttpErrorMapper.map() ở BaseController chuyển đổi thành HTTP status tương ứng (400, 401, 409, 422...). Riêng PersistenceError thì luôn bị map thành mã 500 mờ (opaque).
> Apply như vậy để làm gì? Để vừa tách bạch rõ lỗi do người dùng nhập sai hay lỗi do hệ thống, vừa giúp debug được tận gốc qua cause, mà tuyệt đối không bao giờ làm lộ cấu trúc database hay thông tin nhạy cảm ra màn hình người dùng.

### Slide 6 — `Repository & Infrastructure (TV1)`
> Cuối cùng trong phần của em là Slide 6 — giải thích cách nối từ tầng Domain và Application xuống tầng lưu trữ và hạ tầng bằng Generics (Chương 9), Repository pattern và Singleton (Chương 5 & 13).
>
> Ở giữa sơ đồ là interface tổng quát IRepository<TEntity, TId>, trong code có ràng buộc cận trên TEntity extends Entity<TId> để đảm bảo chỉ các Entity hợp lệ mới được đưa vào repository. Ngoài ra ở tầng shared của TV1 tụi em còn viết class generic Page<T> để phân trang và hàm wildcard collectEntityIds nhận Entity<unknown> để gom ID của bất kỳ loại entity nào.
> Apply Generics và wildcard như vậy để làm gì? Để viết đúng một bộ hợp đồng findById, save, delete dùng chung cho cả User, Test, Question, Attempt lẫn Vocab mà vẫn được TypeScript kiểm tra kiểu chặt chẽ, không phải lặp lại code CRUD cho từng bảng.
>
> Nhìn sang bên phải sơ đồ, cùng một interface IRepository đó nhưng tụi em cài đặt 2 nhánh song song:
> - Nhánh chạy thật với database: abstract class MongoRepository<TEntity, TDoc> cài sẵn toàn bộ khung làm việc với Mongoose theo Template Method lần hai, các class con như MongoUserRepository chỉ việc override 2 hàm chuyển đổi dữ liệu #toEntity() và #toDocument().
> - Nhánh giả lập chạy test: abstract class InMemoryRepository<TEntity, TId> lưu dữ liệu bằng Map tổng quát ngay trên RAM. Tương tự, các dịch vụ hạ tầng như PasswordHasher hay Clock cũng được giấu sau interface để tách BcryptPasswordHasher và SystemClock ra ngoài.
> Apply Repository pattern như vậy để làm gì? Cái lợi lớn nhất là khi chạy toàn bộ 79 unit test (trong đó có file oop-foundations.test.ts test trực tiếp các tính chất OOP của TV1), tụi em chỉ việc cắm InMemoryRepository vào thay cho MongoDB. Nhờ vậy cả bộ test chạy offline xong chỉ trong vài giây mà không cần bật database thật.
>
> Và chốt lại ở góc bên trái là class Container apply Singleton pattern với constructor để private và static method +getInstance(). Đây là nơi duy nhất trong toàn bộ dự án biết tới các class cụ thể để khởi tạo một lần và truyền vào Service, Controller qua Dependency Injection.
>
> Như vậy, phần TV1 của em đã hoàn thiện bộ khung OOP từ encapsulation, inheritance, polymorphism, generics, exception chaining đến kiến trúc 4 tầng và test độc lập. Sau đây em xin nhường mic lại cho bạn Minh (TV2) trình bày tiếp về mô hình Câu hỏi, Bài làm và Chiến lược chấm điểm SAT.

---

## Phần C — Hướng dẫn Demo End-Product chi tiết từng bước

### Bước 0: Khởi động trước khi lên thuyết trình (làm sẵn từ chỗ ngồi)
1. Mở PowerShell trong thư mục dự án `ronansat-oop-demo` (thư mục gốc của repo).
2. Đảm bảo cổng `3000` và `27018` đang rảnh, sau đó chạy lệnh khởi động duy nhất (không cần `npm install` lại vì `node_modules` đã có sẵn):
   ```powershell
   npm run demo
   ```
3. Chờ ~15 giây thấy Next.js báo `Ready` ở `http://localhost:3000` và `DemoSeeder` báo `Database seeding completed successfully!`.
4. Mở sẵn 2 tab trình duyệt (hoặc 1 cửa sổ Chrome):
   * Tab 1: `http://localhost:3000/auth`
   * (Tùy chọn) Mở thêm 1 terminal sẵn sàng chạy `npm test` và `npm run check:oop` nếu thầy hỏi kiểm chứng code.

---

### Bước 1: Đăng nhập & Giới thiệu Auth + Responsive UI (TV1 — ~30 giây)
1. Tại `http://localhost:3000/auth`:
   * Chỉ nhanh nút **"Don't have an account? Create one now"** để thầy thấy luồng đăng ký mới có kiểm tra Email ValueObject & mật khẩu (không cần tạo mới mất thời gian, hoặc tạo nhanh 1 tài khoản nếu muốn).
   * Bấm nút **Quick-Fill `Demo Student`** (`student@ronansat.com` / `StudentPassword123!`), rồi bấm **Sign In**.
2. Vào trang **Home (`/`)**:
   * Chỉ 4 thẻ KPI trên cùng: Highest Score **1360**, Tests Completed **8**, Mistakes to Review, Vocab Due Today.
   * Chỉ biểu đồ **Improvement Trend** (5 bài Full-Length tăng từ 1050 → 1360), **Weekly Activity**, và vòng tròn **Today's Memory Retention**.
   * *(Điểm ăn tiền GUI)*: Bấm `F12` → bật Device Toolbar (`375px` mobile) lướt nhanh 3 giây để thầy thấy `AppShell` tự chuyển từ sidebar trái sang thanh điều hướng 5 tab ở đáy màn hình, rồi tắt `F12`.

---

### Bước 2: Demo Thư viện đề thi & Phòng thi Bluebook (`/practice` → `/test/[id]`, TV2 — ~60 giây)
1. Ở sidebar trái, bấm **Practice** (`/practice`):
   * Giới thiệu 2 bộ đề thật có sẵn, dùng thanh lọc **All Tests / Full-Length** hoặc ô tìm kiếm `Search tests...`.
   * Giải thích có 2 chế độ: **Start Full-Length** (4 module liên tiếp: R&W M1, R&W M2, Math M1, Math M2) và **Sectional Drill** (luyện riêng 1 section + 1 module).
   * **Mẹo demo nhanh:** Bấm **Sectional Drill** ở một đề thi → chọn **Math · Module 2 · 22 Questions · 35 Minutes (Desmos)** (hoặc **R&W Module 1** trước để cho xem chia 2 cột passage/câu hỏi, nhưng Math M2 vừa có **câu trắc nghiệm MCQ**, vừa có **câu điền số SPR**, vừa có **máy tính Desmos** và **KaTeX**!).
2. Trong phòng thi (`/test/[id]`):
   * Chỉ đồng hồ đếm ngược ở giữa + nút ẩn/hiện đồng hồ (`Hide timer` / `Show timer`).
   * Chọn đáp án cho 1–2 câu **MCQ** (nhấn mạnh công thức toán render bằng **KaTeX**).
   * Bấm nút **Mark** (đánh dấu xem lại), mở bảng **Question Navigator** để chuyển nhanh tới một câu **SPR** (điền số/phân số ở cuối module) → gõ thử dạng phân số hoặc thập phân (ví dụ `0.5` hoặc `1/2`, giải thích hệ thống chấm theo tương đương số học).
   * Bấm biểu tượng **Calculator (Desmos)** trên thanh công cụ để bật/tắt máy tính đồ thị Desmos nhúng trực tiếp.
   * Bấm **Next** tới cuối module → bấm **Submit Test** → xác nhận trong modal nộp bài.

---

### Bước 3: Demo Kết quả thi & Giải thích chi tiết (`/results/[id]`, TV3 — ~30 giây)
1. Ngay sau khi nộp, hệ thống chuyển sang `/results/[id]`:
   * Chỉ điểm quy đổi (**200–800** cho Sectional, hoặc **400–1600** nếu vào xem một lượt **Full-Length** trong mục **Results** `/results`), ghi rõ nhãn thang quy đổi tuyến tính đơn giản hóa (`simplified linear`).
   * Chỉ bảng lưới các câu Đúng / Sai / Bỏ qua → bấm vào **1 câu bất kỳ** để mở hộp thoại Review hiển thị **Your Answer**, **Correct Answer**, và **Explanation**.

---

### Bước 4: Demo Error Log & Tự động cập nhật qua Observer (`/error-log`, TV3 + TV4 — ~40 giây)
1. Bấm **Error Log** (`/error-log`) ở sidebar:
   * Giải thích: ngay khi vừa bấm nộp bài ở Bước 2, Observer (`ErrorLogProjector`) đã tự động đẩy các câu làm sai/bỏ qua vào đây và **khử trùng lặp** theo từng câu hỏi (tăng `timesMissed` nếu sai lại).
   * Thử lọc theo **Section / Domain / Reason / Status**.
   * Chọn một thẻ lỗi đang `open`: đổi **Mistake Reason** (ví dụ `Careless` / `Concept gap`), nhập vài chữ vào **Note** và lưu.
   * Bấm **Retry** ngay trên thẻ lỗi đó → chọn đáp án đúng và nộp → chỉ trạng thái tự động chuyển sang **`resolved`**!

---

### Bước 5: Demo Thống kê phân tích (`/statistics`, TV3 — ~20 giây)
1. Bấm **Statistics** (`/statistics`):
   * Chỉ **Full-Length Score Trajectory** (400–1600) và **Sectional Drill Trend** (200–800) tách riêng nhau.
   * Chỉ độ chính xác theo **Section / Domain**, **Strongest / Weakest Skills**, và **12-Week Activity Heatmap**.

---

### Bước 6: Demo Học Từ vựng Leitner SRS (`/vocab`, TV4 — ~30 giây)
1. Bấm **Vocab** (`/vocab`):
   * Chỉ 3 bộ từ vựng hệ thống (80 từ SAT chia ở Box 1–5) + nút tạo bộ từ cá nhân.
   * Bấm vào học các thẻ đến hạn (**Study Due Cards**):
     * Bấm vào thẻ (hoặc nhấn phím `Space`) để lật mặt sau xem nghĩa + câu ví dụ.
     * Chỉ 4 nút đánh giá **Again / Hard / Good / Easy** (hoặc phím `1 / 2 / 3 / 4`) để minh họa thuật toán **Leitner 5 hộp** đẩy thẻ lên hộp cao hơn hoặc lùi về Box 1.

---

### Bước 7: Demo Cài đặt cá nhân (`/settings`) & Admin Studio (`/admin`, TV1 + TV5 — ~45 giây)
1. Bấm vào avatar góc dưới trái → vào **Settings (`/settings`)**: chỉ nhanh form đổi tên hiển thị và đổi mật khẩu.
2. Đăng xuất (**Sign Out**) → quay lại `/auth`:
   * Bấm nút Quick-Fill **`Demo Admin`** (`admin@ronansat.com` / `AdminPassword123!`) → **Sign In**.
   * Chỉ ở sidebar bây giờ mới xuất hiện mục **Admin (`/admin`)** (minh họa phân quyền RBAC trên `User.canAccessAdmin()` và `BaseController`).
3. Vào **Admin Studio (`/admin`)**:
   * Tab **Overview**: xem các chỉ số tổng quan toàn hệ thống.
   * Tab **Tests** & **Questions**: mở xem danh sách đề, nhấn Edit 1 câu hỏi để thấy hỗ trợ tạo/sửa cả **MCQ** lẫn **SPR**.
   * Tab **Users**: thấy danh sách user và nút chuyển đổi role `student` / `admin`.
   * Tab **Vocabulary**: quản lý bộ từ hệ thống.

---

### Bước 8 (Tùy chọn nếu thầy hỏi kiểm chứng code & test — ~15 giây)
Mở terminal chạy nhanh 2 lệnh chứng minh không dùng database thật:
```powershell
npm test
npm run check:oop
```
→ Thấy ngay **79/79 Vitest tests pass** và **48/48 OOP checklist rows PASSED**, rồi mở file `.pptx` sang **Slide 1** để bắt đầu phần thuyết trình kiến trúc của TV1.
