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

import { mkdirSync, writeFileSync } from "node:fs";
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

// Fixed anchor so output does not depend on the wall clock (180-day window).
const WINDOW_END_MS = Date.UTC(2026, 5, 30, 12, 0, 0); // 2026-06-30T12:00:00Z
const WINDOW_START_ISO = new Date(WINDOW_END_MS - 180 * 24 * 60 * 60 * 1000).toISOString();
const WINDOW_DAYS = 180;

function isoWithinWindow(rand: Rand): string {
    const offsetMs = pickInt(rand, 0, WINDOW_DAYS * 24 * 60 * 60 - 1) * 1000;
    return new Date(WINDOW_END_MS - offsetMs).toISOString().replace("T", " ").replace("Z", "+00");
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
    const teacherIds: string[] = [];
    const studentIds: string[] = [];
    let adminId: string | null = null;
    for (let n = 1; n <= options.users; n++) {
        let roleName = "student";
        if (n === 1 && options.users > 2) {
            roleName = "admin";
        } else if (n > 1 && rand() < 0.05) {
            roleName = "teacher";
        }
        const id = nextUuid();
        const createdAt = isoWithinWindow(rand);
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

    // Teacher groups (classrooms): one group per ~25 students.
    const groupIds: string[] = [];
    const groupCount = studentIds.length > 0 ? Math.max(1, Math.ceil(studentIds.length / 25)) : 0;
    for (let g = 0; g < groupCount; g++) {
        const teacherId = teacherIds[g % teacherIds.length];
        const id = nextUuid();
        tables.teacher_groups.push({
            id,
            teacher_id: teacherId,
            name: `Local Class ${g + 1}`,
            created_at: isoWithinWindow(rand),
        });
        groupIds.push(id);
    }
    studentIds.forEach((userId, index) => {
        tables.group_memberships.push({
            group_id: groupIds[index % groupIds.length],
            user_id: userId,
            joined_at: isoWithinWindow(rand),
        });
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

    // Assign every test to every class (due dates inside the window end).
    for (const groupId of groupIds) {
        for (const testId of testIds) {
            tables.test_group_assignments.push({
                id: nextUuid(),
                group_id: groupId,
                test_id: testId,
                due_date: isoWithinWindow(rand),
                assigned_by_user_id: ownerId,
                created_at: WINDOW_START_ISO,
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

            const submitted = rand() < 0.85;
            const startedAt = isoWithinWindow(rand);
            const submittedAt = submitted
                ? new Date(new Date(startedAt).getTime() + pickInt(rand, 20, 240) * 60000)
                      .toISOString()
                      .replace("T", " ")
                      .replace("Z", "+00")
                : null;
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

function buildSql(tables: Tables): string {
    const lines: string[] = [
        "-- LOCAL ONLY — DO NOT COMMIT",
        "-- Generated locally by scripts/generate-large-dataset.ts; gitignored, never commit.",
        "",
    ];
    for (const tableName of TABLE_ORDER) {
        const rows = tables[tableName];
        if (rows.length === 0) {
            // Zero rows at this scale (e.g. --attempts-per-user 0): no
            // INSERT is emitted for the table, only this comment, so
            // the file still loads into PostgreSQL.
            lines.push(`-- ${tableName}: no rows at this scale; INSERT omitted.`, "");
            continue;
        }
        const columns = Object.keys(rows[0]);
        const columnList = columns.join(", ");
        const chunkSize = 500;
        for (let start = 0; start < rows.length; start += chunkSize) {
            const chunk = rows.slice(start, start + chunkSize);
            const tuples = chunk
                .map((row) => `(${columns.map((column) => sqlValue(row[column], `${tableName}.${column}`)).join(", ")})`)
                .join(",\n  ");
            lines.push(`INSERT INTO ${tableName} (${columnList}) VALUES`, `  ${tuples};`, "");
        }
    }
    return lines.join("\n");
}

function main(): void {
    const options = parseArgs(process.argv.slice(2));
    const tables = generate(options);

    mkdirSync(options.out, { recursive: true });
    const sqlPath = join(options.out, "dataset.sql");
    const jsonPath = join(options.out, "dataset.json");
    writeFileSync(sqlPath, buildSql(tables), "utf8");
    writeFileSync(jsonPath, JSON.stringify(tables), "utf8");

    console.log(`Seed: ${options.seed}`);
    console.log(`Output: ${options.out}`);
    let totalRows = 0;
    for (const tableName of TABLE_ORDER) {
        const count = tables[tableName].length;
        totalRows += count;
        console.log(`${tableName}: ${count} rows`);
    }
    console.log(`Total: ${totalRows} rows across ${TABLE_ORDER.length} tables`);
    console.log(`Wrote ${sqlPath}`);
    console.log(`Wrote ${jsonPath}`);
}

main();
