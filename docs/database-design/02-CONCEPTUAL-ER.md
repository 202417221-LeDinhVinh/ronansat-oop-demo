# ER khái niệm (Chen) — tương tác giữa các thực thể nghiệp vụ

Tài liệu này trình bày **mô hình ER khái niệm theo Chen**: **hình chữ nhật = thực thể**, **hình thoi = quan hệ**, **hình oval = thuộc tính**. ER ở đây **chỉ mô tả tương tác giữa các thực thể nghiệp vụ** — đúng yêu cầu của cô: khi thiết kế mới cân nhắc implement thực thể thế nào, còn ER không thiên về implement.

Vì vậy mô hình dưới đây **không** dùng:

- tên bảng vật lý,
- cột khoá ngoại (FK),
- surrogate key,
- bảng tách 1-1 vì lý do hiệu năng.

Cách implement các thực thể này thành bảng quan hệ (và quyết định bảng liên kết `test_questions`, composite FK...) nằm ở `03-ER-TO-RELATIONAL-FD.md`, không nằm ở đây.

Sơ đồ máy đọc được: `er/conceptual-er.mmd` chứa (a) mô tả Chen dạng text và (b) một `erDiagram` mermaid để xem nhanh. Lưu ý: mermaid `erDiagram` là **Crow's foot**, không phải Chen; **bản Chen trong markdown này là bản chính**, mermaid chỉ minh hoạ.

## 1. Các thực thể và thuộc tính

| Thực thể (Chen: hình chữ nhật) | Thuộc tính (Chen: hình oval) | Ghi chú khái niệm |
| --- | --- | --- |
| **User** | `user id` (định danh của chính User), email, tên hiển thị | Vai trò **không** là thuộc tính của User; thể hiện qua quan hệ *has-role* tới Role. |
| **Role** | `role name` (student / teacher / admin) | Một User có nhiều Role. |
| **Classroom** | `classroom id`, tên lớp, mã tham gia | Lớp do giáo viên tổ chức; học sinh tham gia qua quan hệ membership (mô tả trong quan hệ *has-member*). |
| **Test** | `test id` (định danh của chính Test), tiêu đề, chế độ (full-length / sectional), trạng thái | `position` **không** thuộc Test. |
| **TestSection** (Module) | `section id`, tên section (Reading & Writing / Math...), thứ tự section trong Test | Một module của một Test. |
| **Question** | `question id` (định danh của chính Question), nội dung, domain, skill, độ khó, lời giải | Chuyên biệt hoá MCQ / SPR (mục 3). `position` **không** thuộc Question. |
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
| *owns / manages* | User(Teacher) (1) — **một–nhiều** — Classroom | Mỗi lớp do đúng một giáo viên quản lý; giáo viên quản lý nhiều lớp. |
| *has-member* | Classroom (1) — **nhiều–nhiều** — User(Student) | Học sinh tham gia lớp; thuộc tính của quan hệ: vai trò trong lớp / thời điểm tham gia (nếu mô hình hoá). |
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
| *labels* | AttemptAnswer (1) — **một–nhiều** — MistakeLabel | Nhãn lỗi gắn cho câu sai/bỏ trống trong một attempt đã nộp (BR17 chặn gắn cho câu đúng). |
| *belongs-to* (vocab) | VocabDeck (1) — **một–nhiều** — VocabCard | Mỗi thẻ thuộc đúng một bộ từ. |
| *reviewed-in* | VocabCard (1) — **một–nhiều** — CardReview | Mỗi lượt ôn của một thẻ là một CardReview; lịch ôn tiếp theo suy ra từ lịch sử review. |
| *owned-by / created* | User (1) — **một–nhiều** — VocabDeck | Deck cá nhân thuộc một user sở hữu (deck hệ thống thuộc Admin/quản trị). Nếu không mô hình hoá quyền sở hữu ở mức khái niệm, quan hệ này có thể bỏ qua mà không đổi tương tác lõi. |

**Streak không xuất hiện trong ER khái niệm.** Streak không phải thực thể độc lập: nó là giá trị suy ra từ các ngày nộp bài của TestAttempt (xem BR19). Đưa Streak thành hình chữ nhật sẽ sai bản chất nghiệp vụ — nó không tồn tại độc lập ngoài các TestAttempt đã nộp.

## 3. Chuyên biệt hoá Question: MCQ / SPR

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

## 4. Sơ đồ Chen dạng text

```
   (User)────◇has-role◇────(Role)
      │
      │ owns/manages (1–N)                     ┌─────────────┐
      ▼                                        │  VocabDeck  │──◇belongs-to◇──(VocabCard)
   (Classroom)──◇has-member◇──(User: Student)  └─────────────┘        │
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
      │ labels (1–N)
      ▼
   (MistakeLabel)
```

Đọc sơ đồ: mỗi hình chữ nhật là thực thể; mỗi hình thoi là một tương tác; `position` là oval gắn vào hình thoi *contains*, không gắn vào TestSection hay Question. `deadline` tương tự là thuộc tính của quan hệ *assigned*.

Mermaid: `er/conceptual-er.mmd` chứa bản này dưới dạng `erDiagram` (Crow's foot) để vẽ nhanh bằng công cụ; riêng quan hệ *contains* có kèm thực thể liên kết `TEST_SECTION_QUESTION` với thuộc tính `position` như một association mô tả, kèm chú thích trong file — vì Crow's foot không có chỗ cho thuộc tính quan hệ. **Bản Chen ở trên là bản chính.**

## 5. Những gì cố ý không có trong ER khái niệm

Để ER này không trượt về "thiên implement" (lưu ý mục 3 của cô), cố ý **không** đưa vào:

- Tên bảng vật lý (`profiles`, `test_questions`...), cột FK, surrogate key dạng `*_id` cho bảng liên kết.
- Thuộc tính `position` gắn vào Test hay Question — nó là thuộc tính của quan hệ *contains*.
- Thực thể `Streak` / `user_streaks` — streak suy ra.
- Bảng tách 1-1 cho MCQ/SPR hay cho AttemptAnswer vì hiệu năng: chuyên biệt hoá ở mức khái niệm là đủ; tầng vật lý quyết định cách lưu (xem `03-ER-TO-RELATIONAL-FD.md`).

Quyết định implement (17 bảng, `test_questions` thay `section_id`/`position` trên `questions`, composite FK cho BR10/BR11, streak bằng truy vấn gaps-and-islands) nằm hoàn toàn ở tài liệu ánh xạ.
