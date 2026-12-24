-- Migration 20261222000001: tests.visibility (BR07 cu) + trigger chan sai loai cau hoi.
-- Idempotent: ADD COLUMN IF NOT EXISTS / CREATE OR REPLACE / DROP TRIGGER IF EXISTS.
-- Apply after 20261222000000_otas_schema.sql via Supabase SQL Editor or psql SUPABASE_DB_URL.

ALTER TABLE tests
    ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'public'
        CHECK (visibility IN ('public', 'private'));

CREATE OR REPLACE FUNCTION enforce_question_type_consistency()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    qtype text;
BEGIN
    SELECT question_type INTO qtype FROM questions WHERE id = NEW.question_id;
    IF qtype IS NULL THEN
        RAISE EXCEPTION 'question % does not exist', NEW.question_id
            USING ERRCODE = 'foreign_key_violation';
    END IF;

    IF TG_TABLE_NAME = 'attempt_answers' THEN
        IF qtype = 'MCQ' AND NEW.text_answer IS NOT NULL THEN
            RAISE EXCEPTION 'MCQ question % cannot accept text_answer', NEW.question_id
                USING ERRCODE = 'check_violation';
        END IF;
        IF qtype = 'SPR' AND NEW.selected_option_id IS NOT NULL THEN
            RAISE EXCEPTION 'SPR question % cannot accept selected_option_id', NEW.question_id
                USING ERRCODE = 'check_violation';
        END IF;
    ELSIF TG_TABLE_NAME IN ('question_options', 'question_correct_options') THEN
        IF qtype <> 'MCQ' THEN
            RAISE EXCEPTION '% only allowed for MCQ questions (question % is %)',
                TG_TABLE_NAME, NEW.question_id, qtype
                USING ERRCODE = 'check_violation';
        END IF;
    ELSIF TG_TABLE_NAME = 'question_spr_accepted_answers' THEN
        IF qtype <> 'SPR' THEN
            RAISE EXCEPTION 'question_spr_accepted_answers only allowed for SPR questions (question % is %)',
                NEW.question_id, qtype
                USING ERRCODE = 'check_violation';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_attempt_answers_question_type ON attempt_answers;
CREATE TRIGGER trg_attempt_answers_question_type
    BEFORE INSERT OR UPDATE ON attempt_answers
    FOR EACH ROW EXECUTE FUNCTION enforce_question_type_consistency();

DROP TRIGGER IF EXISTS trg_question_options_type ON question_options;
CREATE TRIGGER trg_question_options_type
    BEFORE INSERT ON question_options
    FOR EACH ROW EXECUTE FUNCTION enforce_question_type_consistency();

DROP TRIGGER IF EXISTS trg_question_correct_options_type ON question_correct_options;
CREATE TRIGGER trg_question_correct_options_type
    BEFORE INSERT ON question_correct_options
    FOR EACH ROW EXECUTE FUNCTION enforce_question_type_consistency();

DROP TRIGGER IF EXISTS trg_spr_answers_type ON question_spr_accepted_answers;
CREATE TRIGGER trg_spr_answers_type
    BEFORE INSERT ON question_spr_accepted_answers
    FOR EACH ROW EXECUTE FUNCTION enforce_question_type_consistency();
