import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Sparkles, MessageCircle, BarChart3, Brain } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

const STORAGE_PREFIX = "mindease.welcome.seen.";
const TOUR_KEY = "welcome";

const WelcomeModal = () => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    const key = STORAGE_PREFIX + user.id;
    if (localStorage.getItem(key)) return;
    let cancelled = false;
    let timer: number | undefined;
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("tours_completed")
        .eq("user_id", user.id)
        .maybeSingle();
      if (cancelled) return;
      const done = (data?.tours_completed as Record<string, string> | null) ?? {};
      if (done[TOUR_KEY]) {
        localStorage.setItem(key, "1");
        return;
      }
      timer = window.setTimeout(() => { if (!cancelled) setOpen(true); }, 600);
    })();
    return () => { cancelled = true; if (timer) window.clearTimeout(timer); };
  }, [user]);

  const handleClose = () => {
    if (user) localStorage.setItem(STORAGE_PREFIX + user.id, "1");
    setOpen(false);
    if (!user) return;
    (async () => {
      try {
        const { data } = await supabase
          .from("profiles")
          .select("tours_completed")
          .eq("user_id", user.id)
          .maybeSingle();
        const current = (data?.tours_completed as Record<string, string> | null) ?? {};
        if (current[TOUR_KEY]) return;
        const next = { ...current, [TOUR_KEY]: new Date().toISOString() };
        await supabase.from("profiles").update({ tours_completed: next }).eq("user_id", user.id);
      } catch (e) {
        console.error("[WelcomeModal] persist failed", e);
      }
    })();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="mx-auto h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mb-2">
            <Sparkles className="h-6 w-6 text-primary" />
          </div>
          <DialogTitle className="text-center font-display text-2xl">Welcome to MindEase 💜</DialogTitle>
          <DialogDescription className="text-center pt-2 leading-relaxed">
            This space is here for you to talk, reflect, and understand yourself better.
            Over time, I'll notice patterns in how you feel and help you make sense of them.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2">
          <div className="flex items-start gap-3">
            <MessageCircle className="h-5 w-5 text-primary mt-0.5 shrink-0" />
            <p className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">Talk freely.</span> Share whatever is on your mind — there's no judgment here.
            </p>
          </div>
          <div className="flex items-start gap-3">
            <Brain className="h-5 w-5 text-primary mt-0.5 shrink-0" />
            <p className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">I learn over time.</span> The more we talk, the more personalized your experience becomes.
            </p>
          </div>
          <div className="flex items-start gap-3">
            <BarChart3 className="h-5 w-5 text-primary mt-0.5 shrink-0" />
            <p className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">Track your journey.</span> Mood patterns and reports live in your Profile.
            </p>
          </div>
        </div>

        <Button onClick={handleClose} className="w-full font-display font-bold">
          I'm ready
        </Button>
      </DialogContent>
    </Dialog>
  );
};

export default WelcomeModal;
