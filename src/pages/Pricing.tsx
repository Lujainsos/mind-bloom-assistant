import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Check, Heart, Sparkles, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import Navbar from "@/components/Navbar";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { useToast } from "@/hooks/use-toast";
import { useEffect, useCallback } from "react";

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

declare global {
  interface Window {
    Paddle?: any;
  }
}

const Pricing = () => {
  const { user } = useAuth();
  const { isPremium, loading } = useProfile();
  const { toast } = useToast();

  useEffect(() => {
    if (document.getElementById("paddle-js")) return;
    const script = document.createElement("script");
    script.id = "paddle-js";
    script.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
    script.async = true;
    script.onload = () => {
      window.Paddle?.Environment?.set("sandbox");
      window.Paddle?.Initialize({
        token: "test_a38e3ac1a1e9c43e0b5e55cd1dc", // Paddle client-side token (publishable, safe to expose)
      });
    };
    document.head.appendChild(script);
  }, []);

  const handleCheckout = useCallback(() => {
    if (!user) {
      toast({ title: "Please log in first", description: "You need an account to subscribe.", variant: "destructive" });
      return;
    }

    if (!window.Paddle) {
      toast({ title: "Loading...", description: "Payment system is loading. Try again in a moment." });
      return;
    }

    window.Paddle.Checkout.open({
      items: [{ priceId: PADDLE_PRICE_ID, quantity: 1 }],
      customData: { user_id: user.id },
      customer: { email: user.email },
      settings: {
        successUrl: `${window.location.origin}/chat?upgraded=true`,
        allowLogout: false,
      },
    });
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
                  ) : loading ? (
                    <Button className="w-full font-display font-bold" variant="secondary" size="lg" disabled>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" /> Loading...
                    </Button>
                  ) : (
                    <Button
                      className="w-full font-display font-bold shadow-soft"
                      variant="secondary"
                      size="lg"
                      onClick={handleCheckout}
                    >
                      {plan.cta}
                    </Button>
                  )
                ) : (
                  <Link to={user ? "/chat" : "/login?signup=true"}>
                    <Button
                      className="w-full font-display font-bold shadow-soft"
                      variant="default"
                      size="lg"
                    >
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
