import { useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  Webhook,
  Gauge,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Zap,
  Server,
  Radio,
  ShieldAlert,
  FileText,
  KeyRound,
  Loader2,
  ArrowUpRight,
  ArrowDownRight,
  Signal,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  Legend,
} from "recharts";
import { formatDistanceToNow } from "date-fns";
import { id } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useCurrentWorkspace } from "@/hooks/use-workspace";
import {
  useMonitoringOverview,
  useOutboxJobs,
  useWebhookEvents,
  useProviderLogs,
  useApiKeyUsage,
  useRetryOutbox,
  useRetryWebhook,
} from "@/hooks/use-monitoring";

export type TabId = "overview" | "api" | "webhooks" | "queues" | "logs" | "health" | "alerts";

const TABS: { id: TabId; label: string; icon: typeof Activity }[] = [
  { id: "overview", label: "Ringkasan", icon: Activity },
  { id: "api", label: "API", icon: KeyRound },
  { id: "webhooks", label: "Webhook", icon: Webhook },
  { id: "queues", label: "Antrean & Percobaan Ulang", icon: RefreshCw },
  { id: "logs", label: "Log Kesalahan", icon: FileText },
  { id: "health", label: "Pemeriksaan Kesehatan", icon: Server },
  { id: "alerts", label: "Peringatan", icon: AlertTriangle },
];

const OUTBOX_STATUS_LABELS: Record<string, string> = {
  pending: "Menunggu",
  queued: "Dalam antrean",
  sending: "Mengirim",
  sent: "Terkirim",
  failed: "Gagal",
  canceled: "Dibatalkan",
};

const LOG_LEVEL_LABELS: Record<string, string> = {
  error: "Kesalahan",
  warn: "Peringatan",
  warning: "Peringatan",
  info: "Informasi",
  debug: "Debug",
  fatal: "Fatal",
  critical: "Kritis",
};

const ACCOUNT_STATUS_LABELS: Record<string, string> = {
  active: "Aktif",
  connected: "Terhubung",
  disconnected: "Terputus",
  error: "Kesalahan",
  expired: "Kedaluwarsa",
  failed: "Gagal",
  healthy: "Sehat",
  inactive: "Tidak aktif",
  pending: "Menunggu",
  revoked: "Dicabut",
  unhealthy: "Bermasalah",
  unverified: "Belum diverifikasi",
};

function localizedStatus(status: string, labels: Record<string, string>) {
  return labels[status.toLowerCase()] ?? status;
}

export function MonitoringTabs({ tab, onChange }: { tab: TabId; onChange: (tab: TabId) => void }) {
  return (
    <div className="border-b border-border">
      <ScrollArea orientation="horizontal" type="hover" className="w-full">
        <div className="flex w-max items-center gap-1 px-6">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => onChange(t.id)}
                className={cn(
                  "flex items-center gap-2 px-3 py-2 text-sm font-medium border-b-2 -mb-px transition-colors rounded-none",
                  active
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="w-4 h-4" /> {t.label}
              </button>
            );
          })}
        </div>
      </ScrollArea>
    </div>
  );
}

export function MonitoringDashboard({ tab }: { tab: TabId }) {
  const { data: ws } = useCurrentWorkspace();
  const workspaceId = ws?.id;
  const overview = useMonitoringOverview(workspaceId);

  return (
    <div className="flex flex-col gap-6">
      {tab === "overview" && <OverviewTab data={overview.data} loading={overview.isLoading} />}
      {tab === "api" && <ApiTab workspaceId={workspaceId} />}
      {tab === "webhooks" && <WebhooksTab workspaceId={workspaceId} />}
      {tab === "queues" && <QueuesTab workspaceId={workspaceId} />}
      {tab === "logs" && <LogsTab workspaceId={workspaceId} />}
      {tab === "health" && <HealthTab data={overview.data} loading={overview.isLoading} />}
      {tab === "alerts" && <AlertsTab data={overview.data} loading={overview.isLoading} />}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------

function OverviewTab({ data, loading }: { data: any; loading: boolean }) {
  if (loading || !data) return <SkeletonGrid />;
  const o = data.outbox;
  const w = data.webhooks;
  const series = (data.timeSeries ?? []).map((b: any) => ({
    hour: new Date(b.hour).toLocaleTimeString("id-ID", { hour: "2-digit", hour12: false }),
    sent: b.sent,
    failed: b.failed,
    wh: b.wh,
    whFail: b.whFail,
  }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi
          icon={Zap}
          label="Tingkat keberhasilan"
          value={`${o.successRate}%`}
          trend={o.successRate >= 95 ? "up" : "down"}
          tone={o.successRate >= 95 ? "success" : "warning"}
        />
        <Kpi
          icon={XCircle}
          label="Tingkat kegagalan"
          value={`${o.failureRate}%`}
          trend={o.failureRate < 5 ? "up" : "down"}
          tone={o.failureRate < 5 ? "success" : "danger"}
        />
        <Kpi
          icon={Clock}
          label="Rata-rata latensi"
          value={`${o.avgLatencyMs} ms`}
          sub={`p95 ${o.p95} ms`}
        />
        <Kpi
          icon={Radio}
          label="Pesan (24 jam)"
          value={data.messages.total.toLocaleString()}
          sub={`${data.messages.inbound} masuk · ${data.messages.outbound} keluar`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <ChartCard
          title="Volume pesan"
          subtitle="Terkirim vs gagal · 24 jam terakhir"
          className="lg:col-span-2"
        >
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={series}>
              <defs>
                <linearGradient id="grad-sent" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.6} />
                  <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="grad-fail" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(var(--destructive))" stopOpacity={0.6} />
                  <stop offset="100%" stopColor="hsl(var(--destructive))" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.4} />
              <XAxis dataKey="hour" stroke="hsl(var(--muted-foreground))" fontSize={11} />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
              <Tooltip
                contentStyle={{
                  background: "hsl(var(--popover))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: 8,
                  fontSize: 12,
                }}
              />
              <Area
                type="monotone"
                dataKey="sent"
                name="Terkirim"
                stroke="hsl(var(--primary))"
                fill="url(#grad-sent)"
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="failed"
                name="Gagal"
                stroke="hsl(var(--destructive))"
                fill="url(#grad-fail)"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Kesehatan webhook" subtitle="Diterima vs gagal">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={series}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.4} />
              <XAxis dataKey="hour" stroke="hsl(var(--muted-foreground))" fontSize={11} />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
              <Tooltip
                contentStyle={{
                  background: "hsl(var(--popover))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: 8,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="wh" name="Diterima" fill="hsl(var(--accent))" radius={[4, 4, 0, 0]} />
              <Bar
                dataKey="whFail"
                name="Gagal"
                fill="hsl(var(--destructive))"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        <MiniStat
          icon={Server}
          label="Panjang antrean"
          value={o.pending + o.retrying}
          accent="warning"
        />
        <MiniStat
          icon={RefreshCw}
          label="Antrean percobaan ulang"
          value={o.retrying}
          accent="primary"
        />
        <MiniStat
          icon={ShieldAlert}
          label="Pesan gagal permanen"
          value={w.deadLetter}
          accent="danger"
        />
        <MiniStat
          icon={Signal}
          label="Akun terhubung"
          value={`${(data.accounts ?? []).filter((a: any) => a.healthy).length}/${(data.accounts ?? []).length}`}
          accent="success"
        />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

function ApiTab({ workspaceId }: { workspaceId: string | undefined }) {
  const keys = useApiKeyUsage(workspaceId);
  const overview = useMonitoringOverview(workspaceId);
  const o = overview.data?.outbox;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Kpi icon={Zap} label="Panggilan API (24 jam)" value={String(o?.total ?? 0)} />
        <Kpi
          icon={CheckCircle2}
          label="Tingkat keberhasilan"
          value={`${o?.successRate ?? 100}%`}
          tone="success"
        />
        <Kpi
          icon={Gauge}
          label="Batas permintaan"
          value="—"
          sub="Diterapkan Meta untuk tiap nomor"
        />
        <Kpi icon={Clock} label="Latensi p95" value={`${o?.p95 ?? 0} ms`} />
      </div>

      <Panel title="Kunci API" subtitle="Token akses pribadi untuk organisasi ruang kerja">
        {keys.isLoading ? (
          <RowSkeleton />
        ) : (
          <div className="divide-y divide-border">
            {(keys.data?.rows ?? []).length === 0 && (
              <EmptyState icon={KeyRound} label="Belum ada kunci API" />
            )}
            {(keys.data?.rows ?? []).map((k: any) => {
              const revoked = !!k.revoked_at;
              const expired = k.expires_at && new Date(k.expires_at) < new Date();
              return (
                <div key={k.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <div className="font-medium">{k.name}</div>
                    <div className="text-xs text-muted-foreground font-mono">{k.prefix}••••</div>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span>
                      Terakhir digunakan{" "}
                      {k.last_used_at
                        ? formatDistanceToNow(new Date(k.last_used_at), {
                            addSuffix: true,
                            locale: id,
                          })
                        : "belum pernah"}
                    </span>
                    <Badge tone={revoked ? "danger" : expired ? "warning" : "success"}>
                      {localizedStatus(
                        revoked ? "revoked" : expired ? "expired" : "active",
                        ACCOUNT_STATUS_LABELS,
                      )}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Webhooks
// ---------------------------------------------------------------------------

function WebhooksTab({ workspaceId }: { workspaceId: string | undefined }) {
  const [onlyFailures, setOnlyFailures] = useState(false);
  const events = useWebhookEvents(workspaceId, onlyFailures);
  const retry = useRetryWebhook(workspaceId);
  const overview = useMonitoringOverview(workspaceId);
  const w = overview.data?.webhooks;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Kpi icon={Webhook} label="Diterima (24 jam)" value={String(w?.total ?? 0)} />
        <Kpi
          icon={CheckCircle2}
          label="Diproses"
          value={String(w?.processed ?? 0)}
          tone="success"
        />
        <Kpi
          icon={ShieldAlert}
          label="Tanda tangan tidak valid"
          value={String(w?.invalidSignature ?? 0)}
          tone={w?.invalidSignature ? "danger" : undefined}
        />
        <Kpi
          icon={XCircle}
          label="Pesan gagal permanen"
          value={String(w?.deadLetter ?? 0)}
          tone={w?.deadLetter ? "danger" : undefined}
        />
      </div>

      <Panel
        title="Peristiwa webhook"
        subtitle="Aliran langsung notifikasi dari penyedia"
        action={
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Checkbox
              id="only-failures"
              checked={onlyFailures}
              onCheckedChange={(v) => setOnlyFailures(v === true)}
            />
            <Label htmlFor="only-failures" className="font-normal text-xs text-muted-foreground">
              Hanya yang gagal
            </Label>
          </div>
        }
      >
        {events.isLoading ? (
          <RowSkeleton />
        ) : (
          <div className="divide-y divide-border max-h-[520px] overflow-auto">
            {(events.data?.rows ?? []).length === 0 && (
              <EmptyState icon={Webhook} label="Belum ada peristiwa webhook" />
            )}
            {(events.data?.rows ?? []).map((e: any) => {
              const ok = e.processed && e.signature_valid && !e.dead_letter_at;
              const tone = e.dead_letter_at
                ? "danger"
                : !e.signature_valid
                  ? "warning"
                  : ok
                    ? "success"
                    : "muted";
              return (
                <div key={e.id} className="flex items-start justify-between py-3 gap-4 text-sm">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge tone={tone as any}>{e.event_type ?? "Peristiwa"}</Badge>
                      <span className="text-xs text-muted-foreground">{e.provider}</span>
                      {e.attempts > 1 && (
                        <span className="text-[11px] text-muted-foreground">× {e.attempts}</span>
                      )}
                    </div>
                    {e.last_error && (
                      <div className="text-xs text-destructive/80 mt-1 truncate">
                        {e.last_error_kind}: {e.last_error}
                      </div>
                    )}
                    <div className="text-[11px] text-muted-foreground mt-1">
                      {formatDistanceToNow(new Date(e.received_at), {
                        addSuffix: true,
                        locale: id,
                      })}
                      {e.external_event_id && (
                        <span className="ml-2 font-mono">
                          id: {String(e.external_event_id).slice(0, 12)}
                        </span>
                      )}
                    </div>
                  </div>
                  {(e.dead_letter_at || !e.processed) && (
                    <button
                      onClick={() => retry.mutate(e.id)}
                      disabled={retry.isPending}
                      className="text-xs px-2 py-1 rounded-control border border-border hover:bg-muted transition-colors flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" /> Coba lagi
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Queues / Retry
// ---------------------------------------------------------------------------

function QueuesTab({ workspaceId }: { workspaceId: string | undefined }) {
  const [status, setStatus] = useState<string | undefined>(undefined);
  const jobs = useOutboxJobs(workspaceId, status);
  const retry = useRetryOutbox(workspaceId);
  const statuses = [
    { value: "all", label: "Semua" },
    { value: "pending", label: "Menunggu" },
    { value: "sending", label: "Mengirim" },
    { value: "sent", label: "Terkirim" },
    { value: "failed", label: "Gagal" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {statuses.map(({ value, label }) => (
          <button
            key={value}
            onClick={() => setStatus(value === "all" ? undefined : value)}
            className={cn(
              "text-xs px-3 py-1.5 rounded-control border transition-colors",
              (status ?? "all") === value
                ? "bg-primary text-primary-foreground border-primary"
                : "border-border text-muted-foreground hover:bg-muted",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <Panel title="Antrean pesan keluar" subtitle="Alur pesan keluar">
        {jobs.isLoading ? (
          <RowSkeleton />
        ) : (
          <div className="divide-y divide-border max-h-[520px] overflow-auto">
            {(jobs.data?.rows ?? []).length === 0 && (
              <EmptyState icon={Server} label="Tidak ada pesan dalam antrean" />
            )}
            {(jobs.data?.rows ?? []).map((j: any) => {
              const tone =
                j.status === "failed"
                  ? "danger"
                  : j.status === "sent"
                    ? "success"
                    : j.status === "pending"
                      ? "warning"
                      : "muted";
              return (
                <div key={j.id} className="flex items-start justify-between py-3 gap-4 text-sm">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge tone={tone as any}>
                        {localizedStatus(j.status, OUTBOX_STATUS_LABELS)}
                      </Badge>
                      <span className="font-mono text-xs">{j.to_address}</span>
                      <span className="text-[11px] text-muted-foreground">
                        percobaan {j.attempts} dari {j.max_attempts}
                      </span>
                    </div>
                    {j.last_error && (
                      <div className="text-xs text-destructive/80 mt-1 truncate">
                        {j.last_error_code}: {j.last_error}
                      </div>
                    )}
                    <div className="text-[11px] text-muted-foreground mt-1">
                      dibuat{" "}
                      {formatDistanceToNow(new Date(j.created_at), {
                        addSuffix: true,
                        locale: id,
                      })}
                      {j.next_attempt_at && j.status !== "sent" && (
                        <span className="ml-2">
                          · berikutnya{" "}
                          {formatDistanceToNow(new Date(j.next_attempt_at), {
                            addSuffix: true,
                            locale: id,
                          })}
                        </span>
                      )}
                    </div>
                  </div>
                  {(j.status === "failed" || j.status === "pending") && (
                    <button
                      onClick={() => retry.mutate(j.id)}
                      disabled={retry.isPending}
                      className="text-xs px-2 py-1 rounded-control border border-border hover:bg-muted transition-colors flex items-center gap-1"
                    >
                      {retry.isPending ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <RefreshCw className="w-3 h-3" />
                      )}
                      Coba ulang sekarang
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Logs
// ---------------------------------------------------------------------------

function LogsTab({ workspaceId }: { workspaceId: string | undefined }) {
  const [level, setLevel] = useState<string | undefined>("error");
  const logs = useProviderLogs(workspaceId, level);
  const levels = [
    { value: "all", label: "Semua" },
    { value: "error", label: "Kesalahan" },
    { value: "warn", label: "Peringatan" },
    { value: "info", label: "Informasi" },
    { value: "debug", label: "Debug" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {levels.map(({ value, label }) => (
          <button
            key={value}
            onClick={() => setLevel(value === "all" ? undefined : value)}
            className={cn(
              "text-xs px-3 py-1.5 rounded-control border transition-colors",
              (level ?? "all") === value
                ? "bg-primary text-primary-foreground border-primary"
                : "border-border text-muted-foreground hover:bg-muted",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <Panel title="Log penyedia" subtitle="Aliran peristiwa terstruktur dari penyedia">
        {logs.isLoading ? (
          <RowSkeleton />
        ) : (
          <div className="max-h-[540px] overflow-auto font-mono text-xs">
            {(logs.data?.rows ?? []).length === 0 && (
              <EmptyState icon={FileText} label="Belum ada entri log" />
            )}
            {(logs.data?.rows ?? []).map((l: any) => {
              const tone =
                l.level === "error"
                  ? "text-destructive"
                  : l.level === "warn" || l.level === "warning"
                    ? "text-amber-500"
                    : l.level === "info"
                      ? "text-primary"
                      : "text-muted-foreground";
              return (
                <div
                  key={l.id}
                  className="grid grid-cols-[auto_auto_1fr] gap-3 py-1.5 border-b border-border/50"
                >
                  <span className="text-muted-foreground shrink-0">
                    {new Date(l.created_at).toLocaleTimeString("id-ID")}
                  </span>
                  <span className={cn("uppercase font-semibold shrink-0 w-24", tone)}>
                    {localizedStatus(l.level, LOG_LEVEL_LABELS)}
                  </span>
                  <div className="min-w-0">
                    <span className="text-muted-foreground">
                      [{l.provider}/{l.scope}]
                    </span>{" "}
                    <span className="text-foreground">{l.message}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Health
// ---------------------------------------------------------------------------

function HealthTab({ data, loading }: { data: any; loading: boolean }) {
  if (loading || !data) return <SkeletonGrid />;
  const accounts = data.accounts ?? [];
  const checks = [
    {
      name: "Antrean pesan keluar",
      status: data.outbox.failureRate < 5 ? "healthy" : "degraded",
      detail: `Tingkat kegagalan ${data.outbox.failureRate}%`,
    },
    {
      name: "Penerima webhook",
      status: data.webhooks.deadLetter === 0 ? "healthy" : "degraded",
      detail: `${data.webhooks.deadLetter} pesan gagal permanen`,
    },
    {
      name: "Layanan sinkronisasi",
      status: data.syncs.failed === 0 ? "healthy" : "degraded",
      detail: `${data.syncs.failed} tugas gagal`,
    },
    {
      name: "Validasi tanda tangan",
      status: data.webhooks.invalidSignature === 0 ? "healthy" : "critical",
      detail: `${data.webhooks.invalidSignature} tanda tangan tidak valid`,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        {checks.map((c) => (
          <div key={c.name} className="rounded-control border border-border bg-surface p-4">
            <div className="flex items-center justify-between">
              <div className="text-sm font-medium">{c.name}</div>
              <StatusPill status={c.status as any} />
            </div>
            <div className="text-xs text-muted-foreground mt-2">{c.detail}</div>
          </div>
        ))}
      </div>

      <Panel title="Status koneksi" subtitle="Akun WhatsApp Business">
        <div className="divide-y divide-border">
          {accounts.length === 0 && <EmptyState icon={Server} label="Belum ada akun saluran" />}
          {accounts.map((a: any) => (
            <div key={a.id} className="flex items-center justify-between py-3 text-sm">
              <div className="flex items-center gap-3">
                <span
                  className={cn(
                    "w-2 h-2 rounded-full",
                    a.healthy ? "bg-success" : "bg-destructive",
                  )}
                />
                <div>
                  <div className="font-medium">{a.display_name || a.phone_number}</div>
                  <div className="text-xs text-muted-foreground">
                    {a.provider} · {a.phone_number}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Badge tone={a.healthy ? "success" : "danger"}>
                  {localizedStatus(a.status, ACCOUNT_STATUS_LABELS)}
                </Badge>
                <span className="text-[11px] text-muted-foreground">
                  {a.last_verified_at
                    ? `diverifikasi ${formatDistanceToNow(new Date(a.last_verified_at), {
                        addSuffix: true,
                        locale: id,
                      })}`
                    : "belum diverifikasi"}
                </span>
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Alerts
// ---------------------------------------------------------------------------

function AlertsTab({ data, loading }: { data: any; loading: boolean }) {
  if (loading || !data) return <SkeletonGrid />;
  const alerts: { severity: "critical" | "warning" | "info"; title: string; detail: string }[] = [];
  if (data.outbox.failureRate >= 10)
    alerts.push({
      severity: "critical",
      title: "Tingkat kegagalan tinggi",
      detail: `${data.outbox.failureRate}% pesan keluar gagal dalam 24 jam terakhir`,
    });
  else if (data.outbox.failureRate >= 5)
    alerts.push({
      severity: "warning",
      title: "Jumlah kegagalan meningkat",
      detail: `${data.outbox.failureRate}% pesan keluar gagal dalam 24 jam terakhir`,
    });
  if (data.webhooks.deadLetter > 0)
    alerts.push({
      severity: "critical",
      title: "Webhook gagal permanen",
      detail: `${data.webhooks.deadLetter} peristiwa telah menghabiskan seluruh percobaan ulang`,
    });
  if (data.webhooks.invalidSignature > 0)
    alerts.push({
      severity: "critical",
      title: "Tanda tangan webhook tidak valid",
      detail: `${data.webhooks.invalidSignature} peristiwa ditolak — periksa rahasia aplikasi`,
    });
  if (data.outbox.p95 > 5000)
    alerts.push({
      severity: "warning",
      title: "Latensi p95 tinggi",
      detail: `Latensi pengiriman p95 ${data.outbox.p95} ms`,
    });
  const unhealthyAccounts = (data.accounts ?? []).filter((a: any) => !a.healthy);
  if (unhealthyAccounts.length)
    alerts.push({
      severity: "warning",
      title: `${unhealthyAccounts.length} akun bermasalah`,
      detail: unhealthyAccounts.map((a: any) => a.display_name || a.phone_number).join(", "),
    });
  if (data.providerLogs.errors > 20)
    alerts.push({
      severity: "warning",
      title: "Lonjakan kesalahan penyedia",
      detail: `${data.providerLogs.errors} log kesalahan dalam 24 jam terakhir`,
    });

  return (
    <Panel title="Peringatan aktif" subtitle="Dibuat otomatis berdasarkan ambang batas">
      {alerts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 gap-2 text-center">
          <CheckCircle2 className="w-8 h-8 text-success" />
          <div className="font-medium">Semua sistem berjalan normal</div>
          <div className="text-xs text-muted-foreground">
            Tidak ada ambang batas yang terlampaui dalam 24 jam terakhir.
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {alerts.map((a, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
              className={cn(
                "flex items-start gap-3 p-4 rounded-control border",
                a.severity === "critical"
                  ? "border-destructive/40 bg-destructive/5"
                  : a.severity === "warning"
                    ? "border-amber-500/40 bg-amber-500/5"
                    : "border-border bg-surface",
              )}
            >
              <AlertTriangle
                className={cn(
                  "w-4 h-4 mt-0.5 shrink-0",
                  a.severity === "critical"
                    ? "text-destructive"
                    : a.severity === "warning"
                      ? "text-amber-500"
                      : "text-muted-foreground",
                )}
              />
              <div className="min-w-0">
                <div className="text-sm font-medium">{a.title}</div>
                <div className="text-xs text-muted-foreground">{a.detail}</div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

function Kpi({
  icon: Icon,
  label,
  value,
  sub,
  tone,
  trend,
}: {
  icon: typeof Activity;
  label: string;
  value: string;
  sub?: string;
  tone?: "success" | "warning" | "danger";
  trend?: "up" | "down";
}) {
  const toneCls =
    tone === "success"
      ? "text-success"
      : tone === "danger"
        ? "text-destructive"
        : tone === "warning"
          ? "text-amber-500"
          : "text-foreground";
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-control border border-border bg-surface p-4 shadow-sm hover:shadow-md transition-shadow"
    >
      <div className="flex items-center justify-between">
        <div className="text-xs text-muted-foreground ">{label}</div>
        <Icon className="w-4 h-4 text-muted-foreground" />
      </div>
      <div className={cn("mt-2 text-2xl font-display font-semibold", toneCls)}>{value}</div>
      <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground">
        {trend === "up" && <ArrowUpRight className="w-3 h-3 text-success" />}
        {trend === "down" && <ArrowDownRight className="w-3 h-3 text-destructive" />}
        {sub}
      </div>
    </motion.div>
  );
}

function MiniStat({
  icon: Icon,
  label,
  value,
  accent,
}: {
  icon: typeof Activity;
  label: string;
  value: string | number;
  accent: "success" | "warning" | "danger" | "primary";
}) {
  const cls =
    accent === "success"
      ? "bg-success/10 text-success"
      : accent === "danger"
        ? "bg-destructive/10 text-destructive"
        : accent === "warning"
          ? "bg-amber-500/10 text-amber-500"
          : "bg-primary/10 text-primary";
  return (
    <div className="rounded-control border border-border bg-surface p-4 flex items-center gap-3">
      <div className={cn("w-9 h-9 grid place-items-center", cls)}>
        <Icon className="w-4 h-4" />
      </div>
      <div className="min-w-0">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="text-lg font-semibold">{value}</div>
      </div>
    </div>
  );
}

function ChartCard({
  title,
  subtitle,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("rounded-control border border-border bg-surface p-4 shadow-sm", className)}>
      <div className="mb-3">
        <div className="text-sm font-semibold">{title}</div>
        {subtitle && <div className="text-xs text-muted-foreground">{subtitle}</div>}
      </div>
      {children}
    </div>
  );
}

function Panel({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-control border border-border bg-surface shadow-sm">
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <div>
          <div className="text-sm font-semibold">{title}</div>
          {subtitle && <div className="text-xs text-muted-foreground">{subtitle}</div>}
        </div>
        {action}
      </div>
      <div className="px-4">{children}</div>
    </div>
  );
}

function Badge({
  tone,
  children,
}: {
  tone: "success" | "danger" | "warning" | "muted";
  children: React.ReactNode;
}) {
  const cls =
    tone === "success"
      ? "bg-success/10 text-success"
      : tone === "danger"
        ? "bg-destructive/10 text-destructive"
        : tone === "warning"
          ? "bg-amber-500/10 text-amber-500"
          : "bg-muted text-muted-foreground";
  return (
    <span
      className={cn(
        "text-[11px] px-2 py-0.5 rounded-control font-medium uppercase tracking-wide",
        cls,
      )}
    >
      {children}
    </span>
  );
}

function StatusPill({ status }: { status: "healthy" | "degraded" | "critical" }) {
  const map = {
    healthy: { cls: "bg-success/10 text-success", label: "Sehat" },
    degraded: { cls: "bg-amber-500/10 text-amber-500", label: "Menurun" },
    critical: { cls: "bg-destructive/10 text-destructive", label: "Kritis" },
  } as const;
  const v = map[status];
  return (
    <span className={cn("text-[11px] px-2 py-0.5 rounded-control font-medium uppercase", v.cls)}>
      {v.label}
    </span>
  );
}

function SkeletonGrid() {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {Array.from({ length: 8 }).map((_, i) => (
        <div
          key={i}
          className="rounded-control border border-border bg-surface p-4 h-24 animate-pulse"
        />
      ))}
    </div>
  );
}

function RowSkeleton() {
  return (
    <div className="py-4 space-y-2">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="h-10 rounded-control bg-muted/50 animate-pulse" />
      ))}
    </div>
  );
}

function EmptyState({ icon: Icon, label }: { icon: typeof Activity; label: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-10 gap-2 text-muted-foreground">
      <Icon className="w-6 h-6" />
      <div className="text-sm">{label}</div>
    </div>
  );
}
