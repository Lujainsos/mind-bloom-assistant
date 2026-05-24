
-- 1. PROFILES: prevent privilege escalation via column-level trigger
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only allow privileged columns to change when invoked by service_role
  -- (edge functions / webhooks using the service role key bypass RLS but still hit this trigger).
  IF current_setting('role', true) = 'service_role' OR auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF NEW.plan IS DISTINCT FROM OLD.plan THEN
    RAISE EXCEPTION 'Not allowed to modify plan';
  END IF;
  IF NEW.paddle_subscription_id IS DISTINCT FROM OLD.paddle_subscription_id THEN
    RAISE EXCEPTION 'Not allowed to modify paddle_subscription_id';
  END IF;
  IF NEW.paddle_customer_id IS DISTINCT FROM OLD.paddle_customer_id THEN
    RAISE EXCEPTION 'Not allowed to modify paddle_customer_id';
  END IF;
  IF NEW.student_email_verified IS DISTINCT FROM OLD.student_email_verified THEN
    RAISE EXCEPTION 'Not allowed to modify student_email_verified';
  END IF;
  IF NEW.student_verified_email IS DISTINCT FROM OLD.student_verified_email THEN
    RAISE EXCEPTION 'Not allowed to modify student_verified_email';
  END IF;
  IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Not allowed to modify user_id';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_prevent_escalation ON public.profiles;
CREATE TRIGGER profiles_prevent_escalation
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- 2. MOOD ENTRIES: add owner-scoped UPDATE policy
CREATE POLICY "Users can update own moods"
ON public.mood_entries
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- 3. STUDENT VERIFICATIONS: explicit deny INSERT/DELETE for clients
-- (Edge functions use service_role and bypass RLS.)
CREATE POLICY "Deny client insert on verifications"
ON public.student_verifications
FOR INSERT
TO authenticated
WITH CHECK (false);

CREATE POLICY "Deny client delete on verifications"
ON public.student_verifications
FOR DELETE
TO authenticated
USING (false);

CREATE POLICY "Deny client update on verifications"
ON public.student_verifications
FOR UPDATE
TO authenticated
USING (false)
WITH CHECK (false);

-- 4. Lock down trigger-only SECURITY DEFINER function from being called directly
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
