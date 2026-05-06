import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

type Profile = {
  plan: string;
  paddle_subscription_id: string | null;
  paddle_customer_id: string | null;
  avatar: string | null;
  student_verified_email: string | null;
};

export const useProfile = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = useCallback(async () => {
    if (!user) {
      setProfile(null);
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from("profiles")
      .select("plan, paddle_subscription_id, paddle_customer_id, avatar, student_verified_email")
      .eq("user_id", user.id)
      .single();
    setProfile(data as Profile | null);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const isPremium = profile?.plan === "premium";
  const isPaidPlan = profile?.plan === "student" || profile?.plan === "premium" || profile?.plan === "pro";

  return { profile, loading, isPremium, isPaidPlan, refetch: fetchProfile };
};
