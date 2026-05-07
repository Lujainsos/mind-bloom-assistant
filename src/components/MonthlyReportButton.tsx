import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

const MonthlyReportButton = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);

  const generate = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { jsPDF } = await import("jspdf");
      const since = new Date();
      since.setDate(since.getDate() - 30);
      const sinceIso = since.toISOString();

      const [moodsRes, journalsRes, summariesRes] = await Promise.all([
        supabase.from("mood_entries").select("mood, note, sleep_hours, energy_level, created_at")
          .eq("user_id", user.id).gte("created_at", sinceIso).order("created_at", { ascending: true }),
        supabase.from("journal_entries").select("content, created_at")
          .eq("user_id", user.id).gte("created_at", sinceIso),
        supabase.from("session_summaries").select("topic, dominant_emotion, insight, suggestion, created_at")
          .eq("user_id", user.id).gte("created_at", sinceIso),
      ]);

      const moods = moodsRes.data || [];
      const journals = journalsRes.data || [];
      const summaries = summariesRes.data || [];

      // Mood counts
      const moodCounts: Record<string, number> = {};
      moods.forEach((m: any) => { moodCounts[m.mood] = (moodCounts[m.mood] || 0) + 1; });

      const sleepVals = moods.map((m: any) => Number(m.sleep_hours)).filter((n) => !isNaN(n) && n > 0);
      const energyVals = moods.map((m: any) => Number(m.energy_level)).filter((n) => !isNaN(n) && n > 0);
      const avg = (a: number[]) => a.length ? (a.reduce((s, v) => s + v, 0) / a.length).toFixed(1) : "—";

      // Word freq
      const STOP = new Set(["the","a","and","or","is","are","was","were","i","my","you","your","it","that","this","of","to","in","on","at","for","with","as","by","not","just","so","feel","feeling","felt","today","day","like"]);
      const text = [...moods.map((m: any) => m.note || ""), ...journals.map((j: any) => j.content)].join(" ").toLowerCase();
      const counts: Record<string, number> = {};
      for (const w of text.match(/[a-z]{3,}/g) || []) {
        if (STOP.has(w)) continue;
        counts[w] = (counts[w] || 0) + 1;
      }
      const topWords = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 10);

      // PDF
      const doc = new jsPDF();
      const W = doc.internal.pageSize.getWidth();
      let y = 20;

      doc.setFontSize(20);
      doc.setTextColor(110, 90, 180);
      doc.text("MindEase Monthly Wellness Report", W / 2, y, { align: "center" });
      y += 8;
      doc.setFontSize(10);
      doc.setTextColor(120);
      const range = `${since.toLocaleDateString()} – ${new Date().toLocaleDateString()}`;
      doc.text(range, W / 2, y, { align: "center" });
      y += 14;

      // Summary stats
      doc.setTextColor(40);
      doc.setFontSize(13);
      doc.text("Overview", 14, y); y += 7;
      doc.setFontSize(10);
      doc.text(`Mood entries logged: ${moods.length}`, 14, y); y += 6;
      doc.text(`Journal entries: ${journals.length}`, 14, y); y += 6;
      doc.text(`Therapy sessions: ${summaries.length}`, 14, y); y += 6;
      doc.text(`Avg sleep: ${avg(sleepVals)} hrs`, 14, y); y += 6;
      doc.text(`Avg energy: ${avg(energyVals)} / 10`, 14, y); y += 12;

      // Mood bar chart (manual)
      doc.setFontSize(13);
      doc.text("Mood Distribution", 14, y); y += 6;
      const moodEntries = Object.entries(moodCounts).sort((a, b) => b[1] - a[1]);
      const maxC = Math.max(1, ...moodEntries.map(([, c]) => c));
      const barW = 120;
      doc.setFontSize(9);
      moodEntries.forEach(([mood, count]) => {
        if (y > 260) { doc.addPage(); y = 20; }
        doc.setTextColor(40);
        doc.text(mood, 14, y + 4);
        doc.setFillColor(140, 120, 200);
        doc.rect(50, y, (count / maxC) * barW, 5, "F");
        doc.text(String(count), 50 + (count / maxC) * barW + 3, y + 4);
        y += 8;
      });
      y += 6;

      // Top words
      if (topWords.length) {
        if (y > 240) { doc.addPage(); y = 20; }
        doc.setFontSize(13);
        doc.setTextColor(40);
        doc.text("Most-Used Emotional Words", 14, y); y += 7;
        doc.setFontSize(10);
        topWords.forEach(([w, n]) => {
          if (y > 270) { doc.addPage(); y = 20; }
          doc.text(`• ${w} (${n})`, 16, y); y += 5;
        });
        y += 6;
      }

      // Insights
      if (summaries.length) {
        if (y > 240) { doc.addPage(); y = 20; }
        doc.setFontSize(13);
        doc.text("Recent Insights", 14, y); y += 7;
        doc.setFontSize(9);
        summaries.slice(0, 8).forEach((s: any) => {
          if (y > 265) { doc.addPage(); y = 20; }
          const line = `${new Date(s.created_at).toLocaleDateString()} — ${s.topic || "Session"}: ${s.insight || ""}`;
          const wrapped = doc.splitTextToSize(line, W - 28);
          doc.text(wrapped, 14, y);
          y += wrapped.length * 4.5 + 3;
        });
      }

      doc.setFontSize(8);
      doc.setTextColor(150);
      doc.text("Generated by MindEase — your wellness companion", W / 2, 290, { align: "center" });

      doc.save(`mindease-report-${new Date().toISOString().slice(0, 10)}.pdf`);
      toast({ title: "Report downloaded" });
    } catch (e: any) {
      toast({ title: "Couldn't generate report", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button onClick={generate} disabled={loading} variant="outline" className="gap-2">
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
      Download Monthly Report
    </Button>
  );
};

export default MonthlyReportButton;