# File 03: Kiến Trúc 4 Tầng, Đảo Ngược Phụ Thuộc (DIP) & Repository Pattern (Slide 4 & Slide 7)

File này cover trọn bộ **Slide 4** và phần kiểm thử tự động offline của **Slide 7**. Mình sẽ giải thích từ số 0 (coi như bạn chưa từng học kiến trúc phần mềm hay kiểm thử bao giờ):
- **Phần 1:** Kiến trúc 4 tầng (4-Layer Clean Architecture) & Tách biệt trách nhiệm
- **Phần 2:** Nguyên lý Đảo ngược sự phụ thuộc (DIP) & Tiêm phụ thuộc (DI)
- **Phần 3:** Mẫu Kho lưu trữ (Repository Pattern) & Chạy Test Offline theo mẫu AAA

---

## Phần 1: Kiến Trúc 4 Tầng (4-Layer Clean Architecture) & Tách Biệt Trách Nhiệm

### 1. Hiểu qua ví dụ đời thường: Một quán phở gia truyền vận hành thế nào?

Hãy tưởng tượng bạn mở một **quán phở rất đông khách**.
- ❌ **Cách làm tệ (Tất cả dồn vào 1 người — không chia tầng):**
  Một mình bạn vừa đứng ngoài cửa đón khách, vừa bưng tô, vừa thu tiền, vừa đứng bếp ninh xương, vừa tự chạy ra chợ mua thịt bò. Kết quả: chỉ cần 10 khách vào cùng lúc là loạn cào cào; muốn thuê thêm phục vụ cũng không biết giao việc gì vì mọi thứ rối như tơ vò.
- ✅ **Cách làm chuẩn (Chia 4 bộ phận rạch ròi — Separation of Concerns / "Việc ai nấy làm"):**
  1. **Khu vực bàn ăn & Thực đơn (Giao diện — UI Layer):** Khách nhìn thực đơn, bấm chọn món, và nhận tô phở bưng ra. Bàn ăn không tự đi nấu phở.
  2. **Nhân viên phục vụ (Lễ tân — HTTP Adapter / Controller):** Đứng trung gian giữa khách và bếp. Kiểm tra xem khách có ngồi đúng bàn không, khách gọi món có trong thực đơn không (tránh khách đòi "cho 1 tô phở... bánh kem"), rồi đưa tờ order chuẩn chỉnh vào bếp. Phục vụ **không tự nấu**.
  3. **Bếp trưởng điều phối (Application Service):** Cầm tờ order, điều phối từng bước làm món: *"Lấy bánh phở từ kho → chan nước dùng theo đúng công thức → ghi hóa đơn"*.
  4. **Cuốn sổ Công thức phở gia truyền (Pure Domain):** Thứ quý giá nhất của quán! Ghi rõ luật cốt lõi: nước dùng phải ninh bao lâu, tô đặc biệt gồm những gì. **Cuốn sổ này KHÔNG quan tâm** quán sơn tường màu gì, phục vụ mặc áo màu gì, hay thịt bò mua ở siêu thị WinMart hay chợ Bến Thành!

---

### 2. Chuyển đúng 4 bộ phận đó sang code RonanSAT của bạn

```
[1. UI Layer]      ──►  [2. HTTP Adapter]    ──►  [3. Application]     ──►  [4. Pure Domain]
(app/**/page.tsx)        (lib/http/)               (lib/application/)        (lib/domain/)
Bàn ăn & Thực đơn        Nhân viên phục vụ         Bếp trưởng điều phối      Công thức gia truyền
```

Đi chi tiết từng tầng trong code của Member 1:

1. **Tầng 1 — UI Layer (`app/**/page.tsx`, `AppShell`):**
   - Là màn hình web React mà người dùng thấy và bấm nút (ví dụ: gõ email, mật khẩu rồi bấm nút "Đăng ký").
   - Chỉ làm đúng 2 việc: **hiển thị dữ liệu** và **gửi yêu cầu lên server**. Không tự mã hóa mật khẩu, không tự chọc vào database.

2. **Tầng 2 — HTTP Adapter / Thin Controllers (`lib/http/`, `BaseController`, `RegisterController`):**
   - Trước tiên, **HTTP** là giao thức truyền tin giữa Trình duyệt (client) và Máy chủ (server). Còn **Adapter** nghĩa là "bộ chuyển đổi" (chuyển yêu cầu HTTP từ trình duyệt thành lời gọi hàm TypeScript bình thường).
   - Tại sao trên slide gọi là **Thin Controllers (Controller mỏng)**? Vì nó chỉ làm việc "lễ tân ngoài cửa": kiểm tra xem người dùng đã đăng nhập chưa, có quyền Admin không, dữ liệu gửi lên có đúng định dạng không (bằng Zod), rồi chuyển ngay cho Tầng 3 làm. Nếu có lỗi thì đổi thành mã HTTP 400/401/500. Nó **không ôm logic nghiệp vụ** nên rất mỏng nhẹ.

3. **Tầng 3 — Application (`lib/application/`, `AuthService` & các `ports/`):**
   - Chứa các **Service** (dịch vụ) điều phối từng tính năng hoàn chỉnh (gọi là **Use-case** — trường hợp sử dụng).
   - Ví dụ tính năng **Đăng ký tài khoản** trong `AuthService.register()`:
     - Bước 1: Kiểm tra mật khẩu có đủ 6 ký tự không.
     - Bước 2: Tạo `new Email(...)` để kiểm tra định dạng email.
     - Bước 3: Hỏi kho xem email này đã có ai đăng ký chưa — có rồi thì ném `ConflictError`.
     - Bước 4: Nhờ bộ mã hóa băm mật khẩu ra cho bảo mật.
     - Bước 5: Tạo `new Student(...)` rồi nhờ kho lưu lại.
   - *(Còn thư mục `ports/` là gì? Chính là các bản hợp đồng `interface` — đọc Phần 2 ngay dưới sẽ hiểu ngay!)*

4. **Tầng 4 — Pure Domain (`lib/domain/` — `Entity`, `ValueObject`, `User`, `Student`, `Admin`, `Email`, `DomainError`, `Page`):**
   - Chứa toàn bộ **luật chơi cốt lõi** của RonanSAT.
   - Tại sao gọi là **Pure (Thuần túy)**? Vì nếu bạn mở bất kỳ file nào trong `lib/domain/`, bạn sẽ thấy **0 dòng `import` Next.js** và **0 dòng `import` Mongoose (MongoDB)**. Chỉ có TypeScript thuần 100%!

---

### 3. Hiểu đúng "Quy tắc mũi tên phụ thuộc chỉ hướng vào trong"

Trước hết, **Phụ thuộc (Dependency)** nghĩa là gì trong code?
> Nếu ở đầu File A có viết `import { B } from "./B"`, tức là **File A cần File B mới chạy được** → ta vẽ mũi tên **`A ──► B`** và nói **"A phụ thuộc vào B"**.
> *Hệ quả:* B mà sửa lớn hoặc bị vứt bỏ thì A sẽ hỏng theo. Còn A sửa gì thì B **không bị ảnh hưởng gì hết** (vì B chẳng biết A tồn tại!).

Trong **4-Layer Clean Architecture**, mũi tên `import` chỉ được phép đi **từ ngoài vào trong** (từ UI → HTTP → Application → Pure Domain), **tuyệt đối cấm ngược lại**:
- `BaseController` (Tầng 2) được `import` `AuthService` (Tầng 3) và `ValidationError` (Tầng 4).
- Nhưng `User.ts` hay `Email.ts` (Tầng 4) **tuyệt đối không bao giờ `import`** `BaseController` hay `NextRequest` (Tầng 2) hay `mongoose`!

**Lợi ích thực tế:** Tầng Pure Domain ở trong cùng giống như "cuốn công thức phở gia truyền" được bảo vệ kỹ nhất. Mai mốt cả nhóm muốn đổi giao diện từ Next.js sang ứng dụng di động, hay đổi database từ MongoDB sang PostgreSQL, toàn bộ `lib/domain/` vẫn giữ nguyên 100% không cần đụng vào!

---

## Phần 2: Nguyên Lý Đảo Ngược Sự Phụ Thuộc (DIP) & Tiêm Phụ Thuộc (DI)

Đây là phần nghe tên rất "nguy hiểm" (**Dependency Inversion Principle** & **Dependency Injection**), nhưng bản chất ngoài đời lại siêu đơn giản!

### 1. Hiểu qua ví dụ đời thường: Cái Tivi và Ổ Cắm Điện trên tường

Hãy tưởng tượng bạn là kỹ sư thiết kế ra một chiếc **Tivi (`AuthService`)**, và chiếc Tivi này cần **nguồn điện (`Database`)** mới chạy được. Có 2 cách nối điện:

- ❌ **Cách 1 — Hàn chết dây điện (Gắn kết chặt / Tight Coupling):**
  Bạn mở bụng chiếc Tivi ra, kéo dây đồng từ bo mạch Tivi **hàn chết trực tiếp vào sợi dây điện của nhà máy Thủy điện Hòa Bình (`MongoUserRepository`)** chạy trong tường.
  - **Chuyện gì xảy ra?**
    1. Hôm nay mất điện lưới, bạn muốn cắm Tivi vào **máy phát điện dự phòng** để test xem màn hình Tivi có sáng không → **CHỊU CHẾT!** Vì dây đồng bị hàn cứng vào tường rồi, muốn thử phải cầm tua-vít mổ bụng Tivi ra cắt dây hàn lại!
    2. Sau này chuyển nhà sang chỗ dùng **điện mặt trời (`PostgresUserRepository`)** → Lại phải mổ bụng Tivi ra sửa lại mạch điện!

- ✅ **Cách 2 — Dùng Ổ Cắm Điện Chuẩn 2 Chấu (DIP + DI):**
  1. Bạn không hàn chết dây nữa. Bạn quy định một **chuẩn đầu cắm 2 chấu (`interface IUserRepository`)**. Tivi chỉ cần có sẵn lỗ chờ nhận chuẩn 2 chấu đó.
  2. Hễ nguồn điện nào muốn cấp điện cho Tivi — dù là Thủy điện (`MongoUserRepository`), Điện mặt trời (`PostgresUserRepository`), hay Cục pin dự phòng để test nhanh (`InMemoryUserRepository`) — thì **chính nguồn điện đó phải gắn phích 2 chấu sao cho khớp với chuẩn của Tivi**!
  3. Lúc bật Tivi, người sử dụng bên ngoài chỉ việc **cắm phích nguồn mong muốn vào ổ** — Tivi tự sáng mà chẳng cần biết điện đang đến từ đâu!

---

### 2. Nhìn thẳng vào code: TRƯỚC vs SAU khi dùng DIP + DI

#### ❌ TRƯỚC KHI DÙNG DIP (Hàn chết `MongoUserRepository` vào `AuthService`):
*(Lưu ý nhanh 2 từ khóa cú pháp trước khi đọc code: **`async`** gắn trước tên hàm để báo hàm này có việc cần chờ như đọc/ghi database; còn **`await`** nghĩa là "đứng đây chờ dòng này chạy xong kết quả rồi mới đi tiếp xuống dòng dưới".)*

```ts
import { MongoUserRepository } from "../../infrastructure/persistence/MongoUserRepository";
import { BcryptPasswordHasher } from "../../infrastructure/security/BcryptPasswordHasher";

export class AuthService {
    // ❌ Tự "new" cứng đồ thật ngay bên trong! (Gắn kết chặt - Tight Coupling)
    private userRepo = new MongoUserRepository();
    private passwordHasher = new BcryptPasswordHasher();

    public async register(dto: RegisterDTO) {
        const existing = await this.userRepo.findByEmail(dto.email);
        // ...
    }
}
```
👉 Nhìn chiều mũi tên phụ thuộc:
```
AuthService (Tầng cao - Nghiệp vụ)  ──────►  MongoUserRepository (Tầng thấp - MongoDB)
```
**Tác hại:** Muốn kiểm tra xem hàm `register()` có chặn mật khẩu ngắn dưới 6 ký tự không, bạn **bắt buộc phải bật server MongoDB thật**! Không có MongoDB là `AuthService` sập ngay!

---

#### ✅ SAU KHI DÙNG DIP + DI (Đúng code thật trong `lib/application/services/AuthService.ts`):

**Bước 1 — Tạo "chuẩn ổ cắm" (`interface`) nằm ngay ở Tầng Application (`lib/application/ports/`):**
```ts
// File: lib/application/ports/repositories/IUserRepository.ts
// Đây gọi là "Port" (Cổng giao tiếp / Ổ cắm chuẩn)
export interface IUserRepository extends IRepository<User, string> {
    findByEmail(email: string): Promise<User | null>;
    findAll(): Promise<User[]>;
    updateRole(id: string, role: Role): Promise<User | null>;
    count(): Promise<number>;
}
```

**Bước 2 — `AuthService` KHÔNG tự `new` nữa, mà nhận qua `constructor` (Đây chính là Dependency Injection — "Tiêm phụ thuộc"):**
```ts
// File: lib/application/services/AuthService.ts
// ✅ CHỈ import Interface (Port), hoàn toàn KHÔNG import MongoUserRepository!
import { IUserRepository, PasswordHasher } from "../ports";

export class AuthService {
    // "Tiêm" (truyền) từ bên ngoài vào qua constructor:
    public constructor(
        private readonly userRepo: IUserRepository,
        private readonly passwordHasher: PasswordHasher
    ) {}
    // ...
}
```
> **Mẹo đọc cú pháp TypeScript kẻo thắc mắc:** Sao cặp ngoặc nhọn `{}` ở cuối `constructor(...) {}` lại trống trơn, không thấy dòng `this.userRepo = userRepo` đâu?
> Đây là **cách viết tắt tiện lợi của TypeScript**: hễ bạn ghi sẵn từ khóa `private readonly` ngay trong ngoặc tròn của `constructor`, TypeScript sẽ **tự động tạo thuộc tính `this.userRepo` và tự gán giá trị truyền vào luôn**, nên bên trong `{}` không cần viết gì thêm!

**Bước 3 — Các bản cài đặt thật ở Tầng Infrastructure phải tự gắn "phích cắm" (`implements IUserRepository`):**
*(Phân biệt nhanh `extends` vs `implements`: **`extends`** là kế thừa để hưởng lại code có sẵn của cha; còn **`implements`** đọc là **"ký hợp đồng thực hiện"** — tức class này cam kết sẽ tự viết đầy đủ toàn bộ các hàm mà interface `IUserRepository` liệt kê!)*
- `MongoUserRepository implements IUserRepository` (dùng khi chạy app thật với MongoDB).
- `InMemoryUserRepository implements IUserRepository` (dùng khi chạy test offline trên RAM).

👉 **BÂY GIỜ NHÌN CHIỀU MŨI TÊN PHỤ THUỘC ĐÃ BỊ "ĐẢO NGƯỢC" THẾ NÀO:**
```
Trước đây:   AuthService (Tầng cao) ───────────────────────► MongoUserRepository (Tầng thấp)

Bây giờ:     AuthService (Tầng cao) ──► IUserRepository ◄── MongoUserRepository (Tầng thấp)
                                         (Ổ cắm chuẩn        (Phải tuân theo hợp đồng
                                          ở Tầng cao)         do Tầng cao đặt ra!)
```

**Bây giờ bạn đã hiểu tại sao tên nó lại là "Đảo ngược sự phụ thuộc" (Dependency Inversion) chưa?**
- Trước đây: Tầng cao (`AuthService`) phải chạy theo Tầng thấp (`MongoDB`).
- Bây giờ: Tầng cao tự đặt ra bản hợp đồng (`IUserRepository`), và **chính Tầng thấp (`MongoUserRepository`) phải `implements` chạy theo bản hợp đồng của Tầng cao**! Mũi tên từ Tầng thấp bị **bẻ ngược** hướng lên trên!

Và phân biệt nhanh 2 chữ rất hay bị nhầm:
- **DIP (Dependency Inversion Principle):** Là **tư duy / nguyên lý** — *"Đừng phụ thuộc trực tiếp vào class cụ thể (`MongoUserRepository`), hãy phụ thuộc vào `interface` (`IUserRepository`)"*.
- **DI (Dependency Injection — Tiêm phụ thuộc):** Là **kỹ thuật viết code** để làm được DIP — *"Đừng tự `new` phụ thuộc ở trong class, hãy để bên ngoài truyền nó vào qua tham số `constructor`"* (Lúc chạy app thật thì `Container` truyền `MongoUserRepository` vào; lúc chạy test thì bài test truyền `InMemoryUserRepository` vào).

---

## Phần 3: Repository Pattern & Kiểm Thử Offline Theo Mẫu AAA (Slide 7)

### 1. Repository Pattern (Mẫu Kho Lưu Trữ) giải quyết nỗi đau gì?

Để làm việc với **MongoDB**, bình thường bạn phải viết đủ thứ câu lệnh loằng ngoằng của thư viện Mongoose: kiểm tra `mongoose.Types.ObjectId.isValid(id)`, gọi `UserModel.findOne({ email }).select("+password")`, chuyển đổi dữ liệu thô `_id` thành `string`, bắt lỗi driver MongoDB...

Nếu để `AuthService` tự viết mấy câu lệnh Mongoose đó, code nghiệp vụ sẽ bị trộn lẫn đầy rác kỹ thuật database!

**Repository Pattern** tạo ra một nhân vật trung gian gọi là **"Thủ kho" (`Repository`)**:
- Nhìn từ phía `AuthService`, Thủ kho che giấu sạch sẽ mọi câu lệnh MongoDB phức tạp, chỉ lộ ra mấy hàm siêu gọn gàng, đọc lên như tiếng Anh bình thường:
  - `userRepo.findByEmail(email)` → *"Tìm hộ tôi người dùng có email này"*
  - `userRepo.save(student)` → *"Lưu bạn học sinh này vào kho"*
  - `userRepo.delete(id)` → *"Xóa người có ID này"*
- Toàn bộ 4 thao tác cơ bản với dữ liệu (**C**reate - Tạo, **R**ead - Đọc, **U**pdate - Sửa, **D**elete - Xóa) hay được gọi tắt là **CRUD**.
- Trong bài của bạn có 2 cấp hợp đồng cho Thủ kho:
  1. `IRepository<TEntity extends Entity<TId>, TId = string>` — định nghĩa 3 hàm CRUD chung nhất (`findById`, `save`, `delete`) cho mọi loại dữ liệu.
  2. `IUserRepository extends IRepository<User, string>` — thừa hưởng 3 hàm đó và bổ sung thêm mấy hàm chỉ riêng User mới cần (`findByEmail`, `findAll`, `updateRole`, `count`).

---

### 2. MongoDB (Ổ cứng) vs In-Memory `Map` (RAM) khác nhau sao?

Để hiểu Slide 7, bạn chỉ cần phân biệt 2 nơi lưu dữ liệu cực kỳ đơn giản:
1. **MongoDB (`MongoUserRepository`):** Giống như **tủ hồ sơ thật trong kho lưu trữ**. Tắt máy tính đi bật lại dữ liệu vẫn còn nguyên. Dùng khi chạy website thật cho người dùng. Nhưng nhược điểm khi kiểm tra code: phải cài/bật server MongoDB, kết nối chậm hơn, và dữ liệu test chạy xong còn nằm lại làm bẩn database.
2. **In-Memory trên RAM (`InMemoryUserRepository`):** Giống như **một tờ giấy nháp** đặt ngay trên bàn làm việc!
   - Bên trong `InMemoryRepository` dùng `new Map<TId, TEntity>()` — bạn cứ hiểu **`Map`** là một cuốn sổ tay 2 cột: cột trái ghi **ID** (khóa), cột phải đặt **object** (giá trị). Muốn tìm theo ID thì gọi `items.get(id)` (nhanh trong 1 phần triệu giây!), muốn lưu thì gọi `items.set(id, entity)`, muốn xóa thì `items.delete(id)`.
   - Tắt chương trình là tờ giấy nháp tự xóa sạch trơn — **cực kỳ hoàn hảo để chạy test tự động!**

---

### 3. Unit Test là gì? Và mẫu AAA (Arrange – Act – Assert) chạy ra sao?

Nếu bạn chưa từng học kiểm thử phần mềm (Testing):
> **Unit Test (Kiểm thử đơn vị)** là việc bạn viết ra những đoạn code nhỏ để **tự động chạy kiểm tra từng hàm/class của mình**, thay vì mỗi lần sửa code lại phải mở trình duyệt lên bấm tay đi bấm tay lại hàng chục lần xem có bị hỏng tính năng cũ không!
> Trong dự án này, công cụ chạy test tự động là **Vitest** — chỉ cần gõ 1 lệnh, nó tự chạy hết cả **79 bài test** trong vài giây và báo xanh/đỏ ngay.

Mỗi bài Unit Test chuẩn đều được viết theo đúng **3 bước AAA** — cứ nhớ giống như thử một cái máy tính bỏ túi mới mua:
1. **Arrange (Chuẩn bị sân khấu):** Chuẩn bị máy tính, chuẩn bị các đồ giả cần thiết (ví dụ tạo 1 `InMemoryUserRepository` trống rỗng, tạo `AuthService` bằng cách "tiêm" cái kho RAM đó vào).
2. **Act (Thực hiện hành động cần thử):** Bấm đúng 1 phép tính hoặc gọi đúng 1 hàm muốn kiểm tra (ví dụ gọi `authService.register({ name: "Vinh", email: "vinh@test.com", password: "password123" })`).
3. **Assert (Kiểm chứng kết quả):** Đối chiếu kết quả máy trả ra với đáp án đúng bằng hàm `expect(...)` (ví dụ: kiểm tra xem user đã được lưu vào kho RAM chưa, email có tự đổi thành chữ thường chưa, và nếu đăng ký trùng email lần 2 thì có ném đúng `ConflictError` không!).

**Ví dụ minh họa 1 bài AAA test siêu dễ hình dung:**
```ts
// `it("tên kịch bản", ...)` là cú pháp của công cụ Vitest để khai báo 1 bài test tự động
it("chặn không cho đăng ký trùng email", async () => {
    // 1. ARRANGE (Chuẩn bị): Tạo kho RAM giả (không cần MongoDB!) và tiêm vào AuthService
    const fakeUserRepo = new InMemoryUserRepository();
    const fakeHasher = new FakePasswordHasher();
    const authService = new AuthService(fakeUserRepo, fakeHasher);

    // Tạo sẵn 1 tài khoản lần đầu
    await authService.register({ name: "Vinh", email: "vinh@sat.com", password: "secret123" });

    // 2. ACT & 3. ASSERT (Thử đăng ký lần 2 với cùng email & kiểm chứng nó phải ném ConflictError)
    await expect(
        authService.register({ name: "Vinh 2", email: "vinh@sat.com", password: "secret123" })
    ).rejects.toThrow(ConflictError);
});
```
> **Giải thích cú pháp 3 dòng cuối cho người đọc lần đầu:**
> - `expect(A)`: Đọc là *"Tôi kỳ vọng rằng việc chạy lệnh `A`..."*
> - `.rejects`: *"...sẽ thất bại (bị từ chối, vì `register` là hàm `async` trả về `Promise`)..."*
> - `.toThrow(ConflictError)`: *"...và phải ném ra **đúng loại lỗi `ConflictError`** thì bài test này mới báo Đạt (màu xanh)!"*
> *(Nếu test trường hợp thành công bình thường thì Bước 2 Act lưu kết quả ra biến `const user = await ...`, rồi Bước 3 Assert viết dòng riêng `expect(user.name).toBe("Vinh")`; còn riêng lúc test lỗi ta phải bọc lệnh Act vào trong `expect(...)` để Vitest hứng được lỗi trước khi nó làm dừng chương trình).*

👉 **Nhìn lại cả bức tranh lớn (kết nối Slide 4 + Slide 7):**
Mọi thứ ăn khớp với nhau như bánh răng đồng hồ:
- Vì có **Clean Architecture + DIP** → `AuthService` chỉ phụ thuộc `IUserRepository` (ổ cắm chuẩn).
- Vì có **Repository Pattern** → ta cắm được 2 loại kho: `MongoUserRepository` (chạy thật) và `InMemoryUserRepository` (chạy test trên RAM).
- Nhờ vậy, cả **79 bài AAA Unit Test** (trong đó có `oop-foundations.test.ts` kiểm tra equality, generics, wildcard) chạy **100% offline trong vài giây mà không cần bật MongoDB**!

### Điểm ăn tiền khi thuyết trình
> "Việc tách 4 tầng và áp dụng Đảo ngược sự phụ thuộc (DIP) với `IUserRepository` mang lại lợi ích cực kỳ thực tế: tầng nghiệp vụ hoàn toàn độc lập với MongoDB. Khi chạy app thật thì `Container` cắm `MongoUserRepository`, còn khi chạy test thì Vitest cắm `InMemoryUserRepository` lưu trên RAM — nhờ đó 79 bài AAA unit test chạy xanh offline chỉ trong vài giây."
