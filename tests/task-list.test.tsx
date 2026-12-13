import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { TaskList } from "@/app/_components/task-list";

afterEach(cleanup);

describe("TaskList", () => {
  it("renders rows in given order with due date or 'No due date'", () => {
    render(
      <TaskList
        tasks={[
          { id: "1", title: "A", due_date: "2027-01-15" },
          { id: "2", title: "B", due_date: null },
          { id: "3", title: "C", due_date: "2027-03-01" },
        ]}
      />,
    );
    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items.map((i) => i.textContent)).toEqual([
      "A2027-01-15",
      "BNo due date",
      "C2027-03-01",
    ]);
    expect(screen.getByText("2027-01-15")).toHaveAttribute(
      "datetime",
      "2027-01-15",
    );
  });

  it("shows 'No tasks yet' for an empty list", () => {
    render(<TaskList tasks={[]} />);
    expect(screen.getByText("No tasks yet")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
