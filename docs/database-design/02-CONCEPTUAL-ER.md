# ER khái niệm (Chen) — tương tác giữa các thực thể nghiệp vụ

Tài liệu này trình bày **mô hình ER khái niệm theo Chen**: **hình chữ nhật = thực thể**, **hình thoi = quan hệ**, **hình oval = thuộc tính**. ER ở đây **chỉ mô tả tương tác giữa các thực thể nghiệp vụ** — đúng yêu cầu của cô: khi thiết kế mới cân nhắc implement thực thể thế nào, còn ER không thiên về implement.

Vì vậy mô hình dưới đây **không** dùng:

- cột khoá ngoại (FK),
- surrogate key cho bảng liên kết,
- bảng tách 1-1 vì lý do hiệu năng.

Từ ngày 26/12/2026, các hình ERD **ghi tên bảng của `schema.sql`** để dễ đối chiếu với query. Chỉ tên gọi thay đổi: thực thể, quan hệ và bội số giữ nguyên. Bảng đổi tên nằm ở mục 0.

Cách implement các thực thể này thành bảng quan hệ (và quyết định bảng liên kết `test_questions`, composite FK...) nằm ở `03-ER-TO-RELATIONAL-FD.md`, không nằm ở đây.

**Bản chính là bốn hình ERD ở mục 0**, cũng là bản dùng trong slide và báo cáo. Phần chữ từ mục 1 giải thích chi tiết từng thực thể và quan hệ.

Sơ đồ máy đọc được: `er/conceptual-er.mmd` chứa (a) mô tả Chen dạng text và (b) một `erDiagram` mermaid để xem nhanh. Lưu ý: mermaid `erDiagram` là **Crow's foot**, không phải Chen, chỉ để minh hoạ.

## 0. Sơ đồ ERD

Hình tổng quan có 15 thực thể, 16 quan hệ và 2 cây kế thừa. Ba hình sau vẽ thêm thuộc tính cho từng phần. Oval nét đứt là thuộc tính suy ra, không lưu trong bảng. File gốc sửa được: [ERD-OTAS.pptx](er/ERD-OTAS.pptx). Bản in: [ERD-OTAS.pdf](er/ERD-OTAS.pdf).

![Conceptual ERD: whole system](er/1-overview.png)

![ERD detail 1: users and classes](er/2-users-classes.png)

![ERD detail 2: tests and question bank](er/3-tests-questions.png)

![ERD detail 3: test attempts and mistake labels](er/4-attempts-labels.png)

Hình và phần chữ khác nhau ở các điểm sau. Khi khác nhau thì theo hình.

| Điểm | Trong hình | Trong phần chữ và mermaid |
| --- | --- | --- |
| Vai trò | Ba thực thể con Student, Teacher, Admin (overlapping), không có Role | Có thêm thực thể Role và quan hệ *has-role* |
| Bộ từ vựng | Không vẽ, vì nằm ngoài 17 bảng SQL | Có VocabDeck, VocabCard, CardReview |
| Streak | Thuộc tính suy ra của Student, oval nét đứt | Không xuất hiện |
| Quan hệ chỉ có trong hình | Admin *manage* `tests`; MCQ *correct* `question_options` (1–1) | Không có dòng riêng |
| Tên thực thể | Tên bảng, ví dụ `teacher_groups` | Tên khái niệm, ví dụ Classroom (xem bảng dưới) |
| Tên quan hệ | *assign*, *include*, *choose*, *tag* | *assigned*, *has-response*, *chooses*, *labels* |

Tên trong hình ứng với tên khái niệm trong phần chữ như sau. Trong hình, tên in đậm viết thường là tên bảng.

| Tên khái niệm | Trong hình |
| --- | --- |
| User | `profiles` |
| Classroom | `teacher_groups` |
| Test, TestSection | `tests`, `test_sections` |
| Question, Option, AcceptedAnswer | `questions`, `question_options`, `question_spr_accepted_answers` |
| TestAttempt, AttemptAnswer | `test_attempts`, `attempt_answers` |
| MistakeLabel | `user_review_reasons` |
| Student, Teacher, Admin | Giữ nguyên, vì không có bảng riêng. Vai trò lưu ở `roles`, `user_roles` |
| MCQ, SPR | Giữ nguyên, vì không có bảng riêng. Loại câu hỏi là cột `questions.question_type` |

Năm quan hệ có bảng riêng thì tên bảng ghi cạnh hình thoi: *join* là `group_memberships`, *assign* là `test_group_assignments`, *contain* là `test_questions`, *correct* là `question_correct_options`, *tag* là `attempt_answer_reasons`.

## 1. Các thực thể và thuộc tính

| Thực thể (Chen: hình chữ nhật) | Thuộc tính (Chen: hình oval) | Ghi chú khái niệm |
| --- | --- | --- |
| **User** | `user id` (định danh của chính User), email, tên hiển thị | Vai trò **không** là thuộc tính của User; thể hiện qua quan hệ *has-role* tới Role. User chuyên biệt hoá **overlapping** thành Teacher/Student/Admin theo tập role (mục 3). |
| **Role** | `role name` (student / teacher / admin) | Một User có nhiều Role; tập role quyết định User thuộc lớp con nào. |
| **Classroom** | `classroom id`, tên lớp | Lớp do giáo viên tổ chức; học sinh tham gia qua quan hệ *joins* — ghi danh do teacher quản lý ở tầng ứng dụng, **không có mã tham gia/`join_code`** trong mô hình này. |
| **Test** | `test id` (định danh của chính Test), tiêu đề, chế độ (full-length / sectional), trạng thái | `position` **không** thuộc Test. |
| **TestSection** (Module) | `section id`, tên section (Reading & Writing / Math...), thứ tự section trong Test | Một module của một Test. |
| **Question** | `question id` (định danh của chính Question), nội dung, domain, skill, độ khó, lời giải | Chuyên biệt hoá MCQ / SPR (mục 4). `position` **không** thuộc Question. |
| **Option** | `option id`, nhãn (A/B/C/D), nội dung phương án | Thuộc đúng một MCQ. |
| **AcceptedAnswer** | `accepted answer id`, giá trị số (nhị phân `0.5 = .5 = 1/2`) | Thuộc đúng một SPR. |
| **TestAttempt** | `attempt id`, trạng thái (đang làm / đã nộp), thời điểm nộp, điểm quy đổi (suy ra khi nộp) | Một lần làm bài của một User trên một Test. |
| **AttemptAnswer** (response) | `attempt answer id`, lựa chọn đã cho (MCQ) / giá trị đã nhập (SPR), trạng thái bỏ trống | Câu trả lời trong một TestAttempt cho một Question. |
| **MistakeLabel** | `label id`, loại nhãn lỗi, ghi chú, trạng thái resolved | Nhãn lỗi gắn cho một AttemptAnswer (câu sai/bỏ trống). |
| **VocabDeck** | `deck id`, tên bộ từ, chủ sở hữu | Bộ từ hệ thống hoặc cá nhân. |
| **VocabCard** | `card id`, mặt trước / mặt sau của thẻ | Thuộc đúng một VocabDeck. |
| **CardReview** | `review id`, kết quả ôn (Again/Hard/Good/Easy), thời điểm ôn, lịch ôn tiếp theo (suy ra) | Một lượt ôn một VocabCard. |

## 2. Các quan hệ và tương tác

Quan hệ viết dưới dạng hình thoi Chen: **Thực thể_A —⟨quan hệ, bội số⟩— Thực thể_B**. Thuộc tính của quan hệ (nếu có) ghi bằng oval nối vào hình thoi.

| Quan hệ (hình thoi) | Hai đầu và bội số | Ý nghĩa nghiệp vụ |
| --- | --- | --- |
| *has-role* | User (1) — **nhiều–nhiều** — Role (1) với nhiều User | User mang vai trò qua quan hệ này; một user có thể vừa là Student vừa là Teacher. |
| *creates* | User(Teacher) (1) — **một–nhiều** — Classroom | Mỗi lớp do đúng một giáo viên tạo/quản lý (*owns/manages*); một giáo viên tạo nhiều lớp. (Tên quan hệ theo sketch của cô: Teacher *creates* Classroom.) |
| *joins* | User(Student) (1) — **nhiều–nhiều** — Classroom | Học sinh tham gia lớp qua quan hệ *joins* (membership); thuộc tính của quan hệ: thời điểm tham gia. Việc ghi danh được **teacher quản lý**/ghi nhận ở tầng ứng dụng — không có `join_code` tự tham gia. (Tên quan hệ theo sketch của cô: Student *joins* Classroom.) |
| *assigned* | Classroom (1) — **nhiều–nhiều** — Test | Giáo viên giao Test cho lớp; thuộc tính của quan hệ: deadline. |
| *has-section* | Test (1) — **một–nhiều** — TestSection | Test gồm các module theo thứ tự; mỗi section thuộc đúng một Test. |
| ***contains*** | TestSection (1) — **nhiều–nhiều** — Question (1) | **Thuộc tính của quan hệ: `position`** — mỗi cặp section–question có một position; trong một module không trùng position, module khác trùng được. (Mermaid không vẽ thuộc tính quan hệ được nên quan hệ này được mô tả thêm bằng một association `TEST_SECTION_QUESTION` trong `er/conceptual-er.mmd` kèm chú thích — xem mục 4.) |
| *has-option* | Question (MCQ) (1) — **một–nhiều** — Option | Mỗi MCQ có nhiều phương án; một số Option là correct option của câu đó. |
| *has-accepted-answer* | Question (SPR) (1) — **một–nhiều** — AcceptedAnswer | Tập accepted answers tương đương số học của câu SPR. |
| *takes* | User (1) — **một–nhiều** — TestAttempt | Mỗi attempt do đúng một học sinh thực hiện. |
| *on* | Test (1) — **một–nhiều** — TestAttempt | Mỗi attempt thực hiện trên đúng một Test (full-length hoặc sectional). |
| *has-response* | TestAttempt (1) — **một–nhiều** — AttemptAnswer | Mỗi attempt gồm nhiều câu trả lời (gom theo đúng các Question của đề, quan hệ *contains*). |
| *for* | AttemptAnswer (1) — **nhiều–một** — Question | Mỗi response trả lời đúng một Question. |
| *chooses* | AttemptAnswer (1) — **nhiều–một** — Option | Response MCQ chọn đúng một Option **của chính Question đó** (thi hành bằng composite FK ở tầng vật lý — hệ quả của BR10/BR11, không là BR riêng). Response SPR không có đầu này; giá trị nhập là thuộc tính của AttemptAnswer. |
| *defines* | User (Student) (1) — **một–nhiều** — MistakeLabel | Học sinh tự đặt nhãn lỗi của mình. |
| *labels* | AttemptAnswer — **nhiều–một** — MistakeLabel (1) | Mỗi câu trả lời mang tối đa một nhãn, một nhãn dùng được cho nhiều câu. Chỉ gắn cho câu sai/bỏ trống trong một attempt đã nộp (BR15). |
| *belongs-to* (vocab) | VocabDeck (1) — **một–nhiều** — VocabCard | Mỗi thẻ thuộc đúng một bộ từ. |
| *reviewed-in* | VocabCard (1) — **một–nhiều** — CardReview | Mỗi lượt ôn của một thẻ là một CardReview; lịch ôn tiếp theo suy ra từ lịch sử review. |
| *owned-by / created* | User (1) — **một–nhiều** — VocabDeck | Deck cá nhân thuộc một user sở hữu (deck hệ thống thuộc Admin/quản trị). Nếu không mô hình hoá quyền sở hữu ở mức khái niệm, quan hệ này có thể bỏ qua mà không đổi tương tác lõi. |

**Streak không xuất hiện trong ER khái niệm.** Streak không phải thực thể độc lập: nó là giá trị suy ra từ các ngày nộp bài của TestAttempt (xem BR19). Đưa Streak thành hình chữ nhật sẽ sai bản chất nghiệp vụ — nó không tồn tại độc lập ngoài các TestAttempt đã nộp.

## 3. Chuyên biệt hoá User: Teacher / Student / Admin (overlapping, total theo tập role)

```
                        User (supertype)
        ( user id, email, tên hiển thị — KHÔNG có thuộc tính role )
        has-role -> Role {student, teacher, admin}
                              │  overlapping - không disjoint
              ┌───────────────┼───────────────┐
              ▼               ▼               ▼
           Teacher         Student          Admin
     (những User có     (những User có    (những User có
      role teacher)      role student)     role admin)
```

- Chuyên biệt hoá **overlapping** (khác hẳn Question ở mục 4): một User có thể thuộc **đồng thời nhiều lớp con** — ví dụ một người vừa là Teacher (tạo lớp, giao bài) vừa là Student (tự luyện) — vì tư cách đi theo quan hệ *has-role* tới Role (BR02), không phải thuộc tính phân loại đơn trị trên User. Không có ràng buộc "đúng một loại" như MCQ/SPR.
- **Total theo tập role:** ở mức khái niệm, mọi tài khoản được dùng đều thuộc ít nhất một lớp con, được xác định bởi **tập role không rỗng** của chính User đó đối với Role {student, teacher, admin}: `{student}` → Student; `{teacher, student}` → Teacher ∧ Student; `{admin, teacher}` → Admin ∧ Teacher… Không có thuộc tính phân biệt (discriminant) riêng trên User — "total" ở đây có nghĩa là hợp của các lớp con bao phủ tập User theo tập role, chứ không phải một phân hoạch disjoint. (Ở tầng vật lý, một `profiles` chưa gán role nào vẫn tồn tại được trong `user_roles` trống — việc tài khoản phải có role trước khi dùng là quy ước tầng ứng dụng, xem `03-ER-TO-RELATIONAL-FD.md`.)
- Hai quan hệ then chốt gắn với lớp con (theo sketch của cô): **Teacher *creates* Classroom (1–N)** — mỗi Classroom do đúng một Teacher tạo/quản lý; **Student *joins* Classroom (M–N)** — một Student tham gia nhiều lớp, một lớp chứa nhiều Student, qua quan hệ *joins* (membership). Teacher cũng quản lý việc ghi danh đó ở tầng ứng dụng.

## 4. Chuyên biệt hoá Question: MCQ / SPR

```
                    Question
            ( question id, nội dung, domain, skill,
              độ khó, lời giải )
                    /        \
                   /          \
                  ▼            ▼
                 MCQ          SPR
        (có Option;   (không Option; có
         correct       AcceptedAnswer —
         option)       giá trị số tương đương)
```

- Chuyên biệt hoá **disjoint** (một Question không vừa là MCQ vừa là SPR) và **total** (mọi Question đều là một trong hai).
- MCQ liên kết *has-option* tới Option; SPR liên kết *has-accepted-answer* tới AcceptedAnswer.
- Cả hai loại đều tham gia quan hệ *contains* với TestSection (thuộc tính `position` trên quan hệ).

## 5. Sơ đồ Chen dạng text

```
   (User)────◇has-role◇────(Role)
      │
       │ creates (1–N)                          ┌─────────────┐
       ▼                                        │  VocabDeck  │──◇belongs-to◇──(VocabCard)
   (Classroom)──◇joins◇──(User: Student)        └─────────────┘        │
      │                                    (1–N)                       ▼
      │ assigned (N–N, deadline)                              ◇reviewed-in◇
      ▼                                                              │
   (Test)──◇has-section◇──(TestSection)                        (CardReview)
      │                            ╲
      │ on (1–N)                    ╲ contains (N–N)
      ▼                              ╲  thuộc tính quan hệ: position
   (TestAttempt)                      ╲
      │ has-response (1–N)            ▼
      ▼                        ┌───(Question)───┬───◇has-option◇───(Option)
   (AttemptAnswer)──◇for◇──────┘   MCQ       │
      │  ╲ chooses (N–1)                   SPR └───◇has-accepted-answer◇───(AcceptedAnswer)
      │   ╲__________________ (Option)
      │ labels (N–1)
      ▼
   (MistakeLabel)
```

Đọc sơ đồ: mỗi hình chữ nhật là thực thể; mỗi hình thoi là một tương tác; `position` là oval gắn vào hình thoi *contains*, không gắn vào TestSection hay Question. `deadline` tương tự là thuộc tính của quan hệ *assigned*.

Mermaid: `er/conceptual-er.mmd` chứa bản này dưới dạng `erDiagram` (Crow's foot) để vẽ nhanh bằng công cụ; riêng quan hệ *contains* có kèm thực thể liên kết `TEST_SECTION_QUESTION` với thuộc tính `position` như một association mô tả, kèm chú thích trong file — vì Crow's foot không có chỗ cho thuộc tính quan hệ. Bản chính là các hình ở mục 0.

## 6. Những gì cố ý không có trong ER khái niệm

Để ER này không trượt về "thiên implement" (lưu ý mục 3 của cô), cố ý **không** đưa vào:

- Cột FK, surrogate key cho bảng liên kết. Bảng liên kết như `test_questions` không thành hình chữ nhật: trong hình, tên của nó chỉ ghi cạnh hình thoi.
- Thuộc tính `position` gắn vào Test hay Question — nó là thuộc tính của quan hệ *contains*.
- Thực thể `Streak` / `user_streaks` — streak suy ra.
- Bảng tách 1-1 cho MCQ/SPR hay cho AttemptAnswer vì hiệu năng: chuyên biệt hoá ở mức khái niệm là đủ; tầng vật lý quyết định cách lưu (xem `03-ER-TO-RELATIONAL-FD.md`).
- Thuộc tính `role` đơn trị trên User và mã tham gia lớp (`join_code`): vai trò đi qua *has-role* (chuyên biệt hoá User overlapping theo tập role, mục 3), ghi danh lớp do teacher quản lý qua quan hệ *joins*.
- Bảng vật lý cho VocabDeck/VocabCard/CardReview: ba thực thể này là khái niệm của ứng dụng Mongo hiện tại, **ngoài 17 bảng OTAS** của deliverable SQL — ở đây chỉ mô hình hoá tương tác khái niệm, không khẳng định đã map sang SQL.

Quyết định implement (17 bảng, `test_questions` thay `section_id`/`position` trên `questions`, composite FK cho BR10/BR11, streak bằng truy vấn gaps-and-islands) nằm hoàn toàn ở tài liệu ánh xạ.
