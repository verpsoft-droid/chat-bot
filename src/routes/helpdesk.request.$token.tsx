import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { AlertTriangle, CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { loadPublicQrIntake, submitPublicQrIntake } from "@/lib/helpdesk/qr-intake.functions";

export const Route = createFileRoute("/helpdesk/request/$token")({
  head: () => ({
    meta: [
      { title: "Formulir permintaan · Helpdesk" },
      { name: "description", content: "Kirim permintaan bantuan ke unit helpdesk." },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: PublicHelpdeskRequestPage,
});

type RequestResult = {
  ticketNumber: number;
  firstResponseDueAt: string;
  resolutionDueAt: string;
};

function PublicHelpdeskRequestPage() {
  const { token } = Route.useParams();
  const loadFn = useServerFn(loadPublicQrIntake);
  const submitFn = useServerFn(submitPublicQrIntake);
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [summary, setSummary] = useState("");
  const [description, setDescription] = useState("");
  const [privacyAcknowledged, setPrivacyAcknowledged] = useState(false);
  const [website, setWebsite] = useState("");
  const [result, setResult] = useState<RequestResult | null>(null);
  const intake = useQuery({
    queryKey: ["public-helpdesk-qr", token],
    queryFn: () => loadFn({ data: { token } }),
    retry: false,
  });
  const submit = useMutation({
    mutationFn: () =>
      submitFn({
        data: {
          token,
          idempotencyKey,
          contactName,
          phone,
          summary,
          description,
          privacyAcknowledged: true,
          website,
        },
      }),
    onSuccess: (result) => {
      submit.reset();
      setResult(result);
    },
    onError: (error: Error) => toast.error(error.message),
  });
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!privacyAcknowledged) {
      toast.error("Setujui pemberitahuan privasi sebelum mengirim.");
      return;
    }
    submit.mutate();
  }

  return (
    <main className="min-h-screen bg-muted/30 px-4 py-10">
      <div className="mx-auto max-w-xl">
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Formulir permintaan helpdesk</CardTitle>
            {intake.data && (
              <p className="text-sm text-muted-foreground">Unit: {intake.data.departmentName}</p>
            )}
          </CardHeader>
          <CardContent>
            {intake.isLoading ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Memuat formulir…
              </p>
            ) : intake.isError || !intake.data ? (
              <div className="space-y-2 text-center">
                <AlertTriangle className="mx-auto h-8 w-8 text-muted-foreground" />
                <h1 className="font-medium">Tautan QR tidak tersedia</h1>
                <p className="text-sm text-muted-foreground">
                  Tautan mungkin sudah dinonaktifkan. Hubungi petugas unit untuk mendapatkan QR
                  baru.
                </p>
              </div>
            ) : result ? (
              <div className="space-y-5 text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
                <div>
                  <h1 className="text-lg font-semibold">Permintaan berhasil dikirim</h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Nomor tiket <span className="font-semibold">#{result.ticketNumber}</span> sudah
                    tersimpan. Simpan nomor ini untuk ditanyakan ke petugas.
                  </p>
                </div>
                <div className="rounded-control bg-muted p-4 text-left text-sm">
                  <p>
                    Batas respons awal:{" "}
                    <strong>{new Date(result.firstResponseDueAt).toLocaleString("id-ID")}</strong>
                  </p>
                  <p className="mt-2">
                    Batas penyelesaian:{" "}
                    <strong>{new Date(result.resolutionDueAt).toLocaleString("id-ID")}</strong>
                  </p>
                </div>
              </div>
            ) : (
              <form className="space-y-4" onSubmit={handleSubmit}>
                <div className="space-y-2">
                  <Label htmlFor="request-name">Nama</Label>
                  <Input
                    id="request-name"
                    autoComplete="name"
                    maxLength={120}
                    required
                    value={contactName}
                    onChange={(event) => setContactName(event.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="request-phone">Nomor telepon (format internasional)</Label>
                  <Input
                    id="request-phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="+6281234567890"
                    maxLength={24}
                    required
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="request-summary">Ringkasan</Label>
                  <Input
                    id="request-summary"
                    maxLength={150}
                    minLength={3}
                    required
                    value={summary}
                    onChange={(event) => setSummary(event.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="request-description">Jelaskan kebutuhan Anda</Label>
                  <Textarea
                    id="request-description"
                    rows={5}
                    maxLength={3000}
                    minLength={3}
                    required
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                  />
                </div>
                <div
                  className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden"
                  aria-hidden="true"
                >
                  <Label htmlFor="request-website">Website</Label>
                  <Input
                    id="request-website"
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(event) => setWebsite(event.target.value)}
                  />
                </div>
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={privacyAcknowledged}
                    onChange={(event) => setPrivacyAcknowledged(event.target.checked)}
                    required
                  />
                  <span>
                    Saya menyetujui data nama, nomor telepon, dan rincian permintaan digunakan oleh
                    unit helpdesk untuk menangani tiket ini.
                  </span>
                </label>
                <p className="flex items-start gap-2 text-xs text-muted-foreground">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                  Jangan sertakan kata sandi, kode verifikasi, atau informasi pembayaran.
                </p>
                <p className="flex items-start gap-2 text-xs text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  Untuk keadaan darurat yang mengancam keselamatan, hubungi layanan darurat
                  setempat; formulir ini tidak dipantau sebagai jalur darurat.
                </p>
                <Button className="w-full" type="submit" disabled={submit.isPending}>
                  {submit.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  Kirim permintaan
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
