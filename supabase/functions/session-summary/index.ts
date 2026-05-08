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
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceKey);

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) throw new Error("Unauthorized");

    const { conversationId } = await req.json();
    if (!conversationId || typeof conversationId !== "string") {
      return new Response(JSON.stringify({ error: "conversationId required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify ownership
    const { data: conv } = await supabase.from("conversations")
      .select("id, user_id, title").eq("id", conversationId).maybeSingle();
    if (!conv || conv.user_id !== user.id) {
      return new Response(JSON.stringify({ skipped: true, reason: "not_found" }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Skip if summary exists
    const { data: existing } = await supabase.from("session_summaries")
      .select("id").eq("conversation_id", conversationId).maybeSingle();
    if (existing) {
      return new Response(JSON.stringify({ skipped: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch messages
    const { data: messages } = await supabase.from("messages")
      .select("role, content, created_at").eq("conversation_id", conversationId)
      .order("created_at", { ascending: true });

    if (!messages || messages.length < 2) {
      return new Response(JSON.stringify({ skipped: true, reason: "too short" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const transcript = messages.map((m: any) => `${m.role.toUpperCase()}: ${m.content}`).join("\n");

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content: `You analyze a wellness chat session and return a short, warm, NON-CLINICAL summary. Never diagnose or label disorders. Use simple, supportive language.

Return ONLY valid JSON with this exact shape:
{
  "topic": "1 short phrase — main thing discussed",
  "dominant_emotion": "single word like: stressed, anxious, hopeful, sad, calm, neutral",
  "triggers": "1 short sentence about possible triggers or recurring themes (or empty string)",
  "insight": "1-2 sentence reflective insight",
  "suggestion": "1 gentle, non-medical suggestion"
}`,
          },
          { role: "user", content: `Session transcript:\n\n${transcript.slice(0, 8000)}` },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!aiResponse.ok) {
      const status = aiResponse.status;
      return new Response(JSON.stringify({ error: status === 429 ? "rate_limited" : "ai_error" }), {
        status, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const aiData = await aiResponse.json();
    const raw = aiData.choices?.[0]?.message?.content || "{}";
    let parsed: any = {};
    try { parsed = JSON.parse(raw); } catch { parsed = {}; }

    const { data: inserted, error: insErr } = await supabase.from("session_summaries").insert({
      user_id: user.id,
      conversation_id: conversationId,
      topic: String(parsed.topic || conv.title || "Session").slice(0, 200),
      dominant_emotion: String(parsed.dominant_emotion || "").slice(0, 40),
      triggers: String(parsed.triggers || "").slice(0, 500),
      insight: String(parsed.insight || "").slice(0, 600),
      suggestion: String(parsed.suggestion || "").slice(0, 400),
      message_count: messages.length,
    }).select().single();

    if (insErr) throw insErr;

    return new Response(JSON.stringify({ summary: inserted }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("session-summary error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
