-- ============================================================================
-- Vinh (Group 08): question-bank indexes + publish guard for tests.
-- File riêng của Vĩnh theo quy ước nhóm (mỗi người một file function/trigger).
-- Nội dung tương đương đã nằm trong database/schema.sql (bản dựng từ đầu)
-- và supabase/migrations/20261222000002_vinh_question_bank.sql (áp lên DB cũ).
-- ============================================================================

-- Index phục vụ R1.Q7 (lọc questions theo skill / difficulty / type / domain).
CREATE INDEX IF NOT EXISTS idx_questions_skill_difficulty_type
    ON questions (skill, difficulty, question_type);
CREATE INDEX IF NOT EXISTS idx_questions_domain_skill
    ON questions (domain, skill);
CREATE INDEX IF NOT EXISTS idx_questions_type_difficulty
    ON questions (question_type, difficulty);

-- Publish guard: không cho chuyển tests.status sang 'published' khi đề
-- chưa có module nào, chưa có câu nào được liên kết vào module, hoặc có
-- câu chưa có đáp án (MCQ thiếu correct option, SPR thiếu accepted answer)
-- — trước đây một đề rỗng hay một câu thiếu đáp án vẫn đăng được. Trigger
-- chỉ chặn chiều trở thành published; insert thẳng 'published' (seed)
-- không qua trigger này.
CREATE OR REPLACE FUNCTION ensure_test_publishable()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.status = 'published' AND OLD.status <> 'published' THEN
        IF NOT EXISTS (SELECT 1 FROM test_sections WHERE test_id = NEW.id) THEN
            RAISE EXCEPTION 'cannot publish test %: it has no sections/modules', NEW.id
                USING ERRCODE = 'check_violation';
        END IF;
        IF NOT EXISTS (
            SELECT 1
            FROM test_questions tq
            JOIN test_sections ts ON ts.id = tq.test_section_id
            WHERE ts.test_id = NEW.id
        ) THEN
            RAISE EXCEPTION 'cannot publish test %: no question is linked to its sections', NEW.id
                USING ERRCODE = 'check_violation';
        END IF;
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
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_tests_publish_guard ON tests;
CREATE TRIGGER trg_tests_publish_guard
    BEFORE UPDATE OF status ON tests
    FOR EACH ROW EXECUTE FUNCTION ensure_test_publishable();
