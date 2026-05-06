
ALTER TABLE public.usage_tracking ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION public.start_usage_clock()
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid UUID := auth.uid();
  _started TIMESTAMPTZ;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  INSERT INTO public.usage_tracking (user_id, started_at, last_active_at)
  VALUES (_uid, now(), now())
  ON CONFLICT (user_id) DO UPDATE
    SET started_at = COALESCE(public.usage_tracking.started_at, now()),
        last_active_at = now()
  RETURNING started_at INTO _started;

  RETURN _started;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.start_usage_clock() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_usage_clock() TO authenticated;
