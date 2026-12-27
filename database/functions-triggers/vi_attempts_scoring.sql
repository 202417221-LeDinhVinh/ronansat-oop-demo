-- 1. Index cho cham diem (R2.Q4), thong ke (R2.Q6) va leaderboard
CREATE INDEX IF NOT EXISTS idx_attempt_answers_attempt_correct
    ON attempt_answers (attempt_id, is_correct);

-- Partial index: chi danh index cho cac luot thi da nop bai
CREATE INDEX IF NOT EXISTS idx_test_attempts_test_submitted
    ON test_attempts (test_id, submitted_at)
    WHERE submitted_at IS NOT NULL;

-- 2. View bang xep hang hoc sinh (tinh streak tu submitted_at, dung DENSE_RANK)
CREATE OR REPLACE VIEW v_student_leaderboard AS
-- Loc danh sach tai khoan co role student
WITH students AS (
    SELECT p.id AS user_id, p.username, p.display_name
    FROM profiles p
    JOIN user_roles ur ON ur.user_id = p.id
    JOIN roles r       ON r.id = ur.role_id AND r.name = 'student'
),
-- Tinh diem cao nhat va tong so luot da nop cua moi hoc sinh
attempt_stats AS (
    SELECT
        ta.user_id,
        MAX(ta.total_score) AS best_score,
        COUNT(*) FILTER (WHERE ta.submitted_at IS NOT NULL) AS completed_attempts
    FROM test_attempts ta
    JOIN students s ON s.user_id = ta.user_id
    GROUP BY ta.user_id
),
-- Lay cac ngay da nop bai khong trung nhau (theo gio UTC)
distinct_days AS (
    SELECT DISTINCT ta.user_id, (ta.submitted_at AT TIME ZONE 'UTC')::date AS day
    FROM test_attempts ta
    JOIN students s ON s.user_id = ta.user_id
    WHERE ta.submitted_at IS NOT NULL
),
-- Gaps-and-islands: ngay lien tiep tru ROW_NUMBER() se cho cung island_key
islands AS (
    SELECT
        user_id,
        day,
        day - (ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY day))::int AS island_key
    FROM distinct_days
),
-- Dem do dai tung chuoi ngay lien tiep va ngay ket thuc chuoi
runs AS (
    SELECT
        user_id,
        island_key,
        COUNT(*) AS run_length,
        MAX(day) AS run_end_day
    FROM islands
    GROUP BY user_id, island_key
),
-- Tim ngay nop bai gan nhat cua tung hoc sinh
last_day AS (
    SELECT user_id, MAX(day) AS max_day
    FROM distinct_days
    GROUP BY user_id
),
-- Chi tinh chuoi hien tai neu ngay nop cuoi la hom nay hoac hom qua
current_streak_per_user AS (
    SELECT r.user_id, r.run_length AS current_streak_days
    FROM runs r
    JOIN last_day ld
      ON ld.user_id = r.user_id AND r.run_end_day = ld.max_day
    WHERE ld.max_day >= (now() AT TIME ZONE 'UTC')::date - 1
),
-- LEFT JOIN tu students de hoc sinh chua thi bai nao van hien (mac dinh 0)
base AS (
    SELECT
        s.user_id,
        s.username,
        s.display_name,
        a.best_score,
        COALESCE(cs.current_streak_days, 0) AS current_streak_days,
        COALESCE(a.completed_attempts, 0)   AS completed_attempts
    FROM students s
    LEFT JOIN attempt_stats a            ON a.user_id = s.user_id
    LEFT JOIN current_streak_per_user cs ON cs.user_id = s.user_id
)
-- Xep hang uu tien: diem cao nhat -> streak -> so bai da nop (dong hang 1,1,2)
SELECT
    user_id,
    username,
    display_name,
    best_score,
    current_streak_days,
    completed_attempts,
    DENSE_RANK() OVER (
        ORDER BY best_score DESC NULLS LAST,
                 current_streak_days DESC,
                 completed_attempts DESC
    ) AS rank
FROM base;

-- 3. Function quy doi so cau dung sang diem SAT (thang 200-800, lam tron chuc)
CREATE OR REPLACE FUNCTION calc_sat_scaled_score(p_correct int, p_total int)
RETURNS int
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
    -- Tranh chia cho 0
    IF p_total IS NULL OR p_total <= 0 THEN
        RETURN NULL;
    END IF;
    -- Cong thuc 200 + 600*(dung/tong), lam tron hang chuc va kep trong [200, 800]
    RETURN LEAST(
        800,
        GREATEST(
            200,
            (ROUND((200 + 600.0 * COALESCE(p_correct, 0) / p_total) / 10.0) * 10)::int
        )
    );
END;
$$;

-- 4. Procedure nop bai va cham diem 1 luot thi (goi bang CALL)
CREATE OR REPLACE PROCEDURE submit_and_grade_attempt(p_attempt_id uuid)
LANGUAGE plpgsql
AS $$
DECLARE
    v_test_id       uuid;
    v_submitted_at  timestamptz;
    v_mode          text;
    v_sec_name      text;
    v_sec_mod       int;
    v_reading_score int;
    v_math_score    int;
    v_total_score   int;
BEGIN
    -- Lay thong tin luot thi vao cac bien tam
    SELECT test_id, submitted_at, mode, sectional_section_name, sectional_module_number
    INTO v_test_id, v_submitted_at, v_mode, v_sec_name, v_sec_mod
    FROM test_attempts
    WHERE id = p_attempt_id;

    -- Bao loi neu khong tim thay luot thi hoac da nop roi (chan nop trung)
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Attempt % does not exist', p_attempt_id
            USING ERRCODE = 'no_data_found';
    END IF;

    IF v_submitted_at IS NOT NULL THEN
        RAISE EXCEPTION 'Attempt % was already submitted at %', p_attempt_id, v_submitted_at
            USING ERRCODE = 'check_violation';
    END IF;

    -- Cham cau trac nghiem MCQ: so dap an chon voi question_correct_options
    UPDATE attempt_answers aa
    SET is_correct = (aa.selected_option_id = qco.option_id)
    FROM questions q
    JOIN question_correct_options qco ON qco.question_id = q.id
    WHERE aa.attempt_id = p_attempt_id
      AND aa.question_id = q.id
      AND q.question_type = 'MCQ'
      AND aa.selected_option_id IS NOT NULL;

    -- Cham cau dien so SPR: doi ca phan so (a/b) va thap phan ve numeric de so sanh
    UPDATE attempt_answers aa
    SET is_correct = EXISTS (
            SELECT 1
            FROM question_spr_accepted_answers s
            WHERE s.question_id = aa.question_id
              AND (
                CASE
                    WHEN TRIM(s.accepted_answer) ~ '^[+-]?[0-9]+/[+-]?[0-9]+$' THEN
                        CASE WHEN SPLIT_PART(TRIM(s.accepted_answer), '/', 2)::numeric <> 0
                             THEN SPLIT_PART(TRIM(s.accepted_answer), '/', 1)::numeric
                                / SPLIT_PART(TRIM(s.accepted_answer), '/', 2)::numeric
                        END
                    WHEN TRIM(s.accepted_answer) ~ '^[+-]?([0-9]+(\.[0-9]*)?|\.[0-9]+)$'
                        THEN TRIM(s.accepted_answer)::numeric
                END
              ) = (
                CASE
                    WHEN TRIM(aa.text_answer) ~ '^[+-]?[0-9]+/[+-]?[0-9]+$' THEN
                        CASE WHEN SPLIT_PART(TRIM(aa.text_answer), '/', 2)::numeric <> 0
                             THEN SPLIT_PART(TRIM(aa.text_answer), '/', 1)::numeric
                                / SPLIT_PART(TRIM(aa.text_answer), '/', 2)::numeric
                        END
                    WHEN TRIM(aa.text_answer) ~ '^[+-]?([0-9]+(\.[0-9]*)?|\.[0-9]+)$'
                        THEN TRIM(aa.text_answer)::numeric
                END
              )
        )
    FROM questions q
    WHERE aa.attempt_id = p_attempt_id
      AND aa.question_id = q.id
      AND q.question_type = 'SPR'
      AND aa.text_answer IS NOT NULL;

    -- Dem tong so cau va so cau dung theo tung mon (loc theo mode full_length / sectional)
    WITH per_section AS (
        SELECT
            ts.section_name,
            COUNT(tq.question_id)::int                 AS total_q,
            COUNT(*) FILTER (WHERE aa.is_correct)::int AS correct_q
        FROM test_sections ts
        JOIN test_questions tq ON tq.test_section_id = ts.id
        LEFT JOIN attempt_answers aa
               ON aa.attempt_id = p_attempt_id
              AND aa.test_id = ts.test_id
              AND aa.test_section_id = ts.id
              AND aa.question_id = tq.question_id
        WHERE ts.test_id = v_test_id
          AND (
              v_mode = 'full_length'
              OR (
                  ts.section_name = v_sec_name
                  AND (v_sec_mod IS NULL OR ts.module_number = v_sec_mod)
              )
          )
        GROUP BY ts.section_name
    ),
    -- Quy doi diem tung mon bang ham calc_sat_scaled_score
    scaled AS (
        SELECT
            section_name,
            calc_sat_scaled_score(correct_q, total_q) AS scaled_score
        FROM per_section
    )
    SELECT
        MAX(scaled_score) FILTER (WHERE section_name = 'READING_WRITING'),
        MAX(scaled_score) FILTER (WHERE section_name = 'MATH')
    INTO v_reading_score, v_math_score
    FROM scaled;

    -- Chi tinh total_score khi thi full_length du 2 mon; sectional de NULL
    IF v_mode = 'full_length' AND v_reading_score IS NOT NULL AND v_math_score IS NOT NULL THEN
        v_total_score := v_reading_score + v_math_score;
    ELSE
        v_total_score := NULL;
    END IF;

    -- Chot thoi gian nop bai va luu diem vao test_attempts
    UPDATE test_attempts
    SET submitted_at  = now(),
        reading_score = v_reading_score,
        math_score    = v_math_score,
        total_score   = v_total_score
    WHERE id = p_attempt_id;
END;
$$;

-- 5. Trigger 1: khoa them/sua/xoa dap an sau khi luot thi da nop
CREATE OR REPLACE FUNCTION lock_submitted_attempt_answers()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_attempt_id   uuid;
    v_submitted_at timestamptz;
BEGIN
    -- INSERT/UPDATE dung NEW, DELETE dung OLD
    v_attempt_id := COALESCE(NEW.attempt_id, OLD.attempt_id);

    SELECT submitted_at INTO v_submitted_at
    FROM test_attempts
    WHERE id = v_attempt_id;

    -- Neu da nop bai thi chan sua/xoa (chi cho phep insert dong trong de gan nhan cau bo qua)
    IF v_submitted_at IS NOT NULL THEN
        IF TG_OP = 'INSERT'
           AND NEW.selected_option_id IS NULL
           AND NEW.text_answer IS NULL
           AND NEW.is_correct IS NULL THEN
            RETURN NEW;
        END IF;

        RAISE EXCEPTION 'Cannot modify answers of a submitted attempt (%)', v_attempt_id
            USING ERRCODE = 'check_violation';
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lock_submitted_attempt_answers ON attempt_answers;
CREATE TRIGGER trg_lock_submitted_attempt_answers
    BEFORE INSERT OR UPDATE OR DELETE ON attempt_answers
    FOR EACH ROW EXECUTE FUNCTION lock_submitted_attempt_answers();

-- 6. Trigger 2: chan gan nhan loi sai vao cau dung hoac dung nhan cua user khac
CREATE OR REPLACE FUNCTION validate_attempt_answer_reason()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_is_correct    boolean;
    v_attempt_owner uuid;
    v_reason_owner  uuid;
BEGIN
    -- Lay ket qua dung/sai va chu luot thi cua cau tra loi dang gan nhan
    SELECT aa.is_correct, ta.user_id
    INTO v_is_correct, v_attempt_owner
    FROM attempt_answers aa
    JOIN test_attempts ta ON ta.id = aa.attempt_id
    WHERE aa.id = NEW.attempt_answer_id;

    -- Chan neu cau tra loi la dung
    IF v_is_correct IS TRUE THEN
        RAISE EXCEPTION 'Cannot tag a review reason on a correct answer (%)', NEW.attempt_answer_id
            USING ERRCODE = 'check_violation';
    END IF;

    -- Kiem tra nhan ly do co thuoc dung hoc sinh do khong
    SELECT user_id INTO v_reason_owner
    FROM user_review_reasons
    WHERE id = NEW.reason_id;

    IF v_reason_owner IS DISTINCT FROM v_attempt_owner THEN
        RAISE EXCEPTION 'Review reason (%) does not belong to attempt owner (%)',
            NEW.reason_id, v_attempt_owner
            USING ERRCODE = 'check_violation';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_attempt_answer_reason ON attempt_answer_reasons;
CREATE TRIGGER trg_validate_attempt_answer_reason
    BEFORE INSERT OR UPDATE ON attempt_answer_reasons
    FOR EACH ROW EXECUTE FUNCTION validate_attempt_answer_reason();
