import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useVoiceSettings, SUPPORTED_LANGS, AutoSendMode } from "@/hooks/useVoiceSettings";
import { Loader2, Trash2, Globe, Mic, Shield, PlayCircle } from "lucide-react";
import { clearTourCompletedLocal } from "@/hooks/usePageTour";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export function ChatSettings({
  open,
  onClose,
  onHistoryDeleted,
}: {
  open: boolean;
  onClose: () => void;
  onHistoryDeleted?: () => void;
}) {
  const { settings, update } = useVoiceSettings();
  const { user } = useAuth();
  const { toast } = useToast();
  const [deleting, setDeleting] = useState(false);

  const handleDeleteHistory = async () => {
    if (!user) return;
    setDeleting(true);
    try {
      // Cascade deletes messages and session_summaries via FK
      const { error } = await supabase.from("conversations").delete().eq("user_id", user.id);
      if (error) throw error;
      // Best-effort: also wipe any orphan summaries owned by user
      await supabase.from("session_summaries").delete().eq("user_id", user.id);
      toast({ title: "Chat history deleted", description: "All your conversations have been removed." });
      onHistoryDeleted?.();
    } catch (err: any) {
      toast({ title: "Couldn't delete history", description: err.message, variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">Chat Settings</DialogTitle>
          <DialogDescription>Personalize voice input and your privacy preferences.</DialogDescription>
        </DialogHeader>

        {/* Voice language */}
        <section className="space-y-2 pt-2">
          <Label className="flex items-center gap-2 text-sm font-medium">
            <Globe className="h-4 w-4 text-primary" /> Voice language
          </Label>
          <Select value={settings.lang} onValueChange={(v) => update({ lang: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent className="max-h-72">
              {SUPPORTED_LANGS.map((l) => (
                <SelectItem key={l.code} value={l.code}>{l.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-[11px] text-muted-foreground">Used by speech-to-text. Defaults to your device language.</p>
        </section>

        {/* Voice mode auto-send */}
        <section className="space-y-3 pt-4 border-t">
          <Label className="flex items-center gap-2 text-sm font-medium">
            <Mic className="h-4 w-4 text-primary" /> Voice mode behavior
          </Label>
          <Select
            value={settings.autoSend}
            onValueChange={(v) => update({ autoSend: v as AutoSendMode })}
          >
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="off">Don't auto-send (I'll press send)</SelectItem>
              <SelectItem value="delay">Auto-send after a short pause</SelectItem>
              <SelectItem value="confirm">Confirm before sending</SelectItem>
            </SelectContent>
          </Select>

          {settings.autoSend === "delay" && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Pause before sending</span>
                <span className="text-xs font-medium text-foreground">{(settings.delayMs / 1000).toFixed(1)}s</span>
              </div>
              <Slider
                min={500}
                max={6000}
                step={250}
                value={[settings.delayMs]}
                onValueChange={([v]) => update({ delayMs: v })}
              />
              <p className="text-[11px] text-muted-foreground">
                Longer pauses help avoid sending mid-thought.
              </p>
            </div>
          )}
        </section>

        {/* Privacy */}
        <section className="space-y-3 pt-4 border-t">
          <Label className="flex items-center gap-2 text-sm font-medium">
            <Shield className="h-4 w-4 text-primary" /> Privacy & memory
          </Label>

          <div className="flex items-start justify-between gap-3 bg-muted/40 rounded-lg p-3">
            <div className="flex-1">
              <p className="text-sm font-medium text-foreground">Save my conversations</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                When off, new chats won't be stored and the AI won't remember past sessions.
              </p>
            </div>
            <Switch
              checked={settings.memoryOptIn}
              onCheckedChange={(checked) => update({ memoryOptIn: checked })}
            />
          </div>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" className="w-full gap-2 text-destructive hover:text-destructive" disabled={deleting}>
                {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                Delete all chat history
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete all conversations?</AlertDialogTitle>
                <AlertDialogDescription>
                  This permanently removes every conversation, message, and session summary tied to your account. This can't be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleDeleteHistory}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Delete everything
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </section>

        <Button variant="ghost" onClick={onClose} className="mt-2">Done</Button>
        <Button
          variant="outline"
          className="gap-2"
          onClick={async () => {
            clearTourCompletedLocal("chat");
            if (user) {
              const { data } = await supabase
                .from("profiles")
                .select("tours_completed")
                .eq("user_id", user.id)
                .maybeSingle();
              const current = (data?.tours_completed as Record<string, string> | null) ?? {};
              const next = { ...current };
              delete next.chat;
              await supabase.from("profiles").update({ tours_completed: next }).eq("user_id", user.id);
            }
            toast({ title: "Tutorial reset", description: "It will replay next time you open the chat." });
            onClose();
            // Soft reload so the tour mounts fresh
            setTimeout(() => window.location.reload(), 300);
          }}
        >
          <PlayCircle className="h-4 w-4" /> Replay chat tutorial
        </Button>
      </DialogContent>
    </Dialog>
  );
}