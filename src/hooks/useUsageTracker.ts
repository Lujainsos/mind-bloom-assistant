import { useEffect, useRef, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export const FREE_LIMIT_SECONDS = 25 * 60; // 25 minutes total, ever
const SYNC_INTERVAL_MS = 15_000; // push every 15s

/**
 * Tracks total app usage (in seconds) for the current user.
 * Server-side total is the source of truth; we accumulate locally then flush.
 * `enabled` controls whether the timer is actively counting (e.g. only on /chat).
 */
export const useUsageTracker = (enabled: boolean) => {
  const { user } = useAuth();
  const [totalSeconds, setTotalSeconds] = useState<number | null>(null); // server-known total
  const [loading, setLoading] = useState(true);
  const pendingRef = useRef(0);
  const lastTickRef = useRef<number | null>(null);

  // Initial fetch
  const fetchTotal = useCallback(async () => {
    if (!user) {
      setTotalSeconds(null);
      setLoading(false);
      return;
    }
    const { data } = await (supabase as any)
      .from("usage_tracking")
      .select("total_seconds_used")
      .eq("user_id", user.id)
      .maybeSingle();
    setTotalSeconds(data?.total_seconds_used ?? 0);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchTotal();
  }, [fetchTotal]);

  const flush = useCallback(async () => {
    const seconds = pendingRef.current;
    if (seconds <= 0 || !user) return;
    pendingRef.current = 0;
    const { data, error } = await (supabase as any).rpc("increment_usage_seconds", {
      _seconds: seconds,
    });
    if (!error && typeof data === "number") {
      setTotalSeconds(data);
    } else {
      // restore on failure
      pendingRef.current += seconds;
    }
  }, [user]);

  // Local ticking + periodic flush
  useEffect(() => {
    if (!enabled || !user) {
      lastTickRef.current = null;
      return;
    }
    lastTickRef.current = Date.now();

    const tick = setInterval(() => {
      const now = Date.now();
      const delta = Math.floor((now - (lastTickRef.current ?? now)) / 1000);
      if (delta > 0) {
        pendingRef.current += delta;
        lastTickRef.current = now;
        // Optimistic update for UI smoothness
        setTotalSeconds((prev) => (prev == null ? prev : prev + delta));
      }
    }, 1000);

    const flushTimer = setInterval(() => {
      flush();
    }, SYNC_INTERVAL_MS);

    return () => {
      clearInterval(tick);
      clearInterval(flushTimer);
      flush();
    };
  }, [enabled, user, flush]);

  // Flush on tab close / hide
  useEffect(() => {
    const handleHide = () => {
      if (pendingRef.current > 0) flush();
    };
    window.addEventListener("beforeunload", handleHide);
    document.addEventListener("visibilitychange", handleHide);
    return () => {
      window.removeEventListener("beforeunload", handleHide);
      document.removeEventListener("visibilitychange", handleHide);
    };
  }, [flush]);

  const remainingSeconds = totalSeconds == null ? null : Math.max(0, FREE_LIMIT_SECONDS - totalSeconds);
  const isLimitReached = totalSeconds != null && totalSeconds >= FREE_LIMIT_SECONDS;

  return { totalSeconds, remainingSeconds, isLimitReached, loading, refetch: fetchTotal, flush };
};
