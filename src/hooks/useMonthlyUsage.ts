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
    // Use UTC to match the server-side period_start (date_trunc('month', now()) in UTC)
    const now = new Date();
    const y = now.getUTCFullYear();
    const m = String(now.getUTCMonth() + 1).padStart(2, "0");
    const periodStart = `${y}-${m}-01`;
    const { data } = await (supabase as any)
      .from("monthly_usage")
      .select("messages_used")
      .eq("user_id", user.id)
      .eq("period_start", periodStart)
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

  return { used, limit, remaining, isLimitReached, lowOnQuota, loading, plan, refetch: fetchUsage, setUsed };
};
