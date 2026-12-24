import { BcryptPasswordHasher } from "./infrastructure/security/BcryptPasswordHasher";
import { SystemClock } from "./infrastructure/security/SystemClock";
import { DomainEventBus, DomainEvents } from "./domain/events";
import { StudentProgressHandler } from "./application/eventhandlers/StudentProgressHandler";
import { ErrorLogProjector } from "./application/eventhandlers/ErrorLogProjector";

import { SupabaseUserRepository } from "./infrastructure/persistence/supabase/SupabaseUserRepository";
import { SupabaseTestRepository } from "./infrastructure/persistence/supabase/SupabaseTestRepository";
import { SupabaseQuestionRepository } from "./infrastructure/persistence/supabase/SupabaseQuestionRepository";
import { SupabaseAttemptRepository } from "./infrastructure/persistence/supabase/SupabaseAttemptRepository";
import { SupabaseErrorLogRepository } from "./infrastructure/persistence/supabase/SupabaseErrorLogRepository";

import { AuthService } from "./application/services/AuthService";
import { TestService } from "./application/services/TestService";
import { PracticeService } from "./application/services/PracticeService";
import { ResultService } from "./application/services/ResultService";
import { ErrorLogService } from "./application/services/ErrorLogService";
import { StatisticsService } from "./application/services/StatisticsService";
import { AdminService } from "./application/services/AdminService";

import { RegisterController } from "./http/controllers/auth/RegisterController";
import {
    GetTestsController,
    GetTestByIdController,
    GetQuestionsController,
    GetQuestionExplanationController,
} from "./http/controllers/test";
import {
    StartAttemptController,
    RecordAnswerController,
    SubmitAttemptController,
} from "./http/controllers/practice";
import {
    GetResultsController,
    GetResultDetailController,
    CreateResultController,
} from "./http/controllers/results";
import {
    GetErrorLogController,
    UpdateErrorLogController,
    RetryErrorLogController,
} from "./http/controllers/errorlog";
import { GetStatisticsController } from "./http/controllers/statistics/GetStatisticsController";
import {
    AdminMetricsController,
    AdminTestsController,
    AdminTestDetailController,
    AdminQuestionsController,
    AdminQuestionDetailController,
    AdminUsersController,
    AdminUserRoleController,
} from "./http/controllers/admin/AdminControllers";
import {
    UserSettingsController,
    UserPasswordController,
    UserStatsController,
} from "./http/controllers/user/UserSettingsControllers";

/**
 * Dependency Injection Container and Composition Root.
 * Assembles all domain, application, infrastructure, and presentation components.
 * Patterns: Singleton Pattern, Composition Root, Dependency Injection.
 */
export class Container {
    private static instance: Container | null = null;

    // Infrastructure ports
    public readonly passwordHasher: BcryptPasswordHasher;
    public readonly clock: SystemClock;
    public readonly eventBus: DomainEventBus<DomainEvents>;

    // Repositories
    public readonly userRepository: SupabaseUserRepository;
    public readonly testRepository: SupabaseTestRepository;
    public readonly questionRepository: SupabaseQuestionRepository;
    public readonly attemptRepository: SupabaseAttemptRepository;
    public readonly errorLogRepository: SupabaseErrorLogRepository;

    // Application Services
    public readonly authService: AuthService;
    public readonly testService: TestService;
    public readonly practiceService: PracticeService;
    public readonly resultService: ResultService;
    public readonly errorLogService: ErrorLogService;
    public readonly statisticsService: StatisticsService;
    public readonly adminService: AdminService;

    // Controllers
    public readonly registerController: RegisterController;
    public readonly getTestsController: GetTestsController;
    public readonly getTestByIdController: GetTestByIdController;
    public readonly getQuestionsController: GetQuestionsController;
    public readonly getQuestionExplanationController: GetQuestionExplanationController;
    public readonly startAttemptController: StartAttemptController;
    public readonly recordAnswerController: RecordAnswerController;
    public readonly submitAttemptController: SubmitAttemptController;
    public readonly getResultsController: GetResultsController;
    public readonly getResultDetailController: GetResultDetailController;
    public readonly createResultController: CreateResultController;
    public readonly getErrorLogController: GetErrorLogController;
    public readonly updateErrorLogController: UpdateErrorLogController;
    public readonly retryErrorLogController: RetryErrorLogController;
    public readonly getStatisticsController: GetStatisticsController;
    public readonly adminMetricsController: AdminMetricsController;
    public readonly adminTestsController: AdminTestsController;
    public readonly adminTestDetailController: AdminTestDetailController;
    public readonly adminQuestionsController: AdminQuestionsController;
    public readonly adminQuestionDetailController: AdminQuestionDetailController;
    public readonly adminUsersController: AdminUsersController;
    public readonly adminUserRoleController: AdminUserRoleController;
    public readonly userSettingsController: UserSettingsController;
    public readonly userPasswordController: UserPasswordController;
    public readonly userStatsController: UserStatsController;

    private constructor() {
        // 1. Ports
        this.passwordHasher = new BcryptPasswordHasher();
        this.clock = new SystemClock();
        this.eventBus = new DomainEventBus<DomainEvents>();

        // 2. Repositories
        this.userRepository = new SupabaseUserRepository();
        this.testRepository = new SupabaseTestRepository();
        this.questionRepository = new SupabaseQuestionRepository();
        this.attemptRepository = new SupabaseAttemptRepository();
        this.errorLogRepository = new SupabaseErrorLogRepository();

        // Ch.11 Observer wiring: the composition root is the only place that knows both the
        // event bus and the concrete subscribers.
        this.eventBus.subscribe(
            "AttemptSubmitted",
            new StudentProgressHandler(this.userRepository)
        );
        this.eventBus.subscribe(
            "AttemptSubmitted",
            new ErrorLogProjector(this.errorLogRepository)
        );

        // 3. Application Services
        this.authService = new AuthService(this.userRepository, this.passwordHasher);
        this.testService = new TestService(this.testRepository, this.questionRepository);
        this.practiceService = new PracticeService(
            this.attemptRepository,
            this.testRepository,
            this.questionRepository,
            this.clock,
            this.eventBus
        );
        this.resultService = new ResultService(
            this.attemptRepository,
            this.testRepository,
            this.questionRepository
        );
        this.errorLogService = new ErrorLogService(
            this.errorLogRepository,
            this.questionRepository,
            this.testRepository,
            this.clock
        );
        this.statisticsService = new StatisticsService(
            this.attemptRepository,
            this.questionRepository,
            this.testRepository,
            this.userRepository
        );
        this.adminService = new AdminService(
            this.userRepository,
            this.testRepository,
            this.questionRepository,
            this.attemptRepository
        );

        // 4. Controllers
        this.registerController = new RegisterController(this.authService);
        this.getTestsController = new GetTestsController(this.testService);
        this.getTestByIdController = new GetTestByIdController(this.testService);
        this.getQuestionsController = new GetQuestionsController(this.testService);
        this.getQuestionExplanationController = new GetQuestionExplanationController(
            this.questionRepository
        );
        this.startAttemptController = new StartAttemptController(this.practiceService);
        this.recordAnswerController = new RecordAnswerController(this.practiceService);
        this.submitAttemptController = new SubmitAttemptController(this.practiceService);
        this.getResultsController = new GetResultsController(this.resultService);
        this.getResultDetailController = new GetResultDetailController(this.resultService);
        this.createResultController = new CreateResultController(this.practiceService);
        this.getErrorLogController = new GetErrorLogController(this.errorLogService);
        this.updateErrorLogController = new UpdateErrorLogController(this.errorLogService);
        this.retryErrorLogController = new RetryErrorLogController(this.errorLogService);
        this.getStatisticsController = new GetStatisticsController(this.statisticsService);
        this.adminMetricsController = new AdminMetricsController(this.adminService);
        this.adminTestsController = new AdminTestsController(this.adminService);
        this.adminTestDetailController = new AdminTestDetailController(this.adminService);
        this.adminQuestionsController = new AdminQuestionsController(this.adminService);
        this.adminQuestionDetailController = new AdminQuestionDetailController(this.adminService);
        this.adminUsersController = new AdminUsersController(this.adminService);
        this.adminUserRoleController = new AdminUserRoleController(this.adminService);
        this.userSettingsController = new UserSettingsController(this.userRepository);
        this.userPasswordController = new UserPasswordController(
            this.userRepository,
            this.passwordHasher
        );
        this.userStatsController = new UserStatsController(
            this.userRepository,
            this.attemptRepository,
            this.errorLogRepository
        );
    }

    public static getInstance(): Container {
        if (!Container.instance) {
            Container.instance = new Container();
        }
        return Container.instance;
    }
}

export const container = Container.getInstance();
