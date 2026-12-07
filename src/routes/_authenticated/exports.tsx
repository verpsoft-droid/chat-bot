import { createFileRoute } from "@tanstack/react-router";
import { AppTopbar } from "@/components/app/app-topbar";
import { useCurrentWorkspace } from "@/hooks/use-workspace";
import { useWorkspaceRole } from "@/hooks/use-workspace-role";
import { ExportCenter } from "@/components/app/exports/export-center";

export const Route = createFileRoute("/_authenticated/exports")({
  staticData: { breadcrumb: "Pusat Ekspor" },
  head: () => ({
    meta: [
      { title: "Pusat Ekspor" },
      {
        name: "description",
        content:
          "Buat ekspor laporan, data CRM, kampanye, dan percakapan dalam format PDF, Excel, CSV, atau JSON.",
      },
    ],
  }),
  component: ExportsPage,
});

function ExportsPage() {
  const { active } = useCurrentWorkspace();
  const workspaceId = active?.id ?? "";
  const { isAdmin } = useWorkspaceRole(workspaceId);

  return (
    <div className="flex flex-1 flex-col">
      <AppTopbar title="Pusat Ekspor" />
      <div className="flex-1 overflow-auto p-6 space-y-6 max-w-7xl w-full mx-auto">
        {workspaceId ? (
          <ExportCenter workspaceId={workspaceId} canManage={isAdmin} />
        ) : (
          <p className="text-sm text-muted-foreground">Pilih ruang kerja untuk melanjutkan.</p>
        )}
      </div>
    </div>
  );
}
