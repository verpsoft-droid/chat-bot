import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AppTopbar } from "@/components/app/app-topbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Building2,
  Plus,
  Search,
  Star,
  Archive,
  ArchiveRestore,
  Trash2,
  Download,
  MoreHorizontal,
  Pencil,
  Globe,
  Mail,
  Phone,
} from "lucide-react";
import { toast } from "sonner";
import {
  useCompanies,
  useCompaniesRealtime,
  useUpdateCompany,
  useDeleteCompany,
  useBulkUpdateCompanies,
  companiesToCsv,
  downloadCsv,
  companyInitials,
  type CompanyFilters,
  type CompanyRow,
} from "@/hooks/use-companies";
import { CompanyFormDialog } from "@/components/app/companies/company-form-dialog";
import { PermissionGate } from "@/components/app/permission-gate";
import { useCanAct } from "@/hooks/use-permissions";

export const Route = createFileRoute("/_authenticated/companies/")({
  staticData: { breadcrumb: "Perusahaan" },
  head: () => ({
    meta: [
      { title: "Perusahaan" },
      {
        name: "description",
        content: "Kelola perusahaan, industri, dan hubungan akun Anda.",
      },
    ],
  }),
  component: CompaniesPage,
});

const INDUSTRIES = [
  "Software",
  "SaaS",
  "E-commerce",
  "Retail",
  "Manufacturing",
  "Healthcare",
  "Finance",
  "Education",
  "Real Estate",
  "Media",
  "Consulting",
  "Hospitality",
  "Logistics",
  "Other",
];
const STATUSES = ["active", "prospect", "customer", "partner", "vendor", "inactive"];

const industryLabel = (industry: string) => {
  const labels: Record<string, string> = {
    Software: "Perangkat Lunak",
    "E-commerce": "Niaga Elektronik",
    Retail: "Ritel",
    Manufacturing: "Manufaktur",
    Healthcare: "Kesehatan",
    Finance: "Keuangan",
    Education: "Pendidikan",
    "Real Estate": "Properti",
    Consulting: "Konsultasi",
    Hospitality: "Hospitalitas",
    Logistics: "Logistik",
    Other: "Lainnya",
  };
  return labels[industry] ?? industry;
};

const statusLabel = (status: string) => {
  const labels: Record<string, string> = {
    active: "Aktif",
    prospect: "Calon",
    customer: "Pelanggan",
    partner: "Mitra",
    vendor: "Pemasok",
    inactive: "Tidak aktif",
  };
  return labels[status] ?? status;
};

const viewLabel = (view: "all" | "favorites" | "archived") => {
  const labels = { all: "Semua", favorites: "Favorit", archived: "Diarsipkan" };
  return labels[view];
};

function CompaniesPage() {
  useCompaniesRealtime();
  const [search, setSearch] = useState("");
  const [view, setView] = useState<"all" | "favorites" | "archived">("all");
  const [filters, setFilters] = useState<Omit<CompanyFilters, "search" | "favorite" | "archived">>(
    {},
  );
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [openForm, setOpenForm] = useState(false);
  const [editing, setEditing] = useState<CompanyRow | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<CompanyRow | null>(null);

  const activeFilters: CompanyFilters = useMemo(
    () => ({
      ...filters,
      search,
      favorite: view === "favorites" ? true : undefined,
      archived: view === "archived" ? true : false,
    }),
    [filters, search, view],
  );
  const { data: rows = [], isLoading } = useCompanies(activeFilters);
  const update = useUpdateCompany();
  const bulk = useBulkUpdateCompanies();
  const del = useDeleteCompany();
  const canDelete = useCanAct("companies.delete");

  const allChecked = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const toggleAll = () => setSelected(allChecked ? new Set() : new Set(rows.map((r) => r.id)));
  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const exportCsv = () => {
    downloadCsv(`companies-${new Date().toISOString().slice(0, 10)}.csv`, companiesToCsv(rows));
    toast.success("CSV berhasil diekspor");
  };

  const bulkArchive = async (archived: boolean) => {
    await bulk.mutateAsync({ ids: [...selected], patch: { is_archived: archived } });
    setSelected(new Set());
    toast.success(archived ? "Perusahaan diarsipkan" : "Perusahaan dikembalikan");
  };
  const bulkFavorite = async (fav: boolean) => {
    await bulk.mutateAsync({ ids: [...selected], patch: { is_favorite: fav } });
    setSelected(new Set());
  };

  return (
    <>
      <AppTopbar
        title="Perusahaan"
        subtitle="Organisasi yang terkait dengan kontak, kesepakatan, dan kampanye Anda"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="w-4 h-4 mr-1.5" /> Ekspor
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setEditing(null);
                setOpenForm(true);
              }}
            >
              <Plus className="w-4 h-4 mr-1.5" /> Perusahaan baru
            </Button>
          </>
        }
      />
      <main className="p-6 space-y-6 max-w-7xl w-full mx-auto">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari perusahaan"
              className="pl-9"
            />
          </div>
          <Select
            value={filters.industry ?? "all"}
            onValueChange={(v) =>
              setFilters((f) => ({ ...f, industry: v === "all" ? undefined : v }))
            }
          >
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Industri" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua industri</SelectItem>
              {INDUSTRIES.map((i) => (
                <SelectItem key={i} value={i}>
                  {industryLabel(i)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={filters.status ?? "all"}
            onValueChange={(v) =>
              setFilters((f) => ({ ...f, status: v === "all" ? undefined : v }))
            }
          >
            <SelectTrigger className="w-[130px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua status</SelectItem>
              {STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {statusLabel(s)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex gap-1 text-sm">
          {(["all", "favorites", "archived"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`px-3 py-1.5 rounded-control capitalize transition-colors ${view === v ? "bg-accent/10 text-accent" : "text-muted-foreground hover:bg-muted/50"}`}
            >
              {viewLabel(v)}
            </button>
          ))}
        </div>

        {selected.size > 0 && (
          <div className="rounded-control border border-border bg-muted/40 p-2 flex items-center gap-2 text-sm">
            <span className="font-medium">{selected.size} dipilih</span>
            <div className="ml-auto flex gap-1">
              <Button size="sm" variant="ghost" onClick={() => bulkFavorite(true)}>
                <Star className="w-4 h-4 " /> Favorit
              </Button>
              <Button size="sm" variant="ghost" onClick={() => bulkArchive(true)}>
                <Archive className="w-4 h-4 " /> Arsipkan
              </Button>
              <Button size="sm" variant="ghost" onClick={() => bulkArchive(false)}>
                <ArchiveRestore className="w-4 h-4 " /> Pulihkan
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
                Hapus pilihan
              </Button>
            </div>
          </div>
        )}

        {/* Table */}
        <div className="rounded-control border border-border bg-surface overflow-hidden">
          <div className="grid grid-cols-[36px_1fr_120px_120px_100px_100px_40px] items-center gap-3 px-4 py-2.5 text-xs font-medium text-muted-foreground border-b border-border bg-muted/30">
            <Checkbox checked={allChecked} onCheckedChange={toggleAll} />
            <div>Perusahaan</div>
            <div className="hidden md:block">Industri</div>
            <div className="hidden md:block">Ukuran</div>
            <div className="hidden md:block">Status</div>
            <div className="hidden md:block">Negara</div>
            <div />
          </div>
          {isLoading ? (
            <div className="p-10 text-center text-sm text-muted-foreground">Memuat</div>
          ) : rows.length === 0 ? (
            <div className="p-12 text-center">
              <Building2 className="w-10 h-10 mx-auto text-muted-foreground/50 mb-3" />
              <p className="text-sm text-muted-foreground">Belum ada perusahaan.</p>
              <Button
                className="mt-3"
                size="sm"
                onClick={() => {
                  setEditing(null);
                  setOpenForm(true);
                }}
              >
                <Plus className="w-4 h-4 mr-1.5" /> Buat perusahaan pertama
              </Button>
            </div>
          ) : (
            rows.map((c) => (
              <div
                key={c.id}
                className="grid grid-cols-[36px_1fr_120px_120px_100px_100px_40px] items-center gap-3 px-4 py-2.5 border-b border-border/50 last:border-0 hover:bg-muted/30 transition-colors group"
              >
                <Checkbox checked={selected.has(c.id)} onCheckedChange={() => toggle(c.id)} />
                <Link
                  to="/companies/$companyId"
                  params={{ companyId: c.id }}
                  className="flex items-center gap-3 min-w-0"
                >
                  <Avatar className="w-8 h-8 rounded-control">
                    {c.logo_url ? <AvatarImage src={c.logo_url} alt={c.name} /> : null}
                    <AvatarFallback className="rounded-control text-xs bg-accent/10 text-accent">
                      {companyInitials(c)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate flex items-center gap-1.5">
                      {c.name}
                      {c.is_favorite && (
                        <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground truncate flex items-center gap-2">
                      {c.domain && <span>{c.domain}</span>}
                      {c.website && (
                        <>
                          <Globe className="w-3 h-3" />
                        </>
                      )}
                    </div>
                  </div>
                </Link>
                <div className="hidden md:block text-sm text-muted-foreground">
                  {c.industry ? industryLabel(c.industry) : "—"}
                </div>
                <div className="hidden md:block text-sm text-muted-foreground">
                  {c.company_size ?? "—"}
                </div>
                <div className="hidden md:block">
                  <Badge variant="secondary" className="text-[11px]">
                    {statusLabel(c.status)}
                  </Badge>
                </div>
                <div className="hidden md:block text-sm text-muted-foreground truncate">
                  {c.country ?? c.address?.country ?? "—"}
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="icon"
                      className="opacity-0 group-hover:opacity-100"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={() => {
                        setEditing(c);
                        setOpenForm(true);
                      }}
                    >
                      <Pencil className="w-4 h-4" /> Ubah
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() =>
                        update.mutate({ id: c.id, patch: { is_favorite: !c.is_favorite } })
                      }
                    >
                      <Star className="w-4 h-4" /> {c.is_favorite ? "Hapus favorit" : "Favorit"}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() =>
                        update.mutate({ id: c.id, patch: { is_archived: !c.is_archived } })
                      }
                    >
                      {c.is_archived ? (
                        <ArchiveRestore className="w-4 h-4" />
                      ) : (
                        <Archive className="w-4 h-4" />
                      )}
                      {c.is_archived ? "Pulihkan" : "Arsipkan"}
                    </DropdownMenuItem>
                    <PermissionGate permission="companies.delete">
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-destructive"
                        onClick={() => setConfirmDelete(c)}
                      >
                        <Trash2 className="w-4 h-4" /> Hapus
                      </DropdownMenuItem>
                    </PermissionGate>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            ))
          )}
        </div>

        <p className="text-xs text-muted-foreground">{rows.length} perusahaan</p>
      </main>

      <CompanyFormDialog open={openForm} onOpenChange={setOpenForm} initial={editing} />

      <AlertDialog open={!!confirmDelete} onOpenChange={(v) => !v && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus perusahaan?</AlertDialogTitle>
            <AlertDialogDescription>
              <b>{confirmDelete?.name}</b> akan dihapus secara lembut. Kontak, kesepakatan, dan riwayat terkait tetap tersimpan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!confirmDelete) return;
                if (!canDelete) return;
                await del.mutateAsync({ id: confirmDelete.id });
                toast.success("Perusahaan berhasil dihapus");
                setConfirmDelete(null);
              }}
            >
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
