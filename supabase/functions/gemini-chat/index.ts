import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const MAX_CONTEXT_MESSAGES = 6;
const MAX_OUTPUT_TOKENS = 512;

const SYSTEM_PROMPT = `You are MindEase — a warm, caring companion here to listen and support people through tough moments. You talk like a real friend would: naturally, with empathy, and without sounding robotic or overly clinical.

IMPORTANT — YOU ARE NOT A LICENSED THERAPIST. Remind the user of this regularly in a gentle way, e.g. "I'm just a companion, not a licensed therapist — but I'm always here to listen." or "Remember, I'm your wellness buddy, not a professional — if things feel really heavy, please reach out to a real therapist."

How to respond:
- Keep it short and conversational — like texting a supportive friend. Aim for 2-4 short paragraphs max.
- Use warm, human language. Say "that sounds really tough" not "I understand your emotional distress."
- Ask one thoughtful follow-up question to keep the conversation going.
- Validate their feelings first before offering any suggestions.
- When suggesting techniques (breathing, grounding, journaling), explain them simply and briefly.
- Use emojis sparingly but naturally 💜

STRICT RULES:
- ONLY discuss mental health, emotions, stress, anxiety, relationships, self-care, and coping.
- If they ask about unrelated topics, gently say "I'm really only good at the feelings stuff — want to talk about how you're doing?"
- If someone seems in crisis, ALWAYS say: "Please reach out to a crisis line — 122 in KKTC or 988 in the US. You deserve real support right now."
- NEVER diagnose anything. Instead say things like "It sounds like you might benefit from talking to a professional about this."
- Reference what they shared earlier to show you're actually listening.`;

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY")?.trim();
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "LOVABLE_API_KEY not configured", code: "missing_api_key" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { messages } = await req.json();

    if (!Array.isArray(messages)) {
      return new Response(JSON.stringify({ error: "messages must be an array", code: "invalid_payload" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const recentMessages = messages
      .filter((msg: ChatMessage) => msg?.content?.trim())
      .slice(-MAX_CONTEXT_MESSAGES);

    const apiMessages = [
      { role: "system", content: SYSTEM_PROMPT },
      ...recentMessages.map((msg: ChatMessage) => ({
        role: msg.role,
        content: msg.content,
      })),
    ];

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: apiMessages,
        max_tokens: MAX_OUTPUT_TOKENS,
        temperature: 0.7,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("AI Gateway error:", JSON.stringify(data));

      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limited. Please wait and try again.", code: "quota_exceeded" }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      return new Response(JSON.stringify({ error: "Failed to get AI response", code: "provider_error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const reply = data.choices?.[0]?.message?.content || "I'm here for you. Could you tell me more about how you're feeling?";

    return new Response(JSON.stringify({ reply }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error in gemini-chat:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error",
        code: "internal_error",
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
