import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AppTopbar } from "@/components/app/app-topbar";
import {
  MonitoringDashboard,
  MonitoringTabs,
  type TabId,
} from "@/components/app/monitoring/monitoring-dashboard";

export const Route = createFileRoute("/_authenticated/monitoring")({
  component: MonitoringPage,
  staticData: { breadcrumb: "Pemantauan" },
  head: () => ({
    meta: [{ title: "Pemantauan" }],
  }),
});

function MonitoringPage() {
  const [tab, setTab] = useState<TabId>("overview");
  return (
    <>
      <AppTopbar title="Pemantauan" subtitle="Pemantauan real-time untuk platform pesan" />
      <MonitoringTabs tab={tab} onChange={setTab} />
      <main className="p-6 space-y-6 max-w-7xl w-full mx-auto">
        <MonitoringDashboard tab={tab} />
      </main>
    </>
  );
}
