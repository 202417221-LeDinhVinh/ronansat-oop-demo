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
--          :position       = 4
-- ----------------------------------------------------------------------------
INSERT INTO test_questions (test_section_id, question_id, position)
VALUES (
    '33333333-3333-3333-3333-333333333333'::uuid,  -- :test_section_id
    '44444444-4444-4444-4444-444444444445'::uuid,  -- :question_id
    4                                             -- :position
)
RETURNING test_section_id, question_id, position, created_at;
