import { motion } from "framer-motion";
import { Heart, MessageCircle, UserPlus, Clock, Shield, Sparkles, Brain, BarChart3, TrendingUp, Lock } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import Navbar from "@/components/Navbar";
import mascotImg from "@/assets/mascot.jpg";

const steps = [
  { icon: UserPlus, title: "Create Your Account", description: "Sign up for free in seconds. No credit card required." },
  { icon: MessageCircle, title: "Start Chatting", description: "Share what's on your mind. MindEase will listen and respond with empathy." },
  { icon: Clock, title: "25 Minutes Free", description: "Each free session lasts 25 minutes. Upgrade for unlimited sessions anytime." },
  { icon: Shield, title: "Stay Safe & Private", description: "All conversations are private and encrypted. Your data is never shared." },
];

const howItLearns = [
  {
    icon: MessageCircle,
    title: "Conversations build insights over time",
    description: "Every chat helps MindEase understand you a little better — your tone, your worries, what helps you feel calmer.",
  },
  {
    icon: BarChart3,
    title: "Your reports live in your Profile",
    description: "Mood tracking, weekly stats, AI wellness insights, and patterns are all gathered into one quiet, private dashboard.",
  },
  {
    icon: Brain,
    title: "The system learns from your inputs",
    description: "Moods you log and conversations you have are used to spot patterns — recurring emotions, common triggers, and themes worth exploring.",
  },
  {
    icon: TrendingUp,
    title: "More use = more personal",
    description: "The longer you use MindEase, the more meaningful and personalized the reflections, prompts, and reports become.",
  },
];

const tips = [
  "Be honest about how you're feeling — there's no judgment here.",
  "Take your time. There's no rush to respond.",
  "MindEase focuses on mental health topics only.",
  "MindEase remembers your conversations to better support you.",
  "This is not a replacement for professional therapy. Seek help if needed.",
];

const HowItWorks = () => {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <section className="pt-28 pb-16 px-4">
        <div className="container mx-auto max-w-3xl">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-14">
            <img src={mascotImg} alt="MindEase" className="w-24 h-24 rounded-full object-cover shadow-card mx-auto mb-6" />
            <h1 className="font-display font-extrabold text-4xl md:text-5xl text-foreground mb-4">
              How <span className="text-gradient-primary">MindEase</span> Works
            </h1>
            <p className="text-muted-foreground text-lg">A calm space that grows with you.</p>
          </motion.div>

          {/* Getting started */}
          <h2 className="font-display font-bold text-2xl text-foreground mb-4">Getting Started</h2>
          <div className="space-y-4 mb-14">
            {steps.map((step, i) => (
              <motion.div
                key={step.title}
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05 }}
                className="flex gap-4 items-start bg-card rounded-2xl p-5 border shadow-card"
              >
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <step.icon className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-foreground mb-1">{step.title}</h3>
                  <p className="text-muted-foreground text-sm">{step.description}</p>
                </div>
              </motion.div>
            ))}
          </div>

          {/* How it learns about you */}
          <h2 className="font-display font-bold text-2xl text-foreground mb-2">How MindEase Learns About You</h2>
          <p className="text-muted-foreground text-sm mb-5">
            The more you share, the more meaningful your experience becomes. Here's how that works in plain language.
          </p>
          <div className="grid md:grid-cols-2 gap-4 mb-14">
            {howItLearns.map((item, i) => (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05 }}
                className="bg-gradient-card rounded-2xl p-5 border shadow-card"
              >
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center mb-3">
                  <item.icon className="h-5 w-5 text-primary" />
                </div>
                <h3 className="font-display font-bold text-foreground mb-1">{item.title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{item.description}</p>
              </motion.div>
            ))}
          </div>

          {/* Privacy reminder */}
          <div className="bg-primary/5 border border-primary/10 rounded-2xl p-6 mb-12 flex gap-4 items-start">
            <Lock className="h-6 w-6 text-primary shrink-0 mt-0.5" />
            <div>
              <h3 className="font-display font-bold text-foreground mb-1">Your data stays yours</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Conversations, moods, and reports are tied only to your account. MindEase uses them to help <em>you</em>,
                not to share with anyone else. You can delete your account anytime.
              </p>
            </div>
          </div>

          {/* Tips */}
          <div className="bg-gradient-card rounded-2xl p-8 border shadow-card mb-12">
            <h2 className="font-display font-bold text-xl text-foreground mb-4 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" /> Tips for First-Timers
            </h2>
            <ul className="space-y-3">
              {tips.map((tip) => (
                <li key={tip} className="flex items-start gap-2 text-sm text-muted-foreground">
                  <Heart className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                  {tip}
                </li>
              ))}
            </ul>
          </div>

          <div className="text-center">
            <Link to="/login?signup=true">
              <Button size="lg" className="font-display font-bold px-10 shadow-soft">
                Start Your Free Session
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};

export default HowItWorks;
