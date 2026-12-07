import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { AppTopbar } from "@/components/app/app-topbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrentWorkspace } from "@/hooks/use-workspace";
import { useSalesOverview } from "@/hooks/use-sales";
import {
  TrendingUp,
  Handshake,
  FileText,
  Receipt,
  Wallet,
  Target,
  Package,
  GaugeCircle,
} from "lucide-react";
import { useTenantCurrency } from "@/hooks/use-currency";

export const Route = createFileRoute("/_authenticated/sales")({
  component: SalesOverviewPage,
  staticData: { breadcrumb: "Penjualan" },
  head: () => ({
    meta: [
      { title: "Penjualan" },
      {
        name: "description",
        content: "Alur penjualan, penawaran, faktur, pembayaran, dan peramalan pendapatan.",
      },
    ],
  }),
});

const MODULES = [
  {
    key: "pipelines",
    label: "Alur penjualan",
    icon: GaugeCircle,
    desc: "Visualisasikan dan kelola alur kesepakatan",
  },
  { key: "deals", label: "Kesepakatan", icon: Handshake, desc: "Pantau peluang secara menyeluruh" },
  { key: "products", label: "Produk & Layanan", icon: Package, desc: "Katalog pendukung penawaran" },
  { key: "quotes", label: "Penawaran", icon: FileText, desc: "Susun, kirim, dan pantau proposal" },
  { key: "invoices", label: "Faktur", icon: Receipt, desc: "Tagih pelanggan dan tindak lanjuti" },
  { key: "payments", label: "Pembayaran", icon: Wallet, desc: "Catat dan rekonsiliasi pembayaran" },
  { key: "goals", label: "Target Penjualan", icon: Target, desc: "Kuota dan target tim" },
  { key: "forecasts", label: "Peramalan", icon: TrendingUp, desc: "Proyeksi pendapatan berbasis AI" },
] as const;

function SalesOverviewPage() {
  const tenantCurrency = useTenantCurrency();
  const { active } = useCurrentWorkspace();
  const workspaceId = active?.id ?? null;
  const { data: kpis, isLoading } = useSalesOverview(workspaceId);

  const formatter = useMemo(
    () =>
      new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: kpis?.currency || tenantCurrency,
        maximumFractionDigits: 0,
      }),
    [kpis?.currency],
  );

  return (
    <>
      <AppTopbar title="Penjualan" subtitle="Alur · Penawaran · Faktur · Peramalan" />
      <main className="mx-auto max-w-7xl w-full space-y-8 p-6">
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Kpi
            title="Alur terbuka"
            value={isLoading ? null : formatter.format(kpis?.open_deals_value ?? 0)}
            icon={Handshake}
          />
          <Kpi
            title="Berhasil bulan ini"
            value={isLoading ? null : formatter.format(kpis?.won_this_month ?? 0)}
            icon={TrendingUp}
            tone="success"
          />
          <Kpi
            title="Faktur belum lunas"
            value={isLoading ? null : formatter.format(kpis?.outstanding_invoices ?? 0)}
            icon={Receipt}
          />
          <Kpi
            title="Terlambat"
            value={isLoading ? null : formatter.format(kpis?.overdue_invoices ?? 0)}
            icon={Wallet}
            tone="danger"
          />
        </section>

        <section>
          <h2 className="mb-3 text-sm font-medium text-muted-foreground uppercase tracking-wide">
            Modul
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {MODULES.map((m) => (
              <Card
                key={m.key}
                className="group cursor-default border-border/60 transition hover:border-primary/40 hover:shadow-sm"
              >
                <CardHeader className="flex flex-row items-center gap-3 space-y-0">
                  <div className="grid h-9 w-9 place-items-center rounded-control bg-primary/10 text-primary">
                    <m.icon className="h-4 w-4" />
                  </div>
                  <CardTitle className="text-sm font-medium">{m.label}</CardTitle>
                </CardHeader>
                <CardContent className="pt-0 text-xs text-muted-foreground">{m.desc}</CardContent>
              </Card>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}

function Kpi({
  title,
  value,
  icon: Icon,
  tone,
}: {
  title: string;
  value: string | null;
  icon: React.ComponentType<{ className?: string }>;
  tone?: "success" | "danger";
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-xs font-medium text-muted-foreground">{title}</CardTitle>
        <Icon
          className={`h-4 w-4 ${tone === "success" ? "text-emerald-500" : tone === "danger" ? "text-red-500" : "text-muted-foreground"}`}
        />
      </CardHeader>
      <CardContent>
        {value === null ? (
          <Skeleton className="h-7 w-24" />
        ) : (
          <div className="text-2xl font-semibold ">{value}</div>
        )}
      </CardContent>
    </Card>
  );
}
