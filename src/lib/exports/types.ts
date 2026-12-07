// Shared types for the Export Center (client-safe)
export type ExportDataset =
  | "report"
  | "crm_contacts"
  | "crm_companies"
  | "crm_deals"
  | "crm_leads"
  | "campaigns"
  | "conversations"
  | "messages"
  | "tasks"
  | "activities";

export type ExportFormat = "pdf" | "excel" | "csv" | "json";

export type ExportStatus = "queued" | "running" | "success" | "failed" | "cancelled";

export type ExportRecurrence = "once" | "daily" | "weekly" | "monthly" | "quarterly" | "yearly";

export interface ExportFilters {
  from?: string;
  to?: string;
  status?: string;
  tags?: string[];
  limit?: number;
  [key: string]: unknown;
}

export interface DatasetOption {
  id: ExportDataset;
  label: string;
  description: string;
  category: "reports" | "crm" | "marketing" | "conversations" | "operations";
  requiresReport?: boolean;
}

export const DATASET_CATALOG: DatasetOption[] = [
  {
    id: "report",
    label: "Laporan tersimpan",
    description: "Ekspor baris data dari laporan Intelijen Bisnis yang tersimpan",
    category: "reports",
    requiresReport: true,
  },
  {
    id: "crm_contacts",
    label: "Kontak",
    description: "Semua kontak CRM beserta kolom utamanya",
    category: "crm",
  },
  {
    id: "crm_companies",
    label: "Perusahaan",
    description: "Semua perusahaan di CRM",
    category: "crm",
  },
  {
    id: "crm_deals",
    label: "Kesepakatan",
    description: "Kesepakatan beserta tahap, jumlah, dan pemiliknya",
    category: "crm",
  },
  {
    id: "crm_leads",
    label: "Prospek",
    description: "Prospek beserta data kualifikasinya",
    category: "crm",
  },
  {
    id: "campaigns",
    label: "Kampanye",
    description: "Kampanye pemasaran dan ringkasan kinerjanya",
    category: "marketing",
  },
  {
    id: "conversations",
    label: "Percakapan",
    description: "Indeks percakapan beserta kontak dan statusnya",
    category: "conversations",
  },
  {
    id: "messages",
    label: "Pesan",
    description: "Entri log untuk setiap pesan",
    category: "conversations",
  },
  {
    id: "tasks",
    label: "Tugas",
    description: "Tugas yang terbuka dan telah selesai",
    category: "operations",
  },
  {
    id: "activities",
    label: "Aktivitas",
    description: "Aktivitas terbaru pengguna dan sistem",
    category: "operations",
  },
];

export const FORMAT_LABELS: Record<ExportFormat, string> = {
  pdf: "PDF",
  excel: "Excel (.xlsx)",
  csv: "CSV",
  json: "JSON",
};

export const RECURRENCE_LABELS: Record<ExportRecurrence, string> = {
  once: "Satu kali",
  daily: "Setiap hari",
  weekly: "Setiap hari Senin",
  monthly: "Tanggal 1 setiap bulan",
  quarterly: "Setiap triwulan",
  yearly: "Setiap tahun",
};

export const RECURRENCE_CRON: Record<Exclude<ExportRecurrence, "once">, string> = {
  daily: "0 8 * * *",
  weekly: "0 8 * * 1",
  monthly: "0 8 1 * *",
  quarterly: "0 8 1 1,4,7,10 *",
  yearly: "0 8 1 1 *",
};
