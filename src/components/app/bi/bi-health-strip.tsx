import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { formatDistanceToNow } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { Activity, AlertTriangle, CheckCircle2, Clock, Database } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { getBiHealth } from "@/lib/bi/bi.functions";
import { cn } from "@/lib/utils";
import { useZonedDateFormatter } from "@/hooks/use-timezone";

interface Props {
  workspaceId: string;
}

export function BiHealthStrip({ workspaceId }: Props) {
  const fn = useServerFn(getBiHealth);
  const fmtZoned = useZonedDateFormatter("id-ID");
  const { data } = useQuery({
    queryKey: ["bi.health", workspaceId],
    enabled: !!workspaceId,
    queryFn: () => fn({ data: { workspaceId } }),
    refetchInterval: 30_000,
    staleTime: 15_000,
  });

  const queuedRunning = (data?.queue.queued ?? 0) + (data?.queue.running ?? 0);
  const failures24h = data?.failuresLast24h ?? 0;
  const successRate = data?.recentSuccessRate;
  const snapshotAge = data?.lastSnapshotAt
    ? formatDistanceToNow(new Date(data.lastSnapshotAt), { addSuffix: true, locale: idLocale })
    : "belum ada cuplikan";

  const health: { label: string; tone: "ok" | "warn" | "error" } =
    failures24h > 3
      ? { label: "Menurun", tone: "error" }
      : failures24h > 0 || queuedRunning > 20
        ? { label: "Perlu dipantau", tone: "warn" }
        : { label: "Sehat", tone: "ok" };

  const stats: { icon: typeof Activity; label: string; value: string; hint?: string }[] = [
    {
      icon: Activity,
      label: "Alur data",
      value: health.label,
      hint: `${queuedRunning} tugas sedang berjalan`,
    },
    {
      icon: Database,
      label: "Cuplikan KPI terakhir",
      value: snapshotAge,
      hint: data?.lastSnapshotAt
        ? fmtZoned(new Date(data.lastSnapshotAt), { dateStyle: "medium", timeStyle: "short" })
        : undefined,
    },
    {
      icon: CheckCircle2,
      label: "Tingkat keberhasilan terbaru",
      value: successRate == null ? "—" : `${successRate}%`,
      hint: `dari ${data?.recentRunCount ?? 0} eksekusi terakhir`,
    },
    {
      icon: Clock,
      label: "Jadwal jatuh tempo",
      value: String(data?.dueSchedules ?? 0),
      hint: "laporan menunggu jadwal berikutnya",
    },
    {
      icon: AlertTriangle,
      label: "Kegagalan (24 jam)",
      value: String(failures24h),
      hint: failures24h > 0 ? "periksa pusat unduhan" : "tidak ada masalah",
    },
  ];

  return (
    <div
      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
      role="region"
      aria-label="Kesehatan alur data Intelijen Bisnis"
      aria-live="polite"
    >
      {stats.map((s, i) => (
        <Card key={s.label} className={cn("border-border/60", i === 0 && toneRing(health.tone))}>
          <CardContent className="flex items-start gap-3 p-4">
            <div className={cn("rounded-control p-2", toneBg(i === 0 ? health.tone : "muted"))}>
              <s.icon
                className={cn("h-4 w-4", toneText(i === 0 ? health.tone : "muted"))}
                aria-hidden="true"
              />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] uppercase text-muted-foreground">{s.label}</p>
              <p className="mt-0.5 truncate text-sm font-semibold">{s.value}</p>
              {s.hint && <p className="mt-0.5 truncate text-sm text-muted-foreground">{s.hint}</p>}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function toneRing(t: "ok" | "warn" | "error") {
  return t === "ok"
    ? "ring-1 ring-emerald-500/20"
    : t === "warn"
      ? "ring-1 ring-amber-500/30"
      : "ring-1 ring-destructive/30";
}
function toneBg(t: "ok" | "warn" | "error" | "muted") {
  return t === "ok"
    ? "bg-emerald-500/10"
    : t === "warn"
      ? "bg-amber-500/10"
      : t === "error"
        ? "bg-destructive/10"
        : "bg-muted";
}
function toneText(t: "ok" | "warn" | "error" | "muted") {
  return t === "ok"
    ? "text-emerald-600 dark:text-emerald-400"
    : t === "warn"
      ? "text-amber-600 dark:text-amber-400"
      : t === "error"
        ? "text-destructive"
        : "text-muted-foreground";
}
