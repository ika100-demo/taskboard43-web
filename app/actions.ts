"use server";

import { logger } from "@/lib/logger";
import { createTask } from "@/lib/tasks/api";
import type { CreateResult, TaskInput } from "@/lib/tasks/types";
import { validateTaskInput } from "@/lib/tasks/validate";

export async function createTaskAction(input: TaskInput): Promise<CreateResult> {
  try {
    const fields = validateTaskInput(input);
    if (Object.keys(fields).length > 0) return { status: "invalid", fields };
    const due = input.due_date.trim();
    return await createTask({
      title: input.title.trim(),
      due_date: due === "" ? null : due,
    });
  } catch (err) {
    logger.error("create_task_action_failed", {
      error: err instanceof Error ? err.name : "unknown",
    });
    return { status: "unavailable" };
  }
}
