# Yêu cầu của cô cho buổi báo cáo Database Lab

Báo cáo vào **chiều thứ Hai 28/12/2026**, chưa biết giờ cụ thể.

File này tóm tắt những gì cô dặn trên Teams và trên lớp về buổi báo cáo và cách chấm. Góp ý của cô về bản thiết kế đầu tiên (`position`, streak, BR12, ER) nằm ở [00-TEACHER-NOTES.md](00-TEACHER-NOTES.md). Phân công từng người nằm ở [database/README.md](../../database/README.md#phân-công-nhóm-08).

## 1. Bài trình bày phải có bốn phần

1. Mô tả và phân tích bài toán
2. Thiết kế cơ sở dữ liệu
3. Thao tác dữ liệu và function
4. Demo và đánh giá

Nhóm phải chuẩn bị:

- Một **bản in đen trắng** của báo cáo hoặc slide, để cô ghi nhận xét.
- Đủ thiết bị để trình bày và demo trực tiếp.
- Demo mở sẵn, chạy được ngay.

Cô không chấm riêng báo cáo viết. Dùng slide, Word hay công cụ khác đều được, miễn là thấy rõ các bước thiết kế và quá trình đo.

## 2. Cách chấm

| Tiêu chí | Điểm |
| --- | --- |
| Presentation | 35% |
| Teamwork | 15% |
| Database design | 15% |
| Manipulation: query và function, có dùng tính năng của DBMS | 10% + 10% |
| Evaluation: đúng đắn và hiệu năng | 5% + 5% |
| Description | 5% |
| Nối với ứng dụng, có giao diện | Thưởng, tối đa 0.5 điểm mỗi mục |

- **Đúng đắn:** chức năng đem ra demo phải chạy đúng. Lỗi hoặc không chạy thì không có điểm phần đó.
- **Hiệu năng:** không cần nhanh nhất. Cô cần thấy nhóm có thử, có so sánh (ví dụ có index và không có index), rồi rút ra lợi, hại và quyết định thiết kế.
- **Thiết kế:** phải thấy các bước đi tới lược đồ cuối cùng, không chỉ nộp một lược đồ quan hệ.
- **Teamwork:** nhóm nói rõ cách chia việc. Cô hỏi trực tiếp từng người để biết mức đóng góp thật, và điểm có thể khác nhau giữa các thành viên.

## 3. Dữ liệu kiểm thử

- **Hai bộ:** bộ nhỏ dễ nhìn để kiểm tra đúng sai khi demo, bộ lớn giống thực tế để đo hiệu năng.
- Được dùng script hoặc AI để sinh dữ liệu.
- Dữ liệu phải hợp lý: đúng miền giá trị, đúng phân bố. Ví dụ không có sinh viên 1–2 tuổi.
- Phải nói được mỗi bộ dùng để thử đặc trưng nào.

## 4. Vấn đáp

- Không chỉ cho xem code hoặc giao diện chạy. Phải giải thích được **tại sao** thiết kế và viết như vậy.
- Cô sẽ đổi yêu cầu hoặc dữ liệu rồi hỏi: còn chạy không, vì sao, sửa chỗ nào.
- Sản phẩm bị lỗi mà giải thích được nguyên nhân gốc vẫn được đánh giá cao hơn chạy được mà không hiểu.
- Nhóm không nắm được sản phẩm của mình thì cô không chấm.
- Được dùng AI, nhưng không chép nguyên. Người dùng phải cung cấp đúng bối cảnh bài toán và tự đánh giá được lời giải có phù hợp không.

## 5. Phần thực hành cô nhấn mạnh

- **Tuning:** chọn cách viết query và index phù hợp.
- **Transaction và isolation level:** dữ liệu nhất quán khi nhiều phiên cùng chạy, cơ chế khóa.
- Làm đủ bài thực hành và lưu lại, tránh mất bài khi cô kiểm tra.

## 6. Repo đã đáp ứng tới đâu (27/12/2026)

| Yêu cầu | Đã có | Còn thiếu |
| --- | --- | --- |
| Mô tả bài toán | [01-BUSINESS-AND-BR.md](01-BUSINESS-AND-BR.md) | |
| Các bước thiết kế | [02-CONCEPTUAL-ER.md](02-CONCEPTUAL-ER.md), [03-ER-TO-RELATIONAL-FD.md](03-ER-TO-RELATIONAL-FD.md) | |
| Query | 42 query trong [database/queries](../../database/queries/) | |
| Function, trigger | 8 trigger, function báo cáo lớp, procedure nộp bài, view xếp hạng | |
| Hai bộ dữ liệu | [generate-large-dataset.ts](../../scripts/generate-large-dataset.ts) sinh cả bộ nhỏ và bộ lớn | |
| So sánh index | [Ngân hàng câu hỏi](../../database/benchmarks/r1-question-filter-index.sql), [lớp học và báo cáo lớp](../../database/benchmarks/r3-classroom-index.sql). Kết quả: [BENCHMARKS.md](BENCHMARKS.md), [BENCHMARKS-LONG.md](BENCHMARKS-LONG.md) | Streak và bảng xếp hạng chưa đo |
| Kiểm tra đúng sai | [verification-checks.sql](../../database/demo/verification-checks.sql), [long-verification-checks.sql](../../database/demo/long-verification-checks.sql), [vi_test_demo.sql](../../database/demo/vi_test_demo.sql) | Streak mới kiểm tra một phần |
| Transaction, isolation level | R2.Q4 chấm điểm trong một transaction, [thí nghiệm hai phiên](../../database/demo/long-isolation-levels.md) | |
| Ứng dụng có giao diện | App Next.js chạy trên Supabase (PostgreSQL) | App chưa có trang cho giáo viên |
| Bản in đen trắng | | Chưa in |
