import { render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TaskBoard } from "@/app/_components/task-board";
import { createTaskAction } from "@/app/actions";
import { fill, submit, UNAVAILABLE } from "./spec-001/helpers";

vi.mock("@/app/actions", () => ({ createTaskAction: vi.fn() }));

afterEach(() => {
  vi.mocked(createTaskAction).mockReset();
});

function tasksSection() {
  return screen.getByRole("region", { name: "Your tasks" });
}

describe("TaskBoard", () => {
  it("shows the loading state with a busy container and the form", () => {
    render(<TaskBoard initial={{ status: "loading" }} />);
    expect(within(tasksSection()).getByText("Loading tasks…").closest("[aria-busy]")).toHaveAttribute(
      "aria-busy",
      "true",
    );
    expect(screen.getByLabelText("Title")).toBeInTheDocument();
  });

  it("shows the empty state", () => {
    render(<TaskBoard initial={{ status: "ok", tasks: [] }} />);
    expect(within(tasksSection()).getByText("No tasks yet")).toBeInTheDocument();
  });

  it("shows the list in the given order", () => {
    render(
      <TaskBoard
        initial={{
          status: "ok",
          tasks: [
            { id: "1", title: "A", due_date: null },
            { id: "2", title: "B", due_date: "2027-01-15" },
          ],
        }}
      />,
    );
    const items = within(tasksSection()).getAllByRole("listitem");
    expect(items.map((li) => li.textContent)).toEqual(["ANo due date", "B2027-01-15"]);
  });

  it("shows the unavailable message as plain text", () => {
    render(<TaskBoard initial={{ status: "unavailable" }} />);
    expect(within(tasksSection()).getByText(UNAVAILABLE)).toBeInTheDocument();
    expect(within(tasksSection()).queryByRole("alert")).toBeNull();
  });

  it("appends a created task at the end without a reload", async () => {
    vi.mocked(createTaskAction).mockResolvedValue({
      status: "created",
      task: { id: "2", title: "New one", due_date: null },
    });
    render(<TaskBoard initial={{ status: "ok", tasks: [{ id: "1", title: "Old", due_date: null }] }} />);
    fill("New one", "");
    submit();
    await waitFor(() => expect(within(tasksSection()).getAllByRole("listitem")).toHaveLength(2));
    expect(within(tasksSection()).getAllByRole("listitem")[1]).toHaveTextContent("New one");
  });

  it("replaces the empty state when the first task is created", async () => {
    vi.mocked(createTaskAction).mockResolvedValue({
      status: "created",
      task: { id: "1", title: "First", due_date: "2027-01-15" },
    });
    render(<TaskBoard initial={{ status: "ok", tasks: [] }} />);
    fill("First", "2027-01-15");
    submit();
    await waitFor(() => expect(within(tasksSection()).getByText("First")).toBeInTheDocument());
    expect(within(tasksSection()).queryByText("No tasks yet")).toBeNull();
  });

  it("leaves the unavailable list area unchanged after a create", async () => {
    vi.mocked(createTaskAction).mockResolvedValue({
      status: "created",
      task: { id: "1", title: "Made", due_date: null },
    });
    render(<TaskBoard initial={{ status: "unavailable" }} />);
    fill("Made", "");
    submit();
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent('Task "Made" added.'));
    expect(within(tasksSection()).getByText(UNAVAILABLE)).toBeInTheDocument();
    expect(within(tasksSection()).queryByText("Made")).toBeNull();
  });
});
