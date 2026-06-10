import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Heart, Loader2, CheckCircle2, XCircle } from "lucide-react";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

type State = "loading" | "valid" | "already" | "invalid" | "success" | "error";

const Unsubscribe = () => {
  const [params] = useSearchParams();
  const token = params.get("token");
  const [state, setState] = useState<State>("loading");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token) {
      setState("invalid");
      return;
    }
    (async () => {
      try {
        const res = await fetch(
          `${SUPABASE_URL}/functions/v1/handle-email-unsubscribe?token=${encodeURIComponent(token)}`,
          { headers: { apikey: SUPABASE_ANON_KEY } },
        );
        const data = await res.json();
        if (data.valid) setState("valid");
        else if (data.reason === "already_unsubscribed") setState("already");
        else setState("invalid");
      } catch {
        setState("error");
      }
    })();
  }, [token]);

  const confirm = async () => {
    if (!token) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/handle-email-unsubscribe`, {
        method: "POST",
        headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      if (data.success) setState("success");
      else if (data.reason === "already_unsubscribed") setState("already");
      else setState("error");
    } catch {
      setState("error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="bg-card border rounded-2xl shadow-card max-w-md w-full p-8 text-center">
        <Heart className="h-8 w-8 text-primary fill-primary mx-auto mb-3" />
        <h1 className="font-display font-bold text-2xl mb-2">MindEase emails</h1>

        {state === "loading" && (
          <div className="py-6 flex flex-col items-center gap-3 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin" />
            <p>Checking your link…</p>
          </div>
        )}

        {state === "valid" && (
          <>
            <p className="text-muted-foreground mb-6">
              Click below to unsubscribe from MindEase emails. You'll stop receiving messages from us.
            </p>
            <Button onClick={confirm} disabled={submitting} className="w-full" size="lg">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm unsubscribe"}
            </Button>
          </>
        )}

        {state === "success" && (
          <div className="py-4">
            <CheckCircle2 className="h-10 w-10 text-primary mx-auto mb-3" />
            <p className="text-foreground">You've been unsubscribed. Take care 💜</p>
          </div>
        )}

        {state === "already" && (
          <div className="py-4">
            <CheckCircle2 className="h-10 w-10 text-primary mx-auto mb-3" />
            <p className="text-muted-foreground">You're already unsubscribed.</p>
          </div>
        )}

        {(state === "invalid" || state === "error") && (
          <div className="py-4">
            <XCircle className="h-10 w-10 text-destructive mx-auto mb-3" />
            <p className="text-muted-foreground">
              This unsubscribe link is invalid or has expired.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Unsubscribe;