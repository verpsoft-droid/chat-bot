import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentWorkspace } from "@/hooks/use-workspace";
import { sbAny } from "@/lib/supabase/untyped";

export type DripPreset =
  "welcome" | "followup" | "abandoned" | "promotional" | "birthday" | "anniversary";

export const DRIP_PRESETS: Array<{
  id: DripPreset;
  label: string;
  description: string;
  triggerType: string;
  steps: Array<{ delayHours: number; message: string; name: string }>;
}> = [
  {
    id: "welcome",
    label: "Rangkaian Sambutan",
    description: "Sapa kontak baru melalui 3 pesan selama minggu pertama mereka.",
    triggerType: "contact_created",
    steps: [
      {
        delayHours: 0,
        name: "Sambutan",
        message: "👋 Selamat datang, {{first_name}}! Terima kasih telah bergabung.",
      },
      {
        delayHours: 24,
        name: "Mulai",
        message: "Berikut cara memaksimalkan penggunaan akun Anda.",
      },
      {
        delayHours: 96,
        name: "Tindak lanjut",
        message: "Bagaimana kabarnya? Balas pesan ini jika Anda membutuhkan bantuan.",
      },
    ],
  },
  {
    id: "followup",
    label: "Rangkaian Tindak Lanjut",
    description: "Kirim pengingat otomatis setelah percakapan tidak lagi berlanjut.",
    triggerType: "no_reply",
    steps: [
      {
        delayHours: 24,
        name: "Tindak lanjut pertama",
        message: "Halo {{first_name}}, kami ingin menindaklanjuti percakapan terakhir kita.",
      },
      {
        delayHours: 72,
        name: "Tindak lanjut kedua",
        message:
          "Kami ingin memastikan pesan ini tidak terlewat. Beri tahu kami jika ada pertanyaan.",
      },
      {
        delayHours: 168,
        name: "Pesan terakhir",
        message: "Untuk saat ini kami akhiri dulu. Silakan hubungi kami kapan saja.",
      },
    ],
  },
  {
    id: "abandoned",
    label: "Rangkaian Prospek Tidak Aktif",
    description: "Jangkau kembali prospek yang belum melakukan konversi.",
    triggerType: "lead_stalled",
    steps: [
      {
        delayHours: 48,
        name: "Pengingat",
        message: "Masih tertarik? Kami siap menjawab pertanyaan Anda.",
      },
      {
        delayHours: 168,
        name: "Penawaran",
        message: "Nikmati diskon 10% jika Anda ingin melanjutkan kembali.",
      },
      {
        delayHours: 336,
        name: "Terakhir",
        message: "Kesempatan terakhir — penawaran segera berakhir.",
      },
    ],
  },
  {
    id: "promotional",
    label: "Rangkaian Promosi",
    description: "Jalankan promosi bertahap selama beberapa hari kepada suatu segmen.",
    triggerType: "manual",
    steps: [
      {
        delayHours: 0,
        name: "Pengumuman",
        message: "🎉 Ada kabar baik — penawaran terbaru kami sudah tersedia!",
      },
      { delayHours: 48, name: "Pengingat", message: "Jangan lewatkan — promosi segera berakhir." },
      {
        delayHours: 120,
        name: "Kesempatan terakhir",
        message: "Beberapa jam lagi untuk mendapatkan penawaran ini.",
      },
    ],
  },
  {
    id: "birthday",
    label: "Pesan Ulang Tahun",
    description: "Kirim ucapan ulang tahun secara otomatis kepada kontak.",
    triggerType: "birthday",
    steps: [
      {
        delayHours: 0,
        name: "Ucapan ulang tahun",
        message: "🎂 Selamat ulang tahun, {{first_name}}! Semoga hari Anda menyenangkan.",
      },
    ],
  },
  {
    id: "anniversary",
    label: "Pesan Hari Jadi",
    description: "Rayakan hari jadi pelanggan setiap tahun.",
    triggerType: "anniversary",
    steps: [
      {
        delayHours: 0,
        name: "Ucapan hari jadi",
        message: "🎊 Satu tahun yang luar biasa telah kita lalui bersama, {{first_name}}!",
      },
    ],
  },
];

/* -------- Queries -------- */

export function useScheduledCampaigns() {
  const { data: ws } = useCurrentWorkspace();
  return useQuery({
    queryKey: ["scheduled-campaigns", ws?.id],
    enabled: !!ws?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("campaigns")
        .select("*")
        .eq("workspace_id", ws!.id)
        .in("status", ["scheduled", "running", "paused"])
        .order("scheduled_at", { ascending: true, nullsFirst: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useRecurringCampaigns() {
  const { data: ws } = useCurrentWorkspace();
  return useQuery({
    queryKey: ["recurring-campaigns", ws?.id],
    enabled: !!ws?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("campaigns")
        .select("*")
        .eq("workspace_id", ws!.id)
        .eq("is_recurring", true)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useQueueHealth() {
  const { data: ws } = useCurrentWorkspace();
  return useQuery({
    queryKey: ["queue-health", ws?.id],
    enabled: !!ws?.id,
    refetchInterval: 15_000,
    queryFn: async () => {
      const statuses = ["pending", "processing", "sent", "failed", "skipped"] as const;
      const results = await Promise.all(
        statuses.map(async (s) => {
          const { count } = await supabase
            .from("campaign_dispatch_queue")
            .select("id", { count: "exact", head: true })
            .eq("workspace_id", ws!.id)
            .eq("status", s);
          return [s, count ?? 0] as const;
        }),
      );
      const map = Object.fromEntries(results) as Record<(typeof statuses)[number], number>;
      const oldestPending = await supabase
        .from("campaign_dispatch_queue")
        .select("run_at")
        .eq("workspace_id", ws!.id)
        .eq("status", "pending")
        .order("run_at", { ascending: true })
        .limit(1)
        .maybeSingle();
      return { ...map, oldestPending: oldestPending.data?.run_at ?? null };
    },
  });
}

export function useSchedulingRealtime() {
  const qc = useQueryClient();
  const { data: ws } = useCurrentWorkspace();
  useEffect(() => {
    if (!ws?.id) return;
    const ch = supabase
      .channel(`sched-${ws.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "campaigns", filter: `workspace_id=eq.${ws.id}` },
        () => {
          qc.invalidateQueries({ queryKey: ["scheduled-campaigns", ws.id] });
          qc.invalidateQueries({ queryKey: ["recurring-campaigns", ws.id] });
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "campaign_dispatch_queue",
          filter: `workspace_id=eq.${ws.id}`,
        },
        () => qc.invalidateQueries({ queryKey: ["queue-health", ws.id] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [qc, ws?.id]);
}

/* -------- Mutations -------- */

export type ScheduleInput = {
  campaignId: string;
  scheduledAt: string; // ISO
  timezone: string;
  sendWindow?: {
    startHour: number;
    endHour: number;
    days: number[]; // 0=Sun..6=Sat
    respect: boolean;
  } | null;
  throttlePerMinute?: number;
  isRecurring?: boolean;
  recurrenceRule?: {
    freq: "DAILY" | "WEEKLY" | "MONTHLY";
    interval: number;
    endDate?: string | null;
  } | null;
};

export function useScheduleCampaign() {
  const qc = useQueryClient();
  const { data: ws } = useCurrentWorkspace();
  return useMutation({
    mutationFn: async (input: ScheduleInput) => {
      const { data, error } = await supabase
        .from("campaigns")
        .update({
          status: "scheduled",
          scheduled_at: input.scheduledAt,
          timezone: input.timezone,
          send_window: input.sendWindow ?? null,
          throttle_per_minute: input.throttlePerMinute ?? 60,
          is_recurring: !!input.isRecurring,
          recurrence_rule: input.recurrenceRule ?? null,
        })
        .eq("id", input.campaignId)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["scheduled-campaigns", ws?.id] });
      qc.invalidateQueries({ queryKey: ["recurring-campaigns", ws?.id] });
      qc.invalidateQueries({ queryKey: ["campaigns", ws?.id] });
    },
  });
}

export function useCampaignAction() {
  const qc = useQueryClient();
  const { data: ws } = useCurrentWorkspace();
  return useMutation({
    mutationFn: async ({
      campaignId,
      action,
    }: {
      campaignId: string;
      action: "pause" | "resume" | "cancel";
    }) => {
      const nextStatus =
        action === "pause" ? "paused" : action === "resume" ? "scheduled" : "draft";
      const { error } = await supabase
        .from("campaigns")
        .update({ status: nextStatus })
        .eq("id", campaignId);
      if (error) throw error;
      if (action === "cancel") {
        await supabase
          .from("campaign_dispatch_queue")
          .update({ status: "skipped", processed_at: new Date().toISOString() })
          .eq("campaign_id", campaignId)
          .eq("status", "pending");
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["scheduled-campaigns", ws?.id] });
      qc.invalidateQueries({ queryKey: ["queue-health", ws?.id] });
    },
  });
}

export function useCreateDripFromPreset() {
  const qc = useQueryClient();
  const { data: ws } = useCurrentWorkspace();
  return useMutation({
    mutationFn: async ({ preset, name }: { preset: DripPreset; name?: string }) => {
      const cfg = DRIP_PRESETS.find((p) => p.id === preset);
      if (!cfg || !ws?.id) throw new Error("Invalid preset");
      const { data: seq, error } = await supabase
        .from("drip_sequences")
        .insert({
          workspace_id: ws.id,
          name: name ?? cfg.label,
          description: cfg.description,
          status: "draft",
          trigger_type: cfg.triggerType,
          trigger_config: {},
          respect_opt_out: true,
        })
        .select()
        .single();
      if (error) throw error;
      const stepsPayload = cfg.steps.map((s, i) => ({
        sequence_id: seq.id,
        step_order: i + 1,
        step_type: "message",
        name: s.name,
        delay_seconds: s.delayHours * 3600,
        message_body: s.message,
      }));
      const { error: stepsErr } = await sbAny(supabase).from("drip_steps").insert(stepsPayload);
      if (stepsErr) throw stepsErr;
      return seq;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["drip-sequences", ws?.id] });
    },
  });
}

export function useAllCampaigns() {
  const { data: ws } = useCurrentWorkspace();
  return useQuery({
    queryKey: ["all-campaigns-brief", ws?.id],
    enabled: !!ws?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("campaigns")
        .select("id, name, status, scheduled_at, is_recurring")
        .eq("workspace_id", ws!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}
