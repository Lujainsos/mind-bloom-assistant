import { useLayoutEffect, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Sparkles, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export type TourStep = {
  selector: string;
  title: string;
  body: string;
};

type Props = {
  steps: TourStep[];
  storageKey?: string;
  open: boolean;
  onFinish: () => void;
};

type Rect = { top: number; left: number; width: number; height: number };

const PAD = 8;

export const ChatTour = ({ steps, open, onFinish, storageKey = "mindease.chatTour.done" }: Props) => {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [tick, setTick] = useState(0);

  const finish = useCallback((markDone = true) => {
    if (markDone) {
      try { localStorage.setItem(storageKey, "1"); } catch {}
    }
    setIndex(0);
    onFinish();
  }, [onFinish, storageKey]);

  // Recompute target rect on step change / resize / scroll
  useLayoutEffect(() => {
    if (!open) return;
    const step = steps[index];
    if (!step) return;
    const compute = () => {
      const el = document.querySelector(step.selector) as HTMLElement | null;
      if (!el) { setRect(null); return; }
      const r = el.getBoundingClientRect();
      setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
    };
    compute();
    const t = window.setTimeout(compute, 50);
    const onR = () => setTick(t => t + 1);
    window.addEventListener("resize", onR);
    window.addEventListener("scroll", onR, true);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", onR);
      window.removeEventListener("scroll", onR, true);
    };
  }, [open, index, steps, tick]);

  if (!open) return null;
  const step = steps[index];
  if (!step) return null;

  const isLast = index === steps.length - 1;

  // Tooltip placement
  const vw = typeof window !== "undefined" ? window.innerWidth : 0;
  const vh = typeof window !== "undefined" ? window.innerHeight : 0;
  const TIP_W = Math.min(320, vw - 24);
  let tipTop = 80, tipLeft = 12;
  if (rect) {
    const below = rect.top + rect.height + PAD + 16;
    const wantsAbove = below + 160 > vh;
    tipTop = wantsAbove ? Math.max(12, rect.top - 16 - 160) : below;
    tipLeft = Math.min(Math.max(12, rect.left + rect.width / 2 - TIP_W / 2), vw - TIP_W - 12);
  } else {
    tipTop = vh / 2 - 80;
    tipLeft = vw / 2 - TIP_W / 2;
  }

  return (
    <div className="fixed inset-0 z-[100] pointer-events-none">
      {/* Dim overlay (click-through except tooltip) */}
      <div className="absolute inset-0 bg-foreground/40 backdrop-blur-[1px] pointer-events-auto" onClick={() => finish(true)} />

      {/* Spotlight */}
      {rect && (
        <motion.div
          key={`spot-${index}`}
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 24 }}
          className="absolute rounded-xl ring-4 ring-primary/70 shadow-[0_0_0_9999px_hsl(var(--foreground)/0.0)]"
          style={{
            top: rect.top - PAD,
            left: rect.left - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
            boxShadow: "0 0 0 9999px hsl(var(--foreground) / 0.55)",
          }}
        />
      )}

      {/* Tooltip card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`tip-${index}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.18 }}
          className="absolute pointer-events-auto bg-background border border-border rounded-2xl shadow-xl p-4"
          style={{ top: tipTop, left: tipLeft, width: TIP_W }}
        >
          <div className="flex items-start gap-2 mb-2">
            <Sparkles className="h-4 w-4 text-primary mt-0.5 shrink-0" />
            <div className="flex-1">
              <p className="font-display font-bold text-sm text-foreground">{step.title}</p>
              <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{step.body}</p>
            </div>
            <button
              onClick={() => finish(true)}
              className="text-muted-foreground hover:text-foreground -mt-1 -mr-1 p-1"
              aria-label="Skip tutorial"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center justify-between mt-3">
            <div className="flex gap-1">
              {steps.map((_, i) => (
                <span
                  key={i}
                  className={`h-1.5 rounded-full transition-all ${i === index ? "w-5 bg-primary" : "w-1.5 bg-muted-foreground/30"}`}
                />
              ))}
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => finish(true)}>
                Skip
              </Button>
              {index > 0 && (
                <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setIndex(i => i - 1)}>
                  Back
                </Button>
              )}
              <Button
                size="sm"
                className="h-7 text-xs"
                onClick={() => (isLast ? finish(true) : setIndex(i => i + 1))}
              >
                {isLast ? "Got it" : "Next"}
              </Button>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

export const CHAT_TOUR_STORAGE_KEY = "mindease.chatTour.done";

export const hasCompletedChatTour = () => {
  try { return localStorage.getItem(CHAT_TOUR_STORAGE_KEY) === "1"; } catch { return false; }
};

export const resetChatTour = () => {
  try { localStorage.removeItem(CHAT_TOUR_STORAGE_KEY); } catch {}
};

export const markChatTourCompletedLocally = () => {
  try { localStorage.setItem(CHAT_TOUR_STORAGE_KEY, "1"); } catch {}
};