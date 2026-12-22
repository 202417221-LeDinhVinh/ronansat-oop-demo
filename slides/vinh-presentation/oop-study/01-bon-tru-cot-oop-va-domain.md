# File 01: 4 Trụ Cột OOP Trong Tầng Domain (Slide 2 & Slide 6)

File này cover trọn bộ **2 ô trên cùng của Slide 6**:
- **Abstraction & Inheritance** (`Entity<TId>` & cây kế thừa `User` → `Student` / `Admin`)
- **Encapsulation & Visibility** (`ValueObject` & `Email`)

---

## Phần 1: Tính Trừu Tượng (Abstraction) & Tính Kế Thừa (Inheritance)

### Gỡ rối từ kỹ thuật trước khi đọc
* **Identity (Định danh):** Cái mã duy nhất để nhận ra một đối tượng là ai — y như số CCCD của bạn. Tên bạn có thể đổi, tóc có thể cắt, nhưng số CCCD giữ nguyên thì vẫn là bạn.
* **Reference Equality (`===`) vs Identity Equality (`equals()`):** Trong JS/TS, nếu bạn tạo 2 object giống hệt nhau bằng `new`, dấu `===` vẫn báo `false` vì chúng nằm ở 2 ô nhớ khác nhau trên RAM. Còn **Identity Equality** là so sánh xem **ID có trùng nhau không**, trùng là coi như cùng 1 đối tượng.
* **Abstract method (Phương thức trừu tượng):** Một hàm chỉ khai báo tên ở lớp cha (chưa có thân hàm), ép buộc mọi lớp con kế thừa phải tự viết cách chạy riêng cho mình.

### Giải thích dễ hiểu
Trong hệ thống RonanSAT, có rất nhiều thứ cần được nhận diện bằng một cái mã ID duy nhất: `User`, `Test`, `Question`, `Attempt`, `VocabCard`... Nếu mỗi class đều phải tự viết lại biến `id` và hàm so sánh `equals()`, code sẽ bị lặp đi lặp lại rất phí công.

Vì vậy mình tạo một lớp cha trừu tượng tên là **`Entity<TId>`** (`lib/domain/shared/Entity.ts`):
- Nó khai báo là `abstract class` vì ngoài đời chẳng có thứ gì tên là "một thực thể chung chung" cả — không ai được `new Entity()`.
- Nó giữ sẵn `_id` và viết sẵn hàm `equals(other)`: hễ 2 entity có cùng `_id` thì trả về `true`. Tất cả entity trong toàn bộ dự án (kể cả phần của 4 bạn còn lại) đều kế thừa từ đây nên tự động có sẵn cách so sánh theo ID.

Tiếp theo là cây kế thừa **`User` → `Student` và `Admin`** (`lib/domain/user/`):
- `User` kế thừa `Entity<string>`, và bản thân `User` cũng là `abstract class` (vì người dùng trong hệ thống chỉ có thể là Học sinh hoặc Admin, không có kiểu "User lửng lơ").
- Những gì **chung** của cả 2 loại người dùng (email, tên, mật khẩu đã mã hóa, vai trò, ngày tạo, hàm đổi tên `updateName()`) để hết ở lớp cha `User`.
- Những gì **riêng** mới tách xuống lớp con:
  - `Student extends User`: có thêm lịch sử thi (`testsTaken`), điểm cao nhất (`highestScore`), danh sách câu sai (`wrongQuestions`).
  - `Admin extends User`: không có lịch sử làm đề, chỉ cần quyền quản trị.
- Ở lớp cha `User` có một **abstract method** là `canAccessAdmin(): boolean`. Lớp con bắt buộc phải tự trả lời câu hỏi này: `Student` trả về `false`, còn `Admin` trả về `true`.

### Điểm ăn tiền khi thuyết trình
> "Thay vì viết 1 class `User` khổng lồ rồi đâu đâu cũng `if (user.role === 'admin')`, mình dùng kế thừa để tách `Student` và `Admin` từ lớp trừu tượng `User`. Phần chung nằm ở cha, dữ liệu riêng và quyền hạn nằm ở con — code gọn và không bị rối."

---

## Phần 2: Tính Đa Hình (Polymorphism) & Liên Kết Động (Dynamic Binding)

### Gỡ rối từ kỹ thuật trước khi đọc
* **Polymorphism (Đa hình):** Nghĩa đen là "nhiều hình dạng". Hiểu bình dân: cùng gọi một tên hàm giống hệt nhau (ví dụ `user.canAccessAdmin()`), nhưng tùy đối tượng thật bên trong là `Student` hay `Admin` mà kết quả trả ra khác nhau.
* **Static type vs Runtime type (Kiểu lúc viết code vs Kiểu lúc chạy thật):**
  Lúc bạn khai báo biến `const user: User = ...`, trình biên dịch chỉ biết nó là `User` (đây là kiểu lúc viết code). Nhưng lúc chương trình chạy thật, giá trị nằm trong biến đó có thể là `new Student(...)` hoặc `new Admin(...)` (đây là kiểu lúc chạy thật).
* **Dynamic Binding (Liên kết động):** Cơ chế lúc chương trình chạy thật sẽ tự nhìn xem object bên trong đang là `Student` hay `Admin` để nhảy đúng vào hàm `override` của lớp đó.

### Giải thích dễ hiểu
Trong code của Member 1, tính đa hình thể hiện siêu rõ ở 2 chỗ trên class `User`:
1. **`user.canAccessAdmin()`:** Chỗ gọi hàm chỉ cần cầm một biến kiểu `User`, không cần kiểm tra `if (user instanceof Admin)`. Gọi `user.canAccessAdmin()`, nếu bên trong là `Admin` nó tự ra `true`, là `Student` tự ra `false`.
2. **`user.bestScore` và `user.lastAssessmentDate`:** Ở lớp cha `User`, mặc định `bestScore` trả về `0` và `lastAssessmentDate` trả về `undefined` (phù hợp cho `Admin` vì admin không đi thi). Xuống lớp `Student`, mình `override` 2 getter này để trả về `this._highestScore` và `this._lastTestDate`.
   Nhờ vậy, trong `UserStatsController`, code chỉ cần viết đúng 1 dòng `user?.bestScore ?? 0` mà không phải ép kiểu hay viết `if/else` phân biệt `Student` với `Admin`.

---

## Phần 3: Tính Đóng Gói (Encapsulation), Phạm Vi Truy Cập & Tính Bất Biến

### Gỡ rối từ kỹ thuật trước khi đọc
* **Visibility Modifiers (Phạm vi truy cập — `private`, `protected`, `public`, `readonly`):**
  Là "ổ khóa" quy định ai được chạm vào biến/hàm trong class:
  - `public`: Ai ở ngoài cũng gọi được.
  - `protected`: Chỉ bản thân class đó và **các lớp con kế thừa nó** mới đụng được (bên ngoài không thấy).
  - `private`: Chỉ duy nhất **bên trong chính class đó** mới dùng được (kể cả lớp con cũng không đụng được).
  - `readonly`: Chỉ được gán giá trị 1 lần lúc khởi tạo (trong constructor), sau đó cấm gán lại.
* **Domain Invariant (Luật bất biến của nghiệp vụ):**
  Là những quy tắc "sống còn" của dữ liệu mà lúc nào cũng phải đúng, không bao giờ được vi phạm. Ví dụ: một cái `Email` trong hệ thống thì bắt buộc phải có dạng `ten@domain.com`, không thể là chuỗi rỗng hay `"abc123"`.
* **Immutable (Bất biến):**
  Tạo ra xong là **cố định luôn, không ai sửa ruột bên trong được**. Muốn đổi sang giá trị khác thì phải tạo object mới. (Trong JS/TS, `Object.freeze(...)` giúp đóng băng object để không ai lén sửa được lúc chạy).
* **Structural Equality (So sánh theo giá trị cấu trúc):**
  Ngược với Entity so sánh bằng ID — ở đây 2 object không có ID, cứ thấy giá trị bên trong y chang nhau thì coi là bằng nhau.

### Giải thích dễ hiểu
Nếu ai đó bên ngoài có thể gõ `student._highestScore = -500` hay `user._email = "tào lao"`, dữ liệu hệ thống sẽ hỏng bét ngay. **Tính đóng gói** giải quyết việc này bằng 2 lớp bảo vệ:

1. **Giấu dữ liệu bên trong, chỉ mở "cửa kiểm soát":**
   - Trong `User`, các biến như `_email`, `_name`, `_passwordHash` đều để `protected` (và nhiều cái thêm `readonly`). Trong `Student`, `_highestScore`, `_testsTaken`, `_wrongQuestions` đều để `private`.
   - Bên ngoài muốn đọc thì đi qua `getter` (chỉ đọc, trả ra kiểu `readonly string[]` để không ai `.push()` bậy vào mảng nội bộ).
   - Bên ngoài muốn thay đổi thì bắt buộc gọi hàm có kiểm soát như `updateName(newName)` (tự `.trim()` bỏ khoảng trắng thừa), `recordTestCompletion(testId, score)` (chỉ cập nhật điểm cao nhất nếu điểm mới lớn hơn), hay `addWrongQuestion(id)` (tự chống trùng lặp).

2. **`ValueObject` và `Email` (`lib/domain/shared/ValueObject.ts`, `lib/domain/user/Email.ts`):**
   - Trong `ValueObject`, constructor dùng `Object.freeze({ ...props })` để đóng băng dữ liệu (bất biến), và hàm `equals()` so sánh nội dung `props` với nhau.
   - `Email` kế thừa `ValueObject`. Ngay trong **constructor của `Email`**, nó làm luôn 2 việc:
     1. **Chuẩn hóa (Normalize):** cắt khoảng trắng thừa + chuyển hết về chữ thường (`"  Vinh@GMAIL.com "` → `"vinh@gmail.com"`).
     2. **Kiểm tra hợp lệ (Validate):** đối chiếu Regex, nếu sai định dạng thì ném ngay `ValidationError` — không cho phép một object `Email` rác nào được sinh ra trong hệ thống!

---

## So sánh nhanh hay bị thầy hỏi: `Entity` vs `ValueObject` khác nhau chỗ nào?

| Tiêu chí | `Entity` (Ví dụ: `User`, `Student`) | `ValueObject` (Ví dụ: `Email`) |
| :--- | :--- | :--- |
| **Ví dụ đời thường** | **Con người** (nhận diện qua số CCCD — đổi tên, đổi kiểu tóc vẫn là người đó) | **Tờ tiền 50k** (không cần quan tâm số seri — 2 tờ 50k có giá trị y chang nhau, đổi tờ này lấy tờ kia không khác gì) |
| **Có ID riêng không?** | **Có** (`_id`) | **Không** |
| **So sánh `equals()` bằng gì?** | So sánh theo **ID** (`this._id === other._id`) | So sánh theo **giá trị bên trong** (`props`) |
| **Có sửa được sau khi tạo không?** | **Có thể thay đổi trạng thái** qua các method có kiểm soát (đổi tên, cập nhật điểm) | **Bất biến (Immutable)** — đóng băng bằng `Object.freeze`, muốn đổi email phải tạo `new Email(...)` mới |
