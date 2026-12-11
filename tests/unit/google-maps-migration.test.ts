import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = resolve(
  process.cwd(),
  "supabase/migrations/20261207190000_marketing_google_place_ids.sql",
);

describe("Google Maps prospect migration", () => {
  it("enables RLS and restricts access to workspace members", () => {
    const sql = readFileSync(migrationPath, "utf8");

    expect(sql).toContain("ALTER TABLE public.google_maps_prospect_ids ENABLE ROW LEVEL SECURITY");
    expect(sql).toContain("FROM public.workspace_members");
    expect(sql).toContain("WHERE user_id = auth.uid()");
    expect(sql).toContain("WITH CHECK");
  });

  it("grants only authenticated CRUD and service-role access", () => {
    const sql = readFileSync(migrationPath, "utf8");

    expect(sql).toContain(
      "GRANT SELECT, INSERT, DELETE ON public.google_maps_prospect_ids TO authenticated",
    );
    expect(sql).toContain("GRANT ALL ON public.google_maps_prospect_ids TO service_role");
  });
});
