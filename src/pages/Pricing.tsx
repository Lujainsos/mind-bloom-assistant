import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Check, Heart, Sparkles, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import Navbar from "@/components/Navbar";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { useToast } from "@/hooks/use-toast";
import { useState, useCallback, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

declare global {
  interface Window {
    Paddle?: any;
  }
}

const PADDLE_PRICE_ID = "pri_01kp3bv5h50ycp181q3te4bz7m";

const plans = [
  {
    name: "Free",
    price: "$0",
    period: "",
    description: "Get started with basic support",
    features: [
      "25-minute sessions",
      "Mental health support",
      "Basic conversation memory",
      "Safe & private space",
    ],
    cta: "Start Free",
    highlighted: false,
  },
  {
    name: "Premium",
    price: "$9.99",
    period: "/month",
    description: "Unlimited support for your journey",
    features: [
      "Unlimited session length",
      "Full conversation history",
      "Deep personalized memory",
      "Priority response time",
      "Advanced coping techniques",
      "Progress tracking",
    ],
    cta: "Subscribe Now",
    highlighted: true,
  },
];

const Pricing = () => {
  const { user, session } = useAuth();
  const { isPremium, loading } = useProfile();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [checkoutLoading, setCheckoutLoading] = useState(false);

  // Initialize Paddle.js
  useEffect(() => {
    if (window.Paddle) {
      window.Paddle.Environment.set("sandbox");
      window.Paddle.Setup({
        seller: undefined, // not needed for transaction-based checkout
        eventCallback: (event: any) => {
          if (event.name === "checkout.completed") {
            toast({ title: "Payment successful! 🎉", description: "Welcome to Premium!" });
            // Refresh profile to pick up the webhook-updated plan
            setTimeout(() => navigate("/home"), 2000);
          }
        },
      });
    }
  }, [navigate, toast]);

  const handleCheckout = useCallback(async () => {
    if (!user) {
      toast({ title: "Please log in first", description: "You need an account to subscribe.", variant: "destructive" });
      return;
    }

    setCheckoutLoading(true);
    try {
      const response = await supabase.functions.invoke("paddle-checkout", {
        body: {
          user_id: user.id,
          email: user.email,
          price_id: PADDLE_PRICE_ID,
        },
      });

      if (response.error || !response.data?.transaction_id) {
        throw new Error(response.error?.message || "Could not create checkout");
      }

      // Open Paddle overlay checkout with the transaction ID
      if (window.Paddle) {
        window.Paddle.Checkout.open({
          transactionId: response.data.transaction_id,
        });
      } else {
        throw new Error("Paddle.js not loaded");
      }
    } catch (err: any) {
      console.error("Checkout error:", err);
      toast({ title: "Checkout failed", description: err.message || "Please try again.", variant: "destructive" });
    } finally {
      setCheckoutLoading(false);
    }
  }, [user, toast]);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <section className="pt-28 pb-20 px-4">
        <div className="container mx-auto max-w-4xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mb-14"
          >
            <Heart className="h-8 w-8 text-primary fill-primary mx-auto mb-4" />
            <h1 className="font-display font-extrabold text-4xl md:text-5xl text-foreground mb-4">
              Simple, Caring <span className="text-gradient-primary">Pricing</span>
            </h1>
            <p className="text-muted-foreground text-lg max-w-md mx-auto">
              Invest in your mental wellness. Cancel anytime.
            </p>
          </motion.div>

          {isPremium && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-primary/10 border border-primary/20 rounded-2xl p-6 text-center mb-8"
            >
              <Sparkles className="h-6 w-6 text-primary mx-auto mb-2" />
              <p className="font-display font-bold text-foreground">You're a Premium member! 💜</p>
              <p className="text-muted-foreground text-sm">Enjoy unlimited sessions and deep insights.</p>
            </motion.div>
          )}

          <div className="grid md:grid-cols-2 gap-8">
            {plans.map((plan, i) => (
              <motion.div
                key={plan.name}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.15 }}
                className={`rounded-2xl p-8 border ${
                  plan.highlighted
                    ? "bg-primary text-primary-foreground shadow-elevated relative"
                    : "bg-card shadow-card"
                }`}
              >
                {plan.highlighted && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <span className="bg-secondary text-secondary-foreground text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1">
                      <Sparkles className="h-3 w-3" /> Most Popular
                    </span>
                  </div>
                )}
                <h3 className="font-display font-bold text-xl mb-1">{plan.name}</h3>
                <p className={`text-sm mb-4 ${plan.highlighted ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                  {plan.description}
                </p>
                <div className="flex items-baseline gap-1 mb-6">
                  <span className="font-display font-extrabold text-4xl">{plan.price}</span>
                  {plan.period && <span className={`text-sm ${plan.highlighted ? "text-primary-foreground/70" : "text-muted-foreground"}`}>{plan.period}</span>}
                </div>
                <ul className="space-y-3 mb-8">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-sm">
                      <Check className={`h-4 w-4 flex-shrink-0 ${plan.highlighted ? "text-secondary" : "text-primary"}`} />
                      {f}
                    </li>
                  ))}
                </ul>
                {plan.highlighted ? (
                  isPremium ? (
                    <Button className="w-full font-display font-bold" variant="secondary" size="lg" disabled>
                      Current Plan
                    </Button>
                  ) : (
                    <Button
                      className="w-full font-display font-bold shadow-soft"
                      variant="secondary"
                      size="lg"
                      onClick={handleCheckout}
                      disabled={loading || checkoutLoading}
                    >
                      {checkoutLoading ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Processing...</> : plan.cta}
                    </Button>
                  )
                ) : (
                  <Link to={user ? "/chat" : "/login?signup=true"}>
                    <Button className="w-full font-display font-bold shadow-soft" variant="default" size="lg">
                      {plan.cta}
                    </Button>
                  </Link>
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default Pricing;
