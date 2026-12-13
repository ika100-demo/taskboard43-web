"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

import { createTaskAction } from "@/app/actions";
import { UNAVAILABLE_MESSAGE } from "@/lib/tasks/messages";
import type { CreateResult, FieldErrors, Task, TaskInput } from "@/lib/tasks/types";
import { validateTaskInput } from "@/lib/tasks/validate";

export type CreateTaskFormProps = {
  onCreated: (task: Task) => void;
  action?: (input: TaskInput) => Promise<CreateResult>;
};

type FocusTarget = { to: "title" | "due_date" | "message"; n: number };

export function CreateTaskForm({ onCreated, action = createTaskAction }: CreateTaskFormProps) {
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [announce, setAnnounce] = useState("");
  const [focus, setFocus] = useState<FocusTarget | null>(null);

  const titleRef = useRef<HTMLInputElement>(null);
  const dueRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!focus) return;
    const el =
      focus.to === "title" ? titleRef.current : focus.to === "due_date" ? dueRef.current : messageRef.current;
    el?.focus();
  }, [focus]);

  function requestFocus(to: FocusTarget["to"]) {
    setFocus((prev) => ({ to, n: (prev?.n ?? 0) + 1 }));
  }

  function showFieldErrors(fields: FieldErrors) {
    setErrors(fields);
    requestFocus(fields.title !== undefined ? "title" : "due_date");
  }

  function showMessage(text: string) {
    setMessage(text);
    requestFocus("message");
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setMessage(null);
    setErrors({});
    setAnnounce("");

    const input: TaskInput = { title, due_date: due };
    const local = validateTaskInput(input);
    if (Object.keys(local).length > 0) {
      showFieldErrors(local);
      return;
    }

    setPending(true);
    let result: CreateResult;
    try {
      result = await action(input);
    } catch {
      result = { status: "unavailable" };
    }
    setPending(false);

    switch (result.status) {
      case "created":
        onCreated(result.task);
        setTitle("");
        setDue("");
        setAnnounce(`Task "${result.task.title}" added.`);
        requestFocus("title");
        break;
      case "invalid":
        showFieldErrors(result.fields);
        break;
      case "rejected":
        showMessage(result.message);
        break;
      default:
        showMessage(UNAVAILABLE_MESSAGE);
    }
  }

  const titleDescribedBy = errors.title !== undefined ? "task-title-error" : undefined;
  const dueDescribedBy =
    errors.due_date !== undefined ? "task-due-date-error task-due-date-hint" : "task-due-date-hint";

  return (
    <form className="task-form" noValidate aria-busy={pending} onSubmit={onSubmit}>
      {message !== null && (
        <div
          id="task-form-message"
          className="form-message"
          role="alert"
          tabIndex={-1}
          ref={messageRef}
        >
          {message}
        </div>
      )}
      <div className="field">
        <label htmlFor="task-title">Title</label>
        <input
          id="task-title"
          name="title"
          type="text"
          ref={titleRef}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          aria-required="true"
          aria-invalid={errors.title !== undefined ? "true" : undefined}
          aria-describedby={titleDescribedBy}
        />
        {errors.title !== undefined && (
          <p id="task-title-error" className="field-error">
            {errors.title}
          </p>
        )}
      </div>
      <div className="field">
        <label htmlFor="task-due-date">Due date (optional)</label>
        <input
          id="task-due-date"
          name="due_date"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          ref={dueRef}
          value={due}
          onChange={(e) => setDue(e.target.value)}
          aria-invalid={errors.due_date !== undefined ? "true" : undefined}
          aria-describedby={dueDescribedBy}
        />
        <p id="task-due-date-hint" className="field-hint">
          Format: YYYY-MM-DD, e.g. 2027-01-15
        </p>
        {errors.due_date !== undefined && (
          <p id="task-due-date-error" className="field-error">
            {errors.due_date}
          </p>
        )}
      </div>
      <button type="submit" className="btn btn-primary" disabled={pending} aria-disabled={pending}>
        {pending ? "Adding…" : "Add task"}
      </button>
      <div role="status" aria-live="polite" className="sr-only">
        {announce}
      </div>
    </form>
  );
}
