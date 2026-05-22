ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS student_email_verified BOOLEAN NOT NULL DEFAULT false;

UPDATE public.profiles
SET student_email_verified = true
WHERE student_verified_email IS NOT NULL
  AND student_verified_email <> '';

CREATE INDEX IF NOT EXISTS idx_profiles_student_email_verified
ON public.profiles (user_id, student_email_verified);