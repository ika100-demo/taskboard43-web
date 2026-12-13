import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { TaskBoard } from "@/app/_components/task-board";
import HomePage from "@/app/page";

// The real loader is an async Server Component that calls the Task API; the page shell is what is tested here.
vi.mock("@/app/_components/task-board-loader", () => ({
  TaskBoardLoader: () => <TaskBoard initial={{ status: "ok", tasks: [] }} />,
}));

describe("HomePage", () => {
  it("owns the main landmark the skip link targets", () => {
    render(<HomePage />);
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
  });

  it("keeps a single level-1 heading named Tasks", () => {
    render(<HomePage />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "Tasks" })).toBeInTheDocument();
  });

  it("orders the sections New task, then Your tasks", () => {
    render(<HomePage />);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "New task",
      "Your tasks",
    ]);
    expect(screen.getByRole("region", { name: "New task" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Your tasks" })).toBeInTheDocument();
  });
});
