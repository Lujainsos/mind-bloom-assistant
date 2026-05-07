import { useEffect, useState } from "react";
import { Moon, Battery, Check } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { useTranslation } from "react-i18next";

const SleepEnergyTracker = () => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [sleep, setSleep] = useState(7);
  const [energy, setEnergy] = useState(5);
  const [todayId, setTodayId] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const start = new Date(); start.setHours(0, 0, 0, 0);
      const { data } = await supabase
        .from("mood_entries")
        .select("id, sleep_hours, energy_level")
        .eq("user_id", user.id)
        .gte("created_at", start.toISOString())
        .order("created_at", { ascending: false })
        .limit(1);
      const row: any = data?.[0];
      if (row) {
        setTodayId(row.id);
        if (row.sleep_hours != null) setSleep(Number(row.sleep_hours));
        if (row.energy_level != null) setEnergy(Number(row.energy_level));
        if (row.sleep_hours != null || row.energy_level != null) setSaved(true);
      }
    })();
  }, [user]);

  const save = async () => {
    if (!user) return;
    if (todayId) {
      await supabase.from("mood_entries").update({ sleep_hours: sleep, energy_level: energy }).eq("id", todayId);
    } else {
      const { data } = await supabase.from("mood_entries").insert({
        user_id: user.id, mood: "neutral", sleep_hours: sleep, energy_level: energy,
      }).select("id").single();
      if (data) setTodayId(data.id);
    }
    setSaved(true);
    toast({ title: "Sleep & energy saved" });
  };

  return (
    <Card className="p-5">
      <h3 className="font-display font-bold text-foreground mb-4 flex items-center gap-2">
        {t("home.sleepEnergy")}
      </h3>
      <div className="space-y-5">
        <div>
          <div className="flex justify-between text-sm mb-2">
            <span className="flex items-center gap-1.5 text-foreground"><Moon className="h-4 w-4 text-primary" /> {t("home.sleepHours")}</span>
            <span className="font-bold text-primary">{sleep} h</span>
          </div>
          <Slider value={[sleep]} onValueChange={(v) => { setSleep(v[0]); setSaved(false); }} min={0} max={12} step={0.5} />
        </div>
        <div>
          <div className="flex justify-between text-sm mb-2">
            <span className="flex items-center gap-1.5 text-foreground"><Battery className="h-4 w-4 text-primary" /> {t("home.energyLevel")}</span>
            <span className="font-bold text-primary">{energy} / 10</span>
          </div>
          <Slider value={[energy]} onValueChange={(v) => { setEnergy(v[0]); setSaved(false); }} min={1} max={10} step={1} />
        </div>
        <Button size="sm" onClick={save} className="w-full gap-1.5" disabled={saved}>
          {saved ? <><Check className="h-3.5 w-3.5" /> Saved for today</> : "Save"}
        </Button>
      </div>
    </Card>
  );
};

export default SleepEnergyTracker;