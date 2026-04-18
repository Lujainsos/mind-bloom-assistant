CREATE TABLE public.session_summaries (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  conversation_id UUID NOT NULL,
  topic TEXT,
  dominant_emotion TEXT,
  triggers TEXT,
  insight TEXT,
  suggestion TEXT,
  message_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_session_summaries_user_created ON public.session_summaries(user_id, created_at DESC);
CREATE UNIQUE INDEX idx_session_summaries_conv ON public.session_summaries(conversation_id);

ALTER TABLE public.session_summaries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own summaries"
ON public.session_summaries FOR SELECT
TO authenticated
USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users insert own summaries"
ON public.session_summaries FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users delete own summaries"
ON public.session_summaries FOR DELETE
TO authenticated
USING (auth.uid() = user_id);