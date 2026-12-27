-- Supabase migration: RonanSAT OTAS schema (18 bang vat ly = 17 bang OTAS + error_log_entries phu luc app).
-- Ap bang Supabase SQL Editor hoac psql voi SUPABASE_DB_URL tu .env.local;
-- ung dung truy cap DB qua service-role key o server (bypass RLS).
-- Nguon dong bo: database/schema.sql (ban sao de ap len Supabase cloud).

-- ============================================================================
-- RonanSAT - schema PostgreSQL (17 bảng vật lý; 14 đạt 3NF, 3 bảng giữ dư thừa có chủ đích — xem docs/database-design/03-ER-TO-RELATIONAL-FD.md)
-- ============================================================================
-- LƯU Ý QUAN TRỌNG:
--   * File này CHỈ chứa cấu trúc (DDL). KHÔNG chứa dữ liệu thật, KHÔNG chứa
--     tài khoản/đề thi/câu hỏi của môi trường production hay demo.
--   * Dữ liệu lớn sinh cục bộ phải nằm ngoài repo (data/local-large/, đã
--     gitignore phía repo) và TUYỆT ĐỐI không commit vào git.
--   * Yêu cầu: PostgreSQL 13+ (gen_random_uuid() là hàm lõi từ PG13; vẫn bật
--     pgcrypto cho tương thích ngược).
--
-- 17 bảng vật lý (khái niệm OTAS):
--   profiles, roles, user_roles,
--   teacher_groups, group_memberships, test_group_assignments,
--   tests, test_sections, questions, test_questions,
--   question_options, question_correct_options, question_spr_accepted_answers,
--   test_attempts, attempt_answers,
--   user_review_reasons, attempt_answer_reasons
--
-- Bảng phụ lục của ỨNG DỤNG DEMO (ngoài 17 bảng OTAS, xem ghi chú ở mục 18):
--   error_log_entries
--
-- CỐ Ý KHÔNG CÓ:
--   * Bảng user_streaks và trigger streak. "Streak" là truy vấn DẪN XUẤT,
--     tính trực tiếp từ test_attempts.submitted_at (xem R4.Q1/Q2/Q3 trong
--     queries/R4-personalization-analytics.sql) - không lưu trữ, không đồng bộ.
--   * Cột section_id / position trong questions: thứ tự câu thuộc về LẦN XUẤT
--     HIỆN trong một module, nên nằm ở test_questions (xem ghi chú ở bảng đó).
--
-- Quy ước ON DELETE (lý do ghi ngay từng chỗ bên dưới):
--   * CASCADE  : dữ liệu con THUỘC SỞ HỮU hoàn toàn của bản ghi cha
--                (xoá cha thì con vô nghĩa - ví dụ xoá test thì sections,
--                test_questions, options của câu đi kèm biến mất).
--   * RESTRICT : dữ liệu LỊCH SỬ không được phép mất khi bản ghi tham chiếu
--                bị xoá (attempt_answers -> questions, test_attempts -> tests,
--                attempt_answers -> test_sections/test_questions): kết quả thi
--                đã nộp phải còn truy vết được kể cả khi ngân hàng câu hỏi/đề
--                thi bị gỡ - muốn gỡ thì phải xoá/gỡ lịch sử trước.
--   * Riêng attempt_answers -> test_attempts là CASCADE: đáp án thuộc sở hữu
--     của attempt, xoá attempt (nút xoá attempt đang làm dở ở R2.Q7) thì đáp
--     án đi theo; attempt đã nộp được bảo vệ bởi điều kiện truy vấn/app
--     (submitted_at IS NULL) thay vì chặn cứng ở FK này.
--   * SET NULL : quan hệ sở hữu mềm (tests.owner_user_id): xoá profile của
--                người tạo đề không được làm mất đề thi đã publish.
-- ============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. profiles - tài khoản người dùng (học sinh / giáo viên / admin)
--    Username UNIQUE không phân biệt hoa thường bằng unique index biểu thức.
-- ----------------------------------------------------------------------------
CREATE TABLE profiles (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    username      text NOT NULL,
    display_name  text,
    email         text,
    password_hash text NOT NULL,  -- chỉ lưu hash (vd bcrypt), không bao giờ lưu plaintext
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now()
);

-- Chặn trùng username không phân biệt hoa thường: 'Alice' và 'alice' là một.
CREATE UNIQUE INDEX uq_profiles_username_lower
    ON profiles ((LOWER(username)));

-- Email (nếu có) cũng unique không phân biệt hoa thường, bỏ qua các dòng NULL.
CREATE UNIQUE INDEX uq_profiles_email_lower
    ON profiles ((LOWER(email)))
    WHERE email IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 2. roles - vai trò hệ thống
-- ----------------------------------------------------------------------------
CREATE TABLE roles (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name       text NOT NULL UNIQUE
               CHECK (name IN ('student', 'teacher', 'admin')),
    created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 3. user_roles - một user có thể mang nhiều role; PK kép tự chặn trùng cặp.
--    ON DELETE CASCADE: bản ghi gán role vô nghĩa khi user hoặc role biến mất.
-- ----------------------------------------------------------------------------
CREATE TABLE user_roles (
    user_id    uuid NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
    role_id    uuid NOT NULL REFERENCES roles (id) ON DELETE CASCADE,
    assigned_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, role_id)
);

-- ----------------------------------------------------------------------------
-- 4. teacher_groups - lớp học do giáo viên lập ("classroom")
--    ON DELETE CASCADE cho teacher_id: nhóm thuộc sở hữu của giáo viên,
--    xoá profile giáo viên thì lớp của người đó không còn ý nghĩa vận hành.
-- ----------------------------------------------------------------------------
CREATE TABLE teacher_groups (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    teacher_id uuid NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
    name       text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 5. group_memberships - ghi danh học sinh vào lớp; PK kép chống ghi danh trùng.
--    CASCADE cả hai chiều: membership chỉ tồn tại khi cả lớp và user còn.
-- ----------------------------------------------------------------------------
CREATE TABLE group_memberships (
    group_id  uuid NOT NULL REFERENCES teacher_groups (id) ON DELETE CASCADE,
    user_id   uuid NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
    joined_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (group_id, user_id)
);

-- ----------------------------------------------------------------------------
-- 6. tests - đề thi
--    owner_user_id ON DELETE SET NULL: xoá profile người tạo đề KHÔNG được
--    làm mất đề đã publish (đề chỉ mồ côi chủ sở hữu, vẫn dùng được).
-- ----------------------------------------------------------------------------
CREATE TABLE tests (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    title         text NOT NULL,
    description   text,
    owner_user_id uuid REFERENCES profiles (id) ON DELETE SET NULL,
    status        text NOT NULL DEFAULT 'draft'
                  CHECK (status IN ('draft', 'published', 'archived')),
    -- visibility: phạm vi nhìn thấy đề (BR07 cũ): public cho mọi học sinh
    -- thấy trong thư viện luyện tập, private chỉ qua giao bài của lớp.
    visibility    text NOT NULL DEFAULT 'public'
                  CHECK (visibility IN ('public', 'private')),
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 7. test_group_assignments - giáo viên giao test cho lớp kèm hạn nộp.
--    UQ(group_id, test_id): mỗi cặp (lớp, test) chỉ giao một lần - chống trùng.
--    CASCADE: assignment là dữ liệu con thuộc sở hữu của lớp/test bị giao.
-- ----------------------------------------------------------------------------
CREATE TABLE test_group_assignments (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id           uuid NOT NULL REFERENCES teacher_groups (id) ON DELETE CASCADE,
    test_id            uuid NOT NULL REFERENCES tests (id) ON DELETE CASCADE,
    due_date           timestamptz NOT NULL,
    assigned_by_user_id uuid REFERENCES profiles (id) ON DELETE SET NULL,
    created_at         timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_test_group_assignments_group_test UNIQUE (group_id, test_id)
);

-- ----------------------------------------------------------------------------
-- 8. test_sections - một module trong đề (vd READING_WRITING module 1).
--    CASCADE theo tests: section là bộ phận cấu thành của đề.
-- ----------------------------------------------------------------------------
CREATE TABLE test_sections (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    test_id           uuid NOT NULL REFERENCES tests (id) ON DELETE CASCADE,
    section_name      text NOT NULL
                      CHECK (section_name IN ('READING_WRITING', 'MATH')),
    module_number     int NOT NULL CHECK (module_number > 0),
    time_limit_minutes int NOT NULL CHECK (time_limit_minutes > 0),
    created_at        timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_test_sections_test_section_module
        UNIQUE (test_id, section_name, module_number),
    -- UQ(id, test_id): đích cho composite FK từ attempt_answers
    -- (test_section_id, test_id); id một mình đã là PK nên đây là superkey
    -- có chủ đích để FK ghép kiểm tra được section thuộc đúng test.
    CONSTRAINT uq_test_sections_id_test UNIQUE (id, test_id)
);

-- ----------------------------------------------------------------------------
-- 9. questions - ngân hàng câu hỏi (KHÔNG có section_id, KHÔNG có position).
--    Lý do không đặt section_id: cùng một câu có thể xuất hiện trong nhiều module/đề khác nhau;
--    thứ tự (position) là thuộc tính của lần xuất hiện, không phải của câu.
--    Vì vậy position nằm ở test_questions (bảng 10). Đổi thứ tự câu = UPDATE
--    test_questions.position, KHÔNG tạo test mới, KHÔNG sửa questions.
-- ----------------------------------------------------------------------------
CREATE TABLE questions (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    question_type text NOT NULL CHECK (question_type IN ('MCQ', 'SPR')),
    question_text text NOT NULL,   -- thân câu hỏi (có thể chứa HTML/LaTeX)
    passage       text,            -- đoạn văn đi kèm (nullable, chủ yếu R&W)
    explanation   text,            -- lời giải hiện ở màn hình review
    difficulty    text NOT NULL DEFAULT 'medium'
                  CHECK (difficulty IN ('easy', 'medium', 'hard')),
    points        numeric(6, 2) NOT NULL DEFAULT 1 CHECK (points >= 0),
    domain        text,            -- vd 'Information and Ideas', 'Algebra'
    skill         text,            -- vd 'Central Ideas and Details'
    -- image_url: đường dẫn/URL hình minh hoạ của câu hỏi (app demo). Cột này
    -- thuộc câu hỏi (không thuộc lần xuất hiện) vì hình là một phần của nội
    -- dung câu; để NULL khi câu không có hình.
    image_url     text,
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 10. test_questions - liên kết câu hỏi <-> module kèm thứ tự hiển thị.
--     PK(test_section_id, question_id): một câu chỉ xuất hiện một lần/module.
--     UQ(test_section_id, position): không có hai câu cùng một vị trí.
--     test_section_id CASCADE: bỏ module thì liên kết đi theo.
--     question_id CASCADE: liên kết là dữ liệu con của lần xuất hiện; xoá câu
--     khỏi ngân hàng thì gỡ liên kết khỏi mọi module (lịch sử thi vẫn được
--     giữ nhờ attempt_answers RESTRICT chặn ngay từ đầu ở tầng attempt).
-- ----------------------------------------------------------------------------
CREATE TABLE test_questions (
    test_section_id uuid NOT NULL REFERENCES test_sections (id) ON DELETE CASCADE,
    question_id     uuid NOT NULL REFERENCES questions (id) ON DELETE CASCADE,
    position        int NOT NULL CHECK (position > 0),
    created_at      timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (test_section_id, question_id),
    CONSTRAINT uq_test_questions_section_position
        UNIQUE (test_section_id, position)
);

-- ----------------------------------------------------------------------------
-- 11. question_options - các lựa chọn của câu trắc nghiệm (MCQ).
--     UQ(question_id, id) là target cho composite FK từ
--     question_correct_options và attempt_answers (ràng buộc một lựa chọn
--     phải thuộc đúng câu hỏi được hỏi/chấm).
--     CASCADE theo questions: lựa chọn là bộ phận cấu thành của câu.
-- ----------------------------------------------------------------------------
CREATE TABLE question_options (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    question_id   uuid NOT NULL REFERENCES questions (id) ON DELETE CASCADE,
    option_code   text NOT NULL,   -- 'A', 'B', 'C', 'D', ...
    option_text   text NOT NULL,
    display_order int NOT NULL CHECK (display_order > 0),
    CONSTRAINT uq_question_options_question_code
        UNIQUE (question_id, option_code),
    CONSTRAINT uq_question_options_question_id_id
        UNIQUE (question_id, id)
);

-- ----------------------------------------------------------------------------
-- 12. question_correct_options - đáp án đúng DUY NHẤT của một câu MCQ.
--     PK(question_id): mỗi MCQ đúng một đáp án đúng.
--     Composite FK (question_id, option_id) -> question_options: bảo đảm
--     đáp án đúng thực sự là một lựa chọn CỦA câu đó, không thể trỏ nhầm
--     sang lựa chọn của câu khác.
--     CASCADE: quan hệ chỉ có ý nghĩa khi câu/lựa chọn còn tồn tại.
-- ----------------------------------------------------------------------------
CREATE TABLE question_correct_options (
    question_id uuid PRIMARY KEY REFERENCES questions (id) ON DELETE CASCADE,
    option_id   uuid NOT NULL,
    CONSTRAINT fk_question_correct_options_option
        FOREIGN KEY (question_id, option_id)
        REFERENCES question_options (question_id, id)
        ON DELETE CASCADE
);

-- ----------------------------------------------------------------------------
-- 13. question_spr_accepted_answers - các dạng trả lời được chấp nhận của
--     câu SPR (student-produced response), vd '0.5', '.5', '1/2'.
--     CASCADE theo questions: danh sách đáp án là bộ phận của câu.
-- ----------------------------------------------------------------------------
CREATE TABLE question_spr_accepted_answers (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    question_id      uuid NOT NULL REFERENCES questions (id) ON DELETE CASCADE,
    accepted_answer  text NOT NULL,
    created_at       timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_question_spr_accepted_answers
        UNIQUE (question_id, accepted_answer)
);

-- ----------------------------------------------------------------------------
-- 14. test_attempts - một lần làm bài của một học sinh trên một đề.
--     submitted_at NULL = đang làm dở (chưa nộp); chỉ attempt đã nộp mới
--     được tính vào streak/leaderboard (xem R4).
--     Điểm NULL khi chưa chấm; khi có điểm: section 200-800, total 400-1600,
--     và total = reading + math (kiểm tra chéo cả ba cột cùng lúc).
--     KHÔNG có cột streak - streak là truy vấn dẫn xuất (R4), không lưu trữ.
--     user_id  CASCADE : attempt thuộc sở hữu của học sinh.
--     test_id  RESTRICT: lịch sử kết quả không được biến mất chỉ vì đề bị
--             xoá khỏi ngân hàng; muốn xoá đề phải xử lý lịch sử trước.
-- ----------------------------------------------------------------------------
CREATE TABLE test_attempts (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       uuid NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
    test_id       uuid NOT NULL REFERENCES tests (id) ON DELETE RESTRICT,
    submitted_at  timestamptz,  -- NULL = chưa nộp
    total_score   int CHECK (total_score IS NULL OR total_score BETWEEN 400 AND 1600),
    reading_score int CHECK (reading_score IS NULL OR reading_score BETWEEN 200 AND 800),
    math_score    int CHECK (math_score IS NULL OR math_score BETWEEN 200 AND 800),
    -- mode / sectional_*: cột VẬN HÀNH của app demo, KHÔNG thuộc ER khái niệm
    -- OTAS. App cần khôi phục đúng domain Attempt (mode 'full_length' vs
    -- 'sectional', môn sectional và số module sectional) khi tải attempt đã
    -- lưu; thông tin này không suy ra được duy nhất từ các cột điểm (cả hai
    -- mode đều có thể để điểm NULL khi chưa chấm). mode bắt buộc với mặc định
    -- 'full_length' để các attempt cũ theo mặc định là làm trọn đề.
    mode          text NOT NULL DEFAULT 'full_length'
                  CHECK (mode IN ('full_length', 'sectional')),
    sectional_section_name text
                  CHECK (sectional_section_name IS NULL
                         OR sectional_section_name IN ('READING_WRITING', 'MATH')),
    sectional_module_number int CHECK (sectional_module_number > 0),
    created_at    timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT chk_test_attempts_total_is_sum
        CHECK (
            total_score IS NULL
            OR reading_score IS NULL
            OR math_score IS NULL
            OR total_score = reading_score + math_score
        ),
    -- UQ(id, test_id): đích cho composite FK từ attempt_answers
    -- (attempt_id, test_id); id một mình đã là PK nên đây là superkey có
    -- chủ đích để FK ghép kiểm tra được attempt thuộc đúng test.
    CONSTRAINT uq_test_attempts_id_test UNIQUE (id, test_id)
);

-- ----------------------------------------------------------------------------
-- 15. attempt_answers - đáp án của học sinh cho từng câu trong một attempt.
--     Thứ tự cột: id, attempt_id, test_id, test_section_id, question_id,
--     selected_option_id, text_answer, is_correct, created_at.
--     test_id/test_section_id là cột suy ra có kiểm soát (redundancy được
--     composite FK khoá chặt, không thể lệch): attempt quy định test_id,
--     section quy định test_id, và (test_section_id, question_id) phải là
--     một dòng thật của test_questions. Nhờ đó BR11 được thi hành bằng FK
--     thật chứ không chỉ bằng ứng dụng: câu ngoài đề của attempt, hoặc
--     test_section_id sai, đều bị INSERT chặn ngay tại tầng schema.
--     UQ(attempt_id, question_id): mỗi câu trả lời tối đa một lần/attempt.
--     CHECK loại trừ: một dòng KHÔNG được vừa có selected_option_id vừa có
--     text_answer (MCQ dùng trường trước, SPR dùng trường sau; cả hai NULL
--     = câu bị bỏ qua/omitted). is_correct NULL = chưa chấm.
--     ON DELETE (nhất quán với quy ước đầu file):
--       * (attempt_id, test_id)        -> test_attempts   CASCADE: đáp án
--         thuộc sở hữu của attempt; xoá attempt thì đáp án đi theo.
--       * (test_section_id, test_id)   -> test_sections   RESTRICT: lịch sử
--         không được mất âm thầm khi section bị gỡ/sửa cấu trúc đề.
--       * (test_section_id, question_id) -> test_questions RESTRICT: không
--         xoá liên kết câu-trong-module mà lịch sử đang tham chiếu tới.
--       * question_id                  -> questions       RESTRICT: câu đã
--         có trong lịch sử làm bài thì không được xoá khỏi ngân hàng.
--       * (question_id, selected_option_id) -> question_options RESTRICT:
--         không âm thầm xoá lựa chọn mà lịch sử đang tham chiếu tới;
--         đồng thời bảo đảm lựa chọn thuộc đúng câu được hỏi (BR10).
-- ----------------------------------------------------------------------------
CREATE TABLE attempt_answers (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    attempt_id         uuid NOT NULL,
    test_id            uuid NOT NULL,
    test_section_id    uuid NOT NULL,
    question_id        uuid NOT NULL REFERENCES questions (id) ON DELETE RESTRICT,
    selected_option_id uuid,  -- MCQ; composite FK ở cuối bảng
    text_answer        text,  -- SPR
    is_correct         boolean,  -- NULL = chưa chấm
    created_at         timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_attempt_answers_attempt_question
        UNIQUE (attempt_id, question_id),
    CONSTRAINT chk_attempt_answers_answer_kind_exclusive
        CHECK (selected_option_id IS NULL OR text_answer IS NULL),
    CONSTRAINT chk_attempt_answers_correct_requires_answer
        CHECK (
            is_correct IS NULL
            OR selected_option_id IS NOT NULL
            OR text_answer IS NOT NULL
        ),
    CONSTRAINT fk_attempt_answers_attempt_test
        FOREIGN KEY (attempt_id, test_id)
        REFERENCES test_attempts (id, test_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_attempt_answers_section_test
        FOREIGN KEY (test_section_id, test_id)
        REFERENCES test_sections (id, test_id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_attempt_answers_section_question
        FOREIGN KEY (test_section_id, question_id)
        REFERENCES test_questions (test_section_id, question_id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_attempt_answers_selected_option
        FOREIGN KEY (question_id, selected_option_id)
        REFERENCES question_options (question_id, id)
        ON DELETE RESTRICT
);

-- ----------------------------------------------------------------------------
-- 16. user_review_reasons - nhãn lý do sai do chính học sinh tự đặt
--     (vd 'Careless', 'Concept gap', 'Misread question', ...).
--     UQ(user_id, label): mỗi học sinh không có hai nhãn trùng chữ.
--     CASCADE theo profiles: nhãn thuộc sở hữu của học sinh.
-- ----------------------------------------------------------------------------
CREATE TABLE user_review_reasons (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    uuid NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
    label      text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_user_review_reasons_user_label UNIQUE (user_id, label)
);

-- ----------------------------------------------------------------------------
-- 17. attempt_answer_reasons - gắn MỘT nhãn lý do cho MỘT đáp án sai.
--     PK(attempt_answer_id): một attempt_answer mang tối đa một nhãn.
--     (Việc "chỉ gắn cho câu sai/bỏ trống" không biểu diễn được bằng FK
--     thuần - FK không nhìn xuyên qua bảng khác - nên chặn ở tầng truy vấn
--     R4.Q5 bằng WHERE EXISTS (is_correct = FALSE hoặc dòng omitted:
--     selected_option_id IS NULL AND text_answer IS NULL).)
--     CASCADE cả hai chiều: liên kết vô nghĩa khi đáp án hoặc nhãn bị xoá.
-- ----------------------------------------------------------------------------
CREATE TABLE attempt_answer_reasons (
    attempt_answer_id uuid PRIMARY KEY
                      REFERENCES attempt_answers (id) ON DELETE CASCADE,
    reason_id         uuid NOT NULL
                      REFERENCES user_review_reasons (id) ON DELETE CASCADE,
    created_at        timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 18. error_log_entries - PHỤ LỤC CỦA ỨNG DỤNG DEMO (ngoài 17 bảng OTAS).
--     Sổ sai dùng để học sinh tự gắn lý do sai / ghi chú cho từng câu đã làm
--     sai. Deduplication theo (user_id, question_id): một học sinh với một
--     câu chỉ có tối đa một mục sổ sai; "làm sai lại" tăng times_missed và
--     cập nhật latest_attempt_id thay vì tạo mục mới.
--     user_id CASCADE: mục sổ sai thuộc sở hữu của học sinh.
--     question_id CASCADE: gỡ câu khỏi ngân hàng thì mục sổ sai đi theo
--             (khác attempt_answers RESTRICT vì đây là dữ liệu học tập
--             dẫn xuất, không phải lịch sử thi đã nộp).
--     latest_attempt_id SET NULL: mất attempt gần nhất không được làm mất
--             sổ sai; mục vẫn còn với latest_attempt_id NULL.
--     reason/status dùng đúng từ vựng của domain app demo: reason mặc định
--     'Unclassified', status 'open'/'resolved'; resolved_at chỉ có khi đã
--     đánh dấu resolved (app tầng trên chịu trách nhiệm đồng bộ hai cột).
-- ----------------------------------------------------------------------------
CREATE TABLE error_log_entries (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id           uuid NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
    question_id       uuid NOT NULL REFERENCES questions (id) ON DELETE CASCADE,
    latest_attempt_id uuid REFERENCES test_attempts (id) ON DELETE SET NULL,
    times_missed      int NOT NULL DEFAULT 1 CHECK (times_missed >= 1),
    reason            text NOT NULL DEFAULT 'Unclassified',
    note              text,
    status            text NOT NULL DEFAULT 'open'
                      CHECK (status IN ('open', 'resolved')),
    last_attempted_at timestamptz NOT NULL DEFAULT now(),
    resolved_at       timestamptz,
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_error_log_entries_user_question UNIQUE (user_id, question_id)
);

-- ----------------------------------------------------------------------------
-- Index phụ cho các đường truy vấn nóng (khóa chính/unique đã tự tạo index
-- trên các cột đứng đầu của chúng; đây là các cột không đứng đầu đó).
-- ----------------------------------------------------------------------------
CREATE INDEX idx_user_roles_role_id            ON user_roles (role_id);
CREATE INDEX idx_teacher_groups_teacher_id     ON teacher_groups (teacher_id);
CREATE INDEX idx_group_memberships_user_id     ON group_memberships (user_id);
CREATE INDEX idx_test_group_assignments_test_id ON test_group_assignments (test_id);
CREATE INDEX idx_test_sections_test_id         ON test_sections (test_id);
CREATE INDEX idx_test_questions_question_id    ON test_questions (question_id);
CREATE INDEX idx_question_options_question_id  ON question_options (question_id);
CREATE INDEX idx_question_spr_answers_question_id
    ON question_spr_accepted_answers (question_id);
CREATE INDEX idx_test_attempts_user_submitted  ON test_attempts (user_id, submitted_at);
CREATE INDEX idx_test_attempts_test_id         ON test_attempts (test_id);
CREATE INDEX idx_attempt_answers_question_id   ON attempt_answers (question_id);
CREATE INDEX idx_attempt_answers_test_id       ON attempt_answers (test_id);
CREATE INDEX idx_attempt_answers_test_section_id ON attempt_answers (test_section_id);
CREATE INDEX idx_attempt_answer_reasons_reason_id
    ON attempt_answer_reasons (reason_id);
CREATE INDEX idx_user_review_reasons_user_id   ON user_review_reasons (user_id);
CREATE INDEX idx_error_log_entries_user_status ON error_log_entries (user_id, status);
CREATE INDEX idx_error_log_entries_question_id ON error_log_entries (question_id);

-- ----------------------------------------------------------------------------
-- Trigger: chặn sai loại câu hỏi ở tầng DB (trước đây chỉ là quy ước ứng dụng).
--   * attempt_answers của câu MCQ không được mang text_answer;
--     của câu SPR không được mang selected_option_id.
--   * question_options / question_correct_options chỉ cho câu MCQ;
--     question_spr_accepted_answers chỉ cho câu SPR.
-- ----------------------------------------------------------------------------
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

-- Index phục vụ lọc ngân hàng câu hỏi (R1.Q7: skill / difficulty / type / domain).
CREATE INDEX IF NOT EXISTS idx_questions_skill_difficulty_type
    ON questions (skill, difficulty, question_type);
CREATE INDEX IF NOT EXISTS idx_questions_domain_skill
    ON questions (domain, skill);
CREATE INDEX IF NOT EXISTS idx_questions_type_difficulty
    ON questions (question_type, difficulty);

-- Publish guard: chặn chuyển status sang 'published' khi đề chưa có module,
-- chưa có câu nào liên kết, hoặc có câu chưa có đáp án (MCQ thiếu correct
-- option, SPR thiếu accepted answer). File riêng: functions-triggers/vinh_question_bank.sql.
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

COMMIT;
