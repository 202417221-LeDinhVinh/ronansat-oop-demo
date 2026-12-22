# RonanSAT Post-Demo Presentation Script — Lê Vĩnh (Member 1, IT3100E OOP)

* **Total Time Budget:** ~10 minutes total (**~5 min Live Product Demo** + **~4 min 50 sec Slide Walkthrough** + Q&A buffer)
* **Presenter:** Lê Vĩnh (Member 1 — Core Foundation, Design System, Auth & UI Shell)
* **Course Alignment:** IT3100E Object-Oriented Programming (Ch. 2–13)
* **Language:** Natural, conversational English (clear OOP terminology)
* **Google Slides Link:** https://docs.google.com/presentation/d/1_lMHRJzZ007anPwzDLib4xCRVCYhqUC9CR3-JTfn5_A/edit

---

## Slide 1 — Title Slide (~20 seconds)
> "Hi everyone, now that we've seen the live demo of RonanSAT, I'll spend the next few minutes walking through how we engineered the platform under the hood.
>
> I'm **Lê Vĩnh**, Member 1 on the team, and I was responsible for the **core foundation, design system, authentication, and UI shell**. I'll highlight how our codebase applies the Object-Oriented Programming concepts from our **IT3100E** syllabus—from encapsulation and polymorphism all the way to generics, exceptions, and SOLID design patterns."

---

## Slide 2 — Product Overview & My Core Ownership (~35 seconds)
*Syllabus Link: Ch. 13 (Group Project Modularization)*

> "To quickly recap what you saw in the demo: RonanSAT is a full-stack Digital SAT platform with four product modules—a timed Bluebook-style exam room with Desmos and KaTeX, an automatic deduplicated error log with analytics, a Leitner spaced-repetition vocabulary trainer, and an admin studio.
>
> Following Chapter 13's group project organization, our team split the codebase into five non-overlapping vertical slices. My part—**Member 1**—owns the shared foundation that every other module builds on: core domain primitives, `BaseController`, `MongoRepository`, authentication, the dashboard, and the **Warm Studio** UI shell."

---

## Slide 3 — Warm Studio Design System & Component Shell (~45 seconds)
*Syllabus Link: Ch. 11 (GUI Programming & Event-Driven Separation)*

> "First, let's look at the presentation layer, which ties to **Chapter 11** on GUI programming and event handling. Just like JavaFX separates reusable UI components and event handlers from underlying business logic, I built RonanSAT's **Warm Studio** design system around centralized CSS tokens and 16 reusable UI primitives like `StatCard`, `ModalDialog`, and `UsageRing`.
>
> Our `AppShell` composes these components across desktop and mobile screens. Whenever the user clicks a button or submits a form, the UI simply dispatches an HTTP event and renders the returned state—no business rules or database queries ever leak into React pages."

---

## Slide 4 — 4-Layer Clean Architecture & Dependency Inversion (~45 seconds)
*Syllabus Link: Ch. 12 (OOAD & UML) + Ch. 13 (SOLID & Design Patterns)*

> "Moving to **Chapters 12 and 13** on OOAD, SOLID principles, and Design Patterns, we structured the system into four strict layers where dependencies only point inward. The UI calls thin HTTP controllers; controllers call application services; and services coordinate a pure TypeScript domain layer that never imports Next.js or Mongoose.
>
> By applying **Dependency Inversion**, `AuthService` depends only on the `IUserRepository` interface rather than a concrete database class. That lets us plug in `MongoUserRepository` for production or `InMemoryUserRepository` for unit tests. Finally, `Container.getInstance()` uses the **Singleton** pattern as our single Composition Root to wire every dependency once at startup."

---

## Slide 5 — Template Method Pipeline, Generics & Exceptions (~40 seconds)
*Syllabus Link: Ch. 9 (Generics & Wildcards) + Ch. 10 (Exceptions & Cause Chaining)*

> "To see **Chapters 9 and 10** in action, let's trace one request like signing in or updating profile settings. Every API endpoint delegates to `BaseController.handle()`, which uses the **Template Method** pattern: it checks authentication, verifies roles, validates input with Zod, runs `execute()`, and catches errors uniformly.
>
> Under the hood, **Chapter 9 Generics** give us type-safe persistence with bounded `IRepository<TEntity extends Entity<TId>, TId>`, generic `Page<T>` containers, and our `Entity<unknown>` wildcard helper. And for **Chapter 10 Exceptions**, repositories wrap MongoDB driver failures into a user-defined `PersistenceError` preserving the original `cause`, while `HttpErrorMapper` catches and translates it into a safe, opaque 500 response."

---

## Slide 6 — Core OOP Building Blocks in Member 1 (~40 seconds)
*Syllabus Link: Ch. 3–8 (Encapsulation, Constructors, Inheritance, Abstract Class, Polymorphism)*

> "Now let's zoom into **Chapters 3 through 8** inside Member 1's domain classes.
> For **Chapter 3 Abstraction and Encapsulation**, all state is private behind getters and intention-revealing methods, and value objects like `Email` validate format right inside their constructors.
> For **Chapters 4 and 5**, `Entity` compares objects by identity ID while `ValueObject` compares by structural properties, and we distinguish static class members like `Container.getInstance()` from per-instance state.
> For **Chapters 6 and 7**, `Student` and `Admin` inherit from the abstract `User` base class and override `canAccessAdmin()`, while the domain distinguishes composition from aggregation.
> Finally, for **Chapter 8 Polymorphism**, controllers and services operate on abstract base types and interfaces so dynamic binding selects the right runtime behavior automatically."

---

## Slide 7 — UML Modeling & Automated OOP Verification (~40 seconds)
*Syllabus Link: Ch. 2 & 12 (UML) + Ch. 3–13 Traceability & Unit Testing*

> "To make sure our OOP design isn't just theoretical, we documented and mechanically verified every single topic from Chapters 2 through 13. On the modeling side, Member 1 owns the User hierarchy and Exception hierarchy **UML diagrams**, and the team maintains `OOP-CHECKLIST.md` linking every syllabus concept to exact files and symbols.
>
> On the testing side, because our services depend on interfaces rather than Mongoose directly, Vitest swaps in our generic `InMemoryRepository<T, TId>`. That lets all **79 unit tests**—including `oop-foundations.test.ts`—and all **48 automated checklist checks** pass offline in just a few seconds."

---

## Slide 8 — Wrap-Up & Q&A (~25 seconds)
> "To wrap up, Member 1's slice delivers three pillars to RonanSAT: a consistent, event-driven **Warm Studio** UI from Chapter 11; a clean **four-layer SOLID architecture** from Chapters 12 and 13; and **100% tested reliability** across every OOP pillar from Chapters 3 through 10.
>
> Together, these keep the project easy for all five teammates to build in parallel and easy to maintain. Thank you for listening—I'd be happy to take any questions!"

---

## Quick Q&A Cheat Sheet (If Asked)
* **"Why TypeScript/Next.js instead of Java?"**
  *"The IT3100E syllabus illustrates OOP in Java, and TypeScript gives us the exact same static OOP constructs—`abstract class`, `interface`, `private`/`protected`, bounded generics, typed `Error` subclasses—while powering a real full-stack web product."*
* **"Where are static members and overloading shown?"**
  *"`Container.getInstance()` and `VocabCard.MAX_BOX` demonstrate static members, while `ScaledScore`'s constructor and `VocabCard.review()` demonstrate method/constructor overloading—all verified in `oop-foundations.test.ts`."*
* **"How do you test without a running MongoDB server?"**
  *"Because services depend on `IRepository<TEntity, TId>` interfaces via Dependency Inversion, Vitest injects `InMemoryRepository<T, TId>` so all 79 unit tests run offline in seconds."*
