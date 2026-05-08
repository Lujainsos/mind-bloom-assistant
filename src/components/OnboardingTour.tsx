import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Sparkles } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

const STEPS = [
  { title: "Welcome to MindEase 💜", body: "A calm space to reflect, vent, and care for your mental wellness." },
  { title: "Log Your Mood Daily", body: "Tap one or more moods each day. Your patterns become insights over time." },
  { title: "Talk When You Need To", body: "Open a session whenever you want — type or speak, your choice." },
  { title: "Journal & Reflect", body: "Use the daily prompts in your Journal to process your thoughts." },
  { title: "Track Wellness Trends", body: "Visit Insights & Reports for charts, word clouds and your monthly PDF." },
];

const KEY = "mindease_tour_seen_v1";
const TOUR_KEY = "onboarding_intro";
const WELCOME_PREFIX = "mindease.welcome.seen.";

const OnboardingTour = () => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (localStorage.getItem(KEY)) return;
    if (!user) return;
    let cancelled = false;
    let timer: number | undefined;
    let poll: number | undefined;
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("tours_completed")
        .eq("user_id", user.id)
        .maybeSingle();
      if (cancelled) return;
      const done = (data?.tours_completed as Record<string, string> | null) ?? {};
      if (done[TOUR_KEY]) {
        localStorage.setItem(KEY, "1");
        return;
      }
      // Wait until WelcomeModal has been dismissed before opening,
      // otherwise our full-screen backdrop blocks its buttons.
      const tryOpen = () => {
        if (cancelled) return;
        const welcomeSeen = !!localStorage.getItem(WELCOME_PREFIX + user.id);
        if (welcomeSeen) {
          timer = window.setTimeout(() => { if (!cancelled) setOpen(true); }, 400);
          return true;
        }
        return false;
      };
      if (!tryOpen()) {
        poll = window.setInterval(() => { if (tryOpen()) window.clearInterval(poll); }, 400);
      }
    })();
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
      if (poll) window.clearInterval(poll);
    };
  }, [user]);

  const finish = () => {
    localStorage.setItem(KEY, "1");
    setOpen(false);
    if (!user) return;
    // Fire-and-forget: never block UI on network.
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
        console.error("[OnboardingTour] persist failed", e);
      }
    })();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] bg-background/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            key={step}
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-card border rounded-2xl shadow-elevated max-w-sm w-full p-6"
          >
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="h-5 w-5 text-primary" />
              <span className="text-xs font-bold uppercase tracking-wider text-primary">
                Step {step + 1} of {STEPS.length}
              </span>
            </div>
            <h3 className="font-display font-bold text-xl text-foreground mb-2">{STEPS[step].title}</h3>
            <p className="text-sm text-muted-foreground mb-6 leading-relaxed">{STEPS[step].body}</p>
            <div className="flex gap-1 mb-4">
              {STEPS.map((_, i) => (
                <div key={i} className={`h-1 flex-1 rounded ${i <= step ? "bg-primary" : "bg-muted"}`} />
              ))}
            </div>
            <div className="flex justify-between">
              <Button variant="ghost" size="sm" onClick={finish}>Skip</Button>
              {step < STEPS.length - 1 ? (
                <Button size="sm" onClick={() => setStep(step + 1)}>Next</Button>
              ) : (
                <Button size="sm" onClick={finish}>Get Started</Button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default OnboardingTour;