import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { BookOpen, Pencil, Trash2, Save, X, Sparkles, Flame, CalendarIcon, CalendarX } from "lucide-react";
import { format, isSameDay, startOfMonth } from "date-fns";
import Navbar from "@/components/Navbar";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { useTranslation } from "react-i18next";
import { getDailyPrompt } from "@/lib/journalPrompts";
import { cn } from "@/lib/utils";
import { PageTour } from "@/components/PageTour";

type Entry = {
  id: string;
  prompt: string | null;
  content: string;
  created_at: string;
  updated_at: string;
};

const computeStreak = (entries: Entry[]): number => {
  if (!entries.length) return 0;
  const days = new Set(entries.map((e) => new Date(e.created_at).toDateString()));
  let streak = 0;
  const cur = new Date();
  cur.setHours(0, 0, 0, 0);
  // If no entry today, allow starting from yesterday
  if (!days.has(cur.toDateString())) {
    cur.setDate(cur.getDate() - 1);
    if (!days.has(cur.toDateString())) return 0;
  }
  while (days.has(cur.toDateString())) {
    streak++;
    cur.setDate(cur.getDate() - 1);
  }
  return streak;
};

const Journal = () => {
  const { user } = useAuth();
  const { t, i18n } = useTranslation();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [draft, setDraft] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [filterDate, setFilterDate] = useState<Date | undefined>();

  const prompt = getDailyPrompt(user?.id);
  const locale = i18n.language;

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from("journal_entries")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    setEntries(data || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const streak = useMemo(() => computeStreak(entries), [entries]);
  const monthCount = useMemo(() => {
    const start = startOfMonth(new Date());
    return entries.filter((e) => new Date(e.created_at) >= start).length;
  }, [entries]);
  const entryDates = useMemo(
    () => entries.map((e) => new Date(e.created_at)),
    [entries]
  );
  const filtered = useMemo(() => {
    if (!filterDate) return entries;
    return entries.filter((e) => isSameDay(new Date(e.created_at), filterDate));
  }, [entries, filterDate]);

  const save = async () => {
    if (!user || !draft.trim()) return;
    const { error } = await supabase.from("journal_entries").insert({
      user_id: user.id,
      prompt,
      content: draft.trim(),
    });
    if (error) {
      toast({ title: "Couldn't save", description: error.message, variant: "destructive" });
      return;
    }
    setDraft("");
    toast({ title: t("journal.saved") });
    load();
  };

  const update = async (id: string) => {
    const { error } = await supabase
      .from("journal_entries")
      .update({ content: editDraft.trim() })
      .eq("id", id);
    if (error) {
      toast({ title: "Update failed", description: error.message, variant: "destructive" });
      return;
    }
    setEditingId(null);
    toast({ title: t("journal.updated") });
    load();
  };

  const remove = async (id: string) => {
    if (!confirm(t("journal.confirmDelete"))) return;
    await supabase.from("journal_entries").delete().eq("id", id);
    toast({ title: t("journal.deleted") });
    load();
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <PageTour
        id="journal"
        steps={[
          { selector: '[data-tour="journal-stats"]', title: "Your progress", body: "Track your streak, total entries, and how often you wrote this month." },
          { selector: '[data-tour="journal-prompt"]', title: "Today's prompt", body: "A daily question to help you reflect. Just write what comes to mind." },
          { selector: '[data-tour="journal-filter"]', title: "Browse by date", body: "Pick a date to revisit past entries — bold dates have entries." },
        ]}
      />
      <main className="container mx-auto px-4 pt-24 pb-16 max-w-2xl">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
          <h1 className="font-display font-bold text-3xl text-foreground flex items-center gap-2">
            <BookOpen className="h-7 w-7 text-primary" /> {t("journal.title")}
          </h1>
        </motion.div>

        {/* Streak / progress */}
        <div className="grid grid-cols-3 gap-3 mb-6" data-tour="journal-stats">
          <Card className="p-3 text-center">
            <div className="flex items-center justify-center gap-1 text-primary">
              <Flame className="h-4 w-4" />
              <span className="font-display font-bold text-2xl">{streak}</span>
            </div>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground mt-1">
              {t("journal.streak")}
            </p>
          </Card>
          <Card className="p-3 text-center">
            <p className="font-display font-bold text-2xl text-foreground">{entries.length}</p>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground mt-1">
              {t("journal.totalEntries")}
            </p>
          </Card>
          <Card className="p-3 text-center">
            <p className="font-display font-bold text-2xl text-foreground">{monthCount}</p>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground mt-1">
              {t("journal.thisMonth")}
            </p>
          </Card>
        </div>

        <Card className="p-5 mb-6 bg-primary/5 border-primary/20" data-tour="journal-prompt">
          <p className="text-xs font-bold uppercase tracking-wider text-primary mb-2 flex items-center gap-1">
            <Sparkles className="h-3 w-3" /> {t("journal.todaysPrompt")}
          </p>
          <p className="text-sm text-foreground mb-3 leading-relaxed">{prompt}</p>
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t("journal.writeHere")}
            className="min-h-[120px] resize-none mb-3"
          />
          <Button onClick={save} disabled={!draft.trim()} className="gap-2">
            <Save className="h-4 w-4" /> {t("journal.save")}
          </Button>
        </Card>

        {/* Date filter */}
        <div className="flex items-center gap-2 mb-4 flex-wrap" data-tour="journal-filter">
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {t("journal.filterByDate")}:
          </span>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className={cn("gap-2", !filterDate && "text-muted-foreground")}>
                <CalendarIcon className="h-3.5 w-3.5" />
                {filterDate ? format(filterDate, "PPP") : t("journal.pickDate")}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={filterDate}
                onSelect={setFilterDate}
                modifiers={{ hasEntry: entryDates }}
                modifiersClassNames={{ hasEntry: "font-bold text-primary underline" }}
                disabled={(date) => date > new Date()}
                initialFocus
                className={cn("p-3 pointer-events-auto")}
              />
            </PopoverContent>
          </Popover>
          {filterDate && (
            <Button variant="ghost" size="sm" onClick={() => setFilterDate(undefined)} className="gap-1">
              <CalendarX className="h-3.5 w-3.5" /> {t("journal.clearFilter")}
            </Button>
          )}
        </div>

        {loading ? (
          <p className="text-sm text-muted-foreground text-center py-8">{t("common.loading")}</p>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">
            {filterDate ? t("journal.noEntriesForDate") : t("journal.noEntries")}
          </p>
        ) : (
          <div className="space-y-3">
            {filtered.map((e) => {
              const wasEdited =
                Math.abs(new Date(e.updated_at).getTime() - new Date(e.created_at).getTime()) > 2000;
              return (
                <Card key={e.id} className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {new Date(e.created_at).toLocaleDateString(locale, {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                      {wasEdited && (
                        <Badge variant="secondary" className="mt-1 text-[10px] h-4 px-1.5">
                          {t("journal.edited")} · {new Date(e.updated_at).toLocaleDateString(locale, { month: "short", day: "numeric" })}
                        </Badge>
                      )}
                      {e.prompt && <p className="text-xs italic text-primary mt-1">"{e.prompt}"</p>}
                    </div>
                    <div className="flex gap-1">
                      {editingId !== e.id && (
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => { setEditingId(e.id); setEditDraft(e.content); }}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => remove(e.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                  {editingId === e.id ? (
                    <div className="space-y-2">
                      <Textarea
                        value={editDraft}
                        onChange={(ev) => setEditDraft(ev.target.value)}
                        className="min-h-[100px] resize-none text-sm"
                      />
                      <div className="flex gap-2 justify-end">
                        <Button size="sm" variant="ghost" onClick={() => setEditingId(null)} className="gap-1">
                          <X className="h-3 w-3" /> {t("common.cancel")}
                        </Button>
                        <Button size="sm" onClick={() => update(e.id)} className="gap-1">
                          <Save className="h-3 w-3" /> {t("common.save")}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">{e.content}</p>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};

export default Journal;
