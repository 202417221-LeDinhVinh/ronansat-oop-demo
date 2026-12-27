# Vấn đề cần Vĩnh xem

Cập nhật 27/12/2026. Mục 0 và mục 9 là mới, sau khi chạy thử ba commit của Vĩ (`c42db4f`, `26d7caf`, `ae49be7`). Các mục khác kiểm tra ngày 25/12 trên commit `1bfb42c`. File này thay cho `GUI-VINH.md` ngày 24/12.

> **Đã xử lý ngày 26/12/2026:** mục 1 (đã pull `origin/main`); mục 2 (`@types/node` `^22` + lockfile + ghi Node 22.13+ trong `README.md`/`engines` — `npm ci` sạch, `npm test` và `npm run build` đều đạt; log Vercel vẫn cần mở kiểm tra như ghi ở mục 2); mục 3 (`03-ER-TO-RELATIONAL-FD.md`: 14 bảng đạt 3NF, ba bảng giữ dư thừa có chủ đích, bỏ BCNF); mục 4 (`README.md` gốc: phân biệt migration cho DB mới/cũ; `database/README.md`: bảng file, bảng query R1.Q7–Q14, các bullet BR); mục 6 (publish guard chặn câu thiếu đáp án trong `database/schema.sql`, `database/functions-triggers/vinh_question_bank.sql`, hai migration cũ và migration mới `20261226000000_publish_guard_answer_key.sql`; thêm kiểm tra #9 trong `database/demo/verification-checks.sql`); mục 7 (banner đầu `APP-QUERY-AUDIT.md`, bảng thư mục theo môn học trong `README.md` gốc, bỏ đường dẫn máy cá nhân trong `docs/v2/SPEC.md` và guide demo); mục 8 (migration `20261226000001_long_users_classrooms.sql`). Mục 5 đã đối chiếu: bảng phân công và slide đề xuất trong `database/README.md` khớp đề xuất ở mục 5 dưới đây. Script sinh dữ liệu và seed 42 không đổi.

Long chạy thử trên PostgreSQL 18 với bộ dữ liệu nhỏ (`--users 20 --attempts-per-user 3 --seed 42`). Phần npm chạy thử trên Node 22.11, npm 10.9, ở chế độ không cài thật.

| # | Việc | Khi nào |
| --- | --- | --- |
| **0** | **Không nạp trigger khóa bài của Vĩ vào Supabase** | **Ngay bây giờ** |
| 1 | Đồng bộ lại repo trước khi làm tiếp | Trước khi commit |
| 2 | `npm install` lỗi trên máy mới, Vercel báo đỏ | Trước 28/12 |
| 3 | Tài liệu chuẩn hóa nói khác slide | Trước 28/12 |
| 4 | README còn chỗ thiếu hoặc cũ | Trước 28/12 |
| 5 | Xác nhận phân công và slide của bạn | Trước 28/12 |
| 6 | Đề có câu thiếu đáp án vẫn đăng được | Nếu kịp |
| 7 | Tài liệu còn nói về MongoDB và môn OOP | Nếu kịp |
| 8 | Trigger và function lớp học chưa có trên Supabase | Chỉ khi demo phần lớp trên Supabase |
| 9 | Hai script chưa theo kịp phần của Vĩ | Nếu kịp |

**Đừng đổi trước 28/12:** dữ liệu sinh ra và seed 42. Lý do ở [cuối file](#đừng-đổi-dữ-liệu-trước-2812).

## Trước buổi báo cáo

### 0. Không nạp trigger khóa bài của Vĩ vào Supabase

`database/functions-triggers/vi_attempts_scoring.sql` có trigger chặn mọi thay đổi trên đáp án của lượt đã nộp. App lại ghi theo thứ tự ngược: `save()` trong `SupabaseAttemptRepository.ts` (dòng 316) ghi `submitted_at` và điểm trước, sau đó mới xóa và thêm đáp án.

Long mô phỏng đúng thứ tự đó bằng SQL trên bộ nhỏ:

| | Sau khi nộp |
| --- | --- |
| Không có trigger | Điểm 1070, 98 đáp án |
| Có trigger | Điểm 1070, **0 đáp án**, lệnh thêm đáp án báo lỗi |

Ba migration trong `supabase/migrations` chưa có trigger này, nên app dựng từ ba file đó không bị ảnh hưởng. Nếu ai đó đã nạp file của Vĩ vào Supabase thì gỡ trigger trước buổi demo:

```sql
DROP TRIGGER IF EXISTS trg_lock_submitted_attempt_answers ON attempt_answers;
```

**Muốn dùng trigger với app (nếu kịp):** đổi thứ tự trong `save()`. Ghi lượt thi với `submitted_at` và điểm để trống, thay đáp án, rồi mới cập nhật `submitted_at` và điểm. Thứ tự này đã thử bằng SQL và chạy được khi có trigger. Chưa thử trong app.

### 1. Đồng bộ lại repo

Ngày 25/12 Long đã sửa lời nhắn của hai commit của mình rồi force-push. Nội dung code không đổi, nhưng mã commit đổi: `7fa553b` thành `f5f3280`, `44baf0c` thành `a50331b`. Commit của bạn không bị ảnh hưởng.

Nếu bạn đã pull trước lúc đó, `git pull` sẽ gộp hai lịch sử và hai commit cũ xuất hiện trở lại. Hãy kiểm tra trước:

```bash
git fetch origin
git status
git log origin/main..HEAD --oneline
```

- Không in ra commit nào: `git pull` như thường.
- Chỉ có `7fa553b` và `44baf0c`, và `git status` sạch: chạy `git reset --hard origin/main`.
- Có commit hoặc file sửa dở của bạn: đừng reset, nhắn Long.

### 2. `npm install` lỗi trên máy mới

Chạy trong thư mục chỉ có `package.json` và `package-lock.json`, cả `npm install` lẫn `npm ci` đều dừng:

```text
npm error code ERESOLVE
npm error Found: @types/node@20.19.33
npm error peerOptional @types/node@"^22.0.0 || >=24.0.0" from vitest@5.1.0
```

`package.json` dòng 36 ghi `"@types/node": "^20"`, còn `vitest` 5.1.0 cần từ 22 trở lên. Máy bạn đã có sẵn `node_modules` nên có thể không thấy lỗi.

**Cách sửa đã thử:** đổi thành `"@types/node": "^22"`, chạy `npm install` để cập nhật lock file, rồi commit cả hai file. Sau đó `npm ci` không còn báo lỗi. Chưa chạy `npm run build` với bản mới, bạn chạy giúp.

**Vercel:** mọi lần triển khai từ `34e3df2` (18/12) đến nay đều đỏ. Lock file ở commit đó đã có xung đột này, nên đây có thể là nguyên nhân. Long không xem được log Vercel, bạn mở log để chắc chắn. Nếu log báo thiếu biến môi trường thì thêm các biến trong `.env.example` vào phần cài đặt của Vercel.

**Phiên bản Node:** `README.md` dòng 42 ghi Node 20+, nhưng `@supabase/supabase-js` 2.121 cần từ Node 22, và `jsdom` cần từ 22.13. Nên ghi Node 22.13+ hoặc 24.

### 3. Tài liệu chuẩn hóa nói khác slide

[03-ER-TO-RELATIONAL-FD.md](03-ER-TO-RELATIONAL-FD.md) kết luận cả 17 bảng đạt 3NF. Slide 28, slide 29 và báo cáo nói 14 bảng đạt, 3 bảng còn dư thừa có chủ đích. Cô đọc cả hai sẽ hỏi.

| Bảng | Dòng trong file | Vì sao chưa đạt |
| --- | --- | --- |
| `attempt_answers` | 131–135 | `test_id` chỉ phụ thuộc `attempt_id`, một phần của khóa `(attempt_id, question_id)`: chưa đạt 2NF |
| `test_attempts` | 129 | `total_score` = `reading_score` + `math_score`: phụ thuộc bắc cầu |
| `questions` | 101 | `skill` → `domain`: cả 22 kỹ năng trong dữ liệu đều chỉ thuộc một domain |

Cần sửa ba dòng trên và phần kết luận ở dòng 177. Câu gợi ý:

> 14 bảng đạt 3NF. Ba bảng `attempt_answers`, `test_attempts`, `questions` giữ dư thừa có chủ đích.

Trong cùng file:

- Dòng 108 và 177 nhắc BCNF. Môn này không dạy BCNF, nên bỏ để khỏi bị hỏi thêm.
- Dòng 100 ghi loại câu hỏi do "CHECK + tầng ứng dụng" kiểm tra. Nay đã có trigger của bạn.

### 4. README

| File | Cần sửa |
| --- | --- |
| `README.md` dòng 47–49 | Bảo chạy hai migration, trong khi thư mục có ba. Đã thử: database mới chỉ cần file `20261222000000_otas_schema.sql` là khớp `schema.sql`. Nên ghi rõ hai file sau chỉ dành cho database cũ |
| `database/README.md` dòng 7 | Ghi "17 bảng, 3NF". Sửa cùng với mục 3 |
| `database/README.md` dòng 119–124 | Bảng query mới có R1.Q1–Q6, thiếu Q7–Q14 |
| `database/README.md` dòng 234 | Ghi loại câu hỏi do ứng dụng kiểm tra. Nay đã có trigger |
| `database/README.md` dòng 235 | Ghi BR15, BR16 là error log và BR18 là từ vựng. Danh sách mới chỉ có BR01–BR17, và app không còn dùng Mongo |

Bảng file ở đầu `database/README.md` cũng thiếu `vinh_question_bank.sql` và `r1-question-filter-index.sql`.

### 5. Xác nhận phân công và slide

- Bảng phân công và slide đề xuất nằm trong [database/README.md](../../database/README.md#phân-công-nhóm-08). Slide đề xuất cho bạn: 2–6, 8, 14–15, 22, 24 (hai dòng cuối), 25.
- Slide và báo cáo nằm trong [docs/final-report](../final-report/README.md). File PPTX có sẵn ghi chú nói cho từng slide.
- Bạn chạy demo app ở slide 25. Nhớ chạy thử từ đầu đến cuối trên đúng máy sẽ mang đi.

## Nếu kịp

### 6. Đề có câu thiếu đáp án vẫn đăng được

BR07 ghi khóa chính của `question_correct_options` ép mỗi MCQ có **đúng một** đáp án. Khóa chính chỉ bảo đảm **không quá một**. Long xóa đáp án của một câu MCQ rồi đăng lại đề, database vẫn cho qua.

**Cách sửa đã thử:** thêm đoạn này vào `ensure_test_publishable()`, ngay sau hai kiểm tra đang có.

```sql
        IF EXISTS (
            SELECT 1
            FROM test_questions tq
            JOIN test_sections ts ON ts.id = tq.test_section_id
            JOIN questions q ON q.id = tq.question_id
            WHERE ts.test_id = NEW.id
              AND NOT EXISTS (SELECT 1 FROM question_correct_options c WHERE c.question_id = q.id)
              AND NOT EXISTS (SELECT 1 FROM question_spr_accepted_answers a WHERE a.question_id = q.id)
        ) THEN
            RAISE EXCEPTION 'cannot publish test %: a question has no answer key', NEW.id
                USING ERRCODE = 'check_violation';
        END IF;
```

Kết quả: hai đề mẫu vẫn đăng được, đề có câu MCQ hoặc SPR thiếu đáp án thì bị chặn, và `verification-checks.sql` vẫn đạt.

Function này nằm ở ba nơi: `database/schema.sql`, `database/functions-triggers/vinh_question_bank.sql` và migration. Sửa thì sửa cả ba (trên Supabase là thêm một migration mới). Sửa xong báo Long, vì báo cáo đang ghi đây là chỗ database chưa kiểm tra.

Nếu không sửa code thì sửa câu chữ của BR07 thành "không quá một đáp án đúng".

### 7. Tài liệu còn nói về MongoDB và môn OOP

- [APP-QUERY-AUDIT.md](APP-QUERY-AUDIT.md) mô tả app dùng Mongo và dẫn tới các file `Mongo*Repository.ts` đã xóa ở commit `ee2aeae`. Nên thêm một dòng đầu file nói đây là bản ghi trước khi chuyển sang Supabase.
- `docs/v2`, `docs/v3` và `slides/` là tài liệu của môn OOP. `docs/v3/TEAM-SPLIT-5-MEMBERS.md` còn chia việc cho 5 người, dễ nhầm với nhóm 3 người của môn này. Nên ghi rõ trong `README.md` thư mục nào thuộc môn nào.
- `docs/v2/SPEC.md` (dòng 4, 10, 11, 138) và `slides/vinh-presentation/DEMO-AND-SPEECH-GUIDE.md` (dòng 90) còn đường dẫn trên máy cá nhân.

### 8. Trigger và function lớp học trên Supabase

`supabase/migrations` chưa có `trg_teacher_groups_role` và `get_teacher_class_analytics`. Nhóm định demo phần lớp học bằng `psql` trên database local, nên không bắt buộc. Nếu muốn chạy trên Supabase thì chép `database/functions-triggers/long_users_classrooms.sql` thành một migration mới.

### 9. Hai script chưa theo kịp phần của Vĩ

**`scripts/generate-large-dataset.ts` không ghi `mode`.** Mọi lượt đều nhận giá trị mặc định `full_length`, kể cả 3.263 lượt chỉ thi một module ở bộ lớn. R2.Q4 bản mới đọc `mode`, nên vẫn chấm sai các lượt đó.

Cách sửa đã thử trên một bản sao: thêm ba cột sau vào cả ba chỗ `tables.test_attempts.push`, không gọi thêm `rand()`.

```ts
mode: sectional ? "sectional" : "full_length",
sectional_section_name: sectionalSection,
sectional_module_number: sectionalModule, // gán bằng moduleNumber khi sectional
```

Hai lượt mẫu ở dòng 417 và 427 ghi `"full_length"`, `null`, `null`. Kết quả trên bộ nhỏ: phần dữ liệu còn lại giống hệt bản cũ, cả hai file kiểm tra đều đạt. Trên bộ lớn, Long điền `mode` bằng SQL rồi chấm lại thì cả 16.087 lượt đều khớp điểm đã lưu.

Nếu sửa trước buổi báo cáo thì báo Long, vì slide 16 và báo cáo mục 4.3 đang ghi hạn chế này.

**`scripts/build-demo-database.ts` chưa nạp `vi_attempts_scoring.sql`.** Database dựng bằng script này chỉ có 6 trigger, trong khi slide ghi 8. Thêm một lệnh `runPsql` ngay sau file của Long, tức là sau khi nạp dữ liệu. Đã thử nạp theo thứ tự đó: `verification-checks.sql` và `long-verification-checks.sql` vẫn đạt.

## Đừng đổi dữ liệu trước 28/12

Slide và báo cáo dẫn số liệu lấy từ script sinh dữ liệu hiện tại với seed 42. Thêm ba cột ở mục 9 thì các số này không đổi. Đổi phần khác của script thì chúng sai theo:

- bộ lớn có 1.452.859 câu trả lời và 3.894 lớp;
- lớp `Local Class 1` có 9 học sinh, 3 bạn chưa nộp, tỉ lệ đúng hạn 0,1111;
- thời gian đo index ở slide 24, 31.

Hạn chế đã biết là lớp trong bộ lớn quá nhỏ, trung bình 1,9 học sinh. Để sau buổi báo cáo hãy sửa.

## Đã kiểm tra lại, không còn lỗi

| Vấn đề trong `GUI-VINH.md` cũ | Kết quả ngày 25/12 |
| --- | --- |
| Thời gian bị ngược, streak luôn bằng 0 | `verification-checks.sql` đạt. Bài nộp mới nhất là 27/12/2026 |
| Chỉ có một lớp, người giao đề là admin | Có 2 lớp của 2 giáo viên. Người giao đề luôn là chủ lớp |
| Không có đề `draft`, `archived` | Có đủ cả hai |
| Chạy nguyên file query thì lỗi | Cả bốn file R1–R4 chạy hết, không lỗi |
| Database không chặn sai loại câu hỏi | Thử lại cả ba thao tác sai, trigger đều chặn |
| Thiếu phạm vi Public/Private | Đã có cột `visibility` |
| Script lỗi khi sinh bộ lớn | Script đã ghi SQL theo từng phần và bỏ JSON ở bộ lớn (chỉ đọc code, chưa chạy lại bộ lớn) |
| Ba migration có khớp `schema.sql` không | Khớp hoàn toàn khi so hai schema bằng `pg_dump` |
