CREATE TABLE IF NOT EXISTS public.helpdesk_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  department_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  name text NOT NULL,
  location text,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, department_id, name)
);

CREATE INDEX IF NOT EXISTS idx_helpdesk_units_department
  ON public.helpdesk_units(workspace_id, department_id, is_active);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.helpdesk_units TO authenticated;
GRANT ALL ON public.helpdesk_units TO service_role;
ALTER TABLE public.helpdesk_units ENABLE ROW LEVEL SECURITY;
CREATE POLICY "helpdesk units workspace members manage"
  ON public.helpdesk_units FOR ALL TO authenticated
  USING (public.is_workspace_member(workspace_id, auth.uid()))
  WITH CHECK (public.is_workspace_member(workspace_id, auth.uid()));
CREATE TRIGGER trg_helpdesk_units_updated
  BEFORE UPDATE ON public.helpdesk_units
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE IF NOT EXISTS public.helpdesk_unit_duty_rosters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  department_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  unit_id uuid REFERENCES public.helpdesk_units(id) ON DELETE CASCADE,
  manager_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS idx_helpdesk_duty_rosters_active
  ON public.helpdesk_unit_duty_rosters(workspace_id, department_id, unit_id, is_active, starts_at, ends_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.helpdesk_unit_duty_rosters TO authenticated;
GRANT ALL ON public.helpdesk_unit_duty_rosters TO service_role;
ALTER TABLE public.helpdesk_unit_duty_rosters ENABLE ROW LEVEL SECURITY;
CREATE POLICY "helpdesk duty rosters workspace members manage"
  ON public.helpdesk_unit_duty_rosters FOR ALL TO authenticated
  USING (public.is_workspace_member(workspace_id, auth.uid()))
  WITH CHECK (public.is_workspace_member(workspace_id, auth.uid()));
CREATE TRIGGER trg_helpdesk_unit_duty_rosters_updated
  BEFORE UPDATE ON public.helpdesk_unit_duty_rosters
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

ALTER TABLE public.helpdesk_qr_intakes
  ADD COLUMN IF NOT EXISTS unit_id uuid REFERENCES public.helpdesk_units(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_helpdesk_qr_intakes_unit
  ON public.helpdesk_qr_intakes(unit_id);

CREATE OR REPLACE FUNCTION public.submit_helpdesk_qr_intake(
  _token_hash text,
  _idempotency_key uuid,
  _request_hash text,
  _contact_name text,
  _phone text,
  _summary text,
  _description text
)
RETURNS TABLE (
  ticket_id uuid,
  ticket_number bigint,
  first_response_due_at timestamptz,
  resolution_due_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _intake public.helpdesk_qr_intakes%ROWTYPE;
  _policy public.sla_policies%ROWTYPE;
  _department public.departments%ROWTYPE;
  _unit public.helpdesk_units%ROWTYPE;
  _ticket_id uuid;
  _contact_id uuid;
  _new_ticket_id uuid;
  _manager_user_id uuid;
  _manager_source text;
  _request_count integer;
  _created_at timestamptz := now();
  _first_due timestamptz;
  _resolution_due timestamptz;
BEGIN
  IF _token_hash !~ '^[0-9a-f]{64}$'
    OR _request_hash !~ '^[0-9a-f]{64}$'
    OR _idempotency_key IS NULL
  THEN
    RAISE EXCEPTION 'QR_FORM_UNAVAILABLE';
  END IF;

  SELECT * INTO _intake
    FROM public.helpdesk_qr_intakes
    WHERE token_hash = _token_hash
    FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'QR_FORM_UNAVAILABLE'; END IF;

  PERFORM pg_advisory_xact_lock(
    hashtextextended(_intake.id::text || ':' || _idempotency_key::text, 0)
  );
  SELECT s.ticket_id INTO _ticket_id
    FROM public.helpdesk_qr_submissions s
    WHERE s.intake_id = _intake.id AND s.idempotency_key = _idempotency_key;
  IF FOUND THEN
    RETURN QUERY
      SELECT c.id, c.ticket_number, t.first_response_due_at, t.resolution_due_at
      FROM public.conversations c
      LEFT JOIN public.ticket_sla_tracking t ON t.ticket_id = c.id
      WHERE c.id = _ticket_id;
    RETURN;
  END IF;

  IF NOT _intake.is_active THEN RAISE EXCEPTION 'QR_FORM_UNAVAILABLE'; END IF;
  IF length(trim(_contact_name)) NOT BETWEEN 1 AND 120
    OR length(trim(_phone)) NOT BETWEEN 8 AND 24
    OR length(trim(_summary)) NOT BETWEEN 3 AND 150
    OR length(trim(_description)) NOT BETWEEN 3 AND 3000
  THEN
    RAISE EXCEPTION 'QR_FORM_INVALID';
  END IF;

  DELETE FROM public.helpdesk_qr_rate_limits r
    WHERE r.intake_id = _intake.id
      AND r.window_started_at < now() - interval '1 day';
  INSERT INTO public.helpdesk_qr_rate_limits(intake_id, request_hash, window_started_at, request_count)
    VALUES (_intake.id, _request_hash, now(), 1)
    ON CONFLICT (intake_id, request_hash) DO UPDATE SET
      window_started_at = CASE
        WHEN public.helpdesk_qr_rate_limits.window_started_at <= now() - interval '15 minutes'
        THEN now()
        ELSE public.helpdesk_qr_rate_limits.window_started_at
      END,
      request_count = CASE
        WHEN public.helpdesk_qr_rate_limits.window_started_at <= now() - interval '15 minutes'
        THEN 1
        ELSE public.helpdesk_qr_rate_limits.request_count + 1
      END
    RETURNING request_count INTO _request_count;
  IF _request_count > 5 THEN
    RETURN QUERY SELECT NULL::uuid, 0::bigint, NULL::timestamptz, NULL::timestamptz;
    RETURN;
  END IF;

  SELECT * INTO _policy
    FROM public.sla_policies p
    WHERE p.id = _intake.sla_policy_id
      AND p.workspace_id = _intake.workspace_id
      AND p.is_active
      AND 'normal'::public.conversation_priority = ANY(p.priorities);
  IF NOT FOUND OR _policy.first_response_minutes IS NULL OR _policy.resolution_minutes IS NULL THEN
    RAISE EXCEPTION 'QR_SLA_POLICY_UNAVAILABLE';
  END IF;

  SELECT * INTO _department
    FROM public.departments d
    WHERE d.id = _intake.department_id
      AND d.workspace_id = _intake.workspace_id
      AND d.is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'QR_FORM_UNAVAILABLE'; END IF;

  IF _intake.unit_id IS NOT NULL THEN
    SELECT * INTO _unit
      FROM public.helpdesk_units u
      WHERE u.id = _intake.unit_id
        AND u.workspace_id = _intake.workspace_id
        AND u.department_id = _intake.department_id
        AND u.is_active;
    IF NOT FOUND THEN RAISE EXCEPTION 'QR_FORM_UNAVAILABLE'; END IF;

    SELECT r.manager_user_id INTO _manager_user_id
      FROM public.helpdesk_unit_duty_rosters r
      WHERE r.workspace_id = _intake.workspace_id
        AND r.department_id = _intake.department_id
        AND r.unit_id = _intake.unit_id
        AND r.is_active
        AND r.starts_at <= _created_at
        AND r.ends_at > _created_at
      ORDER BY r.starts_at DESC
      LIMIT 1;
  END IF;

  IF _manager_user_id IS NULL THEN
    SELECT r.manager_user_id INTO _manager_user_id
      FROM public.helpdesk_unit_duty_rosters r
      WHERE r.workspace_id = _intake.workspace_id
        AND r.department_id = _intake.department_id
        AND r.unit_id IS NULL
        AND r.is_active
        AND r.starts_at <= _created_at
        AND r.ends_at > _created_at
      ORDER BY r.starts_at DESC
      LIMIT 1;
  END IF;

  IF _manager_user_id IS NOT NULL THEN
    _manager_source := 'on_duty';
  ELSE
    _manager_user_id := _department.fallback_agent_id;
    IF _manager_user_id IS NOT NULL THEN
      _manager_source := 'fallback';
    END IF;
  END IF;

  INSERT INTO public.contacts(
    workspace_id, name, display_name, phone, phones, source
  )
  VALUES (
    _intake.workspace_id,
    trim(_contact_name),
    trim(_contact_name),
    NULL,
    jsonb_build_array(jsonb_build_object(
      'number', trim(_phone), 'label', 'mobile', 'is_primary', true
    )),
    'helpdesk_qr'
  )
  RETURNING id INTO _contact_id;

  INSERT INTO public.conversations(
    workspace_id, contact_id, status, channel, subject, priority,
    department_id, assigned_to, assigned_at, description,
    last_message_at, last_message_from, last_message_preview, metadata
  )
  VALUES (
    _intake.workspace_id, _contact_id, 'open', 'webchat',
    trim(_summary), 'normal', _intake.department_id, _manager_user_id,
    CASE WHEN _manager_user_id IS NULL THEN NULL ELSE _created_at END,
    trim(_description), _created_at, 'contact', left(trim(_description), 200),
    jsonb_build_object(
      'source', 'helpdesk_qr',
      'qr_intake_id', _intake.id,
      'unit_id', _intake.unit_id,
      'unit_name', NULLIF(_unit.name, ''),
      'manager_on_duty_id', _manager_user_id,
      'manager_assignment_source', _manager_source
    )
  )
  RETURNING id INTO _new_ticket_id;

  INSERT INTO public.messages(
    workspace_id, conversation_id, direction, message_type, status, body,
    from_address, delivered_at, metadata
  )
  VALUES (
    _intake.workspace_id, _new_ticket_id, 'inbound', 'text', 'delivered',
    trim(_description), trim(_phone), _created_at,
    jsonb_build_object('source', 'helpdesk_qr')
  );

  _first_due := public.helpdesk_qr_sla_due_at(
    _intake.workspace_id, _created_at, _policy.first_response_minutes, _policy.business_hours_only
  );
  _resolution_due := public.helpdesk_qr_sla_due_at(
    _intake.workspace_id, _created_at, _policy.resolution_minutes, _policy.business_hours_only
  );

  INSERT INTO public.ticket_sla_tracking(
    workspace_id, ticket_id, sla_policy_id, first_response_due_at, resolution_due_at, paused
  )
  VALUES (
    _intake.workspace_id, _new_ticket_id, _policy.id, _first_due, _resolution_due, false
  );

  INSERT INTO public.conversation_sla(
    workspace_id, conversation_id, policy_id, started_at,
    first_response_due_at, resolution_due_at
  )
  VALUES (
    _intake.workspace_id, _new_ticket_id, _policy.id, _created_at, _first_due, _resolution_due
  )
  ON CONFLICT (conversation_id) DO UPDATE SET
    policy_id = EXCLUDED.policy_id,
    first_response_due_at = EXCLUDED.first_response_due_at,
    resolution_due_at = EXCLUDED.resolution_due_at,
    updated_at = now();

  INSERT INTO public.helpdesk_qr_submissions(intake_id, idempotency_key, ticket_id)
    VALUES (_intake.id, _idempotency_key, _new_ticket_id);
  UPDATE public.helpdesk_qr_intakes
    SET last_submitted_at = _created_at
    WHERE id = _intake.id;

  RETURN QUERY
    SELECT c.id, c.ticket_number, t.first_response_due_at, t.resolution_due_at
    FROM public.conversations c
    JOIN public.ticket_sla_tracking t ON t.ticket_id = c.id
    WHERE c.id = _new_ticket_id;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_helpdesk_qr_intake(text, uuid, text, text, text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_helpdesk_qr_intake(text, uuid, text, text, text, text, text)
  TO service_role;
