import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import { Smile, Meh, Frown, CloudRain, Brain, MessageSquare, ArrowRight, Sparkles, Crown, BarChart3, Quote, Pencil, Check, X, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/Navbar";
import WelcomeModal from "@/components/WelcomeModal";
import OnboardingTour from "@/components/OnboardingTour";
import SleepEnergyTracker from "@/components/SleepEnergyTracker";
import WordCloud from "@/components/WordCloud";
import MonthlyReportButton from "@/components/MonthlyReportButton";
import { PageTour } from "@/components/PageTour";
import BetaNotice from "@/components/BetaNotice";
import mascotImg from "@/assets/mascot.jpg";

const reflectivePrompts = [
  { type: "question", text: "What's one thing weighing on you today?" },
  { type: "question", text: "When did you last feel truly at peace?" },
  { type: "question", text: "What would you tell a friend feeling the way you feel right now?" },
  { type: "question", text: "What small win can you celebrate from this week?" },
  { type: "question", text: "What does your mind keep returning to lately?" },
  { type: "quote", text: "You don't have to be positive all the time. It's okay to feel sad, angry, or scared." },
  { type: "quote", text: "Healing isn't linear — small steps still count." },
  { type: "quote", text: "Be gentle with yourself. You're doing the best you can." },
  { type: "quote", text: "Feelings are visitors. Let them come and go." },
  { type: "quote", text: "Rest is productive too." },
];

const moods = [
  { key: "happy", icon: Smile, color: "text-green-500", bg: "bg-green-500/10 hover:bg-green-500/20" },
  { key: "neutral", icon: Meh, color: "text-yellow-500", bg: "bg-yellow-500/10 hover:bg-yellow-500/20" },
  { key: "stressed", icon: Brain, color: "text-orange-500", bg: "bg-orange-500/10 hover:bg-orange-500/20" },
  { key: "anxious", icon: CloudRain, color: "text-blue-500", bg: "bg-blue-500/10 hover:bg-blue-500/20" },
  { key: "sad", icon: Frown, color: "text-purple-500", bg: "bg-purple-500/10 hover:bg-purple-500/20" },
];

const starterKeys = ["anxious", "overthinking", "vent", "calm", "low", "reflect"] as const;

const Home = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useTranslation();
  const { isPremium, isPaidPlan } = useProfile();
  const [selectedMoods, setSelectedMoods] = useState<string[]>([]);
  const [lastSession, setLastSession] = useState<{ id: string; title: string; snippet: string } | null>(null);
  const [todayMoodMap, setTodayMoodMap] = useState<Record<string, { id: string; note: string | null }>>({});
  const [editingMood, setEditingMood] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [pendingChatPath, setPendingChatPath] = useState<{ state?: any } | null>(null);
  const [introsDone, setIntrosDone] = useState(false);

  // Wait until both the WelcomeModal and OnboardingTour have been dismissed
  // before kicking off the spotlight tour, so they don't overlap.
  useEffect(() => {
    if (!user) return;
    const check = () => {
      const welcomeSeen = !!localStorage.getItem("mindease.welcome.seen." + user.id);
      const tourSeen = !!localStorage.getItem("mindease_tour_seen_v1");
      if (welcomeSeen && tourSeen) {
        setIntrosDone(true);
        return true;
      }
      return false;
    };
    if (check()) return;
    const interval = window.setInterval(() => { if (check()) window.clearInterval(interval); }, 500);
    return () => window.clearInterval(interval);
  }, [user]);

  const firstName = user?.user_metadata?.full_name?.split(" ")[0] || user?.email?.split("@")[0] || "there";

  // Daily rotating reflective prompt — changes per day per user
  const dailyPrompt = useMemo(() => {
    const seed = (user?.id || "anon") + new Date().toDateString();
    let hash = 0;
    for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
    return reflectivePrompts[hash % reflectivePrompts.length];
  }, [user?.id]);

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
    setLastSession({ id: conv.id, title: conv.title, snippet: snippet + (snippet.length >= 100 ? "…" : "") });
  }, [user]);

  const checkTodayMoods = useCallback(async () => {
    if (!user) return;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const { data } = await supabase
      .from("mood_entries")
      .select("id, mood, note")
      .eq("user_id", user.id)
      .gte("created_at", today.toISOString())
      .order("created_at", { ascending: false });
    if (data && data.length > 0) {
      const map: Record<string, { id: string; note: string | null }> = {};
      for (const d of data) {
        if (!map[d.mood]) map[d.mood] = { id: d.id, note: d.note }; // keep most recent per mood
      }
      setTodayMoodMap(map);
      setSelectedMoods(Object.keys(map));
    }
  }, [user]);

  useEffect(() => {
    loadLastSession();
    checkTodayMoods();
  }, [loadLastSession, checkTodayMoods]);

  const handleMoodToggle = async (moodKey: string) => {
    if (!user) return;
    const existing = todayMoodMap[moodKey];
    if (existing) {
      // Unclick: remove this mood entry
      await supabase.from("mood_entries").delete().eq("id", existing.id);
      setTodayMoodMap((prev) => {
        const next = { ...prev };
        delete next[moodKey];
        return next;
      });
      setSelectedMoods((prev) => prev.filter((m) => m !== moodKey));
      if (editingMood === moodKey) setEditingMood(null);
      return;
    }
    const { data } = await supabase
      .from("mood_entries")
      .insert({ user_id: user.id, mood: moodKey })
      .select("id, note")
      .single();
    if (data) {
      setTodayMoodMap((prev) => ({ ...prev, [moodKey]: { id: data.id, note: data.note } }));
      setSelectedMoods((prev) => [...prev, moodKey]);
    }
  };

  const startEditNote = (moodKey: string) => {
    setEditingMood(moodKey);
    setNoteDraft(todayMoodMap[moodKey]?.note || "");
  };

  const saveNote = async (moodKey: string) => {
    const entry = todayMoodMap[moodKey];
    if (!entry) return;
    const trimmed = noteDraft.trim().slice(0, 280);
    const { error } = await supabase
      .from("mood_entries")
      .update({ note: trimmed || null })
      .eq("id", entry.id);
    if (error) {
      toast({ title: "Couldn't save note", description: error.message, variant: "destructive" });
      return;
    }
    setTodayMoodMap((prev) => ({ ...prev, [moodKey]: { ...entry, note: trimmed || null } }));
    setEditingMood(null);
    toast({ title: t("home.noteSaved") });
  };

  const enterChat = (state?: any) => {
    if (isPaidPlan) {
      navigate("/chat", state ? { state } : undefined);
      return;
    }
    const seen = sessionStorage.getItem("free_timer_warning_shown");
    if (seen) {
      navigate("/chat", state ? { state } : undefined);
      return;
    }
    setPendingChatPath({ state });
  };

  const confirmEnterChat = () => {
    sessionStorage.setItem("free_timer_warning_shown", "1");
    const target = pendingChatPath;
    setPendingChatPath(null);
    navigate("/chat", target?.state ? { state: target.state } : undefined);
  };

  const startChatWithPrompt = (prompt: string) => {
    enterChat({ initialPrompt: prompt });
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <WelcomeModal />
      <OnboardingTour />
      <PageTour
        id="home"
        enabled={introsDone}
        delayMs={400}
        steps={[
          { selector: '[data-tour="home-mood"]', title: "Mood check-in", body: "Log how you're feeling. You can pick more than one — and add a note for context." },
          { selector: '[data-tour="home-prompt"]', title: "Daily reflection", body: "A small prompt or quote to gently start your day." },
          { selector: '[data-tour="home-starters"]', title: "Session starters", body: "Quick ways into a chat — anxious, overthinking, vent, calm, low, or reflect." },
        ]}
      />

      <main className="container mx-auto px-4 pt-24 pb-12 max-w-2xl">
        <BetaNotice />
        {/* Welcome */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex items-center gap-4 mb-6"
        >
          <img src={mascotImg} alt="MindEase" className="w-14 h-14 rounded-full object-cover shadow-soft" />
          <div>
            <h1 className="font-display font-extrabold text-2xl md:text-3xl text-foreground">
              {t("home.welcomeBack")}, <span className="text-gradient-primary">{firstName}</span> 👋
            </h1>
            <p className="text-muted-foreground text-sm mt-0.5">{t("home.howFeeling")}</p>
          </div>
        </motion.div>

        {/* Daily reflective prompt / quote */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.05 }}
          className="bg-primary/5 border border-primary/10 rounded-2xl p-4 mb-8 flex gap-3 items-start"
          data-tour="home-prompt"
        >
          <Quote className="h-5 w-5 text-primary shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-primary mb-1">
              {dailyPrompt.type === "quote" ? t("home.todayReflection") : t("home.questionForYou")}
            </p>
            <p className="text-sm text-foreground leading-relaxed">{dailyPrompt.text}</p>
          </div>
        </motion.div>

        {/* Mood selector — multi-select */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.5 }}
          className="mb-8"
          data-tour="home-mood"
        >
          <h2 className="font-display font-bold text-lg text-foreground mb-1">{t("home.moodCheck")}</h2>
          <p className="text-xs text-muted-foreground mb-3">{t("home.selectAll")}</p>
          <div className="flex flex-wrap gap-3">
            {moods.map((m) => {
              const Icon = m.icon;
              const isSelected = selectedMoods.includes(m.key);
              return (
                <button
                  key={m.key}
                  onClick={() => handleMoodToggle(m.key)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border transition-all font-medium text-sm cursor-pointer ${
                    isSelected
                      ? `${m.bg} border-current ${m.color} ring-2 ring-current/20`
                      : `${m.bg} border-transparent text-foreground`
                  }`}
                >
                  <Icon className={`h-5 w-5 ${isSelected ? m.color : ""}`} />
                  {t(`home.moods.${m.key}`)}
                </button>
              );
            })}
          </div>
          {selectedMoods.length > 0 && (
            <p className="text-xs text-muted-foreground mt-2">
              {t("home.moodsLogged", { count: selectedMoods.length })}
            </p>
          )}

          {/* Notes per selected mood */}
          {selectedMoods.length > 0 && (
            <div className="mt-4 space-y-2">
              {selectedMoods.map((moodKey) => {
                const m = moods.find((x) => x.key === moodKey);
                if (!m) return null;
                const entry = todayMoodMap[moodKey];
                const isEditing = editingMood === moodKey;
                const Icon = m.icon;
                return (
                  <div key={moodKey} className="bg-card border rounded-xl p-3">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-2">
                        <Icon className={`h-4 w-4 ${m.color}`} />
                        <span className="text-sm font-medium text-foreground">{t(`home.moods.${m.key}`)}</span>
                      </div>
                      {!isEditing && (
                        <button
                          onClick={() => startEditNote(moodKey)}
                          className="text-xs text-primary hover:underline flex items-center gap-1"
                        >
                          <Pencil className="h-3 w-3" />
                          {entry?.note ? t("home.editNote") : t("home.addNote")}
                        </button>
                      )}
                    </div>
                    {isEditing ? (
                      <div className="space-y-2">
                        <Textarea
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value.slice(0, 280))}
                          placeholder={t("home.notePlaceholder")}
                          className="min-h-[60px] text-sm resize-none"
                          autoFocus
                        />
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-muted-foreground">{noteDraft.length}/280</span>
                          <div className="flex gap-2">
                            <Button size="sm" variant="ghost" onClick={() => setEditingMood(null)} className="h-7 px-2 gap-1">
                              <X className="h-3 w-3" /> {t("common.cancel")}
                            </Button>
                            <Button size="sm" onClick={() => saveNote(moodKey)} className="h-7 px-2 gap-1">
                              <Check className="h-3 w-3" /> {t("common.save")}
                            </Button>
                          </div>
                        </div>
                      </div>
                    ) : entry?.note ? (
                      <p className="text-xs text-muted-foreground italic leading-relaxed">"{entry.note}"</p>
                    ) : null}
                  </div>
                );
              })}
            </div>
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
            <h2 className="font-display font-bold text-lg text-foreground mb-3">{t("home.continueSession")}</h2>
            <button
              onClick={() => enterChat({ openConversationId: lastSession.id })}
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
          data-tour="home-starters"
        >
          <h2 className="font-display font-bold text-lg text-foreground mb-3">{t("home.startSession")}</h2>
          <div className="grid grid-cols-2 gap-3">
            {starterKeys.map((key) => {
              const label = t(`home.starters.${key}`);
              return (
                <button
                  key={key}
                  onClick={() => startChatWithPrompt(label)}
                  className="bg-gradient-card rounded-xl p-4 border text-left hover:shadow-card transition-shadow group"
                >
                  <div className="flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-primary shrink-0" />
                    <span className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">{label}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </motion.section>

        {/* New chat button */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.5 }}
          className="text-center"
        >
          <Button size="lg" className="font-display font-bold text-base px-8 shadow-soft gap-2" onClick={() => enterChat()}>
            <Sparkles className="h-5 w-5" /> {t("home.openChat")}
          </Button>
          {!isPremium && (
            <Button size="sm" variant="outline" className="ml-3 gap-1.5 font-medium" onClick={() => navigate("/pricing")}>
              <Crown className="h-4 w-4" /> {t("home.upgrade")}
            </Button>
          )}
        </motion.div>

        {/* Your Insights & Reports entry point */}
        <motion.button
          onClick={() => navigate("/profile")}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.5 }}
          className="mt-10 w-full flex items-center justify-between bg-gradient-card border rounded-2xl p-5 shadow-card hover:shadow-elevated transition-shadow group"
        >
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <BarChart3 className="h-5 w-5 text-primary" />
            </div>
            <div className="text-left">
              <p className="font-display font-bold text-foreground">{t("home.insights")}</p>
              <p className="text-xs text-muted-foreground">{t("home.insightsDesc")}</p>
            </div>
          </div>
          <ArrowRight className="h-5 w-5 text-primary group-hover:translate-x-1 transition-transform" />
        </motion.button>

        {/* Journal entry point */}
        <motion.button
          onClick={() => navigate("/journal")}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.55, duration: 0.5 }}
          className="mt-4 w-full flex items-center justify-between bg-gradient-card border rounded-2xl p-5 shadow-card hover:shadow-elevated transition-shadow group"
        >
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <BookOpen className="h-5 w-5 text-primary" />
            </div>
            <div className="text-left">
              <p className="font-display font-bold text-foreground">{t("home.openJournal")}</p>
              <p className="text-xs text-muted-foreground">{t("home.journalDesc")}</p>
            </div>
          </div>
          <ArrowRight className="h-5 w-5 text-primary group-hover:translate-x-1 transition-transform" />
        </motion.button>

        {/* Sleep & Energy + Word Cloud + Report */}
        <div className="mt-8 space-y-4">
          <SleepEnergyTracker />
          <WordCloud />
          <div className="flex justify-center pt-2">
            <MonthlyReportButton />
          </div>
        </div>
      </main>

      <AlertDialog open={pendingChatPath !== null} onOpenChange={(open) => { if (!open) setPendingChatPath(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Heads up — your free time is limited</AlertDialogTitle>
            <AlertDialogDescription>
              On the Free plan you have <strong>25 minutes of conversation total</strong> — not per session. 
              The timer keeps running once you enter, even if you leave the page or log out and come back later.
              Try to stay until you feel done, so your time is well spent. 💜
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Not now</AlertDialogCancel>
            <AlertDialogAction onClick={confirmEnterChat}>Enter session</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Home;
