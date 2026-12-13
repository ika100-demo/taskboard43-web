import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { renderStartPage, stubApi } from "./helpers";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("spec 001 start page list", () => {
  it("AC-001.1 lists A, B, C in API order with due date or 'No due date'", async () => {
    const api = stubApi({
      get: () => ({
        status: 200,
        body: [
          { id: "1", title: "A", due_date: "2027-01-15" },
          { id: "2", title: "B", due_date: null },
          { id: "3", title: "C", due_date: "2027-03-01" },
        ],
      }),
    });
    await renderStartPage();

    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent("A");
    expect(items[0]).toHaveTextContent("2027-01-15");
    expect(items[1]).toHaveTextContent("B");
    expect(items[1]).toHaveTextContent("No due date");
    expect(items[2]).toHaveTextContent("C");
    expect(items[2]).toHaveTextContent("2027-03-01");
    expect(items[0].textContent).not.toContain("No due date");
    expect(screen.queryByText("No tasks yet")).not.toBeInTheDocument();
    expect(api.gets()[0].url).toBe("http://taskboard43-api/tasks");
  });

  it("AC-001.2 shows 'No tasks yet' and the form with title and due date fields for []", async () => {
    stubApi({ get: () => ({ status: 200, body: [] }) });
    await renderStartPage();

    expect(screen.getByText("No tasks yet")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Due date/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add task" })).toBeInTheDocument();
  });
});
