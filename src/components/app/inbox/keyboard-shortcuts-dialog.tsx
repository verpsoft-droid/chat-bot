import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const SHORTCUTS: { section: string; items: { keys: string[]; desc: string }[] }[] = [
  {
    section: "Navigasi",
    items: [
      { keys: ["J"], desc: "Percakapan berikutnya" },
      { keys: ["K"], desc: "Percakapan sebelumnya" },
      { keys: ["G", "I"], desc: "Buka kotak masuk" },
      { keys: ["G", "U"], desc: "Buka pesan belum dibaca" },
      { keys: ["G", "M"], desc: "Buka percakapan yang ditugaskan kepada saya" },
      { keys: ["G", "A"], desc: "Buka arsip" },
    ],
  },
  {
    section: "Percakapan",
    items: [
      { keys: ["R"], desc: "Balas / fokus ke kolom pesan" },
      { keys: ["N"], desc: "Catatan internal baru" },
      { keys: ["E"], desc: "Arsipkan" },
      { keys: ["S"], desc: "Beri / hapus bintang" },
      { keys: ["P"], desc: "Sematkan / lepas sematan" },
      { keys: ["#"], desc: "Pindahkan ke sampah" },
      { keys: ["!"], desc: "Tandai sebagai spam" },
      { keys: ["Shift", "R"], desc: "Selesaikan / buka kembali" },
      { keys: ["A"], desc: "Tugaskan" },
    ],
  },
  {
    section: "Pencarian & AI",
    items: [
      { keys: ["⌘", "K"], desc: "Cari semuanya" },
      { keys: ["⌘", "/"], desc: "Asisten balasan AI" },
      { keys: ["⌘", "Enter"], desc: "Kirim pesan" },
      { keys: ["/"], desc: "Perintah garis miring" },
    ],
  },
  {
    section: "Antarmuka",
    items: [
      { keys: ["["], desc: "Tampilkan / sembunyikan daftar" },
      { keys: ["]"], desc: "Tampilkan / sembunyikan panel samping" },
      { keys: ["⌘", "\\"], desc: "Ubah tema" },
      { keys: ["?"], desc: "Tampilkan pintasan" },
      { keys: ["Esc"], desc: "Tutup / abaikan" },
    ],
  },
];

/** Global "?" shortcut cheat-sheet dialog. Mount once at the inbox root. */
export function KeyboardShortcutsDialog() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key === "?" || (e.shiftKey && e.key === "/")) {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Pintasan keyboard</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          {SHORTCUTS.map((sec) => (
            <div key={sec.section}>
              <h3 className="text-xs font-semibold uppercase text-muted-foreground mb-2">
                {sec.section}
              </h3>
              <ul className="space-y-1.5">
                {sec.items.map((it) => (
                  <li key={it.desc} className="flex items-center justify-between text-sm">
                    <span className="text-foreground">{it.desc}</span>
                    <span className="flex items-center gap-1">
                      {it.keys.map((k) => (
                        <kbd
                          key={k}
                          className="px-1.5 min-w-[24px] h-6 rounded border border-border bg-muted text-[11px] font-medium text-foreground grid place-items-center"
                        >
                          {k}
                        </kbd>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
