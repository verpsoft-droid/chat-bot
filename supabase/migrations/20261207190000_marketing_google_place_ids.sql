CREATE TABLE IF NOT EXISTS public.google_maps_prospect_ids (
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  place_id text NOT NULL CHECK (length(place_id) BETWEEN 5 AND 255),
  added_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, place_id)
);

GRANT SELECT, INSERT, DELETE ON public.google_maps_prospect_ids TO authenticated;
GRANT ALL ON public.google_maps_prospect_ids TO service_role;

ALTER TABLE public.google_maps_prospect_ids ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Google Maps prospect IDs workspace access"
  ON public.google_maps_prospect_ids;
CREATE POLICY "Google Maps prospect IDs workspace access"
  ON public.google_maps_prospect_ids
  FOR ALL TO authenticated
  USING (
    workspace_id IN (
      SELECT workspace_id
      FROM public.workspace_members
      WHERE user_id = auth.uid()
    )
  )
  WITH CHECK (
    workspace_id IN (
      SELECT workspace_id
      FROM public.workspace_members
      WHERE user_id = auth.uid()
    )
  );
