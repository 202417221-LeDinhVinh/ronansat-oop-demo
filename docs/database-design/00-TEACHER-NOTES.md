# Ghi chú của cô — điểm cần sửa tài liệu thiết kế CSDL

> Tài liệu này chép **đầy đủ, nguyên văn** lưu ý của cô như Long nhắn trong nhóm, để nhóm đối chiếu khi sửa. Phần trích dẫn phía dưới giữ nguyên tiếng Việt; các mục đánh số theo đúng thứ tự tin nhắn.
>
> Sau trích dẫn là bảng đối chiếu: lưu ý của cô → chỗ đã sửa trong bộ tài liệu `docs/database-design/`.

## Nguyên văn lưu ý của cô

### 1. Cách trình bày

Cách trình bày: làm rõ trước những thực thể của mình là gì, kiểu mô phỏng nghiệp vụ: Question là gì, người dùng tương tác thế nào, rồi mới đến Business Rules (BR là sau khi phân tích nghiệp vụ mới ra được).

### 2. BR3, BR4 về `position`

BR3, BR4: cô hỏi position có quyết định một test không, tức đổi pos đi thì có thành test mới không.

### 3. ER nên dùng model tương tác giữa các thực thể

Cô đề xuất làm ER dùng model như dưới để thấy rõ hơn quan hệ, vì ER là tương tác giữa các thực thể thôi, khi thiết kế mới cân nhắc implement thực thể thế nào. ER hiện tại thiên về implement hơn nên chưa rõ.

### 4. BR12 hơi thừa

BR12 hơi thừa.

### 5. Streak không cần tách thành thực thể riêng

Streaks có thể tính toán được từ test_attempts thì không cần tách thành thực thể riêng vì nó cũng không tồn tại độc lập.

### 6. Đọc code, thử kịch bản thay đổi nghiệp vụ

Mỗi người đọc code của nhóm mình rồi sửa theo đúng nghiệp vụ hơn (farm commit) — đọc hiểu, thử viết lại hoặc thay đổi nghiệp vụ thì viết lại thế nào; thử các kịch bản (của lớp khác, tham khảo được) để thử xoá đi viết lại xem được không, hoặc bổ sung thì như nào; thử các yêu cầu này với các câu truy vấn của mình.

## Đối chiếu: lưu ý của cô → phần đã sửa

| Mục lưu ý | Đã sửa ở đâu |
| --- | --- |
| 1. Trình bày nghiệp vụ trước, BR sau | `01-BUSINESS-AND-BR.md`: Phần A (thực thể nghiệp vụ, Question là gì, tương tác Student/Teacher/Admin, kịch bản/user story) đặt trước; Phần B mới là bảng BR01–BR17. |
| 2. BR3/BR4 và `position` | `01-BUSINESS-AND-BR.md` (BR03, BR04 viết lại) và `02-CONCEPTUAL-ER.md`: Test nhận dạng bởi chính nó (`test id`); Question bởi `question id`. `position` là thuộc tính của quan hệ *contains* giữa TestSection và Question — đổi `position` chỉ cập nhật thứ tự trong một module, không tạo test mới, không tạo question mới. |
| 3. ER thiên về tương tác giữa thực thể, không thiên về implement | `02-CONCEPTUAL-ER.md` + `er/conceptual-er.mmd`: ER khái niệm theo ký hiệu Chen (hình chữ nhật = thực thể, hình thoi = quan hệ, hình oval = thuộc tính). Chỉ mô tả tương tác giữa thực thể nghiệp vụ; không cột FK, không surrogate key cho bảng liên kết, không bảng tách 1-1 vì hiệu năng. Các hình ghi tên bảng để dễ đối chiếu với `schema.sql`, còn thực thể và quan hệ vẫn ở mức khái niệm. Bản Chen là bản chính; bản mermaid `erDiagram` (Crow's foot) chỉ để xem nhanh. |
| 4. BR12 hơi thừa | BR12 cũ (answer-choice ownership) bị **loại khỏi danh sách BR riêng**. Nội dung của nó được gộp thành hệ quả thi hành ở tầng vật lý của BR10 + BR11 (composite FK). Bảng BR trong `01-BUSINESS-AND-BR.md` có cột "BR cũ tương ứng" ghi rõ việc này; `03-ER-TO-RELATIONAL-FD.md` mô tả composite FK tương ứng. |
| 5. Streak là giá trị suy ra, không phải thực thể riêng | Không còn thực thể/bảng `user_streaks` / `Streak`. BR về streak giữ lại như định nghĩa nghiệp vụ (ngày có nộp bài = ngày hoạt động; liên tiếp +1; gap > 1 ngày reset về 1; giữ `longest`) nhưng là giá trị **derived** suy ra từ các ngày `submitted_at` phân biệt trong `test_attempts` bằng truy vấn gaps-and-islands. Xem BR16 trong `01-BUSINESS-AND-BR.md` và mục ánh xạ trong `03-ER-TO-RELATIONAL-FD.md`. |
| 6. Đọc code, thử kịch bản thay đổi nghiệp vụ | Cuối `01-BUSINESS-AND-BR.md` có mục "Kịch bản thử thay đổi nghiệp vụ": đổi `position` của một câu, thêm một ngày nộp bài (tính lại streak), thử chọn option của câu khác (bị composite FK chặn — thuộc BR10/BR11, không phải BR riêng), học sinh gắn nhãn câu đúng (bị chặn bởi BR15). |

## Phụ lục: ghi chú viết tay của cô trên ảnh (đọc bằng muse-ember-1.1)

Ảnh lưu ý viết tay bổ sung các điểm sau (phần app đã làm phải đối chiếu cả mục này, không chỉ tin nhắn):

- Slide 2: chỉ là summary (objective?).
- Slide 3→5: một số khái niệm chưa được giải thích/định nghĩa — gồm BR3/BR4 (`position`?), BR7 (affiliation? state? process?), BR9 (`attempt`?), BR11 (constraint on question type?), BR12?, business workflow (§4?), BR18, BR19 (global?), BR20 (individual report or summary?), "BR12: question?".
- ER phải phân biệt các nhóm user khác nhau (role?) và question theo type; phải có quan hệ test attempt & test (*response* trong §9?); user streak tính được từ test attempt.
- Sketches của cô: `USER` là thực thể tổng quát với chuyên biệt hoá (generalisation/specialisation) thành **T/S/A** (Teacher/Student/Admin); Teacher *creates* (1–n) `Class`; Student *joins* (m–n) `Class`. Vì một người có thể giữ nhiều role (BR02 cũ) nên chuyên biệt hoá này phải là **overlapping** — ở tầng vật lý thể hiện bằng quan hệ has-role (`user_roles`), không phải một cột role duy nhất.

## Nguồn đối chiếu nghiệp vụ

Nghiệp vụ được đối chiếu với repo sản phẩm gốc `ronansat-platform` ở chế độ chỉ đọc (chỉ đọc tài liệu/mô hình chính, không sao chép mã) và với `README.md` của repo này. Repo này không có `SPEC.md` riêng để đối chiếu.
