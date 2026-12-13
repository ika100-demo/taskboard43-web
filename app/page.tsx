import { Suspense } from "react";

import { TaskBoard } from "@/app/_components/task-board";
import { TaskBoardLoader } from "@/app/_components/task-board-loader";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return (
    <main id="main-content">
      <h1 className="section-title page-title">Tasks</h1>
      <Suspense fallback={<TaskBoard initial={{ status: "loading" }} />}>
        <TaskBoardLoader />
      </Suspense>
    </main>
  );
}
