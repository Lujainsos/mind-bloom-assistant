import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Cloud } from "lucide-react";

const STOP = new Set([
  "the","a","an","and","or","but","is","are","was","were","be","been","being","i","me","my","you","your","we","us","our","it","its","that","this","these","those","of","to","in","on","at","for","with","as","by","from","not","no","do","does","did","have","has","had","just","so","if","then","than","too","very","really","like","feel","feeling","felt","today","day","ve","ll","re","s","t","m","d","also","still","more","get","got","because","why","what","when","where","how","who","about","into","up","down","out","over","again","yet","one","two","much","some","any","all","most","im","ive","dont","cant","wont","didnt","isnt"
]);

const WordCloud = () => {
  const { user } = useAuth();
  const [words, setWords] = useState<{ w: string; n: number }[]>([]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const since = new Date(Date.now() - 30 * 86400000).toISOString();
      const [moods, journals] = await Promise.all([
        supabase.from("mood_entries").select("note").eq("user_id", user.id).gte("created_at", since).not("note", "is", null),
        supabase.from("journal_entries").select("content").eq("user_id", user.id).gte("created_at", since),
      ]);
      const text = [
        ...(moods.data || []).map((x: any) => x.note || ""),
        ...(journals.data || []).map((x: any) => x.content || ""),
      ].join(" ").toLowerCase();
      const counts: Record<string, number> = {};
      for (const w of text.match(/[a-zçğıöşü]{3,}/gi) || []) {
        const k = w.toLowerCase();
        if (STOP.has(k)) continue;
        counts[k] = (counts[k] || 0) + 1;
      }
      const top = Object.entries(counts)
        .filter(([, n]) => n >= 1)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 30)
        .map(([w, n]) => ({ w, n }));
      setWords(top);
    })();
  }, [user]);

  if (words.length === 0) return null;
  const max = Math.max(...words.map((w) => w.n));

  return (
    <Card className="p-5">
      <h3 className="font-display font-bold text-foreground mb-3 flex items-center gap-2">
        <Cloud className="h-4 w-4 text-primary" /> Emotion Word Cloud
      </h3>
      <p className="text-xs text-muted-foreground mb-3">From your moods & journal (past 30 days)</p>
      <div className="flex flex-wrap gap-x-3 gap-y-1 items-end">
        {words.map(({ w, n }) => {
          const size = 0.8 + (n / max) * 1.6;
          const opacity = 0.5 + (n / max) * 0.5;
          return (
            <span
              key={w}
              style={{ fontSize: `${size}rem`, opacity }}
              className="text-primary font-display font-semibold leading-tight"
            >
              {w}
            </span>
          );
        })}
      </div>
    </Card>
  );
};

export default WordCloud;