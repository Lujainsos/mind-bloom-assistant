import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/Navbar";
import UserAvatar from "@/components/UserAvatar";
import AvatarPicker from "@/components/AvatarPicker";
import { AvatarKey } from "@/lib/avatars";
import { motion } from "framer-motion";
import {
  Mail, Crown, Calendar, MessageCircle, SmilePlus,
  Sparkles, Loader2, ArrowLeft, Save, BarChart3, TrendingUp, Activity,
} from "lucide-react";
import EmotionalTimeline from "@/components/EmotionalTimeline";
import DeleteAccountDialog from "@/components/DeleteAccountDialog";
import { PageTour } from "@/components/PageTour";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
} from "recharts";

const moodToValue: Record<string, number> = {
  happy: 5, calm: 4, neutral: 3, anxious: 2, stressed: 2, sad: 1,
};

const moodEmoji: Record<string, string> = {
  happy: "😄", calm: "😌", neutral: "😐", anxious: "😟", stressed: "😰", sad: "😢",
};

const moodColor: Record<string, string> = {
  happy: "hsl(142, 71%, 45%)",
  calm: "hsl(199, 89%, 48%)",
  neutral: "hsl(45, 93%, 47%)",
  anxious: "hsl(217, 91%, 60%)",
  stressed: "hsl(25, 95%, 53%)",
  sad: "hsl(271, 91%, 65%)",
};

const Profile = () => {
  const { user } = useAuth();
  const { isPremium, profile, refetch } = useProfile();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [saving, setSaving] = useState(false);
  const [period, setPeriod] = useState<"week" | "month">("week");
  const [insightData, setInsightData] = useState<any>(null);
  const [insightLoading, setInsightLoading] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName(user.user_metadata?.full_name || "");
    }
  }, [user]);

  const fetchInsights = useCallback(async () => {
    if (!user) return;
    setInsightLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("profile-insights", {
        body: { period },
      });
      if (error) throw error;
      setInsightData(data);
    } catch (err: any) {
      console.error(err);
      toast({ title: "Couldn't load insights", description: err.message, variant: "destructive" });
    } finally {
      setInsightLoading(false);
    }
  }, [user, period, toast]);

  useEffect(() => {
    fetchInsights();
  }, [fetchInsights]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({
        data: { full_name: fullName },
      });
      if (error) throw error;
      toast({ title: "Profile updated!" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  // Mood chart data (timeline)
  const moodChartData = useMemo(() =>
    (insightData?.stats?.moods || []).map((m: any) => ({
      date: new Date(m.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      value: moodToValue[m.mood] ?? 3,
      mood: m.mood,
    })),
    [insightData]
  );

  // Mood frequency counts
  const moodCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    (insightData?.stats?.moods || []).forEach((m: any) => {
      counts[m.mood] = (counts[m.mood] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([mood, count]) => ({
        mood,
        count,
        emoji: moodEmoji[mood] || "❓",
        color: moodColor[mood] || "hsl(var(--primary))",
      }))
      .sort((a, b) => b.count - a.count);
  }, [insightData]);

  // Dominant mood
  const dominantMood = moodCounts[0];

  if (!user) return null;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <PageTour
        id="profile"
        steps={[
          { selector: '[data-tour="profile-avatar"]', title: "Make it yours", body: "Set your display name and pick an avatar that feels like you." },
          { selector: '[data-tour="profile-report"]', title: "Wellness report", body: "See your sessions, mood stats, and AI insights for the week or month." },
          { selector: '[data-tour="profile-timeline"]', title: "Emotional timeline", body: "A gentle visual of your emotional patterns over time — never judgments." },
        ]}
      />
      <section className="pt-24 pb-16 px-4">
        <div className="container mx-auto max-w-3xl">
          <Button variant="ghost" size="sm" className="mb-4 gap-1" onClick={() => navigate("/home")}>
            <ArrowLeft className="h-4 w-4" /> Back to Home
          </Button>

          {/* Profile Header */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-card rounded-2xl p-6 shadow-card mb-6"
            data-tour="profile-avatar"
          >
            <div className="flex items-center gap-4 mb-6">
              <UserAvatar avatarKey={profile?.avatar} className="h-16 w-16" iconClassName="h-8 w-8" />
              <div>
                <h1 className="font-display font-bold text-2xl text-foreground">
                  {fullName || "Your Profile"}
                </h1>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Mail className="h-3.5 w-3.5" /> {user.email}
                </div>
                <div className="flex items-center gap-1 mt-1">
                  {profile?.plan && profile.plan !== "free" ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-primary capitalize">
                      <Crown className="h-3.5 w-3.5" /> {profile.plan}
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">Free plan</span>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-3 mb-6">
              <label className="text-sm font-medium text-foreground">Display Name</label>
              <div className="flex gap-2">
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your name"
                  className="flex-1"
                />
                <Button onClick={handleSave} disabled={saving} size="sm" className="gap-1">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save
                </Button>
              </div>
            </div>

            <div className="space-y-3 pt-5 border-t">
              <label className="text-sm font-medium text-foreground">Choose Your Avatar</label>
              <AvatarPicker
                value={profile?.avatar ?? null}
                onChange={async (key: AvatarKey) => {
                  if (!user) return;
                  const { error } = await supabase
                    .from("profiles")
                    .update({ avatar: key })
                    .eq("user_id", user.id);
                  if (error) {
                    toast({ title: "Couldn't save avatar", description: error.message, variant: "destructive" });
                    return;
                  }
                  await refetch();
                  toast({ title: "Avatar updated ✨" });
                }}
              />
            </div>
          </motion.div>

          {/* Reports */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-card rounded-2xl p-6 shadow-card"
            data-tour="profile-report"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display font-bold text-lg flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-primary" /> Your Report
              </h2>
              <Tabs value={period} onValueChange={(v) => setPeriod(v as "week" | "month")}>
                <TabsList className="h-8">
                  <TabsTrigger value="week" className="text-xs px-3">Week</TabsTrigger>
                  <TabsTrigger value="month" className="text-xs px-3">Month</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            {insightLoading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <span className="ml-2 text-muted-foreground text-sm">Generating report…</span>
              </div>
            ) : insightData ? (
              <div className="space-y-6">
                {/* Stats Row */}
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { icon: Calendar, label: "Sessions", value: insightData.stats.totalSessions },
                    { icon: MessageCircle, label: "Messages", value: insightData.stats.totalMessages },
                    { icon: SmilePlus, label: "Moods Logged", value: insightData.stats.moodEntries },
                  ].map((s) => (
                    <div key={s.label} className="bg-muted/50 rounded-xl p-4 text-center">
                      <s.icon className="h-5 w-5 text-primary mx-auto mb-1" />
                      <p className="font-display font-extrabold text-2xl text-foreground">{s.value}</p>
                      <p className="text-xs text-muted-foreground">{s.label}</p>
                    </div>
                  ))}
                </div>

                {/* Mood Frequency Bar Chart */}
                {moodCounts.length > 0 && (
                  <div>
                    <h3 className="text-sm font-medium text-foreground mb-2 flex items-center gap-1.5">
                      📌 Mood Stats
                    </h3>
                    <div className="grid grid-cols-5 gap-2 mb-3">
                      {moodCounts.map((mc) => (
                        <div key={mc.mood} className="bg-muted/50 rounded-lg p-2 text-center">
                          <span className="text-lg">{mc.emoji}</span>
                          <p className="font-bold text-foreground text-sm">{mc.count}</p>
                          <p className="text-[10px] text-muted-foreground capitalize">{mc.mood}</p>
                        </div>
                      ))}
                    </div>
                    {dominantMood && (
                      <p className="text-xs text-muted-foreground">
                        Most frequent: <span className="font-medium text-foreground capitalize">{dominantMood.emoji} {dominantMood.mood}</span> ({dominantMood.count} times)
                      </p>
                    )}
                  </div>
                )}

                {/* Mood Timeline Chart */}
                {moodChartData.length > 1 && (
                  <div>
                    <h3 className="text-sm font-medium text-foreground mb-2 flex items-center gap-1.5">
                      📊 Mood Timeline
                    </h3>
                    <div className="h-48">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={moodChartData}>
                          <defs>
                            <linearGradient id="moodGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                              <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                          <YAxis
                            domain={[1, 5]}
                            ticks={[1, 2, 3, 4, 5]}
                            tickFormatter={(v) => ["", "😢", "😟", "😐", "😊", "😄"][v]}
                            tick={{ fontSize: 14 }}
                            stroke="hsl(var(--muted-foreground))"
                          />
                          <Tooltip
                            contentStyle={{
                              background: "hsl(var(--card))",
                              border: "1px solid hsl(var(--border))",
                              borderRadius: 8,
                              fontSize: 12,
                            }}
                            formatter={(value: number, _: any, props: any) => [props.payload.mood, "Mood"]}
                          />
                          <Area
                            type="monotone"
                            dataKey="value"
                            stroke="hsl(var(--primary))"
                            strokeWidth={2}
                            fill="url(#moodGrad)"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {/* Pattern Insights */}
                {moodChartData.length > 2 && (
                  <div className="bg-muted/30 border rounded-xl p-4">
                    <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5 mb-2">
                      <TrendingUp className="h-4 w-4 text-primary" /> 🔁 Pattern Insights
                    </h3>
                    <ul className="text-xs text-muted-foreground space-y-1">
                      {dominantMood && (
                        <li>• Your most common mood this {period} is <span className="font-medium text-foreground capitalize">{dominantMood.emoji} {dominantMood.mood}</span></li>
                      )}
                      <li>• You logged {moodCounts.length} different mood{moodCounts.length > 1 ? "s" : ""} across {insightData.stats.moodEntries} entries</li>
                      {moodChartData.length > 3 && (
                        <li>• Your mood trend shows {
                          moodChartData[moodChartData.length - 1].value > moodChartData[0].value
                            ? "an upward trend 📈"
                            : moodChartData[moodChartData.length - 1].value < moodChartData[0].value
                            ? "a downward trend — be kind to yourself 💜"
                            : "stability — keep it up 🙌"
                        }</li>
                      )}
                    </ul>
                  </div>
                )}

                {/* AI Insight */}
                <div className="bg-primary/5 border border-primary/10 rounded-xl p-5">
                  <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5 mb-2">
                    <Sparkles className="h-4 w-4 text-primary" /> ✅ AI Wellness Insight
                  </h3>
                  <div className="text-sm text-muted-foreground whitespace-pre-line leading-relaxed">
                    {insightData.insight}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-muted-foreground text-sm text-center py-8">No data available yet. Start chatting and logging moods!</p>
            )}
          </motion.div>

          {/* Emotional Timeline */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="bg-card rounded-2xl p-6 shadow-card mt-6"
            data-tour="profile-timeline"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display font-bold text-lg flex items-center gap-2">
                <Activity className="h-5 w-5 text-primary" /> Emotional Timeline
              </h2>
              <span className="text-xs text-muted-foreground">Last {period === "month" ? "30 days" : "7 days"}</span>
            </div>
            <p className="text-xs text-muted-foreground mb-4">
              A gentle look at your moods and session reflections over time. Notice patterns — never judgments. 💜
            </p>
            <EmotionalTimeline period={period} />
          </motion.div>

          {/* Danger zone */}
          <DeleteAccountDialog />
        </div>
      </section>
    </div>
  );
};

export default Profile;
