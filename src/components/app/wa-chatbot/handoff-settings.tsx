import { useEffect, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  getWaHandoffOverview,
  updateWaHandoffSettings,
} from "@/lib/messaging/wa-handoff.functions";
import type { WaHandoffStrategy } from "@/lib/messaging/wa-handoff-config";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Users, Timer, Save, ShieldCheck, Clock } from "lucide-react";

const STRATEGY_HINT: Record<WaHandoffStrategy, string> = {
  round_robin:
    "Setiap pengalihan diberikan kepada agen yang paling lama menunggu sejak penugasan terakhir.",
  least_busy: "Memilih agen daring dengan jumlah percakapan aktif paling sedikit.",
  skill:
    "Hanya agen yang memiliki semua keahlian wajib yang memenuhi syarat; jika imbang, pilih agen dengan beban paling ringan.",
  auto: "Prioritaskan kecocokan keahlian, lalu agen dengan beban paling ringan, kemudian giliran bergilir.",
};

const STRATEGY_LABEL: Record<WaHandoffStrategy, string> = {
  round_robin: "Giliran bergilir",
  least_busy: "Beban paling ringan",
  skill: "Berdasarkan keahlian",
  auto: "Otomatis (keahlian → beban terendah)",
};

const PRESENCE_LABEL: Record<string, string> = {
  online: "Daring",
  offline: "Luring",
  away: "Tidak di tempat",
  busy: "Sibuk",
};

export function WaHandoffSettingsPanel({ workspaceId }: { workspaceId: string | null }) {
  const qc = useQueryClient();
  const fetchOverview = useServerFn(getWaHandoffOverview);
  const saveFn = useServerFn(updateWaHandoffSettings);

  const { data, isLoading } = useQuery({
    enabled: !!workspaceId,
    queryKey: ["wa-handoff-overview", workspaceId],
    queryFn: () => fetchOverview({ data: { workspaceId: workspaceId! } }),
    refetchInterval: 30_000,
  });

  const [form, setForm] = useState({
    enabled: true,
    strategy: "round_robin" as WaHandoffStrategy,
    requiredSkills: "",
    matchLanguage: true,
    respectMaxConcurrent: true,
    agentCooldownSeconds: 60,
    conversationCooldownSeconds: 300,
    pauseBotOnHandoff: true,
    queueWhenUnavailable: true,
    notifyMessage: "",
  });

  useEffect(() => {
    const s = data?.settings;
    if (!s) return;
    setForm({
      enabled: s.enabled,
      strategy: s.strategy,
      requiredSkills: (s.required_skills ?? []).join(", "),
      matchLanguage: s.match_language,
      respectMaxConcurrent: s.respect_max_concurrent,
      agentCooldownSeconds: s.agent_cooldown_seconds,
      conversationCooldownSeconds: s.conversation_cooldown_seconds,
      pauseBotOnHandoff: s.pause_bot_on_handoff,
      queueWhenUnavailable: s.queue_when_unavailable,
      notifyMessage: s.notify_message ?? "",
    });
  }, [data?.settings]);

  const save = useMutation({
    mutationFn: async () => {
      if (!workspaceId) throw new Error("No workspace selected");
      return saveFn({
        data: {
          workspaceId,
          enabled: form.enabled,
          strategy: form.strategy,
          requiredSkills: form.requiredSkills
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 20),
          matchLanguage: form.matchLanguage,
          respectMaxConcurrent: form.respectMaxConcurrent,
          agentCooldownSeconds: Math.max(
            0,
            Math.min(86400, Number(form.agentCooldownSeconds) || 0),
          ),
          conversationCooldownSeconds: Math.max(
            0,
            Math.min(86400, Number(form.conversationCooldownSeconds) || 0),
          ),
          pauseBotOnHandoff: form.pauseBotOnHandoff,
          queueWhenUnavailable: form.queueWhenUnavailable,
          notifyMessage: form.notifyMessage.trim() || null,
        },
      });
    },
    onSuccess: () => {
      toast.success("Pengaturan pengalihan berhasil disimpan");
      qc.invalidateQueries({ queryKey: ["wa-handoff-overview", workspaceId] });
    },
    onError: (e: unknown) =>
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan pengaturan pengalihan"),
  });

  const agents = data?.agents ?? [];
  const required = useMemo(
    () =>
      form.requiredSkills
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean),
    [form.requiredSkills],
  );

  const eligible = agents.filter((a) => {
    if (a.presence !== "online") return false;
    if (form.respectMaxConcurrent && a.currentLoad >= Math.max(1, a.maxConcurrent)) return false;
    if (!required.length) return true;
    const have = new Set(a.skills.map((s) => s.toLowerCase()));
    return required.every((s) => have.has(s));
  });

  if (!workspaceId) {
    return (
      <Card className="rounded">
        <CardContent className="p-6 text-sm text-muted-foreground">
          Pilih ruang kerja untuk mengatur pengalihan percakapan.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="rounded lg:col-span-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4" /> Pengalihan langsung ke agen
          </CardTitle>
          <CardDescription>
            Mengatur agen yang mengambil alih saat percakapan dialihkan ke operator.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center justify-between rounded border p-3">
            <div>
              <Label className="text-sm">Penugasan otomatis</Label>
              <p className="text-xs text-muted-foreground">
                Nonaktifkan agar percakapan tidak ditugaskan otomatis dan dapat diambil secara
                manual.
              </p>
            </div>
            <Switch
              checked={form.enabled}
              onCheckedChange={(v) => setForm((f) => ({ ...f, enabled: v }))}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Strategi</Label>
              <Select
                value={form.strategy}
                onValueChange={(v) => setForm((f) => ({ ...f, strategy: v as WaHandoffStrategy }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(STRATEGY_LABEL).map(([k, label]) => (
                    <SelectItem key={k} value={k}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">{STRATEGY_HINT[form.strategy]}</p>
            </div>
            <div className="space-y-1.5">
              <Label>Keahlian wajib</Label>
              <Input
                value={form.requiredSkills}
                placeholder="penagihan, bahasa-spanyol, tingkat-2"
                onChange={(e) => setForm((f) => ({ ...f, requiredSkills: e.target.value }))}
              />
              <p className="text-xs text-muted-foreground">
                Pisahkan dengan koma. Agen harus memiliki semua keahlian ini agar memenuhi syarat.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5">
                <Timer className="h-3.5 w-3.5" /> Jeda penugasan agen (detik)
              </Label>
              <Input
                type="number"
                min={0}
                max={86400}
                value={form.agentCooldownSeconds}
                onChange={(e) =>
                  setForm((f) => ({ ...f, agentCooldownSeconds: Number(e.target.value) }))
                }
              />
              <p className="text-xs text-muted-foreground">
                Lewati agen selama durasi ini setelah menerima percakapan. Jika semua agen masih
                dalam masa jeda, percakapan diberikan kepada agen yang paling lama tidak ditugaskan.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" /> Jeda pengalihan percakapan (detik)
              </Label>
              <Input
                type="number"
                min={0}
                max={86400}
                value={form.conversationCooldownSeconds}
                onChange={(e) =>
                  setForm((f) => ({ ...f, conversationCooldownSeconds: Number(e.target.value) }))
                }
              />
              <p className="text-xs text-muted-foreground">
                Mencegah percakapan yang sama dialihkan berulang kali saat pelanggan mengirim
                beberapa pesan.
              </p>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {[
              { key: "matchLanguage", label: "Prioritaskan agen yang menguasai bahasa terdeteksi" },
              { key: "respectMaxConcurrent", label: "Patuhi batas maksimum percakapan tiap agen" },
              { key: "pauseBotOnHandoff", label: "Jeda bot pada percakapan setelah dialihkan" },
              {
                key: "queueWhenUnavailable",
                label: "Antrekan percakapan saat tidak ada agen tersedia",
              },
            ].map((o) => (
              <label
                key={o.key}
                className="flex items-center justify-between gap-3 rounded border p-3 text-sm"
              >
                <span>{o.label}</span>
                <Switch
                  checked={form[o.key as keyof typeof form] as boolean}
                  onCheckedChange={(v) => setForm((f) => ({ ...f, [o.key]: v }))}
                />
              </label>
            ))}
          </div>

          <div className="space-y-1.5">
            <Label>Pesan untuk pelanggan (opsional)</Label>
            <Textarea
              rows={2}
              value={form.notifyMessage}
              placeholder="Anda akan terhubung dengan spesialis kami. Mohon tunggu sebentar."
              onChange={(e) => setForm((f) => ({ ...f, notifyMessage: e.target.value }))}
            />
          </div>

          <div className="flex justify-end">
            <Button onClick={() => save.mutate()} disabled={save.isPending} className="gap-1.5">
              <Save className="h-4 w-4" />
              {save.isPending ? "Menyimpan..." : "Simpan pengaturan"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-4 w-4" /> Daftar agen
          </CardTitle>
          <CardDescription>
            {eligible.length} dari {agents.length} agen memenuhi syarat saat ini
            {data?.waitingInQueue ? ` · ${data.waitingInQueue} menunggu dalam antrean` : ""}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {isLoading ? (
            <>
              <Skeleton className="h-14 w-full rounded" />
              <Skeleton className="h-14 w-full rounded" />
            </>
          ) : agents.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Belum ada data ketersediaan agen. Agen akan muncul di sini setelah mengatur status
              kehadirannya di kotak masuk.
            </p>
          ) : (
            agents.map((a) => {
              const isEligible = eligible.some((e) => e.userId === a.userId);
              return (
                <div key={a.userId} className="rounded border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium">{a.name}</span>
                    <Badge variant={isEligible ? "default" : "secondary"} className="rounded">
                      {PRESENCE_LABEL[a.presence] ?? a.presence}
                    </Badge>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span>
                      Beban {a.currentLoad}/{Math.max(1, a.maxConcurrent)}
                    </span>
                    {a.coolingDownFor > 0 && <span>Jeda {a.coolingDownFor} dtk</span>}
                    {a.languages.length > 0 && <span>{a.languages.join(", ")}</span>}
                  </div>
                  {a.skills.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {a.skills.slice(0, 6).map((s) => (
                        <Badge key={s} variant="outline" className="rounded text-[11px]">
                          {s}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
