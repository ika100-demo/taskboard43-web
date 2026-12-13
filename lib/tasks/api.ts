import { logger } from "@/lib/logger";
import type { CreateResult, FieldErrors, ListResult, Task } from "@/lib/tasks/types";

type Op = "list" | "create";
type Reason = "config" | "timeout" | "network" | "status" | "body";
type Outcome = { status: number; body: unknown } | { failed: true };

const TIMEOUT_MS = 10_000;

function unavailable(op: Op, reason: Reason, status?: number): { status: "unavailable" } {
  logger.warn("task_api_unavailable", status === undefined ? { op, reason } : { op, reason, status });
  return { status: "unavailable" };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function asTask(v: unknown): Task | null {
  if (!isRecord(v)) return null;
  const { id, title, due_date } = v;
  if (typeof id !== "string" || typeof title !== "string") return null;
  if (due_date !== null && typeof due_date !== "string") return null;
  return { id, title, due_date };
}

function lastPart(loc: unknown): string | null {
  if (Array.isArray(loc)) {
    const last: unknown = loc[loc.length - 1];
    return typeof last === "string" ? last : null;
  }
  if (typeof loc === "string") return loc.split(".").pop() ?? null;
  return null;
}

async function call(op: Op, path: string, init: RequestInit): Promise<Outcome> {
  const base = process.env.TASK_API_URL?.trim().replace(/\/+$/, "");
  if (!base) {
    unavailable(op, "config");
    return { failed: true };
  }
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      ...init,
      cache: "no-store",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    unavailable(op, name === "TimeoutError" || name === "AbortError" ? "timeout" : "network");
    return { failed: true };
  }
  let body: unknown = undefined;
  try {
    body = await res.json();
  } catch {
    body = undefined;
  }
  return { status: res.status, body };
}

export async function listTasks(): Promise<ListResult> {
  const out = await call("list", "/tasks", { method: "GET" });
  if ("failed" in out) return { status: "unavailable" };
  if (out.status !== 200) return unavailable("list", "status", out.status);
  if (!Array.isArray(out.body)) return unavailable("list", "body", out.status);
  const tasks: Task[] = [];
  for (const item of out.body as unknown[]) {
    const t = asTask(item);
    if (!t) return unavailable("list", "body", out.status);
    tasks.push(t);
  }
  return { status: "ok", tasks };
}

export async function createTask(input: {
  title: string;
  due_date: string | null;
}): Promise<CreateResult> {
  const out = await call("create", "/tasks", {
    method: "POST",
    body: JSON.stringify({ title: input.title, due_date: input.due_date }),
  });
  if ("failed" in out) return { status: "unavailable" };
  const { status, body } = out;
  if (status === 201) {
    const task = asTask(body);
    return task ? { status: "created", task } : unavailable("create", "body", status);
  }
  if (status === 422 && isRecord(body) && Array.isArray(body.detail)) {
    const fields: FieldErrors = {};
    for (const entry of body.detail as unknown[]) {
      if (!isRecord(entry) || typeof entry.msg !== "string") continue;
      const field = lastPart(entry.loc);
      if ((field === "title" || field === "due_date") && fields[field] === undefined) {
        fields[field] = entry.msg;
      }
    }
    if (Object.keys(fields).length > 0) return { status: "invalid", fields };
    return unavailable("create", "body", status);
  }
  if (status === 409 && isRecord(body) && typeof body.detail === "string") {
    return { status: "rejected", message: body.detail };
  }
  if (status === 409 || status === 422) return unavailable("create", "body", status);
  return unavailable("create", "status", status);
}
