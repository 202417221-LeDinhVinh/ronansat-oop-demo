# Bản Đồ Ôn Tập Lý Thuyết OOP — Phần Member 1 (Lê Vĩnh)

Bộ tài liệu này lọc ra **đúng 100% các lý thuyết OOP có xuất hiện trong 8 slide của bạn** (không ôm đồm phần của TV2–TV5 như Strategy, Observer hay Leitner). Cách viết theo kiểu nói chuyện bình thường để bạn **hiểu bản chất**, lên thuyết trình tự nói được bằng lời của mình, và thầy hỏi xoáy cũng đỡ được ngay.

---

## 1. Slide nào dính lý thuyết OOP nào?

| Slide | Nội dung trên slide | Đọc file nào? |
| :--- | :--- | :--- |
| **Slide 1 & 2** | Tổng quan & phạm vi của Member 1 (`Entity`, `ValueObject`, `Page<T>`, `DomainError`, `User`, `BaseController`, `MongoRepository`, `Container`) | Đọc hết từ File 01 → 04 |
| **Slide 3** | Warm Studio Design System & Adaptive UI | *(Phần UI/UX của môn Mobile, không phải OOP)* |
| **Slide 4** | Kiến trúc 4 tầng (Clean Architecture), Đảo ngược sự phụ thuộc (DIP), Repository Pattern, Singleton (`Container`) | **File 03** & **File 04** |
| **Slide 5** | Luồng dữ liệu 1 chiều (UDF), Template Method Pipeline (`BaseController`), xử lý lỗi an toàn (`HttpErrorMapper`) | **File 04** & **File 02** |
| **Slide 6** | 4 mảnh ghép OOP cốt lõi: `Entity`/`User`, `ValueObject`/`Email`, `Page<T>`/`IRepository`, `DomainError` | **File 01** & **File 02** |
| **Slide 7** | `MongoRepository` (Template Method), tráo `InMemoryRepository` để chạy test offline (AAA) | **File 03** & **File 04** |
| **Slide 8** | Tổng kết & Hỏi đáp (Q&A) | **File 05** |

---

## 2. Thứ tự đọc (khoảng 25–30 phút để hiểu chắc từ gốc)

1. **[01-bon-tru-cot-oop-va-domain.md](./01-bon-tru-cot-oop-va-domain.md)** — Trừu tượng, Kế thừa, Đa hình, Đóng gói, Phạm vi truy cập, `Entity` vs `ValueObject`.
2. **[02-generics-wildcard-va-exception.md](./02-generics-wildcard-va-exception.md)** — Generics (`Page<T>`), Giới hạn kiểu (`IRepository`), Wildcard (`Entity<unknown>`), Cây ngoại lệ (`DomainError`) & nối chuỗi lỗi (`cause`).
3. **[03-clean-architecture-dip-va-repository.md](./03-clean-architecture-dip-va-repository.md)** — Kiến trúc 4 tầng, Đảo ngược phụ thuộc (DIP/DI), Repository Pattern & lý do test chạy offline được.
4. **[04-design-patterns-template-method-va-singleton.md](./04-design-patterns-template-method-va-singleton.md)** — 2 Design Pattern bạn dùng nhiều nhất: Template Method (`BaseController`, `MongoRepository`) và Singleton (`Container`).
5. **[05-bo-cau-hoi-thay-hay-hoi-qa.md](./05-bo-cau-hoi-thay-hay-hoi-qa.md)** — 15 câu thầy rất dễ hỏi xoáy + cách trả lời tự nhiên, gọn gàng.

---

## 3. Khởi động nhẹ: Gỡ rối mấy từ gốc hay gặp xuyên suốt

Nếu lâu rồi chưa ôn lại OOP, lướt nhanh mấy từ này trước để đọc các file sau mượt luôn, không bị khựng:

* **Class (Lớp) & Object / Instance (Đối tượng / Thể hiện):**
  Cứ hình dung **Class** là cái *bản vẽ thiết kế* ngôi nhà, còn **Object** (hay **Instance**) là *ngôi nhà thật* được xây từ bản vẽ đó bằng từ khóa `new`. Một bản vẽ `Student` có thể đẻ ra hàng trăm object học sinh khác nhau.
* **Field / Property (Thuộc tính) & Method (Phương thức):**
  Trong một class, những biến lưu dữ liệu (như tên, email, điểm cao nhất) gọi là **thuộc tính**; còn những hàm xử lý hành vi (như đổi tên, kiểm tra quyền admin) gọi là **phương thức**.
* **Constructor (Hàm khởi tạo):**
  Là cái hàm đặc biệt tự chạy ngay lúc bạn gõ `new TenClass(...)`. Nhiệm vụ của nó là "đổ dữ liệu ban đầu" vào cho object mới sinh ra, và kiểm tra xem dữ liệu đầu vào có hợp lệ không.
* **Abstract Class (Lớp trừu tượng):**
  Là một cái "bản vẽ khung chưa vẽ xong hết". Bạn **không được phép** `new` trực tiếp nó (ví dụ không thể `new User()` chung chung vì phải rõ là học sinh hay admin). Nó sinh ra chỉ để làm **lớp cha**, chứa sẵn phần chung rồi bắt mấy lớp con kế thừa và viết nốt phần riêng.
* **Interface (Giao diện / Bản hợp đồng):**
  Khác với `abstract class` (có thể chứa sẵn code chạy thật), **Interface** giống như một tờ *hợp đồng cam kết*: nó chỉ liệt kê "ông nào ký hợp đồng này thì bắt buộc phải có mấy hàm A, B, C với đầu vào/đầu ra như thế này", chứ không viết sẵn ruột hàm.
* **Override (Ghi đè):**
  Lớp con thừa hưởng một hàm từ lớp cha, nhưng muốn hàm đó chạy theo kiểu riêng của mình thì viết lại hàm cùng tên — gọi là **override**.
* **Domain (Nghiệp vụ cốt lõi):**
  Là phần chứa đúng "luật chơi" của bài toán thật (ví dụ: ở RonanSAT thì học sinh có điểm cao nhất, email phải đúng định dạng, admin mới được vào trang quản trị), không dính dáng gì tới nút bấm giao diện hay lưu vào database nào.

---

## 4. Phao tra nhanh cú pháp TypeScript hay gặp trong các file sau

Trong các file 01 → 04 mình đều đã giải thích cú pháp ngay bên cạnh từng đoạn code, nhưng bạn có thể liếc nhanh bảng này trước để đọc một mạch không bị khựng:

| Ký hiệu / Từ khóa | Nghĩa tiếng Việt siêu ngắn | Ví dụ trong bài |
| :--- | :--- | :--- |
| `export` / `import` | Cho phép file khác lấy sang dùng / kéo từ file khác vào dùng | `export class User` |
| `:` (dấu hai chấm) | Đọc là **"có kiểu là..."** (sau ngoặc hàm là kiểu kết quả trả về) | `id: string`, `): boolean` |
| `\|` (dấu gạch đứng) | Đọc là **"HOẶC"** | `User \| null` (có User hoặc trống rỗng) |
| `[]` (ngoặc vuông) | **Danh sách (mảng)** nhiều phần tử cùng kiểu | `string[]` (danh sách các chữ) |
| `<T>` (ngoặc nhọn) | **Ô trống Generic** để điền kiểu sau | `Page<Test>`, `Entity<string>` |
| `extends` | **Kế thừa** (hoặc đặt điều kiện giới hạn kiểu phải là con của lớp X) | `Student extends User` |
| `implements` | **Ký hợp đồng thực hiện** các hàm của một `interface` | `MongoUserRepository implements IUserRepository` |
| `async` / `await` / `Promise` | Đánh dấu hàm có việc cần chờ (đọc/ghi DB) / đứng chờ xong mới chạy tiếp / lời hứa trả kết quả sau | `const user = await repo.findById(id)` |
| `=>` (mũi tên) | **Hàm viết tắt** (Arrow function): lấy đầu vào → biến thành kết quả | `(e) => String(e.id)` |
| `!` (dấu chấm than) | **Phủ định / "chưa có"** | `if (!doc)` = "nếu chưa có `doc`" |
| `super()` | Gọi hàm khởi tạo của **lớp cha** trước khi chạy tiếp constructor lớp con | `super()` trong `RegisterController` |
| `static` | Thuộc về **chính Class** (dùng chung 1 bản duy nhất, gọi thẳng không cần `new`) | `Container.getInstance()` |
| `instanceof` | Hỏi xem **"đối tượng này có sinh ra từ class X không?"** | `error instanceof ConflictError` |
| `constructor(private readonly x: ...)` | **Cách viết tắt của TypeScript:** tự tạo luôn thuộc tính `this.x` và gán sẵn giá trị truyền vào (nên ngoặc `{}` có thể để trống) | `AuthService`, `RegisterController` |
