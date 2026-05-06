
-- Allow new plan values
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_plan_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_plan_check CHECK (plan IN ('free','student','premium','pro'));
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS student_verified_email TEXT;

-- Monthly usage table
CREATE TABLE IF NOT EXISTS public.monthly_usage (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  period_start DATE NOT NULL,
  messages_used INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, period_start)
);

ALTER TABLE public.monthly_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own monthly usage" ON public.monthly_usage
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Users insert own monthly usage" ON public.monthly_usage
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own monthly usage" ON public.monthly_usage
  FOR UPDATE TO authenticated USING (auth.uid() = user_id);

-- Student verification codes
CREATE TABLE IF NOT EXISTS public.student_verifications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.student_verifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own verifications" ON public.student_verifications
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Increment message usage (server-side limits)
CREATE OR REPLACE FUNCTION public.increment_message_usage()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid UUID := auth.uid();
  _plan TEXT;
  _limit INT;
  _period DATE := date_trunc('month', now())::date;
  _new_total INT;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT plan INTO _plan FROM public.profiles WHERE user_id = _uid;
  _plan := COALESCE(_plan, 'free');

  _limit := CASE _plan
    WHEN 'student' THEN 200
    WHEN 'premium' THEN 500
    WHEN 'pro' THEN 1000
    ELSE 999999  -- free is gated by 25-min timer, not message count
  END;

  INSERT INTO public.monthly_usage (user_id, period_start, messages_used)
  VALUES (_uid, _period, 1)
  ON CONFLICT (user_id, period_start) DO UPDATE
    SET messages_used = public.monthly_usage.messages_used + 1,
        updated_at = now()
  RETURNING messages_used INTO _new_total;

  RETURN jsonb_build_object(
    'plan', _plan,
    'limit', _limit,
    'messages_used', _new_total,
    'limit_reached', _new_total > _limit
  );
END;
$$;
