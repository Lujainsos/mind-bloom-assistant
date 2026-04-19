import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Loader2, Sparkles, Calendar, Heart } from "lucide-react";
import { motion } from "framer-motion";

type Summary = {
  id: string;
  conversation_id: string;
  topic: string | null;
  dominant_emotion: string | null;
  triggers: string | null;
  insight: string | null;
  suggestion: string | null;
  created_at: string;
};

type Mood = { id: string; mood: string; created_at: string; note: string | null };

const moodEmoji: Record<string, string> = {
  happy: "😄", calm: "😌", neutral: "😐", anxious: "😟", stressed: "😰", sad: "😢",
  hopeful: "🌱", overwhelmed: "😣",
};

const emotionColor: Record<string, string> = {
  happy: "bg-green-500/15 text-green-700 dark:text-green-400 border-green-500/30",
  calm: "bg-sky-500/15 text-sky-700 dark:text-sky-400 border-sky-500/30",
  hopeful: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
  neutral: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30",
  anxious: "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-500/30",
  stressed: "bg-orange-500/15 text-orange-700 dark:text-orange-400 border-orange-500/30",
  overwhelmed: "bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30",
  sad: "bg-purple-500/15 text-purple-700 dark:text-purple-400 border-purple-500/30",
};

const EmotionalTimeline = ({ period }: { period: "week" | "month" }) => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<Array<{ type: "mood" | "summary"; date: string; data: Mood | Summary }>>([]);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      setLoading(true);
      const days = period === "month" ? 30 : 7;
      const since = new Date(Date.now() - days * 86400000).toISOString();

      const [moodsRes, summariesRes] = await Promise.all([
        supabase.from("mood_entries").select("id, mood, note, created_at")
          .eq("user_id", user.id).gte("created_at", since)
          .order("created_at", { ascending: false }),
        supabase.from("session_summaries").select("*")
          .eq("user_id", user.id).gte("created_at", since)
          .order("created_at", { ascending: false }),
      ]);

      const merged: Array<{ type: "mood" | "summary"; date: string; data: any }> = [
        ...(moodsRes.data || []).map((m: any) => ({ type: "mood" as const, date: m.created_at, data: m })),
        ...(summariesRes.data || []).map((s: any) => ({ type: "summary" as const, date: s.created_at, data: s })),
      ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

      setItems(merged);
      setLoading(false);
    };
    load();
  }, [user, period]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-10">
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="text-center py-10 text-sm text-muted-foreground">
        <Heart className="h-8 w-8 mx-auto mb-2 text-muted-foreground/40" />
        Your timeline will appear here as you log moods and complete sessions.
      </div>
    );
  }

  // Group by day
  const grouped = items.reduce<Record<string, typeof items>>((acc, item) => {
    const day = new Date(item.date).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
    if (!acc[day]) acc[day] = [];
    acc[day].push(item);
    return acc;
  }, {});

  return (
    <div className="space-y-5">
      {Object.entries(grouped).map(([day, dayItems], idx) => (
        <motion.div
          key={day}
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: idx * 0.04 }}
          className="relative pl-6 border-l-2 border-primary/20"
        >
          <div className="absolute -left-[7px] top-1 w-3 h-3 rounded-full bg-primary" />
          <div className="flex items-center gap-2 mb-2">
            <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs font-semibold text-foreground">{day}</span>
          </div>
          <div className="space-y-2">
            {dayItems.map((item) => {
              if (item.type === "mood") {
                const m = item.data as Mood;
                return (
                  <div key={`m-${m.id}`} className="bg-muted/40 rounded-lg px-3 py-2 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{moodEmoji[m.mood] || "💭"}</span>
                      <span className="text-sm capitalize text-foreground font-medium">{m.mood}</span>
                      <span className="ml-auto text-[10px] text-muted-foreground">
                        {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                    {m.note && (
                      <p className="text-xs text-muted-foreground leading-relaxed pl-7 italic">
                        "{m.note}"
                      </p>
                    )}
                  </div>
                );
              }
              const s = item.data as Summary;
              const emo = (s.dominant_emotion || "neutral").toLowerCase();
              return (
                <div key={`s-${s.id}`} className="bg-card border rounded-xl p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <Sparkles className="h-3.5 w-3.5 text-primary" />
                      {s.topic || "Session"}
                    </div>
                    {s.dominant_emotion && (
                      <span className={`text-[10px] px-2 py-0.5 rounded-full border capitalize ${emotionColor[emo] || "bg-muted text-muted-foreground border-border"}`}>
                        {moodEmoji[emo] || "💭"} {s.dominant_emotion}
                      </span>
                    )}
                  </div>
                  {s.insight && <p className="text-xs text-muted-foreground leading-relaxed">{s.insight}</p>}
                  {s.triggers && (
                    <p className="text-xs"><span className="font-medium text-foreground">Possible trigger:</span> <span className="text-muted-foreground">{s.triggers}</span></p>
                  )}
                  {s.suggestion && (
                    <div className="text-xs bg-primary/5 border border-primary/10 rounded-lg px-2.5 py-1.5 text-foreground">
                      💡 {s.suggestion}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </motion.div>
      ))}
    </div>
  );
};

export default EmotionalTimeline;
