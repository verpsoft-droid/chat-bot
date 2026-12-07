import { useState } from "react";
import { Plus, X, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import type {
  AudienceFilter,
  AudienceCondition,
  AudienceField,
  AudienceOperator,
} from "@/hooks/use-audience";

const FIELDS: { value: AudienceField; label: string; group: string }[] = [
  { value: "search", label: "Pencarian teks bebas", group: "Dasar" },
  { value: "tags", label: "Tag", group: "Dasar" },
  { value: "segments", label: "Segmen", group: "Dasar" },
  { value: "lifecycle_stage", label: "Tahap siklus hidup", group: "CRM" },
  { value: "lead_status", label: "Status prospek", group: "CRM" },
  { value: "customer_status", label: "Status pelanggan", group: "CRM" },
  { value: "customer_lifetime_value", label: "Nilai seumur hidup pelanggan", group: "CRM" },
  { value: "owner_id", label: "Pemilik", group: "CRM" },
  { value: "assigned_agent_id", label: "Agen yang ditugaskan", group: "CRM" },
  { value: "country", label: "Negara", group: "Lokasi" },
  { value: "city", label: "Kota", group: "Lokasi" },
  { value: "language", label: "Bahasa / lokal", group: "Lokasi" },
  { value: "timezone", label: "Zona waktu", group: "Lokasi" },
  { value: "is_favorite", label: "Favorit", group: "Penanda" },
  { value: "do_not_contact", label: "Jangan hubungi", group: "Penanda" },
  { value: "created_at", label: "Tanggal dibuat", group: "Aktivitas" },
  { value: "last_seen_at", label: "Terakhir terlihat", group: "Aktivitas" },
  { value: "pipeline_stage", label: "Tahap pipeline (transaksi)", group: "Aktivitas" },
  { value: "last_conversation_at", label: "Percakapan terakhir", group: "Aktivitas" },
  { value: "last_campaign_id", label: "Kampanye terakhir", group: "Aktivitas" },
];

const OPERATORS: Record<string, { value: AudienceOperator; label: string }[]> = {
  text: [
    { value: "eq", label: "sama dengan" },
    { value: "contains", label: "berisi" },
    { value: "is_null", label: "kosong" },
    { value: "not_null", label: "terisi" },
  ],
  array: [
    { value: "in", label: "salah satu dari" },
    { value: "not_in", label: "tidak satu pun dari" },
  ],
  number: [
    { value: "gte", label: "≥" },
    { value: "gt", label: ">" },
    { value: "lte", label: "≤" },
    { value: "lt", label: "<" },
  ],
  date: [
    { value: "within_days", label: "dalam N hari terakhir" },
    { value: "is_null", label: "tidak pernah" },
    { value: "not_null", label: "kapan saja" },
  ],
  bool: [{ value: "eq", label: "adalah" }],
};

function opsFor(field: AudienceField): { value: AudienceOperator; label: string }[] {
  if (["tags", "segments"].includes(field)) return OPERATORS.array;
  if (field === "customer_lifetime_value") return OPERATORS.number;
  if (["created_at", "last_seen_at", "last_conversation_at"].includes(field)) return OPERATORS.date;
  if (["is_favorite", "do_not_contact"].includes(field)) return OPERATORS.bool;
  return OPERATORS.text;
}

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

export interface AudienceFilterBuilderProps {
  value: AudienceFilter;
  onChange: (next: AudienceFilter) => void;
  compact?: boolean;
}

export function AudienceFilterBuilder({ value, onChange, compact }: AudienceFilterBuilderProps) {
  const [aiOpen, setAiOpen] = useState(false);

  const addCondition = () => {
    onChange({
      ...value,
      conditions: [
        ...value.conditions,
        { id: uid(), field: "tags", operator: "in", value: [] } satisfies AudienceCondition,
      ],
    });
  };

  const updateCondition = (id: string, patch: Partial<AudienceCondition>) => {
    onChange({
      ...value,
      conditions: value.conditions.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    });
  };

  const removeCondition = (id: string) => {
    onChange({ ...value, conditions: value.conditions.filter((c) => c.id !== id) });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <Label className="text-xs text-muted-foreground">Cocokkan</Label>
          <Select
            value={value.logic}
            onValueChange={(v) => onChange({ ...value, logic: v as "AND" | "OR" })}
          >
            <SelectTrigger className="h-9 w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="AND">Semua (AND)</SelectItem>
              <SelectItem value="OR">Salah satu (OR)</SelectItem>
            </SelectContent>
          </Select>
          <Badge variant="secondary" className="text-xs">
            {value.conditions.length} kondisi
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          {!compact && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAiOpen((v) => !v)}
              className="gap-1"
            >
              <Sparkles className="h-3.5 w-3.5" /> Segmen AI
            </Button>
          )}
          <Button size="sm" onClick={addCondition} className="gap-1">
            <Plus className="h-3.5 w-3.5" /> Tambah filter
          </Button>
        </div>
      </div>

      {aiOpen && (
        <AiSuggestionBox
          onApply={(f) => {
            onChange(f);
            setAiOpen(false);
          }}
        />
      )}

      <div className="space-y-2">
        {value.conditions.length === 0 && (
          <p className="text-sm text-muted-foreground py-4 text-center border border-dashed rounded-control">
            Belum ada filter — klik <span className="font-medium">Tambah filter</span> untuk membuat
            audiens.
          </p>
        )}
        {value.conditions.map((c) => (
          <ConditionRow
            key={c.id}
            condition={c}
            onChange={(patch) => updateCondition(c.id, patch)}
            onRemove={() => removeCondition(c.id)}
          />
        ))}
      </div>
    </div>
  );
}

function ConditionRow({
  condition,
  onChange,
  onRemove,
}: {
  condition: AudienceCondition;
  onChange: (patch: Partial<AudienceCondition>) => void;
  onRemove: () => void;
}) {
  const ops = opsFor(condition.field);
  const isMulti =
    ["tags", "segments", "in", "not_in"].includes(condition.operator) ||
    ["tags", "segments"].includes(condition.field);
  const isBool = ["is_favorite", "do_not_contact"].includes(condition.field);
  const isDateNumber =
    condition.field === "customer_lifetime_value" || condition.operator === "within_days";
  const nullish = condition.operator === "is_null" || condition.operator === "not_null";

  return (
    <div className="flex items-start gap-2 p-2 rounded-control border bg-card">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 flex-1">
        <Select
          value={condition.field}
          onValueChange={(v) =>
            onChange({
              field: v as AudienceField,
              operator: opsFor(v as AudienceField)[0].value,
              value: undefined,
            })
          }
        >
          <SelectTrigger className="h-9">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FIELDS.map((f) => (
              <SelectItem key={f.value} value={f.value}>
                <span className="text-muted-foreground text-xs">{f.group}</span>
                {f.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={condition.operator}
          onValueChange={(v) => onChange({ operator: v as AudienceOperator })}
        >
          <SelectTrigger className="h-9">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ops.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {!nullish && (
          <>
            {isBool ? (
              <Select
                value={String(condition.value ?? "true")}
                onValueChange={(v) => onChange({ value: v === "true" })}
              >
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="true">Ya</SelectItem>
                  <SelectItem value="false">Tidak</SelectItem>
                </SelectContent>
              </Select>
            ) : isMulti ? (
              <Input
                className="h-9"
                placeholder="pisahkan dengan koma (vip, gold)"
                value={
                  Array.isArray(condition.value) ? (condition.value as string[]).join(", ") : ""
                }
                onChange={(e) =>
                  onChange({
                    value: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
              />
            ) : isDateNumber ? (
              <Input
                type="number"
                className="h-9"
                placeholder={condition.operator === "within_days" ? "hari" : "nilai"}
                value={typeof condition.value === "number" ? condition.value : ""}
                onChange={(e) => onChange({ value: Number(e.target.value) })}
              />
            ) : (
              <Input
                className="h-9"
                placeholder="nilai"
                value={typeof condition.value === "string" ? condition.value : ""}
                onChange={(e) => onChange({ value: e.target.value })}
              />
            )}
          </>
        )}
      </div>
      <Button variant="outline" size="icon" onClick={onRemove}>
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}

function AiSuggestionBox({ onApply }: { onApply: (f: AudienceFilter) => void }) {
  const [q, setQ] = useState("");
  const suggest = () => {
    // Deterministic keyword-based AI-style suggester (no API cost).
    const text = q.toLowerCase();
    const conditions: AudienceCondition[] = [];
    if (/\bvip|top|high[- ]value|bernilai tinggi\b/.test(text))
      conditions.push({
        id: uid(),
        field: "customer_lifetime_value",
        operator: "gte",
        value: 1000,
      });
    if (/\blead(s)?\b|\bprospek\b/.test(text))
      conditions.push({ id: uid(), field: "lifecycle_stage", operator: "eq", value: "lead" });
    if (/\bcustomer(s)?\b|\bpelanggan\b/.test(text))
      conditions.push({ id: uid(), field: "lifecycle_stage", operator: "eq", value: "customer" });
    const country = text.match(/\b(in|from) ([a-z ]{2,20})\b/)?.[2]?.trim();
    if (country)
      conditions.push({ id: uid(), field: "country", operator: "contains", value: country });
    const daysMatch = text.match(/last (\d+) days?|(\d+) hari terakhir/);
    const days = Number(daysMatch?.[1] ?? daysMatch?.[2]);
    if (days > 0)
      conditions.push({ id: uid(), field: "last_seen_at", operator: "within_days", value: days });
    if (/\bopt(ed)?[- ]in\b|\bikut serta\b/.test(text))
      conditions.push({ id: uid(), field: "do_not_contact", operator: "eq", value: false });
    if (!conditions.length)
      conditions.push({ id: uid(), field: "search", operator: "contains", value: q });
    onApply({ conditions, logic: "AND" });
  };
  return (
    <div className="p-3 border rounded-control bg-muted/40 space-y-2">
      <Label className="text-xs">Jelaskan audiens yang ingin dicari</Label>
      <div className="flex gap-2">
        <Input
          placeholder="mis. pelanggan VIP yang terlihat dalam 30 hari terakhir"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && suggest()}
        />
        <Button onClick={suggest} className="gap-1">
          <Sparkles className="h-3.5 w-3.5" /> Sarankan
        </Button>
      </div>
    </div>
  );
}
