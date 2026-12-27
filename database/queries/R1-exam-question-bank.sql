-- ============================================================================
-- R1 - Exam & Question Bank (thuần SQL, tự chứa, không ORM/view/function tự tạo)
-- ============================================================================
-- Quy ước tham số: mỗi query dùng LITERAL mẫu dạng UUID tuần tự
-- (1111…, 2222…, …) kèm chú thích tên tham số ngay tại chỗ. Khi chạy thật,
-- thay literal bằng giá trị của tham số đó (vd :test_id, :test_section_id…).
-- Chạy bằng psql:  psql -d <db> -f database/queries/R1-exam-question-bank.sql
-- ============================================================================

-- ----------------------------------------------------------------------------
-- R1.Q1 | BR-EXAM-01 | Danh sách test đã publish kèm sections và số câu/module
-- Tham số: không có (toàn bộ tests có status = 'published').
-- ----------------------------------------------------------------------------
SELECT
    t.id                AS test_id,
    t.title,
    t.status,
    t.created_at,
    ts.id               AS test_section_id,
    ts.section_name,
    ts.module_number,
    ts.time_limit_minutes,
    COUNT(tq.question_id) AS question_count
FROM tests t
LEFT JOIN test_sections ts ON ts.test_id = t.id
LEFT JOIN test_questions tq ON tq.test_section_id = ts.id
WHERE t.status = 'published'
GROUP BY t.id, ts.id
ORDER BY t.title, ts.section_name, ts.module_number;

-- ----------------------------------------------------------------------------
-- R1.Q2 | BR-EXAM-02 | Lấy một module gồm questions sắp theo position
-- Phân biệt MCQ/SPR bằng cột question_type + answer_input_kind.
-- Tham số: :test_section_id = '33333333-3333-3333-3333-333333333333'
-- ----------------------------------------------------------------------------
SELECT
    tq.position,
    q.id            AS question_id,
    q.question_type,
    CASE q.question_type
        WHEN 'MCQ' THEN 'multiple_choice'
        WHEN 'SPR' THEN 'student_produced_response'
    END             AS answer_input_kind,
    q.question_text,
    q.passage,
    q.difficulty,
    q.points,
    q.domain,
    q.skill
FROM test_questions tq
JOIN test_sections ts ON ts.id = tq.test_section_id
JOIN questions q      ON q.id = tq.question_id
WHERE ts.id = '33333333-3333-3333-3333-333333333333'::uuid  -- :test_section_id
ORDER BY tq.position;

-- ----------------------------------------------------------------------------
-- R1.Q3 | BR-EXAM-03 | Choices + đáp án đúng của một MCQ.
-- Khi :exam_mode = TRUE (đang thi) KHÔNG được lộ đáp án đúng: cột is_correct
-- trả NULL và đáp án đúng không được JOIN vào. Khi FALSE (review) mới hiện
-- true/false. Hai nhánh thể hiện bằng CASE trong cùng một câu SELECT.
-- Tham số: :question_id = '44444444-4444-4444-4444-444444444444'
--          :exam_mode   = TRUE (đổi thành FALSE để xem đáp án khi review)
-- ----------------------------------------------------------------------------
WITH params AS (
    SELECT TRUE AS exam_mode  -- :exam_mode
)
SELECT
    q.id            AS question_id,
    qo.option_code,
    qo.option_text,
    qo.display_order,
    CASE
        WHEN p.exam_mode            THEN NULL  -- đang thi: không lộ đáp án
        WHEN qo.id = qco.option_id THEN TRUE
        ELSE FALSE
    END             AS is_correct
FROM params p
CROSS JOIN questions q
JOIN question_options qo ON qo.question_id = q.id
LEFT JOIN question_correct_options qco
       ON qco.question_id = q.id
      AND NOT p.exam_mode  -- chỉ JOIN bảng đáp án khi KHÔNG phải exam mode
WHERE q.id = '44444444-4444-4444-4444-444444444444'::uuid  -- :question_id
  AND q.question_type = 'MCQ'
ORDER BY qo.display_order, qo.option_code;

-- ----------------------------------------------------------------------------
-- R1.Q4 | BR-EXAM-04 | Các đáp án được chấp nhận của một câu SPR
-- Tham số: :question_id = '44444444-4444-4444-4444-444444444446'
-- ----------------------------------------------------------------------------
SELECT
    q.id                AS question_id,
    s.accepted_answer,
    s.created_at
FROM questions q
JOIN question_spr_accepted_answers s ON s.question_id = q.id
WHERE q.id = '44444444-4444-4444-4444-444444444446'::uuid  -- :question_id
  AND q.question_type = 'SPR'
ORDER BY s.accepted_answer;

-- ----------------------------------------------------------------------------
-- R1.Q5 | BR-EXAM-05 | Đổi position hai câu trong một module.
-- Đây chính là kịch bản "đổi position có thành test mới không": KHÔNG.
-- Thứ tự chỉ là thuộc tính của lần xuất hiện trong test_questions nên chỉ
-- UPDATE test_questions.position - không tạo test/section mới, không sửa
-- questions.
--
-- Vì sao không dùng một UPDATE...CASE trơn: ràng buộc
-- UQ(test_section_id, position) được kiểm tra ngay (ràng buộc không khai
-- DEFERRABLE), nên cập nhật thẳng câu A sang position đang bị câu B giữ sẽ
-- vi phạm unique giữa chừng dù cuối câu lệnh hai giá trị hoán đổi cho nhau.
-- Ràng buộc CHECK position > 0 cũng cấm "tạm thời đặt position âm".
-- Cách an toàn đã chọn (giữ nguyên schema): một TRANSACTION gồm
--   (1) đẩy cả hai câu lên vùng position = position + (MAX(position)+1)
--       của chính module đó - các giá trị mới đều > mọi position hiện có,
--       luôn phân biệt nhau và không đụng câu thứ ba;
--   (2) một UPDATE...CASE duy nhất gán chéo hai position gốc (lúc này các
--       position đích đã trống tuyệt đối) - nhận diện câu bằng question_id
--       (PK ổn định, không đổi theo position) kèm position gốc kỳ vọng
--       để tránh hoán đổi nhầm nếu dữ liệu đã thay đổi giữa chừng.
-- Mọi bước nằm trong một transaction: lỗi ở bất kỳ bước nào đều rollback.
--
-- Tham số: :test_section_id   = '33333333-3333-3333-3333-333333333333'
--          :question_a_id    = '44444444-4444-4444-4444-444444444444' (câu ở vị trí 1)
--          :question_a_position = 1
--          :question_b_id    = '44444444-4444-4444-4444-444444444446' (câu ở vị trí 2)
--          :question_b_position = 2
-- ----------------------------------------------------------------------------
BEGIN;

-- Bước 1: tạm đẩy hai câu lên trên mọi position hiện có trong module.
UPDATE test_questions tq
SET position = tq.position + (
        SELECT COALESCE(MAX(tq2.position), 0) + 1
        FROM test_questions tq2
        WHERE tq2.test_section_id = tq.test_section_id
    )
WHERE tq.test_section_id = '33333333-3333-3333-3333-333333333333'::uuid  -- :test_section_id
  AND (
        (tq.question_id = '44444444-4444-4444-4444-444444444444'::uuid  -- :question_a_id
         AND tq.position = 1)                                        -- :question_a_position
     OR (tq.question_id = '44444444-4444-4444-4444-444444444446'::uuid  -- :question_b_id
         AND tq.position = 2)                                        -- :question_b_position
      );

-- Bước 2: một UPDATE...CASE duy nhất hoán đổi hai position gốc.
UPDATE test_questions tq
SET position = CASE tq.question_id
        WHEN '44444444-4444-4444-4444-444444444444'::uuid THEN 2  -- :question_b_position
        WHEN '44444444-4444-4444-4444-444444444446'::uuid THEN 1  -- :question_a_position
    END
WHERE tq.test_section_id = '33333333-3333-3333-3333-333333333333'::uuid  -- :test_section_id
  AND tq.question_id IN (
        '44444444-4444-4444-4444-444444444444'::uuid,  -- :question_a_id
        '44444444-4444-4444-4444-444444444446'::uuid   -- :question_b_id
      )
RETURNING tq.test_section_id, tq.question_id, tq.position;

COMMIT;

-- ----------------------------------------------------------------------------
-- R1.Q6 | BR-EXAM-06 | Thêm một question (đã có trong ngân hàng) vào module
-- tại position cho trước. Position đích phải đang trống (UQ
-- (test_section_id, position)) - muốn nối cuối module, dùng
-- (SELECT COALESCE(MAX(position),0)+1 ...) làm giá trị position.
-- Tham số: :test_section_id = '33333333-3333-3333-3333-333333333333'
--          :question_id    = '44444444-4444-4444-4444-444444444445'
--          :position       = 28 (position trống tiếp theo: section mẫu
--          333...333 có 27 câu ở position 1..27, nối cuối bằng MAX+1 = 28)
-- ----------------------------------------------------------------------------
INSERT INTO test_questions (test_section_id, question_id, position)
VALUES (
    '33333333-3333-3333-3333-333333333333'::uuid,  -- :test_section_id
    '44444444-4444-4444-4444-444444444445'::uuid,  -- :question_id
    28                                            -- :position
)
RETURNING test_section_id, question_id, position, created_at;

-- ----------------------------------------------------------------------------
-- R1.Q7 | BR-EXAM-07 | Lọc câu hỏi theo kỹ năng, độ khó và loại câu
-- (điểm đo index: xem benchmarks/r1-question-filter-index.sql)
-- Tham số: :domain     = 'Algebra'
--          :skill      = 'Linear equations in one variable'
--          :difficulty = 'easy'
--          :type       = 'MCQ'
-- ----------------------------------------------------------------------------
SELECT id, question_type, difficulty, domain, skill, points,
       LEFT(question_text, 80) AS question_text_preview
FROM questions
WHERE domain = 'Algebra'                                   -- :domain
  AND skill = 'Linear equations in one variable'           -- :skill
  AND difficulty = 'easy'                                  -- :difficulty
  AND question_type = 'MCQ'                                -- :type
ORDER BY created_at DESC, id
LIMIT 20;

-- ----------------------------------------------------------------------------
-- R1.Q8 | BR-EXAM-08 | Tạo đề mới ở trạng thái draft (chưa đăng)
-- Tham số: :test_id  = '22222222-2222-2222-2222-222222222223'
--          :owner_id = '77777777-7777-7777-7777-777777777777' (giáo viên)
-- ----------------------------------------------------------------------------
INSERT INTO tests (id, title, description, owner_user_id, status, visibility)
VALUES (
    '22222222-2222-2222-2222-222222222223'::uuid,  -- :test_id
    'Demo Test Created By R1.Q8',
    'Created by the R1.Q8-Q14 demo flow; published by R1.Q13.',
    '77777777-7777-7777-7777-777777777777'::uuid,  -- :owner_id
    'draft',
    'public'
)
RETURNING id, title, status, visibility, created_at;

-- ----------------------------------------------------------------------------
-- R1.Q9 | BR-EXAM-09 | Tạo một module (section) cho đề vừa tạo
-- Tham số: :section_id = '33333333-3333-3333-3333-333333333334'
--          :test_id    = '22222222-2222-2222-2222-222222222223'
-- ----------------------------------------------------------------------------
INSERT INTO test_sections (id, test_id, section_name, module_number, time_limit_minutes)
VALUES (
    '33333333-3333-3333-3333-333333333334'::uuid,  -- :section_id
    '22222222-2222-2222-2222-222222222223'::uuid,  -- :test_id
    'MATH',
    1,
    35
)
RETURNING id, test_id, section_name, module_number, time_limit_minutes;

-- ----------------------------------------------------------------------------
-- R1.Q10 | BR-EXAM-10 | Thêm câu MCQ mới vào ngân hàng (câu + 4 lựa chọn
-- + đáp án đúng) trong một transaction. Đáp án đúng là lựa chọn B
-- (888...890) — composite FK ép option phải thuộc chính câu này.
-- Tham số: :question_id = '44444444-4444-4444-4444-444444444447'
--          options      = 888...889 (A), 888...890 (B, đúng), 891 (C), 892 (D)
-- ----------------------------------------------------------------------------
BEGIN;
INSERT INTO questions (id, question_type, question_text, passage, explanation,
                       difficulty, points, domain, skill)
VALUES (
    '44444444-4444-4444-4444-444444444447'::uuid,  -- :question_id
    'MCQ',
    'Demo MCQ: solve 2x = 14 for x.',
    NULL,
    'Divide both sides by 2: x = 7.',
    'easy',
    1,
    'Algebra',
    'Linear equations in one variable'
);
INSERT INTO question_options (id, question_id, option_code, option_text, display_order)
VALUES
    ('88888888-8888-8888-8888-888888888889'::uuid,
     '44444444-4444-4444-4444-444444444447'::uuid, 'A', '5', 1),
    ('88888888-8888-8888-8888-888888888890'::uuid,
     '44444444-4444-4444-4444-444444444447'::uuid, 'B', '7', 2),
    ('88888888-8888-8888-8888-888888888891'::uuid,
     '44444444-4444-4444-4444-444444444447'::uuid, 'C', '9', 3),
    ('88888888-8888-8888-8888-888888888892'::uuid,
     '44444444-4444-4444-4444-444444444447'::uuid, 'D', '12', 4);
INSERT INTO question_correct_options (question_id, option_id)
VALUES (
    '44444444-4444-4444-4444-444444444447'::uuid,
    '88888888-8888-8888-8888-888888888890'::uuid   -- đáp án đúng: B (7)
);
COMMIT;

-- ----------------------------------------------------------------------------
-- R1.Q11 | BR-EXAM-11 | Thêm câu SPR mới vào ngân hàng (câu + các dạng
-- chấp nhận tương đương theo giá trị số) trong một transaction.
-- Tham số: :question_id = '44444444-4444-4444-4444-444444444448'
-- ----------------------------------------------------------------------------
BEGIN;
INSERT INTO questions (id, question_type, question_text, passage, explanation,
                       difficulty, points, domain, skill)
VALUES (
    '44444444-4444-4444-4444-444444444448'::uuid,  -- :question_id
    'SPR',
    'Demo SPR: enter the value of x where 3x = 21.',
    NULL,
    'x = 21 / 3 = 7.',
    'easy',
    1,
    'Algebra',
    'Linear equations in one variable'
);
INSERT INTO question_spr_accepted_answers (question_id, accepted_answer)
VALUES
    ('44444444-4444-4444-4444-444444444448'::uuid, '7'),
    ('44444444-4444-4444-4444-444444444448'::uuid, '7.0'),
    ('44444444-4444-4444-4444-444444444448'::uuid, '14/2');
COMMIT;

-- ----------------------------------------------------------------------------
-- R1.Q12 | BR-EXAM-12 | Đưa hai câu vừa tạo vào module mới (position 1, 2)
-- Tham số: :section_id  = '33333333-3333-3333-3333-333333333334'
--          :mcq_id      = '44444444-4444-4444-4444-444444444447'
--          :spr_id      = '44444444-4444-4444-4444-444444444448'
-- ----------------------------------------------------------------------------
INSERT INTO test_questions (test_section_id, question_id, position)
VALUES
    ('33333333-3333-3333-3333-333333333334'::uuid,
     '44444444-4444-4444-4444-444444444447'::uuid, 1),
    ('33333333-3333-3333-3333-333333333334'::uuid,
     '44444444-4444-4444-4444-444444444448'::uuid, 2)
RETURNING test_section_id, question_id, position;

-- ----------------------------------------------------------------------------
-- R1.Q13 | BR-EXAM-13 | Đăng đề: draft -> published.
-- Trigger trg_tests_publish_guard (functions-triggers/vinh_question_bank.sql)
-- chặn đăng khi đề chưa có module, chưa có câu nào trong module, hoặc có
-- câu chưa có đáp án (MCQ thiếu correct option, SPR thiếu accepted answer).
-- Tham số: :test_id = '22222222-2222-2222-2222-222222222223'
-- ----------------------------------------------------------------------------
UPDATE tests
SET status = 'published',
    updated_at = now()
WHERE id = '22222222-2222-2222-2222-222222222223'::uuid  -- :test_id
  AND status = 'draft'
RETURNING id, title, status, visibility;

-- ----------------------------------------------------------------------------
-- R1.Q14 | BR-EXAM-14 | Lưu trữ đề: published -> archived (đề biến mất khỏi
-- thư viện luyện tập; lịch sử attempt vẫn giữ nhờ RESTRICT ở test_attempts).
-- Tham số: :test_id = '22222222-2222-2222-2222-222222222223'
-- ----------------------------------------------------------------------------
UPDATE tests
SET status = 'archived',
    updated_at = now()
WHERE id = '22222222-2222-2222-2222-222222222223'::uuid  -- :test_id
  AND status = 'published'
RETURNING id, title, status, visibility;
