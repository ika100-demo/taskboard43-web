import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CreateTaskForm } from "@/app/_components/create-task-form";
import { DUE_DATE_INVALID, TITLE_REQUIRED, UNAVAILABLE_MESSAGE } from "@/lib/tasks/messages";
import type { CreateResult, Task, TaskInput } from "@/lib/tasks/types";

afterEach(cleanup);

const TASK: Task = { id: "1", title: "Call Bob", due_date: "2027-02-01" };

function setup(result: CreateResult | Error | Promise<CreateResult>) {
  const onCreated = vi.fn();
  const action = vi.fn(async (_input: TaskInput): Promise<CreateResult> => {
    if (result instanceof Error) throw result;
    return result;
  });
  render(<CreateTaskForm onCreated={onCreated} action={action} />);
  return { onCreated, action };
}

const title = () => screen.getByLabelText("Title") as HTMLInputElement;
const due = () => screen.getByLabelText(/^Due date/) as HTMLInputElement;
const message = () => document.getElementById("task-form-message");

function type(t: string, d = "") {
  fireEvent.change(title(), { target: { value: t } });
  fireEvent.change(due(), { target: { value: d } });
}

function submit() {
  fireEvent.click(screen.getByRole("button", { name: /Add task|Adding/ }));
}

async function done() {
  await waitFor(() => expect(screen.getByRole("button", { name: "Add task" })).toBeEnabled());
}

describe("CreateTaskForm", () => {
  it("renders the labelled fields and hint", () => {
    setup({ status: "unavailable" });
    expect(title()).toHaveAttribute("id", "task-title");
    expect(title()).toHaveAttribute("aria-required", "true");
    expect(due()).toHaveAttribute("id", "task-due-date");
    expect(due()).toHaveAttribute("inputmode", "numeric");
    expect(due()).toHaveAttribute("aria-describedby", "task-due-date-hint");
    expect(screen.getByText("Format: YYYY-MM-DD, e.g. 2027-01-15")).toHaveAttribute("id", "task-due-date-hint");
    expect(message()).toBeNull();
  });

  it("browser check shows field errors, focuses Title first and sends nothing", () => {
    const { action } = setup({ status: "unavailable" });
    type("   ", "15.01.2027");
    submit();
    expect(action).not.toHaveBeenCalled();
    expect(document.getElementById("task-title-error")?.textContent).toBe(TITLE_REQUIRED);
    expect(document.getElementById("task-due-date-error")?.textContent).toBe(DUE_DATE_INVALID);
    expect(title()).toHaveAttribute("aria-invalid", "true");
    expect(title()).toHaveAttribute("aria-describedby", "task-title-error");
    expect(due()).toHaveAttribute("aria-describedby", "task-due-date-error task-due-date-hint");
    expect(document.activeElement).toBe(title());
    expect(due().value).toBe("15.01.2027");
  });

  it("browser check focuses Due date when only it is invalid", () => {
    setup({ status: "unavailable" });
    type("A", "2027-02-30");
    submit();
    expect(document.activeElement).toBe(due());
  });

  it("created: calls onCreated, clears fields, focuses Title, announces", async () => {
    const { onCreated, action } = setup({ status: "created", task: TASK });
    type("Call Bob", "2027-02-01");
    submit();
    expect(screen.getByRole("button", { name: "Adding…" })).toBeDisabled();
    await done();
    expect(action).toHaveBeenCalledWith({ title: "Call Bob", due_date: "2027-02-01" });
    expect(onCreated).toHaveBeenCalledWith(TASK);
    expect(title().value).toBe("");
    expect(due().value).toBe("");
    await waitFor(() => expect(document.activeElement).toBe(title()));
    expect(screen.getByRole("status")).toHaveTextContent('Task "Call Bob" added.');
  });

  it("invalid: shows API field messages, keeps values, focuses first invalid", async () => {
    const { onCreated } = setup({ status: "invalid", fields: { due_date: "bad date" } });
    type("A", "2027-01-01");
    submit();
    await done();
    expect(document.getElementById("task-due-date-error")?.textContent).toBe("bad date");
    expect(document.getElementById("task-title-error")).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(due()));
    expect(title().value).toBe("A");
    expect(onCreated).not.toHaveBeenCalled();
  });

  it("invalid on title focuses Title", async () => {
    setup({ status: "invalid", fields: { title: "too short" } });
    type("A");
    submit();
    await done();
    expect(document.getElementById("task-title-error")?.textContent).toBe("too short");
    await waitFor(() => expect(document.activeElement).toBe(title()));
  });

  it("rejected: shows the detail in the box, focuses it, keeps values", async () => {
    const { onCreated } = setup({ status: "rejected", message: "Task limit of 10000 reached" });
    type("A", "2027-01-01");
    submit();
    await done();
    const box = message();
    expect(box?.textContent).toBe("Task limit of 10000 reached");
    expect(box).toHaveAttribute("role", "alert");
    await waitFor(() => expect(document.activeElement).toBe(box));
    expect(title().value).toBe("A");
    expect(onCreated).not.toHaveBeenCalled();
  });

  it("unavailable result shows the unavailable message", async () => {
    setup({ status: "unavailable" });
    type("A");
    submit();
    await done();
    expect(message()?.textContent).toBe(UNAVAILABLE_MESSAGE);
    await waitFor(() => expect(document.activeElement).toBe(message()));
    expect(title().value).toBe("A");
  });

  it("a rejected action promise shows the unavailable message and keeps values", async () => {
    const { onCreated } = setup(new Error("network down"));
    type("A", "2027-01-01");
    submit();
    await done();
    expect(message()?.textContent).toBe(UNAVAILABLE_MESSAGE);
    expect(title().value).toBe("A");
    expect(due().value).toBe("2027-01-01");
    expect(onCreated).not.toHaveBeenCalled();
  });

  it("clears the box and field errors on the next submit", async () => {
    setup({ status: "unavailable" });
    type("A");
    submit();
    await done();
    expect(message()).not.toBeNull();
    type("   ");
    submit();
    expect(message()).toBeNull();
    expect(document.getElementById("task-title-error")?.textContent).toBe(TITLE_REQUIRED);
  });
});
