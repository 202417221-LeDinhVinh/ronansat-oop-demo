# File 05: Bộ Câu Hỏi Thầy Rất Hay Hỏi Xoáy (Q&A Phần Member 1)

Đừng học thuộc lòng từng chữ — chỉ cần nắm **ý chốt** (và nhớ lại ví dụ đời thường trong các file trước) rồi nói lại bằng giọng tự nhiên của bạn là dư sức ăn điểm tuyệt đối.

---

## Nhóm 1: 4 Trụ Cột OOP & Domain Modeling (Slide 6)

### Câu 1: Tại sao `Entity` và `User` lại phải là `abstract class` mà không dùng `class` thường hoặc `interface`?
**Ý chốt để trả lời:**
- **Không dùng `class` thường** vì ngoài thực tế không có chuyện tạo ra một "thực thể chung chung" (`new Entity()`) hay một "người dùng không có vai trò" (`new User()`). Khai báo `abstract` giúp chặn luôn việc `new` nhầm ngay từ lúc viết code.
- **Không dùng `interface`** vì `Entity` và `User` có sẵn cả **trạng thái (`_id`, `_email`, `_name`)** lẫn **code xử lý chung** (`equals()`, `updateName()`). `interface` chỉ liệt kê tên hàm chứ không chứa được code chạy sẵn, còn `abstract class` vừa dùng lại được code chung, vừa ép được lớp con phải tự viết hàm riêng (`abstract canAccessAdmin()`).

### Câu 2: `Entity` và `ValueObject` trong bài em khác nhau thế nào? Cho ví dụ luôn trong code của em?
**Ý chốt để trả lời:**
- **`Entity` (ví dụ `User`, `Student`)** giống như **con người có số CCCD**: có mã định danh `id` riêng, so sánh bằng nhau dựa trên **ID** (`this._id === other._id`), và trạng thái bên trong có thể thay đổi theo thời gian (đổi tên, tăng điểm cao nhất).
- **`ValueObject` (ví dụ `Email`)** giống như **tờ tiền 50k**: không có ID, so sánh bằng nhau dựa trên **giá trị bên trong** (2 object `Email` đều chứa `"vinh@gmail.com"` thì `equals()` là `true`), và **bất biến (immutable)** nhờ đóng băng bằng `Object.freeze()` — muốn đổi email thì phải tạo `Email` mới.

### Câu 3: Tại sao không lưu email bằng kiểu `string` luôn cho nhanh, bày đặt làm class `Email` làm gì?
**Ý chốt để trả lời:**
- Nếu để `string`, bất cứ chỗ nào trong hệ thống (đăng ký, đăng nhập, sửa profile, seed dữ liệu...) đều phải lặp đi lặp lại việc kiểm tra định dạng email và `.trim().toLowerCase()`. Quên một chỗ là lọt email rác vào database.
- Gom vào Value Object `Email` thì **luật kiểm tra (invariant)** và chuẩn hóa chữ thường chạy ngay trong **constructor**. Hễ một hàm nhận tham số kiểu `Email` là chắc chắn 100% email đó đã hợp lệ rồi.

### Câu 4: Tính Đa hình (Polymorphism) trong phần của em thể hiện ở chỗ nào?
**Ý chốt để trả lời:**
- Rõ nhất ở cây kế thừa **`User` → `Student` và `Admin`**:
  1. Hàm `canAccessAdmin()` là `abstract` ở `User`, xuống `Student` override trả `false`, xuống `Admin` override trả `true`.
  2. Getter `bestScore` và `lastAssessmentDate` ở `User` mặc định trả `0` / `undefined` (dành cho Admin), xuống `Student` override trả điểm cao nhất thật.
- Nhờ **Dynamic Binding** (liên kết động), code ở ngoài như `UserStatsController` chỉ cần giữ biến kiểu cha `User` và gọi `user.bestScore` — lúc chạy thật, hệ thống tự nhìn xem bên trong là `Student` hay `Admin` để gọi đúng hàm, không cần viết `if/else` phân loại.

### Câu 5: Tại sao các thuộc tính của `User` em để `protected` còn của `Student` lại để `private`?
**Ý chốt để trả lời:**
- Trong `User` (lớp cha), các lớp con như `Student` và `Admin` có thể cần đọc các thuộc tính cơ bản của cha nên để `protected` (và gắn `readonly` cho những thứ không được sửa lại như `_id`, `_email`, `_role`).
- Còn `Student` là lớp con cụ thể (không có lớp nào kế thừa tiếp nữa) nên để `private` để khóa kín hoàn toàn, bên ngoài chỉ được đọc qua getter (trả `readonly` array để cấm sửa bậy) và thay đổi qua hàm có kiểm soát như `recordTestCompletion()`.

---

## Nhóm 2: Generics, Wildcard & Ngoại Lệ (Slide 6 & Slide 5)

### Câu 6: Trong `IRepository<TEntity extends Entity<TId>, TId = string>`, chữ `extends Entity<TId>` có ý nghĩa gì? Bỏ đi có sao không?
**Ý chốt để trả lời:**
- Đó là **Bounded Type Parameter** (ô trống Generic nhưng có đặt điều kiện giới hạn — giống bãi gửi xe quét biển số chỉ cho xe có biển số vào). Nó bắt buộc rằng chỉ những class nào kế thừa `Entity` (tức là chắc chắn có mã `.id` và hàm `equals()`) mới được dùng với `IRepository`.
- Nếu bỏ đi (chỉ để `<TEntity, TId>`), ai đó có thể truyền nhầm `string` hoặc `Email` (không có ID) vào kho lưu trữ, và bên trong hàm `save(entity)` trình biên dịch sẽ báo lỗi vì không chắc `entity` có thuộc tính `.id`.

### Câu 7: Hàm `Page<T>.map<U>()` dùng để làm gì? Tại sao cần thêm `<U>`?
**Ý chốt để trả lời:**
- `<T>` là kiểu dữ liệu ban đầu đang nằm trong trang (ví dụ `Page<Test>`), còn `<U>` là kiểu dữ liệu mới sau khi biến đổi (ví dụ `Page<string>` hoặc `Page<TestDTO>` gọn nhẹ để gửi ra giao diện).
- Nhờ có `<U>`, mình có thể chuyển đổi danh sách phần tử sang kiểu khác mà vẫn **giữ nguyên toàn bộ thông tin phân trang** (`total`, `page`, `pageSize`, `totalPages`) và vẫn được TypeScript kiểm tra kiểu an toàn.

### Câu 8: TypeScript đâu có dấu `?` (wildcard) như Java, vậy trên slide em ghi "Wildcards" là thể hiện ở đâu?
**Ý chốt để trả lời:**
- Trong `lib/domain/shared/Entity.ts`, em có hàm `collectEntityIds(entities: readonly Entity<unknown>[])`.
- Kiểu `Entity<unknown>` thể hiện đúng ý tưởng Wildcard (`?`) trong Java: hàm này giống như bác bảo vệ chỉ cần đọc mã thẻ `.id` trên mọi đối tượng `Entity`, **không quan tâm** kiểu của mã ID bên trong là `string` hay `number` — nhờ đó nhận được danh sách trộn lẫn nhiều loại Entity khác nhau.

### Câu 9: Em làm `PersistenceError.wrap()` với `cause` (Cause Chaining) để làm gì? Sao không ném thẳng lỗi MongoDB ra luôn?
**Ý chốt để trả lời:**
- Có 2 lý do (giống lễ tân khách sạn báo sự cố cho khách nhưng vẫn kẹp tờ báo cáo gốc cho thợ kỹ thuật):
  1. **Tách tầng (Clean Architecture):** Tầng trên không nên dính tới loại lỗi riêng của thư viện Mongoose. Bọc thành `PersistenceError` giúp mọi lỗi lưu trữ về chung một chuẩn.
  2. **Vừa bảo mật, vừa không mất dấu vết sửa lỗi:** Nếu ném thẳng lỗi MongoDB ra ngoài thì người dùng (hoặc hacker) sẽ thấy địa chỉ DB, tên bảng hay dòng code nội bộ. Dùng `wrap(operation, cause)` thì **lỗi gốc của MongoDB vẫn được giữ nguyên trong thuộc tính `.cause`** để dev xem log sửa lỗi trên server, còn `HttpErrorMapper` chỉ trả về HTTP `500` kèm dòng thông báo kín đáo `"Internal persistence error"` (opaque 500).

---

## Nhóm 3: Kiến Trúc 4 Tầng, DIP, Repository & Design Patterns (Slide 4, 5 & 7)

### Câu 10: Nguyên lý Đảo ngược sự phụ thuộc (DIP) trong bài em nằm ở chỗ nào? Tại sao gọi là "Đảo ngược"?
**Ý chốt để trả lời:**
- Bình thường nếu viết thẳng `new MongoUserRepository()` trong `AuthService` (giống hàn chết dây tivi vào tường), thì tầng nghiệp vụ (`AuthService`) bị phụ thuộc vào công cụ database (`MongoDB`).
- Em áp dụng DIP bằng cách đặt một **interface chuẩn (ổ cắm)** là `IUserRepository` (và `PasswordHasher`) ở tầng Application (`lib/application/ports/`). `AuthService` chỉ phụ thuộc vào interface đó và nhận đối tượng qua `constructor` (**Dependency Injection**).
- Còn `MongoUserRepository` ở tầng thấp phải `implements IUserRepository` — tức là **database phải chạy theo hợp đồng do tầng nghiệp vụ đặt ra**, chiều phụ thuộc bị bẻ ngược lại nên gọi là "Đảo ngược sự phụ thuộc".

### Câu 11: Nếu mai mốt đổi từ MongoDB sang PostgreSQL thì phần của em phải sửa những đâu?
**Ý chốt để trả lời:**
- Toàn bộ tầng **Pure Domain** (`User`, `Student`, `Email`...), tầng **Application** (`AuthService`, `IUserRepository`), và tầng **HTTP** (`BaseController`, `RegisterController`) **không phải sửa lấy 1 dòng**.
- Chỉ cần viết thêm 1 class mới là `PostgresUserRepository implements IUserRepository` (gắn đúng đầu phích cắm vào ổ chuẩn), rồi đổi đúng **1 dòng** trong xưởng lắp ráp `lib/container.ts` (thay `new MongoUserRepository()` bằng `new PostgresUserRepository()`).

### Câu 12: Làm sao các bài Unit Test của em chạy offline được mà không cần mở MongoDB?
**Ý chốt để trả lời:**
- Nhờ kết hợp **DIP + Repository Pattern**. Khi chạy test tự động bằng Vitest theo mẫu **AAA (Arrange – Act – Assert)**, ở bước Arrange (chuẩn bị) em truyền **`InMemoryUserRepository`** (lưu tạm vào `Map` trên RAM giống tờ giấy nháp) vào constructor của Service thay vì `MongoUserRepository`.
- Vì Service chỉ làm việc qua hợp đồng `IUserRepository` nên nó chạy y như thật mà không cần server MongoDB — giúp cả 79 unit test chạy xanh 100% offline trong vài giây.

### Câu 13: Em giải thích Template Method Pattern trong bài em đi? Em dùng ở những chỗ nào?
**Ý chốt để trả lời:**
- **Bản chất:** Giống quy trình đi máy bay ở sân bay — lớp cha trừu tượng viết sẵn **một khung quy trình cố định** cho các bước lặp lại ở mọi nơi, rồi chừa lại 1–2 hàm `abstract` (**Hook**) cho từng lớp con tự điền phần xử lý riêng.
- Em áp dụng ở **2 nơi xương sống**:
  1. **`BaseController.handle()`:** Cố định 5 bước xử lý HTTP *(xác thực Session → kiểm tra quyền Admin → kiểm tra DTO bằng Zod → gọi hook `execute()` → map lỗi qua `HttpErrorMapper`)*. Các controller con như `RegisterController` chỉ việc viết đúng hàm `execute()`.
  2. **`MongoRepository<TEntity, TDoc>`:** Cố định bộ khung CRUD (`findById`, `save`, `delete` + bọc lỗi `PersistenceError.wrap()`). Lớp con như `MongoUserRepository` chỉ cần điền 2 hàm phiên dịch là `toEntity()` và `toDocument()`.

### Câu 14: Tại sao `Container` phải dùng Singleton Pattern? Làm sao em đảm bảo không ai tạo được 2 `Container`?
**Ý chốt để trả lời:**
- `Container` đóng vai trò **Composition Root** (xưởng lắp ráp trung tâm — nơi duy nhất đi `new` và nối dây tất cả Repository, Service, EventBus, Controller).
- Dùng **Singleton Pattern** để đảm bảo cả chương trình chỉ khởi tạo và dùng chung **đúng 1 bộ đối tượng duy nhất** — tránh tốn bộ nhớ khởi tạo lại mỗi lần có request, và quan trọng hơn là đảm bảo cả app dùng chung đúng 1 cái loa `EventBus` (nếu sinh ra 2 `Container` thì 2 `EventBus` sẽ mất liên lạc với nhau).
- Cách khóa để không ai tạo được bản thứ 2 gồm đúng 3 bước: đặt **`private constructor()`** (chặn bên ngoài gõ `new`), giữ 1 biến tĩnh **`private static instance`**, và chỉ cấp đối tượng qua hàm **`public static getInstance()`**.

### Câu 15: Trong bài của em có nói tới Clean Architecture — làm sao kiểm chứng được là tầng Domain thật sự "sạch"?
**Ý chốt để trả lời:**
- Chỉ cần mở bất kỳ file nào trong thư mục `lib/domain/` (như `Entity.ts`, `ValueObject.ts`, `User.ts`, `Email.ts`, `DomainError.ts`, `Page.ts`): hoàn toàn **không có bất kỳ dòng `import` nào dính tới Next.js (`next/server`), React, NextAuth hay Mongoose**. Toàn bộ đều là TypeScript thuần 100%, nên không phụ thuộc vào bất kỳ framework hay database nào bên ngoài.
