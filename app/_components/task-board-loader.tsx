import { TaskBoard } from "@/app/_components/task-board";
import { listTasks } from "@/lib/tasks/api";

export async function TaskBoardLoader() {
  return <TaskBoard initial={await listTasks()} />;
}
