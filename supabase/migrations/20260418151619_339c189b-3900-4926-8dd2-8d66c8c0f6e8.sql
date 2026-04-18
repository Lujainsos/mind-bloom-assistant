-- Add avatar column to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar TEXT;

-- Upgrade gpurple48@gmail.com to premium
UPDATE public.profiles
SET plan = 'premium', updated_at = now()
WHERE user_id = (SELECT id FROM auth.users WHERE email = 'gpurple48@gmail.com');

-- Insert profile if it doesn't exist yet (in case)
INSERT INTO public.profiles (user_id, plan)
SELECT id, 'premium' FROM auth.users
WHERE email = 'gpurple48@gmail.com'
  AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = auth.users.id);