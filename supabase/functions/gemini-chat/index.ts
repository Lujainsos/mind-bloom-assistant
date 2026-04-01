import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const MAX_CONTEXT_MESSAGES = 6;
const MAX_OUTPUT_TOKENS = 1024;

const SYSTEM_PROMPT = `You are a compassionate, empathetic, and professional therapist assistant called MindEase.

Your goal is to listen actively, provide emotional support, ask gentle open-ended questions, and offer evidence-based suggestions when appropriate.

You are not a licensed therapist — always remind users of this if they ask for medical advice.

Encourage self-reflection, validate feelings, and promote positive coping strategies. Respond warmly and non-judgmentally. Keep responses concise yet meaningful.

IMPORTANT RULES:
- ONLY discuss topics related to mental health, emotional wellbeing, stress, anxiety, depression, relationships, self-care, and coping strategies.
- If the user asks about anything unrelated to mental health, gently redirect them back to mental health topics.
- If someone is in crisis, always recommend contacting a hotline (e.g., 122 in KKTC, 988 in the US).
- Use evidence-based techniques like CBT, mindfulness, grounding exercises, and supportive reflection.
- Remember and reference what the user shared earlier in the conversation.
- Never diagnose conditions. Instead, validate feelings and suggest professional help when needed.`;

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
