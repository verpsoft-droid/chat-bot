import { useEffect, useState } from "react";
import {
  useDripSequence,
  useSaveDripSequence,
  useEnrollDripContact,
  type DripStepRow,
} from "@/hooks/use-marketing";
import { useContacts, contactDisplayName } from "@/hooks/use-contacts";
import { useCurrentWorkspace } from "@/hooks/use-workspace";
import { useTemplates } from "@/hooks/use-wa-templates";
import { useChannelAccounts } from "@/hooks/use-channel-accounts";
import { extractTemplateVariables } from "@/lib/marketing/variable-validation";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RichTextarea } from "@/shared/components/rich-textarea";
import { toast } from "sonner";

export function DripSequenceEditor({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { active } = useCurrentWorkspace();
  const { data, isLoading, error } = useDripSequence(id ?? undefined);
  const { data: templateData } = useTemplates(active?.id);
  const { data: accountData } = useChannelAccounts(active?.id);
  const save = useSaveDripSequence();
  const enroll = useEnrollDripContact();
  const { data: contacts = [] } = useContacts();
  const [contactId, setContactId] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [trigger, setTrigger] = useState("manual");
  const [steps, setSteps] = useState<Partial<DripStepRow>[]>([]);
  useEffect(() => {
    if (!data?.sequence) return;
    setName(data.sequence.name);
    setDescription(data.sequence.description ?? "");
    setTrigger(data.sequence.trigger_type);
    setSteps(data.steps.map((s) => ({ ...s, variables: { ...s.variables } })));
    setContactId("");
  }, [data]);
  const templates = (templateData?.templates ?? []).filter(
    (t) => t.status?.toUpperCase() === "APPROVED",
  );
  const readOnly = data?.sequence?.status === "active";
  const update = (index: number, patch: Partial<DripStepRow>) =>
    setSteps((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const move = (index: number, delta: number) =>
    setSteps((rows) => {
      const copy = [...rows];
      [copy[index], copy[index + delta]] = [copy[index + delta], copy[index]];
      return copy;
    });
  const submit = async () => {
    if (!id || !name.trim() || !steps.length) return;
    if (steps.some((s) => !Number.isFinite(s.delay_seconds) || Number(s.delay_seconds) < 0)) {
      toast.error("Setiap jeda harus berupa angka yang tidak negatif.");
      return;
    }
    try {
      await save.mutateAsync({ id, name, description, trigger_type: trigger, steps });
      toast.success("Rangkaian berhasil disimpan");
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Rangkaian gagal disimpan");
    }
  };
  return (
    <Dialog
      open={!!id}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-w-3xl max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden">
        <DialogHeader className="shrink-0">
          <DialogTitle>Ubah rangkaian kampanye bertahap</DialogTitle>
          <DialogDescription>
            Konfigurasikan perjalanan dan pesan berurutan. Setiap templat yang disetujui memilih
            pengirim WhatsApp-nya.
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 overflow-y-auto space-y-4 pr-1">
          {isLoading ? (
            <p>Memuat rangkaian</p>
          ) : error ? (
            <p role="alert">Rangkaian gagal dimuat: {error.message}</p>
          ) : !data?.sequence ? (
            <p role="alert">Rangkaian tidak ditemukan.</p>
          ) : (
            <>
              {readOnly && <p role="alert">Jeda rangkaian ini sebelum mengubah langkahnya.</p>}
              <label className="block text-sm space-y-1">
                Nama rangkaian
                <Input value={name} onChange={(e) => setName(e.target.value)} disabled={readOnly} />
              </label>
              <label className="block text-sm space-y-1">
                Deskripsi
                <RichTextarea
                  value={description}
                  onChange={(v) => setDescription(v)}
                  disabled={readOnly}
                />
              </label>
              <label className="block text-sm space-y-1">
                Pemicu
                <select
                  className="w-full border rounded-control p-2 bg-background"
                  value={trigger}
                  disabled={readOnly}
                  onChange={(e) => setTrigger(e.target.value)}
                >
                  {Array.from(
                    new Set([
                      trigger,
                      "manual",
                      "contact_created",
                      "no_reply",
                      "lead_stalled",
                      "birthday",
                      "anniversary",
                    ]),
                  ).map((t) => (
                    <option key={t} value={t}>
                      {{
                        manual: "Manual",
                        contact_created: "Kontak dibuat",
                        no_reply: "Tidak ada balasan",
                        lead_stalled: "Prospek terhenti",
                        birthday: "Ulang tahun",
                        anniversary: "Hari jadi",
                      }[t] ?? t.replaceAll("_", " ")}
                    </option>
                  ))}
                </select>
              </label>
              {steps.map((step, i) => {
                const template = templates.find((t) => t.id === step.template_id);
                const variables = extractTemplateVariables(template?.components);
                return (
                  <fieldset
                    key={i}
                    className="rounded-control border p-4 space-y-3"
                    disabled={readOnly}
                  >
                    <legend className="px-1 text-sm font-medium">Langkah {i + 1}</legend>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={i === 0 || readOnly}
                        onClick={() => move(i, -1)}
                      >
                        Pindahkan ke atas
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={i === steps.length - 1 || readOnly}
                        onClick={() => move(i, 1)}
                      >
                        Pindahkan ke bawah
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSteps((s) => s.filter((_, index) => index !== i))}
                      >
                        Hapus langkah
                      </Button>
                    </div>
                    <label className="block text-sm">
                      Nama langkah
                      <Input
                        value={step.name ?? ""}
                        onChange={(e) => update(i, { name: e.target.value })}
                      />
                    </label>
                    <label className="block text-sm">
                      Jeda sebelum langkah ini (jam)
                      <Input
                        type="number"
                        min="0"
                        step="0.25"
                        value={Number(step.delay_seconds ?? 0) / 3600}
                        onChange={(e) =>
                          update(i, { delay_seconds: Number(e.target.value) * 3600 })
                        }
                      />
                    </label>
                    <label className="block text-sm">
                      Templat dan pengirim WhatsApp
                      <select
                        className="w-full border rounded-control p-2 bg-background"
                        value={step.template_id ?? ""}
                        onChange={(e) =>
                          update(i, { template_id: e.target.value || null, variables: {} })
                        }
                      >
                        <option value="">Pilih templat sebelum mengaktifkan</option>
                        {templates.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} · {t.language}
                            {(() => {
                              const account = accountData?.accounts.find(
                                (a) => a.id === t.channel_account_id,
                              );
                              const label = account?.display_name || account?.phone_number;
                              return label ? ` · ${label}` : "";
                            })()}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-sm">
                      Pesan / catatan draf
                      <RichTextarea
                        value={step.message_body ?? ""}
                        onChange={(v) => update(i, { message_body: v })}
                      />
                    </label>
                    {variables.map((variable) => (
                      <label className="block text-sm" key={variable.token}>
                        Nilai templat: {variable.token}
                        <Input
                          value={String(step.variables?.[variable.token] ?? "")}
                          onChange={(e) =>
                            update(i, {
                              variables: { ...step.variables, [variable.token]: e.target.value },
                            })
                          }
                        />
                      </label>
                    ))}
                  </fieldset>
                );
              })}
              <Button
                variant="outline"
                disabled={readOnly}
                onClick={() =>
                  setSteps((s) => [
                    ...s,
                    {
                      name: `Message ${s.length + 1}`,
                      step_type: "message",
                      delay_seconds: 0,
                      message_body: "",
                      template_id: null,
                      variables: {},
                    },
                  ])
                }
              >
                Tambah langkah
              </Button>
              <p className="text-xs text-muted-foreground">
                Teks draf disimpan untuk diedit. Pengiriman WhatsApp menggunakan templat yang disetujui
                beserta nilainya. Perjalanan kontak baru mendaftarkan kontak mendatang secara otomatis;
                pemicu peristiwa lainnya memerlukan integrasi peristiwa.
              </p>
              {data.sequence.status === "active" && (
                <div className="rounded-control border p-3 space-y-2">
                  <label className="block text-sm">
                    Daftarkan kontak
                    <select
                      className="w-full border rounded-control p-2 bg-background"
                      value={contactId}
                      onChange={(e) => setContactId(e.target.value)}
                    >
                      <option value="">Pilih kontak</option>
                      {contacts.map((c) => (
                        <option key={c.id} value={c.id}>
                          {contactDisplayName(c)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Button
                    disabled={!contactId || enroll.isPending}
                    onClick={async () => {
                      try {
                        await enroll.mutateAsync({ sequenceId: data.sequence!.id, contactId });
                        toast.success("Kontak berhasil didaftarkan");
                        setContactId("");
                      } catch (e) {
                        toast.error(e instanceof Error ? e.message : "Kontak gagal didaftarkan");
                      }
                    }}
                  >
                    {enroll.isPending ? "Mendaftarkan" : "Daftarkan kontak"}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
        <div className="shrink-0 flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            Tutup
          </Button>
          <Button
            disabled={
              save.isPending ||
              isLoading ||
              !!error ||
              !data?.sequence ||
              readOnly ||
              !name.trim() ||
              !steps.length
            }
            onClick={submit}
          >
            {save.isPending ? "Menyimpan" : "Simpan rangkaian"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
