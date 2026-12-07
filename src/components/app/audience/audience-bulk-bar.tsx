import { useState } from "react";
import { toast } from "sonner";
import { Tag, Trash2, Download, Users, ListPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  useBulkTagContacts,
  useBulkUpdateContacts,
  useBulkDeleteContacts,
  useAddContactsToList,
  toCSV,
  downloadCSV,
  type AudienceContact,
} from "@/hooks/use-audience";
import { useContactLists } from "@/hooks/use-marketing-extras";
import { PermissionGate } from "@/components/app/permission-gate";
import { useCanAct } from "@/hooks/use-permissions";

export interface AudienceBulkBarProps {
  rows: AudienceContact[];
  selected: Set<string>;
  onClear: () => void;
}

const LIFECYCLE_LABELS: Record<string, string> = {
  lead: "Prospek",
  customer: "Pelanggan",
  prospect: "Calon pelanggan",
  churned: "Tidak aktif",
};

export function AudienceBulkBar({ rows, selected, onClear }: AudienceBulkBarProps) {
  const [tagInput, setTagInput] = useState("");
  const tagMut = useBulkTagContacts();
  const upMut = useBulkUpdateContacts();
  const delMut = useBulkDeleteContacts();
  const addMut = useAddContactsToList();
  const canDelete = useCanAct("contacts.delete");
  const { data: lists } = useContactLists();
  const ids = Array.from(selected);

  if (selected.size === 0) return null;

  const doExport = () => {
    const subset = rows.filter((r) => selected.has(r.id));
    downloadCSV(`audience-${new Date().toISOString().slice(0, 10)}.csv`, toCSV(subset));
    toast.success(`${subset.length} kontak berhasil diekspor`);
  };

  return (
    <div className="sticky bottom-4 mx-auto z-40 max-w-3xl w-full">
      <div className="rounded-control border bg-background/95 backdrop-blur shadow-lg px-3 py-2 flex items-center gap-2">
        <Users className="h-4 w-4 text-primary" />
        <span className="text-sm font-medium">{selected.size} dipilih</span>
        <div className="flex-1" />

        <div className="hidden sm:flex items-center gap-1">
          <Input
            className="h-9 w-40"
            placeholder="nama tag"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
          />
          <Button
            size="sm"
            variant="outline"
            disabled={!tagInput.trim() || tagMut.isPending}
            onClick={() =>
              tagMut.mutate(
                { ids, add: [tagInput.trim()] },
                {
                  onSuccess: () => {
                    toast.success("Tag berhasil diterapkan");
                    setTagInput("");
                  },
                  onError: (e) => toast.error((e as Error).message),
                },
              )
            }
          >
            <Tag className="h-3.5 w-3.5 " /> Tambah tag
          </Button>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="outline" className="gap-1">
              <ListPlus className="h-3.5 w-3.5" /> Tambah ke daftar
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>Daftar kontak</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {(lists ?? []).length === 0 && (
              <DropdownMenuItem disabled>Belum ada daftar</DropdownMenuItem>
            )}
            {(lists ?? []).map((l) => (
              <DropdownMenuItem
                key={l.id}
                onClick={() =>
                  addMut.mutate(
                    { listId: l.id, contactIds: ids },
                    {
                      onSuccess: () => toast.success(`Berhasil ditambahkan ke ${l.name}`),
                      onError: (e) => toast.error((e as Error).message),
                    },
                  )
                }
              >
                {l.name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="outline">
              Atur status
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>Tahap siklus hidup</DropdownMenuLabel>
            {["lead", "customer", "prospect", "churned"].map((s) => (
              <DropdownMenuItem
                key={s}
                onClick={() =>
                  upMut.mutate(
                    { ids, patch: { lifecycle_stage: s } },
                    {
                      onSuccess: () =>
                        toast.success(`Status diubah menjadi ${LIFECYCLE_LABELS[s]}`),
                    },
                  )
                }
              >
                {LIFECYCLE_LABELS[s]}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() =>
                upMut.mutate(
                  { ids, patch: { do_not_contact: true } },
                  { onSuccess: () => toast.success("Ditandai agar tidak dihubungi") },
                )
              }
            >
              Tandai jangan hubungi
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button size="sm" variant="outline" onClick={doExport} className="gap-1">
          <Download className="h-3.5 w-3.5" /> Ekspor
        </Button>

        <PermissionGate permission="contacts.delete">
          <Button
            size="sm"
            variant="destructive"
            onClick={() => {
              if (!canDelete) return;
              if (!confirm(`Arsipkan ${ids.length} kontak?`)) return;
              delMut.mutate(ids, {
                onSuccess: () => {
                  toast.success("Kontak berhasil diarsipkan");
                  onClear();
                },
              });
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </PermissionGate>

        <Button size="sm" variant="ghost" onClick={onClear}>
          Bersihkan
        </Button>
      </div>
    </div>
  );
}
