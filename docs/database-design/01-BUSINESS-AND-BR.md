# Nghiệp vụ và Business Rules (BR)

RonanSAT là nền tảng luyện thi SAT (mô phỏng Bluebook): học sinh làm bài theo module có bấm giờ, nộp bài để chấm điểm, xem lỗi sai; giáo viên giao bài cho lớp; quản trị viên quản lý ngân hàng câu hỏi và người dùng.

Tài liệu này trình bày **đúng thứ tự cô yêu cầu**:

- **Phần A — Phân tích nghiệp vụ trước:** thực thể nghiệp vụ là gì, mô phỏng nghiệp vụ thế nào, *Question* là gì, người dùng (Student / Teacher / Admin) tương tác ra sao, kèm kịch bản/user story.
- **Phần B — Business Rules sau:** BR chỉ được rút ra *sau khi* đã phân tích nghiệp vụ ở Phần A. Bảng BR01–BR17 ở Phần B có cột "BR cũ tương ứng" để truy vết với bản trước.

Quy ước đánh số nhóm truy vấn dùng **theo repo**: R1 = ngân hàng đề/câu hỏi, R2 = làm bài & chấm điểm, R3 = người dùng & lớp học, R4 = cá nhân hoá & phân tích. Bản spec chung của nhóm đánh số khác (spec R1 là người dùng/lớp, R2 là ngân hàng câu hỏi) — khi trình bày với cô, cả nhóm thống nhất nói theo quy ước này của repo và nêu rõ ánh xạ khi đối chiếu spec.

Nguồn đối chiếu: repo sản phẩm gốc `ronansat-platform` (nằm cùng máy với repo này, chỉ đọc tham chiếu tài liệu/mô hình nghiệp vụ chính, không sao chép mã) và `README.md` của repo này. Repo này không có `SPEC.md` riêng.

---

# Phần A — Phân tích nghiệp vụ

## A1. Các thực thể nghiệp vụ và ý nghĩa mô phỏng

Hệ thống mô phỏng một vòng học tập: **người dùng** đăng nhập theo **vai trò** → **giáo viên** tổ chức **lớp học** và giao **bài kiểm tra (Test)** → **học sinh** làm bài trong từng **module (TestSection)** → mỗi module chứa các **câu hỏi (Question)** theo thứ tự → học sinh trả lời tạo thành **bài làm (TestAttempt)** gồm các **câu trả lời (AttemptAnswer / response)** → bài nộp được chấm (MCQ chọn đáp án đúng; SPR so đáp án số tương đương) → kết quả dùng để gắn nhãn lỗi (**MistakeLabel**), xem phân tích (**analytics**) và tính chuỗi ngày học (**streak**, suy ra — xem BR16).

| Thực thể nghiệp vụ | Mô phỏng cái gì trong đời thực / trong hệ thống |
| --- | --- |
| **User** | Một tài khoản người dùng của hệ thống. Vai trò (Student/Teacher/Admin) không nằm trong User mà thể hiện qua quan hệ **has-role** tới Role — một user có thể mang nhiều role, và phân quyền đi theo role. |
| **Role** | Vai trò: `student`, `teacher`, `admin`. |
| **Classroom** | Lớp học do giáo viên tổ chức; học sinh tham gia lớp để nhận bài giao. Ghi danh do **teacher quản lý trực tiếp** ở tầng ứng dụng (lưu ở `group_memberships`) — lược đồ SQL **không có `join_code`**/mã tham gia. |
| **Test** | Một đề kiểm tra/bài luyện tập hoàn chỉnh (full-length gồm nhiều section/module, hoặc sectional gồm một module). Test được nhận dạng bởi chính nó. |
| **TestSection / Module** | Một phần của Test (ví dụ Reading & Writing module 1, Math module 2...). Mỗi module thuộc đúng một Test và chứa các câu hỏi theo thứ tự. |
| **Question** | Một câu hỏi trong ngân hàng câu hỏi. Chuyên biệt hoá thành **MCQ** (trắc nghiệm) hoặc **SPR** (student-produced response — học sinh tự nhập đáp án số). Định nghĩa chi tiết ở mục A3. |
| **Option** | Một phương án trả lời của câu MCQ (A/B/C/D...). Mỗi MCQ có nhiều Option; một số Option là đáp án đúng. |
| **AcceptedAnswer** | Đáp án được chấp nhận của một câu SPR: tập các cách viết tương đương về mặt số học (ví dụ `0.5`, `.5`, `1/2`). |
| **TestAttempt** | Một lần học sinh làm một Test (hoặc một module sectional): bắt đầu, trả lời, nộp bài. Một attempt thuộc đúng một User và đúng một Test. |
| **AttemptAnswer (response)** | Câu trả lời của học sinh cho đúng một Question trong đúng một TestAttempt. Ghi lại lựa chọn (MCQ) hoặc giá trị nhập (SPR), trạng thái bỏ trống và kết quả chấm suy ra khi nộp. |
| **MistakeLabel** | Nhãn lỗi học sinh tự gắn cho một câu đã trả lời sai/bỏ trống (ví dụ: sai kiến thức, đọc nhầm đề, hết giờ...). |
| **VocabDeck / VocabCard / CardReview** | Bộ từ vựng, thẻ từ, và lượt ôn thẻ (có kết quả ôn để lên lịch lặp lại ngắt quãng Leitner). **Đã loại khỏi phạm vi**: không có trong 17 bảng OTAS và cũng đã bị cắt khỏi UI demo — chỉ còn nằm trong `lib/domain/vocab` như ví dụ của syllabus OOP, nên không có BR nào cho luồng này trong danh sách dưới đây. |

Lưu ý về thứ tự câu hỏi: thứ tự của một câu hỏi **không thuộc về bản thân Test hay Question**. Một Question có thể được dùng trong nhiều module khác nhau, mỗi lần dùng có thể ở vị trí khác nhau. Vì vậy `position` là **thuộc tính của quan hệ contains giữa TestSection và Question** (mỗi cặp section–question có một position), không phải thuộc tính nhận dạng của Test hay Question. Đây là điểm cô hỏi ở BR3/BR4 — xem BR03, BR04 ở Phần B.

## A2. Actors và cách tương tác

| Actor | Tương tác chính với hệ thống |
| --- | --- |
| **Student** | Đăng nhập; được giáo viên ghi danh vào Classroom (teacher quản lý thành viên lớp — không tham gia bằng `join_code`, lược đồ SQL không có cột này); xem các Test được giao (hoặc thư viện practice); làm bài sectional/full-length trong phòng thi (đọc câu hỏi kèm đoạn văn/Desmos nếu cần, chọn đáp án MCQ hoặc nhập đáp án SPR, đánh dấu câu để xem lại, dùng bộ điều hướng câu hỏi); nộp bài để chấm; xem kết quả chi tiết (điểm quy đổi, đúng/sai/bỏ trống từng câu, lời giải); vào error log để gắn MistakeLabel, viết ghi chú, làm lại câu sai; xem thống kê/analytics. |
| **Teacher** | Đăng nhập; tạo Classroom; quản lý thành viên lớp; chọn Test có sẵn và giao cho lớp kèm deadline; theo dõi tiến độ nộp bài của học sinh trong lớp. |
| **Admin** | Đăng nhập; quản lý Test và ngân hàng Question (tạo/sửa MCQ & SPR, đáp án đúng, accepted answers); quản lý Role của người dùng. Mọi thao tác quản trị đều phải qua kiểm tra quyền ở tầng ứng dụng (Admin chỉ xem các chức năng admin — chi tiết thi hành quyền thuộc BR02). |

Phân quyền cốt lõi: cùng một User có thể vừa là Student vừa là Teacher (ví dụ giáo viên cũng luyện tập) — vì vai trò đi qua quan hệ *has-role*, không nhét vào cột của User (xem BR01, BR02).

## A3. Question là gì

**Question** là một câu hỏi thuộc ngân hàng câu hỏi, có nội dung (đề bài, đoạn văn kèm theo nếu có, hình vẽ/công thức), thuộc một domain/skill (kỹ năng) phục vụ analytics, và có độ khó. Question được nhận dạng bởi chính `question id` của nó; một Question là một đối tượng nghiệp vụ độc lập, dùng lại được trong nhiều Test/module khác nhau.

Question chuyên biệt hoá thành hai loại không giao nhau, bao phủ toàn bộ (disjoint & total specialisation):

### MCQ — Multiple-Choice Question (trắc nghiệm)

- Học sinh chọn **một** Option.
- Mỗi MCQ có nhiều Option (thường 4); mỗi Option có nhãn (A/B/C/D...) và nội dung.
- Đáp án đúng là tập Option được đánh dấu đúng (thường đúng một). Ở tầng khái niệm, quan hệ giữa Question và Option thể hiện qua *has-option* và một Option có thể là *correct option* của câu đó; ở tầng vật lý, đáp án đúng tách thành bảng `question_correct_options` (xem Phần B, BR07 và tài liệu ánh xạ ER→Relational).
- Chấm: lựa chọn của học sinh **bằng** một correct option → đúng; khác hoặc bỏ trống → sai.

### SPR — Student-Produced Response (tự nhập đáp án)

- Học sinh tự nhập một giá trị (số học: số thập phân, phân số...).
- Câu SPR không có Option; thay vào đó có một tập **AcceptedAnswer** — các cách viết tương đương về mặt số học của cùng một đáp án: `0.5` = `.5` = `1/2` = `3/6`... Hệ thống so giá trị nhập với tập accepted answers theo **giá trị số**, không so chuỗi ký tự (biểu thức SQL chuẩn hoá phân số/thập phân ở R2.Q4/BR08; dạng phần trăm không nằm trong biểu thức hiện hành).
- Một SPR có nhiều AcceptedAnswer; một AcceptedAnswer thuộc đúng một SPR.

Cả hai loại đều có chung: nội dung câu hỏi, domain/skill, độ khó, lời giải/explanation, và việc được chứa trong các module qua quan hệ *contains* với một `position` trong từng module (xem BR04).

## A4. Vòng đời của Test và TestAttempt

**Vòng đời Test:** Admin/giáo viên soạn Test → Test gồm các TestSection theo thứ tự → mỗi section chứa các Question theo `position` → Test sẵn sàng để giao/cho luyện tập.

**Vòng đời TestAttempt:**

1. **Bắt đầu (in progress):** học sinh mở một Test (full-length hoặc sectional) → hệ thống tạo TestAttempt gắn với User và Test đó, trạng thái đang làm.
2. **Trả lời:** học sinh gửi từng AttemptAnswer (chọn Option cho MCQ / nhập giá trị cho SPR / để trống) và có thể sửa câu trả lời khi attempt còn đang mở.
3. **Nộp bài (submitted):** attempt chuyển trạng thái nộp một lần duy nhất; sau nộp không ghi thêm/sửa AttemptAnswer. Hệ thống chấm: đúng/sai từng câu suy ra từ đáp án đúng (MCQ) hoặc tập AcceptedAnswer (SPR); bỏ trống tính là sai; điểm quy đổi suy ra từ số câu đúng (xem BR09, BR12).
4. **Xem kết quả & hậu nộp:** học sinh xem kết quả chi tiết; các câu sai/bỏ trống tự xuất hiện trong error log (dedup theo user–question) để gắn MistakeLabel và làm lại (BR15–BR17) — error-log dedup/`resolved` là bản **suy ra ở tầng ứng dụng (derived/app-level)** từ các AttemptAnswer sai, ở SQL tương đương là truy vấn gắn/bỏ nhãn R4.Q5/Q6 chứ không có bảng error-log riêng; ngày nộp đóng góp vào streak suy ra (BR19); toàn bộ kết quả làm đầu vào analytics (BR20).
5. **Hết hạn/giao bài:** với bài do giáo viên giao, nộp sau deadline vẫn được nhận nhưng không tính là đúng hạn (BR13).

TestAttempt là thực thể có vòng đời độc lập: một User có thể có nhiều attempt cho cùng một Test (luyện lại), mỗi attempt có danh sách AttemptAnswer riêng.

## A5. Kịch bản mẫu (user story)

### Kịch bản 1 — Học sinh làm bài sectional

Là học sinh, em mở thư viện luyện tập, chọn một bài *sectional* (chỉ một section/module, ví dụ Math module 1, 20 câu, bấm giờ riêng). Em đọc từng câu theo thứ tự trong module, chọn đáp án trắc nghiệm, nhập một đáp án số cho câu SPR, đánh dấu một câu để xem lại, dùng bộ điều hướng để nhảy qua lại giữa các câu. Em chưa nộp nên vẫn quay lại sửa được các câu trước đó.

### Kịch bản 2 — Nộp bài và chấm điểm

Em bấm nộp. Hệ thống đóng attempt (không cho sửa nữa), chấm từng câu: MCQ so lựa chọn với correct option; SPR so giá trị nhập với tập accepted answers theo tương đương số học (`0.5`, `.5`, `1/2` đều được tính đúng nếu đó là đáp án); câu bỏ trống tính sai. Điểm quy đổi (sectional 200–800 / full-length 400–1600) được suy ra và hiển thị cùng lưới đúng/sai/bỏ trống từng câu.

### Kịch bản 3 — Gắn nhãn câu sai (error log)

Trong error log, em thấy các câu sai/bỏ trống từ mọi attempt. Với một câu sai vì đọc nhầm đề, em gắn MistakeLabel "sai sót đọc đề", thêm ghi chú, rồi làm lại câu đó; nếu làm lại đúng, mục lỗi tự được đánh dấu resolved. Em **không** gắn được nhãn cho câu đã làm đúng (xem BR17).

### Kịch bản 4 — Giáo viên giao bài kèm deadline

Là giáo viên, tôi tạo Classroom "SAT 2026 — Lớp A", ghi danh học sinh vào lớp (tôi quản lý thành viên trực tiếp; lược đồ SQL không có `join_code`), chọn một Test có sẵn, đặt deadline cuối tuần và giao cho lớp. Học sinh trong lớp thấy bài được giao kèm hạn; tôi theo dõi ai đã nộp, ai chưa.

### Kịch bản 5 — Xem analytics kỹ năng yếu

Là học sinh, sau nhiều attempt, tôi mở trang thống kê: xu hướng điểm full-length, độ chính xác theo section và theo domain/skill, câu đã làm, lịch học 12 tuần. Hệ thống chỉ ra các skill yếu nhất (ví dụ "Linear equations — độ chính xác thấp nhất") để tôi ưu tiên luyện sectional theo đúng kỹ năng đó. Mọi con số này đều suy ra từ các AttemptAnswer đã chấm (BR17), không có bảng thống kê riêng phải đồng bộ.

---

# Phần B — Business Rules

BR dưới đây được rút ra **sau** phân tích ở Phần A. Đánh số mới **liên tục BR01–BR17**. Cột cuối truy vết BR cũ: BR cũ bị xoá/thay đổi được ghi rõ (đặc biệt BR12 cũ).

| Mã mới | Tên | Nội dung Business Rule | Thực thể / lưu trữ suy ra | BR cũ tương ứng |
| --- | --- | --- | --- | --- |
| BR01 | Nhận diện người dùng | Mỗi User có một định danh riêng: `username` là duy nhất toàn hệ thống, không phân biệt hoa thường. Email đăng nhập (nếu có) cũng duy nhất theo cùng cách — cột email để trống được (unique index một phần), username thì bắt buộc. | User; lưu trữ: `profiles` (username unique-lower bắt buộc, email unique-lower khi có) | BR01 cũ |
| BR02 | Vai trò qua quan hệ has-role | User **không** mang cột role. Vai trò Student/Teacher/Admin thể hiện qua quan hệ *has-role* giữa User và Role; một User có nhiều Role, một Role có nhiều User. Mọi quyền (làm bài, giao bài, quản trị) suy ra từ tập role của user. | User — *has-role* — Role; lưu trữ: `profiles`, `roles`, `user_roles` | BR02 cũ |
| BR03 | **Nhận diện Test** (viết lại theo ý kiến cô) | **Test được nhận dạng bởi chính nó (`test id`).** `position` **không** thuộc danh tính của Test: đổi `position` của một câu trong một module chỉ đổi thứ tự hiển thị của câu đó, **không** tạo thành Test mới và không đổi định danh của Test. | Test; `position` không nằm trong bảng Test (xem BR04) | BR03 cũ (viết lại) |
| BR04 | **Nhận diện Question & position trong module** (viết lại) | **Question được nhận dạng bởi `question id` của chính nó.** Thứ tự của câu trong một module là thuộc tính **của quan hệ contains giữa TestSection và Question**: mỗi cặp (section, question) có đúng một `position`; trong một module không trùng `position`; module khác được trùng số position. Đổi `position` = cập nhật quan hệ contains, **không** tạo Question mới, không tạo Test mới. | Question; quan hệ *contains* (TestSection–Question) với thuộc tính `position`; lưu trữ: `questions` + bảng liên kết `test_questions` | BR04 cũ (viết lại) |
| BR05 | Cấu trúc Test theo section/module + vòng đời Test | Một Test gồm một hoặc nhiều TestSection theo thứ tự nghiệp vụ; mỗi TestSection thuộc đúng một Test. Full-length gồm các section Reading & Writing + Math; sectional gồm đúng một section/module được chọn. Test cũng có vòng đời: trạng thái **Draft / Published / Archived** (chỉ Published mới luyện tập/lọc hiển thị — xem R1.Q1) và phạm vi **Public** (thấy trong thư viện luyện tập) / **Private** (chỉ thấy qua bài giao của lớp). | Test — *has-section* — TestSection; lưu trữ: `tests` (`status`, `visibility`), `test_sections` | BR08 cũ; BR07 cũ (vòng đời + phạm vi) |
| BR06 | Chuyên biệt hoá Question: MCQ / SPR | Mọi Question đúng một loại: MCQ **hoặc** SPR (disjoint, total). MCQ không có accepted answers dạng nhập tự do; SPR không có Option trắc nghiệm. Sai loại (thêm Option cho SPR, ghi text cho MCQ...) bị chặn ở tầng DB bằng trigger kiểm tra loại câu (xem mục trigger trong `03-ER-TO-RELATIONAL-FD.md`). Cách chấm theo loại ở BR07/BR08. | Question ⊇ {MCQ, SPR}; lưu trữ: `questions` với cột phân loại loại câu + trigger loại | BR05 cũ, BR06 cũ |
| BR07 | Đáp án đúng của MCQ | Mỗi MCQ có **đúng một** Option đúng: khóa chính `question_correct_options` theo question bảo đảm *không quá một*, còn trigger publish guard `ensure_test_publishable()` bảo đảm khi đăng đề (draft → published) mỗi MCQ có một correct option và mỗi SPR có ít nhất một accepted answer (BR08). Học sinh đúng khi lựa chọn trùng correct option đó; lựa chọn khác hoặc bỏ trống đều sai. | Question — *has-option* — Option; đúng một correct option thuộc câu đó; lưu trữ: `question_options`, `question_correct_options` | BR05 cũ |
| BR08 | Accepted answers tương đương của SPR | Mỗi SPR có một tập AcceptedAnswer gồm các cách viết tương đương **số học** của đáp án (`0.5` = `.5` = `1/2` = `3/6`). Chấm theo **giá trị số**, không theo chuỗi: chuẩn hoá cả `accepted_answer` lẫn đáp án học sinh bằng biểu thức SQL thuần (phân số a/b → a::numeric/b::numeric khi mẫu số ≠ 0; số thập phân/nguyên → ::numeric sau kiểm tra regex số học; còn lại không khớp số — xem R2.Q4). | Question(SPR) — *has-accepted-answer* — AcceptedAnswer; lưu trữ: `question_spr_accepted_answers` | BR06 cũ |
| BR09 | Vòng đời TestAttempt | Một attempt thuộc đúng một User và đúng một Test; trạng thái đi từ đang làm → đã nộp **đúng một lần**; sau nộp không ghi/sửa AttemptAnswer. Một user được có nhiều attempt cho cùng một Test. | User — *takes* — TestAttempt — *on* — Test; lưu trữ: `test_attempts` | BR09 cũ |
| BR10 | Đáp án trắc nghiệm thuộc về chính câu đó | Lựa chọn MCQ ghi trong một AttemptAnswer phải là một Option của **chính** Question mà AttemptAnswer đó trả lời — không được chọn option của câu khác. Thi hành ở tầng vật lý bằng composite FK `(question_id, selected_option_id)` (xem tài liệu ánh xạ). Đây chính là nội dung BR12 cũ (answer-choice ownership), nay là một BR nghiệp vụ bình thường thay vì bị trình bày như một kỹ thuật riêng. | AttemptAnswer — *chooses* — Option (cùng Question); lưu trữ: `attempt_answers` + `question_options`/`question_correct_options` | BR12 cũ |
| BR11 | AttemptAnswer thuộc đúng attempt–question hợp lệ | Mỗi AttemptAnswer gắn đúng một TestAttempt và đúng một Question; Question đó phải nằm trong một TestSection của Test mà attempt đang làm (qua quan hệ contains có `position`, BR04) — không trả lời được câu ngoài đề. Thi hành bằng composite FK ở tầng vật lý. | TestAttempt — *has-response* — AttemptAnswer — *for* — Question (trong đề); lưu trữ: `attempt_answers`, `test_questions` | Mới (slide cũ không có) |
| BR12 | Chấm điểm suy ra; bỏ trống = sai | Kết quả đúng/sai và điểm quy đổi là giá trị **suy ra** tại lúc nộp từ BR07/BR08 + tập AttemptAnswer; không có đáp án nộp nào được sửa sau nộp; câu bỏ trống (omitted) tính sai, không phạt thêm ngoài việc mất điểm câu đó. | TestAttempt.scaled score & trạng thái đúng/sai từng câu suy ra; lưu trữ điểm đã tính trên `test_attempts` (kết quả thời điểm nộp) | BR09 cũ (phần tính điểm) |
| BR13 | Giao bài cho lớp kèm deadline | Giáo viên giao một Test cho đúng một Classroom kèm deadline; người giao được ghi nhận (`assigned_by_user_id`, phải là giáo viên chủ lớp); học sinh là thành viên lớp mới thấy/nhận bài giao đó; nộp sau deadline vẫn được nhận và tính điểm, nhưng không tính là đúng hạn trong báo cáo lớp (R4.Q7, xét lần nộp đầu tiên). | Classroom — *assigned* — Test (với deadline, người giao); lưu trữ: `teacher_groups`, `group_memberships`, `test_group_assignments` | BR15 cũ |
| BR14 | Quyền truy cập theo role & tư cách lớp | Chỉ User mang role **Teacher** mới được tạo Classroom (trigger `trg_teacher_groups_role` chặn ở tầng DB); mỗi Classroom đúng một Teacher chủ lớp. Chỉ Teacher chủ lớp mới được giao bài và đổi hạn cho lớp đó (điều kiện trong R3.Q5, R3.Q10; INSERT thẳng vào bảng thì DB không chặn). Student chỉ làm các Test được mở/giao cho mình (hoặc thư viện practice công khai); Teacher quản lý lớp của chính mình; Admin quản lý ngân hàng Test/Question và Role. Quyền suy ra từ BR02 + membership, không suy ra từ cột riêng trên User. | User/Role/Classroom membership; thi hành bằng trigger (tạo lớp), điều kiện trong query (giao bài, đổi hạn, xem và đổi tên lớp của mình) và tầng ứng dụng (phần còn lại), trên nền `user_roles`, `teacher_groups`, `group_memberships` | BR13 cũ (chỉ teacher tạo lớp), BR20 cũ (báo cáo theo lớp) |
| BR15 | **Chỉ gắn MistakeLabel cho câu sai/bỏ trống** | Học sinh chỉ gắn được MistakeLabel cho một câu đã trả lời **sai hoặc bỏ trống** trong một attempt đã nộp. Gắn nhãn cho câu **đúng bị chặn**. Nhãn ghi theo attempt–answer cụ thể. (Việc error-log khử trùng theo user–question và tự resolve khi làm lại đúng là hành vi tầng ứng dụng của bản demo Mongo cũ — không phải BR của thiết kế SQL này, không có bảng riêng trong 17 bảng.) | MistakeLabel gắn với AttemptAnswer; lưu trữ: `user_review_reasons`, `attempt_answer_reasons` | BR16 cũ, BR17 cũ |
| BR16 | **Streak là giá trị suy ra, không phải thực thể/bảng riêng** | Ngày có ít nhất một attempt nộp bài = một ngày hoạt động. Chuỗi ngày hoạt động **liên tiếp** tính +1 theo ngày; khoảng trống > 1 ngày reset streak hiện tại về 1; `longest` là chuỗi liên tiếp dài nhất từng đạt. Streak **không tồn tại độc lập** — suy ra từ tập ngày `submitted_at` **phân biệt** trong `test_attempts` bằng truy vấn gaps-and-islands. **Không có bảng `user_streaks`.** | Không thực thể riêng; giá trị derived từ `test_attempts.submitted_at` (xem tài liệu ánh xạ) | BR18 cũ (bỏ bảng `user_streaks`, giữ định nghĩa nghiệp vụ) |
| BR17 | Analytics suy ra | Mọi thống kê (xu hướng điểm, độ chính xác theo section/domain/skill, skill yếu nhất, heatmap hoạt động) suy ra từ các AttemptAnswer đã chấm và Question (domain/skill) của chúng; không có bảng tổng hợp phải đồng bộ riêng. Định nghĩa chi tiết leaderboard/báo cáo ở mục "BR17 chi tiết" ngay dưới bảng. | Read-model suy ra từ `test_attempts` + `attempt_answers` + `questions` | BR19 cũ, BR20 cũ, BR21 cũ |

### BR17 chi tiết: phân biệt leaderboard và hai loại báo cáo

**Leaderboard global (toàn hệ thống) vs. leaderboard classroom (một lớp)** — cùng một thứ tự xếp hạng, khác tập học sinh (cohort) được xếp:

| | Leaderboard global (R4.Q3) | Leaderboard trong một lớp (R4.Q4) |
| --- | --- | --- |
| Cohort | Mọi profile có role `student` | Thành viên của đúng một Classroom (`group_memberships`) |
| Thứ tự | `best_score` (điểm total cao nhất) giảm dần → `current_streak` giảm dần → số `completed_attempts` (đã nộp) giảm dần | Y hệt — điểm/streak vẫn tính trên **toàn bộ** attempt đã nộp của học sinh, không giới hạn theo test được giao cho lớp đó |
| Đồng hạng | `DENSE_RANK()` trên cả ba tiêu chí: bằng nhau hoàn toàn xếp cùng hạng, hạng không có khoảng trống (1, 1, 2…) | Y hệt |
| Học sinh 0 attempt | **Vẫn có mặt** ở cuối bảng: `best_score` NULL xếp cuối (`NULLS LAST`), streak/attempts = 0 (nhờ dựa trên tập students, LEFT JOIN) | Vẫn có mặt nếu là thành viên lớp nhưng chưa nộp attempt nào |

Cả streak trong leaderboard đều là streak **hiện tại** suy ra theo BR16 (gaps-and-islands trên các ngày `submitted_at` phân biệt; chuỗi đã đứt quá 1 ngày thì streak hiện tại = 0).

**Báo cáo cá nhân (một học sinh) vs. báo cáo tổng hợp lớp (giáo viên)** — đều suy ra (BR17), khác phạm vi và câu hỏi trả lời:

| | Báo cáo cá nhân — một học sinh | Báo cáo tổng hợp lớp — một Classroom |
| --- | --- | --- |
| Câu hỏi trả lời | "Em tiến bộ thế nào, streak thế nào, kỹ năng nào yếu?" | "Cả lớp học thế nào, ai nộp đúng hạn, điểm trung bình ra sao, lớp sai kỹ năng nào nhiều nhất?" |
| Nội dung | Tiến độ/điểm qua các attempt (R2.Q5), streak hiện tại + longest của đúng user đó (R4.Q1), phân tích đúng/sai/omitted theo domain–skill–difficulty của một attempt (R2.Q6) → chỉ ra kỹ năng yếu của chính học sinh đó | Sĩ số, số test được giao, tổng lượt phải nộp (sĩ số × số test giao), số và **tỉ lệ nộp đúng hạn** (on-time rate, lần nộp đầu tiên ≤ `due_date`), điểm trung bình (avg) và cao nhất (max) trên các attempt đã nộp thuộc các test được giao cho lớp (R4.Q7); **top-3 kỹ năng sai nhiều nhất** của lớp theo domain/skill kèm số câu sai và số attempt bị ảnh hưởng (R4.Q8) |
| Ai xem | Chính học sinh đó | Giáo viên chủ lớp (R4.Q7 kiểm tra lớp thuộc đúng `:teacher_id`) |

Phân biệt này cũng là ranh giới truy vấn: R4.Q1 là cá nhân (một user), R4.Q2 là streak của mọi học sinh (đầu ra cho leaderboard), R4.Q3/Q4 là leaderboard global/classroom, R4.Q7/Q8 là tổng hợp lớp.

### Bảng mapping BR cũ → mới (tóm tắt)

| BR cũ | Số phận | Ghi chú |
| --- | --- | --- |
| BR01, BR02 | → BR01, BR02 | Giữ nguyên (BR01 sửa wording: khoá duy nhất là `username`, email là tuỳ chọn). |
| BR03, BR04 | → BR03, BR04 (**viết lại**) | `position` không quyết định danh tính Test/Question (ý kiến cô, mục 2). |
| BR08 (cấu trúc module) + BR07 (vòng đời/phạm vi) | → BR05 | Gộp vòng đời Draft/Published/Archived + Public/Private vào BR05; hai cột `status`/`visibility` trên `tests`. |
| BR05, BR06 (loại câu hỏi) | → BR06 | BR07 mới (đúng một đáp án đúng) cũng suy từ BR05 cũ. |
| BR06 (SPR tương đương) | → BR08 | Giữ nguyên nội dung chấm theo giá trị số. |
| BR09 (vòng đời attempt) | → BR09 | Giữ nguyên. Phần tính điểm của BR09 cũ → BR12 mới. |
| BR12 (answer-choice ownership) | → BR10 | Nay là BR10 bình thường, thi hành bằng composite FK; số hiệu BR12 mới dành cho chấm điểm nên khi đối chiếu slide cũ phải đọc cột này, không đọc theo số. |
| — (mới) | → BR11 | Câu trả lời phải thuộc đúng đề của attempt; slide cũ không có, thi hành bằng composite FK. |
| BR15 (giao bài) | → BR13 | Thêm người giao (`assigned_by_user_id` = giáo viên chủ lớp). |
| BR13 (chỉ teacher tạo lớp) + BR20 (báo cáo lớp) | → BR14 | Gộp quyền theo role/lớp; luật chỉ Teacher tạo lớp thi hành bằng trigger tầng DB. |
| BR16, BR17 (gắn nhãn) | → BR15 | BR cũ về error-log khử trùng/tự-resolve bị loại khỏi danh sách (hành vi ứng dụng, không có bảng SQL riêng). |
| BR18 (streak) | → BR16 | Giữ định nghĩa nghiệp vụ, bỏ bảng `user_streaks`, tính suy ra. |
| BR19, BR20, BR21 (ranking/analytics) | → BR17 | Gộp thành analytics suy ra + mục chi tiết hoá leaderboard/báo cáo. |
| BR19 cũ (từ vựng) | **Loại khỏi danh sách BR** | Vocab không có bảng trong 17 bảng và không còn trong demo UI; không giữ BR để tránh bị hỏi "bảng đâu". |

## Kịch bản thử thay đổi nghiệp vụ

Các kịch bản dưới đây trả lời mục 6 trong `00-TEACHER-NOTES.md`: đọc hiểu nghiệp vụ rồi thử xoá/viết lại, bổ sung, và đối chiếu với câu truy vấn.

### 1. Đổi `position` của một câu trong một module

Admin đổi vị trí một câu hỏi trong Math module 1 (ví dụ câu ở vị trí 5 ↔ vị trí 9): chỉ cập nhật thuộc tính `position` trên quan hệ *contains* của cặp (TestSection đó, Question đó) — ở tầng vật lý là một dòng trong `test_questions`. **Kết luận: danh tính Test và Question không đổi** — Test vẫn là chính nó (`test id`, BR03), Question vẫn là chính nó (`question id`, BR04); không sinh Test mới hay Question mới, và các attempt đã nộp không bị ảnh hưởng. Trong cùng module, hai câu không được trùng `position` (unique theo section); sang module khác trùng số là bình thường.

### 2. Thêm một ngày nộp bài (tính lại streak)

Học sinh vốn có chuỗi hoạt động 3 ngày liên tiếp, hôm nay nộp thêm một bài: streak hiện tại thành 4, `longest` cập nhật nếu vượt đỉnh cũ. Nếu ngày nộp mới cách ngày gần nhất 3 ngày, streak reset về 1 nhưng `longest` giữ nguyên. Tất cả đều **tính lại** từ tập ngày `submitted_at` phân biệt trong `test_attempts` (gaps-and-islands, BR16) — không có dòng `user_streaks` nào phải sửa, cũng không có thực thể streak độc lập để xoá/viết lại.

### 3. Thử chọn option của câu khác

Trong lúc làm bài, học sinh (hoặc một truy vấn lỗi) cố ghi AttemptAnswer của câu Q1 với lựa chọn là Option thuộc câu Q2. Ở tầng vật lý, composite FK buộc lựa chọn phải thuộc về đúng Question của dòng attempt-answer đó → **bị chặn**. Đây là thi hành của **BR10 + BR11**, không phải một BR riêng — chính là nội dung BR12 cũ đã bị loại và gộp vào tầng vật lý (xem bảng mapping ở trên).

### 4. Học sinh gắn nhãn cho một câu đã làm đúng

Học sinh mở kết quả một attempt đã nộp, cố gắn MistakeLabel "sai kiến thức" cho một câu chấm đúng. Hệ thống **chặn** theo **BR15**: nhãn lỗi chỉ gắn cho câu sai/bỏ trống. Ngược lại, gắn nhãn cho câu sai thì được.
