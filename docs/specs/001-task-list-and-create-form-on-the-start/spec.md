---
spec_id: 001-task-list-and-create-form-on-the-start
title: Task list and create form on the start page
status: done
priority: P1
shape: web-nextjs
parent: ika100-demo/taskboard43-gitops:001-persistent-tasks-in-postgres-with-web
---

# 001 — Task list and create form on the start page

## Problem

The Task API of taskboard43 keeps tasks only in memory: every restart or redeploy of the API loses all tasks, and two running instances of it would each hold their own tasks. People also cannot use the taskboard without an HTTP client, because the website is still the bare template and is not connected to the API. Now that creating and listing tasks works, tasks have to survive deploys and be usable from the browser for the taskboard to be of any use.

## System context

Slice of the system plan `001-persistent-tasks-in-postgres-with-web` in `ika100-demo/taskboard43-gitops` for `taskboard43-web` (web-nextjs). The system criteria and the contract below are binding: every criterion of this spec implements one of them and names it: `(system AC-<NNN>.<n>)`.

### System criteria

- **AC-001.5** Given tasks "A" (due `2027-01-15`), "B" (no due date) and "C" exist, when a person opens the website's start page, then it lists exactly those three tasks oldest first, each showing its title and its due date as `2027-01-15`, or "No due date" when it has none.
- **AC-001.6** Given no task exists, when a person opens the website's start page, then it shows the text "No tasks yet" and the form to create a task.
- **AC-001.7** Given the start page is open, when a person enters the title "Call Bob" and the due date `2027-02-01` and submits the form, then the task appears at the end of the list without the person reloading the page, the form is cleared, and the task is still listed after a reload of the page.
- **AC-001.8** Given the start page is open, when a person submits the form with an empty or whitespace-only title, a title over 200 characters, or a due date that is not a calendar date, then the page shows an error message next to the offending field, keeps the entered values, and no task is created.
- **AC-001.9** Given the Task API or its database is unavailable, when a person opens the start page or submits the form, then the page still loads and shows the message "Tasks are unavailable right now. Please try again later." instead of the list or the created task, and no error page or stack trace is shown.

### Contract

The Task API (`taskboard43-api`) is reached in the cluster at `http://taskboard43-api` (the website reads it from
`TASK_API_URL`). All bodies are JSON (`Content-Type: application/json`). No authentication (non-goal).

**Task object**

| field | type | notes |
|---|---|---|
| `id` | string | server-generated, opaque, unique across all instances and restarts |
| `title` | string | trimmed of leading and trailing whitespace, 1 to 200 characters |
| `due_date` | string or null | calendar date `YYYY-MM-DD`, past dates accepted; `null` when none (never omitted) |

**`GET /tasks`** → `200` with a JSON array of every task, oldest first (creation order), no pagination; `[]` when none.
→ `503` `{"detail": "Task storage is unavailable"}` when the database cannot be reached.

**`POST /tasks`** request `{"title": string, "due_date": string | null}`; `due_date` may be omitted (= null); unknown extra
fields are ignored.
→ `201` with the created task object.
→ `422` validation error (format under Errors) for `title` (missing, blank after trimming, over 200 characters) or
`due_date` (not a calendar date in `YYYY-MM-DD` form, such as `"2027-02-30"`, `"15.01.2027"`, `"2027-01-15T10:00:00"`); no
task is created.
→ `409` `{"detail": "Task limit of 10000 reached"}` when 10,000 tasks exist; no task is created.
→ `503` `{"detail": "Task storage is unavailable"}` when the database cannot be reached; no task is created.

**Probes of the API:** `GET /health` → `200` always while the process runs; `GET /ready` → `200` when a database query
succeeds, `503` when it does not.

### Rules

```yaml
rules:
  - id: title-required
    endpoint: POST /tasks
    field: title
    kind: required
    value: true
    code: missing
    provider: taskboard43-api
    consumers: [taskboard43-web]
  - id: title-min
    endpoint: POST /tasks
    field: title
    kind: min_length
    value: 1
    code: string_too_short
    provider: taskboard43-api
    consumers: [taskboard43-web]
  - id: title-max
    endpoint: POST /tasks
    field: title
    kind: max_length
    value: 200
    code: string_too_long
    provider: taskboard43-api
    consumers: [taskboard43-web]
```

Rules no tool checks: the title lengths count after trimming leading and trailing whitespace, so a whitespace-only title
violates `title-min` (code `string_too_short`). `due_date` must be `null`, absent, or a string matching `YYYY-MM-DD` that is
a real calendar date; a violation answers 422 with `loc` `["body", "due_date"]` and `type` `value_error`. The website applies
the same checks before sending (A6).

### Errors

`service-python` provider (FastAPI's native 422):

```yaml
errors:
  status: 422
  body: {list: detail, field: loc, rule: type, message: msg}
  unlisted: {message: "Tasks are unavailable right now. Please try again later."}
```

A 422 body is `{"detail": [{"loc": ["body", "<field>"], "msg": "<text>", "type": "<code>"}]}`; the website maps `loc` by its
last part (`title`, `due_date`) and shows `msg` next to that field. `409` and `503` carry `{"detail": "<text>"}`: on 409 the
website shows `detail` above the form; on 503 it shows the unavailable message. Any status the contract does not list
(other 4xx, 500, 502, 504), a body that is not the listed JSON, a refused connection or a timeout is treated like 503: the
website shows "Tasks are unavailable right now. Please try again later.", logs the status, keeps the entered values and
never renders an error page or stack trace.

### Timeouts

- Website server → `GET /tasks`: 10 s total; no retry. On timeout, refused connection or 503 the start page renders with
  the unavailable message in place of the list (the form stays visible).
- Website server → `POST /tasks`: 10 s total; never retried (a retry could create the task twice). On timeout the form
  shows the unavailable message and keeps the values.
- Task API → Postgres: connect timeout 3 s, statement timeout 5 s, connections checked before use (pre-ping) and a failed
  one discarded, so a task call answers 503 within 5 s while the database is down and works again as soon as it is back,
  without a restart. The API answers before the website gives up (5 s < 10 s).
- Task API `/ready` → Postgres: one `SELECT 1` with a 2 s timeout; `/health` never touches the database, so the pod is
  taken out of the Service but not restarted while the database is down.
- Website `/api/ready` does not call the Task API: the website keeps serving its page (AC-001.9) while the API is down.

### Contract rules

Copy: `contract/001-persistent-tasks-in-postgres-with-web.json`, from plan `001-persistent-tasks-in-postgres-with-web` at `ika100-demo/taskboard43-gitops@6314fdb`. The repo's contract check reads it.

| Rule | Endpoint | Field | Kind | Value | Status | Code | Role |
|---|---|---|---|---|---|---|---|
| title-max | POST /tasks | title | max_length | 200 | 422 | string_too_long | consumer |
| title-min | POST /tasks | title | min_length | 1 | 422 | string_too_short | consumer |
| title-required | POST /tasks | title | required | True | 422 | missing | consumer |

Errors: status 422; body `detail[]` of objects with `loc`, `type`, `msg`; the message shown: the provider's message at the field; responses the contract does not list: show "Tasks are unavailable right now. Please try again later.".

### Provided by the system

The gitops part of this plan wires these for this repo; rely on them, do not ask for them again:

- env `TASK_API_URL=http://taskboard43-api`

### Notes for this repo

The browser never calls the Task API: the start page reads GET /tasks on the website's server and the form submits
to the website's server (server action or route handler), which calls POST /tasks. The base URL comes from
TASK_API_URL at runtime, never from the image. Readiness (/api/ready) does not depend on the Task API.

## Stories

<!-- As a <persona>, I want <goal>, so that <benefit>. -->

## Acceptance criteria

- **AC-001.1** Given GET /tasks of the Task API returns A (due_date 2027-01-15), B (due_date null) and C in that order, when a person opens the start page, then it lists exactly A, B, C in that order, each with its title and its due date as 2027-01-15, or "No due date" when it is null (system AC-001.5)
- **AC-001.2** Given GET /tasks of the Task API returns [], when a person opens the start page, then it shows the text "No tasks yet" and the create form with a title field and a due date field (system AC-001.6)
- **AC-001.3** Given the start page is open, when a person enters the title "Call Bob" and the due date 2027-02-01 and submits, then the website sends POST /tasks with {"title": "Call Bob", "due_date": "2027-02-01"} (an empty due date is sent as null), adds the task from the 201 response at the end of the list without a page reload, clears the form, and a reload lists it from GET /tasks (system AC-001.7)
- **AC-001.4** Given the start page is open, when the Task API answers POST /tasks with 409, then the page shows the response's detail above the form, keeps the entered values and adds no task to the list (system AC-001.7)
- **AC-001.5** Given the start page is open, when a person submits an empty or whitespace-only title, a title over 200 characters after trimming, or a due date that is not a calendar date in YYYY-MM-DD form, then the page shows an error message next to that field, keeps the entered values and sends no POST /tasks (system AC-001.8)
- **AC-001.6** Given the start page is open, when the Task API answers POST /tasks with 422 and a detail entry whose loc ends in title or due_date, then the page shows that entry's msg next to that field and keeps the entered values (system AC-001.8)
- **AC-001.7** Given the Task API answers 503 or a status the contract does not list, refuses the connection or does not answer within 10 seconds, when a person opens the start page or submits the form, then the page still loads and shows "Tasks are unavailable right now. Please try again later." in place of the list or the created task, keeps the entered values, and shows no error page or stack trace (system AC-001.9)

## Non-goals

## Assumptions

<!-- Spec 149: decisions taken by default, approved with the spec. One bullet each: - **A1** <the decision> (other option: <…>; affects AC-…). A revised one is struck through (~~…~~), never deleted. -->

## Open questions

<!-- Only what may not be decided by default (spec 149): security or access, money, destroying or migrating data, or a request too ambiguous to build. Approval is refused while any is open. Strike answered ones (~~…~~) and fold the answer into the criteria. -->

<!-- Priority levels (spec 196) for the product-manager's PRIORITY line: P0 an outage, data loss, a security problem, or something that blocks all other work; P1 a normal bug or feature; the fallback when nothing signals urgency; P2 cosmetic, a convenience, or something with an easy workaround. A reason is "P<n>: <phrase>", one of: P0: outage, data loss, security problem, blocks all other work; P1: normal bug or feature; P2: cosmetic, convenience, easy workaround. -->

## Changelog

- 2026-12-13 created from the system plan, with its criteria (spec 147)
- 2026-12-13 approved
- 2026-12-13 building
- 2026-12-13 done
