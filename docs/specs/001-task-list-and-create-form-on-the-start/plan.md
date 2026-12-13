---
spec_id: 001-task-list-and-create-form-on-the-start
shape: web-nextjs
spec_hash: c799f1c9efc5
summary: Start page lists tasks from the Task API and creates tasks through a server action, with validation and unavailable handling
tasks:
  - id: t1
    title: Task types, messages and input validation
    files: [lib/tasks/types.ts, lib/tasks/messages.ts, lib/tasks/validate.ts, tests/tasks-validate.test.ts]
    covers: [AC-001.5]
    parallel_safe: true
    depends_on: []
    done: true
  - id: t2
    title: Task API client with timeout and response mapping
    files: [lib/tasks/api.ts, tests/tasks-api.test.ts, docs/env-vars.md]
    covers: [AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.6, AC-001.7]
    parallel_safe: true
    depends_on: [t1]
    done: true
  - id: t4
    title: Task list and task row components
    files: [app/_components/task-list.tsx, tests/task-list.test.tsx]
    covers: [AC-001.1, AC-001.2]
    parallel_safe: true
    depends_on: [t1]
    done: true
  - id: t3
    title: Create server action, create form and contract adapter
    files: [app/actions.ts, app/_components/create-task-form.tsx, tests/create-task-form.test.tsx, tests/actions.test.ts, tests/contract/adapter.ts]
    covers: [AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.7]
    parallel_safe: true
    depends_on: [t1, t2]
    done: true
  - id: t5
    title: Task board, loader and start page with styles, e2e and smoke tests
    files: [app/_components/task-board.tsx, app/_components/task-board-loader.tsx, app/page.tsx, app/globals.css, app/_components/feature-card.tsx, app/_components/icons.tsx, tests/page.test.tsx, tests/task-board.test.tsx, e2e/home.spec.ts, e2e/smoke.spec.ts]
    covers: [AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.7]
    parallel_safe: true
    depends_on: [t2, t3, t4]
    done: true
---

# Plan — 001 Task list and create form on the start page

Contract, module signatures and markup: [design.md](design.md). UX: [ux.md](ux.md). Levels: t1 → t2, t4 → t3 → t5.

## t1 — Task types, messages and input validation

**Files:** lib/tasks/types.ts, lib/tasks/messages.ts, lib/tasks/validate.ts, tests/tasks-validate.test.ts
**Covers:** AC-001.5
**Goal:** the shared types, every fixed user-visible text, and the one validation function used by browser, server action and contract adapter.

**Implementation notes:**
- Types and constants exactly as in design.md "Types" and "Messages".
- `isCalendarDate`: strict `^\d{4}-\d{2}-\d{2}$`, year 1..9999, real day of month (leap years); no `Date` parsing leniency (compare `Date.UTC` round-trip or a days-in-month table).
- `validateTaskInput` accepts `unknown` field values (the contract adapter passes bodies with a removed or non-string title); trims before every length check; `due_date` `undefined`/`null`/blank is valid.
- Unit tests: whitespace-only title, 200 vs 201 characters after trimming (padded with spaces), `2027-02-30`, `15.01.2027`, `2027-01-15T10:00`, `2024-02-29`, `2023-02-29`, missing title.

**Done when:** the AC-001.5 acceptance tests that exercise validation alone pass; `devbox run typecheck` and `devbox run lint` are clean.

## t2 — Task API client with timeout and response mapping

**Files:** lib/tasks/api.ts, tests/tasks-api.test.ts, docs/env-vars.md
**Covers:** AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.6, AC-001.7
**Goal:** `listTasks` and `createTask` map every Task API answer to `ListResult` / `CreateResult` as tabled in design.md, never throw, and log each unavailable outcome.

**Implementation notes:**
- Read `process.env.TASK_API_URL` inside each call (runtime, not module load); strip a trailing `/`; unset → `unavailable`, `reason: "config"`.
- `fetch` with `cache: "no-store"`, JSON headers, `signal: AbortSignal.timeout(10_000)`; no retry, especially never for POST.
- Validate body shapes by hand (no new dependency): task items, 422 `detail[]` with `loc` as array or (dotted) string, 409 `detail` string.
- Distinguish `timeout` (`TimeoutError`/`AbortError`), `network` (other fetch rejection), `status`, `body` in the `logger.warn("task_api_unavailable", …)` fields.
- Add `TASK_API_URL` to `docs/env-vars.md` (new "Task API" table: no default, unset means tasks are unavailable, example `http://taskboard43-api`).
- Unit tests with `vi.stubGlobal("fetch")` and `vi.stubEnv`: every row of both tables, the exact POST body, timeout, rejection, unset env.

**Done when:** `tests/tasks-api.test.ts` passes; the API-mapping parts of the covered acceptance tests that import `lib/tasks/api.ts` pass.

## t4 — Task list and task row components

**Files:** app/_components/task-list.tsx, tests/task-list.test.tsx
**Covers:** AC-001.1, AC-001.2
**Goal:** `TaskList({ tasks })` renders the `<ol>` of rows in the given order or "No tasks yet" (design.md "UI contract").

**Implementation notes:**
- No hooks, no `"use client"` (it becomes client code through `TaskBoard`, and stays usable from a Server Component).
- Row: title (`overflow-wrap: anywhere` via a class), then `<time dateTime={d}>{d}</time>` or `NO_DUE_DATE` in a muted class; dates never reformatted.
- Class names only; the styles come in t5.

**Done when:** `tests/task-list.test.tsx` passes (A/B/C order, `2027-01-15`, "No due date", empty list).

## t3 — Create server action, create form and contract adapter

**Files:** app/actions.ts, app/_components/create-task-form.tsx, tests/create-task-form.test.tsx, tests/actions.test.ts, tests/contract/adapter.ts
**Covers:** AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.7
**Goal:** the form submits through `createTaskAction` and shows every outcome as design.md and ux.md F2–F4 describe; the contract check passes.

**Implementation notes:**
- `app/actions.ts`: `"use server"`; re-validate, trim title, blank due date → `null`, call `createTask`, catch anything → `unavailable`.
- `CreateTaskForm`: controlled inputs, `onSubmit` with `preventDefault`; `action` prop defaults to `createTaskAction`; exact ids, roles, `aria-*` and focus rules from design.md "UI contract"; error/message text content is exactly the message ("!" comes from CSS).
- A rejected `action` promise (website server unreachable) shows `UNAVAILABLE_MESSAGE` and keeps the values.
- On each submit, clear the box and field errors first; button "Adding…" and disabled while pending.
- `tests/contract/adapter.ts`: `base` → `{ title: "Call Bob", due_date: null }`; `validate` → `validateTaskInput(body)`; `showResponse` → `vi.stubEnv("TASK_API_URL", …)`, stub `fetch` to answer `response`, render `CreateTaskForm` with the default action, type a valid title, click "Add task", wait until the button reads "Add task" again, return `{ fields: { title?, due_date? } from #task-title-error / #task-due-date-error, form: #task-form-message text }`, then unstub and clean up.
- Unit tests: each `CreateResult` branch, focus targets, the live-region text, the browser check sending nothing.

**Done when:** `tests/contract.test.ts` passes (all 9 cases), the form-level acceptance tests for AC-001.3 to AC-001.7 pass, and `tests/create-task-form.test.tsx` and `tests/actions.test.ts` pass.

## t5 — Task board, loader and start page with styles, e2e and smoke tests

**Files:** app/_components/task-board.tsx, app/_components/task-board-loader.tsx, app/page.tsx, app/globals.css, app/_components/feature-card.tsx, app/_components/icons.tsx, tests/page.test.tsx, tests/task-board.test.tsx, e2e/home.spec.ts, e2e/smoke.spec.ts
**Covers:** AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.7
**Goal:** the start page from ux.md S1: `h1` "Tasks", the board with its loading, empty, list and unavailable states, the created task appended without reload.

**Implementation notes:**
- `TaskBoard` (`"use client"`) holds `ListResult | {status:"loading"}`; `onCreated` appends only when `ok` (ux.md: stays unavailable otherwise).
- `TaskBoardLoader`: async, `listTasks()` → `<TaskBoard initial={…} />`.
- `app/page.tsx`: `export const dynamic = "force-dynamic"`; replace the template hero and sections with `main#main-content`, `h1` "Tasks", `<Suspense fallback={<TaskBoard initial={{ status: "loading" }} />}><TaskBoardLoader /></Suspense>`.
- Delete `app/_components/feature-card.tsx` and `app/_components/icons.tsx` (unused, would lower coverage).
- `app/globals.css`: append styles for the form card (no hover lift), field/hint/error lines (`::before` "!" mark, thicker border on `[aria-invalid="true"]`), message box, visually-hidden live region, task rows, muted "No due date", narrow-screen stacking below 40rem; reuse existing tokens; leave existing rules alone.
- Rewrite `tests/page.test.tsx` for the new page (landmark, single `h1` "Tasks", `h2` order "New task", "Your tasks"); `tests/task-board.test.tsx` for the board states and appending.
- `e2e/home.spec.ts`: `h1` "Tasks" instead of the template heading; drop the "Check health" link check (keep the `/api/health` request); keep the 404 and phone-overflow checks.
- `e2e/smoke.spec.ts`: keep the root check; add a read-only `@smoke` test that the "Your tasks" section shows a list or "No tasks yet" and not the unavailable message; add an `@smoke @writes` test that creates `smoke-<uuid>` with no due date, sees it at the end of the list, reloads and sees it again.

**Done when:** all acceptance tests in `tests/spec-001/` pass, `devbox run ci` is green (coverage at least 80 % on `app/**`), and `devbox run e2e` passes locally without a Task API (the page shows the unavailable message).
