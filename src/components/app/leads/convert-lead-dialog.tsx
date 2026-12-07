import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useConvertLead, type LeadRow } from "@/hooks/use-leads";
import { useTenantCurrency } from "@/hooks/use-currency";

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  lead: LeadRow | null;
};

export function ConvertLeadDialog({ open, onOpenChange, lead }: Props) {
  const convert = useConvertLead();
  const navigate = useNavigate();
  const [createContact, setCreateContact] = useState(true);
  const [createCompany, setCreateCompany] = useState(true);
  const [createDeal, setCreateDeal] = useState(false);
  const [dealTitle, setDealTitle] = useState("");
  const [dealAmount, setDealAmount] = useState("");
  const tenantCurrency = useTenantCurrency();
  const [currency, setCurrency] = useState(tenantCurrency);

  const submit = async () => {
    if (!lead) return;
    if (createDeal && !dealTitle.trim()) return toast.error("Nama transaksi wajib diisi");
    try {
      const res = await convert.mutateAsync({
        leadId: lead.id,
        createContact,
        createCompany: createCompany && !!lead.company_name,
        createDeal,
        deal: createDeal
          ? { title: dealTitle.trim(), amount: dealAmount ? Number(dealAmount) : null, currency }
          : undefined,
      });
      toast.success("Prospek berhasil dikonversi");
      onOpenChange(false);
      if (res.contactId)
        navigate({ to: "/contacts/$contactId", params: { contactId: res.contactId } });
    } catch (e: unknown) {
      toast.error((e as Error).message || "Konversi gagal");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Konversi prospek menjadi pelanggan</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <p className="text-muted-foreground">
            Pilih data yang akan dibuat dari prospek ini. Status prospek akan ditandai sebagai telah
            dikonversi.
          </p>
          <div className="rounded-control border p-3 space-y-2">
            <label className="flex items-start gap-2 cursor-pointer">
              <Checkbox checked={createContact} onCheckedChange={(v) => setCreateContact(!!v)} />
              <div>
                <div className="font-medium">Buat kontak pelanggan</div>
                <div className="text-xs text-muted-foreground">
                  Tahap siklus hidup kontak akan menjadi pelanggan.
                </div>
              </div>
            </label>
            <label
              className={`flex items-start gap-2 ${lead?.company_name ? "cursor-pointer" : "opacity-50"}`}
            >
              <Checkbox
                checked={createCompany && !!lead?.company_name}
                disabled={!lead?.company_name}
                onCheckedChange={(v) => setCreateCompany(!!v)}
              />
              <div>
                <div className="font-medium">Buat perusahaan</div>
                <div className="text-xs text-muted-foreground">
                  {lead?.company_name
                    ? `Tambahkan "${lead.company_name}" ke daftar Perusahaan.`
                    : "Prospek ini belum memiliki nama perusahaan."}
                </div>
              </div>
            </label>
            <label className="flex items-start gap-2 cursor-pointer">
              <Checkbox checked={createDeal} onCheckedChange={(v) => setCreateDeal(!!v)} />
              <div>
                <div className="font-medium">Buat transaksi</div>
                <div className="text-xs text-muted-foreground">
                  Mulai peluang baru untuk pelanggan ini.
                </div>
              </div>
            </label>
          </div>
          {createDeal && (
            <div className="grid gap-2 rounded-control border p-3">
              <Label className="text-xs text-muted-foreground">Nama transaksi</Label>
              <Input
                value={dealTitle}
                onChange={(e) => setDealTitle(e.target.value)}
                placeholder="Paket perusahaan — Kuartal 1"
              />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs text-muted-foreground">Jumlah</Label>
                  <Input
                    type="number"
                    value={dealAmount}
                    onChange={(e) => setDealAmount(e.target.value)}
                  />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Mata uang</Label>
                  <Input value={currency} onChange={(e) => setCurrency(e.target.value)} />
                </div>
              </div>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button onClick={submit} disabled={convert.isPending}>
            Konversi
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
