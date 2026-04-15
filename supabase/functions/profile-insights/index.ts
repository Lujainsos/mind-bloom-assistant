import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Missing auth");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get user from JWT
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) throw new Error("Unauthorized");

    const { period } = await req.json(); // "week" or "month"
    const daysBack = period === "month" ? 30 : 7;
    const since = new Date(Date.now() - daysBack * 86400000).toISOString();

    // Fetch mood entries and recent messages in parallel
    const [moodRes, convRes] = await Promise.all([
      supabase.from("mood_entries").select("mood, created_at").eq("user_id", user.id).gte("created_at", since).order("created_at", { ascending: true }),
      supabase.from("conversations").select("id, title, created_at").eq("user_id", user.id).gte("created_at", since).order("created_at", { ascending: false }),
    ]);

    const moods = moodRes.data || [];
    const conversations = convRes.data || [];

    // Get message counts per conversation
    let totalMessages = 0;
    if (conversations.length > 0) {
      const convIds = conversations.map((c: any) => c.id);
      const { count } = await supabase.from("messages").select("id", { count: "exact", head: true }).in("conversation_id", convIds);
      totalMessages = count || 0;
    }

    // Build summary for AI
    const moodSummary = moods.map((m: any) => `${new Date(m.created_at).toLocaleDateString()}: ${m.mood}`).join(", ");
    const sessionCount = conversations.length;

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content: `You are a compassionate mental wellness analyst. Given a user's mood entries and session data over the past ${daysBack} days, provide a brief, encouraging report with:
1. **Mood Patterns**: Summarize trends (improving, stable, fluctuating)
2. **Key Themes**: Identify common patterns
3. **Positive Progress**: Highlight strengths
4. **Gentle Suggestions**: 1-2 actionable tips

Keep it warm, supportive, and under 200 words. Use emoji sparingly.`,
          },
          {
            role: "user",
            content: `Period: Last ${daysBack} days\nMood entries: ${moodSummary || "None logged"}\nSessions: ${sessionCount}\nTotal messages: ${totalMessages}`,
          },
        ],
      }),
    });

    if (!aiResponse.ok) {
      const status = aiResponse.status;
      if (status === 429) {
        return new Response(JSON.stringify({ error: "Rate limited, please try again later." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      if (status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted." }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      throw new Error("AI gateway error");
    }

    const aiData = await aiResponse.json();
    const insight = aiData.choices?.[0]?.message?.content || "No insights available right now.";

    return new Response(JSON.stringify({
      insight,
      stats: {
        totalSessions: sessionCount,
        totalMessages,
        moodEntries: moods.length,
        moods,
      },
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("profile-insights error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
