# Chốt các câu hỏi của nhóm (phần Vĩnh trả lời)

Trả lời cho các câu hỏi chốt trong `GUI-VINH.md` (mục "Bạn trả lời giúp mình") và
`GUI-NHOM.md` (mục "Cần cả nhóm chốt"), để người làm slide căn theo một bộ số liệu thống nhất.

## Hạn và tiến độ phần Vĩnh

Các mục 1–6 của Vĩnh (sửa generator, sửa danh sách BR, trigger loại câu hỏi,
query lọc + đo index, query tạo dữ liệu ngân hàng đề, query đăng/lưu trữ đề)
đã xong cùng đợt với bản sửa theo `GUI-VINH.md` — trước mốc 22:00 thứ Bảy 26/12.

## Thi một module (sectional): giữ cột vận hành, sửa cách chấm

Giữ nguyên phương án hiện tại: `test_attempts` có cột vận hành `mode` +
`sectional_section_name`/`sectional_module_number` để khôi phục đúng ý nghĩa
attempt đã lưu (đây là cột của app demo, không thuộc ER khái niệm OTAS — đã ghi
chú rõ trong `schema.sql`). Cách chấm R2.Q4 phải đọc `mode` để chỉ tính section
đã thi, thay vì suy ra từ cột điểm (cách suy ra gây lỗi 580 thay vì 550 đã nêu
trong `GUI-NHOM.md` mục của Vĩ). Không tạo đề riêng chỉ một module.

## Đánh số nhóm nghiệp vụ: theo repo

Thống nhất toàn nhóm dùng cách đánh số của repo, ghi ngay trong
`database/README.md`:

- **R1** = ngân hàng đề thi & câu hỏi
- **R2** = làm bài & chấm điểm
- **R3** = người dùng & lớp học
- **R4** = cá nhân hoá & phân tích (nhãn lỗi, streak, xếp hạng, báo cáo lớp)

Bản spec chung của nhóm đánh số khác (spec R1 là người dùng/lớp, R2 là ngân
hàng câu hỏi); khi đối chiếu spec phải nêu ánh xạ này để khỏi lệch số liệu
giữa các slide.

## Phạm vi Public/Private: thêm cột `visibility`

Đã thêm cột `tests.visibility` (`public`/`private`, mặc định `public`) vào
`schema.sql` + migration `supabase/migrations/20261222000001_...sql`, thay vì
bỏ khỏi BR. BR05 (vòng đời đề) nay bao gồm cả trạng thái và phạm vi.

## Việc chung Vĩnh nhận

- Script dựng database demo đúng thứ tự (tạo bảng → nạp dữ liệu nhỏ →
  function/trigger/index của Vĩnh → kiểm tra): `scripts/build-demo-database.ts`.
- File SQL kiểm tra kết quả: `database/demo/verification-checks.sql`
  (8 khối ASSERT: thứ tự thời gian, người giao bài, streak cuối tháng 12,
  trigger loại câu, publish guard, tồn tại index, R1.Q7 có dòng trả về).

Việc còn lại của hai mục chung (slide, báo cáo Word, ERD kế thừa) thuộc phần
trình bày của nhóm như đã phân công trong `GUI-NHOM.md`.
