CREATE TABLE public.helpdesk_qr_intakes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  department_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  sla_policy_id uuid NOT NULL REFERENCES public.sla_policies(id) ON DELETE RESTRICT,
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  last_submitted_at timestamptz
);

CREATE INDEX idx_helpdesk_qr_intakes_workspace
  ON public.helpdesk_qr_intakes(workspace_id, created_at DESC);
CREATE INDEX idx_helpdesk_qr_intakes_department
  ON public.helpdesk_qr_intakes(department_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.helpdesk_qr_intakes TO authenticated;
GRANT ALL ON public.helpdesk_qr_intakes TO service_role;
ALTER TABLE public.helpdesk_qr_intakes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "helpdesk QR intake admins manage"
  ON public.helpdesk_qr_intakes FOR ALL TO authenticated
  USING (public.has_workspace_role(
    workspace_id, auth.uid(), ARRAY['owner'::workspace_role, 'admin'::workspace_role]
  ))
  WITH CHECK (public.has_workspace_role(
    workspace_id, auth.uid(), ARRAY['owner'::workspace_role, 'admin'::workspace_role]
  ));
CREATE TRIGGER trg_helpdesk_qr_intakes_updated
  BEFORE UPDATE ON public.helpdesk_qr_intakes
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE public.helpdesk_qr_submissions (
  intake_id uuid NOT NULL REFERENCES public.helpdesk_qr_intakes(id) ON DELETE CASCADE,
  idempotency_key uuid NOT NULL,
  ticket_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (intake_id, idempotency_key)
);
GRANT ALL ON public.helpdesk_qr_submissions TO service_role;
ALTER TABLE public.helpdesk_qr_submissions ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_helpdesk_qr_submissions_ticket ON public.helpdesk_qr_submissions(ticket_id);

CREATE TABLE public.helpdesk_qr_rate_limits (
  intake_id uuid NOT NULL REFERENCES public.helpdesk_qr_intakes(id) ON DELETE CASCADE,
  request_hash text NOT NULL CHECK (request_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz NOT NULL DEFAULT now(),
  request_count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (intake_id, request_hash)
);
GRANT ALL ON public.helpdesk_qr_rate_limits TO service_role;
ALTER TABLE public.helpdesk_qr_rate_limits ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.helpdesk_qr_sla_due_at(
  _workspace_id uuid,
  _started_at timestamptz,
  _minutes integer,
  _business_hours_only boolean
)
RETURNS timestamptz
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _timezone text := 'UTC';
  _schedule jsonb;
  _holidays jsonb := '[]'::jsonb;
  _day date;
  _day_key text;
  _hours jsonb;
  _open_time time;
  _close_time time;
  _day_open timestamptz;
  _day_close timestamptz;
  _cursor timestamptz := _started_at;
  _segment_start timestamptz;
  _available integer;
  _remaining integer := _minutes;
  _days_checked integer := 0;
BEGIN
  IF _minutes IS NULL THEN RETURN NULL; END IF;
  IF _minutes < 0 THEN RAISE EXCEPTION 'SLA minutes cannot be negative'; END IF;
  IF NOT _business_hours_only THEN
    RETURN _started_at + make_interval(mins => _minutes);
  END IF;

  SELECT bh.timezone, bh.weekly_schedule, bh.holidays
    INTO _timezone, _schedule, _holidays
    FROM public.business_hours bh
    WHERE bh.workspace_id = _workspace_id;

  IF _schedule IS NULL THEN
    _schedule := jsonb_build_object(
      'mon', jsonb_build_object('open','09:00','close','17:00','enabled',true),
      'tue', jsonb_build_object('open','09:00','close','17:00','enabled',true),
      'wed', jsonb_build_object('open','09:00','close','17:00','enabled',true),
      'thu', jsonb_build_object('open','09:00','close','17:00','enabled',true),
      'fri', jsonb_build_object('open','09:00','close','17:00','enabled',true),
      'sat', jsonb_build_object('open','09:00','close','17:00','enabled',false),
      'sun', jsonb_build_object('open','09:00','close','17:00','enabled',false)
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = _timezone) THEN
    RAISE EXCEPTION 'Invalid business-hours timezone';
  END IF;

  WHILE _remaining > 0 LOOP
    _days_checked := _days_checked + 1;
    IF _days_checked > 3660 THEN
      RAISE EXCEPTION 'Could not calculate SLA deadline within ten years';
    END IF;

    _day := (_cursor AT TIME ZONE _timezone)::date;
    _day_key := CASE EXTRACT(ISODOW FROM _day)::integer
      WHEN 1 THEN 'mon'
      WHEN 2 THEN 'tue'
      WHEN 3 THEN 'wed'
      WHEN 4 THEN 'thu'
      WHEN 5 THEN 'fri'
      WHEN 6 THEN 'sat'
      ELSE 'sun'
    END;
    _hours := _schedule -> _day_key;

    IF COALESCE((_hours ->> 'enabled')::boolean, false)
      AND NOT COALESCE(_holidays ? _day::text, false)
      AND NOT EXISTS (
        SELECT 1
        FROM public.sla_holidays h
        WHERE h.workspace_id = _workspace_id
          AND (
            h.holiday_date = _day
            OR (
              h.recurring_yearly
              AND EXTRACT(MONTH FROM h.holiday_date) = EXTRACT(MONTH FROM _day)
              AND EXTRACT(DAY FROM h.holiday_date) = EXTRACT(DAY FROM _day)
            )
          )
      )
    THEN
      _open_time := NULLIF(_hours ->> 'open', '')::time;
      _close_time := NULLIF(_hours ->> 'close', '')::time;
      IF _open_time IS NOT NULL AND _close_time IS NOT NULL THEN
        IF _close_time <= _open_time THEN
          RAISE EXCEPTION 'Business-hours closing time must be after opening time';
        END IF;
        _day_open := (_day + _open_time) AT TIME ZONE _timezone;
        _day_close := (_day + _close_time) AT TIME ZONE _timezone;
        _segment_start := GREATEST(_cursor, _day_open);
        IF _segment_start < _day_close THEN
          _available := FLOOR(EXTRACT(EPOCH FROM (_day_close - _segment_start)) / 60)::integer;
          IF _remaining <= _available THEN
            RETURN _segment_start + make_interval(mins => _remaining);
          END IF;
          _remaining := _remaining - _available;
        END IF;
      END IF;
    END IF;

    _cursor := ((_day + 1)::timestamp) AT TIME ZONE _timezone;
  END LOOP;

  RETURN _cursor;
END;
$$;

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
  _ticket_id uuid;
  _contact_id uuid;
  _new_ticket_id uuid;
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

  IF NOT EXISTS (
    SELECT 1 FROM public.departments d
    WHERE d.id = _intake.department_id
      AND d.workspace_id = _intake.workspace_id
      AND d.is_active
  ) THEN
    RAISE EXCEPTION 'QR_FORM_UNAVAILABLE';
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
    department_id, description, last_message_at, last_message_from,
    last_message_preview, metadata
  )
  VALUES (
    _intake.workspace_id, _contact_id, 'open', 'webchat',
    trim(_summary), 'normal', _intake.department_id, trim(_description),
    _created_at, 'contact', left(trim(_description), 200),
    jsonb_build_object('source', 'helpdesk_qr', 'qr_intake_id', _intake.id)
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

REVOKE ALL ON FUNCTION public.helpdesk_qr_sla_due_at(uuid, timestamptz, integer, boolean)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.submit_helpdesk_qr_intake(text, uuid, text, text, text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.helpdesk_qr_sla_due_at(uuid, timestamptz, integer, boolean)
  TO service_role;
GRANT EXECUTE ON FUNCTION public.submit_helpdesk_qr_intake(text, uuid, text, text, text, text, text)
  TO service_role;
