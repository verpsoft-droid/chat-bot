/**
 * Social Studio channel surfaces: guided per-platform setup screens, a channel
 * health panel and an Instagram-style feed preview.
 *
 * Setup is a two-step flow (pick platform → follow that platform's checklist)
 * and finishes with a live connection test so a channel is only marked
 * connected once the platform actually answers with the stored token.
 */
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  ExternalLink,
  Instagram,
  CalendarClock,
  ShieldCheck,
  Plug,
  Copy,
} from "lucide-react";
import {
  PLATFORM_LABELS,
  PLATFORM_SETUP,
  SOCIAL_POST_STATUS_LABELS,
  SOCIAL_TARGET_STATUS_LABELS,
  useSaveSocialChannel,
  type SocialPlatform,
  type SocialChannel,
  type SocialPost,
} from "@/hooks/use-social-publishing";
import { verifySocialChannel } from "@/lib/social/verify.functions";
import { startMetaConnect } from "@/lib/social/meta-oauth.functions";
import { startSocialConnect } from "@/lib/social/oauth.functions";
import { useCurrentWorkspace } from "@/hooks/use-workspace";
import { useZonedDateFormatter } from "@/hooks/use-timezone";
import { useBrandName } from "@/hooks/use-brand-name";

/** Ordered, copy-paste friendly instructions per platform. */
const PLATFORM_STEPS: Record<SocialPlatform, string[]> = {
  facebook: [
    "Buka Meta for Developers, lalu buat atau pilih aplikasi dengan produk Pages API.",
    "Berikan pages_show_list, pages_manage_posts, dan pages_read_engagement kepada pengguna Anda.",
    "Tukar token pengguna dengan token akses Halaman jangka panjang untuk Halaman tujuan publikasi.",
    "Salin ID Halaman dari bagian Tentang pada Halaman, lalu tempel kedua nilai di bawah.",
  ],
  instagram: [
    "Ubah akun Instagram menjadi akun Bisnis atau Kreator, lalu hubungkan ke Halaman Facebook.",
    "Di aplikasi Meta, tambahkan produk Instagram Graph API dan minta instagram_content_publish.",
    "Dapatkan ID pengguna IG melalui /{page-id}?fields=instagram_business_account.",
    "Tempel ID pengguna IG dan token akses Halaman jangka panjang di bawah.",
  ],
  linkedin: [
    "Buat aplikasi developer LinkedIn dan hubungkan dengan Halaman perusahaan Anda.",
    "Minta Community Management API dengan cakupan w_organization_social.",
    "Selesaikan proses OAuth 2.0, lalu salin token akses anggota.",
    "Tempel URN organisasi (urn:li:organization:1234567) dan token di bawah.",
  ],
  x: [
    "Buat proyek dan aplikasi di portal developer X dengan izin Baca dan Tulis.",
    "Aktifkan OAuth 2.0 dengan cakupan tweet.write, users.read, dan offline.access.",
    "Jalankan proses OAuth, lalu salin token akses pengguna (bukan token bearer khusus aplikasi).",
    "Tempel token di bawah; ID pengguna bersifat opsional dan hanya digunakan untuk tautan permanen.",
  ],
  tiktok: [
    'Pilih "Lanjutkan dengan TikTok" dan setujui cakupan izin yang diminta.',
    "{brand} menyimpan open_id, token akses, dan token refresh untuk Anda — tidak ada yang perlu ditempel.",
    "Jika izin video.publish tidak diberikan, kanal tetap terhubung untuk identitas, tetapi publikasi tidak tersedia hingga Anda menghubungkan kembali dan menyetujuinya.",
  ],
  youtube: [
    "Buat proyek Google Cloud dan aktifkan YouTube Data API v3.",
    "Buat kredensial klien OAuth dan minta cakupan youtube.upload.",
    "Jalankan proses persetujuan dengan akun pemilik kanal, lalu salin token akses.",
    "Tempel token di bawah; ID kanal bersifat opsional dan hanya digunakan untuk tampilan.",
  ],
  threads: [
    'Di dasbor aplikasi Meta, tambahkan kasus penggunaan "Threads API" dan aktifkan Threads untuk akun.',
    "Minta cakupan threads_basic dan threads_content_publish (tambahkan threads_manage_replies untuk komentar pertama).",
    "Arahkan pengguna ke https://threads.net/oauth/authorize?client_id=&redirect_uri=&scope=threads_basic,threads_content_publish&response_type=code",
    "Tukar kode melalui POST https://graph.threads.net/oauth/access_token, lalu perpanjang melalui GET https://graph.threads.net/access_token?grant_type=th_exchange_token (token berlaku 60 hari).",
    "Dapatkan ID pengguna Threads melalui GET https://graph.threads.net/v1.0/me?fields=id,username, lalu tempel kedua nilai di bawah.",
  ],
};

/** Exact scopes + API endpoints the scheduler uses, shown on the setup screen. */
const PLATFORM_API: Record<SocialPlatform, { scopes: string[]; endpoints: string[] }> = {
  facebook: {
    scopes: ["pages_show_list", "pages_manage_posts", "pages_read_engagement"],
    endpoints: [
      "POST graph.facebook.com/v21.0/{page-id}/feed",
      "POST /{page-id}/photos · /{page-id}/videos",
    ],
  },
  instagram: {
    scopes: ["instagram_basic", "instagram_content_publish", "pages_show_list"],
    endpoints: [
      "POST graph.facebook.com/v21.0/{ig-user-id}/media",
      "POST /{ig-user-id}/media_publish",
    ],
  },
  linkedin: {
    scopes: ["w_organization_social", "r_organization_social"],
    endpoints: ["POST api.linkedin.com/rest/posts"],
  },
  x: {
    scopes: ["tweet.write", "tweet.read", "users.read", "offline.access"],
    endpoints: ["POST api.twitter.com/2/tweets", "GET /2/users/me"],
  },
  tiktok: {
    scopes: ["video.publish", "user.info.basic"],
    endpoints: ["POST open.tiktokapis.com/v2/post/publish/video/init/", "GET /v2/user/info/"],
  },
  youtube: {
    scopes: ["https://www.googleapis.com/auth/youtube.upload"],
    endpoints: ["POST youtube.googleapis.com/upload/youtube/v3/videos"],
  },
  threads: {
    scopes: ["threads_basic", "threads_content_publish", "threads_manage_replies (optional)"],
    endpoints: [
      "POST graph.threads.net/v1.0/{threads-user-id}/threads",
      "POST graph.threads.net/v1.0/{threads-user-id}/threads_publish",
      "GET graph.threads.net/v1.0/me?fields=id,username (connection test)",
    ],
  },
};

export interface ChannelDraft {
  id?: string;
  platform: SocialPlatform;
  name: string;
  external_id: string;
  username: string;
  access_token: string;
}

export const emptyChannelDraft: ChannelDraft = {
  platform: "facebook",
  name: "",
  external_id: "",
  username: "",
  access_token: "",
};

/** Guided per-platform connection screens. */
export function ChannelSetupDialog({
  open,
  onOpenChange,
  initial,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initial: ChannelDraft | null;
}) {
  const brandName = useBrandName();
  const saveChannel = useSaveSocialChannel();
  const verify = useServerFn(verifySocialChannel);
  const [draft, setDraft] = useState<ChannelDraft>(initial ?? emptyChannelDraft);
  const [step, setStep] = useState<"platform" | "form">(initial?.id ? "form" : "platform");
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDraft(initial ?? emptyChannelDraft);
    setStep(initial?.id ? "form" : "platform");
  }, [open, initial]);

  const setup = PLATFORM_SETUP[draft.platform];
  const { active: workspace } = useCurrentWorkspace();
  const metaConnect = useServerFn(startMetaConnect);
  const socialConnect = useServerFn(startSocialConnect);
  const [metaBusy, setMetaBusy] = useState(false);
  const busy = saveChannel.isPending || testing || metaBusy;
  const supportsMetaLogin = draft.platform === "facebook" || draft.platform === "instagram";
  const supportsOwnLogin =
    draft.platform === "x" ||
    draft.platform === "threads" ||
    draft.platform === "tiktok" ||
    draft.platform === "linkedin" ||
    draft.platform === "youtube";
  // TikTok's and LinkedIn's manual paste forms are retired now that real OAuth exists for
  // them — these are the platforms with no fallback text entry, unlike X/Threads which
  // still allow one.
  const isOAuthOnly = draft.platform === "tiktok" || draft.platform === "linkedin";
  const loginLabel =
    draft.platform === "x"
      ? "Lanjutkan dengan X"
      : draft.platform === "threads"
        ? "Lanjutkan dengan Threads"
        : draft.platform === "tiktok"
          ? "Lanjutkan dengan TikTok"
          : draft.platform === "linkedin"
            ? "Lanjutkan dengan LinkedIn"
            : draft.platform === "youtube"
              ? "Lanjutkan dengan Google"
              : draft.platform === "instagram"
                ? "Hubungkan Instagram"
                : "Lanjutkan dengan Facebook";

  const connectWithMeta = async () => {
    if (!workspace?.id) return;
    setMetaBusy(true);
    try {
      const res = await metaConnect({
        data: {
          workspaceId: workspace.id,
          origin: window.location.origin,
          returnTo: "/social",
          target: draft.platform === "instagram" ? "instagram" : "facebook",
        },
      });
      window.location.href = res.url;
    } catch (e) {
      setMetaBusy(false);
      toast.error(
        e instanceof Error
          ? e.message
          : `Tidak dapat memulai proses masuk ${draft.platform === "instagram" ? "Instagram" : "Facebook"}`,
      );
    }
  };

  const connectWithProvider = async () => {
    if (!workspace?.id || !supportsOwnLogin) return;
    setMetaBusy(true);
    try {
      const res = await socialConnect({
        data: {
          platform: draft.platform as "x" | "threads" | "tiktok" | "linkedin" | "youtube",
          workspaceId: workspace.id,
          origin: window.location.origin,
          returnTo: "/social",
        },
      });
      window.location.href = res.url;
    } catch (e) {
      setMetaBusy(false);
      toast.error(
        e instanceof Error
          ? e.message
          : `Tidak dapat memulai proses masuk ${PLATFORM_LABELS[draft.platform]}`,
      );
    }
  };

  const saveAndVerify = async (runTest: boolean) => {
    try {
      const id = await saveChannel.mutateAsync(draft);
      setDraft((d) => ({ ...d, id, access_token: "" }));
      if (!runTest) {
        toast.success(initial?.id ? "Kanal diperbarui" : "Kanal terhubung");
        onOpenChange(false);
        return;
      }
      setTesting(true);
      const res = await verify({ data: { channelId: id } });
      if (res.ok) {
        toast.success(`Terhubung${res.name ? ` ke ${res.name}` : ""}`);
        onOpenChange(false);
      } else {
        toast.error(res.error ?? "Platform menolak token ini");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan kanal");
    } finally {
      setTesting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!busy) onOpenChange(v);
      }}
    >
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {step === "platform"
              ? "Hubungkan kanal"
              : `${initial?.id ? "Ubah" : "Hubungkan"} ${PLATFORM_LABELS[draft.platform]}`}
          </DialogTitle>
          <DialogDescription>
            {step === "platform"
              ? "Pilih platform tujuan publikasi. Setiap platform memiliki panduan penyiapan sendiri."
              : "Ikuti langkah-langkahnya, masukkan kredensial, lalu uji koneksi."}
          </DialogDescription>
        </DialogHeader>

        {step === "platform" ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {(Object.keys(PLATFORM_LABELS) as SocialPlatform[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setDraft((d) => ({ ...d, platform: p }));
                  setStep("form");
                }}
                className="rounded-control border p-3 text-left transition-colors hover:bg-muted cursor-pointer"
              >
                <div className="flex items-center gap-2 font-medium">
                  <Plug className="h-4 w-4" />
                  {PLATFORM_LABELS[p]}
                </div>
                <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                  {PLATFORM_SETUP[p].tokenHint}
                </p>
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            {supportsMetaLogin && (
              <div className="rounded-control border p-3">
                <p className="text-sm font-medium">Hubungkan dengan Facebook</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Masuk dengan Meta dan pilih Halaman Anda — {brandName} akan menyimpan token
                  Halaman (serta akun Instagram yang terhubung), jadi Anda tidak perlu menempelkan
                  apa pun di bawah.
                </p>
                <Button
                  className="mt-3 w-full"
                  onClick={connectWithMeta}
                  disabled={busy || !workspace?.id}
                >
                  {metaBusy ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Plug className="h-4 w-4 mr-2" />
                  )}
                  Lanjutkan dengan Facebook
                </Button>
                <p className="mt-2 text-center text-xs text-muted-foreground">
                  atau tempel token secara manual
                </p>
              </div>
            )}
            {supportsOwnLogin && (
              <div className="rounded-control border p-3">
                <p className="text-sm font-medium">
                  Hubungkan dengan {PLATFORM_LABELS[draft.platform]}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Masuk dengan {PLATFORM_LABELS[draft.platform]} dan setujui cakupan izin publikasi
                  —{brandName} akan menyimpan token akses untuk Anda, jadi Anda tidak perlu
                  menempelkan apa pun di bawah.
                </p>
                {/* Providers reject a login whose redirect_uri is not registered exactly,
                    so show the value to paste into the developer console. No secrets here. */}
                <Label className="mt-3 block text-xs">
                  URI pengalihan (tambahkan di konsol developer {PLATFORM_LABELS[draft.platform]})
                </Label>
                <div className="mt-1 flex items-center gap-2 rounded-control border bg-muted/40 p-2">
                  <code className="flex-1 truncate text-xs">{`${window.location.origin}/api/public/social/${draft.platform}-callback`}</code>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label="Salin URI pengalihan"
                    onClick={() => {
                      void navigator.clipboard
                        .writeText(
                          `${window.location.origin}/api/public/social/${draft.platform}-callback`,
                        )
                        .then(() => toast.success("URI pengalihan disalin"))
                        .catch(() =>
                          toast.error("Tidak dapat menyalin. Pilih teks lalu salin secara manual."),
                        );
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <Button
                  className="mt-3 w-full"
                  onClick={connectWithProvider}
                  disabled={busy || !workspace?.id}
                >
                  {metaBusy ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Plug className="h-4 w-4 mr-2" />
                  )}
                  {loginLabel}
                </Button>
                {!isOAuthOnly && (
                  <p className="mt-2 text-center text-xs text-muted-foreground">
                    atau tempel token secara manual
                  </p>
                )}
              </div>
            )}

            {!isOAuthOnly && (
              <ol className="space-y-2 rounded-control border bg-muted/30 p-3 text-xs">
                {PLATFORM_STEPS[draft.platform].map((s, i) => (
                  <li key={s} className="flex gap-2">
                    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-background text-[11px] font-semibold">
                      {i + 1}
                    </span>
                    <span className="text-muted-foreground">
                      {s.replaceAll("{brand}", brandName)}
                    </span>
                  </li>
                ))}
                <li>
                  <a
                    className="inline-flex items-center gap-1 underline"
                    href={setup.docsUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Panduan penyiapan resmi <ExternalLink className="h-3 w-3" />
                  </a>
                </li>
              </ol>
            )}

            <div className="grid gap-3 rounded-control border p-3 text-xs sm:grid-cols-2">
              <div>
                <p className="mb-1 font-medium">Cakupan izin wajib</p>
                <ul className="space-y-0.5 text-muted-foreground">
                  {PLATFORM_API[draft.platform].scopes.map((sc) => (
                    <li key={sc}>
                      <code className="rounded bg-muted px-1 py-0.5">{sc}</code>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="mb-1 font-medium">Endpoint yang digunakan</p>
                <ul className="space-y-0.5 break-all text-muted-foreground">
                  {PLATFORM_API[draft.platform].endpoints.map((ep) => (
                    <li key={ep}>{ep}</li>
                  ))}
                </ul>
              </div>
            </div>

            {!isOAuthOnly && (
              <>
                <div className="space-y-1.5">
                  <Label>Nama tampilan</Label>
                  <Input
                    value={draft.name}
                    disabled={busy}
                    placeholder={`Contoh: ${brandName} Resmi`}
                    onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{setup.idLabel}</Label>
                  <Input
                    value={draft.external_id}
                    disabled={busy}
                    onChange={(e) => setDraft((d) => ({ ...d, external_id: e.target.value }))}
                  />
                  <p className="text-xs text-muted-foreground">{setup.idHint}</p>
                </div>
                <div className="space-y-1.5">
                  <Label>Nama pengguna (opsional)</Label>
                  <Input
                    value={draft.username}
                    disabled={busy}
                    onChange={(e) => setDraft((d) => ({ ...d, username: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>
                    Token akses
                    {initial?.id ? " (kosongkan untuk tetap memakai token saat ini)" : ""}
                  </Label>
                  <Input
                    type="password"
                    value={draft.access_token}
                    disabled={busy}
                    onChange={(e) => setDraft((d) => ({ ...d, access_token: e.target.value }))}
                  />
                  <p className="text-xs text-muted-foreground">{setup.tokenHint}</p>
                  <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <ShieldCheck className="h-3 w-3" /> Disimpan secara terenkripsi dan hanya dibaca
                    di sisi server oleh penjadwal.
                  </p>
                </div>
              </>
            )}
          </div>
        )}

        <DialogFooter className="flex-wrap gap-2">
          {step === "form" && !initial?.id && (
            <Button variant="ghost" onClick={() => setStep("platform")} disabled={busy}>
              <ArrowLeft className="h-4 w-4 " />
              Kembali
            </Button>
          )}
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Batal
          </Button>
          {step === "form" && !isOAuthOnly && (
            <>
              <Button
                variant="secondary"
                onClick={() => saveAndVerify(false)}
                disabled={busy || !draft.name.trim()}
              >
                {saveChannel.isPending && !testing && (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                )}
                Simpan saja
              </Button>
              <Button onClick={() => saveAndVerify(true)} disabled={busy || !draft.name.trim()}>
                {busy ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                )}
                Simpan &amp; uji koneksi
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface Health {
  channel: SocialChannel;
  lastPublish: string | null;
  nextScheduled: string | null;
  queued: number;
  error: string | null;
}

function buildHealth(channels: SocialChannel[], posts: SocialPost[]): Health[] {
  return channels.map((channel) => {
    let lastPublish: string | null = null;
    let nextScheduled: string | null = null;
    let queued = 0;
    let error: string | null = null;
    for (const post of posts) {
      for (const t of post.social_post_targets ?? []) {
        if (t.channel_id !== channel.id) continue;
        if (t.published_at && (!lastPublish || t.published_at > lastPublish))
          lastPublish = t.published_at;
        if (t.error) error = t.error;
        if ((post.status === "scheduled" || post.status === "publishing") && post.scheduled_at) {
          queued++;
          if (!nextScheduled || post.scheduled_at < nextScheduled)
            nextScheduled = post.scheduled_at;
        }
      }
    }
    const meta = channel.metadata as { last_error?: string } | null;
    return {
      channel,
      lastPublish,
      nextScheduled,
      queued,
      error: error ?? meta?.last_error ?? null,
    };
  });
}

/** Per-channel health: last publish, next scheduled time and platform errors. */
export function ChannelHealthPanel({
  channels,
  posts,
  onFix,
}: {
  channels: SocialChannel[];
  posts: SocialPost[];
  onFix: (c: SocialChannel) => void;
}) {
  const verify = useServerFn(verifySocialChannel);
  const [testingId, setTestingId] = useState<string | null>(null);
  const rows = useMemo(() => buildHealth(channels, posts), [channels, posts]);
  const formatZoned = useZonedDateFormatter("id-ID");

  const runTest = async (c: SocialChannel) => {
    setTestingId(c.id);
    try {
      const res = await verify({ data: { channelId: c.id } });
      if (res.ok) toast.success(`${c.name} berfungsi dengan baik`);
      else toast.error(`${c.name}: ${res.error ?? "koneksi gagal"}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Pemeriksaan koneksi gagal");
    } finally {
      setTestingId(null);
    }
  };

  if (!channels.length) return null;

  return (
    <Card className="p-4 space-y-3">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-muted-foreground" />
        <h3 className="text-sm font-semibold">Status kanal</h3>
      </div>
      <div className="grid gap-2 md:grid-cols-2">
        {rows.map(({ channel, lastPublish, nextScheduled, queued, error }) => {
          const expired =
            channel.token_expires_at && new Date(channel.token_expires_at) < new Date();
          const bad =
            error || expired || channel.status === "error" || channel.status === "expired";
          return (
            <div key={channel.id} className="rounded-control border p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{channel.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {PLATFORM_LABELS[channel.platform]}
                  </div>
                </div>
                <Badge variant="outline" className={bad ? "text-destructive" : "text-emerald-600"}>
                  {bad ? (
                    <AlertTriangle className="h-3 w-3 " />
                  ) : (
                    <CheckCircle2 className="h-3 w-3 " />
                  )}
                  {bad ? "Perlu perhatian" : "Berfungsi"}
                </Badge>
              </div>
              <dl className="grid grid-cols-2 gap-1 text-xs text-muted-foreground">
                <div>
                  <dt className="inline">Publikasi terakhir: </dt>
                  <dd className="inline text-foreground">
                    {lastPublish
                      ? formatZoned(new Date(lastPublish), {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="inline">Jadwal berikutnya: </dt>
                  <dd className="inline text-foreground">
                    {nextScheduled
                      ? formatZoned(new Date(nextScheduled), {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="inline">Dalam antrean: </dt>
                  <dd className="inline text-foreground">{queued}</dd>
                </div>
                <div>
                  <dt className="inline">Token: </dt>
                  <dd className="inline text-foreground">
                    {channel.token_expires_at
                      ? formatZoned(new Date(channel.token_expires_at), { dateStyle: "medium" })
                      : "tidak ada tanggal kedaluwarsa"}
                  </dd>
                </div>
              </dl>
              {error && <p className="text-xs text-destructive break-words">{error}</p>}
              <div className="flex gap-2 pt-1">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={testingId === channel.id}
                  onClick={() => runTest(channel)}
                >
                  {testingId === channel.id ? (
                    <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5 " />
                  )}
                  Uji koneksi
                </Button>
                <Button size="sm" variant="ghost" onClick={() => onFix(channel)}>
                  Hubungkan ulang
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/** Instagram-style grid of everything targeted at an Instagram channel. */
export function InstagramFeed({
  channels,
  posts,
  onOpenPost,
}: {
  channels: SocialChannel[];
  posts: SocialPost[];
  onOpenPost: (p: SocialPost) => void;
}) {
  const igChannels = channels.filter((c) => c.platform === "instagram");
  const [selected, setSelected] = useState<string>("all");
  const formatZoned = useZonedDateFormatter("id-ID");
  const feed = useMemo(() => {
    const ids = new Set(
      igChannels.filter((c) => selected === "all" || c.id === selected).map((c) => c.id),
    );
    return posts
      .filter((p) => (p.social_post_targets ?? []).some((t) => ids.has(t.channel_id)))
      .sort(
        (a, b) =>
          new Date(b.scheduled_at ?? b.published_at ?? b.created_at).getTime() -
          new Date(a.scheduled_at ?? a.published_at ?? a.created_at).getTime(),
      );
  }, [posts, igChannels, selected]);

  if (!igChannels.length)
    return (
      <Card className="p-10 text-center space-y-2">
        <Instagram className="h-8 w-8 mx-auto text-muted-foreground" />
        <p className="font-medium">Belum ada kanal Instagram yang terhubung</p>
        <p className="text-sm text-muted-foreground">
          Hubungkan akun Bisnis Instagram untuk melihat feed-nya di sini.
        </p>
      </Card>
    );

  return (
    <div className="space-y-3">
      {igChannels.length > 1 && (
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={selected === "all" ? "default" : "outline"}
            onClick={() => setSelected("all")}
          >
            Semua akun
          </Button>
          {igChannels.map((c) => (
            <Button
              key={c.id}
              size="sm"
              variant={selected === c.id ? "default" : "outline"}
              onClick={() => setSelected(c.id)}
            >
              {c.name}
            </Button>
          ))}
        </div>
      )}
      {!feed.length ? (
        <Card className="p-10 text-center text-muted-foreground">
          Belum ada postingan Instagram dalam antrean.
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {feed.map((p) => {
            const target = (p.social_post_targets ?? []).find((t) =>
              igChannels.some((c) => c.id === t.channel_id),
            );
            const when = p.published_at ?? p.scheduled_at;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onOpenPost(p)}
                className="group relative aspect-square overflow-hidden rounded-control border text-left"
              >
                {p.media_urls?.[0] ? (
                  <img
                    src={p.media_urls[0]}
                    alt={
                      p.caption
                        ? `Postingan Instagram: ${p.caption.slice(0, 60)}`
                        : "Pratinjau postingan Instagram"
                    }
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-muted p-3 text-center text-xs text-muted-foreground line-clamp-6">
                    {p.caption || "Tanpa media"}
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 space-y-1 bg-gradient-to-t from-black/70 to-transparent p-2">
                  <div className="flex items-center gap-1 text-[11px] text-white/90">
                    <CalendarClock className="h-3 w-3" />
                    {when
                      ? formatZoned(new Date(when), {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "Draf"}
                  </div>
                  <Badge variant="secondary" className="text-[11px]">
                    {target
                      ? (SOCIAL_TARGET_STATUS_LABELS[target.status] ?? target.status)
                      : SOCIAL_POST_STATUS_LABELS[p.status]}
                  </Badge>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
