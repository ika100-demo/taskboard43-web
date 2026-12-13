import { NO_DUE_DATE, NO_TASKS } from "@/lib/tasks/messages";
import type { Task } from "@/lib/tasks/types";

export type TaskListProps = { tasks: Task[] };

function TaskRow({ task }: { task: Task }) {
  return (
    <li className="task-row">
      <span className="task-title">{task.title}</span>
      {task.due_date === null ? (
        <span className="task-due task-muted">{NO_DUE_DATE}</span>
      ) : (
        <time className="task-due" dateTime={task.due_date}>
          {task.due_date}
        </time>
      )}
    </li>
  );
}

export function TaskList({ tasks }: TaskListProps) {
  if (tasks.length === 0) {
    return <p className="task-empty">{NO_TASKS}</p>;
  }
  return (
    <ol className="task-list">
      {tasks.map((task) => (
        <TaskRow key={task.id} task={task} />
      ))}
    </ol>
  );
}
