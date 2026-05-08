import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { PLAN_LIMITS, PlanId } from "@/lib/plans";

export const useMonthlyUsage = () => {
  const { user } = useAuth();
  const { profile } = useProfile();
  const [used, setUsed] = useState(0);
  const [loading, setLoading] = useState(true);

  const plan = (profile?.plan as PlanId) || "free";
  const limit = PLAN_LIMITS[plan] ?? 0;

  const fetchUsage = useCallback(async () => {
    if (!user) {
      setUsed(0);
      setLoading(false);
      return;
    }
    const periodStart = new Date();
    periodStart.setDate(1);
    periodStart.setHours(0, 0, 0, 0);
    const { data } = await (supabase as any)
      .from("monthly_usage")
      .select("messages_used")
      .eq("user_id", user.id)
      .eq("period_start", periodStart.toISOString().slice(0, 10))
      .maybeSingle();
    setUsed(data?.messages_used ?? 0);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchUsage();
  }, [fetchUsage]);

  const remaining = Math.max(0, limit - used);
  const isLimitReached = plan !== "free" && used >= limit;
  const lowOnQuota = plan !== "free" && limit > 0 && remaining / limit < 0.15;

  // Allow callers (e.g., Chat) to optimistically push the latest server value
  // returned by the edge function so the UI updates instantly without a roundtrip.
  const applyUsage = useCallback((next: number) => {
    if (typeof next === "number" && next >= 0) setUsed(next);
  }, []);

  return { used, limit, remaining, isLimitReached, lowOnQuota, loading, plan, refetch: fetchUsage, applyUsage };
};
