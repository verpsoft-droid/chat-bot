import { createFileRoute } from "@tanstack/react-router";
import { AppTopbar } from "@/components/app/app-topbar";
import { formatRate, formatSeconds, useAnalyticsSummary } from "@/hooks/use-analytics-summary";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

export const Route = createFileRoute("/_authenticated/analytics")({
  component: AnalyticsPage,
});

const DAYS = 14;

function AnalyticsPage() {
  const { rows, totals, isLoading, isError, error } = useAnalyticsSummary(DAYS);
  const empty = !isLoading && !isError && totals.messages === 0;

  const kpis = [
    { l: "Tingkat pengiriman", v: formatRate(totals.deliveryRate) },
    { l: "Tingkat pesan dibaca", v: formatRate(totals.readRate) },
    { l: "Rata-rata waktu respons pertama", v: formatSeconds(totals.avgFirstResponseSec) },
    {
      l: "CSAT",
      v:
        totals.csat == null
          ? "—"
          : `${new Intl.NumberFormat("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(totals.csat)} / 5`,
    },
  ];

  return (
    <>
      <AppTopbar title="Analitik" subtitle="Pengiriman, keterlibatan, dan kinerja tim" />
      <main className="p-6 space-y-6 max-w-7xl w-full mx-auto">
        {isError && (
          <div
            role="alert"
            className="rounded-control border border-destructive/40 bg-destructive/5 p-4 text-sm"
          >
            Tidak dapat memuat analitik:{" "}
            {error instanceof Error ? error.message : "kesalahan tidak diketahui"}
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {kpis.map((s) => (
            <div
              key={s.l}
              className="rounded-control border border-border bg-surface p-4 shadow-sm"
            >
              <div className="text-xs text-muted-foreground">{s.l}</div>
              <div className="text-2xl font-display font-semibold mt-1">{isLoading ? "" : s.v}</div>
            </div>
          ))}
        </div>

        {empty && (
          <div className="rounded-control border border-dashed border-border bg-surface p-6 text-center text-sm text-muted-foreground">
            Tidak ada pesan dalam {DAYS} hari terakhir. Grafik akan terisi seiring percakapan masuk
            ke kotak masuk Anda.
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-control border border-border bg-surface p-5 shadow-sm">
            <h3 className="font-display font-semibold">Tren volume</h3>
            <p className="text-xs text-muted-foreground mb-4">
              Pesan terkirim ({DAYS} hari terakhir)
            </p>
            <div className="h-64">
              <ResponsiveContainer>
                <AreaChart data={rows}>
                  <defs>
                    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--color-accent)" stopOpacity={0.4} />
                      <stop offset="100%" stopColor="var(--color-accent)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="day" stroke="var(--color-muted-foreground)" fontSize={11} />
                  <YAxis
                    stroke="var(--color-muted-foreground)"
                    fontSize={11}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--color-surface-elevated)",
                      border: "1px solid var(--color-border)",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="sent"
                    stroke="var(--color-accent)"
                    strokeWidth={2}
                    fill="url(#g)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-control border border-border bg-surface p-5 shadow-sm">
            <h3 className="font-display font-semibold">Terkirim vs. dibaca</h3>
            <p className="text-xs text-muted-foreground mb-4">Perbandingan dari waktu ke waktu</p>
            <div className="h-64">
              <ResponsiveContainer>
                <BarChart data={rows}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="day" stroke="var(--color-muted-foreground)" fontSize={11} />
                  <YAxis
                    stroke="var(--color-muted-foreground)"
                    fontSize={11}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--color-surface-elevated)",
                      border: "1px solid var(--color-border)",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="delivered" fill="var(--color-primary)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="read" fill="var(--color-accent)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
