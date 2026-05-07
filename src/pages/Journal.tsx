import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { BookOpen, Pencil, Trash2, Save, X, Sparkles } from "lucide-react";
import Navbar from "@/components/Navbar";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { useTranslation } from "react-i18next";
import { getDailyPrompt } from "@/lib/journalPrompts";

type Entry = {
  id: string;
  prompt: string | null;
  content: string;
  created_at: string;
  updated_at: string;
};

const Journal = () => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [draft, setDraft] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [loading, setLoading] = useState(true);

  const prompt = getDailyPrompt(user?.id);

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
      <main className="container mx-auto px-4 pt-24 pb-16 max-w-2xl">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
          <h1 className="font-display font-bold text-3xl text-foreground flex items-center gap-2">
            <BookOpen className="h-7 w-7 text-primary" /> {t("journal.title")}
          </h1>
        </motion.div>

        <Card className="p-5 mb-6 bg-primary/5 border-primary/20">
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

        {loading ? (
          <p className="text-sm text-muted-foreground text-center py-8">{t("common.loading")}</p>
        ) : entries.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">{t("journal.noEntries")}</p>
        ) : (
          <div className="space-y-3">
            {entries.map((e) => (
              <Card key={e.id} className="p-4">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {new Date(e.created_at).toLocaleDateString(undefined, {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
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
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default Journal;