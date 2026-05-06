import { useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export const FREE_LIMIT_SECONDS = 25 * 60; // 25 minutes total — wall-clock from first session entry

/**
 * Free-plan usage timer.
 * Wall-clock based: once the user enters chat for the first time, `started_at` is
 * recorded server-side and the 25-minute countdown runs in real time — even if
 * they close the tab, log out, or come back days later.
 *
 * `enabled=true` means: this user should be running the clock (free plan + on chat page).
 */
export const useUsageTracker = (enabled: boolean) => {
  const { user } = useAuth();
  const [startedAt, setStartedAt] = useState<Date | null>(null);
  const [now, setNow] = useState<Date>(new Date());
  const [loading, setLoading] = useState(true);
  const startingRef = useRef(false);

  // Fetch existing started_at (or start the clock now if first entry)
  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      if (!user) {
        setStartedAt(null);
        setLoading(false);
        return;
      }
      const { data } = await (supabase as any)
        .from("usage_tracking")
        .select("started_at")
        .eq("user_id", user.id)
        .maybeSingle();

      if (cancelled) return;

      if (data?.started_at) {
        setStartedAt(new Date(data.started_at));
        setLoading(false);
        return;
      }

      // No clock yet — start it only if enabled (i.e. user is entering chat now)
      if (enabled && !startingRef.current) {
        startingRef.current = true;
        const { data: started } = await (supabase as any).rpc("start_usage_clock");
        if (started && !cancelled) setStartedAt(new Date(started));
      }
      setLoading(false);
    };
    init();
    return () => { cancelled = true; };
  }, [user, enabled]);

  // Tick once per second to update remaining time
  useEffect(() => {
    if (!startedAt) return;
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, [startedAt]);

  const totalSeconds = startedAt
    ? Math.max(0, Math.floor((now.getTime() - startedAt.getTime()) / 1000))
    : 0;
  const remainingSeconds = startedAt ? Math.max(0, FREE_LIMIT_SECONDS - totalSeconds) : null;
  const isLimitReached = startedAt != null && totalSeconds >= FREE_LIMIT_SECONDS;

  const refetch = useCallback(async () => {
    if (!user) return;
    const { data } = await (supabase as any)
      .from("usage_tracking")
      .select("started_at")
      .eq("user_id", user.id)
      .maybeSingle();
    if (data?.started_at) setStartedAt(new Date(data.started_at));
  }, [user]);

  const flush = useCallback(async () => { /* no-op: clock is wall-time based */ }, []);

  return { totalSeconds, remainingSeconds, isLimitReached, loading, refetch, flush };
};
