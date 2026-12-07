import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  listSlaPolicies,
  upsertSlaPolicy,
  deleteSlaPolicy,
  upsertEscalationRule,
  deleteEscalationRule,
  getBusinessHours,
  saveBusinessHours,
  listHolidays,
  addHoliday,
  removeHoliday,
  slaDashboard,
  slaEvents,
  slaReport,
} from "@/lib/helpdesk/sla-engine.functions";
import { useZonedDateFormatter } from "@/hooks/use-timezone";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePicker, TimePicker, fromDateString, toDateString } from "@/shared/components";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Plus,
  Trash2,
  AlertTriangle,
  Timer,
  CheckCircle2,
  TrendingUp,
  CalendarDays,
  Building2,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip as RTooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

export const Route = createFileRoute("/_authenticated/helpdesk/sla-management")({
  head: () => ({ meta: [{ title: "Manajemen SLA" }] }),
  component: SlaManagementPage,
});

const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const DAY_LABELS: Record<(typeof DAYS)[number], string> = {
  mon: "Senin",
  tue: "Selasa",
  wed: "Rabu",
  thu: "Kamis",
  fri: "Jumat",
  sat: "Sabtu",
  sun: "Minggu",
};

const translateTicketValue = (value?: string) => {
  const translations: Record<string, string> = {
    urgent: "mendesak",
    high: "tinggi",
    normal: "normal",
    low: "rendah",
    open: "terbuka",
    pending: "tertunda",
    resolved: "terselesaikan",
    closed: "ditutup",
  };
  return value ? (translations[value.toLowerCase()] ?? value) : "";
};

const translateEventType = (value?: string) => {
  const translations: Record<string, string> = {
    breach: "melanggar SLA",
    escalated: "dieskalasi",
    warning: "peringatan",
  };
  const normalized = value?.toLowerCase();
  return normalized ? (translations[normalized] ?? value) : "";
};

const translateTriggerType = (value?: string) => {
  const translations: Record<string, string> = {
    response_warning: "peringatan respons",
    response_breach: "pelanggaran respons",
    resolution_warning: "peringatan penyelesaian",
    resolution_breach: "pelanggaran penyelesaian",
  };
  return value ? (translations[value] ?? value) : "";
};

function SlaManagementPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Manajemen SLA</h1>
        <p className="text-sm text-muted-foreground">
          Kebijakan, aturan eskalasi, jam kerja, kalender hari libur, dan pemantauan pelanggaran secara
          langsung.
        </p>
      </div>
      <Tabs defaultValue="dashboard">
        <TabsList>
          <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          <TabsTrigger value="policies">Kebijakan</TabsTrigger>
          <TabsTrigger value="hours">Jam Kerja</TabsTrigger>
          <TabsTrigger value="holidays">Hari Libur</TabsTrigger>
          <TabsTrigger value="reports">Laporan</TabsTrigger>
        </TabsList>
        <TabsContent value="dashboard">
          <DashboardTab />
        </TabsContent>
        <TabsContent value="policies">
          <PoliciesTab />
        </TabsContent>
        <TabsContent value="hours">
          <HoursTab />
        </TabsContent>
        <TabsContent value="holidays">
          <HolidaysTab />
        </TabsContent>
        <TabsContent value="reports">
          <ReportsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

/* --------------------------- DASHBOARD --------------------------- */
function useCountdown(iso?: string | null) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (!iso) return null;
  const diff = new Date(iso).getTime() - now;
  const abs = Math.abs(diff);
  const h = Math.floor(abs / 3_600_000);
  const m = Math.floor((abs % 3_600_000) / 60_000);
  const s = Math.floor((abs % 60_000) / 1000);
  return { diff, label: `${h}h ${m}m ${s}s`, overdue: diff < 0 };
}

function DashboardTab() {
  const fmtZoned = useZonedDateFormatter();
  const dashFn = useServerFn(slaDashboard);
  const eventsFn = useServerFn(slaEvents);
  const qc = useQueryClient();
  const { data: dash } = useQuery({
    queryKey: ["sla-dashboard"],
    queryFn: () => dashFn(),
    refetchInterval: 30_000,
  });
  const { data: events = [] } = useQuery({ queryKey: ["sla-events"], queryFn: () => eventsFn() });

  useEffect(() => {
    const ch = supabase
      .channel("sla_rt")
      .on("postgres_changes", { event: "*", schema: "public", table: "ticket_sla_tracking" }, () =>
        qc.invalidateQueries({ queryKey: ["sla-dashboard"] }),
      )
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "sla_events" }, () =>
        qc.invalidateQueries({ queryKey: ["sla-events"] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [qc]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-5">
        <Stat icon={CheckCircle2} label="Sesuai Target" value={dash?.onTrack ?? 0} tone="green" />
        <Stat icon={Timer} label="Berisiko" value={dash?.atRisk ?? 0} tone="amber" />
        <Stat icon={AlertTriangle} label="Melanggar SLA" value={dash?.breached ?? 0} tone="red" />
        <Stat icon={CheckCircle2} label="Terselesaikan" value={dash?.resolved ?? 0} tone="muted" />
        <Stat
          icon={TrendingUp}
          label="Kepatuhan"
          value={`${(dash?.complianceRate ?? 100).toFixed(1)}%`}
          tone="primary"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Hitung Mundur SLA Langsung</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y">
            {(dash?.rows ?? []).slice(0, 30).map((r: any) => (
              <CountdownRow key={r.id} row={r} />
            ))}
            {(dash?.rows ?? []).length === 0 && (
              <div className="p-6 text-sm text-muted-foreground text-center">Tidak ada SLA aktif.</div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" /> Peristiwa SLA Terbaru
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y">
            {(events as any[]).slice(0, 15).map((e: any) => (
              <div key={e.id} className="flex items-center gap-3 p-3 text-sm">
                <Badge
                  variant={
                    e.event_type === "breach"
                      ? "destructive"
                      : e.event_type === "escalated"
                        ? "default"
                        : "secondary"
                  }
                >
                  {translateEventType(e.event_type)} {e.target ? `· ${e.target}` : ""}
                  {e.level ? ` L${e.level}` : ""}
                </Badge>
                <div className="flex-1 truncate">
                  {e.ticket?.ticket_number && (
                    <span className="font-mono text-xs mr-2">#{e.ticket.ticket_number}</span>
                  )}
                  <span>{e.ticket?.subject ?? "Tiket"}</span>
                </div>
                <span className="text-xs text-muted-foreground">
                  {fmtZoned(new Date(e.created_at), { dateStyle: "medium", timeStyle: "short" })}
                </span>
              </div>
            ))}
            {(events as any[]).length === 0 && (
              <div className="p-6 text-sm text-muted-foreground text-center">Tidak ada peristiwa.</div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function CountdownRow({ row }: { row: any }) {
  const cd = useCountdown(row.resolution_due_at);
  const respCd = useCountdown(row.first_response_due_at);
  return (
    <div className="flex items-center gap-3 p-3 text-sm">
      <div className="flex-1 min-w-0">
        <div className="font-medium truncate">
          {row.ticket?.ticket_number && (
            <span className="font-mono text-xs mr-2">#{row.ticket.ticket_number}</span>
          )}
          {row.ticket?.subject ?? "Tiket"}
        </div>
        <div className="text-xs text-muted-foreground">
          {translateTicketValue(row.ticket?.priority)} · {translateTicketValue(row.ticket?.status)}
        </div>
      </div>
      <div className="text-right text-xs">
        <div className={respCd?.overdue ? "text-red-600 font-medium" : "text-muted-foreground"}>
          Respons: {respCd ? (respCd.overdue ? `terlambat ${respCd.label}` : respCd.label) : "—"}
        </div>
        <div className={cd?.overdue ? "text-red-600 font-medium" : "text-foreground"}>
          Penyelesaian: {cd ? (cd.overdue ? `terlambat ${cd.label}` : cd.label) : "—"}
        </div>
      </div>
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: any;
  label: string;
  value: number | string;
  tone: string;
}) {
  const bg =
    {
      green: "bg-emerald-500/10 text-emerald-600",
      amber: "bg-amber-500/10 text-amber-600",
      red: "bg-red-500/10 text-red-600",
      muted: "bg-muted text-muted-foreground",
      primary: "bg-primary/10 text-primary",
    }[tone] ?? "bg-muted";
  return (
    <Card>
      <CardContent className="p-4 flex items-center gap-3">
        <div className={`h-10 w-10 rounded-control grid place-items-center ${bg}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <div className="text-2xl font-semibold">{value}</div>
          <div className="text-xs text-muted-foreground">{label}</div>
        </div>
      </CardContent>
    </Card>
  );
}

/* --------------------------- POLICIES --------------------------- */
function PoliciesTab() {
  const list = useServerFn(listSlaPolicies);
  const { data: policies = [] } = useQuery({ queryKey: ["sla-policies"], queryFn: () => list() });

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <PolicyDialog />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {(policies as any[]).map((p: any) => (
          <PolicyCard key={p.id} policy={p} />
        ))}
        {(policies as any[]).length === 0 && (
          <div className="col-span-full text-sm text-muted-foreground text-center py-12 border rounded-control">
            Belum ada kebijakan SLA.
          </div>
        )}
      </div>
    </div>
  );
}

function PolicyCard({ policy }: { policy: any }) {
  const del = useServerFn(deleteSlaPolicy);
  const qc = useQueryClient();
  const remove = useMutation({
    mutationFn: () => del({ data: { id: policy.id } }),
    onSuccess: () => {
      toast.success("Berhasil dihapus");
      qc.invalidateQueries({ queryKey: ["sla-policies"] });
    },
  });
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between space-y-0">
        <div>
          <CardTitle className="text-base">{policy.name}</CardTitle>
          <div className="flex gap-1 mt-1 flex-wrap">
            {(policy.priorities ?? []).map((p: string) => (
              <Badge key={p} variant="outline">
                {translateTicketValue(p)}
              </Badge>
            ))}
            {policy.business_hours_only && <Badge variant="secondary">Jam kerja</Badge>}
            {!policy.is_active && <Badge variant="outline">Tidak aktif</Badge>}
          </div>
        </div>
        <div className="flex gap-1">
          <PolicyDialog policy={policy} />
          <Button size="icon" variant="outline" onClick={() => remove.mutate()}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div className="grid grid-cols-2 gap-2">
          <div className="border rounded p-2">
            <div className="text-xs text-muted-foreground">Respons</div>
            <div className="font-mono">{policy.first_response_minutes}m</div>
          </div>
          <div className="border rounded p-2">
            <div className="text-xs text-muted-foreground">Penyelesaian</div>
            <div className="font-mono">{policy.resolution_minutes}m</div>
          </div>
        </div>
        <EscalationRulesEditor policyId={policy.id} rules={policy.escalation_rules ?? []} />
      </CardContent>
    </Card>
  );
}

function PolicyDialog({ policy }: { policy?: any }) {
  const upsert = useServerFn(upsertSlaPolicy);
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<any>(
    policy ?? {
      name: "",
      first_response_minutes: 60,
      response_minutes: 60,
      resolution_minutes: 480,
      priorities: ["urgent"],
      business_hours_only: true,
      is_active: true,
      priority_rank: 0,
    },
  );

  const save = useMutation({
    mutationFn: () => upsert({ data: form }),
    onSuccess: () => {
      toast.success("Berhasil disimpan");
      qc.invalidateQueries({ queryKey: ["sla-policies"] });
      setOpen(false);
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size={policy ? "icon" : "default"} variant={policy ? "ghost" : "default"}>
          {policy ? (
            <Zap className="h-4 w-4" />
          ) : (
            <>
              <Plus className="h-4 w-4 mr-2" /> Kebijakan Baru
            </>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{policy ? "Edit Kebijakan" : "Kebijakan Baru"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <div>
            <Label>Nama</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Respons pertama (menit)</Label>
              <Input
                type="number"
                value={form.first_response_minutes}
                onChange={(e) =>
                  setForm({ ...form, first_response_minutes: parseInt(e.target.value) || 0 })
                }
              />
            </div>
            <div>
              <Label>Penyelesaian (menit)</Label>
              <Input
                type="number"
                value={form.resolution_minutes}
                onChange={(e) =>
                  setForm({ ...form, resolution_minutes: parseInt(e.target.value) || 0 })
                }
              />
            </div>
          </div>
          <div>
            <Label>Prioritas (dipisahkan koma)</Label>
            <Input
              value={(form.priorities ?? []).join(", ")}
              onChange={(e) =>
                setForm({
                  ...form,
                  priorities: e.target.value
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
            />
          </div>
          <div className="flex justify-between items-center">
            <Label>Hanya jam kerja</Label>
            <Switch
              checked={!!form.business_hours_only}
              onCheckedChange={(v) => setForm({ ...form, business_hours_only: v })}
            />
          </div>
          <div className="flex justify-between items-center">
            <Label>Aktif</Label>
            <Switch
              checked={form.is_active !== false}
              onCheckedChange={(v) => setForm({ ...form, is_active: v })}
            />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={() => save.mutate()} disabled={!form.name || save.isPending}>
            Simpan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EscalationRulesEditor({ policyId, rules }: { policyId: string; rules: any[] }) {
  const upsert = useServerFn(upsertEscalationRule);
  const del = useServerFn(deleteEscalationRule);
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<any>({
    sla_policy_id: policyId,
    level: 1,
    name: "",
    trigger_type: "resolution_breach",
    minutes_offset: 0,
    notify_supervisor: true,
    raise_priority: false,
    is_active: true,
  });

  const save = useMutation({
    mutationFn: () => upsert({ data: form }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sla-policies"] });
      setOpen(false);
      toast.success("Aturan berhasil disimpan");
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => del({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["sla-policies"] }),
  });

  return (
    <div className="border rounded-control p-3 bg-muted/30">
      <div className="flex items-center justify-between mb-2">
        <div className="text-xs font-medium">Level Eskalasi ({rules.length})</div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" variant="outline">
              <Plus className="h-3 w-3 " /> Tambah
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Aturan Eskalasi Baru</DialogTitle>
            </DialogHeader>
            <div className="grid gap-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Level</Label>
                  <Input
                    type="number"
                    min={1}
                    value={form.level}
                    onChange={(e) => setForm({ ...form, level: parseInt(e.target.value) || 1 })}
                  />
                </div>
                <div>
                  <Label>Nama</Label>
                  <Input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <Label>Pemicu</Label>
                <Select
                  value={form.trigger_type}
                  onValueChange={(v) => setForm({ ...form, trigger_type: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="response_warning">Peringatan respons</SelectItem>
                    <SelectItem value="response_breach">Pelanggaran respons</SelectItem>
                    <SelectItem value="resolution_warning">Peringatan penyelesaian</SelectItem>
                    <SelectItem value="resolution_breach">Pelanggaran penyelesaian</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Menit setelah jatuh tempo (negatif untuk sebelum)</Label>
                <Input
                  type="number"
                  value={form.minutes_offset}
                  onChange={(e) =>
                    setForm({ ...form, minutes_offset: parseInt(e.target.value) || 0 })
                  }
                />
              </div>
              <div className="flex justify-between items-center">
                <Label>Beritahu supervisor</Label>
                <Switch
                  checked={!!form.notify_supervisor}
                  onCheckedChange={(v) => setForm({ ...form, notify_supervisor: v })}
                />
              </div>
              <div>
                <Label>Nama peristiwa alur kerja (opsional)</Label>
                <Input
                  value={form.workflow_event ?? ""}
                  placeholder="mis. sla.escalated"
                  onChange={(e) => setForm({ ...form, workflow_event: e.target.value })}
                />
                <p className="text-[11px] text-muted-foreground mt-1">
                  Menjalankan setiap alur kerja aktif yang memakai pemicu “SLA dieskalasi” dengan
                  nama ini (atau tanpa filter nama).
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button onClick={() => save.mutate()} disabled={!form.name}>
                Simpan
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
      <div className="space-y-1">
        {rules
          .sort((a: any, b: any) => a.level - b.level)
          .map((r: any) => (
            <div
              key={r.id}
              className="flex items-center gap-2 text-xs bg-background border rounded p-2"
            >
              <Badge>L{r.level}</Badge>
              <span className="flex-1">
                {r.name} ·{" "}
                <span className="text-muted-foreground">
                  {translateTriggerType(r.trigger_type)}{" "}
                  {r.minutes_offset > 0
                    ? `+${r.minutes_offset}m`
                    : r.minutes_offset < 0
                      ? `${r.minutes_offset}m`
                      : ""}
                </span>
              </span>
              {r.workflow_event && <Badge variant="outline">→ {r.workflow_event}</Badge>}
              <Button size="icon" variant="outline" onClick={() => remove.mutate(r.id)}>
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          ))}
        {rules.length === 0 && (
          <div className="text-xs text-muted-foreground py-2">Belum ada level eskalasi.</div>
        )}
      </div>
    </div>
  );
}

/* --------------------------- BUSINESS HOURS --------------------------- */
function HoursTab() {
  const get = useServerFn(getBusinessHours);
  const save = useServerFn(saveBusinessHours);
  const qc = useQueryClient();
  const { data: hours } = useQuery({ queryKey: ["business-hours"], queryFn: () => get() });
  const [form, setForm] = useState<any>(null);
  useEffect(() => {
    if (hours && !form) setForm(hours);
  }, [hours, form]);

  const mut = useMutation({
    mutationFn: () =>
      save({
        data: {
          timezone: form.timezone,
          weekly_schedule: form.weekly_schedule,
          offline_message: form.offline_message,
        },
      }),
    onSuccess: () => {
      toast.success("Jam kerja berhasil disimpan");
      qc.invalidateQueries({ queryKey: ["business-hours"] });
    },
  });

  if (!form) return <div className="text-sm text-muted-foreground">Memuat</div>;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Building2 className="h-4 w-4" /> Jam Kerja
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="max-w-xs">
          <Label>Zona waktu</Label>
          <Input
            value={form.timezone}
            onChange={(e) => setForm({ ...form, timezone: e.target.value })}
            placeholder="UTC"
          />
        </div>
        <div className="space-y-2">
          {DAYS.map((d) => {
            const cfg = form.weekly_schedule?.[d] ?? {
              enabled: false,
              open: "09:00",
              close: "17:00",
            };
            return (
              <div key={d} className="flex items-center gap-3 border rounded-control p-2">
                <div className="w-16 font-medium">{DAY_LABELS[d]}</div>
                <Switch
                  checked={!!cfg.enabled}
                  onCheckedChange={(v) =>
                    setForm({
                      ...form,
                      weekly_schedule: { ...form.weekly_schedule, [d]: { ...cfg, enabled: v } },
                    })
                  }
                />
                <TimePicker
                  value={cfg.open}
                  disabled={!cfg.enabled}
                  className="w-28"
                  onChange={(v) =>
                    setForm({
                      ...form,
                      weekly_schedule: { ...form.weekly_schedule, [d]: { ...cfg, open: v ?? "" } },
                    })
                  }
                />
                <span>—</span>
                <TimePicker
                  value={cfg.close}
                  disabled={!cfg.enabled}
                  className="w-28"
                  onChange={(v) =>
                    setForm({
                      ...form,
                      weekly_schedule: { ...form.weekly_schedule, [d]: { ...cfg, close: v ?? "" } },
                    })
                  }
                />
              </div>
            );
          })}
        </div>
        <Button onClick={() => mut.mutate()} disabled={mut.isPending}>
          Simpan
        </Button>
      </CardContent>
    </Card>
  );
}

/* --------------------------- HOLIDAYS --------------------------- */
function HolidaysTab() {
  const list = useServerFn(listHolidays);
  const add = useServerFn(addHoliday);
  const del = useServerFn(removeHoliday);
  const qc = useQueryClient();
  const { data: holidays = [] } = useQuery({ queryKey: ["sla-holidays"], queryFn: () => list() });
  const [form, setForm] = useState<any>({ name: "", holiday_date: "", recurring_yearly: false });

  const addMut = useMutation({
    mutationFn: () => add({ data: form }),
    onSuccess: () => {
      toast.success("Berhasil ditambahkan");
      qc.invalidateQueries({ queryKey: ["sla-holidays"] });
      setForm({ name: "", holiday_date: "", recurring_yearly: false });
    },
  });
  const delMut = useMutation({
    mutationFn: (id: string) => del({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["sla-holidays"] }),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <CalendarDays className="h-4 w-4" /> Kalender Hari Libur
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2 items-end">
          <div>
            <Label>Nama</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <Label>Tanggal</Label>
            <DatePicker
              value={fromDateString(form.holiday_date)}
              onChange={(d) => setForm({ ...form, holiday_date: toDateString(d) })}
            />
          </div>
          <div className="flex items-center gap-2">
            <Switch
              checked={form.recurring_yearly}
              onCheckedChange={(v) => setForm({ ...form, recurring_yearly: v })}
            />{" "}
            <Label>Berulang setiap tahun</Label>
          </div>
          <Button onClick={() => addMut.mutate()} disabled={!form.name || !form.holiday_date}>
            <Plus className="h-4 w-4 mr-2" />
            Tambah
          </Button>
        </div>
        <div className="divide-y border rounded-control">
          {(holidays as any[]).map((h: any) => (
            <div key={h.id} className="flex items-center gap-3 p-2 text-sm">
              <CalendarDays className="h-4 w-4 text-muted-foreground" />
              <div className="flex-1">
                <span className="font-medium">{h.name}</span>
                <span className="text-muted-foreground ml-2">{h.holiday_date}</span>
                {h.recurring_yearly && (
                  <Badge variant="secondary" className="ml-2">
                    Tahunan
                  </Badge>
                )}
              </div>
              <Button size="icon" variant="outline" onClick={() => delMut.mutate(h.id)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
          {(holidays as any[]).length === 0 && (
            <div className="p-4 text-sm text-muted-foreground text-center">Tidak ada hari libur.</div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/* --------------------------- REPORTS --------------------------- */
function ReportsTab() {
  const rep = useServerFn(slaReport);
  const [days, setDays] = useState(30);
  const { data = [] } = useQuery({
    queryKey: ["sla-report", days],
    queryFn: () => rep({ data: { days } }),
  });

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="text-base">Tren SLA</CardTitle>
        <Select value={String(days)} onValueChange={(v) => setDays(parseInt(v))}>
          <SelectTrigger className="w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7">7 hari terakhir</SelectItem>
            <SelectItem value="30">30 hari terakhir</SelectItem>
            <SelectItem value="90">90 hari terakhir</SelectItem>
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data as any[]}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="day" />
              <YAxis allowDecimals={false} />
              <RTooltip
                formatter={(value, name) => [
                  value,
                  name === "warning"
                    ? "Peringatan"
                    : name === "breach"
                      ? "Pelanggaran"
                      : name === "escalated"
                        ? "Eskalasi"
                        : name,
                ]}
              />
              <Line type="monotone" dataKey="warning" name="Peringatan" stroke="#f59e0b" strokeWidth={2} />
              <Line type="monotone" dataKey="breach" name="Pelanggaran" stroke="#dc2626" strokeWidth={2} />
              <Line type="monotone" dataKey="escalated" name="Eskalasi" stroke="#075E54" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
