
-- 1. Restrict {public} role policies to {authenticated} on user-owned tables

-- conversations
DROP POLICY IF EXISTS "Users can create own conversations" ON public.conversations;
DROP POLICY IF EXISTS "Users can delete own conversations" ON public.conversations;
DROP POLICY IF EXISTS "Users can update own conversations" ON public.conversations;
DROP POLICY IF EXISTS "Users can view own conversations" ON public.conversations;

CREATE POLICY "Users can create own conversations" ON public.conversations
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete own conversations" ON public.conversations
  FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can update own conversations" ON public.conversations
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can view own conversations" ON public.conversations
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- messages
DROP POLICY IF EXISTS "Users can create messages in own conversations" ON public.messages;
DROP POLICY IF EXISTS "Users can view own messages" ON public.messages;

CREATE POLICY "Users can create messages in own conversations" ON public.messages
  FOR INSERT TO authenticated WITH CHECK (EXISTS (
    SELECT 1 FROM public.conversations
    WHERE conversations.id = messages.conversation_id AND conversations.user_id = auth.uid()
  ));
CREATE POLICY "Users can view own messages" ON public.messages
  FOR SELECT TO authenticated USING (EXISTS (
    SELECT 1 FROM public.conversations
    WHERE conversations.id = messages.conversation_id AND conversations.user_id = auth.uid()
  ));

-- profiles
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;

CREATE POLICY "Users can insert own profile" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- journal_entries
DROP POLICY IF EXISTS "Users delete own journal" ON public.journal_entries;
DROP POLICY IF EXISTS "Users insert own journal" ON public.journal_entries;
DROP POLICY IF EXISTS "Users update own journal" ON public.journal_entries;
DROP POLICY IF EXISTS "Users view own journal" ON public.journal_entries;

CREATE POLICY "Users delete own journal" ON public.journal_entries
  FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own journal" ON public.journal_entries
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own journal" ON public.journal_entries
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users view own journal" ON public.journal_entries
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- mood_entries
DROP POLICY IF EXISTS "Users can create own moods" ON public.mood_entries;
DROP POLICY IF EXISTS "Users can delete own moods" ON public.mood_entries;
DROP POLICY IF EXISTS "Users can view own moods" ON public.mood_entries;

CREATE POLICY "Users can create own moods" ON public.mood_entries
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete own moods" ON public.mood_entries
  FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can view own moods" ON public.mood_entries
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- 2. Hide code_hash from student_verifications SELECT (revoke column SELECT)
REVOKE SELECT ON public.student_verifications FROM authenticated, anon;
GRANT SELECT (id, user_id, email, expires_at, consumed_at, created_at) ON public.student_verifications TO authenticated;
GRANT ALL ON public.student_verifications TO service_role;

-- 3. Remove messages from realtime publication (app does not use realtime)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'messages'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime DROP TABLE public.messages';
  END IF;
END $$;
