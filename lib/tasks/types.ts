export type Task = { id: string; title: string; due_date: string | null };
export type TaskInput = { title: string; due_date: string };
export type FieldErrors = Partial<Record<"title" | "due_date", string>>;
export type ListResult =
  | { status: "ok"; tasks: Task[] }
  | { status: "unavailable" };
export type CreateResult =
  | { status: "created"; task: Task }
  | { status: "invalid"; fields: FieldErrors }
  | { status: "rejected"; message: string }
  | { status: "unavailable" };
