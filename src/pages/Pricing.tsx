import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Check, Heart, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import Navbar from "@/components/Navbar";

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
    href: "/login?signup=true",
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
    href: "/login?signup=true",
    highlighted: true,
  },
];

const Pricing = () => {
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
                <Link to={plan.href}>
                  <Button
                    className="w-full font-display font-bold shadow-soft"
                    variant={plan.highlighted ? "secondary" : "default"}
                    size="lg"
                  >
                    {plan.cta}
                  </Button>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default Pricing;
