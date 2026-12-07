import { Brand } from "@/components/brand";
import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ArrowLeft, CheckCircle2, AlertTriangle, XCircle, Info, RefreshCw } from "lucide-react";
import { getHelpdeskReadiness, type CheckStatus } from "@/lib/helpdesk/readiness.functions";
import { useZonedDateFormatter } from "@/hooks/use-timezone";

export const Route = createFileRoute("/_authenticated/helpdesk/readiness")({
  head: () => ({
    meta: [
      { title: "Kesiapan Helpdesk" },
      {
        name: "description",
        content:
          "Tinjauan kesiapan produksi untuk tiket, SLA, eskalasi, AI, basis pengetahuan, analitik, dan integrasi.",
      },
    ],
  }),
  component: ReadinessPage,
});

const ICONS: Record<CheckStatus, React.ReactNode> = {
  pass: <CheckCircle2 className="size-4 text-emerald-600" />,
  warn: <AlertTriangle className="size-4 text-amber-600" />,
  fail: <XCircle className="size-4 text-red-600" />,
  info: <Info className="size-4 text-sky-600" />,
};

const BADGE_VARIANT: Record<CheckStatus, "default" | "secondary" | "destructive" | "outline"> = {
  pass: "default",
  warn: "secondary",
  fail: "destructive",
  info: "outline",
};

const translateCategory = (category: string) => {
  const categories: Record<string, string> = {
    Tickets: "Tiket",
    CRM: "CRM",
    Omnichannel: "Omnichanel",
    SLA: "SLA",
    Escalations: "Eskalasi",
    AI: "AI",
    "Knowledge Base": "Basis Pengetahuan",
    Analytics: "Analitik",
    Satisfaction: "Kepuasan",
    Organization: "Organisasi",
    Security: "Keamanan",
    UX: "Pengalaman Pengguna",
  };
  return categories[category] ?? category;
};

const translateStatus = (status: CheckStatus) => {
  const statuses: Record<CheckStatus, string> = {
    pass: "lulus",
    warn: "peringatan",
    fail: "gagal",
    info: "informasi",
  };
  return statuses[status];
};

const readinessTranslations: Record<string, { label: string; detail: (detail: string) => string }> = {
  tickets_present: { label: "Volume tiket", detail: (d) => d.replace("tickets tracked", "tiket dilacak").replace("open", "terbuka") },
  ticket_categories: { label: "Kategori tiket dikonfigurasi", detail: (d) => d.replace("categories", "kategori").replace("enables classification and routing", "mengaktifkan klasifikasi dan perutean") },
  macros: { label: "Makro / balasan siap pakai", detail: (d) => d.replace("macros available for agents", "makro tersedia untuk agen") },
  crm_links: { label: "Tiket terhubung ke entitas CRM", detail: (d) => d.replace("CRM relationships", "hubungan CRM").replace("contacts, deals, orders, invoices", "kontak, penawaran, pesanan, faktur") },
  customer_history: { label: "Riwayat Pelanggan", detail: () => "Linimasa kontak terpadu ditampilkan pada setiap detail tiket" },
  omnichannel: { label: "Kotak masuk omnichanel", detail: (d) => d.replace("inboxes routing conversations into helpdesk tickets", "kotak masuk yang mengarahkan percakapan ke tiket helpdesk") },
  conversation_link: { label: "Kaitan Percakapan ↔ Tiket", detail: () => "Tiket memperluas tabel percakapan dan terhubung dua arah" },
  sla_policies: { label: "Kebijakan SLA ditetapkan", detail: (d) => d.replace("SLA policies configured", "kebijakan SLA dikonfigurasi") },
  sla_tracking: { label: "Pemantauan SLA aktif", detail: (d) => d.replace("tickets under SLA measurement", "tiket dalam pengukuran SLA") },
  business_hours: { label: "Jam kerja", detail: (d) => d.replace("schedules", "jadwal").replace("required for accurate SLA math", "diperlukan untuk perhitungan SLA yang akurat") },
  sla_breach_scanner: { label: "Pemindai pelanggaran otomatis", detail: () => "Pemindai pg_cron memeriksa kepatuhan SLA setiap 5 menit" },
  escalation_rules: { label: "Aturan eskalasi", detail: (d) => d.replace("rules configured", "aturan dikonfigurasi") },
  escalations_history: { label: "Aktivitas eskalasi", detail: (d) => d.replace("historical escalations recorded", "eskalasi historis tercatat") },
  ai_suggestions: { label: "Bantuan tiket AI", detail: (d) => d.replace("suggestions generated", "saran dibuat").replace("sentiment, intent, replies, KB matches", "sentimen, niat, balasan, dan kecocokan basis pengetahuan") },
  ai_provider: { label: "Mesin Penyedia AI Bersama", detail: () => "Abstraksi multi penyedia (OpenAI, Gemini, Claude) tanpa ketergantungan vendor" },
  kb_articles: { label: "Artikel basis pengetahuan diterbitkan", detail: (d) => d.replace("articles available for suggestions and self-service", "artikel tersedia untuk saran dan layanan mandiri") },
  kb_rag: { label: "Indeks vektor (pgvector)", detail: (d) => d.replace("embeddings powering semantic search", "embedding mendukung pencarian semantik") },
  analytics_realtime: { label: "Analitik waktu nyata", detail: () => "Supabase Realtime memperbarui dashboard saat tiket, SLA, atau CSAT berubah" },
  analytics_export: { label: "Ekspor CSV", detail: () => "Ekspor dengan sekali klik untuk setiap tab laporan" },
  csat_setup: { label: "CSAT / NPS / CES", detail: (d) => d.replace("surveys", "survei").replace("responses", "respons") },
  queues: { label: "Antrean & perutean", detail: (d) => d.replace("queues", "antrean").replace("agent skills", "keahlian agen").replace("round-robin / skill-based / VIP", "pembagian putaran / berbasis keahlian / VIP") },
  rls: { label: "Keamanan tingkat baris", detail: () => "Semua tabel helpdesk menerapkan kebijakan RLS berdasarkan ruang kerja" },
  server_fns: { label: "Fungsi server terautentikasi", detail: () => "Semua perubahan dilakukan melalui middleware requireSupabaseAuth" },
  audit: { label: "Jejak audit", detail: () => "ticket_activity mencatat setiap perubahan status dan penugasan" },
  responsive: { label: "Tata letak responsif", detail: () => "Daftar, detail, dan analitik tiket menyesuaikan dari layar 320px hingga desktop" },
  a11y: { label: "Primitif aksesibilitas", detail: () => "Dialog Radix, aria-label pada tombol ikon, dan landmark semantik" },
};

function ReadinessPage() {
  const fmtZoned = useZonedDateFormatter();
  const run = useServerFn(getHelpdeskReadiness);
  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["helpdesk-readiness"],
    queryFn: () => run({}),
  });

  const categories = data ? Object.entries(data.by_category) : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link to="/helpdesk">
            <ArrowLeft className="mr-1 size-4" />
            Kembali
          </Link>
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-semibold">Kesiapan Produksi Helpdesk</h1>
          <p className="text-sm text-muted-foreground">
            Tinjauan menyeluruh untuk tiket, CRM, omnichanel, SLA, eskalasi, AI, basis pengetahuan,
            analitik, keamanan, dan pengalaman pengguna.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          disabled={isFetching}
          aria-label="Re-scan"
        >
          <RefreshCw className={`mr-1 size-4 ${isFetching ? "animate-spin" : ""}`} />
          Pindai ulang
        </Button>
      </div>

      {isLoading && <div className="py-16 text-center text-muted-foreground">Menjalankan pemeriksaan</div>}

      {data && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Skor keseluruhan</CardTitle>
              <CardDescription>
                {data.checks.length} pemeriksaan • pemindaian terakhir{" "}
                {fmtZoned(new Date(data.generated_at), { timeStyle: "short" })}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-baseline gap-3">
                <span className="text-5xl font-semibold ">{data.score}</span>
                <span className="text-muted-foreground">/ 100</span>
              </div>
              <Progress value={data.score} />
              <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                {categories.map(([name, s]) => (
                  <span key={name} className="flex items-center gap-1.5">
                    <strong className="text-foreground">{translateCategory(name)}:</strong>
                    {s.pass > 0 && <Badge variant="default">{s.pass} lulus</Badge>}
                    {s.warn > 0 && <Badge variant="secondary">{s.warn} peringatan</Badge>}
                    {s.fail > 0 && <Badge variant="destructive">{s.fail} gagal</Badge>}
                    {s.info > 0 && <Badge variant="outline">{s.info} informasi</Badge>}
                  </span>
                ))}
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {categories.map(([category]) => {
              const items = data.checks.filter((c) => c.category === category);
              return (
                <Card key={category}>
                  <CardHeader>
                    <CardTitle className="text-base">{translateCategory(category)}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {items.map((c) => (
                      <div key={c.id} className="flex items-start gap-2 rounded-control border p-3">
                        <div className="mt-0.5">{ICONS[c.status]}</div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium">
                              {readinessTranslations[c.id]?.label ?? c.label}
                            </span>
                            <Badge variant={BADGE_VARIANT[c.status]} className="capitalize">
                              {translateStatus(c.status)}
                            </Badge>
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {readinessTranslations[c.id]?.detail(c.detail) ?? c.detail}
                          </p>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Integrasi</CardTitle>
              <CardDescription>
                Tautan terverifikasi ke bagian lain dari <Brand />.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Link to="/customers" className="rounded-control border p-3 hover:bg-muted">
                <div className="text-sm font-medium">CRM</div>
                <div className="text-xs text-muted-foreground">Kontak & penawaran</div>
              </Link>
              <Link to="/inbox" className="rounded-control border p-3 hover:bg-muted">
                <div className="text-sm font-medium">Kotak Masuk Omnichanel</div>
                <div className="text-xs text-muted-foreground">Linimasa terpadu</div>
              </Link>
              <Link to="/knowledge" className="rounded-control border p-3 hover:bg-muted">
                <div className="text-sm font-medium">Basis Pengetahuan</div>
                <div className="text-xs text-muted-foreground">Saran RAG</div>
              </Link>
              <Link to="/automations" className="rounded-control border p-3 hover:bg-muted">
                <div className="text-sm font-medium">Alur Kerja</div>
                <div className="text-xs text-muted-foreground">Eskalasi & otomasi</div>
              </Link>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
