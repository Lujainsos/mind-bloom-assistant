import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Check, Heart, Sparkles, Loader2, GraduationCap, XCircle } from "lucide-react";
import { motion } from "framer-motion";
import Navbar from "@/components/Navbar";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { useToast } from "@/hooks/use-toast";
import { useState, useCallback, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PLAN_META, PlanId } from "@/lib/plans";
import StudentVerifyDialog from "@/components/StudentVerifyDialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

declare global {
  interface Window {
    Paddle?: any;
  }
}

const PADDLE_PRICE_IDS: Partial<Record<PlanId, string>> = {
  student: "pri_01ks68qffjzy00pgzvd73y79x4",
  premium: "pri_01kp3bv5h50ycp181q3te4bz7m",
  pro: "pri_01ks68twaz563e65wjc1rakner",
};

const ORDER: PlanId[] = ["free", "student", "premium", "pro"];
const TIER_RANK: Record<PlanId, number> = { free: 0, student: 1, premium: 2, pro: 3 };

const Pricing = () => {
  const { user } = useAuth();
  const { profile, loading } = useProfile();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [checkoutLoading, setCheckoutLoading] = useState<PlanId | null>(null);
  const [studentDialogOpen, setStudentDialogOpen] = useState(false);
  const [cancelLoading, setCancelLoading] = useState(false);

  const currentPlan = (profile?.plan as PlanId) || "free";
  const currentRank = TIER_RANK[currentPlan];
  const isPaid = currentPlan !== "free";
  const isStudentVerified = Boolean(profile?.student_email_verified || profile?.student_verified_email);

  useEffect(() => {
    if (window.Paddle) {
      window.Paddle.Environment.set("sandbox");
      window.Paddle.Initialize({
        seller: 56606,
        eventCallback: (event: any) => {
          if (event.name === "checkout.completed") {
            toast({ title: "Payment successful! 🎉", description: "Welcome aboard!" });
            setTimeout(() => navigate("/home"), 2000);
          }
        },
      });
    }
  }, [navigate, toast]);

  const handleCheckout = useCallback(async (planId: PlanId) => {
    if (!user) {
      toast({ title: "Please log in first", description: "You need an account to subscribe.", variant: "destructive" });
      return;
    }
    if (planId === "student" && !isStudentVerified) {
      setStudentDialogOpen(true);
      return;
    }

    const priceId = PADDLE_PRICE_IDS[planId];
    if (!priceId) {
      toast({ title: "Plan unavailable", description: "Missing price ID for this plan.", variant: "destructive" });
      return;
    }

    setCheckoutLoading(planId);
    try {
      const response = await supabase.functions.invoke("paddle-checkout", {
        body: { user_id: user.id, email: user.email, price_id: priceId, plan: planId },
      });
      if (response.error || !response.data?.transaction_id) {
        throw new Error(response.error?.message || "Could not create checkout");
      }
      if (window.Paddle) {
        window.Paddle.Checkout.open({ transactionId: response.data.transaction_id });
      } else throw new Error("Paddle.js not loaded");
    } catch (err: any) {
      toast({ title: "Checkout failed", description: err.message || "Please try again.", variant: "destructive" });
    } finally {
      setCheckoutLoading(null);
    }
  }, [user, profile, isStudentVerified, toast]);

  const handleCancel = useCallback(async () => {
    setCancelLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("paddle-cancel-subscription");
      if (error || data?.error) throw new Error(data?.error || error?.message);
      toast({
        title: "Cancellation scheduled",
        description: "Your plan will end at the next billing date. You'll keep access until then.",
      });
    } catch (e: any) {
      toast({ title: "Cancellation failed", description: e.message || "Please try again.", variant: "destructive" });
    } finally {
      setCancelLoading(false);
    }
  }, [toast]);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <section className="pt-28 pb-20 px-4">
        <div className="container mx-auto max-w-7xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mb-14"
          >
            <Heart className="h-8 w-8 text-primary fill-primary mx-auto mb-4" />
            <h1 className="font-display font-extrabold text-4xl md:text-5xl text-foreground mb-4">
              Find the plan that <span className="text-gradient-primary">fits you</span>
            </h1>
            <p className="text-muted-foreground text-lg max-w-md mx-auto">
              Affordable mental support — built for everyone. Cancel anytime.
            </p>
          </motion.div>

          {currentPlan !== "free" && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-primary/10 border border-primary/20 rounded-2xl p-6 text-center mb-8 max-w-xl mx-auto space-y-3"
            >
              <Sparkles className="h-6 w-6 text-primary mx-auto mb-2" />
              <p className="font-display font-bold text-foreground capitalize">You're on the {currentPlan} plan 💜</p>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" size="sm" className="font-display">
                    <XCircle className="h-4 w-4 mr-1.5" /> Cancel subscription
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Cancel your {currentPlan} plan?</AlertDialogTitle>
                    <AlertDialogDescription>
                      You'll keep all {currentPlan} features until the end of your current billing period, then drop to Free. You can resubscribe anytime.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Keep my plan</AlertDialogCancel>
                    <AlertDialogAction disabled={cancelLoading} onClick={handleCancel}>
                      {cancelLoading ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Cancelling...</> : "Confirm cancellation"}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </motion.div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {ORDER.map((planId, i) => {
              const meta = PLAN_META[planId];
              const isCurrent = currentPlan === planId;
              const isHighlighted = !!meta.highlight;
              const targetRank = TIER_RANK[planId];
              const isUpgrade = targetRank > currentRank;
              const isDowngrade = targetRank < currentRank && planId !== "free";
              return (
                <motion.div
                  key={planId}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className={`rounded-2xl p-6 border flex flex-col ${
                    isHighlighted
                      ? "bg-gradient-to-br from-primary/10 to-secondary/20 border-primary/40 shadow-elevated relative"
                      : "bg-card shadow-card"
                  }`}
                >
                  {isHighlighted && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <span className="bg-secondary text-secondary-foreground text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1">
                        <GraduationCap className="h-3 w-3" /> Best Value
                      </span>
                    </div>
                  )}
                  <h3 className="font-display font-bold text-xl mb-1">
                    {meta.emoji && <span className="mr-1">{meta.emoji}</span>}
                    {meta.label}
                  </h3>
                  <p className="text-sm text-muted-foreground mb-4">{meta.tagline}</p>
                  <div className="flex items-baseline gap-1 mb-6">
                    <span className="font-display font-extrabold text-3xl text-foreground">{meta.price}</span>
                  </div>
                  <ul className="space-y-2.5 mb-6 flex-1">
                    {meta.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm text-foreground">
                        <Check className="h-4 w-4 flex-shrink-0 text-primary mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                  {planId === "free" ? (
                    isPaid ? (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button className="w-full font-display font-bold" variant="outline" size="lg">
                            Downgrade to Free
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Downgrade to Free?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This cancels your paid plan at the end of the current billing period.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Keep my plan</AlertDialogCancel>
                            <AlertDialogAction disabled={cancelLoading} onClick={handleCancel}>Confirm</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    ) : (
                      <Link to={user ? "/home" : "/login?signup=true"}>
                        <Button className="w-full font-display font-bold" variant="outline" size="lg">
                          {user ? "Current" : "Get Started"}
                        </Button>
                      </Link>
                    )
                  ) : isCurrent ? (
                    <Button className="w-full font-display font-bold" variant="secondary" size="lg" disabled>
                      Current Plan
                    </Button>
                  ) : isDowngrade ? (
                    <Button
                      className="w-full font-display font-bold"
                      variant="outline"
                      size="lg"
                      disabled
                      title="To switch to a lower plan, cancel your current subscription first."
                    >
                      Cancel current plan to switch
                    </Button>
                  ) : (
                    <Button
                      className="w-full font-display font-bold shadow-soft"
                      variant={isHighlighted ? "default" : "default"}
                      size="lg"
                      onClick={() => handleCheckout(planId)}
                      disabled={loading || checkoutLoading !== null}
                    >
                      {checkoutLoading === planId ? (
                        <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Processing...</>
                      ) : planId === "student" && !isStudentVerified ? (
                        "Verify student email"
                      ) : isUpgrade ? (
                        `Upgrade to ${meta.label}`
                      ) : (
                        `Choose ${meta.label}`
                      )}
                    </Button>
                  )}
                </motion.div>
              );
            })}
          </div>

          <p className="text-center text-xs text-muted-foreground mt-10 max-w-2xl mx-auto">
            Student plan requires verification with a valid student email (.edu, .ac.uk, .edu.tr, etc.).
            All paid plans include conversation memory and emotional insights tailored to your tier.
          </p>
        </div>
      </section>

      <StudentVerifyDialog
        open={studentDialogOpen}
        onOpenChange={setStudentDialogOpen}
        onVerified={() => {
          setStudentDialogOpen(false);
          window.location.reload();
          toast({ title: "Email verified!", description: "You can now subscribe to the Student plan." });
        }}
      />
    </div>
  );
};

export default Pricing;
