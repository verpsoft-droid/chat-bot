import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { sbAny } from "@/lib/supabase/untyped";

const BodySchema = z.object({
  public_token: z.string().min(6).max(64),
  response_token: z.string().min(6).max(64),
});

export const Route = createFileRoute("/api/public/surveys/review-click")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = await request.json().catch(() => ({}));
        const parsed = BodySchema.safeParse(body);
        if (!parsed.success) {
          return new Response(JSON.stringify({ error: "Invalid input" }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          });
        }

        const { supabaseAdmin } = await import("@/lib/demo/admin-write-guard.server");
        const { data: survey, error } = await sbAny(supabaseAdmin)
          .from("csat_surveys")
          .select("id, workspace_id")
          .eq("public_token", parsed.data.public_token)
          .maybeSingle();
        if (error || !survey) {
          return new Response(JSON.stringify({ error: "Survey not found" }), {
            status: 404,
            headers: { "Content-Type": "application/json" },
          });
        }

        const workspaceId = (survey as { workspace_id: string }).workspace_id;
        const { data: row } = await sbAny(supabaseAdmin)
          .from("csat_responses")
          .select("id, metadata")
          .eq("response_token", parsed.data.response_token)
          .eq("workspace_id", workspaceId)
          .maybeSingle();
        if (!row) {
          return new Response(JSON.stringify({ error: "Response not found" }), {
            status: 404,
            headers: { "Content-Type": "application/json" },
          });
        }

        const currentMetadata =
          typeof (row as { metadata?: unknown }).metadata === "object" &&
          (row as { metadata?: unknown }).metadata !== null
            ? (row as { metadata: Record<string, unknown> }).metadata
            : {};
        await sbAny(supabaseAdmin)
          .from("csat_responses")
          .update({
            metadata: {
              ...currentMetadata,
              google_review_clicked: true,
              google_review_clicked_at: new Date().toISOString(),
            },
          } as never)
          .eq("id", (row as { id: string }).id)
          .eq("workspace_id", workspaceId);

        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
