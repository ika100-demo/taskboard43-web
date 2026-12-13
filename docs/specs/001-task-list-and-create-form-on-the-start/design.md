# Design — 001 Task list and create form on the start page

## Decisions

- **The browser never calls the Task API.** The start page reads `GET /tasks` in an async Server Component; the form calls a Server Action (`createTaskAction`), which calls `POST /tasks` on the website's server. The base URL is read from `TASK_API_URL` per request (never inlined into the image, never `NEXT_PUBLIC_*`). Follows the spec's "Notes for this repo".
- **Server Action, not a route handler**, for the create call: no extra public HTTP surface, typed input and result, and in Vitest the action is a plain async function, so the form, the contract adapter and the acceptance tests drive the whole path in-process with only `fetch` stubbed.
- **One HTTP client module** (`lib/tasks/api.ts`) maps every Task API answer to a closed result union. Components never see HTTP status codes; everything the contract does not list (other statuses, a body of the wrong shape, refused connection, timeout, unset `TASK_API_URL`) becomes `unavailable` and is logged (AC-001.7).
- **One validation function** (`lib/tasks/validate.ts`) is used by the form in the browser (AC-001.5), by the Server Action again on the server (never trust the client), and by the contract adapter (`tests/contract/adapter.ts`).
- **List state lives in one client component** (`TaskBoard`), initialised from the server's fetch result, so a created task is appended without a reload (AC-001.3). A reload re-reads `GET /tasks` because the page is `force-dynamic` and the fetch is `cache: "no-store"`.
- **Loading state via `<Suspense>`**: the page streams the header, `h1` and a `TaskBoard` in its `loading` state (form visible, "Loading tasks…"), then replaces it with the loaded board (ux.md F1).
- **No `server-only` import** in `lib/tasks/api.ts`: the package is not a dependency and would break the in-process tests; the module holds no secret, and only server code (the loader and the action) imports it.
- **Template showcase removed**: `app/_components/feature-card.tsx` and `app/_components/icons.tsx` are deleted with the hero (ux.md), because unused files under `app/` would count against the 80 % coverage gate. The hero CSS in `globals.css` stays untouched (harmless, skeleton-owned styles).
- No ADR: the server-side-only call pattern is dictated by the system plan for this feature; no new technology or dependency is added.

## Modules

| Module | Responsibility | New / changed |
|---|---|---|
| `lib/tasks/types.ts` | `Task`, `TaskInput`, `FieldErrors`, `ListResult`, `CreateResult` | new |
| `lib/tasks/messages.ts` | every user-visible fixed text (unavailable message, field messages) | new |
| `lib/tasks/validate.ts` | `isCalendarDate`, `validateTaskInput` | new |
| `lib/tasks/api.ts` | `listTasks`, `createTask`: fetch, 10 s timeout, response mapping, logging | new |
| `app/actions.ts` | `"use server"` `createTaskAction` | new |
| `app/_components/create-task-form.tsx` | `"use client"` form: browser check, submit, field/form messages, focus, live region | new |
| `app/_components/task-list.tsx` | `TaskList` (`<ol>` or "No tasks yet") and `TaskRow` | new |
| `app/_components/task-board.tsx` | `"use client"` list state + form + list area states | new |
| `app/_components/task-board-loader.tsx` | async Server Component: `listTasks()` → `<TaskBoard>` | new |
| `app/page.tsx` | `main`, `h1` "Tasks", `<Suspense>` around the loader | changed |
| `app/globals.css` | form, message, task-row styles | changed |
| `tests/contract/adapter.ts` | contract check wiring | changed |
| `docs/env-vars.md` | `TASK_API_URL` | changed |

## Contract

### Upstream (Task API, binding from the spec)

`GET ${TASK_API_URL}/tasks`, `POST ${TASK_API_URL}/tasks` with `Content-Type: application/json`, `Accept: application/json`, `cache: "no-store"`, `signal: AbortSignal.timeout(10_000)`, never retried. A trailing `/` on `TASK_API_URL` is stripped.

### Types (`lib/tasks/types.ts`)

```ts
export type Task = { id: string; title: string; due_date: string | null };
export type TaskInput = { title: string; due_date: string };          // raw form values
export type FieldErrors = Partial<Record<"title" | "due_date", string>>; // {} = valid
export type ListResult = { status: "ok"; tasks: Task[] } | { status: "unavailable" };
export type CreateResult =
  | { status: "created"; task: Task }
  | { status: "invalid"; fields: FieldErrors }        // browser/server check or API 422
  | { status: "rejected"; message: string }           // API 409: its detail
  | { status: "unavailable" };
```

### Messages (`lib/tasks/messages.ts`)

```ts
export const UNAVAILABLE_MESSAGE = "Tasks are unavailable right now. Please try again later.";
export const TITLE_REQUIRED = "Enter a title.";
export const TITLE_TOO_LONG = "Title must be 200 characters or fewer.";
export const DUE_DATE_INVALID = "Enter the due date as YYYY-MM-DD, e.g. 2027-01-15.";
export const NO_TASKS = "No tasks yet";
export const NO_DUE_DATE = "No due date";
export const LOADING = "Loading tasks…";
export const TITLE_MAX = 200;
```

### Validation (`lib/tasks/validate.ts`) — AC-001.5

```ts
export function isCalendarDate(value: string): boolean;
// /^\d{4}-\d{2}-\d{2}$/ and a real date (year 0001..9999, month 1..12, day valid for month incl. leap years).
export function validateTaskInput(body: { title?: unknown; due_date?: unknown }): FieldErrors;
```

- `title`: missing, not a string, or empty after `trim()` → `TITLE_REQUIRED`; `trim().length > 200` → `TITLE_TOO_LONG`.
- `due_date`: `undefined`, `null` or empty after `trim()` → valid; a string that fails `isCalendarDate(trim())` → `DUE_DATE_INVALID`; any other type → `DUE_DATE_INVALID`.
- Examples: `"2027-02-30"`, `"15.01.2027"`, `"2027-01-15T10:00"`, `"0000-01-01"` are invalid; `"2024-02-29"`, `"2020-01-01"` (past) are valid.

### HTTP client (`lib/tasks/api.ts`)

```ts
export async function listTasks(): Promise<ListResult>;
export async function createTask(input: { title: string; due_date: string | null }): Promise<CreateResult>;
```

`listTasks` (AC-001.1, AC-001.2, AC-001.7):

| Upstream answer | Result |
|---|---|
| `200` and a JSON array whose every item has string `id`, string `title`, `due_date` string or null | `{status: "ok", tasks}` in the API's order |
| anything else: `503`, any other status, non-JSON or wrong-shaped body, refused connection, timeout, `TASK_API_URL` unset | `{status: "unavailable"}` |

`createTask` sends exactly `{"title": <input.title>, "due_date": <input.due_date>}` (AC-001.3):

| Upstream answer | Result |
|---|---|
| `201` and a task-shaped body | `{status: "created", task}` |
| `422` with `detail` an array containing at least one entry whose `loc` ends in `title` or `due_date` | `{status: "invalid", fields}`: per field the first such entry's `msg` (AC-001.6) |
| `409` with `detail` a string | `{status: "rejected", message: detail}` (AC-001.4) |
| anything else, including a `422`/`409` body not of that shape | `{status: "unavailable"}` (AC-001.7) |

`loc` is either an array (`["body", "title"]`, last element) or a string (`"title"` or dotted `"body.title"`, last dotted part); the contract check feeds the plain string form.

Logging (`@/lib/logger`), one line per unavailable outcome: `logger.warn("task_api_unavailable", { op: "list" | "create", reason: "config" | "timeout" | "network" | "status" | "body", status?: number })`. Titles are not logged. The function never throws.

### Server Action (`app/actions.ts`)

```ts
"use server";
export async function createTaskAction(input: TaskInput): Promise<CreateResult>;
```

1. `fields = validateTaskInput(input)`; non-empty → `{status: "invalid", fields}` without calling the API.
2. `createTask({ title: input.title.trim(), due_date: input.due_date.trim() === "" ? null : input.due_date.trim() })`.
3. Any thrown error → log and `{status: "unavailable"}`.

### UI contract (what tests query) — ux.md S1

Page (`app/page.tsx`, `export const dynamic = "force-dynamic"`): `<main id="main-content">`, `h1` "Tasks", sections labelled by `h2` "New task" and `h2` "Your tasks" (`aria-labelledby`).

`CreateTaskForm` (`app/_components/create-task-form.tsx`):

```ts
export function CreateTaskForm(props: {
  onCreated: (task: Task) => void;
  action?: (input: TaskInput) => Promise<CreateResult>; // default: createTaskAction
}): JSX.Element;
```

| Element | Markup |
|---|---|
| form | `noValidate`, `aria-busy` while submitting |
| title input | label "Title", `id="task-title"`, `name="title"`, `aria-required="true"`, no `maxLength`, no `required` |
| due date input | label "Due date (optional)", `id="task-due-date"`, `name="due_date"`, `type="text"`, `inputMode="numeric"`, `autoComplete="off"`, hint `id="task-due-date-hint"` "Format: YYYY-MM-DD, e.g. 2027-01-15" |
| field error line | `id="task-title-error"` / `id="task-due-date-error"`, rendered only when present; its text content is exactly the message (the "!" mark is CSS `::before`); the input gets `aria-invalid="true"` and `aria-describedby="<error id> <hint id>"` |
| form message box | `id="task-form-message"`, `role="alert"`, `tabIndex={-1}`, above the fields, rendered only when present; text content exactly the 409 `detail` or `UNAVAILABLE_MESSAGE` |
| submit | button "Add task"; while submitting "Adding…", `disabled` |
| live region | `role="status"`, `aria-live="polite"`, visually hidden; after create: `Task "<title>" added.` |

Behaviour: on submit, clear box and field messages, run `validateTaskInput`; errors → show, focus first invalid field (Title before Due date), no action call. Else call `action`; `created` → `onCreated(task)`, clear both fields, focus Title, announce; `invalid` → field messages, keep values, focus first invalid; `rejected` → box with message, keep values, focus box; `unavailable` or a thrown/rejected action → box with `UNAVAILABLE_MESSAGE`, keep values, focus box.

`TaskList` (`app/_components/task-list.tsx`): `TaskList({ tasks: Task[] })` → `tasks.length === 0` ? `<p>No tasks yet</p>` : `<ol>` with one `<li>` per task: title, then `<time dateTime={due_date}>{due_date}</time>` or "No due date" (muted). Dates are never reformatted.

`TaskBoard` (`app/_components/task-board.tsx`, `"use client"`): `TaskBoard({ initial: ListResult | { status: "loading" } })`. Renders the "New task" section (with `CreateTaskForm`) and the "Your tasks" section, whose content is exactly one of: `LOADING` in a container with `aria-busy="true"`; `TaskList`; `UNAVAILABLE_MESSAGE` (plain text, no `role="alert"`). `onCreated` appends to the list when the state is `ok`; when it is `unavailable` the list area stays unchanged.

`TaskBoardLoader` (`app/_components/task-board-loader.tsx`): `export async function TaskBoardLoader(): Promise<JSX.Element>` → `<TaskBoard initial={await listTasks()} />`. Tests render it with `render(await TaskBoardLoader())`.

## Configuration

| Variable | Default | Notes |
|---|---|---|
| `TASK_API_URL` | unset → every call is `unavailable` (logged `reason: "config"`) | e.g. `http://taskboard43-api`; set by the gitops entry (provided by the system) |

`/api/ready` stays independent of the Task API.

## Tests

Acceptance tests (testers) go in `tests/spec-001/` and stub `fetch` (`vi.stubGlobal`) and `TASK_API_URL` (`vi.stubEnv`); no plan task writes there. Coders own the unit tests listed in plan.md, `tests/page.test.tsx` (rewritten), `tests/contract/adapter.ts`, `e2e/home.spec.ts` and `e2e/smoke.spec.ts`.
