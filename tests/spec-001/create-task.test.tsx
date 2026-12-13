import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  dueInput,
  listTitles,
  renderStartPage,
  settled,
  stubApi,
  submitValues,
  titleInput,
  type ApiTask,
  type Upstream,
} from "./helpers";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function formMessage(): HTMLElement | null {
  return document.getElementById("task-form-message");
}

describe("spec 001 create a task", () => {
  it("AC-001.3 posts the values, appends the 201 task without reload, clears the form, and a reload lists it", async () => {
    const store: ApiTask[] = [{ id: "1", title: "A", due_date: null }];
    const api = stubApi({
      get: () => ({ status: 200, body: store }),
      post: () => {
        const created = { id: "2", title: "Call Bob", due_date: "2027-02-01" };
        store.push(created);
        return { status: 201, body: created };
      },
    });
    const view = await renderStartPage();
    expect(api.gets()).toHaveLength(1);

    await submitValues("Call Bob", "2027-02-01");

    await settled(() => expect(listTitles()).toHaveLength(2));
    const items = listTitles();
    expect(items[0]).toContain("A");
    expect(items[1]).toContain("Call Bob");
    expect(items[1]).toContain("2027-02-01");
    expect(titleInput().value).toBe("");
    expect(dueInput().value).toBe("");
    expect(api.posts()).toHaveLength(1);
    expect(api.posts()[0].url).toBe("http://taskboard43-api/tasks");
    expect(api.posts()[0].body).toEqual({ title: "Call Bob", due_date: "2027-02-01" });
    expect(api.gets()).toHaveLength(1); // no reload, no re-read

    view.unmount();
    await renderStartPage();
    expect(api.gets()).toHaveLength(2);
    const reloaded = listTitles();
    expect(reloaded).toHaveLength(2);
    expect(reloaded[1]).toContain("Call Bob");
  });

  it("AC-001.3 sends an empty due date as null and replaces 'No tasks yet'", async () => {
    const api = stubApi({
      get: () => ({ status: 200, body: [] }),
      post: () => ({ status: 201, body: { id: "9", title: "Call Bob", due_date: null } }),
    });
    await renderStartPage();

    await submitValues("  Call Bob  ", "");

    await settled(() => expect(listTitles()).toHaveLength(1));
    expect(api.posts()[0].body).toEqual({ title: "Call Bob", due_date: null });
    expect(listTitles()[0]).toContain("No due date");
    expect(screen.queryByText("No tasks yet")).not.toBeInTheDocument();
  });

  it("AC-001.4 shows the 409 detail above the form, keeps values and adds no task", async () => {
    stubApi({
      get: () => ({ status: 200, body: [{ id: "1", title: "A", due_date: null }] }),
      post: () => ({ status: 409, body: { detail: "Task limit of 10000 reached" } }),
    });
    await renderStartPage();

    await submitValues("Call Bob", "2027-02-01");

    await settled(() => expect(formMessage()).toHaveTextContent("Task limit of 10000 reached"));
    const box = formMessage() as HTMLElement;
    const form = titleInput().closest("form") as HTMLFormElement;
    expect(form.contains(box)).toBe(true);
    expect(box.compareDocumentPosition(titleInput()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(titleInput().value).toBe("Call Bob");
    expect(dueInput().value).toBe("2027-02-01");
    expect(listTitles()).toHaveLength(1);
  });
});

describe("spec 001 client-side validation", () => {
  const cases: Array<{ name: string; title: string; due: string; field: "title" | "due-date" }> = [
    { name: "empty title", title: "", due: "", field: "title" },
    { name: "whitespace-only title", title: "   ", due: "2027-01-01", field: "title" },
    { name: "title over 200 characters after trim", title: ` ${"x".repeat(201)} `, due: "", field: "title" },
    { name: "impossible calendar date", title: "ok", due: "2027-02-30", field: "due-date" },
    { name: "dotted date", title: "ok", due: "15.01.2027", field: "due-date" },
    { name: "date with time", title: "ok", due: "2027-01-15T10:00:00", field: "due-date" },
  ];

  for (const c of cases) {
    it(`AC-001.5 ${c.name}: error next to the field, values kept, no POST`, async () => {
      const api = stubApi({
        get: () => ({ status: 200, body: [] }),
        post: () => ({ status: 201, body: { id: "1", title: "x", due_date: null } }),
      });
      await renderStartPage();

      await submitValues(c.title, c.due);

      await settled(() => {
        const err = document.getElementById(`task-${c.field}-error`);
        expect(err).not.toBeNull();
        expect(err?.textContent?.trim().length).toBeGreaterThan(0);
      });
      const input = c.field === "title" ? titleInput() : dueInput();
      expect(input).toHaveAttribute("aria-invalid", "true");
      expect(titleInput().value).toBe(c.title);
      expect(dueInput().value).toBe(c.due);
      expect(api.posts()).toHaveLength(0);
      expect(screen.getByText("No tasks yet")).toBeInTheDocument();
    });
  }

  it("AC-001.5 accepts a title of exactly 200 characters and a leap-day date", async () => {
    const api = stubApi({
      get: () => ({ status: 200, body: [] }),
      post: () => ({ status: 201, body: { id: "1", title: "x".repeat(200), due_date: "2024-02-29" } }),
    });
    await renderStartPage();

    await submitValues("x".repeat(200), "2024-02-29");

    await settled(() => expect(api.posts()).toHaveLength(1));
    expect(api.posts()[0].body).toEqual({ title: "x".repeat(200), due_date: "2024-02-29" });
  });
});

describe("spec 001 API validation errors", () => {
  it("AC-001.6 shows the 422 msg next to the title field and keeps values", async () => {
    stubApi({
      get: () => ({ status: 200, body: [] }),
      post: () => ({
        status: 422,
        body: { detail: [{ loc: ["body", "title"], msg: "String should have at most 200 characters", type: "string_too_long" }] },
      }),
    });
    await renderStartPage();

    await submitValues("Call Bob", "2027-02-01");

    await settled(() =>
      expect(document.getElementById("task-title-error")).toHaveTextContent("String should have at most 200 characters"),
    );
    expect(document.getElementById("task-due-date-error")).toBeNull();
    expect(titleInput().value).toBe("Call Bob");
    expect(dueInput().value).toBe("2027-02-01");
    expect(listTitles()).toHaveLength(0);
  });

  it("AC-001.6 shows the 422 msg next to the due date field and keeps values", async () => {
    stubApi({
      get: () => ({ status: 200, body: [] }),
      post: () => ({
        status: 422,
        body: { detail: [{ loc: ["body", "due_date"], msg: "Value error, not a calendar date", type: "value_error" }] },
      }),
    });
    await renderStartPage();

    await submitValues("Call Bob", "2027-02-01");

    await settled(() =>
      expect(document.getElementById("task-due-date-error")).toHaveTextContent("Value error, not a calendar date"),
    );
    expect(document.getElementById("task-title-error")).toBeNull();
    expect(titleInput().value).toBe("Call Bob");
    expect(dueInput().value).toBe("2027-02-01");
  });
});

describe("spec 001 Task API unavailable", () => {
  const upstreams: Array<{ name: string; make: () => Upstream }> = [
    { name: "503", make: () => ({ status: 503, body: { detail: "Task storage is unavailable" } }) },
    { name: "500", make: () => ({ status: 500, body: { detail: "boom" } }) },
    { name: "404 unlisted status", make: () => ({ status: 404, body: { detail: "nope" } }) },
    { name: "non-JSON body", make: () => ({ status: 502, raw: "<html>Bad gateway</html>" }) },
    { name: "refused connection", make: () => ({ throws: new TypeError("fetch failed") }) },
    {
      name: "timeout",
      make: () => ({ throws: new DOMException("The operation was aborted due to timeout", "TimeoutError") }),
    },
  ];

  for (const u of upstreams) {
    it(`AC-001.7 GET ${u.name}: page loads with the unavailable message instead of the list, form visible`, async () => {
      stubApi({ get: () => u.make() });
      await renderStartPage();

      expect(screen.getByText("Tasks are unavailable right now. Please try again later.")).toBeInTheDocument();
      expect(screen.queryByRole("list")).not.toBeInTheDocument();
      expect(screen.queryByText("No tasks yet")).not.toBeInTheDocument();
      expect(screen.getByLabelText("Title")).toBeInTheDocument();
      expect(screen.queryByText(/stack|TypeError|fetch failed/i)).not.toBeInTheDocument();
    });

    it(`AC-001.7 POST ${u.name}: unavailable message above the form, values kept, list unchanged`, async () => {
      stubApi({
        get: () => ({ status: 200, body: [{ id: "1", title: "A", due_date: null }] }),
        post: () => u.make(),
      });
      await renderStartPage();

      await submitValues("Call Bob", "2027-02-01");

      await settled(() =>
        expect(formMessage()).toHaveTextContent("Tasks are unavailable right now. Please try again later."),
      );
      const box = formMessage() as HTMLElement;
      expect(box.compareDocumentPosition(titleInput()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(titleInput().value).toBe("Call Bob");
      expect(dueInput().value).toBe("2027-02-01");
      expect(listTitles()).toHaveLength(1);
      expect(screen.queryByText(/TypeError|fetch failed/i)).not.toBeInTheDocument();
    });
  }

  it("AC-001.7 bounds every upstream call with a timeout signal and never retries a POST", async () => {
    const timeoutSpy = vi.spyOn(AbortSignal, "timeout");
    try {
      const api = stubApi({
        get: () => ({ status: 200, body: [] }),
        post: () => ({ status: 503, body: { detail: "Task storage is unavailable" } }),
      });
      await renderStartPage();
      await submitValues("Call Bob", "");
      await settled(() => expect(formMessage()).not.toBeNull());

      expect(api.gets()[0].signal).toBeInstanceOf(AbortSignal);
      expect(api.posts()[0].signal).toBeInstanceOf(AbortSignal);
      expect(timeoutSpy).toHaveBeenCalledWith(10000);
      expect(timeoutSpy.mock.calls.filter(([ms]) => ms === 10000).length).toBeGreaterThanOrEqual(2);
      expect(api.posts()).toHaveLength(1);
    } finally {
      timeoutSpy.mockRestore();
    }
  });

  it("AC-001.7 an unset TASK_API_URL still renders the page with the unavailable message", async () => {
    vi.stubGlobal("fetch", vi.fn());
    vi.stubEnv("TASK_API_URL", "");
    await renderStartPage();

    expect(screen.getByText("Tasks are unavailable right now. Please try again later.")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toBeInTheDocument();
  });
});
