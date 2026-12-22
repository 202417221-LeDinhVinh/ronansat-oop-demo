# File 04: 2 Design Pattern Cốt Lõi — Template Method & Singleton (Slide 4, 5 & 7)

File này giải thích cặn kẽ từ gốc 2 mẫu thiết kế quan trọng nhất mà Member 1 tự tay xây dựng làm bộ khung cho cả nhóm 5 người dùng chung:
- **Phần 1:** **Template Method Pattern** — dùng ở **2 nơi**: `BaseController` (Slide 5) và `MongoRepository` / `InMemoryRepository` (Slide 7) *(kèm giải thích từ gốc các khái niệm web trên Slide 5: API, Session, DTO, Zod, UDF)*.
- **Phần 2:** **Composition Root & Singleton Pattern** — dùng ở `Container.getInstance()` (Slide 4).

---

## Phần 1: Template Method Pattern (Mẫu Phương Thức Khuôn Mẫu)

### 1. Trước hết: "Design Pattern" là gì?
Hiểu cực đơn giản: Khi lập trình OOP nhiều năm, các kỹ sư trên thế giới nhận ra có những bài toán thiết kế cứ lặp đi lặp lại hoài. Họ đúc kết sẵn những **"công thức giải chuẩn"**, đặt tên cho từng công thức để ai nghe tên cũng hiểu ngay cấu trúc code. Những công thức đó gọi là **Design Pattern (Mẫu thiết kế)**.

### 2. Hiểu "Template Method Pattern" qua ví dụ đời thường: Quy trình đi máy bay

Hãy tưởng tượng quy trình đi máy bay tại sân bay. Dù bạn bay Hà Nội – TP.HCM, hay bay đi Nhật, hay bay đi Mỹ, mọi hành khách đều **BẮT BUỘC phải đi đúng 4 bước theo đúng thứ tự**:

1. **Bước 1 (Giống nhau 100%):** Đưa vé và CCCD cho nhân viên soát vé.
2. **Bước 2 (Giống nhau 100%):** Đi qua cổng soi chiếu an ninh.
3. **Bước 3 (MỖI CHUYẾN BAY MỖI KHÁC — ĐÂY LÀ "Ô TRỐNG / HOOK"):** Đi vào đúng cửa ra máy bay và làm thủ tục riêng của chuyến đó (bay quốc tế thì xuất cảnh, bay nội địa thì vào thẳng cửa số 5...).
4. **Bước 4 (Giống nhau 100%):** Ổn định chỗ ngồi, đóng cửa và cất cánh.

Chuyển đúng ý tưởng đó sang lập trình OOP:
- Bạn viết một **lớp cha trừu tượng (`abstract class`)**.
- Trong lớp cha đó, bạn viết sẵn **một hàm tổng điều khiển cố định toàn bộ trình tự Bước 1 → Bước 2 → Bước 3 → Bước 4** — hàm tổng này gọi là **Template Method (Phương thức khuôn mẫu)**.
- Các bước giống nhau (Bước 1, 2, 4): **lớp cha viết sẵn code chạy luôn**.
- Riêng bước khác nhau giữa các trường hợp (Bước 3): lớp cha **để trống dưới dạng `abstract method`** (gọi là **Hook** — hiểu nôm na là "cái móc chờ treo đồ vào"). Mỗi lớp con kế thừa chỉ việc điền đúng code cho Bước 3, còn lại Bước 1, 2, 4 được hưởng miễn phí và **không bao giờ lo làm sai thứ tự hay bỏ sót bước!**

---

### 3. Nơi áp dụng #1: `BaseController` (Slide 5)

#### Gỡ rối 4 khái niệm web trên Slide 5 trước khi đọc (cho người chưa từng làm web)
* **API Endpoint, Request & Response:**
  Trên máy chủ (server), mỗi tính năng có một "ô cửa giao dịch" riêng với một địa chỉ đường dẫn, ví dụ `/api/auth/register` (cửa đăng ký) hay `/api/user/settings` (cửa đổi tên) — đó gọi là **API Endpoint**. Khi người dùng bấm nút trên web, trình duyệt gửi một gói yêu cầu gọi là **Request** lên ô cửa đó; server xử lý xong trả kết quả (dạng văn bản có cấu trúc gọn gàng gọi là **JSON**) về cho trình duyệt gọi là **Response**.
* **Session (Phiên đăng nhập — dùng NextAuth):**
  Khi bạn đăng nhập thành công một lần, server cấp cho trình duyệt một cái **"thẻ đeo khách" (Session)**. Những lần sau bạn bấm đổi mật khẩu hay xem điểm, trình duyệt tự động chìa cái thẻ đeo đó ra để server biết bạn là ai (Student hay Admin), khỏi phải gõ lại mật khẩu mỗi lần bấm nút.
* **DTO (Data Transfer Object) & Zod Schema:**
  - **DTO** hiểu đơn giản là **"tờ đơn điền thông tin"** gửi từ trình duyệt lên server (ví dụ đơn đăng ký gồm đúng 3 dòng: `name`, `email`, `password` — không chứa hàm xử lý gì cả, chỉ đựng dữ liệu mang đi truyền qua mạng).
  - **Zod** là một thư viện đóng vai trò **"máy soi tờ đơn tự động"**: bạn khai báo sẵn một bản mẫu (`schema`) quy định *"tên không được rỗng, email phải đúng dạng, mật khẩu ít nhất 6 ký tự"*. Khi đơn gửi lên, Zod soi phát một — sai ở ô nào nó báo lỗi chi tiết ngay!
* **UDF (Unidirectional Data Flow — Luồng dữ liệu một chiều):**
  Là cách dòng chảy thông tin chạy đúng **1 vòng tròn duy nhất** trên Slide 5:
  `(1) Người dùng bấm nút trên UI` ──► `(2) Gửi Request lên Server` ──► `(3) Server kiểm tra & xử lý` ──► `(4) Trả kết quả (đang tải / thành công / báo lỗi) chảy ngược xuống UI` ──► `(5) UI tự vẽ lại màn hình theo đúng trạng thái đó`.
  Nhờ chạy 1 chiều khép kín như vậy, giao diện không bao giờ bị lỗi "dữ liệu một đằng, màn hình hiện một nẻo".

#### Nỗi đau NẾU KHÔNG DÙNG Template Method cho Controller:
RonanSAT có **hơn 30 ô cửa API** (đăng ký, đổi mật khẩu, xem đề, nộp bài, thêm câu hỏi admin...).
Nếu ô cửa nào cũng tự viết tay từ đầu:
- Kết nối database
- Kiểm tra thẻ đăng nhập (Session)
- Kiểm tra xem có đúng quyền Admin không
- Dùng Zod soi dữ liệu đầu vào
- Chạy logic chính
- Bọc `try / catch` để đổi lỗi sang mã HTTP 400/401/500

→ Vừa phải **copy-paste 30 lần** siêu dài dòng, vừa cực kỳ **nguy hiểm**: lỡ một bạn trong nhóm viết API xóa đề thi của Admin mà quên mất bước kiểm tra quyền Admin, thì học sinh cũng xóa sạch đề thi của cả hệ thống được!

#### Giải pháp bằng Template Method trong `lib/http/BaseController.ts`:
Mình tạo lớp cha **`abstract class BaseController<TInput, TOutput>`** *(trong đó 2 ô trống Generic `<TInput, TOutput>` lần lượt là kiểu dữ liệu đầu vào sau khi Zod soi xong, và kiểu dữ liệu kết quả trả ra)*. Trong đó:
- Hàm **`handle(req, context)`** chính là **Template Method** khóa cứng đúng 5 bước cho MỌI API trong cả dự án:
  1. `authenticate()` — Kiểm tra thẻ đăng nhập NextAuth (Session).
  2. `authorize(session)` — Nếu API này cài đặt `requiredRole = "admin"` mà người gọi chưa đăng nhập thì ném `UnauthorizedError` (401), còn nếu là Student thì ném `ForbiddenError` (403).
  3. `parseAndValidate(req)` — Dùng `Zod` kiểm tra dữ liệu đầu vào theo `schema`. Sai định dạng thì ném ngay `ValidationError` (400), chặn ngay từ cửa không cho lọt xuống Service.
  4. **`execute(input, req, session)` ← ĐÂY LÀ HOOK (`abstract method`)!** Lớp cha để trống hoàn toàn — chỉ bước này là khác nhau giữa các API nên bắt buộc lớp con phải tự viết.
  5. Bọc toàn bộ 4 bước trên trong `try / catch`: thành công thì đóng gói JSON trả về với `successStatus` (200 hoặc 201); hễ có bất kỳ lỗi nào bay ra thì ném qua `HttpErrorMapper.map(error)` để trả mã HTTP an toàn.

#### Nhìn tận mắt lớp con `RegisterController` siêu ngắn gọn nhờ thừa hưởng khuôn mẫu:
```ts
// File: lib/http/controllers/auth/RegisterController.ts
export class RegisterController extends BaseController<RegisterInput> {
    // 1. Ghi đè cấu hình của lớp cha: dùng mẫu soi Zod riêng + mã HTTP 201 ("tạo mới thành công")
    protected override schema = registerSchema;
    protected override successStatus = 201;

    public constructor(private readonly authService: AuthService) {
        super(); // Lệnh bắt buộc ở lớp con: gọi khởi tạo lớp cha (BaseController) trước
    }

    // 2. Chỉ cần viết ĐÚNG 1 hàm hook execute() cho nghiệp vụ đăng ký:
    protected async execute(input: RegisterInput) {
        const user = await this.authService.register({
            name: input.name,
            email: input.email,
            password: input.password,
        });
        // Chỉ cần return object dữ liệu; BaseController.handle() tự đóng gói thành JSON + mã 201
        return { message: "User registered successfully", userId: user.id };
    }
}
```
> **Gỡ rối nhanh 2 chi tiết cú pháp trong đoạn trên:**
> - `protected override successStatus = 201;`: Lớp cha `BaseController` đặt mặc định mã thành công là `200` (OK chung chung). Riêng API đăng ký có tạo ra tài khoản mới nên lớp con dùng `override` đổi sang `201` (Created — tạo mới thành công).
> - `super();`: Hễ một class `extends` từ lớp cha mà tự viết `constructor`, TypeScript bắt buộc phải gọi `super()` ở đầu để chạy phần khởi tạo của lớp cha trước.

👉 Bạn thấy không? `RegisterController` chỉ dài đúng mười mấy dòng! Toàn bộ chuyện kết nối DB, soi dữ liệu Zod, bắt `ConflictError` khi trùng email rồi đổi thành HTTP 409... đều được lớp cha `BaseController.handle()` tự động lo trọn gói!

---

### 4. Nơi áp dụng #2: `MongoRepository` & `InMemoryRepository` (Slide 7)

#### Gỡ rối nhanh: "Document" (MongoDB) khác gì "Entity" (Domain)?
- **Document (trong MongoDB):** Giống như **tờ giấy hồ sơ thô** cất trong tủ database. Nó chỉ là những dòng chữ/số trơ trọi (`{ _id: ObjectId("..."), email: "vinh@sat.com", role: "student", highestScore: 1360 }`). Nó **không có** các hàm OOP như `canAccessAdmin()` hay `Email` ValueObject.
- **Entity (trong Domain):** Là **đối tượng sống động** trong code TypeScript (`new Student(...)` hoặc `new Admin(...)`) có đủ đóng gói, hàm kiểm tra quyền và luật nghiệp vụ.

Mỗi lần đọc dữ liệu từ MongoDB lên, ta phải "dịch" từ Document → Entity. Mỗi lần lưu xuống MongoDB, ta phải "dịch ngược" từ Entity → Document.

#### Nỗi đau NẾU KHÔNG DÙNG Template Method cho Repository:
RonanSAT có **7 loại kho lưu trữ** (`User`, `Test`, `Question`, `Attempt`, `ErrorLog`, `VocabDeck`, `VocabCard`).
Thao tác `findById`, `save` (kiểm tra xem ID có sẵn chưa để quyết định cập nhật hay tạo mới), `delete`, kiểm tra `ObjectId` hợp lệ, và `try/catch` bọc `PersistenceError.wrap()` ở cả 7 kho đều **giống nhau y đúc 90%**! Chỉ khác đúng 10%: cách dịch giữa Document và Entity của từng bảng.

#### Giải pháp bằng Template Method trong `lib/infrastructure/persistence/MongoRepository.ts`:
- Lớp cha **`abstract class MongoRepository<TEntity, TDoc>`** *(trong đó `TEntity` là kiểu đối tượng Domain như `User`, còn `TDoc` là kiểu tờ hồ sơ thô của MongoDB như `IUserDoc`)* viết sẵn 100% khung **CRUD** (`findById`, `save`, `delete`) kèm sẵn kiểm tra ID và bọc lỗi `PersistenceError.wrap()`.
- Lớp cha chỉ chừa ra **2 hàm Hook (`abstract`)** đóng vai trò "phiên dịch viên" bắt mỗi lớp con tự điền:
  1. **`toEntity(doc)`:** Dịch tờ hồ sơ thô của MongoDB thành object Domain.
     *(Ví dụ trong `MongoUserRepository`: nó nhìn `doc.role === "admin"` thì trả về `new Admin(...)`, còn không thì trả về `new Student(...)` kèm `new Email(doc.email)`!)*
  2. **`toDocument(entity)`:** Dịch object Domain ngược thành dữ liệu thô để cất vào MongoDB.

Nhìn đoạn rút gọn này để thấy tận mắt **lớp cha gọi vào hàm Hook của lớp con** ra sao:
```ts
// Lớp cha (MongoRepository) viết sẵn khung findById():
public async findById(id: string): Promise<TEntity | null> {
    try {
        const doc = await this.model.findById(id); // 1. Lấy tờ hồ sơ thô từ MongoDB (giống nhau ở mọi bảng)
        if (!doc) return null;                     // 2. Không có thì trả về null (dấu ! nghĩa là "không có")
        return this.toEntity(doc as TDoc);         // 3. GỌI HOOK: nhờ lớp con dịch tờ hồ sơ thành Entity!
    } catch (error) {
        throw PersistenceError.wrap("findById", error); // 4. Có lỗi DB thì tự bọc cause chaining luôn
    }
}
```
*(Chú thích nhỏ: `doc as TDoc` là cách báo với TypeScript rằng "hãy coi biến `doc` này có kiểu `TDoc` nhé").*

*(Cách làm tương tự cũng áp dụng cho **`abstract class InMemoryRepository<TEntity, TId>`**: lớp cha viết sẵn toàn bộ `findById`, `save`, `delete`, `findAll`, `count` trên `Map`; các lớp con như `InMemoryUserRepository` chỉ cần điền `idPrefix = "user"` và thêm các hàm tìm riêng như `findByEmail()`.)*

### Điểm ăn tiền khi thuyết trình (Template Method)
> "Em áp dụng **Template Method Pattern** ở cả 2 lớp nền tảng lớn nhất của dự án: `BaseController` cố định quy trình 5 bước bảo mật + validate cho hơn 30 API, còn `MongoRepository` cố định bộ khung CRUD + bọc lỗi database cho 7 bảng dữ liệu. Nhờ vậy 4 bạn còn lại chỉ cần kế thừa và viết đúng phần hàm hook (`execute()`, `toEntity()`, `toDocument()`), không phải lặp lại code và không bao giờ lo quên kiểm tra quyền."

---

## Phần 2: Composition Root & Singleton Pattern (`Container` — Slide 4)

### 1. Câu hỏi tự nhiên nối tiếp từ File 03: "Rốt cuộc AI đi `new` tất cả mọi thứ?"

Nếu bạn đã đọc kỹ File 03, rất có thể trong đầu bạn vừa nảy ra một câu hỏi cực kỳ thông minh:
> *"Ơ khoan! Ở File 03 bạn bảo `AuthService` KHÔNG được tự `new MongoUserRepository()`, mà phải chờ bên ngoài truyền vào constructor. Rồi `RegisterController` cũng KHÔNG được tự `new AuthService()`, cũng phải chờ bên ngoài truyền vào constructor. Vậy thì... rốt cuộc **AI** là người đứng ra `new` hết đống Repository, Service, Controller đó rồi nối chúng lại với nhau?!"*

Chính xác! Câu trả lời là: ta gom toàn bộ công việc `new` và lắp ráp đó vào **DUY NHẤT MỘT NƠI lúc ứng dụng khởi động** — nơi đó gọi là **Composition Root (Xưởng lắp ráp trung tâm)**.

Trong RonanSAT, xưởng lắp ráp đó chính là file **`lib/container.ts`** (class `Container`). Bên trong nó nối dây theo đúng thứ tự từ trong ra ngoài:
1. Tạo các công cụ hạ tầng (`BcryptPasswordHasher`, `SystemClock`, `DomainEventBus`).
2. Tạo 7 cái kho (`MongoUserRepository`, `MongoTestRepository`...).
3. Tạo 8 Service và **tiêm** các kho vào constructor của chúng (`new AuthService(this.userRepository, this.passwordHasher)`).
4. Tạo hơn 30 Controller và **tiêm** các Service vào constructor của chúng (`new RegisterController(this.authService)`).

---

### 2. Tại sao `Container` phải dùng "Singleton Pattern"?

#### Hiểu qua ví dụ đời thường: Phòng phát thanh trung tâm của trường học
Hãy tưởng tượng trường bạn có một **phòng phát thanh trung tâm** nối loa tới mọi lớp học. Cả trường chỉ được phép có **DUY NHẤT 1 phòng phát thanh** đó thôi!
Chuyện gì xảy ra nếu mỗi lần có thông báo, ai đó lại tự ý xây thêm một phòng phát thanh mới toanh?
1. **Tốn tiền, tốn chỗ cực kỳ vô ích** (trong code: mỗi lần có 1 người bấm nút trên web lại `new` lại hàng chục Repository, Service, Controller → tốn RAM và chậm!).
2. **Mất liên lạc giữa các bộ phận:** Trong RonanSAT có một cái "loa phát thanh nội bộ" tên là **`EventBus`** (nằm trong `Container`). Khi học sinh nộp bài thi, `PracticeService` hét vào loa *"Có bài thi vừa nộp!"*, còn `ErrorLogProjector` đứng nghe loa đó để tự động ghi câu sai vào sổ lỗi. Nếu lỡ tạo ra **2 `Container` khác nhau**, thì sẽ có **2 cái loa `EventBus` tách rời nhau** — bên này hét vào loa #1, bên kia nghe ở loa #2 → tính năng tự ghi lỗi sai chết đứng luôn!

Vì vậy ta cần **Singleton Pattern (Mẫu Đơn bản)** — một kỹ thuật OOP đảm bảo **cả chương trình chỉ được phép tồn tại ĐÚNG 1 đối tượng `Container` duy nhất**, ai cần thì đều lấy chung đúng 1 bản đó!

---

### 3. Gỡ rối từ khóa `static` trước khi đọc code Singleton

Để hiểu 3 dòng code Singleton, bạn chỉ cần hiểu từ khóa **`static` (tĩnh)** qua ví dụ lớp học:
- **Thuộc tính thường (Instance field):** Giống như **cuốn vở riêng của từng học sinh**. Nếu lớp có 30 bạn (`new Student()` 30 lần) thì có 30 cuốn vở khác nhau, tên trên bìa mỗi cuốn khác nhau (`this._name`).
- **Thuộc tính/hàm `static` (Thành viên tĩnh):** Giống như **cái bảng đen treo trên tường của cả lớp học**. Dù lớp có 30 học sinh hay 0 học sinh, cả lớp chỉ có **DUY NHẤT 1 cái bảng đen dùng chung**, gắn trực tiếp vào bản thân cái Class đó! Muốn dùng hàm `static`, bạn gọi thẳng qua tên Class (`Container.getInstance()`) chứ **không cần `new`**.

---

### 4. Mổ xẻ 3 bước cài đặt Singleton kinh điển trong `lib/container.ts`

```ts
export class Container {
    // BƯỚC 1: Tạo 1 "ngăn tủ chung" (static) chỉ có 1 bản duy nhất cho cả app.
    // Ban đầu chưa có gì nên để null. Để private để bên ngoài không tự ý xóa/ghi đè được.
    private static instance: Container | null = null;

    // ... khai báo các repository, service, controller ...

    // BƯỚC 2: KHÓA CỬA! Đặt constructor là PRIVATE.
    // Tác dụng: Nếu ai ở ngoài viết `new Container()`, TypeScript báo lỗi ĐỎ ngay lập tức!
    // Chỉ duy nhất code nằm BÊN TRONG class Container mới được phép gọi `new Container()`.
    private constructor() {
        // Lắp ráp toàn bộ Ports -> Repositories -> Services -> Controllers đúng 1 lần ở đây
    }

    // BƯỚC 3: Mở duy nhất 1 "cửa phát hàng" (public static) cho cả app gọi:
    public static getInstance(): Container {
        // Dấu chấm than `!` đọc là "CHƯA CÓ / PHỦ ĐỊNH": tức là nếu `Container.instance` đang là null
        if (!Container.instance) {
            // Lần ĐẦU TIÊN có người gọi: ngăn tủ đang trống -> tự tạo 1 bản rồi cất vào tủ
            Container.instance = new Container();
        }
        // Từ lần THỨ 2 trở đi: ngăn tủ đã có hàng sẵn -> trả ngay bản cũ, KHÔNG tạo mới!
        return Container.instance;
    }
}

// Cuối file xuất sẵn 1 biến dùng chung cho các API route gọi:
export const container = Container.getInstance();
```

**Đọc lại 3 bước đó một lần nữa — dễ nhớ khủng khiếp:**
1. **`private constructor()`** → Cấm người ngoài tự `new`.
2. **`private static instance`** → Giữ 1 ngăn tủ chung duy nhất chứa bản sao đó.
3. **`public static getInstance()`** → Ai hỏi thì kiểm tra: chưa có thì tạo 1 lần, có rồi thì đưa lại đúng bản đó!

### Điểm ăn tiền khi thuyết trình (Singleton & Composition Root)
> "`Container` trong `lib/container.ts` gánh 2 vai trò: thứ nhất là **Composition Root** gom toàn bộ việc khởi tạo và tiêm phụ thuộc (DI) vào 1 chỗ duy nhất; thứ hai là áp dụng **Singleton Pattern** (`private constructor` + `private static instance` + `getInstance()`) để đảm bảo cả ứng dụng dùng chung đúng 1 bộ Repository, Service, Controller và EventBus duy nhất, vừa tiết kiệm bộ nhớ vừa không bị tách rời sự kiện."
