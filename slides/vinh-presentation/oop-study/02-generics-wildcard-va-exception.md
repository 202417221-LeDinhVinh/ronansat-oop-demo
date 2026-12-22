# File 02: Generics, Wildcard & Cây Ngoại Lệ (Slide 6 & Slide 5)

File này cover trọn bộ **2 ô dưới của Slide 6** và phần xử lý lỗi an toàn ở **Slide 5**:
- **Phần 1:** Generics (`Page<T>`, `Page<T>.map<U>()`)
- **Phần 2:** Giới hạn kiểu — Bounded Type (`IRepository`) & Wildcard (`Entity<unknown>`)
- **Phần 3:** Cây ngoại lệ — Typed Exceptions (`DomainError`) & Nối chuỗi lỗi (`PersistenceError.wrap()`, `HttpErrorMapper`)

---

## Phần 1: Generics (Lập Trình Tổng Quát)

### Gỡ rối từ kỹ thuật trước khi đọc
* **Type-safe (An toàn kiểu dữ liệu):** Nghĩa là ngay từ lúc bạn đang gõ code (chưa cần chạy app), TypeScript đã soi hộ xem bạn có truyền nhầm kiểu không (ví dụ hàm cần số mà bạn truyền chữ thì nó báo đỏ ngay lập tức).
* **Type Parameter (`<T>`, `<U>`):** Coi nó như một "ô trống để điền kiểu dữ liệu sau". Thay vì viết cứng kiểu `User` hay `Test`, bạn để chữ `<T>` làm đại diện; đến lúc dùng thật mới điền kiểu cụ thể vào (như `Page<Test>`, `Page<User>`).
* **Static Factory Method (`Page.of(...)`):** Một hàm thuộc về chính class (gọi trực tiếp `Page.of(...)` chứ không cần `new Page(...)`), dùng để tạo ra object tiện hơn và có sẵn bước xử lý/làm sạch dữ liệu đầu vào.

### Giải thích dễ hiểu
Hãy tưởng tượng bạn cần làm tính năng **phân trang** (mỗi trang 10 dòng, biết tổng bao nhiêu trang, đang ở trang mấy). Hệ thống có trang danh sách Đề thi (`Test`), danh sách Câu hỏi (`Question`), danh sách Lỗi sai (`ErrorLog`), danh sách User...
- Nếu không dùng **Generics**, bạn có 2 cách dở:
  1. Copy-paste ra 5 class `TestPage`, `QuestionPage`, `UserPage`... → code phình to, sửa 1 chỗ phải sửa 5 chỗ.
  2. Dùng kiểu `any[]` → mất sạch an toàn kiểu, gõ sai tên thuộc tính cũng không ai báo lỗi.
- Với **Generics**, mình chỉ cần viết **duy nhất 1 class `Page<T>`** (`lib/domain/shared/Page.ts`):
  - Chứa `items: readonly T[]`, `total`, `page`, `pageSize`, và tự tính `totalPages`.
  - Khi đựng đề thi thì nó là `Page<Test>`; đựng người dùng thì nó là `Page<User>` — TypeScript biết chính xác phần tử bên trong là gì.
  - Đặc biệt, nó còn có **generic method `map<U>(...)`**: giúp biến đổi một trang kiểu `T` (ví dụ `Page<Test>` của tầng Domain) sang một trang kiểu `U` (ví dụ `Page<TestSummaryDTO>` gọn nhẹ để gửi ra giao diện) mà **giữ nguyên toàn bộ thông tin phân trang** (`total`, `page`, `pageSize`).

---

## Phần 2: Giới Hạn Kiểu (Bounded Type Parameter) & Wildcard

Từ phần này trở đi, mình sẽ đi chậm từng bước một, không bỏ qua chi tiết nào.

### 2A. Bounded Type Parameter — "Ô trống Generic nhưng CÓ ĐẶT ĐIỀU KIỆN"

#### 1. Hiểu qua ví dụ đời thường trước đã
Ở Phần 1, bạn đã hiểu `Page<T>` giống như **một cái thùng giấy đa năng**: bạn muốn bỏ táo (`Page<Tao>`), bỏ sách (`Page<Sach>`), hay bỏ con số (`Page<number>`) vào cũng được hết. Chữ `<T>` đứng một mình nghĩa là *"bỏ cái gì vào cũng nhận!"*.

Nhưng bây giờ hãy tưởng tượng **một bãi gửi xe máy / ô tô có máy quét biển số tự động**:
- Bãi xe này cũng "đa năng" (nhận được xe Honda, xe Yamaha, xe VinFast, xe tải... — không chỉ nhận 1 hãng xe duy nhất).
- **NHƯNG** có một điều kiện bắt buộc: *Thứ bạn dắt vào bãi **PHẢI LÀ XE CÓ BIỂN SỐ**!*
- Bạn không thể dắt... một con mèo, một cái nồi cơm điện, hay một chuỗi chữ `"hello"` vào bãi gửi xe rồi bảo máy quét biển số lưu lại được — vì chúng làm gì có biển số mà quét!

Trong lập trình, cái quy tắc **"linh hoạt nhận nhiều kiểu, NHƯNG phải thuộc dòng họ X thì mới cho vào"** đó gọi là **Bounded Type Parameter** (*Tham số kiểu có giới hạn / có hàng rào chặn*).

#### 2. Chuyện gì xảy ra trong code của bạn NẾU KHÔNG CÓ giới hạn này?
Trước tiên, hiểu nhanh **Repository** là gì *(File 03 sẽ giải thích sâu hơn)*:
> **Repository** dịch nôm na là **"Kho lưu trữ"** — nơi lo việc **tìm** (`findById`), **lưu** (`save`), và **xóa** (`delete`) dữ liệu trong cơ sở dữ liệu (như lưu `User`, lưu `Test`, lưu `Question`).

Giả sử bạn viết hợp đồng chung cho mọi cái kho trong hệ thống là `IRepository`, và bạn viết kiểu Generic bình thường **không đặt điều kiện**:

*(Đọc nhanh 4 ký hiệu TypeScript trong đoạn code dưới đây trước khi nhìn code để không bị ngợp:*
- *`export`: Cho phép các file khác kéo (`import`) bản hợp đồng này sang dùng.*
- *Dấu hai chấm `:` (ví dụ `id: TId`): Đọc là **"có kiểu là..."**. Còn dấu `:` đứng ngay sau dấu ngoặc tròn `): ...` cho biết **kiểu kết quả mà hàm sẽ trả về**.*
- *Dấu gạch đứng `|` (ví dụ `T | null`): Đọc là **"HOẶC"**. `T | null` nghĩa là tìm thấy thì trả về đối tượng `T`, còn tìm không thấy ai có ID đó thì trả về `null` (trống rỗng).*
- *`Promise<...>`: Việc đọc/ghi database mất một chút thời gian (không có liền trong tích tắc), nên `Promise<T>` nghĩa là **"lời hứa: lát nữa đọc xong sẽ trả về một `T`"**, khi gọi hàm này ta sẽ dùng kèm `await` để đợi nó xong.*
- *`boolean`: Chỉ có 2 giá trị là `true` (xóa thành công) hoặc `false` (không tìm thấy để xóa).)*

```ts
// ❌ Viết kiểu KHÔNG có giới hạn:
export interface IRepository<T, TId> {
    findById(id: TId): Promise<T | null>;   // Tìm theo id -> trả về T hoặc null
    save(item: T): Promise<T>;              // Lưu item -> trả về lại chính item đã lưu
    delete(id: TId): Promise<boolean>;      // Xóa theo id -> trả về true hoặc false
}
```
Vấn đề lập tức nảy sinh ở 2 chỗ:
1. **Ai đó có thể nhét đồ linh tinh vào kho:** Họ viết `IRepository<string, string>` (lưu 1 dòng chữ trơ trọi) hoặc `IRepository<Email, string>` (mà ở File 01 ta biết `Email` là `ValueObject`, nó **không hề có ID**!). Trình biên dịch không báo lỗi gì cả vì `<T>` nhận tuốt!
2. **Bên trong hàm `save(item)` không gọi được `item.id`:** Khi bạn viết code lưu `item` vào database, bạn cần kiểm tra *"cái đồ này đã có `item.id` chưa? Nếu có rồi thì cập nhật, chưa có thì tạo mới"*. Nhưng vì `T` có thể là bất cứ thứ gì (kể cả số `123` hay `Email`), TypeScript sẽ báo lỗi đỏ ngay: *"Tôi không chắc `T` có thuộc tính `.id` đâu nhé!"*.

#### 3. Giải pháp trong bài của bạn — Mổ xẻ từng chữ một!
Mở file `lib/application/ports/repositories/IRepository.ts`, dòng code thật của bạn trông như thế này:

```ts
export interface IRepository<TEntity extends Entity<TId>, TId = string> {
    findById(id: TId): Promise<TEntity | null>;
    save(entity: TEntity): Promise<TEntity>;
    delete(id: TId): Promise<boolean>;
}
```

Đừng hoảng khi nhìn dòng chữ dài ngoằng đó! Mình tách nó ra làm **4 mảnh nhỏ** đọc từ trái sang phải, dễ ợt:

| Mảnh code | Nghĩa tiếng Việt bình dân |
| :--- | :--- |
| `export interface IRepository` | Tạo một bản hợp đồng tên `IRepository` cho các Kho lưu trữ cùng tuân theo. |
| `< ... , ... >` | Hợp đồng này có **2 ô trống** để điền kiểu sau: ô thứ nhất là `TEntity` (loại đồ đem đi lưu), ô thứ hai là `TId` (kiểu của mã ID). |
| **`TEntity extends Entity<TId>`** | **ĐÂY CHÍNH LÀ BOUNDED TYPE!** Từ khóa `extends` ở đây đọc là **"bắt buộc phải kế thừa từ"**. Nghĩa là: ô `TEntity` bạn muốn điền `User`, `Test`, `Question` gì cũng được, **miễn là nó là con cháu của `Entity<TId>`** (nhờ vậy chắc chắn 100% nó có `.id` và hàm `equals()`). Ai cố tình điền `Email` hay `string` vào là TypeScript gạch đỏ cấm ngay từ cửa! |
| **`TId = string`** | **Kiểu mặc định (Default type).** Nếu lúc dùng bạn chỉ điền 1 ô (ví dụ `InMemoryRepository<User>`), TypeScript tự hiểu luôn `TId` là `string` cho đỡ phải gõ lại nhiều lần. |

**Tóm lại trong 1 câu để nói với thầy:**
> "Bounded Type `TEntity extends Entity<TId>` giống như bảng nội quy ở cửa kho: chỉ những đối tượng thật sự kế thừa `Entity` (có định danh `id`) mới được lưu vào `IRepository`, giúp hàm `save()` luôn yên tâm gọi `entity.id` một cách an toàn kiểu."

---

### 2B. Wildcard (`Entity<unknown>`) — "Tôi chỉ cần nhìn vỏ ngoài, không quan tâm ruột kiểu phụ là gì"

#### 1. Hiểu qua ví dụ đời thường trước đã
Hãy tưởng tượng bạn làm **bác bảo vệ đứng cổng kiểm đếm người vào tòa nhà**, nhiệm vụ duy nhất của bạn là **ghi lại mã số thẻ đeo** của tất cả mọi người bước qua cổng vào một cuốn sổ.

Người bước qua cổng có đủ kiểu thẻ khác nhau:
- Học sinh đeo thẻ có mã ID là **chữ** (ví dụ `"SV_001"` — tức `Entity<string>`).
- Khách VIP đeo thẻ có mã ID là **số** (ví dụ `1024` — tức `Entity<number>`).

Bây giờ, bạn thử hình dung 2 cách ghi quy định cho bác bảo vệ:
- **Cách 1 (Quá chặt):** Bạn bảo bác bảo vệ *"Bác chỉ được nhận danh sách người đeo thẻ mã CHỮ (`Entity<string>[]`) thôi"*. Thế là hôm nào có một nhóm trộn lẫn cả học sinh (`Entity<string>`) lẫn khách VIP (`Entity<number>`), bác bảo vệ chịu thua không nhận được!
- **Cách 2 (Vừa đủ — đây chính là tư duy Wildcard):** Bác bảo vệ nói: *"Tôi có cần quan tâm thẻ của anh ghi chữ hay ghi số đâu! Miễn anh là **người có đeo thẻ (`Entity`)**, tôi đọc cái mã trên thẻ rồi ghi thành chữ vào sổ là xong!"*

#### 2. Nhìn vào đoạn code thật trong bài của bạn (`lib/domain/shared/Entity.ts`)
Trong file `Entity.ts`, bạn có một hàm nhỏ tên là `collectEntityIds` (nhiệm vụ: nhận vào một danh sách nhiều đối tượng Entity bất kỳ, rồi rút hết `.id` của chúng ra thành một mảng chữ `string[]`):

```ts
export function collectEntityIds(entities: readonly Entity<unknown>[]): string[] {
    return entities.map((entity) => String(entity.id));
}
```

Mổ xẻ **từng ký hiệu một** trong 3 dòng code trên:
- `export function collectEntityIds(...)`: Khai báo một hàm bình thường tên là `collectEntityIds` và cho phép file khác `import` dùng.
- `entities`: Tên biến đầu vào (nhận một danh sách các đối tượng).
- `readonly`: Cam kết hàm này chỉ **đọc** danh sách chứ không tự ý thêm/xóa phần tử bên trong.
- Dấu `[]` đứng sau tên kiểu (như `Entity<unknown>[]` và `string[]`): Đọc là **"một danh sách (mảng) gồm nhiều phần tử kiểu đó"**.
- **`Entity<unknown>`**:
  - `unknown` trong TypeScript nghĩa là **"kiểu gì cũng được, tôi không cần biết trước"**.
  - `Entity<unknown>` đọc ra tiếng Việt là: *"Một đối tượng thuộc dòng họ `Entity`, còn cái mã ID bên trong nó là `string`, `number` hay kiểu gì thì tôi **không cần quan tâm**!"*.
- `): string[]`: Phần sau dấu hai chấm cho biết kết quả hàm trả về là **một danh sách các chuỗi chữ**.
- `entities.map((entity) => String(entity.id))`:
  - `.map(...)` là hàm có sẵn của mảng, dùng để **đi qua từng phần tử rồi biến đổi nó sang dạng mới**.
  - Cú pháp mũi tên `(entity) => String(entity.id)` (gọi là *arrow function* — hàm viết tắt) đọc nôm na là: *"Lấy từng `entity` ra **→ biến nó thành** chuỗi `String(entity.id)`"*. Sau đó `.map` tự gom toàn bộ kết quả thành một danh sách mới rồi `return` (trả về).

> **Tại sao trên Slide 6 lại ghi chữ "Wildcards"?**
> Trong môn OOP dạy bằng ngôn ngữ **Java**, khái niệm *"tôi không quan tâm kiểu phụ bên trong ngoặc nhọn là gì"* được viết bằng **dấu chấm hỏi `?`** (gọi là **Wildcard** — giống lá bài Joker thay thế được mọi lá khác), ví dụ trong Java người ta viết `List<? extends Entity<?>>`.
> Vì bài của mình viết bằng **TypeScript** (không dùng dấu `?` kiểu Java), nên mình dùng `readonly Entity<unknown>[]` để thể hiện **y hệt ý tưởng Wildcard đó**! Trong file test `oop-foundations.test.ts`, bạn cũng có 1 bài test truyền lẫn lộn nhiều loại câu hỏi (`MultipleChoiceQuestion` và `StudentProducedResponseQuestion`) vào `collectEntityIds(...)` để chứng minh hàm này chạy ngon lành.

**Tóm lại trong 1 câu để nói với thầy:**
> "Khi hàm `collectEntityIds` chỉ cần đọc thuộc tính `.id` chung của mọi `Entity` mà không quan tâm kiểu ID bên trong là gì, em dùng `Entity<unknown>[]` — tương đương khái niệm Wildcard (`?`) trong Java — để hàm nhận được danh sách trộn lẫn mọi loại Entity."

---

## Phần 3: Cây Ngoại Lệ (Typed Exceptions) & Nối Chuỗi Lỗi (Cause Chaining)

Nếu bạn chưa từng học sâu về Exception Handling (xử lý ngoại lệ), hãy đọc thật chậm phần này — hiểu xong phần này bạn sẽ thấy toàn bộ luồng lỗi ở **Slide 5 và Slide 6** sáng trưng luôn!

### 3A. Trước hết: `throw` và `try / catch` hoạt động như thế nào?

Hãy tưởng tượng một **dây chuyền nhân viên 4 cấp** trong nhà hàng khi khách gọi món:
```
Khách hàng (Trình duyệt) ◄── Lễ tân (BaseController) ◄── Quản lý (AuthService) ◄── Thủ kho (MongoRepository)
```
Bình thường mọi thứ suôn sẻ: Thủ kho lấy đồ → đưa Quản lý → đưa Lễ tân → mang ra cho Khách.

Nhưng lỡ **giữa chừng có sự cố** (ví dụ: email khách nhập sai định dạng, hoặc tủ lạnh trong kho bị mất điện):
- **`throw new ...Error(...)` (Ném lỗi ra):** Thay vì trả về kết quả bình thường, hàm đang chạy sẽ **dừng ngay lập tức** và "ném một tờ phiếu báo sự cố" ngược lên cấp trên.
- **Lỗi "bay ngược lên trên" (Propagation):** Nếu Quản lý (`AuthService`) không xử lý tờ phiếu đó, tờ phiếu tự động bay tiếp lên Lễ tân (`BaseController`).
- **`try { ... } catch (error) { ... }` (Thử chạy & Hứng lỗi):** Lễ tân (`BaseController`) bọc toàn bộ công việc vào trong khối `try { ... }`. Hễ có bất kỳ tờ phiếu báo sự cố nào từ dưới bay lên, nó sẽ **rơi thẳng vào cái lưới `catch (error)`** để Lễ tân xử lý gọn gàng, không làm sập cả server!

### 3B. Tại sao cần "Typed Exceptions" (Phân loại lỗi thành từng class con)?

#### Chuyện gì xảy ra NẾU KHÔNG phân loại lỗi?
Giả sử ở đâu có lỗi bạn cũng chỉ viết một kiểu chung chung là `throw new Error("Có lỗi rồi!")`:
- Email sai định dạng → `throw new Error("Invalid email")`
- Chưa đăng nhập → `throw new Error("Not logged in")`
- Học sinh đòi vào trang Admin → `throw new Error("No permission")`
- Đăng ký trùng email cũ → `throw new Error("Email exists")`
- Database bị sập → `throw new Error("MongoNetworkError: connection refused")`

Khi tất cả đống lỗi đó bay lên tới Lễ tân (`BaseController`), Lễ tân phải trả lời cho trình duyệt bằng một **Mã trạng thái HTTP (HTTP Status Code)** — đây là con số quy ước quốc tế giữa Server và Trình duyệt:
- **`400` (Bad Request):** Người dùng nhập dữ liệu sai định dạng (lỗi do khách).
- **`401` (Unauthorized):** Chưa đăng nhập hoặc sai mật khẩu.
- **`403` (Forbidden):** Đã đăng nhập rồi, nhưng không có quyền vào (ví dụ Học sinh bấm vào trang Admin).
- **`404` (Not Found):** Tìm không thấy dữ liệu (ví dụ mở link đề thi đã bị xóa).
- **`409` (Conflict):** Xung đột / trùng lặp dữ liệu (ví dụ đăng ký email đã có người dùng).
- **`422` (Unprocessable Entity):** Vi phạm luật nghiệp vụ (ví dụ nộp lại một bài thi đã nộp xong rồi).
- **`500` (Internal Server Error):** Lỗi kỹ thuật bên trong server/database (lỗi do hệ thống, không phải do khách).

Nếu mọi lỗi đều cùng là `Error` chung chung, Lễ tân không có cách nào phân biệt được cái nào là `400`, cái nào là `401`, cái nào là `500` — trừ khi phải đi soi từng câu chữ `if (error.message.includes("email"))` rất dễ sai và cực kỳ lộn xộn!

#### Giải pháp: Xây một "Cây gia phả các loại lỗi" (`lib/domain/shared/DomainError.ts`)
Thay vì dùng 1 tờ giấy trắng chung chung, bạn tạo **từng loại phiếu báo sự cố mang màu sắc/tên gọi riêng**, tất cả đều kế thừa từ lớp cha trừu tượng **`DomainError`** (lớp này lại kế thừa lớp `Error` có sẵn của JavaScript):

```
Error (có sẵn của JS/TS)
 └── abstract class DomainError        ← Lớp cha chung cho mọi lỗi trong hệ thống mình
      ├── ValidationError              ← Dữ liệu nhập sai          ──► HttpErrorMapper đổi thành 400
      ├── UnauthorizedError            ← Chưa đăng nhập / sai pass ──► HttpErrorMapper đổi thành 401
      ├── ForbiddenError               ← Không đủ quyền Admin      ──► HttpErrorMapper đổi thành 403
      ├── NotFoundError                ← Không tìm thấy            ──► HttpErrorMapper đổi thành 404
      ├── ConflictError                ← Trùng dữ liệu (trùng mail)──► HttpErrorMapper đổi thành 409
      ├── InvariantViolationError      ← Vi phạm luật nghiệp vụ    ──► HttpErrorMapper đổi thành 422
      └── PersistenceError             ← Lỗi đọc/ghi Database      ──► HttpErrorMapper đổi thành 500
```

**Lợi ích siêu rõ ràng:**
- Trong `AuthService` (tầng nghiệp vụ), bạn chỉ việc ném đúng loại lỗi có ý nghĩa: thấy trùng email thì `throw new ConflictError("User with this email already exists")`. Tầng nghiệp vụ **không cần biết HTTP 409 hay 400 là cái gì cả**.
- Ở tầng ngoài cùng, **`HttpErrorMapper.map(error)`** (`lib/http/errors/HttpErrorMapper.ts`) dùng toán tử **`instanceof`** *(dịch là "có phải là đối tượng sinh ra từ class X không?")* để kiểm tra:
  - `if (error instanceof ConflictError)` → trả về HTTP `409`!
  - `if (error instanceof ValidationError)` → trả về HTTP `400`!
  - Cực kỳ sạch sẽ, không bao giờ phải đoán mò theo chữ!

---

### 3C. Cause Chaining (Nối Chuỗi Nguyên Nhân Lỗi) & Lỗi "Kín" (Opaque 500)

Đây là phần cực hay trên Slide 6 (`PersistenceError.wrap()`) và Slide 5 (`opaque 500`). Hãy hiểu nó qua ví dụ **Khách sạn bị hỏng máy bơm nước**:

> **Ví dụ đời thường:**
> Khách ở phòng 302 gọi xuống lễ tân hỏi sao không có nước.
> - **Thợ kỹ thuật dưới hầm** phát hiện ra: *"Cầu dao số 4 ở tủ điện tầng hầm B2 bị cháy dây đồng mã hiệu XYZ-99, mật khẩu phòng kỹ thuật là..."*
> - **Lễ tân báo lại với khách thế nào?**
>   - ❌ **Cách tệ (Lộ thông tin nội bộ):** Đọc nguyên văn câu của ông thợ điện cho khách nghe. Khách vừa chẳng hiểu gì, mà nếu khách là kẻ gian thì còn biết luôn cấu trúc tủ điện tầng hầm để phá!
>   - ❌ **Cách cũng tệ (Vứt mất nguyên nhân gốc):** Lễ tân chỉ ghi vào sổ *"Hệ thống có lỗi"* rồi xé luôn tờ báo cáo của ông thợ điện. Lát nữa kỹ sư trưởng đến sửa thì mù tịt, không biết cháy cầu dao nào!
>   - ✅ **Cách chuẩn (Cause Chaining + Opaque Error):** Lễ tân tạo một tờ phiếu mới ghi bên ngoài: **"Lỗi hệ thống nội bộ — không thể lưu dữ liệu"** để báo lịch sự cho khách (khách chỉ thấy thông báo kín đáo, an toàn — gọi là **Opaque Error**). Đồng thời, lễ tân **ghim kẹp tờ báo cáo chi tiết của ông thợ điện vào mặt sau tờ phiếu** (gọi là thuộc tính **`cause`** — nguyên nhân gốc) để kỹ sư nội bộ xem log là sửa được ngay!

#### Nhìn chính xác luồng này chạy trong code của bạn:
Giả sử MongoDB bất ngờ bị mất kết nối đúng lúc lưu `User` vào database:

1. **Bước 1 — Thư viện Mongoose (bộ trung gian giúp code của mình nói chuyện với MongoDB — gọi là driver database) ném ra lỗi kỹ thuật thô:**
   Ví dụ: `MongoServerSelectionError: connect ECONNREFUSED 127.0.0.1:27017...`
2. **Bước 2 — `MongoRepository.save()` bắt lấy lỗi thô đó và "bọc" nó lại (`lib/infrastructure/persistence/MongoRepository.ts`):**
   ```ts
   try {
       // ... code lưu dữ liệu vào MongoDB ...
   } catch (error) {
       // Nếu dòng trên bị lỗi, nhảy xuống đây: bọc lỗi gốc vào PersistenceError rồi ném tiếp lên trên
       throw PersistenceError.wrap("save", error);
   }
   ```
   Bên trong hàm tĩnh `PersistenceError.wrap("save", error)` làm đúng việc "tạo phiếu mới + ghim lỗi gốc vào sau":
   ```ts
   // Dấu huyền `...` kết hợp ${operation} giúp chèn chữ "save" thẳng vào giữa câu thông báo
   return new PersistenceError(`Persistence operation failed during ${operation}`, cause);
   ```
   Nhờ đó, chuỗi lỗi được nối liền với nhau (**Cause Chaining**):
   `PersistenceError` *(lớp vỏ ngoài)* ──► `.cause` ──► `MongoServerSelectionError` *(lỗi gốc từ MongoDB)*.
3. **Bước 3 — `BaseController` hứng lỗi và chuyển cho `HttpErrorMapper.map(error)`:**
   ```ts
   // Kiểm tra: lỗi nhận được có phải là PersistenceError không?
   if (error instanceof PersistenceError) {
       // NextResponse.json(...) là hàm của Next.js: đóng gói dữ liệu JSON kèm mã HTTP 500 trả về trình duyệt
       return NextResponse.json(
           { error: "Internal persistence error", code: "PERSISTENCE_ERROR" },
           { status: 500 }
       );
   }
   ```
   Trình duyệt của người dùng **CHỈ nhận được đúng dòng `"Internal persistence error"` và mã `500`** (Opaque 500). Tuyệt đối không có một chữ nào về MongoDB, IP, hay tên bảng bị rò rỉ ra ngoài! Trong khi trên server, dev vẫn mở `error.cause` ra xem được chính xác MongoDB bị làm sao.

### Điểm ăn tiền khi thuyết trình
> "Em xây cây kế thừa `DomainError` để tách biệt hoàn toàn lỗi nghiệp vụ với mã HTTP. Riêng lỗi từ cơ sở dữ liệu thì dùng kỹ thuật **Cause Chaining** qua `PersistenceError.wrap()`: bọc lỗi thô của Mongoose lại, vẫn giữ nguyên lỗi gốc trong trường `cause` để lập trình viên debug trên server, còn `HttpErrorMapper` chỉ trả mã `500` chung chung cho người dùng để đảm bảo bảo mật."
