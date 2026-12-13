---
spec_id: 001-task-list-and-create-form-on-the-start
spec_hash: c799f1c9efc5
---

# UX — 001 Task list and create form on the start page

The start page `/` stops being the template showcase and becomes the taskboard: one page, one form, one list. The template's hero, feature grid and "Get started" steps on `app/page.tsx` are removed, because no criterion keeps them. The root layout (skip link, `SiteHeader` with its Health / Ready / Metrics links, `SiteFooter`) stays as it is.

The spec has no stories, so each flow below is named after the task a person is doing and traced to the criteria it serves.

## Flows

### F1 — See my tasks

1. The person opens `/`. The header, the page heading "Tasks" and the "New task" form render straight away (AC-001.2, AC-001.7).
2. The "Your tasks" section shows "Loading tasks…" while the website's server waits for GET /tasks (10 s at most) (AC-001.7).
3. Outcome, one of these:
   - tasks come back: an ordered list in the order the API sent them (oldest first). Each row shows the title and either the due date as `YYYY-MM-DD` (for example `2027-01-15`) or "No due date" (AC-001.1).
   - `[]` comes back: the text "No tasks yet", with the form still above it (AC-001.2).
   - 503, an unlisted status, a body that is not the expected JSON, a refused connection or a timeout: "Tasks are unavailable right now. Please try again later." in place of the list. The form stays visible, and no error page or stack trace appears (AC-001.7).

### F2 — Add a task

1. On `/` the person types a title, for example "Call Bob", into "Title" (AC-001.3).
2. They type a due date, for example `2027-02-01`, into "Due date (optional)", or leave it empty (AC-001.3).
3. They press "Add task" or Enter. The button turns into "Adding…" and is disabled until the answer comes back. The fields keep their values (AC-001.3).
4. The website's server sends POST /tasks with `{"title": "Call Bob", "due_date": "2027-02-01"}`. An empty due date is sent as `null` (AC-001.3).
5. On 201 the task from the response is added at the end of "Your tasks" without a page reload. If "No tasks yet" was showing, the new list replaces it. Both fields are cleared, focus goes back to "Title", and screen readers hear "Task "Call Bob" added." (AC-001.3).
6. After a reload the task is still in the list, because the list is read again from GET /tasks (AC-001.1, AC-001.3).

### F3 — Fix what I typed (checked in the browser before anything is sent)

1. The person submits a title that is empty, only spaces, or longer than 200 characters after trimming, or a due date that is not a real calendar date in `YYYY-MM-DD` form (for example `2027-02-30`, `15.01.2027`, `2027-01-15T10:00`) (AC-001.5).
2. Nothing is sent. Each field that is wrong shows its message directly below the input, the values the person typed stay in place, and focus moves to the first field with an error (AC-001.5).
3. The person corrects the field and submits again, which continues at F2 step 3. A field's message disappears on the next submit once that field is valid (AC-001.5).

### F4 — The API rejects the task

1. The person submits values that pass the browser check (F2 steps 1 to 4).
2. On 422, each `detail` entry whose `loc` ends in `title` or `due_date` shows its `msg` below that field. Values are kept and focus moves to the first field with an error. No task is added (AC-001.6).
3. On 409, the response's `detail` (for example "Task limit of 10000 reached") shows in a message box above the form. Values are kept, focus moves to the message box, and no task is added (AC-001.4).
4. On 503, an unlisted status, a body that is not the expected JSON, a refused connection or no answer within 10 s: "Tasks are unavailable right now. Please try again later." shows in the same box above the form, where the created task would otherwise have been confirmed. Values are kept, focus moves to the box, the list is not changed, and no error page appears (AC-001.7).
5. On the next submit the box and the field messages are cleared first, and only the new answer's messages are shown (AC-001.4, AC-001.6, AC-001.7).

## Screens

### S1 — Start page (`/`)

Purpose: list every task and create new ones. It is the only screen. Criteria: AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.7.

```
+--------------------------------------------------------------+
| [T] taskboard43-web                  Health  Ready  Metrics  |  SiteHeader (unchanged)
+--------------------------------------------------------------+
|  Tasks                                                (h1)   |
|                                                              |
|  +-- New task (h2) ---------------------------------------+  |
|  | [! form message box: 409 detail / unavailable ]        |  |  only when present
|  | Title                                                  |  |
|  | [______________________________________________]       |  |
|  | ! Enter a title.                                       |  |  only when invalid
|  | Due date (optional)                                    |  |
|  | [__________]  Format: YYYY-MM-DD, e.g. 2027-01-15      |  |
|  | ! Enter the due date as YYYY-MM-DD, e.g. 2027-01-15.   |  |  only when invalid
|  | [ Add task ]                                           |  |
|  +--------------------------------------------------------+  |
|                                                              |
|  Your tasks (h2)                                             |
|  +--------------------------------------------------------+  |
|  | Buy milk                                   2027-01-15  |  |
|  |--------------------------------------------------------|  |
|  | Write report                              No due date  |  |
|  |--------------------------------------------------------|  |
|  | Call Bob                                   2027-02-01  |  |  new rows go at the end
|  +--------------------------------------------------------+  |
+--------------------------------------------------------------+
| SiteFooter (unchanged)                                       |
+--------------------------------------------------------------+
```

Elements, in reading order:

1. `<main id="main-content">` (the skip link already targets it).
2. `h1` "Tasks". It replaces the template's hero. Plain section-title size, without the gradient hero styling.
3. Section "New task" (`h2`), in a card-styled container (`.card` look, without the hover lift):
   1. Form message box, shown only when there is a form-level message (409 `detail` or the unavailable message). It sits above the fields.
   2. "Title", a text input, `name="title"`. No `maxlength` attribute, because the 200 limit counts after trimming and over-long input must reach the check and its message (AC-001.5).
   3. Title error line, directly below the input, shown only when there is one.
   4. "Due date (optional)", a **text** input, `name="due_date"`, `inputmode="numeric"`, `autocomplete="off"`, with the hint "Format: YYYY-MM-DD, e.g. 2027-01-15" below it. It is deliberately not `type="date"`. A native date picker shows the date in the browser's locale and does not let a person type an invalid date, so the `YYYY-MM-DD` format and the error message in AC-001.5 would never be seen.
   5. Due date error line, directly below the hint, shown only when there is one.
   6. "Add task", a submit button (`.btn .btn-primary`).
   7. A visually hidden polite live region for the success announcement.
   - The form has `noValidate` and no native `required` attribute, so the browser's own bubbles never replace the page's messages next to the fields.
4. Section "Your tasks" (`h2`). The content is exactly one of:
   - an ordered list (`<ol>`) of tasks in API order, one row each: the title on the left (wraps, `overflow-wrap: anywhere` for long words), and on the right either `<time dateTime="2027-01-15">2027-01-15</time>` or "No due date" in muted text. The date is shown exactly as the API sends it, not reformatted or localised (AC-001.1);
   - the text "No tasks yet" (AC-001.2);
   - the unavailable message (AC-001.7);
   - "Loading tasks…" while the server is still fetching.

Reused: the `RootLayout`, `SiteHeader` and `SiteFooter` as they are. The `globals.css` tokens and the `.section`, `.section-head`, `.section-title`, `.card`, `.btn`, `.btn-primary` and `:focus-visible` styles. New, page-local in `app/_components/`: a task list, a task row and a client-side create form. The form is the only part that needs `"use client"`. `FeatureCard` and the icons are no longer used on this page.

Narrow screens (below 40rem): in a task row the date drops below the title, left-aligned. The form fields take the full width.

## States

### S1 — list area ("Your tasks")

| State | What the person reads | Criterion |
|---|---|---|
| Loading | "Loading tasks…" (the header and form are already visible) | AC-001.7 |
| Empty | "No tasks yet" | AC-001.2 |
| Success | one row per task: the title and `2027-01-15`, or "No due date" | AC-001.1 |
| Error | "Tasks are unavailable right now. Please try again later." in place of the list, in the message-box style with a leading "!" mark. The form stays usable. | AC-001.7 |

If the list was unavailable on load and a submit then succeeds, the list area keeps the unavailable message (there is no full list to append to). The live region still announces "Task "<title>" added." and the form is cleared.

### S1 — create form

| State | What the person reads | Criterion |
|---|---|---|
| Empty (initial) | the labels "Title" and "Due date (optional)", the hint "Format: YYYY-MM-DD, e.g. 2027-01-15", the button "Add task" | AC-001.2 |
| Submitting | the button reads "Adding…" and is disabled; the fields keep their values | AC-001.3 |
| Success | the fields are emptied and the new row appears at the end of the list; announced: "Task "Call Bob" added." | AC-001.3 |
| Field error, browser check | title empty or only spaces: "Enter a title." · title over 200 characters after trimming: "Title must be 200 characters or fewer." · bad due date: "Enter the due date as YYYY-MM-DD, e.g. 2027-01-15." · the values are kept and nothing is sent | AC-001.5 |
| Field error, API 422 | the entry's `msg`, shown verbatim below the field its `loc` ends in · the values are kept | AC-001.6 |
| Form error, 409 | the response's `detail` (for example "Task limit of 10000 reached") in the box above the form · the values are kept and no row is added | AC-001.4 |
| Form error, unavailable | "Tasks are unavailable right now. Please try again later." in the box above the form · the values are kept and no row is added | AC-001.7 |

Each field error line and the message box start with an "!" mark and are written as full sentences, so the meaning does not rest on the red colour alone. The input with an error also gets a thicker border.

## Accessibility

- **Headings:** `h1` "Tasks", then `h2` "New task" and `h2` "Your tasks". No levels are skipped, and each section is labelled by its heading (`aria-labelledby`).
- **Keyboard order:** skip link → brand → Health → Ready → Metrics → Title → Due date → Add task → footer links. The task rows are not focusable, because they have no actions. Enter in either field submits the form.
- **Labels:** every input has a visible `<label>`. "Title" has `aria-required="true"`. The due date hint is linked with `aria-describedby`. A field with an error gets `aria-invalid="true"`, and its `aria-describedby` also points at the error line (error id first, then the hint).
- **Focus after each action:**
  - successful create: focus moves to "Title", and the live region (`role="status"`, polite) announces "Task "<title>" added.";
  - field errors (browser check or 422): focus moves to the first invalid field in form order (Title before Due date), and the error is read through `aria-describedby`;
  - 409 or unavailable on submit: focus moves to the message box (`role="alert"`, `tabindex="-1"`);
  - while submitting: focus stays on the button. The button has `aria-disabled` and the form has `aria-busy="true"`.
- **List error on load:** the unavailable message in the list area is plain text inside the "Your tasks" section, without `role="alert"`, because it is present when the page first renders. The person reaches it by reading the page or jumping between headings.
- **Loading:** the "Loading tasks…" text sits in a container with `aria-busy="true"`, which is set to false when the list arrives.
- **Colour independence:** errors carry the "!" mark and full-sentence text. "No due date" is written out, not shown as a grey dash. Every state works in both the light and the dark theme, using the existing tokens.
- **Dates:** each due date sits in a `<time dateTime="YYYY-MM-DD">` element, so assistive tools can read it as a date.
- **Motion:** no new animation. The existing `prefers-reduced-motion` rules still apply.
