import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Users, UserCheck, Crown, MessageSquare, MessagesSquare, Activity, Shield, GraduationCap, Sparkles } from "lucide-react";
import Navbar from "@/components/Navbar";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

type Stats = {
  totalProfiles: number;
  premiumUsers: number;
  studentUsers: number;
  proUsers: number;
  freeUsers: number;
  active24h: number;
  active7d: number;
  totalSessions: number;
  totalMessages: number;
};

const StatCard = ({ icon: Icon, label, value, accent = false }: { icon: any; label: string; value: number | string; accent?: boolean }) => (
  <Card className={`p-5 ${accent ? "bg-gradient-card border-primary/20" : ""}`}>
    <div className="flex items-center gap-3 mb-2">
      <div className={`p-2 rounded-lg ${accent ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"}`}>
        <Icon className="h-4 w-4" />
      </div>
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
    </div>
    <p className="font-display font-bold text-3xl text-foreground">{value}</p>
  </Card>
);

const Admin = () => {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const since24 = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

        const [profilesRes, premiumRes, studentRes, proRes, sessionsRes, messagesRes, active24Res, active7dRes] = await Promise.all([
          supabase.from("profiles").select("id", { count: "exact", head: true }),
          supabase.from("profiles").select("id", { count: "exact", head: true }).eq("plan", "premium"),
          supabase.from("profiles").select("id", { count: "exact", head: true }).eq("plan", "student"),
          supabase.from("profiles").select("id", { count: "exact", head: true }).eq("plan", "pro"),
          supabase.from("conversations").select("id", { count: "exact", head: true }),
          supabase.from("messages").select("id", { count: "exact", head: true }),
          (supabase as any).from("usage_tracking").select("user_id", { count: "exact", head: true }).gte("last_active_at", since24),
          (supabase as any).from("usage_tracking").select("user_id", { count: "exact", head: true }).gte("last_active_at", since7d),
        ]);

        const totalProfiles = profilesRes.count ?? 0;
        const premiumUsers = premiumRes.count ?? 0;
        const studentUsers = studentRes.count ?? 0;
        const proUsers = proRes.count ?? 0;

        setStats({
          totalProfiles,
          premiumUsers,
          studentUsers,
          proUsers,
          freeUsers: Math.max(0, totalProfiles - premiumUsers - studentUsers - proUsers),
          active24h: active24Res.count ?? 0,
          active7d: active7dRes.count ?? 0,
          totalSessions: sessionsRes.count ?? 0,
          totalMessages: messagesRes.count ?? 0,
        });
      } catch (e: any) {
        setError(e?.message || "Failed to load stats");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container mx-auto px-4 pt-24 pb-16 max-w-6xl">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 text-primary font-medium text-xs mb-3">
            <Shield className="h-3.5 w-3.5" /> Admin only
          </div>
          <h1 className="font-display font-bold text-3xl md:text-4xl text-foreground">Analytics Dashboard</h1>
          <p className="text-muted-foreground text-sm mt-1">A snapshot of MindEase usage right now.</p>
        </motion.div>

        {loading ? (
          <p className="text-muted-foreground">Loading metrics...</p>
        ) : error ? (
          <Card className="p-6 border-destructive/30">
            <p className="text-destructive font-medium">Could not load stats: {error}</p>
          </Card>
        ) : stats ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            <StatCard icon={Users} label="Total Users" value={stats.totalProfiles} accent />
            <StatCard icon={GraduationCap} label="Student Plan" value={stats.studentUsers} accent />
            <StatCard icon={Crown} label="Premium Plan" value={stats.premiumUsers} accent />
            <StatCard icon={Sparkles} label="Pro Plan" value={stats.proUsers} accent />
            <StatCard icon={UserCheck} label="Free" value={stats.freeUsers} />
            <StatCard icon={Activity} label="Active 24h" value={stats.active24h} />
            <StatCard icon={Activity} label="Active 7 days" value={stats.active7d} />
            <StatCard icon={MessageSquare} label="Total Sessions" value={stats.totalSessions} />
            <StatCard icon={MessagesSquare} label="Total Messages" value={stats.totalMessages} />
          </div>
        ) : null}
      </main>
    </div>
  );
};

export default Admin;
