import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

const lsKey = (id: string) => `mindease.tour.${id}.done`;

export const hasCompletedTourLocal = (id: string) => {
  try { return localStorage.getItem(lsKey(id)) === "1"; } catch { return false; }
};

export const markTourCompletedLocal = (id: string) => {
  try { localStorage.setItem(lsKey(id), "1"); } catch {}
};

export const clearTourCompletedLocal = (id: string) => {
  try { localStorage.removeItem(lsKey(id)); } catch {}
};

/**
 * Manages a per-page tutorial tour:
 * - Auto-opens on first visit (after checking server + local state).
 * - Persists completion to profiles.tours_completed (jsonb) for cross-device sync.
 * - Provides replay() to clear state and reopen.
 */
export const usePageTour = (tourId: string, opts?: { delayMs?: number; enabled?: boolean }) => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const enabled = opts?.enabled !== false;

  useEffect(() => {
    if (!enabled || !user) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("tours_completed")
        .eq("user_id", user.id)
        .maybeSingle();
      if (cancelled) return;
      const done = (data?.tours_completed as Record<string, string> | null) ?? {};
      if (done[tourId]) {
        markTourCompletedLocal(tourId);
        return;
      }
      if (hasCompletedTourLocal(tourId)) return;
      window.setTimeout(() => { if (!cancelled) setOpen(true); }, opts?.delayMs ?? 600);
    })();
    return () => { cancelled = true; };
  }, [user, tourId, enabled, opts?.delayMs]);

  const finish = useCallback(async () => {
    setOpen(false);
    markTourCompletedLocal(tourId);
    if (!user) return;
    const { data } = await supabase
      .from("profiles")
      .select("tours_completed")
      .eq("user_id", user.id)
      .maybeSingle();
    const current = (data?.tours_completed as Record<string, string> | null) ?? {};
    const next = { ...current, [tourId]: new Date().toISOString() };
    await supabase.from("profiles").update({ tours_completed: next }).eq("user_id", user.id);
  }, [user, tourId]);

  const replay = useCallback(async () => {
    clearTourCompletedLocal(tourId);
    if (user) {
      const { data } = await supabase
        .from("profiles")
        .select("tours_completed")
        .eq("user_id", user.id)
        .maybeSingle();
      const current = (data?.tours_completed as Record<string, string> | null) ?? {};
      const next = { ...current };
      delete next[tourId];
      await supabase.from("profiles").update({ tours_completed: next }).eq("user_id", user.id);
    }
    setOpen(true);
  }, [user, tourId]);

  return { open, setOpen, finish, replay };
};