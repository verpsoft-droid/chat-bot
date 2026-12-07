import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getAiAnalytics, type AiAnalyticsReport } from "@/lib/ai/analytics.functions";

export type { AiAnalyticsReport };

const usdIdrRateSchema = z.object({
  base: z.literal("USD"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  rates: z.object({ IDR: z.number().positive() }),
});

export function useAiAnalytics(workspaceId: string | undefined, days: number) {
  const fn = useServerFn(getAiAnalytics);
  return useQuery({
    queryKey: ["ai-analytics", workspaceId, days],
    queryFn: () => fn({ data: { workspaceId: workspaceId!, days } }),
    enabled: !!workspaceId,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useUsdIdrRate() {
  return useQuery({
    queryKey: ["exchange-rate", "USD", "IDR"],
    queryFn: async () => {
      const response = await fetch("https://api.frankfurter.dev/v1/latest?base=USD&symbols=IDR", {
        headers: { Accept: "application/json" },
      });
      if (!response.ok) {
        throw new Error(`Layanan kurs USD/IDR merespons dengan status ${response.status}.`);
      }

      const result = usdIdrRateSchema.safeParse(await response.json());
      if (!result.success) {
        throw new Error("Layanan kurs USD/IDR mengirim data yang tidak valid.");
      }

      return { rate: result.data.rates.IDR, date: result.data.date };
    },
    enabled: typeof window !== "undefined",
    staleTime: 60 * 60 * 1000,
    refetchInterval: 60 * 60 * 1000,
    refetchOnWindowFocus: true,
  });
}
