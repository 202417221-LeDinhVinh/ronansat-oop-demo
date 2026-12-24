/**
 * Local-only deterministic dataset generator.
 *
 * Usage:
 *   npx tsx scripts/generate-large-dataset.ts --users 1000 --attempts-per-user 20 --seed 42 --out data/local-large
 *
 * Writes `dataset.sql` (INSERTs for the 17 tables in database/schema.sql)
 * and `dataset.json` (the same rows, for manualQueries testing) into the
 * output directory (default: data/local-large, gitignored). At small
 * scales some tables legitimately have zero rows (e.g.
 * --attempts-per-user 0 => no attempts/answers/reasons): those tables
 * get a `-- <table>: no rows...` comment in the SQL instead of an
 * INSERT, so loading the file into PostgreSQL still succeeds.
 *
 * Everything is generated locally from a seeded PRNG (mulberry32):
 * same flags => byte-identical output. Question/test content is
 * short locally-authored sample text; only short domain/skill names
 * follow the structure of data/prod-sample-tests.json (2 tests,
 * 196 questions). No production data is read or embedded.
 *
 * Table order in the SQL file respects foreign keys:
 *   profiles, roles, user_roles, teacher_groups, group_memberships,
 *   tests, test_group_assignments, test_sections, questions,
 *   question_options, question_correct_options,
 *   question_spr_accepted_answers, test_questions, test_attempts,
 *   attempt_answers, user_review_reasons, attempt_answer_reasons
 */

import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// ---------------------------------------------------------------------------
// Seeded PRNG (mulberry32) - never Math.random, so runs are reproducible.
// ---------------------------------------------------------------------------

type Rand = () => number;

function mulberry32(seed: number): Rand {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) | 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function pickInt(rand: Rand, minInclusive: number, maxInclusive: number): number {
    return minInclusive + Math.floor(rand() * (maxInclusive - minInclusive + 1));
}

function pick<T>(rand: Rand, items: readonly T[]): T {
    return items[pickInt(rand, 0, items.length - 1)];
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

interface CliOptions {
    users: number;
    attemptsPerUser: number;
    seed: number;
    out: string;
}

function parseArgs(argv: string[]): CliOptions {
    const options: CliOptions = {
        users: 1000,
        attemptsPerUser: 20,
        seed: 42,
        out: "data/local-large",
    };
    for (let i = 0; i < argv.length; i++) {
        const flag = argv[i];
        const value = argv[i + 1];
        if (flag === "--help" || flag === "-h") {
            console.log(
                "Usage: npx tsx scripts/generate-large-dataset.ts [--users N] [--attempts-per-user N] [--seed N] [--out DIR]",
            );
            process.exit(0);
        }
        if (value === undefined || value.startsWith("--")) {
            throw new Error(`Missing value for ${flag}`);
        }
        if (flag === "--users") {
            options.users = Number(value);
        } else if (flag === "--attempts-per-user") {
            options.attemptsPerUser = Number(value);
        } else if (flag === "--seed") {
            options.seed = Number(value);
        } else if (flag === "--out") {
            options.out = value;
        } else {
            throw new Error(`Unknown flag ${flag}`);
        }
        i++;
    }
    if (!Number.isInteger(options.users) || options.users < 1) {
        throw new Error("--users must be a positive integer");
    }
    if (!Number.isInteger(options.attemptsPerUser) || options.attemptsPerUser < 0) {
        throw new Error("--attempts-per-user must be a non-negative integer");
    }
    if (!Number.isInteger(options.seed) || options.seed < 0) {
        throw new Error("--seed must be a non-negative integer");
    }
    if (options.seed > 0xffffffff) {
        throw new Error(
            `--seed must be <= 4294967295 (0xFFFFFFFF), got ${options.seed}; the PRNG state is 32-bit`,
        );
    }
    return options;
}

// ---------------------------------------------------------------------------
// Rows (17 tables of database/schema.sql) - key order is the SQL column order.
// ---------------------------------------------------------------------------

type SqlValue = string | number | boolean | null;
type Row = Record<string, SqlValue>;

interface Tables {
    profiles: Row[];
    roles: Row[];
    user_roles: Row[];
    teacher_groups: Row[];
    group_memberships: Row[];
    tests: Row[];
    test_group_assignments: Row[];
    test_sections: Row[];
    questions: Row[];
    question_options: Row[];
    question_correct_options: Row[];
    question_spr_accepted_answers: Row[];
    test_questions: Row[];
    test_attempts: Row[];
    attempt_answers: Row[];
    user_review_reasons: Row[];
    attempt_answer_reasons: Row[];
}

const TABLE_ORDER: (keyof Tables)[] = [
    "profiles",
    "roles",
    "user_roles",
    "teacher_groups",
    "group_memberships",
    "tests",
    "test_group_assignments",
    "test_sections",
    "questions",
    "question_options",
    "question_correct_options",
    "question_spr_accepted_answers",
    "test_questions",
    "test_attempts",
    "attempt_answers",
    "user_review_reasons",
    "attempt_answer_reasons",
];

// Fixed anchor so output does not depend on the wall clock (180-day window
// ending 2026-12-27, so demo-day streaks are alive: see the streak-tail
// attempts forced near the window end in generate()).
const WINDOW_END_MS = Date.UTC(2026, 11, 27, 12, 0, 0); // 2026-12-27T12:00:00Z
const WINDOW_START_MS = WINDOW_END_MS - 180 * 24 * 60 * 60 * 1000;
const WINDOW_START_ISO = new Date(WINDOW_START_MS).toISOString();
const WINDOW_DAYS = 180;
const DAY_MS = 24 * 60 * 60 * 1000;

function isoAt(ms: number): string {
    return new Date(ms).toISOString().replace("T", " ").replace("Z", "+00");
}

function isoWithinWindow(rand: Rand): string {
    const offsetMs = pickInt(rand, 0, WINDOW_DAYS * 24 * 60 * 60 - 1) * 1000;
    return isoAt(WINDOW_END_MS - offsetMs);
}

/** Random timestamp in [fromMs, toMs]; collapses to fromMs if range empty. */
function randMsBetween(rand: Rand, fromMs: number, toMs: number): number {
    if (toMs <= fromMs) return fromMs;
    return fromMs + Math.floor(rand() * (toMs - fromMs));
}

// Short valid domain -> skill names only (structure reference, no content).
const DOMAIN_SKILLS: Record<string, string[]> = {
    Algebra: ["Linear equations in one variable", "Linear functions", "Systems of two linear equations in two variables"],
    "Advanced Math": ["Equivalent expressions", "Nonlinear functions", "Nonlinear equations in one variable and systems of equations in two variables"],
    "Problem-Solving and Data Analysis": ["Ratios, rates, proportional relationships, and units", "Percentages", "Probability and conditional probability"],
    "Geometry and Trigonometry": ["Lines, angles, and triangles", "Right triangles and trigonometry", "Circles"],
    "Information and Ideas": ["Central Ideas and Details", "Command of Evidence", "Inferences"],
    "Craft and Structure": ["Words in Context", "Text Structure and Purpose"],
    "Standard English Conventions": ["Boundaries", "Form, Structure, and Sense"],
    "Expression of Ideas": ["Rhetorical Synthesis", "Transitions", "Cross-Text Connections"],
};

const READING_DOMAINS = [
    "Information and Ideas",
    "Craft and Structure",
    "Standard English Conventions",
    "Expression of Ideas",
];
const MATH_DOMAINS = [
    "Algebra",
    "Advanced Math",
    "Problem-Solving and Data Analysis",
    "Geometry and Trigonometry",
];

// Labels from the app MistakeReason enum (lib/domain/errorlog/MistakeReason.ts).
const REVIEW_LABELS = [
    "Careless",
    "Concept gap",
    "Misread question",
    "Time pressure",
    "Guessed",
    "Unclassified",
];

const OPTION_CODES = ["A", "B", "C", "D"];

// ---------------------------------------------------------------------------
// Generation
// ---------------------------------------------------------------------------

interface QuestionMeta {
    id: string;
    testId: string;
    sectionId: string;
    /** 'READING_WRITING' | 'MATH' (schema test_sections.section_name) */
    sectionName: string;
    module: number;
    questionType: string;
    difficulty: string;
    /** MCQ: uuid of the correct option. SPR: the accepted numeric answer. */
    correctOptionId: string | null;
    correctAnswer: string;
    optionIdsByCode: Map<string, string>;
}

/**
 * Small-set demo fixture: remap the first student/teacher/test/section/
 * questions/group/role onto the repeated-digit UUID literals used verbatim
 * in database/queries/*.sql (111=user, 222=test, 333=section,
 * 444...444/446=questions at positions 1/2, 666=group, 777=teacher,
 * 888=first option, 999=student role, aaaa=review reason) so the query
 * files run as-is on the small dataset. Transient rows the queries
 * themselves create (attempt 555...551, enrollment of eeee..., assignment
 * 666/222) are deliberately NOT pre-created; attempt 555...555 (submitted)
 * and 555...556 (deletable) are appended. Question at position 1 is forced
 * MCQ and position 2 forced SPR, matching how R1/R2 use them.
 */
function applyDemoUuidOverrides(tables: Tables): void {
    const roleNameById = new Map(tables.roles.map((r) => [String(r.id), String(r.name)]));
    const roleOf = (profileId: string): string | undefined => {
        const link = tables.user_roles.find((u) => String(u.user_id) === profileId);
        return link ? roleNameById.get(String(link.role_id)) : undefined;
    };
    const students = tables.profiles.filter((p) => roleOf(String(p.id)) === "student");
    const teachers = tables.profiles.filter((p) => roleOf(String(p.id)) === "teacher");
    const test0 = tables.tests[0];
    if (students.length < 3 || teachers.length < 1 || !test0) return;
    const sections0 = tables.test_sections.filter((s) => String(s.test_id) === String(test0.id));
    const sec0 = sections0[0];
    if (!sec0) return;
    const links = tables.test_questions
        .filter((t) => String(t.test_section_id) === String(sec0.id))
        .sort((a, b) => Number(a.position) - Number(b.position));
    if (links.length < 2 || tables.teacher_groups.length === 0) return;

    const q1Old = String(links[0].question_id);
    const q2Old = String(links[1].question_id);
    const firstOption = tables.question_options.find((o) => String(o.question_id) === q1Old);
    const studentRole =
        tables.roles.find((r) => String(r.name) === "student") ?? tables.roles[0];

    const DEMO = {
        student: "11111111-1111-1111-1111-111111111111",
        test: "22222222-2222-2222-2222-222222222222",
        section: "33333333-3333-3333-3333-333333333333",
        q1: "44444444-4444-4444-4444-444444444444",
        q2: "44444444-4444-4444-4444-444444444446",
        group: "66666666-6666-6666-6666-666666666666",
        teacher: "77777777-7777-7777-7777-777777777777",
        firstOption: "88888888-8888-8888-8888-888888888888",
        studentRole: "99999999-9999-9999-9999-999999999999",
        extraStudent: "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee",
        extraUser: "cccccccc-cccc-cccc-cccc-cccccccccccc",
        submittedAttempt: "55555555-5555-5555-5555-555555555555",
        deletableAttempt: "55555555-5555-5555-5555-555555555556",
        reason: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    };

    const remap = new Map<string, string>([
        [String(students[0].id), DEMO.student],
        [String(students[1].id), DEMO.extraStudent],
        [String(students[2].id), DEMO.extraUser],
        [String(teachers[0].id), DEMO.teacher],
        [String(studentRole.id), DEMO.studentRole],
        [String(test0.id), DEMO.test],
        [String(sec0.id), DEMO.section],
        [q1Old, DEMO.q1],
        [q2Old, DEMO.q2],
        [String(tables.teacher_groups[0].id), DEMO.group],
    ]);
    if (firstOption) remap.set(String(firstOption.id), DEMO.firstOption);

    for (const rows of Object.values(tables)) {
        for (const row of rows) {
            for (const key of Object.keys(row)) {
                const value = row[key];
                if (typeof value === "string" && remap.has(value)) {
                    row[key] = remap.get(value) as string;
                }
            }
        }
    }

    let synthCounter = 900000000000;
    const synthId = (): string =>
        `00000000-0000-4000-8000-${String(synthCounter++).padStart(12, "0")}`;

    // Position-1 question must be MCQ (R1.Q3, R2.Q2 use option 888...888).
    const q1 = tables.questions.find((q) => q.id === DEMO.q1);
    const q1SprCorrect = tables.question_spr_accepted_answers.find(
        (r) => r.question_id === DEMO.q1,
    )?.accepted_answer;
    let q1WrongOptionId: string | null = null;
    if (q1 && q1.question_type !== "MCQ") {
        q1.question_type = "MCQ";
        tables.question_spr_accepted_answers = tables.question_spr_accepted_answers.filter(
            (r) => r.question_id !== DEMO.q1,
        );
        const correctId = DEMO.firstOption;
        OPTION_CODES.forEach((code, i) => {
            const optionId = i === 0 ? correctId : synthId();
            if (i === 1) q1WrongOptionId = optionId;
            tables.question_options.push({
                id: optionId,
                question_id: DEMO.q1,
                option_code: code,
                option_text: `Option ${code} for demo question`,
                display_order: i + 1,
            });
        });
        tables.question_correct_options.push({
            question_id: DEMO.q1,
            option_id: correctId,
        });
    }

    // Position-2 question must be SPR (R1.Q4, R2.Q3 feed it a text answer).
    const q2 = tables.questions.find((q) => q.id === DEMO.q2);
    if (q2 && q2.question_type !== "SPR") {
        q2.question_type = "SPR";
        tables.question_options = tables.question_options.filter(
            (r) => r.question_id !== DEMO.q2,
        );
        tables.question_correct_options = tables.question_correct_options.filter(
            (r) => r.question_id !== DEMO.q2,
        );
        for (const accepted of ["2.5", "5/2"]) {
            tables.question_spr_accepted_answers.push({
                id: synthId(),
                question_id: DEMO.q2,
                accepted_answer: accepted,
                created_at: WINDOW_START_ISO,
            });
        }
    }

    // Pre-generated answers for a transformed question must match its new
    // type (and the question-type trigger): SPR answers become numeric
    // text, MCQ answers become option selections, preserving is_correct.
    for (const row of tables.attempt_answers) {
        if (row.question_id === DEMO.q2 && row.selected_option_id) {
            row.text_answer = row.is_correct === true ? "2.5" : "9";
            row.selected_option_id = null;
        }
        if (row.question_id === DEMO.q1 && q1WrongOptionId && row.text_answer) {
            const wasCorrect =
                q1SprCorrect !== undefined &&
                String(row.text_answer) === String(q1SprCorrect);
            row.selected_option_id = wasCorrect ? DEMO.firstOption : q1WrongOptionId;
            row.text_answer = null;
        }
    }

    const grp = tables.teacher_groups.find((g) => g.id === DEMO.group);
    if (grp) grp.teacher_id = DEMO.teacher;

    // Demo student in the demo group; eeee starts unenrolled (R3.Q4 adds).
    tables.group_memberships = tables.group_memberships.filter(
        (m) => !(m.group_id === DEMO.group && m.user_id === DEMO.extraStudent),
    );
    if (
        !tables.group_memberships.some(
            (m) => m.group_id === DEMO.group && m.user_id === DEMO.student,
        )
    ) {
        tables.group_memberships.push({
            group_id: DEMO.group,
            user_id: DEMO.student,
            joined_at: grp ? grp.created_at : WINDOW_START_ISO,
        });
    }

    // R3.Q5 creates the (group, test) assignment itself — keep it absent.
    tables.test_group_assignments = tables.test_group_assignments.filter(
        (a) => !(a.group_id === DEMO.group && a.test_id === DEMO.test),
    );

    // Submitted attempt for R2.Q5/Q6 + R4 analytics, and a deletable one
    // for R2.Q7. Attempt 555...551 is intentionally absent: R2.Q1 creates it.
    tables.test_attempts.push({
        id: DEMO.submittedAttempt,
        user_id: DEMO.student,
        test_id: DEMO.test,
        submitted_at: "2026-12-20 10:00:00+00",
        total_score: 1200,
        reading_score: 600,
        math_score: 600,
        created_at: "2026-12-20 08:00:00+00",
    });
    tables.test_attempts.push({
        id: DEMO.deletableAttempt,
        user_id: DEMO.student,
        test_id: DEMO.test,
        submitted_at: null,
        total_score: null,
        reading_score: null,
        math_score: null,
        created_at: "2026-12-21 08:00:00+00",
    });

    tables.user_review_reasons.push({
        id: DEMO.reason,
        user_id: DEMO.student,
        label: "Careless reading",
        created_at: "2026-12-20 10:00:00+00",
    });

    // Bank question 444...445 exists but is NOT linked to any section yet:
    // R1.Q6 inserts its test_questions link (position 28 of section 333),
    // after which R4.Q5 step 0 can record an omitted answer for it.
    if (!tables.questions.some((q) => q.id === "44444444-4444-4444-4444-444444444445")) {
        tables.questions.push({
            id: "44444444-4444-4444-4444-444444444445",
            question_type: "SPR",
            question_text: "Demo SPR question linked into section 333... by R1.Q6.",
            passage: null,
            explanation: "Local demo explanation.",
            difficulty: "medium",
            points: 1,
            domain: "Algebra",
            skill: "Linear equations in one variable",
            created_at: WINDOW_START_ISO,
            updated_at: WINDOW_START_ISO,
        });
        tables.question_spr_accepted_answers.push({
            id: synthId(),
            question_id: "44444444-4444-4444-4444-444444444445",
            accepted_answer: "7",
            created_at: WINDOW_START_ISO,
        });
    }
}

function generate(options: CliOptions): Tables {
    const rand = mulberry32(options.seed);
    let uuidCounter = 0;
    const nextUuid = (): string => {
        uuidCounter++;
        return `00000000-0000-4000-8000-${String(uuidCounter).padStart(12, "0")}`;
    };

    const tables: Tables = {
        profiles: [],
        roles: [],
        user_roles: [],
        teacher_groups: [],
        group_memberships: [],
        tests: [],
        test_group_assignments: [],
        test_sections: [],
        questions: [],
        question_options: [],
        question_correct_options: [],
        question_spr_accepted_answers: [],
        test_questions: [],
        test_attempts: [],
        attempt_answers: [],
        user_review_reasons: [],
        attempt_answer_reasons: [],
    };

    // Roles (fixed ids 1..3 of the deterministic uuid sequence).
    const roleIdByName = new Map<string, string>();
    for (const name of ["student", "teacher", "admin"]) {
        const id = nextUuid();
        roleIdByName.set(name, id);
        tables.roles.push({ id, name, created_at: WINDOW_START_ISO });
    }

    // Profiles + user_roles: first user is admin (when there are >2 users),
    // ~5% teachers, the rest students. Attempts are generated for students.
    // Accounts are created early in the window (first 30 days) so every
    // later timestamp (joining, assignments, submissions) can be causally
    // after account creation. Small demo sets force the 2nd and 3rd users
    // to be teachers so at least two real teachers exist for 2+ classes.
    const teacherIds: string[] = [];
    const studentIds: string[] = [];
    const profileCreatedMs = new Map<string, number>();
    let adminId: string | null = null;
    for (let n = 1; n <= options.users; n++) {
        let roleName = "student";
        if (n === 1 && options.users > 2) {
            roleName = "admin";
        } else if (options.users <= 50 && (n === 2 || n === 3) && options.users >= 5) {
            roleName = "teacher";
        } else if (n > 1 && rand() < 0.05) {
            roleName = "teacher";
        }
        const id = nextUuid();
        const createdMs = randMsBetween(rand, WINDOW_START_MS, WINDOW_START_MS + 30 * DAY_MS);
        profileCreatedMs.set(id, createdMs);
        const createdAt = isoAt(createdMs);
        if (roleName === "admin") adminId = id;
        if (roleName === "teacher") teacherIds.push(id);
        if (roleName === "student") studentIds.push(id);
        tables.profiles.push({
            id,
            username: `local_user_${n}`,
            display_name: `Local User ${n}`,
            email: `local.user${n}@example.invalid`,
            password_hash: "local-only-placeholder-hash",
            created_at: createdAt,
            updated_at: createdAt,
        });
        const roleId = roleIdByName.get(roleName);
        if (roleId === undefined) throw new Error(`Unknown role ${roleName}`);
        tables.user_roles.push({ user_id: id, role_id: roleId, assigned_at: createdAt });
    }
    // Fallback teacher principal: with very small scales (e.g. --users 1)
    // no user draws the teacher role, but teacher_groups still need a
    // teacher_id. Reuse the first student as the group teacher principal
    // (schema FK only requires an existing profile id). This keeps
    // --users 1 runnable instead of emitting an undefined teacher_id.
    if (teacherIds.length === 0 && studentIds.length > 0) {
        teacherIds.push(studentIds[0]);
    }

    // Teacher groups (classrooms): created after their teacher's account.
    // Small demo sets get exactly 2 classes from 2 teachers (so a student
    // in both classes can demo cross-class isolation); large sets get
    // ~2 classes per student and each student joins several classes.
    const groupIds: string[] = [];
    const groupTeacherId = new Map<string, string>();
    const groupCreatedMs = new Map<string, number>();
    const smallSet = options.users <= 50;
    const groupCount =
        studentIds.length === 0
            ? 1
            : smallSet
              ? 2
              : Math.max(2, Math.ceil(studentIds.length * 2));
    for (let g = 0; g < groupCount; g++) {
        const teacherId = teacherIds[g % teacherIds.length];
        const id = nextUuid();
        const teacherCreatedMs = profileCreatedMs.get(teacherId) ?? WINDOW_START_MS;
        const createdMs = randMsBetween(rand, teacherCreatedMs, teacherCreatedMs + 30 * DAY_MS);
        groupTeacherId.set(id, teacherId);
        groupCreatedMs.set(id, createdMs);
        tables.teacher_groups.push({
            id,
            teacher_id: teacherId,
            name: `Local Class ${g + 1}`,
            created_at: isoAt(createdMs),
        });
        groupIds.push(id);
    }
    // Memberships: joined after the class exists. Latest joining time per
    // student is remembered so their attempts can be forced after it.
    const maxJoinedMsByUser = new Map<string, number>();
    const joinGroup = (userId: string, groupId: string): void => {
        const gCreated = groupCreatedMs.get(groupId) ?? WINDOW_START_MS;
        const joinedMs = randMsBetween(rand, gCreated, gCreated + 45 * DAY_MS);
        tables.group_memberships.push({
            group_id: groupId,
            user_id: userId,
            joined_at: isoAt(joinedMs),
        });
        const prev = maxJoinedMsByUser.get(userId);
        if (prev === undefined || joinedMs > prev) maxJoinedMsByUser.set(userId, joinedMs);
    };
    studentIds.forEach((userId, index) => {
        if (smallSet) {
            if (index === 0) {
                for (const groupId of groupIds) joinGroup(userId, groupId);
            } else {
                joinGroup(userId, groupIds[pickInt(rand, 0, groupIds.length - 1)]);
            }
        } else {
            const picks = new Set<string>();
            while (picks.size < Math.min(3, groupIds.length)) {
                picks.add(groupIds[pickInt(rand, 0, groupIds.length - 1)]);
            }
            for (const groupId of picks) joinGroup(userId, groupId);
        }
    });

    // Tests mirroring the reference structure: 2 tests x 4 sections
    // (READING_WRITING x2 modules of 27, MATH x2 modules of 22) = 196 questions.
    const sectionPlan = [
        { sectionName: "READING_WRITING", module: 1, count: 27, domains: READING_DOMAINS, minutes: 32 },
        { sectionName: "READING_WRITING", module: 2, count: 27, domains: READING_DOMAINS, minutes: 32 },
        { sectionName: "MATH", module: 1, count: 22, domains: MATH_DOMAINS, minutes: 35 },
        { sectionName: "MATH", module: 2, count: 22, domains: MATH_DOMAINS, minutes: 35 },
    ];
    const questionsByTest = new Map<string, QuestionMeta[]>();
    const testIds: string[] = [];
    const ownerId = adminId ?? teacherIds[0] ?? studentIds[0] ?? null;

    for (let testIndex = 1; testIndex <= 2; testIndex++) {
        const testId = nextUuid();
        testIds.push(testId);
        tables.tests.push({
            id: testId,
            title: `Local Sample Test ${testIndex}`,
            description: "Locally generated sample test (not production content).",
            owner_user_id: ownerId,
            status: "published",
            visibility: "public",
            created_at: WINDOW_START_ISO,
            updated_at: WINDOW_START_ISO,
        });
        const metas: QuestionMeta[] = [];
        for (const plan of sectionPlan) {
            const sectionId = nextUuid();
            tables.test_sections.push({
                id: sectionId,
                test_id: testId,
                section_name: plan.sectionName,
                module_number: plan.module,
                time_limit_minutes: plan.minutes,
                created_at: WINDOW_START_ISO,
            });
            for (let position = 1; position <= plan.count; position++) {
                const questionId = nextUuid();
                const domain = pick(rand, plan.domains);
                const skill = pick(rand, DOMAIN_SKILLS[domain]);
                const difficulty = pick(rand, ["easy", "medium", "medium", "hard"]);
                const questionType = rand() < 0.2 ? "SPR" : "MCQ";
                const questionNumber = metas.length + position;

                tables.questions.push({
                    id: questionId,
                    question_type: questionType,
                    question_text: `Local sample (${domain} / ${skill}) question ${questionNumber}: choose the correct value.`,
                    passage: plan.sectionName === "MATH" ? null : `Local sample passage for question ${questionNumber}.`,
                    explanation: `Local sample explanation for ${skill}.`,
                    difficulty,
                    points: 1,
                    domain,
                    skill,
                    created_at: WINDOW_START_ISO,
                    updated_at: WINDOW_START_ISO,
                });

                const optionIdsByCode = new Map<string, string>();
                let correctOptionId: string | null = null;
                let correctAnswer = "";
                if (questionType === "MCQ") {
                    const correctIndex = pickInt(rand, 0, 3);
                    for (let optionIndex = 0; optionIndex < 4; optionIndex++) {
                        const optionId = nextUuid();
                        optionIdsByCode.set(OPTION_CODES[optionIndex], optionId);
                        if (optionIndex === correctIndex) {
                            correctOptionId = optionId;
                            correctAnswer = OPTION_CODES[optionIndex];
                        }
                        tables.question_options.push({
                            id: optionId,
                            question_id: questionId,
                            option_code: OPTION_CODES[optionIndex],
                            option_text: `Option ${OPTION_CODES[optionIndex]} for question ${questionNumber}`,
                            display_order: optionIndex + 1,
                        });
                    }
                    tables.question_correct_options.push({
                        question_id: questionId,
                        option_id: correctOptionId,
                    });
                } else {
                    correctAnswer = String(pickInt(rand, 2, 96));
                    tables.question_spr_accepted_answers.push({
                        id: nextUuid(),
                        question_id: questionId,
                        accepted_answer: correctAnswer,
                        created_at: WINDOW_START_ISO,
                    });
                    if (rand() < 0.5) {
                        tables.question_spr_accepted_answers.push({
                            id: nextUuid(),
                            question_id: questionId,
                            accepted_answer: `${correctAnswer}.0`,
                            created_at: WINDOW_START_ISO,
                        });
                    }
                }

                tables.test_questions.push({
                    test_section_id: sectionId,
                    question_id: questionId,
                    position,
                    created_at: WINDOW_START_ISO,
                });
                metas.push({
                    id: questionId,
                    testId,
                    sectionId,
                    sectionName: plan.sectionName,
                    module: plan.module,
                    questionType,
                    difficulty,
                    correctOptionId,
                    correctAnswer,
                    optionIdsByCode,
                });
            }
        }
        questionsByTest.set(testId, metas);
    }

    // One draft and one archived test (no sections/questions/attempts):
    // lets a demo show status filtering (R1.Q1) hiding non-published tests.
    for (const [testIndex, status, visibility] of [
        [3, "draft", "public"],
        [4, "archived", "private"],
    ] as const) {
        tables.tests.push({
            id: nextUuid(),
            title: `Local Sample Test ${testIndex}`,
            description: "Locally generated sample test (not production content).",
            owner_user_id: ownerId,
            status,
            visibility,
            created_at: WINDOW_START_ISO,
            updated_at: WINDOW_START_ISO,
        });
    }

    // Assign every published test to every class. Assignment time is after
    // the class exists, the assigner is that class's own teacher, and the
    // due date is 7-60 days after assignment.
    for (const groupId of groupIds) {
        const gCreated = groupCreatedMs.get(groupId) ?? WINDOW_START_MS;
        for (const testId of testIds) {
            const assignedMs = randMsBetween(rand, gCreated, gCreated + 14 * DAY_MS);
            const dueMs = assignedMs + pickInt(rand, 7, 60) * DAY_MS;
            tables.test_group_assignments.push({
                id: nextUuid(),
                group_id: groupId,
                test_id: testId,
                due_date: isoAt(dueMs),
                assigned_by_user_id: groupTeacherId.get(groupId) ?? ownerId,
                created_at: isoAt(assignedMs),
            });
        }
    }

    // Attempts + answers for students, spread over the last 180 days.
    const abilityByUser = new Map<string, number>();
    for (const userId of studentIds) {
        abilityByUser.set(userId, 0.8 + rand() * 0.35);
    }
    const accuracyFor = (difficulty: string): number => {
        if (difficulty === "easy") return 0.78;
        if (difficulty === "hard") return 0.45;
        return 0.62;
    };
    const scaledSectionScore = (ratio: number): number =>
        200 + Math.round((600 * ratio) / 10) * 10;

    interface AnswerDraft {
        id: string;
        attemptId: string;
        /** Test of the attempt (test_attempts.test_id). */
        testId: string;
        /** Section containing the question in that test (via test_questions). */
        testSectionId: string;
        questionId: string;
        selectedOptionId: string | null;
        textAnswer: string | null;
        isCorrect: boolean | null;
        createdAt: string;
        userId: string;
        submitted: boolean;
    }
    const answerDrafts: AnswerDraft[] = [];
    const wrongDrafts: AnswerDraft[] = [];

    for (const userId of studentIds) {
        const ability = abilityByUser.get(userId) ?? 1;
        for (let attemptIndex = 0; attemptIndex < options.attemptsPerUser; attemptIndex++) {
            const attemptId = nextUuid();
            const testId = pick(rand, testIds);
            const metas = questionsByTest.get(testId) ?? [];
            const sectional = rand() < 0.2;
            let scope = metas;
            let sectionalSection: string | null = null;
            if (sectional) {
                sectionalSection = pick(rand, ["MATH", "READING_WRITING"] as const);
                const moduleNumber = pickInt(rand, 1, 2);
                scope = metas.filter((q) => q.sectionName === sectionalSection && q.module === moduleNumber);
            }

            // Attempts happen only after the account exists and after the
            // student joined their class(es) — causal order end to end.
            const userCreatedMs = profileCreatedMs.get(userId) ?? WINDOW_START_MS;
            const earliestMs = Math.max(
                userCreatedMs,
                maxJoinedMsByUser.get(userId) ?? userCreatedMs,
            );
            let submitted = rand() < 0.85;
            let startedMs = randMsBetween(rand, earliestMs, WINDOW_END_MS - 3 * 3600 * 1000);
            // Streak tail: the first students submit on the last consecutive
            // days of the window (25-27/12) so current streaks are non-zero
            // when the demo runs around 28/12 (students 0-2: 3-day tail,
            // students 3-4: 2-day tail). Dates are absolute, not relative to
            // earliestMs, which is at most ~75 days into the window.
            const studentIndex = studentIds.indexOf(userId);
            if (options.attemptsPerUser >= 3) {
                if (studentIndex < 3 && attemptIndex >= options.attemptsPerUser - 3) {
                    const dayOffset = attemptIndex - (options.attemptsPerUser - 3);
                    startedMs =
                        Date.UTC(2026, 11, 25 + dayOffset, 9, 0, 0) +
                        pickInt(rand, 0, 3600) * 1000;
                    submitted = true;
                } else if (
                    studentIndex >= 3 &&
                    studentIndex < 5 &&
                    attemptIndex >= options.attemptsPerUser - 2
                ) {
                    const dayOffset = attemptIndex - (options.attemptsPerUser - 2);
                    startedMs =
                        Date.UTC(2026, 11, 26 + dayOffset, 9, 0, 0) +
                        pickInt(rand, 0, 3600) * 1000;
                    submitted = true;
                }
            }
            const durationMs = pickInt(rand, 20, 240) * 60000;
            if (submitted && startedMs + durationMs > WINDOW_END_MS) {
                startedMs = WINDOW_END_MS - durationMs - pickInt(rand, 0, 3600) * 1000;
            }
            const startedAt = isoAt(startedMs);
            const submittedAt = submitted ? isoAt(startedMs + durationMs) : null;
            const answeredMetas = submitted ? scope : scope.slice(0, pickInt(rand, 0, scope.length));

            let readingCorrect = 0;
            let readingTotal = 0;
            let mathCorrect = 0;
            let mathTotal = 0;

            for (const meta of answeredMetas) {
                const isOmitted = rand() < 0.05;
                const isCorrect = !isOmitted && rand() < Math.min(0.97, accuracyFor(meta.difficulty) * ability);
                let selectedOptionId: string | null = null;
                let textAnswer: string | null = null;
                if (!isOmitted) {
                    if (meta.questionType === "SPR") {
                        textAnswer = isCorrect
                            ? meta.correctAnswer
                            : String(Number(meta.correctAnswer) + pickInt(rand, 1, 3));
                    } else if (isCorrect) {
                        selectedOptionId = meta.correctOptionId;
                    } else {
                        const wrongCodes = OPTION_CODES.filter((code) => meta.correctAnswer !== code);
                        const wrongCode = pick(rand, wrongCodes);
                        selectedOptionId = meta.optionIdsByCode.get(wrongCode) ?? null;
                    }
                }

                // Omitted rows must keep is_correct NULL (schema CHECK:
                // a non-NULL is_correct requires an actual answer).
                const storedIsCorrect = submitted && !isOmitted ? isCorrect : null;
                const draft: AnswerDraft = {
                    id: nextUuid(),
                    attemptId,
                    // test_id from the attempt; test_section_id is the
                    // section holding this question in that test (the
                    // test_questions row written for meta above).
                    testId,
                    testSectionId: meta.sectionId,
                    questionId: meta.id,
                    selectedOptionId,
                    textAnswer,
                    isCorrect: storedIsCorrect,
                    createdAt: startedAt,
                    userId,
                    submitted,
                };
                answerDrafts.push(draft);
                if (submitted && !isOmitted && !isCorrect) {
                    wrongDrafts.push(draft);
                }

                if (meta.sectionName === "MATH") {
                    mathTotal++;
                    if (isCorrect) mathCorrect++;
                } else {
                    readingTotal++;
                    if (isCorrect) readingCorrect++;
                }
            }

            let totalScore: number | null = null;
            let readingScore: number | null = null;
            let mathScore: number | null = null;
            if (submitted) {
                if (sectional) {
                    if (sectionalSection === "MATH") {
                        mathScore = scaledSectionScore(mathTotal > 0 ? mathCorrect / mathTotal : 0);
                    } else {
                        readingScore = scaledSectionScore(readingTotal > 0 ? readingCorrect / readingTotal : 0);
                    }
                } else {
                    readingScore = scaledSectionScore(readingTotal > 0 ? readingCorrect / readingTotal : 0);
                    mathScore = scaledSectionScore(mathTotal > 0 ? mathCorrect / mathTotal : 0);
                    totalScore = readingScore + mathScore;
                }
            }

            tables.test_attempts.push({
                id: attemptId,
                user_id: userId,
                test_id: testId,
                submitted_at: submittedAt,
                total_score: totalScore,
                reading_score: readingScore,
                math_score: mathScore,
                created_at: startedAt,
            });
        }
    }

    for (const draft of answerDrafts) {
        // Key order = schema.sql column order:
        // id, attempt_id, test_id, test_section_id, question_id,
        // selected_option_id, text_answer, is_correct, created_at.
        tables.attempt_answers.push({
            id: draft.id,
            attempt_id: draft.attemptId,
            test_id: draft.testId,
            test_section_id: draft.testSectionId,
            question_id: draft.questionId,
            selected_option_id: draft.selectedOptionId,
            text_answer: draft.textAnswer,
            is_correct: draft.isCorrect,
            created_at: draft.createdAt,
        });
    }

    // Review reasons (the schema's "tags" for mistakes): one label per
    // (user, label), attached to a deterministic subset of wrong answers.
    const reasonIdByUserLabel = new Map<string, string>();
    for (const draft of wrongDrafts) {
        if (rand() >= 0.7) {
            continue;
        }
        const label = pick(rand, REVIEW_LABELS);
        const key = `${draft.userId}|${label}`;
        let reasonId = reasonIdByUserLabel.get(key);
        if (reasonId === undefined) {
            reasonId = nextUuid();
            reasonIdByUserLabel.set(key, reasonId);
            tables.user_review_reasons.push({
                id: reasonId,
                user_id: draft.userId,
                label,
                created_at: draft.createdAt,
            });
        }
        tables.attempt_answer_reasons.push({
            attempt_answer_id: draft.id,
            reason_id: reasonId,
            created_at: draft.createdAt,
        });
    }

    if (options.users <= 50) applyDemoUuidOverrides(tables);

    return tables;
}

// ---------------------------------------------------------------------------
// SQL / JSON output
// ---------------------------------------------------------------------------

function sqlValue(value: SqlValue | undefined, context: string): string {
    if (value === undefined) {
        // Explicit failure instead of a cryptic TypeError downstream:
        // an undefined cell means a generator bug (e.g. a missing FK
        // principal at tiny scales), never a legitimate SQL value.
        throw new Error(
            `sqlValue: undefined value at ${context}; cannot serialise as SQL (generator bug: missing value)`,
        );
    }
    if (value === null) return "NULL";
    if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
    if (typeof value === "number") return String(value);
    return `'${value.replace(/'/g, "''")}'`;
}

const SQL_HEADER = [
    "-- LOCAL ONLY — DO NOT COMMIT",
    "-- Generated locally by scripts/generate-large-dataset.ts; gitignored, never commit.",
    "",
].join("\n");

/**
 * SQL text chunks for ONE table, chunked at 500 rows so the caller can
 * append them to disk incrementally. Building one giant string for the
 * whole dataset blows past Node's max string length at large scales
 * (RangeError: Invalid string length around --users 1000).
 */
function sqlChunksForTable(tableName: keyof Tables, rows: Row[]): string[] {
    if (rows.length === 0) {
        // Zero rows at this scale (e.g. --attempts-per-user 0): no INSERT
        // is emitted for the table, only this comment, so the file still
        // loads into PostgreSQL.
        return [`-- ${tableName}: no rows at this scale; INSERT omitted.\n\n`];
    }
    const columns = Object.keys(rows[0]);
    const columnList = columns.join(", ");
    const chunkSize = 500;
    const chunks: string[] = [];
    for (let start = 0; start < rows.length; start += chunkSize) {
        const chunk = rows.slice(start, start + chunkSize);
        const tuples = chunk
            .map((row) => `(${columns.map((column) => sqlValue(row[column], `${tableName}.${column}`)).join(", ")})`)
            .join(",\n  ");
        chunks.push(`INSERT INTO ${tableName} (${columnList}) VALUES\n  ${tuples};\n\n`);
    }
    return chunks;
}

function main(): void {
    const options = parseArgs(process.argv.slice(2));
    const tables = generate(options);

    mkdirSync(options.out, { recursive: true });
    const sqlPath = join(options.out, "dataset.sql");
    const jsonPath = join(options.out, "dataset.json");

    // Stream the SQL file table by table, chunk by chunk — never build one
    // giant string (RangeError at --users 1000 scale).
    writeFileSync(sqlPath, SQL_HEADER, "utf8");
    let totalRows = 0;
    for (const tableName of TABLE_ORDER) {
        const rows = tables[tableName];
        totalRows += rows.length;
        for (const chunk of sqlChunksForTable(tableName, rows)) {
            appendFileSync(sqlPath, chunk, "utf8");
        }
    }

    // JSON is a convenience for small/manual testing only; at large scales
    // stringifying every table exceeds Node's max string length, so skip it.
    const JSON_ROW_LIMIT = 250_000;
    let wroteJson = false;
    if (totalRows <= JSON_ROW_LIMIT) {
        writeFileSync(jsonPath, JSON.stringify(tables), "utf8");
        wroteJson = true;
    }

    console.log(`Seed: ${options.seed}`);
    console.log(`Output: ${options.out}`);
    for (const tableName of TABLE_ORDER) {
        console.log(`${tableName}: ${tables[tableName].length} rows`);
    }
    console.log(`Total: ${totalRows} rows across ${TABLE_ORDER.length} tables`);
    console.log(`Wrote ${sqlPath}`);
    if (wroteJson) {
        console.log(`Wrote ${jsonPath}`);
    } else {
        console.log(
            `Skipped ${jsonPath} (${totalRows} rows > ${JSON_ROW_LIMIT} limit; SQL file is complete)`,
        );
    }
}

main();
