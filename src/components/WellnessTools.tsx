import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Wind, Anchor, X } from "lucide-react";
import { motion } from "framer-motion";

type Tool = "breathing" | "grounding" | null;

const groundingSteps = [
  "Look around and name 5 things you can see.",
  "Notice 4 things you can physically feel.",
  "Listen for 3 sounds around you.",
  "Find 2 things you can smell (or two scents you like).",
  "Name 1 thing you can taste — or one thing you're grateful for.",
];

export function WellnessTools({ open, tool, onClose }: { open: boolean; tool: Tool; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display">
            {tool === "breathing" ? <><Wind className="h-5 w-5 text-primary" /> Box Breathing</> : <><Anchor className="h-5 w-5 text-primary" /> 5-4-3-2-1 Grounding</>}
          </DialogTitle>
          <DialogDescription>
            {tool === "breathing" ? "Follow the circle. In · Hold · Out · Hold — 4 seconds each." : "Bring yourself back to the present, one sense at a time."}
          </DialogDescription>
        </DialogHeader>
        {tool === "breathing" ? <Breathing /> : <Grounding />}
        <Button variant="ghost" onClick={onClose} className="mt-2">Close</Button>
      </DialogContent>
    </Dialog>
  );
}

function Breathing() {
  const phases = ["Breathe in", "Hold", "Breathe out", "Hold"];
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setPhase((p) => (p + 1) % 4), 4000);
    return () => clearInterval(id);
  }, []);
  const scale = phase === 0 ? 1.4 : phase === 2 ? 0.8 : phase === 1 ? 1.4 : 0.8;
  return (
    <div className="flex flex-col items-center py-6">
      <motion.div
        animate={{ scale }}
        transition={{ duration: 4, ease: "easeInOut" }}
        className="w-32 h-32 rounded-full bg-gradient-to-br from-primary/40 to-primary/10 border border-primary/30 flex items-center justify-center"
      >
        <span className="font-display font-bold text-primary">{phases[phase]}</span>
      </motion.div>
      <p className="text-xs text-muted-foreground mt-4 text-center">Try 4 full cycles. Notice your body soften.</p>
    </div>
  );
}

function Grounding() {
  const [step, setStep] = useState(0);
  return (
    <div className="py-4 space-y-4">
      <motion.p
        key={step}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-base text-foreground font-medium leading-relaxed"
      >
        {groundingSteps[step]}
      </motion.p>
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">Step {step + 1} of {groundingSteps.length}</span>
        <Button
          size="sm"
          onClick={() => setStep((s) => Math.min(s + 1, groundingSteps.length - 1))}
          disabled={step >= groundingSteps.length - 1}
        >
          Next
        </Button>
      </div>
    </div>
  );
}