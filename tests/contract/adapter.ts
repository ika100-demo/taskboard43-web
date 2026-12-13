// Project-owned: wires the create form to the contract check (tests/contract.test.ts, spec 110).
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { vi } from "vitest";

import { CreateTaskForm } from "@/app/_components/create-task-form";
import type { ContractAdapter, FieldErrors } from "@/lib/contract/engine";
import { validateTaskInput } from "@/lib/tasks/validate";

function textOf(id: string): string | undefined {
  return document.getElementById(id)?.textContent ?? undefined;
}

export const adapter: ContractAdapter = {
  base: () => ({ title: "Call Bob", due_date: null }),
  validate: (_endpoint, body): FieldErrors => {
    const errors = validateTaskInput(body);
    const out: FieldErrors = {};
    if (errors.title !== undefined) out.title = errors.title;
    if (errors.due_date !== undefined) out.due_date = errors.due_date;
    return out;
  },
  showResponse: async (_endpoint, response) => {
    vi.stubEnv("TASK_API_URL", "http://taskboard43-api");
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify(response.body), {
            status: response.status,
            headers: { "Content-Type": "application/json" },
          }),
      ),
    );
    try {
      render(createElement(CreateTaskForm, { onCreated: () => undefined }));
      fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Call Bob" } });
      fireEvent.click(screen.getByRole("button", { name: "Add task" }));
      await waitFor(() => {
        if (!screen.queryByRole("button", { name: "Add task" })) throw new Error("still adding");
      });
      const fields: FieldErrors = {};
      const title = textOf("task-title-error");
      const due = textOf("task-due-date-error");
      if (title !== undefined) fields.title = title;
      if (due !== undefined) fields.due_date = due;
      return { fields, form: textOf("task-form-message") };
    } finally {
      cleanup();
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  },
};
