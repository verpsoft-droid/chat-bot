import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AppTopbar } from "@/components/app/app-topbar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Users,
  Target,
  Building2,
  Heart,
  DollarSign,
  Activity,
  Clock,
  Handshake,
  MessagesSquare,
  Sparkles,
  Plus,
  ArrowRight,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Zap,
  Flame,
} from "lucide-react";
import { useDashboardData } from "@/hooks/use-dashboard";
import { useDashboardTasks } from "@/hooks/use-dashboard-tasks";
import { useDashboardPipeline, type DashboardPipelineData } from "@/hooks/use-dashboard-pipeline";
import { useCurrentWorkspace } from "@/hooks/use-workspace";
import { useZonedDateFormatter } from "@/hooks/use-timezone";
import { useTenantCurrency } from "@/hooks/use-currency";
import { formatMoney } from "@/lib/currency/format";
const leadDisplayName = (l: {
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  company_name: string | null;
}) =>
  [l.first_name, l.last_name].filter(Boolean).join(" ").trim() ||
  l.email ||
  l.company_name ||
  "Prospek tanpa nama";
import { contactDisplayName, contactInitials } from "@/hooks/use-contacts";
import { companyInitials } from "@/hooks/use-companies";
import { customerInitials } from "@/hooks/use-customers";
import { leadSourceLabel } from "@/hooks/use-leads";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dasbor CRM — Ringkasan Langsung" },
      {
        name: "description",
        content:
          "Ringkasan waktu nyata untuk prospek, pelanggan, transaksi, tugas, dan percakapan.",
      },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const nav = useNavigate();
  const { active } = useCurrentWorkspace();
  const d = useDashboardData();
  const tasks = useDashboardTasks();
  const pipeline = useDashboardPipeline(active?.id);
  const fmtZoned = useZonedDateFormatter("id-ID");

  const newLeadsCount = d.newLeadsCount.data ?? 0;
  const cust = d.activeCustomers.data;
  const upcoming = tasks.data?.items ?? [];
  const overdue = tasks.data?.overdueCount ?? 0;
  const taskCardTo =
    tasks.data?.crmUpcomingCount && !tasks.data.projectUpcomingCount
      ? "/tasks"
      : tasks.data?.projectUpcomingCount && !tasks.data.crmUpcomingCount
        ? "/projects/tasks"
        : undefined;
  const tenantCurrency = useTenantCurrency();
  const pipelineTotals = pipeline.data?.totals ?? [];
  const pipelineMoney = (value: number, currency: string) =>
    formatMoney(Math.round(value), currency, { maximumFractionDigits: 0 });
  const pipelineValue = pipelineTotals.length
    ? pipelineTotals.map((total) => pipelineMoney(total.amount, total.currency)).join(" · ")
    : pipelineMoney(0, tenantCurrency);
  const weighted = pipelineTotals
    .map((total) => pipelineMoney(total.weighted, total.currency))
    .join(" · ");

  return (
    <>
      <AppTopbar title="Dasbor" subtitle="Ringkasan CRM Anda — langsung" />
      <main
        className="dashboard-page p-6 space-y-6 max-w-7xl w-full mx-auto"
        style={{ backgroundColor: "var(--dashboard-background, transparent)" }}
      >
        {/* Quick Actions */}
        <div className="flex flex-wrap gap-2">
          <QuickAction icon={Target} label="Prospek Baru" onClick={() => nav({ to: "/leads" })} />
          <QuickAction icon={Users} label="Kontak Baru" onClick={() => nav({ to: "/contacts" })} />
          <QuickAction
            icon={Building2}
            label="Perusahaan Baru"
            onClick={() => nav({ to: "/companies" })}
          />
          <QuickAction
            icon={Handshake}
            label="Transaksi Baru"
            onClick={() => nav({ to: "/deals" })}
          />
          <QuickAction
            icon={Calendar}
            label="Tugas Baru"
            onClick={() => nav({ to: "/tasks", search: { taskId: undefined } })}
          />
          <QuickAction
            icon={MessagesSquare}
            label="Buka Kotak Masuk"
            onClick={() => nav({ to: "/inbox" })}
          />
          <QuickAction
            icon={Sparkles}
            label="Studio AI"
            onClick={() => nav({ to: "/ai-studio" })}
          />
        </div>

        {/* Top stat row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            icon={Target}
            tone="accent"
            label="Prospek Baru · 7 hari"
            value={String(newLeadsCount)}
            hint={
              d.assignedLeadsCount.isError
                ? "Prospek yang ditugaskan tidak tersedia"
                : `${d.assignedLeadsCount.data ?? 0} ditugaskan kepada Anda`
            }
            loading={d.newLeadsCount.isPending}
            error={d.newLeadsCount.isError}
            to="/leads"
            hash="new-7d"
          />
          <StatCard
            icon={Heart}
            tone="rose"
            label="Pelanggan Aktif"
            value={String(cust?.active ?? 0)}
            hint={`${cust?.total ?? 0} total · ${cust?.atRisk ?? 0} berisiko`}
            loading={d.activeCustomers.isPending}
            error={d.activeCustomers.isError}
            to="/customers"
            hash="active"
          />
          <StatCard
            icon={DollarSign}
            tone="green"
            label="Pipeline Terbuka"
            value={
              pipeline.data?.state === "no_pipeline" || pipeline.data?.state === "no_stages"
                ? "—"
                : pipelineValue
            }
            hint={
              pipeline.data?.state === "no_pipeline"
                ? "Pipeline belum dikonfigurasi"
                : pipeline.data?.state === "no_stages"
                  ? "Tahapan belum dikonfigurasi"
                  : pipeline.data?.state === "no_open_deals"
                    ? "Tidak ada transaksi terbuka"
                    : weighted
                      ? `Tertimbang ${weighted}`
                      : undefined
            }
            loading={pipeline.isPending}
            error={pipeline.isError}
            compact={pipelineTotals.length > 1}
            onClick={() =>
              document
                .getElementById("dashboard-pipeline-summary")
                ?.scrollIntoView({ behavior: "smooth", block: "start" })
            }
          />
          <StatCard
            icon={Calendar}
            tone="amber"
            label="Tugas Mendatang"
            value={String(tasks.data?.upcomingCount ?? 0)}
            hint={
              tasks.data
                ? `CRM ${tasks.data.crmUpcomingCount} · Proyek ${tasks.data.projectUpcomingCount}${overdue ? ` · ${overdue} terlambat` : ""}`
                : undefined
            }
            loading={tasks.isPending}
            error={tasks.isError}
            to={taskCardTo}
            onClick={
              tasks.data?.crmUpcomingCount && tasks.data.projectUpcomingCount
                ? () =>
                    document
                      .getElementById("dashboard-upcoming-tasks")
                      ?.scrollIntoView({ behavior: "smooth", block: "start" })
                : undefined
            }
          />
        </div>

        {/* Row: pipeline + AI insights */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div id="dashboard-pipeline-summary" className="lg:col-span-2">
            <PipelineSummary
              data={pipeline.data}
              loading={pipeline.isPending}
              error={pipeline.isError}
              onRetry={() => void pipeline.refetch()}
              tenantCurrency={tenantCurrency}
            />
          </div>
          <AIInsights
            newLeads={newLeadsCount}
            atRisk={cust?.atRisk ?? 0}
            overdue={overdue}
            pipelineTotals={pipelineTotals}
            loading={
              d.newLeadsCount.isPending ||
              d.activeCustomers.isPending ||
              tasks.isPending ||
              pipeline.isPending
            }
            error={
              d.newLeadsCount.isError ||
              d.activeCustomers.isError ||
              tasks.isError ||
              pipeline.isError
            }
            onRetry={() => {
              void d.newLeadsCount.refetch();
              void d.activeCustomers.refetch();
              void tasks.refetch();
              void pipeline.refetch();
            }}
          />
        </div>

        {/* Row: New Leads + Assigned Leads */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Widget
            title="Prospek Baru"
            subtitle="Diperoleh dalam 7 hari terakhir"
            icon={Target}
            to="/leads"
            hash="new-7d"
          >
            {d.newLeads.isPending ? (
              <Loading />
            ) : d.newLeads.isError ? (
              <LoadError onRetry={() => void d.newLeads.refetch()} />
            ) : d.newLeads.data?.length ? (
              <ul className="divide-y divide-border/60">
                {d.newLeads.data.slice(0, 6).map((l) => (
                  <li key={l.id}>
                    <Link
                      to="/leads/$leadId"
                      params={{ leadId: l.id }}
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/40 transition"
                    >
                      <div className="w-9 h-9 rounded-full bg-accent/10 grid place-items-center text-xs font-semibold text-accent shrink-0">
                        {(leadDisplayName(l).match(/\b\w/g) || [])
                          .slice(0, 2)
                          .join("")
                          .toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">{leadDisplayName(l)}</div>
                        <div className="text-xs text-muted-foreground truncate">
                          {l.company_name || l.email || "—"}
                          {l.source ? ` · ${leadSourceLabel(l.source)}` : ""}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {l.rating === "hot" && <Flame className="w-3.5 h-3.5 text-orange-500" />}
                        {typeof l.score === "number" && (
                          <Badge variant="outline" className="text-[11px]">
                            {l.score}
                          </Badge>
                        )}
                        <LeadStatusBadge status={l.status} />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty text="Tidak ada prospek baru minggu ini." />
            )}
          </Widget>

          <Widget
            title="Ditugaskan kepada saya"
            subtitle="Prospek terbuka Anda"
            icon={Zap}
            to="/leads"
          >
            {d.assignedLeads.isPending ? (
              <Loading />
            ) : d.assignedLeads.isError ? (
              <LoadError onRetry={() => void d.assignedLeads.refetch()} />
            ) : d.assignedLeads.data?.length ? (
              <ul className="divide-y divide-border/60">
                {d.assignedLeads.data.slice(0, 6).map((l) => (
                  <li key={l.id}>
                    <Link
                      to="/leads/$leadId"
                      params={{ leadId: l.id }}
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/40 transition"
                    >
                      <div className="w-9 h-9 rounded-full bg-primary/10 grid place-items-center text-xs font-semibold text-primary shrink-0">
                        {(leadDisplayName(l).match(/\b\w/g) || [])
                          .slice(0, 2)
                          .join("")
                          .toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">{leadDisplayName(l)}</div>
                        <div className="text-xs text-muted-foreground truncate">
                          {l.company_name || l.email || "—"}
                        </div>
                      </div>
                      <LeadStatusBadge status={l.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty text="Tidak ada yang ditugaskan kepada Anda." />
            )}
          </Widget>
        </div>

        {/* Row: Recent Contacts + Recent Companies */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Widget
            title="Kontak Baru Ditambahkan"
            subtitle="Kontak terbaru di CRM Anda"
            icon={Users}
            to="/contacts"
          >
            {d.recentContacts.isPending ? (
              <Loading />
            ) : d.recentContacts.isError ? (
              <LoadError onRetry={() => void d.recentContacts.refetch()} />
            ) : d.recentContacts.data?.length ? (
              <ul className="divide-y divide-border/60">
                {d.recentContacts.data.slice(0, 6).map((c) => (
                  <li key={c.id}>
                    <Link
                      to="/contacts/$contactId"
                      params={{ contactId: c.id }}
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/40 transition"
                    >
                      <Avatar className="w-9 h-9 shrink-0">
                        {c.avatar_url ? <AvatarImage src={c.avatar_url} /> : null}
                        <AvatarFallback className="text-xs bg-accent/10 text-accent">
                          {contactInitials(c)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">{contactDisplayName(c)}</div>
                        <div className="text-xs text-muted-foreground truncate">
                          {c.job_title || c.email || "—"}
                        </div>
                      </div>
                      <span className="text-[11px] text-muted-foreground shrink-0">
                        {timeAgo(c.created_at)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty text="Belum ada kontak terbaru." />
            )}
          </Widget>

          <Widget
            title="Perusahaan Terbaru"
            subtitle="Akun terbaru"
            icon={Building2}
            to="/companies"
          >
            {d.recentCompanies.isPending ? (
              <Loading />
            ) : d.recentCompanies.isError ? (
              <LoadError onRetry={() => void d.recentCompanies.refetch()} />
            ) : d.recentCompanies.data?.length ? (
              <ul className="divide-y divide-border/60">
                {d.recentCompanies.data.slice(0, 6).map((c) => (
                  <li key={c.id}>
                    <Link
                      to="/companies/$companyId"
                      params={{ companyId: c.id }}
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/40 transition"
                    >
                      <div className="w-9 h-9 bg-muted grid place-items-center overflow-hidden shrink-0">
                        {c.logo_url ? (
                          <img src={c.logo_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-xs font-semibold">{companyInitials(c)}</span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">{c.name}</div>
                        <div className="text-xs text-muted-foreground truncate">
                          {c.industry || "—"}
                        </div>
                      </div>
                      <span className="text-[11px] text-muted-foreground shrink-0">
                        {timeAgo(c.created_at)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty text="Belum ada perusahaan terbaru." />
            )}
          </Widget>
        </div>

        {/* Row: Today's activities + Upcoming tasks */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Widget title="Aktivitas Hari Ini" subtitle="Semua yang terjadi hari ini" icon={Activity}>
            {d.todaysActivities.isPending ? (
              <Loading />
            ) : d.todaysActivities.isError ? (
              <LoadError onRetry={() => void d.todaysActivities.refetch()} />
            ) : d.todaysActivities.data?.length ? (
              <ol className="p-4 space-y-3 relative before:absolute before:left-[22px] before:top-2 before:bottom-2 before:w-px before:bg-border">
                {d.todaysActivities.data.slice(0, 10).map((a) => (
                  <li key={a.id} className="flex items-start gap-3 relative">
                    <div className="w-3 h-3 rounded-full bg-accent mt-1.5 ring-4 ring-surface z-10 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm truncate">
                        {a.summary || a.verb.replace(/[._]/g, " ")}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        <span className="capitalize">{a.verb.replace(/[._]/g, " ")}</span>
                        {a.object_type ? ` · ${a.object_type}` : ""} ·{" "}
                        {fmtZoned(new Date(a.created_at), {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <Empty text="Belum ada aktivitas hari ini." />
            )}
          </Widget>

          <div id="dashboard-upcoming-tasks">
            <Widget
              title="Tugas Mendatang"
              subtitle="Pekerjaan CRM dan proyek, diurutkan berdasarkan tenggat"
              icon={Calendar}
            >
              <div className="flex flex-wrap gap-3 border-b border-border/60 px-4 py-2 text-xs">
                {!!tasks.data?.crmUpcomingCount && (
                  <Link
                    to="/tasks"
                    search={{ taskId: undefined }}
                    className="text-accent hover:underline"
                  >
                    Lihat tugas CRM ({tasks.data.crmUpcomingCount})
                  </Link>
                )}
                {!!tasks.data?.projectUpcomingCount && (
                  <Link to="/projects/tasks" className="text-accent hover:underline">
                    Lihat tugas proyek ({tasks.data.projectUpcomingCount})
                  </Link>
                )}
                <Link to="/settings/task-reminders" className="text-accent hover:underline">
                  Pengaturan pengingat
                </Link>
              </div>
              {tasks.data && overdue > 0 && (
                <div className="border-b border-border/60 px-4 py-2 text-xs text-amber-700 dark:text-amber-400">
                  {overdue} terlambat · CRM {tasks.data.crmOverdueCount} · Proyek{" "}
                  {tasks.data.projectOverdueCount}
                </div>
              )}
              {tasks.isPending ? (
                <Loading />
              ) : tasks.isError ? (
                <LoadError onRetry={() => void tasks.refetch()} />
              ) : upcoming.length ? (
                <ul className="divide-y divide-border/60">
                  {upcoming.slice(0, 8).map((t) => (
                    <li key={`${t.source}:${t.id}`} className="flex items-center gap-3 px-4 py-2.5">
                      <div
                        className={`w-2 h-2 rounded-full shrink-0 ${t.priority === "high" || t.priority === "urgent" ? "bg-destructive" : t.priority === "medium" ? "bg-amber-500" : "bg-muted-foreground/60"}`}
                      />
                      <Link to={t.to} className="flex-1 min-w-0 hover:underline">
                        <div className="text-sm font-medium truncate">{t.title}</div>
                        <div className="text-xs text-muted-foreground">
                          {t.dueAt
                            ? fmtZoned(new Date(t.dueAt), {
                                month: "short",
                                day: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : t.dueDate
                              ? formatProjectDueDate(t.dueDate)
                              : "Tanpa tanggal"}
                        </div>
                      </Link>
                      <Badge variant="secondary" className="text-[11px] shrink-0">
                        {t.source === "Project" ? "Proyek" : t.source}
                      </Badge>
                      <Badge variant="outline" className="text-[11px] capitalize shrink-0">
                        {translateStatus(t.status)}
                      </Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty text="Tidak ada tugas mendatang." />
              )}
            </Widget>
          </div>
        </div>

        {/* Recent conversations */}
        <Widget
          title="Percakapan Terbaru"
          subtitle="Aktivitas masuk terbaru"
          icon={MessagesSquare}
          to="/inbox"
        >
          {d.recentConversations.isPending ? (
            <Loading />
          ) : d.recentConversations.isError ? (
            <LoadError onRetry={() => void d.recentConversations.refetch()} />
          ) : d.recentConversations.data?.length ? (
            <ul className="divide-y divide-border/60">
              {d.recentConversations.data.map((c) => {
                const name =
                  c.contact?.display_name ||
                  [c.contact?.first_name, c.contact?.last_name].filter(Boolean).join(" ") ||
                  "Tidak diketahui";
                const initials = name
                  .split(/\s+/)
                  .map((w) => w[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase();
                return (
                  <li
                    key={c.id}
                    className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/40 transition"
                  >
                    <Avatar className="w-9 h-9 shrink-0">
                      {c.contact?.avatar_url ? <AvatarImage src={c.contact.avatar_url} /> : null}
                      <AvatarFallback className="text-xs bg-emerald-500/10 text-emerald-600">
                        {initials || "??"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{name}</div>
                      <div className="text-xs text-muted-foreground truncate">
                        {c.ai_summary || `Status: ${translateStatus(c.status)}`}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {c.unread_count > 0 && (
                        <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-accent text-accent-foreground">
                          {c.unread_count}
                        </span>
                      )}
                      {c.last_message_at && (
                        <span className="text-[11px] text-muted-foreground">
                          {timeAgo(c.last_message_at)}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty text="Belum ada percakapan." />
          )}
        </Widget>
      </main>
    </>
  );
}

/* ---------------- Reusable pieces ---------------- */

function QuickAction({
  icon: Icon,
  label,
  onClick,
}: {
  icon: typeof Plus;
  label: string;
  onClick: () => void;
}) {
  return (
    <Button variant="outline" size="sm" onClick={onClick} className="gap-1.5">
      <Icon className="w-4 h-4" /> {label}
    </Button>
  );
}

function StatCard({
  icon: Icon,
  tone,
  label,
  value,
  hint,
  to,
  hash,
  onClick,
  loading = false,
  error = false,
  compact = false,
}: {
  icon: typeof Users;
  tone: "accent" | "rose" | "green" | "amber";
  label: string;
  value: string;
  hint?: string;
  to?: string;
  hash?: string;
  onClick?: () => void;
  loading?: boolean;
  error?: boolean;
  compact?: boolean;
}) {
  const toneClass = {
    accent: "bg-accent/10 text-accent",
    rose: "bg-rose-500/10 text-rose-500",
    green: "bg-emerald-500/10 text-emerald-600",
    amber: "bg-amber-500/10 text-amber-600",
  }[tone];
  const content = (
    <div className="rounded-control border border-border bg-surface p-5 shadow-sm hover:shadow-md transition group">
      <div className="flex items-start justify-between">
        <div className={`w-10 h-10 rounded-control grid place-items-center ${toneClass}`}>
          <Icon className="w-5 h-5" />
        </div>
        {(to || onClick) && (
          <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:translate-x-0.5 transition" />
        )}
      </div>
      <div className="mt-4">
        <div
          className={
            compact
              ? "text-lg font-display font-semibold break-words"
              : "text-3xl font-display font-semibold"
          }
        >
          {loading ? (
            <span className="text-sm text-muted-foreground animate-pulse">Memuat…</span>
          ) : error ? (
            <span className="text-sm text-destructive">Tidak dapat dimuat</span>
          ) : (
            value
          )}
        </div>
        <div className="text-xs text-muted-foreground mt-0.5">{label}</div>
        {!loading && !error && hint && (
          <div className="text-[11px] text-muted-foreground mt-2">{hint}</div>
        )}
      </div>
    </div>
  );
  return to ? (
    <Link to={to} hash={hash}>
      {content}
    </Link>
  ) : onClick ? (
    <button type="button" onClick={onClick} className="w-full text-left">
      {content}
    </button>
  ) : (
    content
  );
}

function Widget({
  title,
  subtitle,
  icon: Icon,
  children,
  to,
  hash,
}: {
  title: string;
  subtitle?: string;
  icon: typeof Users;
  children: React.ReactNode;
  to?: string;
  hash?: string;
}) {
  return (
    <section className="rounded-control border border-border bg-surface shadow-sm overflow-hidden">
      <header className="px-4 py-3 border-b border-border flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Icon className="w-6 h-6 text-muted-foreground shrink-0" />
          <div className="min-w-0">
            <h3 className="font-display font-semibold text-sm truncate">{title}</h3>
            {subtitle && <p className="text-[11px] text-muted-foreground truncate">{subtitle}</p>}
          </div>
        </div>
        {to && (
          <Link
            to={to}
            hash={hash}
            className="text-xs text-accent hover:underline shrink-0 inline-flex items-center gap-1"
          >
            Lihat semua <ArrowRight className="w-3 h-3" />
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="p-8 text-center text-sm text-muted-foreground">{text}</div>;
}

function Loading() {
  return <div className="p-8 text-center text-sm text-muted-foreground animate-pulse">Memuat…</div>;
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="p-6 text-center text-sm text-destructive">
      <p>Data tidak dapat dimuat.</p>
      <Button type="button" variant="outline" size="sm" className="mt-2" onClick={onRetry}>
        Coba lagi
      </Button>
    </div>
  );
}

function formatProjectDueDate(date: string) {
  return new Intl.DateTimeFormat("id-ID", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

function LeadStatusBadge({ status }: { status: string }) {
  const cls =
    {
      new: "bg-blue-500/10 text-blue-600",
      contacted: "bg-purple-500/10 text-purple-600",
      working: "bg-amber-500/10 text-amber-600",
      qualified: "bg-emerald-500/10 text-emerald-600",
      nurturing: "bg-cyan-500/10 text-cyan-600",
      converted: "bg-primary/10 text-primary",
      disqualified: "bg-muted text-muted-foreground",
      unqualified: "bg-muted text-muted-foreground",
    }[status] ?? "bg-muted text-muted-foreground";
  return (
    <span className={`text-[11px] font-medium px-1.5 py-0.5 rounded capitalize ${cls}`}>
      {translateStatus(status)}
    </span>
  );
}

function translateStatus(status: string): string {
  const labels: Record<string, string> = {
    new: "Baru",
    contacted: "Dihubungi",
    working: "Diproses",
    qualified: "Terkualifikasi",
    nurturing: "Perawatan",
    converted: "Konversi",
    disqualified: "Tidak memenuhi syarat",
    unqualified: "Belum memenuhi syarat",
    open: "Terbuka",
    pending: "Menunggu",
    resolved: "Selesai",
    closed: "Ditutup",
    backlog: "Daftar tunggu",
    todo: "Belum dimulai",
    in_progress: "Sedang dikerjakan",
    review: "Ditinjau",
    done: "Selesai",
    completed: "Selesai",
    cancelled: "Dibatalkan",
    blocked: "Terhambat",
  };
  return labels[status] ?? status;
}

function PipelineSummary({
  data,
  loading,
  error,
  onRetry,
  tenantCurrency,
}: {
  data?: DashboardPipelineData;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  tenantCurrency: string;
}) {
  const stages = data?.stages ?? [];
  const max = Math.max(...stages.map((stage) => stage.count), 1);

  return (
    <Widget
      title="Ringkasan Pipeline"
      subtitle="Transaksi terbuka berdasarkan tahapan"
      icon={Handshake}
      to="/deals"
    >
      {loading ? (
        <Loading />
      ) : error ? (
        <LoadError onRetry={onRetry} />
      ) : data?.state === "no_pipeline" ? (
        <Empty text="Pipeline belum dikonfigurasi. Buat pipeline untuk memulai." />
      ) : data?.state === "no_stages" ? (
        <Empty text="Belum ada tahapan yang dikonfigurasi dalam pipeline Anda." />
      ) : data ? (
        <div className="p-4 space-y-3">
          {data.state === "no_open_deals" && (
            <p className="text-sm text-muted-foreground">Belum ada transaksi terbuka.</p>
          )}
          {stages.map((s) => (
            <div key={s.id}>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-medium flex items-center gap-2">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ background: s.color || "hsl(var(--accent))" }}
                  />
                  {data.pipelines.length > 1 ? `${s.pipelineName} · ${s.name}` : s.name}
                </span>
                <span className="text-muted-foreground text-right">
                  {s.count} ·{" "}
                  {s.totals.length
                    ? s.totals
                        .map((total) =>
                          formatMoney(Math.round(total.amount), total.currency, {
                            maximumFractionDigits: 0,
                          }),
                        )
                        .join(" · ")
                    : formatMoney(0, tenantCurrency, { maximumFractionDigits: 0 })}
                </span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-accent to-primary transition-all"
                  style={{ width: `${(s.count / max) * 100}%` }}
                />
              </div>
            </div>
          ))}
          {data.unassignedDeals > 0 && (
            <p className="text-xs text-muted-foreground">
              {data.unassignedDeals} transaksi terbuka tidak memiliki tahapan.
            </p>
          )}
        </div>
      ) : (
        <Empty text="Data pipeline tidak tersedia." />
      )}
    </Widget>
  );
}

function AIInsights({
  newLeads,
  atRisk,
  overdue,
  pipelineTotals,
  loading,
  error,
  onRetry,
}: {
  newLeads: number;
  atRisk: number;
  overdue: number;
  pipelineTotals: DashboardPipelineData["totals"];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
}) {
  const insights: Array<{ icon: typeof Sparkles; tone: string; title: string; body: string }> = [];
  if (newLeads > 0)
    insights.push({
      icon: TrendingUp,
      tone: "text-emerald-600 bg-emerald-500/10",
      title: `${newLeads} prospek baru minggu ini`,
      body: "Hubungi dalam 24 jam untuk meningkatkan konversi hingga 7×.",
    });
  if (atRisk > 0)
    insights.push({
      icon: AlertTriangle,
      tone: "text-rose-600 bg-rose-500/10",
      title: `${atRisk} pelanggan berisiko`,
      body: "Jadwalkan panggilan tindak lanjut sebelum skor kesehatan menurun lebih jauh.",
    });
  if (overdue > 0)
    insights.push({
      icon: Clock,
      tone: "text-amber-600 bg-amber-500/10",
      title: `${overdue} tugas terlambat`,
      body: "Selesaikan pekerjaan yang terlambat terlebih dahulu agar transaksi terus berjalan.",
    });
  if (pipelineTotals.length > 0)
    insights.push({
      icon: DollarSign,
      tone: "text-primary bg-primary/10",
      title: `Pipeline tertimbang: ${pipelineTotals.map((total) => formatMoney(Math.round(total.weighted), total.currency, { maximumFractionDigits: 0 })).join(" · ")}`,
      body: `Dari ${pipelineTotals.map((total) => formatMoney(Math.round(total.amount), total.currency, { maximumFractionDigits: 0 })).join(" · ")} terbuka, disesuaikan dengan probabilitas.`,
    });
  if (!insights.length)
    insights.push({
      icon: CheckCircle2,
      tone: "text-emerald-600 bg-emerald-500/10",
      title: "Semua sudah diperbarui",
      body: "Tidak ada sinyal mendesak saat ini. Waktu yang tepat untuk mencari akun baru.",
    });

  return (
    <section className="rounded-control border border-border bg-gradient-to-br from-surface via-surface to-accent/5 shadow-sm overflow-hidden">
      <header className="px-4 py-3 border-b border-border flex items-center gap-2">
        <div className="w-7 h-7 rounded-control bg-gradient-to-br from-accent to-primary grid place-items-center">
          <Sparkles className="w-3.5 h-3.5 text-white" />
        </div>
        <div>
          <h3 className="font-display font-semibold text-sm">Wawasan AI</h3>
          <p className="text-[11px] text-muted-foreground">Sinyal otomatis dari ruang kerja Anda</p>
        </div>
      </header>
      {loading ? (
        <Loading />
      ) : error ? (
        <LoadError onRetry={onRetry} />
      ) : (
        <ul className="p-3 space-y-2">
          {insights.map((i, idx) => (
            <li
              key={idx}
              className="flex items-start gap-3 p-3 rounded-control hover:bg-muted/40 transition"
            >
              <div className={`w-8 h-8 rounded-control grid place-items-center shrink-0 ${i.tone}`}>
                <i.icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-medium">{i.title}</div>
                <div className="text-xs text-muted-foreground">{i.body}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function timeAgo(iso: string): string {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s} dtk`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} mnt`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} jam`;
  const dd = Math.floor(h / 24);
  if (dd < 7) return `${dd} hari`;
  return new Date(iso).toLocaleDateString("id-ID", { month: "short", day: "numeric" });
}

// silence unused-import lint for icons imported for type refs only
void Plus;
void customerInitials;
