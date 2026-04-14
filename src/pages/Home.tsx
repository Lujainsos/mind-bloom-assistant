import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Heart, LogOut, Smile, Meh, Frown, CloudRain, Brain, MessageSquare, ArrowRight, Sparkles, Crown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { supabase } from "@/integrations/supabase/client";
import mascotImg from "@/assets/mascot.jpg";

const moods = [
  { key: "happy", label: "Happy", icon: Smile, color: "text-green-500", bg: "bg-green-500/10 hover:bg-green-500/20" },
  { key: "neutral", label: "Neutral", icon: Meh, color: "text-yellow-500", bg: "bg-yellow-500/10 hover:bg-yellow-500/20" },
  { key: "stressed", label: "Stressed", icon: Brain, color: "text-orange-500", bg: "bg-orange-500/10 hover:bg-orange-500/20" },
  { key: "anxious", label: "Anxious", icon: CloudRain, color: "text-blue-500", bg: "bg-blue-500/10 hover:bg-blue-500/20" },
  { key: "sad", label: "Sad", icon: Frown, color: "text-purple-500", bg: "bg-purple-500/10 hover:bg-purple-500/20" },
];

const sessionStarters = [
  "I feel anxious today",
  "I'm overthinking things",
  "I need to vent",
  "Help me calm down",
  "I'm feeling low",
  "I want to reflect",
];

const Home = () => {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { isPremium } = useProfile();
  const [selectedMood, setSelectedMood] = useState<string | null>(null);
  const [lastSession, setLastSession] = useState<{ title: string; snippet: string } | null>(null);
  const [todayMood, setTodayMood] = useState<string | null>(null);

  const firstName = user?.user_metadata?.full_name?.split(" ")[0] || user?.email?.split("@")[0] || "there";

  // Load last session
  const loadLastSession = useCallback(async () => {
    if (!user) return;
    const { data: convs } = await supabase
      .from("conversations")
      .select("id, title")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(1);
    if (!convs || convs.length === 0) return;

    const conv = convs[0];
    const { data: msgs } = await supabase
      .from("messages")
      .select("content, role")
      .eq("conversation_id", conv.id)
      .order("created_at", { ascending: false })
      .limit(1);

    const snippet = msgs?.[0]?.content?.slice(0, 100) || "";
    setLastSession({ title: conv.title, snippet: snippet + (snippet.length >= 100 ? "…" : "") });
  }, [user]);

  // Check if mood already logged today
  const checkTodayMood = useCallback(async () => {
    if (!user) return;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const { data } = await supabase
      .from("mood_entries")
      .select("mood")
      .eq("user_id", user.id)
      .gte("created_at", today.toISOString())
      .order("created_at", { ascending: false })
      .limit(1);
    if (data && data.length > 0) {
      setTodayMood(data[0].mood);
      setSelectedMood(data[0].mood);
    }
  }, [user]);

  useEffect(() => {
    loadLastSession();
    checkTodayMood();
  }, [loadLastSession, checkTodayMood]);

  const handleMoodSelect = async (moodKey: string) => {
    setSelectedMood(moodKey);
    if (!user) return;
    await supabase.from("mood_entries").insert({ user_id: user.id, mood: moodKey });
    setTodayMood(moodKey);
  };

  const startChatWithPrompt = (prompt: string) => {
    navigate("/chat", { state: { initialPrompt: prompt } });
  };

  const continueLastSession = () => {
    navigate("/chat");
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Top bar */}
      <header className="fixed top-0 left-0 right-0 z-50 glass-card border-b">
        <div className="container mx-auto flex items-center justify-between h-16 px-4">
          <div className="flex items-center gap-2">
            <Heart className="h-6 w-6 text-primary fill-primary" />
            <span className="font-display font-bold text-xl text-foreground">MindEase</span>
          </div>
          <div className="flex items-center gap-3">
            {!isPremium && (
              <Button size="sm" variant="outline" className="gap-1.5 font-medium" onClick={() => navigate("/pricing")}>
                <Crown className="h-4 w-4" /> Upgrade
              </Button>
            )}
            <Button variant="ghost" size="sm" className="text-muted-foreground gap-1.5" onClick={async () => { await signOut(); navigate("/login"); }}>
              <LogOut className="h-4 w-4" /> Log out
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 pt-24 pb-12 max-w-2xl">
        {/* Welcome */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex items-center gap-4 mb-8"
        >
          <img src={mascotImg} alt="MindEase" className="w-14 h-14 rounded-full object-cover shadow-soft" />
          <div>
            <h1 className="font-display font-extrabold text-2xl md:text-3xl text-foreground">
              Welcome back, <span className="text-gradient-primary">{firstName}</span> 👋
            </h1>
            <p className="text-muted-foreground text-sm mt-0.5">How are you feeling today?</p>
          </div>
        </motion.div>

        {/* Mood selector */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.5 }}
          className="mb-8"
        >
          <h2 className="font-display font-bold text-lg text-foreground mb-3">Daily Mood Check</h2>
          <div className="flex flex-wrap gap-3">
            {moods.map((m) => {
              const Icon = m.icon;
              const isSelected = selectedMood === m.key;
              return (
                <button
                  key={m.key}
                  onClick={() => !todayMood && handleMoodSelect(m.key)}
                  disabled={!!todayMood && todayMood !== m.key}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border transition-all font-medium text-sm ${
                    isSelected
                      ? `${m.bg} border-current ${m.color} ring-2 ring-current/20`
                      : `${m.bg} border-transparent text-foreground`
                  } ${todayMood && todayMood !== m.key ? "opacity-40 cursor-not-allowed" : "cursor-pointer"}`}
                >
                  <Icon className={`h-5 w-5 ${isSelected ? m.color : ""}`} />
                  {m.label}
                </button>
              );
            })}
          </div>
          {todayMood && (
            <p className="text-xs text-muted-foreground mt-2">Mood logged for today ✓</p>
          )}
        </motion.section>

        {/* Last session recap */}
        {lastSession && (
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.5 }}
            className="mb-8"
          >
            <h2 className="font-display font-bold text-lg text-foreground mb-3">Continue Where You Left Off</h2>
            <button
              onClick={continueLastSession}
              className="w-full text-left bg-gradient-card rounded-2xl p-5 border shadow-card hover:shadow-elevated transition-shadow group"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <p className="font-display font-bold text-foreground mb-1 truncate">{lastSession.title}</p>
                  <p className="text-muted-foreground text-sm line-clamp-2">{lastSession.snippet}</p>
                </div>
                <ArrowRight className="h-5 w-5 text-primary shrink-0 mt-1 group-hover:translate-x-1 transition-transform" />
              </div>
            </button>
          </motion.section>
        )}

        {/* Session starters */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.5 }}
          className="mb-8"
        >
          <h2 className="font-display font-bold text-lg text-foreground mb-3">Start a Session</h2>
          <div className="grid grid-cols-2 gap-3">
            {sessionStarters.map((prompt) => (
              <button
                key={prompt}
                onClick={() => startChatWithPrompt(prompt)}
                className="bg-gradient-card rounded-xl p-4 border text-left hover:shadow-card transition-shadow group"
              >
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-primary shrink-0" />
                  <span className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">{prompt}</span>
                </div>
              </button>
            ))}
          </div>
        </motion.section>

        {/* New chat button */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.5 }}
          className="text-center"
        >
          <Button size="lg" className="font-display font-bold text-base px-8 shadow-soft gap-2" onClick={() => navigate("/chat")}>
            <Sparkles className="h-5 w-5" /> Open Free Chat
          </Button>
        </motion.div>
      </main>
    </div>
  );
};

export default Home;
