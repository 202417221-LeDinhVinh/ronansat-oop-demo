-- Migration 20261226000000: publish guard chặn đề có câu thiếu đáp án.
-- Cho database đã áp 20261222000000/20261222000002: CREATE OR REPLACE bản
-- ensure_test_publishable() mới nhất (khớp database/schema.sql và
-- database/functions-triggers/vinh_question_bank.sql). Idempotent.
-- Kiểm tra thêm: khi chuyển draft -> published, mọi câu trong đề phải có
-- đáp án — MCQ có correct option (PK chặn quá một), SPR có ít nhất một
-- accepted answer. Trước đây khóa chính chỉ chặn quá một, nên câu thiếu
-- đáp án vẫn đăng được.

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
