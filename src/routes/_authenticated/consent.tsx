import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useZonedDateFormatter } from "@/hooks/use-timezone";
import { AppTopbar } from "@/components/app/app-topbar";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePicker, fromDateString, toDateString } from "@/shared/components";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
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
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Ban,
  Download,
  Search,
  Plus,
  AlertTriangle,
  FileClock,
  TrendingUp,
  MailX,
} from "lucide-react";
import { toast } from "sonner";
import {
  useConsentRecords,
  useConsentStats,
  useSuppressionList,
  useRecordConsent,
  useConfirmDoubleOptIn,
  useConsentAuditLogs,
  useGdprRequests,
  useCreateGdprRequest,
  useConsentRealtime,
  type ConsentStatus,
} from "@/hooks/use-consent";

export const Route = createFileRoute("/_authenticated/consent")({
  component: ConsentPage,
});

const STATUS_META: Record<
  ConsentStatus,
  { icon: typeof CheckCircle2; className: string; label: string }
> = {
  opted_in: { icon: CheckCircle2, className: "bg-success/10 text-success", label: "Menyetujui" },
  opted_out: { icon: XCircle, className: "bg-destructive/10 text-destructive", label: "Menolak" },
  pending: { icon: Clock, className: "bg-warning/10 text-warning", label: "Menunggu" },
  unsubscribed: {
    icon: MailX,
    className: "bg-muted text-muted-foreground",
    label: "Berhenti berlangganan",
  },
};

const CHANNEL_LABELS: Record<string, string> = {
  whatsapp: "WhatsApp",
  email: "Email",
  sms: "SMS",
  voice: "Panggilan suara",
  push: "Notifikasi push",
};

const PURPOSE_LABELS: Record<string, string> = {
  marketing: "Pemasaran",
  transactional: "Transaksional",
  utility: "Utilitas",
  authentication: "Autentikasi",
  service: "Layanan",
};

const CONSENT_STATUS_LABELS: Record<string, string> = {
  opted_in: "Menyetujui",
  opted_out: "Menolak",
  pending: "Menunggu",
  unsubscribed: "Berhenti berlangganan",
};

const GDPR_REQUEST_LABELS: Record<string, string> = {
  export: "Ekspor data",
  erasure: "Penghapusan",
  rectification: "Perbaikan",
  restriction: "Pembatasan",
  portability: "Portabilitas",
};

const GDPR_STATUS_LABELS: Record<string, string> = {
  pending: "Menunggu",
  in_progress: "Sedang diproses",
  completed: "Selesai",
  rejected: "Ditolak",
};

function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: typeof CheckCircle2;
  tone?: "default" | "success" | "warning" | "danger";
}) {
  const toneClass =
    tone === "success"
      ? "text-success"
      : tone === "warning"
        ? "text-warning"
        : tone === "danger"
          ? "text-destructive"
          : "text-foreground";
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs  text-muted-foreground">{label}</div>
          <div className={`text-2xl font-semibold mt-1 ${toneClass}`}>{value}</div>
          {hint ? <div className="text-xs text-muted-foreground mt-1">{hint}</div> : null}
        </div>
        <Icon className={`w-5 h-5 ${toneClass}`} />
      </div>
    </Card>
  );
}

function ConsentPage() {
  useConsentRealtime();
  const [tab, setTab] = useState("overview");
  return (
    <>
      <AppTopbar
        title="Manajemen Persetujuan"
        subtitle="Catatan persetujuan sesuai GDPR, daftar blokir, dan riwayat audit"
      />
      <main className="p-6 space-y-6 max-w-7xl w-full mx-auto">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="grid grid-cols-2 md:grid-cols-6 w-full md:w-auto">
            <TabsTrigger value="overview">Ringkasan</TabsTrigger>
            <TabsTrigger value="records">Catatan</TabsTrigger>
            <TabsTrigger value="suppression">Daftar blokir</TabsTrigger>
            <TabsTrigger value="preferences">Preferensi</TabsTrigger>
            <TabsTrigger value="gdpr">GDPR</TabsTrigger>
            <TabsTrigger value="audit">Log Audit</TabsTrigger>
          </TabsList>
          <TabsContent value="overview" className="mt-6">
            <OverviewTab />
          </TabsContent>
          <TabsContent value="records" className="mt-6">
            <RecordsTab />
          </TabsContent>
          <TabsContent value="suppression" className="mt-6">
            <SuppressionTab />
          </TabsContent>
          <TabsContent value="preferences" className="mt-6">
            <PreferencesTab />
          </TabsContent>
          <TabsContent value="gdpr" className="mt-6">
            <GdprTab />
          </TabsContent>
          <TabsContent value="audit" className="mt-6">
            <AuditTab />
          </TabsContent>
        </Tabs>
      </main>
    </>
  );
}

/* -------------------- Overview -------------------- */

function OverviewTab() {
  const { data: stats, isLoading } = useConsentStats();
  if (isLoading || !stats) {
    return <div className="text-sm text-muted-foreground">Memuat dasbor kepatuhan...</div>;
  }
  return (
    <div className="space-y-6">
      <div className="grid gap-3 grid-cols-2 md:grid-cols-4 lg:grid-cols-6">
        <KpiCard
          label="Skor kepatuhan"
          value={`${stats.complianceScore}%`}
          icon={ShieldCheck}
          tone="success"
          hint="Rasio persetujuan"
        />
        <KpiCard label="Total catatan" value={stats.total} icon={FileClock} />
        <KpiCard label="Menyetujui" value={stats.optedIn} icon={CheckCircle2} tone="success" />
        <KpiCard label="Menolak" value={stats.optedOut} icon={XCircle} tone="danger" />
        <KpiCard
          label="Menunggu (konfirmasi ganda)"
          value={stats.pending}
          icon={Clock}
          tone="warning"
        />
        <KpiCard label="Berhenti berlangganan" value={stats.unsubscribed} icon={MailX} />
        <KpiCard
          label="Segera kedaluwarsa (< 30 hari)"
          value={stats.expiringSoon}
          icon={AlertTriangle}
          tone="warning"
        />
        <KpiCard
          label="Persetujuan kedaluwarsa"
          value={stats.expired}
          icon={AlertTriangle}
          tone="danger"
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="w-4 h-4 text-muted-foreground" />
            <div className="font-medium">Persetujuan berdasarkan saluran</div>
          </div>
          <BarList items={stats.byChannel} />
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="w-4 h-4 text-muted-foreground" />
            <div className="font-medium">Persetujuan berdasarkan tujuan</div>
          </div>
          <BarList items={stats.byPurpose} />
        </Card>
      </div>
    </div>
  );
}

function BarList({ items }: { items: Record<string, number> }) {
  const entries = Object.entries(items).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...entries.map(([, v]) => v));
  if (entries.length === 0)
    return <div className="text-sm text-muted-foreground">Belum ada data.</div>;
  return (
    <div className="space-y-2">
      {entries.map(([k, v]) => (
        <div key={k}>
          <div className="flex justify-between text-xs mb-1">
            <span>{CHANNEL_LABELS[k.toLowerCase()] ?? PURPOSE_LABELS[k.toLowerCase()] ?? k}</span>
            <span className="text-muted-foreground">{v}</span>
          </div>
          <div className="h-1.5 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all"
              style={{ width: `${(v / max) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

/* -------------------- Records -------------------- */

function RecordsTab() {
  const fmtZoned = useZonedDateFormatter("id-ID");
  const [status, setStatus] = useState<string>("all");
  const [channel, setChannel] = useState<string>("all");
  const [purpose, setPurpose] = useState<string>("all");
  const [search, setSearch] = useState("");
  const { data, isLoading } = useConsentRecords({
    status: status === "all" ? undefined : (status as ConsentStatus),
    channel: channel === "all" ? undefined : channel,
    purpose: purpose === "all" ? undefined : purpose,
    limit: 1000,
  });
  const confirm = useConfirmDoubleOptIn();
  const filtered = (data ?? []).filter((r) => {
    if (!search) return true;
    const s = search.toLowerCase();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const c: any = r.contact;
    return (
      c?.first_name?.toLowerCase?.().includes(s) ||
      c?.last_name?.toLowerCase?.().includes(s) ||
      c?.phone_number?.toLowerCase?.().includes(s) ||
      c?.email?.toLowerCase?.().includes(s) ||
      r.source?.toLowerCase?.().includes(s)
    );
  });

  const exportCsv = () => {
    const header = "contact,channel,purpose,status,source,effective_at,expires_at,ip,notes\n";
    const rows = filtered
      .map((r) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const c: any = r.contact;
        const name = c
          ? `${c.first_name ?? ""} ${c.last_name ?? ""}`.trim() ||
            c.phone_number ||
            c.email ||
            r.contact_id
          : r.contact_id;
        return [
          name,
          r.channel,
          r.purpose,
          r.status,
          r.source ?? "",
          r.effective_at,
          r.expires_at ?? "",
          r.ip_address ?? "",
          (r.notes ?? "").replaceAll("\n", " "),
        ]
          .map((v) => `"${String(v).replaceAll('"', '""')}"`)
          .join(",");
      })
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `consent-records-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari berdasarkan kontak, telepon, email, atau sumber"
            className="pl-9"
          />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua status</SelectItem>
            <SelectItem value="opted_in">Menyetujui</SelectItem>
            <SelectItem value="opted_out">Menolak</SelectItem>
            <SelectItem value="pending">Menunggu</SelectItem>
            <SelectItem value="unsubscribed">Berhenti berlangganan</SelectItem>
          </SelectContent>
        </Select>
        <Select value={channel} onValueChange={setChannel}>
          <SelectTrigger className="w-[130px]">
            <SelectValue placeholder="Saluran" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua saluran</SelectItem>
            <SelectItem value="whatsapp">{CHANNEL_LABELS.whatsapp}</SelectItem>
            <SelectItem value="email">{CHANNEL_LABELS.email}</SelectItem>
            <SelectItem value="sms">{CHANNEL_LABELS.sms}</SelectItem>
            <SelectItem value="voice">{CHANNEL_LABELS.voice}</SelectItem>
            <SelectItem value="push">{CHANNEL_LABELS.push}</SelectItem>
          </SelectContent>
        </Select>
        <Select value={purpose} onValueChange={setPurpose}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Tujuan" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua tujuan</SelectItem>
            <SelectItem value="marketing">{PURPOSE_LABELS.marketing}</SelectItem>
            <SelectItem value="transactional">{PURPOSE_LABELS.transactional}</SelectItem>
            <SelectItem value="utility">{PURPOSE_LABELS.utility}</SelectItem>
            <SelectItem value="authentication">{PURPOSE_LABELS.authentication}</SelectItem>
            <SelectItem value="service">{PURPOSE_LABELS.service}</SelectItem>
          </SelectContent>
        </Select>
        <RecordConsentDialog />
        <Button variant="outline" size="sm" onClick={exportCsv}>
          <Download className="w-4 h-4 " />
          Ekspor CSV
        </Button>
      </div>

      {isLoading ? (
        <div className="text-sm text-muted-foreground">Memuat...</div>
      ) : filtered.length === 0 ? (
        <Card className="p-10 text-center border-dashed">
          <ShieldCheck className="w-8 h-8 mx-auto text-muted-foreground mb-3" />
          <div className="font-medium">Tidak ada catatan persetujuan yang cocok dengan filter.</div>
          <div className="text-sm text-muted-foreground mt-1">
            Persetujuan dicatat secara otomatis dari formulir, balasan, dan panggilan API.
          </div>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs  text-muted-foreground">
                <tr>
                  <th className="text-left px-4 py-2.5">Kontak</th>
                  <th className="text-left px-4 py-2.5">Saluran</th>
                  <th className="text-left px-4 py-2.5">Tujuan</th>
                  <th className="text-left px-4 py-2.5">Status</th>
                  <th className="text-left px-4 py-2.5">Sumber</th>
                  <th className="text-left px-4 py-2.5">Berlaku sejak</th>
                  <th className="text-left px-4 py-2.5">Kedaluwarsa</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((r) => {
                  const meta = STATUS_META[r.status] ?? STATUS_META.pending;
                  const Icon = meta.icon;
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  const c: any = r.contact;
                  const name = c
                    ? `${c.first_name ?? ""} ${c.last_name ?? ""}`.trim() ||
                      c.phone_number ||
                      c.email ||
                      "—"
                    : "—";
                  const expired = r.expires_at && new Date(r.expires_at) < new Date();
                  return (
                    <tr key={r.id} className="hover:bg-muted/20">
                      <td className="px-4 py-2.5">
                        <div className="font-medium">{name}</div>
                        {c?.phone_number ? (
                          <div className="text-xs text-muted-foreground">{c.phone_number}</div>
                        ) : null}
                      </td>
                      <td className="px-4 py-2.5">{CHANNEL_LABELS[r.channel] ?? r.channel}</td>
                      <td className="px-4 py-2.5">{PURPOSE_LABELS[r.purpose] ?? r.purpose}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-control text-xs ${meta.className}`}
                        >
                          <Icon className="w-3 h-3" />
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground">{r.source ?? "—"}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">
                        {fmtZoned(new Date(r.effective_at), { dateStyle: "medium" })}
                      </td>
                      <td className="px-4 py-2.5">
                        {r.expires_at ? (
                          <span className={expired ? "text-destructive" : "text-muted-foreground"}>
                            {fmtZoned(new Date(r.expires_at), { dateStyle: "medium" })}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {r.status === "pending" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              confirm.mutate(r.id, {
                                onSuccess: () => toast.success("Persetujuan ganda dikonfirmasi"),
                                onError: (e) => toast.error((e as Error).message),
                              })
                            }
                          >
                            Konfirmasi
                          </Button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

function RecordConsentDialog() {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    contact_id: "",
    channel: "whatsapp",
    purpose: "marketing",
    status: "opted_in" as ConsentStatus,
    source: "manual",
    notes: "",
    expires_at: "",
  });
  const mut = useRecordConsent();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="w-4 h-4 " />
          Catat persetujuan
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Catat persetujuan</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-muted-foreground">ID kontak</label>
            <Input
              value={form.contact_id}
              onChange={(e) => setForm({ ...form, contact_id: e.target.value })}
              placeholder="uuid"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-xs text-muted-foreground">Saluran</label>
              <Select value={form.channel} onValueChange={(v) => setForm({ ...form, channel: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="whatsapp">WhatsApp</SelectItem>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="sms">SMS</SelectItem>
                  <SelectItem value="voice">{CHANNEL_LABELS.voice}</SelectItem>
                  <SelectItem value="push">{CHANNEL_LABELS.push}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Tujuan</label>
              <Select value={form.purpose} onValueChange={(v) => setForm({ ...form, purpose: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="marketing">{PURPOSE_LABELS.marketing}</SelectItem>
                  <SelectItem value="transactional">{PURPOSE_LABELS.transactional}</SelectItem>
                  <SelectItem value="utility">{PURPOSE_LABELS.utility}</SelectItem>
                  <SelectItem value="authentication">{PURPOSE_LABELS.authentication}</SelectItem>
                  <SelectItem value="service">{PURPOSE_LABELS.service}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Status</label>
              <Select
                value={form.status}
                onValueChange={(v) => setForm({ ...form, status: v as ConsentStatus })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="opted_in">Menyetujui</SelectItem>
                  <SelectItem value="opted_out">Menolak</SelectItem>
                  <SelectItem value="pending">Menunggu (konfirmasi ganda)</SelectItem>
                  <SelectItem value="unsubscribed">Berhenti berlangganan</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-muted-foreground">Sumber</label>
              <Input
                value={form.source}
                onChange={(e) => setForm({ ...form, source: e.target.value })}
                placeholder="formulir-web, balasan-whatsapp, api"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Kedaluwarsa pada</label>
              <DatePicker
                value={fromDateString(form.expires_at)}
                onChange={(d) => setForm({ ...form, expires_at: toDateString(d) })}
              />
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Catatan</label>
            <Input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Konteks opsional / referensi bukti"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Batal
          </Button>
          <Button
            disabled={!form.contact_id || mut.isPending}
            onClick={() =>
              mut.mutate(
                {
                  contact_id: form.contact_id,
                  channel: form.channel,
                  purpose: form.purpose,
                  status: form.status,
                  source: form.source,
                  notes: form.notes || undefined,
                  expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
                },
                {
                  onSuccess: () => {
                    toast.success("Persetujuan berhasil dicatat");
                    setOpen(false);
                  },
                  onError: (e) => toast.error((e as Error).message),
                },
              )
            }
          >
            {mut.isPending ? "Menyimpan..." : "Simpan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* -------------------- Suppression / Blacklist -------------------- */

function SuppressionTab() {
  const fmtZoned = useZonedDateFormatter("id-ID");
  const { data, isLoading } = useSuppressionList();
  const record = useRecordConsent();
  return (
    <div className="space-y-4">
      <Card className="p-4 bg-destructive/5 border-destructive/20">
        <div className="flex items-start gap-3">
          <Ban className="w-5 h-5 text-destructive mt-0.5" />
          <div className="text-sm">
            <div className="font-medium">Daftar blokir</div>
            <div className="text-muted-foreground">
              Kontak dalam daftar ini diblokir agar tidak menerima pesan pemasaran. Sistem kampanye
              otomatis mengecualikan mereka saat mengirim pesan.
            </div>
          </div>
        </div>
      </Card>
      {isLoading ? (
        <div className="text-sm text-muted-foreground">Memuat...</div>
      ) : !data || data.length === 0 ? (
        <Card className="p-10 text-center border-dashed">
          <ShieldCheck className="w-8 h-8 mx-auto text-success mb-3" />
          <div className="font-medium">Tidak ada kontak yang diblokir</div>
          <div className="text-sm text-muted-foreground mt-1">
            Semua kontak dapat menerima pesan pemasaran.
          </div>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs  text-muted-foreground">
              <tr>
                <th className="text-left px-4 py-2.5">Kontak</th>
                <th className="text-left px-4 py-2.5">Saluran</th>
                <th className="text-left px-4 py-2.5">Alasan</th>
                <th className="text-left px-4 py-2.5">Sumber</th>
                <th className="text-left px-4 py-2.5">Sejak</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.map((r) => {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const c: any = r.contact;
                const name = c
                  ? `${c.first_name ?? ""} ${c.last_name ?? ""}`.trim() ||
                    c.phone_number ||
                    c.email ||
                    "—"
                  : "—";
                return (
                  <tr key={r.id} className="hover:bg-muted/20">
                    <td className="px-4 py-2.5">
                      <div className="font-medium">{name}</div>
                      {c?.phone_number ? (
                        <div className="text-xs text-muted-foreground">{c.phone_number}</div>
                      ) : null}
                    </td>
                    <td className="px-4 py-2.5">{CHANNEL_LABELS[r.channel] ?? r.channel}</td>
                    <td className="px-4 py-2.5">
                      <Badge variant="outline">{CONSENT_STATUS_LABELS[r.status] ?? r.status}</Badge>
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">{r.source ?? "—"}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {fmtZoned(new Date(r.effective_at), { dateStyle: "medium" })}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          record.mutate(
                            {
                              contact_id: r.contact_id,
                              channel: r.channel,
                              purpose: r.purpose,
                              status: "opted_in",
                              source: "manual-reinstate",
                            },
                            {
                              onSuccess: () => toast.success("Persetujuan berhasil dipulihkan"),
                              onError: (e) => toast.error((e as Error).message),
                            },
                          )
                        }
                      >
                        Pulihkan persetujuan
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

/* -------------------- Preferences -------------------- */

function PreferencesTab() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card className="p-5">
        <div className="font-medium mb-2">Pengaturan privasi bawaan</div>
        <div className="text-sm text-muted-foreground mb-4">
          Pengaturan dasar ini berlaku untuk setiap kontak baru sampai mereka menetapkan preferensi
          sendiri.
        </div>
        <PreferenceRow label="Wajibkan konfirmasi ganda untuk pemasaran" defaultOn />
        <PreferenceRow label="Patuhi balasan berhenti berlangganan (STOP, UNSUBSCRIBE)" defaultOn />
        <PreferenceRow label="Blokir pemasaran di luar jam kerja" defaultOn />
        <PreferenceRow label="Persetujuan kedaluwarsa setelah 24 bulan tidak aktif" />
      </Card>
      <Card className="p-5">
        <div className="font-medium mb-2">Preferensi komunikasi</div>
        <div className="text-sm text-muted-foreground mb-4">
          Tentukan tujuan komunikasi yang dapat digunakan melalui setiap saluran secara bawaan.
        </div>
        <PrefMatrix />
      </Card>
    </div>
  );
}

function PreferenceRow({ label, defaultOn }: { label: string; defaultOn?: boolean }) {
  const [on, setOn] = useState(!!defaultOn);
  return (
    <div className="flex items-center justify-between py-2 border-b border-border last:border-0">
      <div className="text-sm">{label}</div>
      <button
        onClick={() => setOn(!on)}
        className={`w-10 h-6 rounded-full transition-colors ${on ? "bg-primary" : "bg-muted"}`}
        aria-pressed={on}
      >
        <span
          className={`block w-5 h-5 rounded-full bg-background shadow transition-transform ${on ? "translate-x-4" : "translate-x-0.5"}`}
        />
      </button>
    </div>
  );
}

function PrefMatrix() {
  const purposes = [
    { value: "marketing", label: PURPOSE_LABELS.marketing },
    { value: "transactional", label: PURPOSE_LABELS.transactional },
    { value: "utility", label: PURPOSE_LABELS.utility },
    { value: "authentication", label: PURPOSE_LABELS.authentication },
  ];
  const channels = ["WhatsApp", "Email", "SMS"];
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-xs text-muted-foreground">
          <th className="text-left py-1"></th>
          {channels.map((c) => (
            <th key={c} className="text-center py-1">
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {purposes.map((p) => (
          <tr key={p.value} className="border-t border-border">
            <td className="py-2 pr-2">{p.label}</td>
            {channels.map((c) => (
              <td key={c} className="text-center py-2">
                <Checkbox
                  defaultChecked={p.value !== "marketing" || c === "WhatsApp"}
                  className="mx-auto"
                />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* -------------------- GDPR -------------------- */

function GdprTab() {
  const fmtZoned = useZonedDateFormatter("id-ID");
  const { data, isLoading } = useGdprRequests();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    subject_id: "",
    request_type: "export" as
      "export" | "erasure" | "restriction" | "rectification" | "portability",
    reason: "",
  });
  const create = useCreateGdprRequest();
  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <div className="text-sm text-muted-foreground">
          Lacak permintaan subjek data berdasarkan GDPR / CCPA. Batas waktu bawaan adalah 30 hari.
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="w-4 h-4 " />
              Permintaan baru
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Permintaan GDPR baru</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-muted-foreground">ID subjek (kontak)</label>
                <Input
                  value={form.subject_id}
                  onChange={(e) => setForm({ ...form, subject_id: e.target.value })}
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Jenis permintaan</label>
                <Select
                  value={form.request_type}
                  onValueChange={(v) =>
                    setForm({ ...form, request_type: v as typeof form.request_type })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="export">Ekspor data</SelectItem>
                    <SelectItem value="erasure">Penghapusan (hak untuk dilupakan)</SelectItem>
                    <SelectItem value="rectification">Perbaikan</SelectItem>
                    <SelectItem value="restriction">Pembatasan</SelectItem>
                    <SelectItem value="portability">Portabilitas</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Alasan</label>
                <Input
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Batal
              </Button>
              <Button
                disabled={!form.subject_id || create.isPending}
                onClick={() =>
                  create.mutate(
                    {
                      subject_type: "contact",
                      subject_id: form.subject_id,
                      request_type: form.request_type,
                      reason: form.reason,
                    },
                    {
                      onSuccess: () => {
                        toast.success("Permintaan GDPR berhasil dicatat");
                        setOpen(false);
                      },
                      onError: (e) => toast.error((e as Error).message),
                    },
                  )
                }
              >
                {create.isPending ? "Menyimpan..." : "Buat"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
      {isLoading ? (
        <div className="text-sm text-muted-foreground">Memuat...</div>
      ) : !data || data.length === 0 ? (
        <Card className="p-10 text-center border-dashed">
          <ShieldCheck className="w-8 h-8 mx-auto text-muted-foreground mb-3" />
          <div className="font-medium">Belum ada permintaan GDPR</div>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs  text-muted-foreground">
              <tr>
                <th className="text-left px-4 py-2.5">Jenis</th>
                <th className="text-left px-4 py-2.5">Subjek</th>
                <th className="text-left px-4 py-2.5">Status</th>
                <th className="text-left px-4 py-2.5">Diminta</th>
                <th className="text-left px-4 py-2.5">Tenggat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.map((r) => {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const row: any = r;
                const overdue = row.status !== "completed" && new Date(row.due_at) < new Date();
                return (
                  <tr key={row.id} className="hover:bg-muted/20">
                    <td className="px-4 py-2.5">
                      {GDPR_REQUEST_LABELS[row.request_type] ?? row.request_type}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {row.subject_identifier ?? row.subject_id}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge variant="outline">
                        {GDPR_STATUS_LABELS[row.status] ?? row.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {fmtZoned(new Date(row.requested_at), { dateStyle: "medium" })}
                    </td>
                    <td
                      className={`px-4 py-2.5 ${overdue ? "text-destructive" : "text-muted-foreground"}`}
                    >
                      {fmtZoned(new Date(row.due_at), { dateStyle: "medium" })}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

/* -------------------- Audit -------------------- */

function AuditTab() {
  const fmtZoned = useZonedDateFormatter("id-ID");
  const { data, isLoading } = useConsentAuditLogs();
  if (isLoading) return <div className="text-sm text-muted-foreground">Memuat log audit...</div>;
  if (!data || data.length === 0)
    return (
      <Card className="p-10 text-center border-dashed">
        <FileClock className="w-8 h-8 mx-auto text-muted-foreground mb-3" />
        <div className="font-medium">Belum ada aktivitas audit</div>
        <div className="text-sm text-muted-foreground mt-1">
          Setiap perubahan persetujuan, GDPR, dan kontak dicatat di sini untuk kepatuhan.
        </div>
      </Card>
    );
  return (
    <Card className="overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-muted/40 text-xs  text-muted-foreground">
          <tr>
            <th className="text-left px-4 py-2.5">Waktu</th>
            <th className="text-left px-4 py-2.5">Tindakan</th>
            <th className="text-left px-4 py-2.5">Sumber daya</th>
            <th className="text-left px-4 py-2.5">ID sumber daya</th>
            <th className="text-left px-4 py-2.5">Pelaku</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {data.map((row) => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const r: any = row;
            return (
              <tr key={r.id} className="hover:bg-muted/20">
                <td className="px-4 py-2.5 text-muted-foreground">
                  {fmtZoned(new Date(r.created_at), { dateStyle: "medium", timeStyle: "short" })}
                </td>
                <td className="px-4 py-2.5 capitalize">{r.action}</td>
                <td className="px-4 py-2.5 capitalize">{r.resource_type}</td>
                <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground truncate max-w-[220px]">
                  {r.resource_id}
                </td>
                <td className="px-4 py-2.5 text-muted-foreground truncate max-w-[180px]">
                  {r.actor_id ?? "sistem"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}
