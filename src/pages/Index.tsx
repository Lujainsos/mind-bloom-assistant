import { Link, Navigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { MessageCircle, Shield, Clock, Brain, Sparkles, Heart } from "lucide-react";
import Navbar from "@/components/Navbar";
import mascotImg from "@/assets/mascot.jpg";
import landscapeImg from "@/assets/landscape.jpg";
import { useAuth } from "@/hooks/useAuth";

const features = [
  { icon: MessageCircle, title: "24/7 Support", description: "Chat anytime you need someone to talk to, day or night." },
  { icon: Shield, title: "Private & Secure", description: "Your conversations are confidential and encrypted." },
  { icon: Clock, title: "25 Min Free Sessions", description: "Start your journey with free 25-minute therapy sessions." },
  { icon: Brain, title: "Remembers You", description: "MindEase learns about you to provide personalized support." },
];

const Index = () => {
  const { user, session, isReady } = useAuth();

  if (isReady && (user ?? session?.user)) {
    return <Navigate to="/chat" replace />;
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Hero */}
      <section className="bg-gradient-hero pt-28 pb-16 px-4 overflow-hidden relative">
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: `url(${landscapeImg})`, backgroundSize: 'cover', backgroundPosition: 'center' }} />
        <div className="container mx-auto text-center relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="flex flex-col items-center"
          >
            <motion.img
              src={mascotImg}
              alt="MindEase mascot"
              className="w-40 h-40 md:w-52 md:h-52 rounded-full object-cover shadow-elevated mb-6"
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            />
            <h1 className="font-display font-extrabold text-4xl md:text-6xl text-foreground mb-4">
              Your AI <span className="text-gradient-primary">Therapy</span> Companion
            </h1>
            <p className="text-muted-foreground text-lg md:text-xl max-w-xl mx-auto mb-8 font-body">
              A safe, judgment-free space to explore your feelings. MindEase is here for you, anytime.
            </p>
            <div className="flex gap-4 flex-wrap justify-center">
              <Link to="/login?signup=true">
                <Button size="lg" className="font-display font-bold text-base px-8 shadow-soft">
                  <Sparkles className="mr-2 h-5 w-5" /> Start Free Session
                </Button>
              </Link>
              <Link to="/how-it-works">
                <Button size="lg" variant="outline" className="font-display font-bold text-base px-8">
                  Learn More
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 px-4">
        <div className="container mx-auto">
          <h2 className="font-display font-bold text-3xl md:text-4xl text-center text-foreground mb-12">
            Why Choose <span className="text-gradient-primary">MindEase</span>?
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1, duration: 0.5 }}
                className="bg-gradient-card rounded-2xl p-6 shadow-card border hover:shadow-elevated transition-shadow"
              >
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                  <f.icon className="h-6 w-6 text-primary" />
                </div>
                <h3 className="font-display font-bold text-lg text-foreground mb-2">{f.title}</h3>
                <p className="text-muted-foreground text-sm">{f.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 px-4">
        <div className="container mx-auto">
          <div className="bg-primary rounded-3xl p-10 md:p-16 text-center shadow-elevated relative overflow-hidden">
            <div className="absolute inset-0 opacity-10" style={{ backgroundImage: `url(${landscapeImg})`, backgroundSize: 'cover' }} />
            <div className="relative z-10">
              <Heart className="h-10 w-10 text-primary-foreground mx-auto mb-4" />
              <h2 className="font-display font-extrabold text-3xl md:text-4xl text-primary-foreground mb-4">
                Ready to Feel Better?
              </h2>
              <p className="text-primary-foreground/80 text-lg max-w-lg mx-auto mb-8">
                Your first 25-minute session is completely free. No credit card required.
              </p>
              <Link to="/login?signup=true">
                <Button size="lg" variant="secondary" className="font-display font-bold text-base px-10 shadow-soft">
                  Get Started Free
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-10 border-t px-4">
        <div className="container mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Heart className="h-5 w-5 text-primary fill-primary" />
            <span className="font-display font-bold text-foreground">MindEase</span>
          </div>
          <p className="text-muted-foreground text-sm">© 2026 MindEase. Not a replacement for professional therapy.</p>
        </div>
      </footer>
    </div>
  );
};

export default Index;
