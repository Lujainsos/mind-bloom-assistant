import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, Sparkles, Heart, Lightbulb, Target, Crown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "react-router-dom";

type Summary = {
  topic?: string;
  dominant_emotion?: string;
  triggers?: string;
  insight?: string;
  suggestion?: string;
};

type Props = {
  open: boolean;
  conversationId: string | null;
  reason: "ended" | "limit_reached";
  isPaidPlan: boolean;
  onClose: () => void;
};

export const SessionSummaryModal = ({ open, conversationId, reason, isPaidPlan, onClose }: Props) => {
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !conversationId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setSummary(null);

    (async () => {
      // Trigger summary generation (idempotent server-side)
      await supabase.functions.invoke("session-summary", { body: { conversationId } }).catch(() => {});

      // Poll DB for the summary row (function may have inserted it)
      let attempts = 0;
      while (attempts < 8 && !cancelled) {
        const { data } = await supabase
          .from("session_summaries")
          .select("topic, dominant_emotion, triggers, insight, suggestion")
          .eq("conversation_id", conversationId)
          .maybeSingle();
        if (data) {
          if (!cancelled) {
            setSummary(data as Summary);
            setLoading(false);
          }
          return;
        }
        await new Promise(r => setTimeout(r, 800));
        attempts++;
      }
      if (!cancelled) {
        setError("We couldn't generate a summary right now. Your conversation was still saved.");
        setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [open, conversationId]);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display">
            <Sparkles className="h-5 w-5 text-primary" />
            {reason === "limit_reached" ? "Your free time is up 💜" : "Session ended"}
          </DialogTitle>
          <DialogDescription>
            {reason === "limit_reached"
              ? "Here's a gentle reflection on what we explored together."
              : "Here's a short reflection on this session."}
          </DialogDescription>
        </DialogHeader>

        {loading && (
          <div className="flex items-center justify-center py-10 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin mr-2" />
            Reflecting on your session…
          </div>
        )}

        {error && !loading && (
          <p className="text-sm text-muted-foreground py-4">{error}</p>
        )}

        {summary && !loading && (
          <div className="space-y-4 py-2">
            {summary.topic && (
              <div className="flex gap-3">
                <Heart className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground font-medium">Topic</p>
                  <p className="text-sm text-foreground">{summary.topic}</p>
                </div>
              </div>
            )}
            {summary.dominant_emotion && (
              <div className="flex gap-3">
                <Sparkles className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground font-medium">Emotional tone</p>
                  <p className="text-sm text-foreground capitalize">{summary.dominant_emotion}</p>
                </div>
              </div>
            )}
            {summary.insight && (
              <div className="flex gap-3">
                <Lightbulb className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground font-medium">What we learned</p>
                  <p className="text-sm text-foreground">{summary.insight}</p>
                </div>
              </div>
            )}
            {summary.triggers && (
              <div className="flex gap-3">
                <Target className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground font-medium">Patterns noticed</p>
                  <p className="text-sm text-foreground">{summary.triggers}</p>
                </div>
              </div>
            )}
            {summary.suggestion && (
              <div className="bg-primary/5 border border-primary/20 rounded-xl p-3">
                <p className="text-xs uppercase tracking-wide text-primary font-medium mb-1">A gentle suggestion</p>
                <p className="text-sm text-foreground">{summary.suggestion}</p>
              </div>
            )}
          </div>
        )}

        <DialogFooter className="flex-col sm:flex-row gap-2">
          {reason === "limit_reached" && !isPaidPlan && (
            <Link to="/pricing" className="w-full sm:w-auto">
              <Button className="w-full gap-1.5 font-display">
                <Crown className="h-4 w-4" /> Upgrade to Premium
              </Button>
            </Link>
          )}
          <Button variant="outline" onClick={onClose} className="w-full sm:w-auto">
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
