# Verification — 001 Task list and create form on the start page

**Result:** pass
**Commit:** 452170a · **Base:** eb9249f · **Trace:** 7/7 criteria named by tests

| Criterion | Verdict | Tests | Implementation | Notes |
|---|---|---|---|---|
| AC-001.1 | met | `tests/spec-001/task-list.test.tsx::AC-001.1 lists A, B, C in API order…` | `lib/tasks/api.ts:64-76`, `app/_components/task-list.tsx:6-31`, `app/_components/task-board-loader.tsx:4-5` | asserts exactly 3 items in order A, B, C, `2027-01-15`, "No due date" for B, GET URL `http://taskboard43-api/tasks` |
| AC-001.2 | met | `tests/spec-001/task-list.test.tsx::AC-001.2 shows 'No tasks yet'…` | `app/_components/task-list.tsx:22-24`, `app/_components/task-board.tsx:21-36`, `app/_components/create-task-form.tsx:111-152` | asserts "No tasks yet", no list, the Title and Due date fields and the "Add task" button |
| AC-001.3 | met | `tests/spec-001/create-task.test.tsx::AC-001.3 posts the values…`, `::AC-001.3 sends an empty due date as null…` | `app/actions.ts:12-16`, `lib/tasks/api.ts:82-91`, `app/_components/create-task-form.tsx:76-81`, `app/_components/task-board.tsx:15-17` | asserts the exact POST body (and `due_date: null` for an empty date, title trimmed), append at the end with no second GET, cleared fields, and a re-render with a second GET that lists it. The appended row comes from `result.task` (`create-task-form.tsx:77`); the test's 201 body matches the input, so the test can't tell the response row from the input row. Acceptable, because the visible outcome the criterion states is asserted |
| AC-001.4 | met | `tests/spec-001/create-task.test.tsx::AC-001.4 shows the 409 detail above the form…` | `lib/tasks/api.ts:104-106`, `app/_components/create-task-form.tsx:86-88,100-110` | asserts the detail text in `#task-form-message` inside the form and before Title, the kept values and an unchanged list (1 item) |
| AC-001.5 | met | `tests/spec-001/create-task.test.tsx::AC-001.5 <empty / whitespace-only / >200 after trim / 2027-02-30 / 15.01.2027 / date with time>` (6 cases), `::AC-001.5 accepts a title of exactly 200 characters and a leap-day date` | `lib/tasks/validate.ts:9-39`, `app/_components/create-task-form.tsx:59-64,124-151` | asserts a non-empty error at the offending field's error element, `aria-invalid`, the kept values and zero POSTs; the boundary test sends 200 chars and 2024-02-29 |
| AC-001.6 | met | `tests/spec-001/create-task.test.tsx::AC-001.6 …title field…`, `::AC-001.6 …due date field…` | `lib/tasks/api.ts:27-34,92-103`, `app/_components/create-task-form.tsx:83-85` | asserts the provider's `msg` verbatim at the matching field, no error at the other field, and the kept values |
| AC-001.7 | met | `tests/spec-001/create-task.test.tsx::AC-001.7 GET <503/500/404/non-JSON/refused/timeout>` and `::AC-001.7 POST <same>` (12 cases), `::AC-001.7 bounds every upstream call with a timeout signal…`, `::AC-001.7 an unset TASK_API_URL…` | `lib/tasks/api.ts:36-62,67-68,107-108`, `app/actions.ts:17-22`, `app/_components/create-task-form.tsx:68-72,89-90`, `app/_components/task-board.tsx:37-39` | asserts the exact unavailable message in place of the list (GET) or in the box above the form (POST), the form still shown, the kept values, an unchanged list, no `TypeError`/`fetch failed` text, `AbortSignal.timeout(10000)` on GET and POST, and a single POST (no retry) |

## Non-goals

The spec lists no non-goals. Nothing is excluded by the system contract either (no authentication code was added). The root layout, `SiteHeader` and `SiteFooter` are unchanged (`app/layout.tsx` is not in the diff). `app/globals.css` only appends rules (lines 481-636) and changes no existing ones. ✔

## Deviations from the plan

- `contract/001-persistent-tasks-in-postgres-with-web.json` and `docs/backlog.md` are in no task's `files`. Acceptable: the contract copy is written by `/component:spec --from-plan` and the backlog by `cplat spec index`, both generated.
- The t5 code was committed inside the `chore(plan): … t5 done` commit (452170a), not in a separate `feat` commit. Acceptable: this is commit hygiene only, and the content matches t5's `files`.
- In the ux.md S1 list-area "Error" state, the unavailable message should use "the message-box style with a leading "!" mark". `task-board.tsx:38` renders it as a plain `<p>` with no `form-message` class. Acceptable: this is a minor styling gap, and the text, its placement and the "no `role=alert`" rule from design.md are met. A follow-up `/component:fix` could add the class (it would also have to leave out `role="alert"`).
- Every task is `done: true`. Every ux.md screen and state is present: loading, empty, list, unavailable, and the form states. The contract matches design.md: the POST body, the 10 s timeout, no retry, `loc` mapping by its last part, and 409/422 shapes of the wrong form treated as unavailable.

## Contract

`tests/contract/adapter.ts` wires `validateTaskInput` and the real form with only `fetch` stubbed; `devbox run ci` is green, including `tests/contract.test.ts`. The implementation matches design.md. ✔

## Mutation check (report only)

Skipped: no mutation check for shape web-nextjs yet.
