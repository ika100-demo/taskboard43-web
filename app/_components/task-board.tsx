"use client";

import { useState } from "react";

import { CreateTaskForm } from "@/app/_components/create-task-form";
import { TaskList } from "@/app/_components/task-list";
import { LOADING, UNAVAILABLE_MESSAGE } from "@/lib/tasks/messages";
import type { ListResult, Task } from "@/lib/tasks/types";

export type TaskBoardProps = { initial: ListResult | { status: "loading" } };

export function TaskBoard({ initial }: TaskBoardProps) {
  const [state, setState] = useState<ListResult | { status: "loading" }>(initial);

  function onCreated(task: Task) {
    setState((prev) => (prev.status === "ok" ? { status: "ok", tasks: [...prev.tasks, task] } : prev));
  }

  return (
    <>
      <section className="section board-section" aria-labelledby="new-task-title">
        <h2 id="new-task-title" className="section-title">
          New task
        </h2>
        <CreateTaskForm onCreated={onCreated} />
      </section>
      <section className="section board-section" aria-labelledby="your-tasks-title">
        <h2 id="your-tasks-title" className="section-title">
          Your tasks
        </h2>
        {state.status === "loading" ? (
          <div aria-busy="true">
            <p>{LOADING}</p>
          </div>
        ) : state.status === "ok" ? (
          <TaskList tasks={state.tasks} />
        ) : (
          <p>{UNAVAILABLE_MESSAGE}</p>
        )}
      </section>
    </>
  );
}
