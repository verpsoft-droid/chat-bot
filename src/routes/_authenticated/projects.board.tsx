import { createFileRoute } from "@tanstack/react-router";
import { ProjectTasksPage } from "@/components/app/project-management/project-pages";

export const Route = createFileRoute("/_authenticated/projects/board")({
  staticData: { breadcrumb: "Papan Kanban" },
  head: () => ({ meta: [{ title: "Papan Kanban" }] }),
  component: () => <ProjectTasksPage view="board" />,
});
