# Phân Công Công Việc 5 Thành Viên — Trích Xuất Dự Án RonanSAT v3 Sang Repo Mới

Tài liệu này chia toàn bộ mã nguồn **RonanSAT v3** (nhánh `main` hiện tại tại commit `ca434a6`) thành **5 phần việc tách biệt theo chiều dọc (vertical slices)** để 5 thành viên trích xuất sang repo mới và commit rải rác theo từng ngày mà **không trùng file, không giẫm chân nhau**.

---

## 1. Quy tắc phối hợp để không bị trùng commit / conflict

1. **Nguyên tắc sở hữu file (Zero-Overlap):** Mỗi file trong dự án chỉ thuộc về **1 thành viên duy nhất**. Không ai tự ý copy toàn bộ repo rồi commit một cục, và không ai sửa file thuộc phần của người khác.
2. **Thứ tự dựng repo mới (Khuyến nghị):**
   * **Ngày 1:** Thành viên 1 khởi tạo repo mới, đẩy phần khung dự án (`package.json`, `tsconfig.json`, `next.config.ts`, `app/layout.tsx`, `app/globals.css`, `lib/domain/shared`, `lib/http/BaseController.ts`, `lib/infrastructure/persistence/MongoRepository.ts`, `components/ui/*`).
   * **Ngày 2 – Ngày 5:** Cả 5 thành viên làm trên **5 nhánh riêng** (`feat/tv1-core-auth`, `feat/tv2-practice-scoring`, `feat/tv3-results-errorlog-stats`, `feat/tv4-vocab-events`, `feat/tv5-admin-seed-docs`) và commit rải rác **mỗi ngày 1–2 commit** theo lộ trình bên dưới.
   * **Ngày 6 (Ghép nối & Kiểm thử):** Merge lần lượt các nhánh vào `main` theo thứ tự: `TV1 → TV2 → TV3 → TV4 → TV5`. Riêng các file cầu nối dùng chung (`lib/container.ts`, `lib/apiPaths.ts`, `lib/infrastructure/persistence/inmemory/InMemoryRepositories.ts`, và các file barrel `index.ts`) được cập nhật theo đúng phần của mỗi người khi ghép vào `main`.
3. **Nguồn trích xuất:** Tất cả đều lấy mã nguồn đối chiếu từ repo gốc v3 (`ronansat-oop-demo`, commit `ca434a6`). Nếu thành viên dùng AI Agent, chỉ cần copy đúng **Prompt** ở Mục 4 cho thành viên đó.

---

## 2. Bảng phân chia phạm vi 5 thành viên

| Thành viên | Nhánh Git | Phạm vi chính | Trọng tâm OOP |
| :--- | :--- | :--- | :--- |
| **TV1** | `feat/tv1-core-auth` | Khung dự án, Design System, Auth, User Profile, Dashboard & Core Infrastructure | `Entity<TId>`, `ValueObject`, `DomainError`, `Page<T>`, `User -> Student/Admin`, `Email`, `BaseController`, `MongoRepository`, `Container` |
| **TV2** | `feat/tv2-practice-scoring` | Đề thi, Câu hỏi MCQ/SPR, Phòng thi, Máy tính Desmos & Chấm điểm SAT | `Question` + 3 interface (`Gradable`, `Describable`, `Comparable`), `QuestionFactory`, `Attempt` invariant, `ScoringStrategy` (Strategy + Factory), `ScaledScore` overload |
| **TV3** | `feat/tv3-results-errorlog-stats` | Xem kết quả, Sổ tay lỗi sai (Error Log) & Thống kê phân tích | `ErrorLogEntry`, `MistakeReason`, `StatisticsModels`, `ResultService`, `ErrorLogService`, `StatisticsService`, `Set` deduplication |
| **TV4** | `feat/tv4-vocab-events` | Từ vựng SAT (Leitner 5 hộp) & Hệ thống sự kiện miền (Observer Pattern) | `DomainEventBus<DomainEvents>`, `StudentProgressHandler`, `ErrorLogProjector`, `instanceof Student`, `VocabDeck`/`VocabCard` overload & `MAX_BOX`, `LeitnerScheduler` |
| **TV5** | `feat/tv5-admin-seed-docs` | Trang Quản trị Admin, Seeding dữ liệu, Script kiểm chứng, UML & Slide | `AdminService`, `AdminControllers`, `DemoSeeder`, `ProdSampleImporter`, `OOP-CHECKLIST.md`, `check:oop`, UML & Slide 38 trang |

---

## 3. Lộ trình sở hữu file & commit rải rác theo từng ngày

### Thành viên 1 — Core Foundation, UI Shell, Auth & User Profile
* **File sở hữu độc quyền:**
  * Cấu hình gốc: `.env.example`, `.gitignore`, `package.json`, `package-lock.json`, `next.config.ts`, `tsconfig.json`, `vitest.config.mjs`, `postcss.config.mjs`, `eslint.config.mjs`, `proxy.ts`, `types/next-auth.d.ts`
  * Core Domain: `lib/domain/shared/DomainError.ts`, `lib/domain/shared/Entity.ts`, `lib/domain/shared/Page.ts`, `lib/domain/shared/ValueObject.ts`, `lib/domain/user/Admin.ts`, `lib/domain/user/Email.ts`, `lib/domain/user/Role.ts`, `lib/domain/user/Student.ts`, `lib/domain/user/User.ts`
  * Ports & Auth Service: `lib/application/ports/Clock.ts`, `lib/application/ports/PasswordHasher.ts`, `lib/application/ports/repositories/IRepository.ts`, `lib/application/ports/repositories/IUserRepository.ts`, `lib/application/services/AuthService.ts`
  * Infrastructure Core & User: `lib/mongodb.ts`, `lib/axios.ts`, `lib/authOptions.ts`, `lib/infrastructure/security/BcryptPasswordHasher.ts`, `lib/infrastructure/security/SystemClock.ts`, `lib/infrastructure/persistence/MongoRepository.ts`, `lib/infrastructure/persistence/MongoUserRepository.ts`, `lib/infrastructure/persistence/schemas/UserSchema.ts`
  * HTTP Core & Auth/User: `lib/http/BaseController.ts`, `lib/http/errors/HttpErrorMapper.ts`, `lib/http/controllers/auth/RegisterController.ts`, `lib/http/controllers/user/UserSettingsControllers.ts`
  * App & UI Shell: `app/globals.css`, `app/layout.tsx`, `app/favicon.ico`, `app/auth/page.tsx`, `app/settings/page.tsx`, `app/page.tsx`, `app/api/auth/[...nextauth]/route.ts`, `app/api/auth/register/route.ts`, `app/api/user/password/route.ts`, `app/api/user/settings/route.ts`, `app/api/user/stats/route.ts`
  * Components & Assets: `components/AppShell.tsx`, `components/AuthProvider.tsx`, `components/BrandLogo.tsx`, `components/Loading.tsx`, `components/NavIcons.tsx`, `components/ui/*`, `public/file.svg`, `public/globe.svg`, `public/next.svg`, `public/vercel.svg`, `public/window.svg`, `assets/sat-png-4.png`
  * Test & UML: `tests/unit/domain/oop-foundations.test.ts`, `docs/uml/01a1-domain-users.*`, `docs/uml/08-exception-hierarchy.*`
  * *(Cầu nối khởi tạo ban đầu — chỉ chứa phần TV1 trước khi merge)*: `lib/container.ts`, `lib/apiPaths.ts`, `lib/infrastructure/persistence/inmemory/InMemoryRepositories.ts` (base `InMemoryRepository` + `InMemoryUserRepository`), các file barrel `index.ts`.
* **Lộ trình commit gợi ý:**
  * **Ngày 1:** `chore: init Next.js 16, TypeScript, Tailwind v4 and Vitest setup` (config gốc + `.gitignore` + `.env.example` + `public/*.svg`)
  * **Ngày 2:** `feat(domain): add shared OOP primitives (Entity, ValueObject, Page, DomainError) and User hierarchy`
  * **Ngày 3:** `feat(infra): add MongoRepository template, User persistence, security adapters and HttpErrorMapper`
  * **Ngày 4:** `feat(auth): add BaseController, AuthService, NextAuth config, register and user settings APIs`
  * **Ngày 5:** `feat(ui): add design system tokens, AppShell, UI primitives, auth, settings and dashboard pages`
  * **Ngày 6:** `test(domain): add OOP foundations unit tests and user/exception UML diagrams`

---

### Thành viên 2 — Test Bank, Questions (MCQ/SPR), Scoring & Practice Room
* **File sở hữu độc quyền:**
  * Domain: `lib/domain/test/*`, `lib/domain/question/*`, `lib/domain/attempt/*`, `lib/domain/scoring/*`
  * Ports & Services: `lib/application/ports/repositories/ITestRepository.ts`, `lib/application/ports/repositories/IQuestionRepository.ts`, `lib/application/ports/repositories/IAttemptRepository.ts`, `lib/application/services/TestService.ts`, `lib/application/services/PracticeService.ts`
  * Infrastructure: `lib/infrastructure/persistence/MongoTestRepository.ts`, `lib/infrastructure/persistence/MongoQuestionRepository.ts`, `lib/infrastructure/persistence/MongoAttemptRepository.ts`, `lib/infrastructure/persistence/schemas/TestSchema.ts`, `lib/infrastructure/persistence/schemas/QuestionSchema.ts`, `lib/infrastructure/persistence/schemas/AttemptSchema.ts`
  * HTTP & API: `lib/http/controllers/test/*`, `lib/http/controllers/practice/*`, `app/api/tests/**`, `app/api/questions/**`, `app/api/attempts/**`
  * UI & Test Room: `app/practice/page.tsx`, `app/sectional/page.tsx`, `app/test/[id]/page.tsx`, `components/TestEngine.tsx`, `components/TestLayout.tsx`, `components/QuestionViewer.tsx`, `components/RichText.tsx`, `components/DesmosCalculator.tsx`, `public/demo-figures/*`
  * Tests & UML: `tests/unit/domain/question-spr.test.ts`, `tests/unit/domain/attempt.test.ts`, `tests/unit/domain/scoring.test.ts`, `docs/uml/01a2-domain-questions.*`, `docs/uml/01b1-domain-attempt.*`, `docs/uml/02-scoring-strategy.*`
  * *(Khi ghép `main`)*: thêm `InMemoryTestRepository`, `InMemoryQuestionRepository`, `InMemoryAttemptRepository` vào `InMemoryRepositories.ts`, đăng ký `TestService`, `PracticeService` và các controller `test`/`practice` vào `lib/container.ts` & barrel `index.ts`.
* **Lộ trình commit gợi ý:**
  * **Ngày 2:** `feat(domain): add Test, Section, Question hierarchy with Gradable/Describable/Comparable interfaces`
  * **Ngày 3:** `feat(domain): add Attempt aggregate invariants and FullLength/Sectional scoring strategies`
  * **Ngày 4:** `feat(app): add TestService, PracticeService and Mongo repositories for tests, questions and attempts`
  * **Ngày 5:** `feat(http): add test and practice controllers and Next.js API routes`
  * **Ngày 6:** `feat(ui): add practice library and Bluebook-style test room (MCQ, SPR, Desmos, KaTeX)`
  * **Ngày 7:** `test(domain): add unit tests for SPR matching, attempt invariants and scoring strategies`

---

### Thành viên 3 — Results, Error Log & Statistics Analytics
* **File sở hữu độc quyền:**
  * Domain: `lib/domain/errorlog/*`, `lib/domain/statistics/*`
  * Ports & Services: `lib/application/ports/repositories/IErrorLogRepository.ts`, `lib/application/services/ResultService.ts`, `lib/application/services/ErrorLogService.ts`, `lib/application/services/StatisticsService.ts`
  * Infrastructure: `lib/infrastructure/persistence/MongoErrorLogRepository.ts`, `lib/infrastructure/persistence/schemas/ErrorLogSchema.ts`
  * HTTP & API: `lib/http/controllers/results/*`, `lib/http/controllers/errorlog/*`, `lib/http/controllers/statistics/GetStatisticsController.ts`, `app/api/results/**`, `app/api/error-log/**`, `app/api/statistics/route.ts`
  * UI & Charts: `app/results/page.tsx`, `app/results/[id]/page.tsx`, `app/review/page.tsx`, `app/error-log/page.tsx`, `app/statistics/page.tsx`, `components/ActivityHeatmap.tsx`
  * Tests & UML: `tests/unit/domain/user-and-errorlog.test.ts`, `docs/uml/03a1-layered-practice-vocab.*`, `docs/uml/04a-use-case-student.*`
  * *(Khi ghép `main`)*: thêm `InMemoryErrorLogRepository` vào `InMemoryRepositories.ts`, đăng ký `ResultService`, `ErrorLogService`, `StatisticsService` và controller `results`/`errorlog`/`statistics` vào `lib/container.ts` & barrel `index.ts`.
* **Lộ trình commit gợi ý:**
  * **Ngày 2:** `feat(domain): add ErrorLogEntry, MistakeReason and Statistics read models`
  * **Ngày 3:** `feat(app): add ResultService, ErrorLogService, StatisticsService and MongoErrorLogRepository`
  * **Ngày 4:** `feat(http): add results, error-log and statistics controllers and API routes`
  * **Ngày 5:** `feat(ui): add results history, score breakdown detail and review dialog`
  * **Ngày 6:** `feat(ui): add deduplicated error log workspace and 12-week statistics dashboard`
  * **Ngày 7:** `test(domain): add error log unit tests and student use-case UML diagrams`

---

### Thành viên 4 — Vocabulary (Leitner SRS) & Domain Events (Observer Pattern)
* **File sở hữu độc quyền:**
  * Domain: `lib/domain/events/*`, `lib/domain/vocab/*`
  * Application: `lib/application/eventhandlers/*`, `lib/application/ports/repositories/IVocabDeckRepository.ts`, `lib/application/ports/repositories/IVocabCardRepository.ts`, `lib/application/services/VocabService.ts`
  * Infrastructure: `lib/infrastructure/persistence/MongoVocabDeckRepository.ts`, `lib/infrastructure/persistence/MongoVocabCardRepository.ts`, `lib/infrastructure/persistence/schemas/VocabDeckSchema.ts`, `lib/infrastructure/persistence/schemas/VocabCardSchema.ts`
  * HTTP & API: `lib/http/controllers/vocab/VocabControllers.ts`, `app/api/vocab/**`
  * UI: `app/vocab/page.tsx`
  * Tests & UML: `tests/unit/domain/vocab-leitner.test.ts`, `tests/unit/application/events-and-errors.test.ts`, `docs/uml/01b2-domain-vocab.*`, `docs/uml/05-sequence-submit-attempt.*`, `docs/uml/05a-sequence-submit-attempt.*`, `docs/uml/05b-sequence-publish-handlers.*`, `docs/uml/06-sequence-vocab-review.*`, `docs/uml/07-observer-events.*`
  * *(Khi ghép `main`)*: thêm `InMemoryVocabDeckRepository`, `InMemoryVocabCardRepository` vào `InMemoryRepositories.ts`, đăng ký `DomainEventBus`, `StudentProgressHandler`, `ErrorLogProjector`, `LeitnerScheduler`, `VocabService` và `VocabControllers` vào `lib/container.ts` & barrel `index.ts`.
* **Lộ trình commit gợi ý:**
  * **Ngày 2:** `feat(events): add typed DomainEventBus and DomainEvents map for Observer pattern`
  * **Ngày 3:** `feat(vocab): add VocabDeck, VocabCard (overloaded review + MAX_BOX) and LeitnerScheduler`
  * **Ngày 4:** `feat(app): add StudentProgressHandler, ErrorLogProjector, VocabService and Mongo vocab repositories`
  * **Ngày 5:** `feat(http): add vocabulary controllers and deck/card/review API routes`
  * **Ngày 6:** `feat(ui): add vocabulary decks library and Leitner flashcard study flow`
  * **Ngày 7:** `test(events): add Leitner, Observer event bus and exception chaining unit tests + UML`

---

### Thành viên 5 — Admin Studio, Seeding, Verification Scripts, OOP Checklist, Docs & Slides
* **File sở hữu độc quyền:**
  * Application & HTTP Admin: `lib/application/services/AdminService.ts`, `lib/http/controllers/admin/AdminControllers.ts`, `app/api/admin/**`
  * UI Admin: `app/admin/page.tsx`
  * Seed & Data: `data/prod-sample-tests.json`, `lib/infrastructure/seed/DemoSeeder.ts`, `lib/infrastructure/seed/ProdSampleImporter.ts`, `lib/seedData.ts`, `seed.ts`
  * Scripts & Tooling: `scripts/demo.ts`, `scripts/check-oop-checklist.ts`, `scripts/verify-endpoints.ts`, `scripts/fetch-demo-figures.ts`, `scripts/take-screenshots.ts`, `scripts/take-screenshots-v2.ts`, `scripts/check_preview.py`
  * Tests & Docs: `tests/unit/application/services.test.ts`, `README.md`, `docs/v2/*`, `docs/v3/OOP-CHECKLIST.md`, `docs/screenshots/**`, `docs/uml/01a-domain-class.*`, `docs/uml/01b-domain-class.*`, `docs/uml/03a-layered-architecture.*`, `docs/uml/03a2-layered-auth-admin.*`, `docs/uml/03b-repository-architecture.*`, `docs/uml/04-use-case.*`, `docs/uml/04b-use-case-admin.*`, `slides/*`
  * *(Khi ghép `main`)*: đăng ký `AdminService` và `AdminControllers` vào `lib/container.ts`, sau đó chạy `npm test`, `npm run check:oop`, `npm run build` để nghiệm thu toàn repo.
* **Lộ trình commit gợi ý:**
  * **Ngày 2:** `feat(admin): add AdminService, AdminControllers and admin API routes`
  * **Ngày 3:** `feat(ui): add Admin Studio (overview metrics, test/question CRUD, user roles, system vocab)`
  * **Ngày 4:** `feat(seed): add ProdSampleImporter, DemoSeeder, prod-sample-tests.json and one-command demo launcher`
  * **Ngày 5:** `test(app): add application services integration tests and OOP checklist verifier script`
  * **Ngày 6:** `docs(uml): add architecture docs, v3 OOP checklist, README, screenshots and overview UML`
  * **Ngày 7:** `docs(slides): add 38-slide LaTeX presentation deck, preview renders and speaker script`

> **Lưu ý file rác/nháp cũ ở root (không đưa vào repo mới):** `dump.py`, `dump.ts`, `parse_and_seed.ts`, `math_sample.txt`, `reading_sample.txt`, `mermaid-config-test.json`, `question_bank/*.pdf` (chỉ giữ lại nếu cần dữ liệu thô ban đầu).

---

## 4. Prompt copy-paste cho từng thành viên

Mỗi thành viên chỉ cần mở repo gốc `ronansat-oop-demo` (v3) và repo mới được cấp, rồi đưa đúng prompt tương ứng dưới đây cho AI (hoặc làm theo từng ngày).

### Prompt cho Thành viên 1 (Core, Design System, Auth & User)
```text
Tôi đang được phân công phần "Thành viên 1: Core Foundation, Design System, Auth & User Profile" để trích xuất từ repo nguồn RonanSAT v3 (nhánh main, commit ca434a6) sang một repo Git mới, chia thành 6 commit rải rác theo từng ngày.

QUY TẮC BẮT BUỘC:
1. CHỈ trích xuất và commit đúng danh sách file thuộc phạm vi của Thành viên 1 bên dưới. TUYỆT ĐỐI KHÔNG copy hay sửa file của Thành viên 2, 3, 4, 5 (không lấy test/question/attempt/scoring, errorlog/statistics, vocab/events, admin/seed/slides).
2. Làm việc trên nhánh `feat/tv1-core-auth`.
3. Ở các file cầu nối (`lib/container.ts`, `lib/apiPaths.ts`, `lib/infrastructure/persistence/inmemory/InMemoryRepositories.ts`, và các file `index.ts`), ở bước dựng khung này CHỈ export/wire những class của Thành viên 1 để repo compile sạch, không import file chưa tồn tại của TV2–TV5.

DANH SÁCH FILE CỦA TÔI:
- Config gốc: `.env.example`, `.gitignore`, `package.json`, `package-lock.json`, `next.config.ts`, `tsconfig.json`, `vitest.config.mjs`, `postcss.config.mjs`, `eslint.config.mjs`, `proxy.ts`, `types/next-auth.d.ts`
- Domain: `lib/domain/shared/*`, `lib/domain/user/*`, `lib/domain/index.ts`
- Application: `lib/application/ports/Clock.ts`, `PasswordHasher.ts`, `repositories/IRepository.ts`, `repositories/IUserRepository.ts`, `services/AuthService.ts`, các `index.ts` tương ứng
- Infrastructure & HTTP: `lib/mongodb.ts`, `lib/axios.ts`, `lib/apiPaths.ts`, `lib/authOptions.ts`, `lib/infrastructure/security/*`, `lib/infrastructure/persistence/MongoRepository.ts`, `MongoUserRepository.ts`, `schemas/UserSchema.ts`, `inmemory/InMemoryRepositories.ts` (chỉ base + `InMemoryUserRepository`), `lib/http/BaseController.ts`, `lib/http/errors/HttpErrorMapper.ts`, `lib/http/controllers/auth/RegisterController.ts`, `lib/http/controllers/user/UserSettingsControllers.ts`, `lib/container.ts` (chỉ wire Auth & User)
- UI & API: `app/globals.css`, `app/layout.tsx`, `app/favicon.ico`, `app/auth/page.tsx`, `app/settings/page.tsx`, `app/page.tsx`, `app/api/auth/**`, `app/api/user/**`, `components/AppShell.tsx`, `AuthProvider.tsx`, `BrandLogo.tsx`, `Loading.tsx`, `NavIcons.tsx`, `components/ui/*`, `public/*.svg`, `assets/sat-png-4.png`
- Test & UML: `tests/unit/domain/oop-foundations.test.ts`, `docs/uml/01a1-domain-users.*`, `docs/uml/08-exception-hierarchy.*`

LỘ TRÌNH 6 COMMIT RẢI THEO NGÀY (hãy tạo từng commit sạch sẽ theo đúng thứ tự):
- Commit 1 (Ngày 1): `chore: init Next.js 16, TypeScript, Tailwind v4 and Vitest setup`
- Commit 2 (Ngày 2): `feat(domain): add shared OOP primitives (Entity, ValueObject, Page, DomainError) and User hierarchy`
- Commit 3 (Ngày 3): `feat(infra): add MongoRepository template, User persistence, security adapters and HttpErrorMapper`
- Commit 4 (Ngày 4): `feat(auth): add BaseController, AuthService, NextAuth config, register and user settings APIs`
- Commit 5 (Ngày 5): `feat(ui): add design system tokens, AppShell, UI primitives, auth, settings and dashboard pages`
- Commit 6 (Ngày 6): `test(domain): add OOP foundations unit tests and user/exception UML diagrams`

Sau mỗi commit, kiểm tra `npx tsc --noEmit` (ở phạm vi đã wire) và đảm bảo `git status` không sót file của người khác.
```

---

### Prompt cho Thành viên 2 (Test Bank, Questions MCQ/SPR, Scoring & Practice Room)
```text
Tôi đang được phân công phần "Thành viên 2: Test Bank, Questions (MCQ/SPR), Scoring & Practice Room" để trích xuất từ repo nguồn RonanSAT v3 (nhánh main, commit ca434a6) sang repo Git mới trên nhánh `feat/tv2-practice-scoring`, chia thành 6 commit rải rác theo từng ngày.

QUY TẮC BẮT BUỘC:
1. CHỈ trích xuất và commit đúng danh sách file thuộc phạm vi Thành viên 2 bên dưới. TUYỆT ĐỐI KHÔNG sửa hay commit lại các file của TV1 (shared/user/auth/ui shell), TV3 (results/errorlog/statistics), TV4 (vocab/events) hay TV5 (admin/seed/slides).
2. Khi làm việc trên nhánh riêng `feat/tv2-practice-scoring` (tách từ nền TV1), chỉ thêm phần của TV2 vào `lib/container.ts`, `InMemoryRepositories.ts` và các barrel `index.ts` ở bước ghép nối cuối.

DANH SÁCH FILE CỦA TÔI:
- Domain: `lib/domain/test/*`, `lib/domain/question/*`, `lib/domain/attempt/*`, `lib/domain/scoring/*`
- Application: `lib/application/ports/repositories/ITestRepository.ts`, `IQuestionRepository.ts`, `IAttemptRepository.ts`, `lib/application/services/TestService.ts`, `lib/application/services/PracticeService.ts`
- Infrastructure: `lib/infrastructure/persistence/MongoTestRepository.ts`, `MongoQuestionRepository.ts`, `MongoAttemptRepository.ts`, `schemas/TestSchema.ts`, `schemas/QuestionSchema.ts`, `schemas/AttemptSchema.ts`
- HTTP & API: `lib/http/controllers/test/*`, `lib/http/controllers/practice/*`, `app/api/tests/**`, `app/api/questions/**`, `app/api/attempts/**`
- UI & Test Room: `app/practice/page.tsx`, `app/sectional/page.tsx`, `app/test/[id]/page.tsx`, `components/TestEngine.tsx`, `components/TestLayout.tsx`, `components/QuestionViewer.tsx`, `components/RichText.tsx`, `components/DesmosCalculator.tsx`, `public/demo-figures/*`
- Tests & UML: `tests/unit/domain/question-spr.test.ts`, `tests/unit/domain/attempt.test.ts`, `tests/unit/domain/scoring.test.ts`, `docs/uml/01a2-domain-questions.*`, `docs/uml/01b1-domain-attempt.*`, `docs/uml/02-scoring-strategy.*`

LỘ TRÌNH 6 COMMIT RẢI THEO NGÀY:
- Commit 1 (Ngày 2): `feat(domain): add Test, Section, Question hierarchy with Gradable/Describable/Comparable interfaces`
- Commit 2 (Ngày 3): `feat(domain): add Attempt aggregate invariants and FullLength/Sectional scoring strategies`
- Commit 3 (Ngày 4): `feat(app): add TestService, PracticeService and Mongo repositories for tests, questions and attempts`
- Commit 4 (Ngày 5): `feat(http): add test and practice controllers and Next.js API routes`
- Commit 5 (Ngày 6): `feat(ui): add practice library and Bluebook-style test room (MCQ, SPR, Desmos, KaTeX)`
- Commit 6 (Ngày 7): `test(domain): add unit tests for SPR matching, attempt invariants and scoring strategies`

Chạy `npx vitest run tests/unit/domain/question-spr.test.ts tests/unit/domain/attempt.test.ts tests/unit/domain/scoring.test.ts` để xác nhận pass trước khi push.
```

---

### Prompt cho Thành viên 3 (Results, Error Log & Statistics)
```text
Tôi đang được phân công phần "Thành viên 3: Results, Error Log & Statistics Analytics" để trích xuất từ repo nguồn RonanSAT v3 (nhánh main, commit ca434a6) sang repo Git mới trên nhánh `feat/tv3-results-errorlog-stats`, chia thành 6 commit rải rác theo từng ngày.

QUY TẮC BẮT BUỘC:
1. CHỈ trích xuất và commit đúng danh sách file thuộc phạm vi Thành viên 3 bên dưới. TUYỆT ĐỐI KHÔNG sửa hay commit lại file của TV1, TV2, TV4 hay TV5.
2. Chỉ bổ sung `InMemoryErrorLogRepository` vào `InMemoryRepositories.ts`, và đăng ký `ResultService`, `ErrorLogService`, `StatisticsService` cùng controller tương ứng vào `lib/container.ts` / `index.ts` ở bước tích hợp vào `main`.

DANH SÁCH FILE CỦA TÔI:
- Domain: `lib/domain/errorlog/*`, `lib/domain/statistics/*`
- Application: `lib/application/ports/repositories/IErrorLogRepository.ts`, `lib/application/services/ResultService.ts`, `lib/application/services/ErrorLogService.ts`, `lib/application/services/StatisticsService.ts`
- Infrastructure: `lib/infrastructure/persistence/MongoErrorLogRepository.ts`, `lib/infrastructure/persistence/schemas/ErrorLogSchema.ts`
- HTTP & API: `lib/http/controllers/results/*`, `lib/http/controllers/errorlog/*`, `lib/http/controllers/statistics/GetStatisticsController.ts`, `app/api/results/**`, `app/api/error-log/**`, `app/api/statistics/route.ts`
- UI: `app/results/page.tsx`, `app/results/[id]/page.tsx`, `app/review/page.tsx`, `app/error-log/page.tsx`, `app/statistics/page.tsx`, `components/ActivityHeatmap.tsx`
- Tests & UML: `tests/unit/domain/user-and-errorlog.test.ts`, `docs/uml/03a1-layered-practice-vocab.*`, `docs/uml/04a-use-case-student.*`

LỘ TRÌNH 6 COMMIT RẢI THEO NGÀY:
- Commit 1 (Ngày 2): `feat(domain): add ErrorLogEntry, MistakeReason and Statistics read models`
- Commit 2 (Ngày 3): `feat(app): add ResultService, ErrorLogService, StatisticsService and MongoErrorLogRepository`
- Commit 3 (Ngày 4): `feat(http): add results, error-log and statistics controllers and API routes`
- Commit 4 (Ngày 5): `feat(ui): add results history, score breakdown detail and review dialog`
- Commit 5 (Ngày 6): `feat(ui): add deduplicated error log workspace and 12-week statistics dashboard`
- Commit 6 (Ngày 7): `test(domain): add error log unit tests and student use-case UML diagrams`

Chạy `npx vitest run tests/unit/domain/user-and-errorlog.test.ts` để kiểm tra pass trước khi push.
```

---

### Prompt cho Thành viên 4 (Vocabulary Leitner SRS & Domain Events Observer)
```text
Tôi đang được phân công phần "Thành viên 4: Vocabulary (Leitner SRS) & Domain Events (Observer Pattern)" để trích xuất từ repo nguồn RonanSAT v3 (nhánh main, commit ca434a6) sang repo Git mới trên nhánh `feat/tv4-vocab-events`, chia thành 6 commit rải rác theo từng ngày.

QUY TẮC BẮT BUỘC:
1. CHỈ trích xuất và commit đúng danh sách file thuộc phạm vi Thành viên 4 bên dưới. TUYỆT ĐỐI KHÔNG sửa hay commit lại file của TV1, TV2, TV3 hay TV5.
2. Ở bước tích hợp vào `main`, chỉ thêm `InMemoryVocabDeckRepository`, `InMemoryVocabCardRepository` vào `InMemoryRepositories.ts` và đăng ký `DomainEventBus`, `StudentProgressHandler`, `ErrorLogProjector`, `LeitnerScheduler`, `VocabService`, `VocabControllers` vào `lib/container.ts` / `index.ts`.

DANH SÁCH FILE CỦA TÔI:
- Domain: `lib/domain/events/*`, `lib/domain/vocab/*`
- Application: `lib/application/eventhandlers/*`, `lib/application/ports/repositories/IVocabDeckRepository.ts`, `IVocabCardRepository.ts`, `lib/application/services/VocabService.ts`
- Infrastructure: `lib/infrastructure/persistence/MongoVocabDeckRepository.ts`, `MongoVocabCardRepository.ts`, `schemas/VocabDeckSchema.ts`, `schemas/VocabCardSchema.ts`
- HTTP & API: `lib/http/controllers/vocab/VocabControllers.ts`, `app/api/vocab/**`
- UI: `app/vocab/page.tsx`
- Tests & UML: `tests/unit/domain/vocab-leitner.test.ts`, `tests/unit/application/events-and-errors.test.ts`, `docs/uml/01b2-domain-vocab.*`, `docs/uml/05-sequence-submit-attempt.*`, `docs/uml/05a-sequence-submit-attempt.*`, `docs/uml/05b-sequence-publish-handlers.*`, `docs/uml/06-sequence-vocab-review.*`, `docs/uml/07-observer-events.*`

LỘ TRÌNH 6 COMMIT RẢI THEO NGÀY:
- Commit 1 (Ngày 2): `feat(events): add typed DomainEventBus and DomainEvents map for Observer pattern`
- Commit 2 (Ngày 3): `feat(vocab): add VocabDeck, VocabCard (overloaded review + MAX_BOX) and LeitnerScheduler`
- Commit 3 (Ngày 4): `feat(app): add StudentProgressHandler, ErrorLogProjector, VocabService and Mongo vocab repositories`
- Commit 4 (Ngày 5): `feat(http): add vocabulary controllers and deck/card/review API routes`
- Commit 5 (Ngày 6): `feat(ui): add vocabulary decks library and Leitner flashcard study flow`
- Commit 6 (Ngày 7): `test(events): add Leitner, Observer event bus and exception chaining unit tests + UML`

Chạy `npx vitest run tests/unit/domain/vocab-leitner.test.ts tests/unit/application/events-and-errors.test.ts` để xác nhận pass trước khi push.
```

---

### Prompt cho Thành viên 5 (Admin Studio, Seeding, Verification, Docs & Slides)
```text
Tôi đang được phân công phần "Thành viên 5: Admin Studio, Seeding, Verification Scripts, OOP Checklist, Docs & Slides" để trích xuất từ repo nguồn RonanSAT v3 (nhánh main, commit ca434a6) sang repo Git mới trên nhánh `feat/tv5-admin-seed-docs`, chia thành 6 commit rải rác theo từng ngày.

QUY TẮC BẮT BUỘC:
1. CHỈ trích xuất và commit đúng danh sách file thuộc phạm vi Thành viên 5 bên dưới. TUYỆT ĐỐI KHÔNG sửa hay commit lại file của TV1, TV2, TV3 hay TV4.
2. Không lấy các file nháp cũ ở root như `dump.py`, `dump.ts`, `parse_and_seed.ts`, `math_sample.txt`, `reading_sample.txt`, `mermaid-config-test.json`.
3. Ở bước tích hợp cuối cùng sau khi TV1–TV4 đã merge lên `main`, đăng ký `AdminService` và `AdminControllers` vào `lib/container.ts`, rồi chạy full `npm test`, `npm run check:oop` và `npm run build` để nghiệm thu dự án.

DANH SÁCH FILE CỦA TÔI:
- Application & HTTP Admin: `lib/application/services/AdminService.ts`, `lib/http/controllers/admin/AdminControllers.ts`, `app/api/admin/**`
- UI Admin: `app/admin/page.tsx`
- Data & Seeding: `data/prod-sample-tests.json`, `lib/infrastructure/seed/DemoSeeder.ts`, `lib/infrastructure/seed/ProdSampleImporter.ts`, `lib/seedData.ts`, `seed.ts`
- Scripts: `scripts/demo.ts`, `scripts/check-oop-checklist.ts`, `scripts/verify-endpoints.ts`, `scripts/fetch-demo-figures.ts`, `scripts/take-screenshots.ts`, `scripts/take-screenshots-v2.ts`, `scripts/check_preview.py`
- Tests & Docs: `tests/unit/application/services.test.ts`, `README.md`, `docs/v2/*`, `docs/v3/OOP-CHECKLIST.md`, `docs/screenshots/**`, `docs/uml/01a-domain-class.*`, `docs/uml/01b-domain-class.*`, `docs/uml/03a-layered-architecture.*`, `docs/uml/03a2-layered-auth-admin.*`, `docs/uml/03b-repository-architecture.*`, `docs/uml/04-use-case.*`, `docs/uml/04b-use-case-admin.*`, `slides/*`

LỘ TRÌNH 6 COMMIT RẢI THEO NGÀY:
- Commit 1 (Ngày 2): `feat(admin): add AdminService, AdminControllers and admin API routes`
- Commit 2 (Ngày 3): `feat(ui): add Admin Studio (overview metrics, test/question CRUD, user roles, system vocab)`
- Commit 3 (Ngày 4): `feat(seed): add ProdSampleImporter, DemoSeeder, prod-sample-tests.json and one-command demo launcher`
- Commit 4 (Ngày 5): `test(app): add application services integration tests and OOP checklist verifier script`
- Commit 5 (Ngày 6): `docs(uml): add architecture docs, v3 OOP checklist, README, screenshots and overview UML`
- Commit 6 (Ngày 7): `docs(slides): add 38-slide LaTeX presentation deck, preview renders and speaker script`

Sau khi ghép đủ 5 người trên `main`, chạy `npm test` (79 tests) và `npm run check:oop` (48 rows) để xác nhận toàn bộ hệ thống chạy xanh.
```
